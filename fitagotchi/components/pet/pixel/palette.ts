/**
 * Colour derivation for pixel sprites.
 *
 * Kept out of the renderer so it can be exercised without React Native —
 * the sprite preview harness bundles this directly.
 */

import type { SpeciesPalette } from '@/constants/species';
import type { Slot } from './sprite';

export function toRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export function toHex([r, g, b]: [number, number, number]): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function darken(hex: string, amount: number): string {
  const [r, g, b] = toRgb(hex);
  return toHex([r * (1 - amount), g * (1 - amount), b * (1 - amount)]);
}

/** Push a color away from grey. Flat pastels are a big part of why the
 *  vector pets read as generic. */
export function saturate(hex: string, amount: number): string {
  const [r, g, b] = toRgb(hex);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return toHex([
    lum + (r - lum) * (1 + amount),
    lum + (g - lum) * (1 + amount),
    lum + (b - lum) * (1 + amount),
  ]);
}

export type SlotColors = Record<Exclude<Slot, '.'>, string>;

/**
 * Species palettes are tuned for soft, outline-free vector shapes. Pixel
 * art wants the opposite: a near-black outline and more saturation, or it
 * turns to mud at this size. Derived here rather than edited into
 * `species.ts` so the existing SVG pets are untouched.
 */
export function pixelPalette(p: SpeciesPalette): SlotColors {
  return {
    o: darken(p.ink, 0.42),
    B: saturate(p.body, 0.22),
    S: saturate(darken(p.bodyShade, 0.08), 0.22),
    L: p.belly,
    E: saturate(p.earInner, 0.12),
    C: saturate(p.cheek, 0.18),
    K: darken(p.ink, 0.25),
    W: '#FFFFFF',
    // Markings need real separation from the body or they vanish.
    P: darken(saturate(p.pattern, 0.3), 0.16),
    // Placeholders. Accessory layers are drawn with their own map — see
    // `accessoryColors` — so these are only ever a visible fallback if a
    // body layer somehow uses an accessory slot.
    A: p.ink,
    a: p.ink,
  };
}


/**
 * A colour map for one accessory layer: the species outline, so worn items
 * share the pet's linework, plus the item's own two colours.
 */
export function accessoryColors(
  base: SlotColors,
  primary: string,
  secondary: string
): SlotColors {
  return { ...base, A: primary, a: secondary };
}
