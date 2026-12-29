/**
 * ===========================================
 * PIXEL ACCESSORIES
 * ===========================================
 *
 * Pixel counterparts to the SVG accessories in `../parts/Accessories`.
 * Each builder returns a grid drawn in two slots — `A` (the item's primary
 * colour) and `a` (its secondary) — plus `o` for the outline. Those slots
 * are filled from the worn item at render time, so one builder covers every
 * colourway and the sprite never needs to know what a "Gold Crown" is.
 *
 * Everything is positioned from the stage's own proportions rather than
 * fixed canvas coordinates: a baby's head is smaller and lower than an
 * adult's, and a hat pinned to absolute pixels floats off it.
 *
 * Head items ride in the head layer and neck items in the body layer, so
 * they inherit the nod and the breathe for free — a hat animated
 * separately from the head it sits on slides around during the bob.
 */

import { AccessoryId, AccessorySlot } from '@/types/pet';

import { Grid, Proportions, STAGES, blank, ellipse, fill, outline } from './sprite';
import type { PetStage } from '@/types/pet';

/** Fills a rectangle, clipped to the canvas. */
function box(g: Grid, x0: number, y0: number, w: number, h: number, ch: 'A' | 'a') {
  for (let y = Math.round(y0); y < Math.round(y0) + h; y++) {
    for (let x = Math.round(x0); x < Math.round(x0) + w; x++) {
      if (y >= 0 && y < g.length && x >= 0 && x < g.length) g[y][x] = ch;
    }
  }
}

// ============================================
// HEAD
// ============================================

function buildHat(id: AccessoryId, p: Proportions): Grid | null {
  const g = blank();
  const top = p.headCy - p.headRy; // crown of the skull
  const r = p.headRx;
  // Head items perch on the crown rather than sitting down over it. There
  // are only ~5 rows between the crown and the brows, so a dome centred on
  // the skull lands squarely on the eyes — at every stage, and worst on a
  // baby, whose head is shallowest.
  const hy = top + p.headRy * 0.05;
  const hr = p.headRy * 0.3;

  if (id === 'cap') {
    // Dome plus a brim out to one side. A centred brim reads as a visor.
    fill(g, ellipse(20, hy, r * 0.8, hr + 0.6), 'A');
    const brim = Math.round(hy + hr * 0.6);
    for (let y = brim; y <= brim + 1; y++) {
      for (let x = 20; x < 20 + Math.round(r * 1.05); x++) {
        if (y >= 0 && y < 40 && x < 40) g[y][x] = 'a';
      }
    }
    box(g, 20 - r * 0.8, brim, Math.round(r * 1.6), 1, 'a');
  } else if (id === 'flower') {
    // Tucked behind one ear rather than centred — centred reads as a bow.
    const cx = Math.round(20 - r * 0.72);
    const cy = Math.round(hy + 1);
    for (const [dx, dy] of [[0, -2], [-2, 0], [2, 0], [0, 2]] as const) {
      box(g, cx + dx - 1, cy + dy - 1, 2, 2, 'A');
    }
    box(g, cx - 1, cy - 1, 2, 2, 'a');
  } else if (id === 'headband') {
    const by = Math.round(hy + hr * 0.8);
    box(g, 20 - r * 0.9, by, Math.round(r * 1.8), 2, 'A');
    box(g, 20 - r * 0.3, by, Math.round(r * 0.6), 2, 'a');
  } else if (id === 'beanie') {
    fill(g, ellipse(20, hy + 0.5, r * 0.86, hr + 1), 'A');
    box(g, 20 - r * 0.86, hy + hr * 0.8, Math.round(r * 1.72), 2, 'a');
    box(g, 19, hy - hr - 1.5, 2, 2, 'a'); // pom
  } else if (id === 'crown') {
    const w = Math.round(r * 1.3);
    const x0 = 20 - Math.round(r * 0.65);
    const by = Math.round(hy);
    box(g, x0, by, w, 3, 'A');
    // Three points. Even spacing matters more than height here.
    for (const k of [0, 1, 2]) {
      const px = x0 + Math.round((k * (w - 2)) / 2);
      box(g, px, by - 2, 2, 2, 'a');
    }
  } else {
    return null;
  }

  outline(g);
  return g;
}

// ============================================
// FACE
// ============================================

function buildFace(id: AccessoryId, p: Proportions): Grid | null {
  const g = blank();
  const ey = Math.round(p.headCy - 2);

  if (id === 'shades') {
    box(g, 9, ey, 9, 4, 'A');
    box(g, 22, ey, 9, 4, 'A');
    box(g, 18, ey + 1, 4, 1, 'a'); // bridge
    box(g, 10, ey + 1, 3, 1, 'a'); // glare
  } else if (id === 'goggles') {
    fill(g, ellipse(13, ey + 2, 4, 3.4), 'A');
    fill(g, ellipse(27, ey + 2, 4, 3.4), 'A');
    fill(g, ellipse(13, ey + 2, 2.2, 1.8), 'a');
    fill(g, ellipse(27, ey + 2, 2.2, 1.8), 'a');
    box(g, 17, ey + 2, 6, 1, 'A'); // strap between the lenses
  } else {
    return null;
  }

  outline(g);
  return g;
}

// ============================================
// NECK
// ============================================

function buildNeck(id: AccessoryId, p: Proportions): Grid | null {
  const g = blank();
  // The seam where the head meets the body.
  const y = Math.round(p.bodyCy - p.bodyRy + 1);
  const w = Math.round(p.bodyRx * 1.5);
  const x0 = 20 - Math.round(p.bodyRx * 0.75);

  // A 2px tag on an adult is jewellery; on a baby, whose body is barely
  // 11px across, it's a bib. Detail scales with the body.
  const tag = p.bodyRx > 6 ? 2 : 1;

  if (id === 'collar') {
    box(g, x0, y, w, 2, 'A');
    box(g, 20 - (tag - 1), y + 2, tag, tag, 'a'); // tag
  } else if (id === 'scarf') {
    box(g, x0, y, w, 3, 'A');
    box(g, 20 + Math.round(p.bodyRx * 0.4), y + 3, 3, 4, 'a'); // hanging end
  } else if (id === 'medal') {
    // Ribbon down to a disc on the chest.
    for (let i = 0; i < 4; i++) {
      box(g, 20 - 3 + i, y + i, 1, 1, 'a');
      box(g, 20 + 3 - i, y + i, 1, 1, 'a');
    }
    fill(g, ellipse(20, y + 6, tag + 0.4, tag + 0.4), 'A');
  } else {
    return null;
  }

  outline(g);
  return g;
}

// ============================================
// ENTRY POINT
// ============================================

/**
 * The grid for one worn item, or `null` for an empty slot or an id this
 * renderer doesn't know — an unknown accessory draws nothing rather than
 * throwing, so adding one to the catalogue can't break the home screen.
 */
export function buildAccessory(
  slot: AccessorySlot,
  id: AccessoryId,
  stage: Exclude<PetStage, 'egg'>
): Grid | null {
  if (id === 'none') return null;
  const p = STAGES[stage];
  if (slot === 'hat') return buildHat(id, p);
  if (slot === 'face') return buildFace(id, p);
  if (slot === 'neck') return buildNeck(id, p);
  return null;
}
