/**
 * ===========================================
 * PIXEL SPRITE BUILDER
 * ===========================================
 *
 * Pets are drawn as pixel grids built from shape primitives rather than
 * hand-authored frames, for the same reason the SVG pets are assembled
 * from a registry: adding a species should mean adding data, not art.
 *
 * How a sprite is put together:
 *
 *  1. Each body part is drawn on its own grid as a filled ellipse span.
 *  2. Each part is shaded and then outlined *individually*, before any
 *     compositing. This is the important bit — outlining the finished
 *     silhouette in one pass erases every internal edge, and the ears
 *     disappear into the head.
 *  3. Parts stay as separate layers so motion can move them independently.
 *     The renderer composites them back-to-front.
 *
 * Everything is integer-aligned. Nothing here rotates or scales: pixel art
 * survives neither. Motion is whole-pixel translation and frame swaps.
 */

import { getSpecies } from '@/constants/species';
import { PetMood, PetStage, SpeciesId } from '@/types/pet';

export const SPRITE_SIZE = 40;

/**
 * Palette slots. A sprite stores slot letters, not colors, so one sprite
 * definition serves every species — the renderer supplies the palette.
 */
/**
 * `A`/`a` are the accessory primary/secondary. They are filled from the
 * worn item rather than the species, so an accessory layer is drawn with
 * its own colour map — see `PixelPet`.
 */
export type Slot = '.' | 'o' | 'B' | 'S' | 'L' | 'E' | 'C' | 'K' | 'W' | 'P' | 'A' | 'a';

export type Grid = Slot[][];

/** Back-to-front. The renderer draws them in this order. */
export const LAYER_ORDER = ['wing', 'tail', 'earL', 'earR', 'body', 'head'] as const;
export type LayerName = (typeof LAYER_ORDER)[number];

export type Sprite = Record<LayerName, Grid>;

// ============================================
// GRID PRIMITIVES
// ============================================

const N = SPRITE_SIZE;

export function blank(): Grid {
  return Array.from({ length: N }, () => Array<Slot>(N).fill('.'));
}

type Spans = Map<number, [number, number]>;

/**
 * Row spans of a filled ellipse. `flat` above 0 squares off the poles a
 * little, which keeps a head from reading as a perfect circle.
 */
export function ellipse(cx: number, cy: number, rx: number, ry: number, flat = 0): Spans {
  const spans: Spans = new Map();
  for (let y = 0; y < N; y++) {
    const dy = (y - cy) / ry;
    if (Math.abs(dy) > 1) continue;
    const d = rx * Math.pow(1 - dy * dy, 0.5 - flat);
    spans.set(y, [Math.round(cx - d), Math.round(cx + d)]);
  }
  return spans;
}

export function fill(g: Grid, spans: Spans, ch: Slot) {
  spans.forEach(([a, b], y) => {
    if (y < 0 || y >= N) return;
    for (let x = Math.max(0, a); x <= Math.min(N - 1, b); x++) g[y][x] = ch;
  });
}

function part(spans: Spans, ch: Slot = 'B'): Grid {
  const g = blank();
  fill(g, spans, ch);
  return g;
}

/** Recolor only pixels already filled, so shading never leaks outside. */
function paint(g: Grid, spans: Spans, ch: Slot) {
  spans.forEach(([a, b], y) => {
    if (y < 0 || y >= N) return;
    for (let x = Math.max(0, a); x <= Math.min(N - 1, b); x++) {
      if (g[y][x] !== '.' && g[y][x] !== 'o') g[y][x] = ch;
    }
  });
}

/** Dilate by one pixel — a bold, even edge the SVG pets never had. */
export function outline(g: Grid, ch: Slot = 'o') {
  const solid = new Set<number>();
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) if (g[y][x] !== '.') solid.add(y * N + x);

  solid.forEach((key) => {
    const y = Math.floor(key / N);
    const x = key % N;
    for (const [dx, dy] of [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
      if (!solid.has(ny * N + nx)) g[ny][nx] = ch;
    }
  });
}

/** Light from the top-left: darken each column's bottom and each row's right. */
function shade(g: Grid, depth = 2) {
  for (let x = 0; x < N; x++) {
    const col: number[] = [];
    for (let y = 0; y < N; y++) if (g[y][x] === 'B') col.push(y);
    for (const y of col.slice(-depth)) g[y][x] = 'S';
  }
  for (let y = 0; y < N; y++) {
    const row: number[] = [];
    for (let x = 0; x < N; x++) if (g[y][x] === 'B') row.push(x);
    for (const x of row.slice(-depth)) g[y][x] = 'S';
  }
}

/** A one-pixel apex plus its outline reads as a stray notch. Trim it. */
function despike(g: Grid, minWidth = 4) {
  const rows: number[] = [];
  for (let y = 0; y < N; y++) if (g[y].some((c) => c !== '.')) rows.push(y);
  if (!rows.length) return;
  for (const y of [rows[0], rows[rows.length - 1]]) {
    if (g[y].filter((c) => c !== '.').length < minWidth) g[y] = Array<Slot>(N).fill('.');
  }
}

export function stamp(g: Grid, x0: number, y0: number, art: string[]) {
  art.forEach((row, dy) => {
    [...row].forEach((ch, dx) => {
      if (ch === '.') return;
      const x = x0 + dx;
      const y = y0 + dy;
      if (x >= 0 && x < N && y >= 0 && y < N) g[y][x] = ch as Slot;
    });
  });
}

// ============================================
// SHAPE PRIMITIVES
// ============================================

/**
 * A tapering wedge — the basis for pointy ears, horns and tail tips.
 * `lean` shifts each row sideways as it rises, which is what turns a
 * straight spike into a curved horn.
 */
function wedge(cx: number, baseY: number, halfW: number, height: number, lean = 0): Spans {
  const spans: Spans = new Map();
  for (let i = 0; i <= height; i++) {
    const t = i / height;
    const w = halfW * (1 - t);
    const c = cx + lean * i;
    spans.set(baseY - i, [Math.round(c - w), Math.round(c + w)]);
  }
  return spans;
}

/** A path of round blobs — used for the axolotl's gill fronds. */
function frond(x0: number, y0: number, dx: number, dy: number, steps: number, r: number): Spans {
  const spans: Spans = new Map();
  for (let i = 0; i <= steps; i++) {
    const cx = x0 + dx * i;
    const cy = y0 + dy * i;
    const rr = r * (0.55 + 0.45 * (i / steps)); // fattens toward the tip
    for (let y = Math.round(cy - rr); y <= Math.round(cy + rr); y++) {
      const half = Math.sqrt(Math.max(0, rr * rr - (y - cy) * (y - cy)));
      const a = Math.round(cx - half);
      const b = Math.round(cx + half);
      const cur = spans.get(y);
      spans.set(y, cur ? [Math.min(cur[0], a), Math.max(cur[1], b)] : [a, b]);
    }
  }
  return spans;
}

// ============================================
// EARS
// ============================================

type EarSide = -1 | 1;

function buildEar(
  shape: string,
  side: EarSide,
  p: Proportions
): Grid | null {
  const g = blank();

  if (shape === 'none') return null;

  if (shape === 'floppy') {
    const cx = 20 + side * (p.headRx + 2);
    fill(g, ellipse(cx, p.headCy + 3, 3.5, p.earRy), 'B');
    paint(g, ellipse(cx, p.headCy + 4, 1.8, p.earRy * 0.6), 'E');
    shade(g, 1);
    despike(g);
    outline(g);
    return g;
  }

  if (shape === 'pointy') {
    // Sits on top of the skull and tilts outward.
    const cx = 20 + side * p.headRx * 0.58;
    const base = Math.round(p.headCy - p.headRy * 0.52);
    fill(g, wedge(cx, base, 3.6, Math.round(p.earRy * 0.95), side * 0.18), 'B');
    paint(g, wedge(cx, base - 1, 1.8, Math.round(p.earRy * 0.6), side * 0.18), 'E');
    shade(g, 1);
    outline(g); // no despike: the point is the point
    return g;
  }

  if (shape === 'horn') {
    const cx = 20 + side * p.headRx * 0.5;
    const base = Math.round(p.headCy - p.headRy * 0.6);
    fill(g, wedge(cx, base, 2.4, Math.round(p.earRy * 0.8), side * 0.42), 'P');
    outline(g);
    return g;
  }

  if (shape === 'frill') {
    // Three gill fronds fanning off the side of the head.
    const x0 = 20 + side * (p.headRx - 1);
    const cy = p.headCy + 2;
    for (const [dy, steps] of [[-1.1, 4], [0, 5], [1.1, 4]] as const) {
      fill(g, frond(x0, cy, side * 1.5, dy, steps, 1.5), 'E');
    }
    outline(g);
    return g;
  }

  return null;
}

// ============================================
// TAILS
// ============================================

function buildTail(shape: string, p: Proportions): Grid | null {
  if (shape === 'none') return null;

  const g = blank();
  const bx = 20 + p.bodyRx * 0.6; // where it leaves the body
  const by = p.bodyCy + 1;

  if (shape === 'curl') {
    const dx = Math.round(p.bodyRx - 7.5);
    const dy = Math.round(p.bodyCy - 29);
    const CURL: [number, number, number][] = [
      [31, 24, 27], [30, 26, 29], [29, 28, 31], [28, 29, 32],
      [27, 30, 32], [26, 30, 32], [25, 30, 31],
    ];
    const spans: Spans = new Map();
    for (const [y, a, b] of CURL) spans.set(y + dy, [a + dx, b + dx]);
    fill(g, spans, 'B');
  } else if (shape === 'long') {
    // A slim sweep that rises well above the body.
    const spans: Spans = new Map();
    for (let i = 0; i <= 11; i++) {
      const x = bx + i * 0.78;
      const y = by - i * 0.95;
      const r = 2.1 - i * 0.11;
      spans.set(Math.round(y), [Math.round(x - r), Math.round(x + r)]);
    }
    fill(g, spans, 'B');
  } else if (shape === 'spade') {
    const spans: Spans = new Map();
    for (let i = 0; i <= 8; i++) {
      const x = bx + i * 0.8;
      const y = by - i * 0.9;
      const r = 1.9 - i * 0.14;
      spans.set(Math.round(y), [Math.round(x - r), Math.round(x + r)]);
    }
    fill(g, spans, 'B');
    // Arrowhead tip.
    const tx = bx + 8 * 0.8;
    const ty = by - 8 * 0.9;
    fill(g, wedge(tx + 0.5, Math.round(ty), 3.2, 4, 0.1), 'B');
  } else if (shape === 'paddle') {
    // Short, broad and flat — an axolotl rudder.
    fill(g, ellipse(bx + 4, by - 2, 4.6, 5.4), 'B');
  }

  shade(g, 1);
  despike(g);
  outline(g);
  return g;
}

// ============================================
// WINGS
// ============================================

/** Drake only, and only once it has grown into them. */
function buildWing(p: Proportions): Grid {
  const g = blank();
  for (const side of [-1, 1] as const) {
    const spans: Spans = new Map();
    // Swept back: reaches furthest out at the shoulder and tapers in
    // toward the hip. Sits below the head, which would otherwise cover it.
    const STEPS = 10;
    for (let i = 0; i <= STEPS; i++) {
      const y = Math.round(p.bodyCy - 6 + i);
      const reach = (STEPS - i) * 0.95 + 2;
      const inner = 20 + side * (p.bodyRx * 0.55);
      const outer = 20 + side * (p.bodyRx * 0.55 + reach);
      spans.set(y, side < 0 ? [Math.round(outer), Math.round(inner)] : [Math.round(inner), Math.round(outer)]);
    }
    fill(g, spans, 'E');
    // Scallop the trailing edge into fingers; a smooth edge reads as a fin.
    for (const i of [3, 6]) {
      const y = Math.round(p.bodyCy - 6 + i);
      const reach = (10 - i) * 0.95 + 2;
      const outer = Math.round(20 + side * (p.bodyRx * 0.55 + reach));
      for (let k = 0; k < 2; k++) {
        const x = outer - side * k;
        if (y >= 0 && y < N && x >= 0 && x < N) g[y][x] = '.';
      }
    }
  }
  despike(g);
  outline(g);
  return g;
}

// ============================================
// PATTERNS
// ============================================

/** Markings, applied after shading so they read on both light and dark. */
function applyPattern(g: Grid, kind: string, p: Proportions, onHead: boolean) {
  const recolor = (x: number, y: number) => {
    if (x < 0 || x >= N || y < 0 || y >= N) return;
    if (g[y][x] === 'B' || g[y][x] === 'S') g[y][x] = 'P';
  };

  if (kind === 'spots') {
    const r = onHead ? p.headRx : p.bodyRx;
    const cy = onHead ? p.headCy - 1 : p.bodyCy - 2;
    // Offset left/right so the pet isn't symmetrical — perfect symmetry is
    // half of why the vector pets read as generated.
    const drops: [number, number][] = [[-1, 0], [1, 2]];
    for (const [side, dy] of drops) {
      const x0 = Math.round(20 + side * r * 0.72) - 1;
      for (let a = 0; a < 3; a++) {
        for (let b = 0; b < 2; b++) recolor(x0 + a, Math.round(cy + dy) + b);
      }
    }
  } else if (kind === 'stripes') {
    // Bars down the flanks. These have to dodge two things that are drawn
    // later and would swallow them: the eyes on the head, and the belly
    // patch on the body. So they sit outboard of both.
    const r = onHead ? p.headRx : p.bodyRx;
    const x = (side: number) => Math.round(20 + side * r * 0.86);
    const bands: [number, number][] = onHead
      ? [[p.headCy - 1, 4]]
      : [[p.bodyCy - 5, 3], [p.bodyCy - 1, 3]];
    for (const side of [-1, 1] as const) {
      for (const [top, h] of bands) {
        for (let y = Math.round(top); y < Math.round(top) + h; y++) {
          recolor(x(side), y);
          recolor(x(side) - side, y);
        }
      }
    }
  } else if (kind === 'scales') {
    // Across the chest and shoulders, above the belly patch.
    const top = Math.round(p.bodyCy - p.bodyRy * 0.92);
    for (let r = 0; r < 3; r++) {
      const y = top + r * 2;
      for (let x = 14 + (r % 2 ? 2 : 0); x < 27; x += 4) {
        recolor(x, y);
        recolor(x + 1, y + 1);
        recolor(x - 1, y + 1);
      }
    }
  } else if (kind === 'gloss') {
    // A highlight rather than a marking — reads as a wet, glassy surface.
    const cy = onHead ? p.headCy - p.headRy * 0.45 : p.bodyCy - p.bodyRy * 0.5;
    const cx = onHead ? 20 - p.headRx * 0.42 : 20 - p.bodyRx * 0.4;
    for (let y = Math.round(cy) - 1; y <= Math.round(cy) + 1; y++) {
      for (let x = Math.round(cx) - 2; x <= Math.round(cx) + 2; x++) {
        if (x < 0 || x >= N || y < 0 || y >= N) continue;
        if (g[y][x] === 'B' || g[y][x] === 'S') g[y][x] = 'L';
      }
    }
  }
}

// ============================================
// FACE
// ============================================

/**
 * Mood changes only the eyes and mouth. Everything else about the
 * creature is identical, which is what keeps the table this small.
 */
type Face = PetMood | 'asleep';

const EYES: Record<Face, string[]> = {
  happy:   ['.KKK.', 'KWKKK', 'KKKKK', 'KKKKK', '.KKK.'],
  content: ['.KKK.', 'KWKKK', 'KKKKK', 'KKKKK', '.KKK.'],
  tired:   ['.....', '.....', 'KKKKK', 'KKKKK', '.KKK.'],
  sad:     ['.....', '.KKK.', 'KWKKK', 'KKKKK', '.KKK.'],
  weak:    ['K...K', '.K.K.', '..K..', '.K.K.', 'K...K'],
  asleep:  ['.....', '.....', 'ooooo', '.ooo.', '.....'],
};

const MOUTH: Record<Face, string[]> = {
  happy:   ['o.....o', '.ooooo.'],
  content: ['.ooooo.'],
  tired:   ['.ooooo.'],
  sad:     ['.ooooo.', 'o.....o'],
  weak:    ['.ooooo.', 'o.....o'],
  asleep:  ['..ooo..'],
};

/** Eyes closed for a blink, whatever the mood — swapped at frame level. */
const BLINK: string[] = ['.....', '.....', 'ooooo', '.ooo.', '.....'];

// ============================================
// STAGE PROPORTIONS
// ============================================

export interface Proportions {
  headRx: number;
  headRy: number;
  headCy: number;
  bodyRx: number;
  bodyRy: number;
  bodyCy: number;
  earRy: number;
}

/** Growth is proportion only — same parts, different ratios. */
export const STAGES: Record<Exclude<PetStage, 'egg'>, Proportions> = {
  baby:  { headRx: 10.5, headRy: 8.5, headCy: 15,   bodyRx: 5.5, bodyRy: 5.0, bodyCy: 29.5, earRy: 5.5 },
  teen:  { headRx: 11.5, headRy: 9.0, headCy: 14.5, bodyRx: 6.8, bodyRy: 6.2, bodyCy: 29.0, earRy: 6.8 },
  adult: { headRx: 12.0, headRy: 9.5, headCy: 14.0, bodyRx: 7.5, bodyRy: 7.0, bodyCy: 29.0, earRy: 7.5 },
};

// ============================================
// BUILDER
// ============================================

export interface BuildArgs {
  species: SpeciesId;
  stage: Exclude<PetStage, 'egg'>;
  mood: PetMood;
  asleep?: boolean;
  blinking?: boolean;
}

/** Species whose face pushes out into a muzzle. The others stay flat. */
const MUZZLED = new Set<SpeciesId>(['pup', 'kit', 'drake']);

export function buildSprite({
  species,
  stage,
  mood,
  asleep = false,
  blinking = false,
}: BuildArgs): Sprite {
  const p = STAGES[stage];
  const traits = getSpecies(species);
  const face: Face = asleep ? 'asleep' : mood;

  // ---- tail & ears come straight from the species traits ----
  const tail = buildTail(traits.tail, p) ?? blank();
  const earL = buildEar(traits.ears, -1, p) ?? blank();
  const earR = buildEar(traits.ears, 1, p) ?? blank();

  // Wings are a teen-and-up flourish, matching the vector pets.
  const wing = traits.extra === 'wings' && stage !== 'baby' ? buildWing(p) : blank();

  // ---- body ----
  const body = part(ellipse(20, p.bodyCy, p.bodyRx, p.bodyRy));
  shade(body);
  paint(body, ellipse(20, p.bodyCy + 2, p.bodyRx * 0.6, p.bodyRy * 0.5), 'L');
  applyPattern(body, traits.pattern, p, false);
  despike(body);
  outline(body);
  // Feet are notched out of the body's bottom edge. Separate blocks bolted
  // on underneath read as trousers.
  for (let y = Math.round(p.bodyCy + 4); y < Math.round(p.bodyCy + 8); y++) {
    if (y >= 0 && y < N && 'BSLP'.includes(body[y][20])) body[y][20] = 'o';
  }

  // ---- head ----
  const head = part(ellipse(20, p.headCy, p.headRx, p.headRy, 0.07));
  const snout = ellipse(20, p.headCy + 6, p.headRx * 0.58, p.headRy * 0.47);
  // A muzzle breaks the circle; flat-faced species get the lighter area
  // without the silhouette bulging out.
  if (MUZZLED.has(species)) fill(head, snout, 'B');
  shade(head);
  applyPattern(head, traits.pattern, p, true);
  paint(head, snout, 'L');
  despike(head);
  outline(head);

  // ---- gills: short dashes on the cheeks, for species that have them ----
  if (traits.extra === 'gills') {
    for (const side of [-1, 1] as const) {
      const x = Math.round(20 + side * p.headRx * 0.72);
      for (let y = Math.round(p.headCy + 2); y <= Math.round(p.headCy + 4); y++) {
        if (y >= 0 && y < N && 'BSLP'.includes(head[y][x])) head[y][x] = 'E';
      }
    }
  }

  // ---- face ----
  const eyeArt = blinking && !asleep && face !== 'weak' ? BLINK : EYES[face];
  const ey = Math.round(p.headCy - 3);
  stamp(head, 11, ey, eyeArt);
  stamp(head, 24, ey, eyeArt);
  // Brows are two dark pixels that turn a generic cute blob into something
  // with an opinion. Dropped when the eyes are shut.
  if (face !== 'asleep' && face !== 'weak' && eyeArt !== BLINK) {
    stamp(head, 11, ey - 1, ['ooooo']);
    stamp(head, 24, ey - 1, ['ooooo']);
  }
  stamp(head, 18, Math.round(p.headCy + 3), ['oKKo', 'oKKo', '.oo.']);
  stamp(head, 17, Math.round(p.headCy + 8), MOUTH[face]);
  for (const x0 of [10, 28]) {
    for (let y = Math.round(p.headCy + 4); y < Math.round(p.headCy + 8); y++) {
      for (let x = x0; x < x0 + 3; x++) {
        if (y >= 0 && y < N && 'BS'.includes(head[y][x])) head[y][x] = 'C';
      }
    }
  }

  return { wing, tail, earL, earR, body, head };
}

/**
 * Ground shadow, as pixels rather than a soft blur — a feathered ellipse
 * under hard-edged art looks like a mistake. Rendered at low opacity.
 */
export function buildShadow(stage: Exclude<PetStage, 'egg'>): Grid {
  const p = STAGES[stage];
  const g = blank();
  // Pinned just under the feet of *this* stage. A fixed canvas row leaves
  // a baby — whose body is smaller and sits higher — hovering above its
  // own shadow.
  //
  // Three explicit rows rather than an ellipse: an ellipse's last row
  // tapers to a single pixel, which hangs off the bottom as a nub, and
  // widening it to avoid that gives two rows of equal width — a rectangle,
  // which reads as a shelf the pet stands on.
  const cy = Math.round(p.bodyCy + p.bodyRy + 2);
  const w = p.bodyRx * 0.9;
  const spans: Spans = new Map();
  for (const [dy, k] of [[-1, 0.62], [0, 1], [1, 0.62]] as const) {
    spans.set(cy + dy, [Math.round(20 - w * k), Math.round(20 + w * k)]);
  }
  fill(g, spans, 'o');
  return g;
}

// ============================================
// RECTS
// ============================================

export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
  slot: Exclude<Slot, '.'>;
}

/**
 * Greedy 2D merge of same-colored pixels into rectangles.
 *
 * Pixels have to become vector rects to stay crisp — React Native's
 * <Image> bilinear-filters and would blur the art. Merging cuts an adult
 * pup from ~900 pixels to ~200 rects, and since motion only transforms
 * whole layers, these are built once and never rebuilt.
 */
export function toRects(g: Grid): PixelRect[] {
  const used = Array.from({ length: N }, () => Array<boolean>(N).fill(false));
  const out: PixelRect[] = [];

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (used[y][x] || g[y][x] === '.') continue;
      const slot = g[y][x] as Exclude<Slot, '.'>;

      let x2 = x;
      while (x2 + 1 < N && g[y][x2 + 1] === slot && !used[y][x2 + 1]) x2++;

      let y2 = y;
      for (;;) {
        const next = y2 + 1;
        if (next >= N) break;
        let ok = true;
        for (let i = x; i <= x2; i++) {
          if (g[next][i] !== slot || used[next][i]) { ok = false; break; }
        }
        if (!ok) break;
        y2 = next;
      }

      for (let yy = y; yy <= y2; yy++) for (let xx = x; xx <= x2; xx++) used[yy][xx] = true;
      out.push({ x, y, w: x2 - x + 1, h: y2 - y + 1, slot });
    }
  }
  return out;
}

// ============================================
// EGG
// ============================================

/**
 * The egg stage. `progress` (0-1) toward hatching controls how far the
 * cracks have spread, so the screen has something to show for a workout
 * before the pet exists — the vector egg does the same.
 */
export function buildEgg(progress = 0): Grid {
  const g = blank();
  // A true egg profile: an ellipse whose width is biased toward the
  // bottom, so it tapers to a narrow top and sits heavy. `ellipse`'s
  // flattening can't do this — it squares the shape off into a loaf.
  const RX = 9.5;
  const TOP = 11;
  const H = 25;
  const spans: Spans = new Map();
  for (let i = 0; i <= H; i++) {
    const t = i / H; // 0 at the crown, 1 at the base
    const round = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
    const half = RX * round * (0.74 + 0.32 * t);
    if (half < 0.5) continue;
    spans.set(TOP + i, [Math.round(20 - half), Math.round(20 + half)]);
  }
  fill(g, spans, 'B');
  shade(g, 2);
  // Speckles, always in the same places — a random pattern that reshuffles
  // on every render reads as noise, not markings.
  for (const [x, y] of [[14, 16], [25, 19], [16, 27], [27, 28], [20, 33]] as const) {
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      if ('BS'.includes(g[y + b][x + a])) g[y + b][x + a] = 'P';
    }
  }

  // A jagged seam that grows downward as hatching nears.
  const CRACK: [number, number][] = [
    [20, 13], [19, 14], [20, 15], [21, 16], [20, 17], [19, 18],
    [20, 19], [21, 20], [20, 21], [19, 22], [20, 23], [21, 24],
  ];
  const shown = Math.round(CRACK.length * Math.max(0, Math.min(1, progress)));
  for (let i = 0; i < shown; i++) {
    const [x, y] = CRACK[i];
    g[y][x] = 'o';
    if (i % 3 === 1) g[y][x + 1] = 'o'; // the odd barb off the main seam
  }

  despike(g);
  outline(g);
  return g;
}

/** Ground shadow for the egg, which has no `Proportions` entry. */
export function buildEggShadow(): Grid {
  const g = blank();
  fill(g, ellipse(20, 36, 7, 1.6), 'o');
  return g;
}
