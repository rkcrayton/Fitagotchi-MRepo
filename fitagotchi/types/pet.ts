/**
 * ===========================================
 * PET MODEL
 * ===========================================
 *
 * A pet is described by four independent axes. Keeping them separate is
 * what lets one SVG renderer cover every combination:
 *
 *   species   — which creature (silhouette + palette)
 *   stage     — how grown it is (proportions), earned with XP
 *   mood      — how it feels (face + animation energy), derived from health
 *   activity  — what it's doing right now (sleeping, eating, celebrating…)
 */

// ============================================
// AXES
// ============================================

export type SpeciesId = 'pup' | 'kit' | 'drake' | 'axo' | 'blob';

export type PetStage = 'egg' | 'baby' | 'teen' | 'adult';

export type PetMood = 'happy' | 'content' | 'tired' | 'sad' | 'weak';

/**
 * What the pet is visibly doing. `idle` means "just being itself", and the
 * mood drives the expression. The others temporarily take over the face
 * and animation regardless of mood.
 */
export type PetActivity = 'idle' | 'sleeping' | 'eating' | 'celebrating' | 'sick';

// ============================================
// ACCESSORIES
// ============================================

export type AccessorySlot = 'hat' | 'face' | 'neck';

export type AccessoryId =
  | 'none'
  // hats
  | 'cap'
  | 'headband'
  | 'crown'
  | 'flower'
  | 'beanie'
  // face
  | 'shades'
  | 'goggles'
  // neck
  | 'collar'
  | 'scarf'
  | 'medal';

/** What the pet is currently wearing, one item per slot. */
export type PetOutfit = Record<AccessorySlot, AccessoryId>;

export const EMPTY_OUTFIT: PetOutfit = { hat: 'none', face: 'none', neck: 'none' };

// ============================================
// MOOD FROM HEALTH
// ============================================

export function getMoodFromHealth(health: number): PetMood {
  if (health >= 80) return 'happy';
  if (health >= 60) return 'content';
  if (health >= 40) return 'tired';
  if (health >= 20) return 'sad';
  return 'weak';
}

/** Short first-person line the pet "says" on the home screen. */
export const MOOD_LINES: Record<PetMood, string> = {
  happy: "I feel amazing! Let's keep it going.",
  content: "I'm doing alright today.",
  tired: 'I could really use a workout...',
  sad: 'Please exercise with me?',
  weak: "I'm not doing so well. I need you.",
};

export const MOOD_LABELS: Record<PetMood, string> = {
  happy: 'Thriving',
  content: 'Content',
  tired: 'Tired',
  sad: 'Sad',
  weak: 'Weak',
};

// ============================================
// EVOLUTION
// ============================================

/**
 * XP is earned from workouts (see `xpForWorkout`). These are the totals
 * required to *enter* each stage.
 */
export const STAGE_THRESHOLDS: Record<PetStage, number> = {
  egg: 0,
  baby: 40,
  teen: 200,
  adult: 550,
};

export const STAGE_ORDER: PetStage[] = ['egg', 'baby', 'teen', 'adult'];

export const STAGE_LABELS: Record<PetStage, string> = {
  egg: 'Egg',
  baby: 'Baby',
  teen: 'Teen',
  adult: 'Adult',
};

export function stageForXp(xp: number): PetStage {
  // Walk backwards and return the first stage whose threshold is met.
  for (let i = STAGE_ORDER.length - 1; i >= 0; i--) {
    const stage = STAGE_ORDER[i];
    if (xp >= STAGE_THRESHOLDS[stage]) return stage;
  }
  return 'egg';
}

export interface StageProgress {
  stage: PetStage;
  nextStage: PetStage | null;
  /** 0-1 through the current stage. 1 when fully grown. */
  ratio: number;
  xpIntoStage: number;
  xpForStage: number;
  xpToNextStage: number;
}

export function getStageProgress(xp: number): StageProgress {
  const stage = stageForXp(xp);
  const index = STAGE_ORDER.indexOf(stage);
  const nextStage = index < STAGE_ORDER.length - 1 ? STAGE_ORDER[index + 1] : null;

  if (!nextStage) {
    return {
      stage,
      nextStage: null,
      ratio: 1,
      xpIntoStage: 0,
      xpForStage: 0,
      xpToNextStage: 0,
    };
  }

  const floor = STAGE_THRESHOLDS[stage];
  const ceiling = STAGE_THRESHOLDS[nextStage];
  const xpIntoStage = xp - floor;
  const xpForStage = ceiling - floor;

  return {
    stage,
    nextStage,
    ratio: Math.min(1, Math.max(0, xpIntoStage / xpForStage)),
    xpIntoStage,
    xpForStage,
    xpToNextStage: Math.max(0, ceiling - xp),
  };
}
