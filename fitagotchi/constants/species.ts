/**
 * ===========================================
 * SPECIES REGISTRY
 * ===========================================
 *
 * A species is pure data: a palette plus a handful of shape traits. The
 * SVG renderer in `components/pet/` reads these and assembles the creature,
 * so adding a sixth pet means adding an entry here — no new drawing code.
 */

import { SpeciesId } from '@/types/pet';

// ============================================
// SHAPE TRAITS
// ============================================

/** Ears sit on top of the head and are mirrored left/right. */
export type EarShape = 'floppy' | 'pointy' | 'horn' | 'frill' | 'none';

/** Tails attach behind the body at hip height. */
export type TailShape = 'curl' | 'long' | 'spade' | 'paddle' | 'none';

/** Body markings, drawn clipped to the body silhouette. */
export type PatternKind = 'none' | 'spots' | 'stripes' | 'scales' | 'gloss';

/** Extra flourish that only appears from the teen stage onward. */
export type SpeciesExtra = 'none' | 'wings' | 'gills';

// ============================================
// PALETTE
// ============================================

export interface SpeciesPalette {
  /** Main body fill. */
  body: string;
  /** Shading on the lower body / underside of limbs. */
  bodyShade: string;
  /** Belly, muzzle and paw pads — the lighter counter-shape. */
  belly: string;
  /** Inside of the ears, also used for frills and wing membrane. */
  earInner: string;
  /** Cheek blush. */
  cheek: string;
  /** Markings (spots/stripes/scales). */
  pattern: string;
  /** Eye and outline ink. Warm near-black rather than pure black. */
  ink: string;
}

// ============================================
// UNLOCKS
// ============================================

export type UnlockRule =
  | { kind: 'starter' }
  | { kind: 'totalWorkouts'; value: number }
  | { kind: 'streak'; value: number }
  | { kind: 'totalMinutes'; value: number };

export function describeUnlock(rule: UnlockRule): string {
  switch (rule.kind) {
    case 'starter':
      return 'Available from the start';
    case 'totalWorkouts':
      return `Log ${rule.value} workouts`;
    case 'streak':
      return `Reach a ${rule.value}-day streak`;
    case 'totalMinutes':
      return `Log ${rule.value} total minutes`;
  }
}

// ============================================
// SPECIES
// ============================================

export interface Species {
  id: SpeciesId;
  name: string;
  tagline: string;
  palette: SpeciesPalette;
  ears: EarShape;
  tail: TailShape;
  pattern: PatternKind;
  extra: SpeciesExtra;
  unlock: UnlockRule;
  /** Egg shell colors, so the pre-hatch stage hints at what's inside. */
  egg: { shell: string; shellShade: string; speck: string };
}

export const SPECIES: Record<SpeciesId, Species> = {
  pup: {
    id: 'pup',
    name: 'Pup',
    tagline: 'Loyal, bouncy, and always ready for a walk.',
    palette: {
      body: '#E8A866',
      bodyShade: '#D08F4E',
      belly: '#FBE4C4',
      earInner: '#C97F48',
      cheek: '#F08A74',
      pattern: '#C0783E',
      ink: '#3A2B22',
    },
    ears: 'floppy',
    tail: 'curl',
    pattern: 'spots',
    extra: 'none',
    unlock: { kind: 'starter' },
    egg: { shell: '#F5DBB6', shellShade: '#DCBA8C', speck: '#C4955D' },
  },

  kit: {
    id: 'kit',
    name: 'Kit',
    tagline: 'Quiet and quick. Naps hard, trains harder.',
    palette: {
      body: '#8E9CC2',
      bodyShade: '#7482A8',
      belly: '#E4E9F5',
      earInner: '#E6A9B8',
      cheek: '#E88FA3',
      pattern: '#66739A',
      ink: '#2B3047',
    },
    ears: 'pointy',
    tail: 'long',
    pattern: 'stripes',
    extra: 'none',
    unlock: { kind: 'starter' },
    egg: { shell: '#DCE3F2', shellShade: '#B5C2DE', speck: '#8894BB' },
  },

  axo: {
    id: 'axo',
    name: 'Axo',
    tagline: 'Soft, strange, and endlessly cheerful.',
    palette: {
      body: '#F2A7C3',
      bodyShade: '#DE8CAC',
      belly: '#FDE0EA',
      earInner: '#F47CA6',
      cheek: '#EF6F97',
      pattern: '#E08AAE',
      ink: '#4A2C3A',
    },
    ears: 'frill',
    tail: 'paddle',
    pattern: 'none',
    extra: 'gills',
    unlock: { kind: 'totalWorkouts', value: 10 },
    egg: { shell: '#FAD2E3', shellShade: '#EDA8C6', speck: '#DE87AD' },
  },

  drake: {
    id: 'drake',
    name: 'Drake',
    tagline: 'A small dragon with very large opinions.',
    palette: {
      body: '#6FB894',
      bodyShade: '#55997A',
      belly: '#D9F0E2',
      earInner: '#E8C96B',
      cheek: '#E0876F',
      pattern: '#4E8C6E',
      ink: '#22382E',
    },
    ears: 'horn',
    tail: 'spade',
    pattern: 'scales',
    extra: 'wings',
    unlock: { kind: 'streak', value: 7 },
    egg: { shell: '#CDE7D8', shellShade: '#A2CDB4', speck: '#6FB894' },
  },

  blob: {
    id: 'blob',
    name: 'Blob',
    tagline: 'Technically a liquid. Emotionally a friend.',
    palette: {
      body: '#7FD6CB',
      bodyShade: '#5FBCB1',
      belly: '#D5F6F2',
      earInner: '#A9E8E0',
      cheek: '#6EC0D8',
      pattern: '#FFFFFF',
      ink: '#1F4440',
    },
    ears: 'none',
    tail: 'none',
    pattern: 'gloss',
    extra: 'none',
    unlock: { kind: 'totalMinutes', value: 600 },
    egg: { shell: '#C9EFE9', shellShade: '#99DBD2', speck: '#64C6BB' },
  },
};

export const SPECIES_LIST: Species[] = Object.values(SPECIES);

export const STARTER_SPECIES: SpeciesId[] = SPECIES_LIST.filter(
  (s) => s.unlock.kind === 'starter'
).map((s) => s.id);

export function getSpecies(id: SpeciesId): Species {
  return SPECIES[id] ?? SPECIES.pup;
}
