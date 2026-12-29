/**
 * ===========================================
 * PET GEOMETRY
 * ===========================================
 *
 * Every pet is drawn into a 200x200 viewBox with the feet resting near
 * y=184, so any size renders identically — just scale the <Svg>.
 *
 * Growing up is expressed purely through proportion: a baby is mostly
 * head with stubby feet, an adult has a smaller head, a tall body, arms
 * and a full tail. The renderer reads these numbers and never hardcodes
 * a coordinate, which is why one component covers all four stages.
 */

import { PetStage } from '@/types/pet';

export const VIEWBOX = 200;
export const GROUND_Y = 186;

export interface PetGeometry {
  /** Head is always centered horizontally. */
  headCy: number;
  headRx: number;
  headRy: number;

  bodyCy: number;
  bodyRx: number;
  bodyRy: number;

  /** Lighter belly counter-shape, drawn over the body. */
  bellyCy: number;
  bellyRx: number;
  bellyRy: number;

  /** Eyes, mirrored around x=100 by `eyeGap`. */
  eyeCy: number;
  eyeGap: number;
  eyeRx: number;
  eyeRy: number;

  /** Muzzle / mouth area. */
  muzzleCy: number;
  muzzleRx: number;
  muzzleRy: number;

  cheekCy: number;
  cheekGap: number;
  cheekR: number;

  /** Feet, mirrored around x=100. */
  footCy: number;
  footGap: number;
  footRx: number;
  footRy: number;

  /** Arms appear from the teen stage on. */
  hasArms: boolean;
  armCy: number;
  armGap: number;
  armRx: number;
  armRy: number;

  /** Multipliers applied to the species' ear and tail shapes. */
  earScale: number;
  tailScale: number;

  /** Wings / gills only show once the pet is past babyhood. */
  showExtra: boolean;

  /** Contact shadow under the pet. */
  shadowRx: number;
}

// ============================================
// PER-STAGE PROPORTIONS
// ============================================

const BABY: PetGeometry = {
  headCy: 92,
  headRx: 49,
  headRy: 45,

  bodyCy: 146,
  bodyRx: 37,
  bodyRy: 34,

  bellyCy: 150,
  bellyRx: 25,
  bellyRy: 23,

  eyeCy: 95,
  eyeGap: 19,
  eyeRx: 6.6,
  eyeRy: 7.4,

  muzzleCy: 111,
  muzzleRx: 17,
  muzzleRy: 12,

  cheekCy: 106,
  cheekGap: 34,
  cheekR: 7,

  footCy: 176,
  footGap: 19,
  footRx: 12.5,
  footRy: 8.5,

  hasArms: false,
  armCy: 0,
  armGap: 0,
  armRx: 0,
  armRy: 0,

  earScale: 0.86,
  tailScale: 0.8,
  showExtra: false,
  shadowRx: 44,
};

const TEEN: PetGeometry = {
  headCy: 79,
  headRx: 42,
  headRy: 39,

  bodyCy: 138,
  bodyRx: 41,
  bodyRy: 41,

  bellyCy: 144,
  bellyRx: 28,
  bellyRy: 28,

  eyeCy: 82,
  eyeGap: 16.5,
  eyeRx: 6,
  eyeRy: 6.8,

  muzzleCy: 96,
  muzzleRx: 15,
  muzzleRy: 11,

  cheekCy: 92,
  cheekGap: 29,
  cheekR: 6.4,

  footCy: 178,
  footGap: 22,
  footRx: 13.5,
  footRy: 9,

  hasArms: true,
  armCy: 140,
  armGap: 42,
  armRx: 9,
  armRy: 15,

  earScale: 1,
  tailScale: 1,
  showExtra: true,
  shadowRx: 50,
};

const ADULT: PetGeometry = {
  headCy: 69,
  headRx: 38,
  headRy: 36,

  bodyCy: 132,
  bodyRx: 46,
  bodyRy: 46,

  bellyCy: 139,
  bellyRx: 32,
  bellyRy: 32,

  eyeCy: 72,
  eyeGap: 15,
  eyeRx: 5.6,
  eyeRy: 6.4,

  muzzleCy: 85,
  muzzleRx: 14,
  muzzleRy: 10.5,

  cheekCy: 81,
  cheekGap: 26,
  cheekR: 6,

  footCy: 180,
  footGap: 26,
  footRx: 14.5,
  footRy: 9.5,

  hasArms: true,
  armCy: 133,
  armGap: 47,
  armRx: 10,
  armRy: 17,

  earScale: 1.12,
  tailScale: 1.18,
  showExtra: true,
  shadowRx: 56,
};

/**
 * The egg has no face or limbs, so it only needs its own shell geometry.
 */
export const EGG_GEOMETRY = {
  cx: 100,
  cy: 120,
  rx: 46,
  ry: 59,
  shadowRx: 40,
};

const GEOMETRY_BY_STAGE: Record<Exclude<PetStage, 'egg'>, PetGeometry> = {
  baby: BABY,
  teen: TEEN,
  adult: ADULT,
};

export function geometryForStage(stage: PetStage): PetGeometry {
  // The egg is drawn separately; fall back to BABY so callers that read
  // geometry unconditionally (e.g. for the contact shadow) stay safe.
  if (stage === 'egg') return BABY;
  return GEOMETRY_BY_STAGE[stage];
}
