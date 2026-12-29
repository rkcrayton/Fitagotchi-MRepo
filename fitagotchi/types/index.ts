/**
 * Shared app types.
 *
 * The pet model lives in `./pet` — it grew large enough (species, stages,
 * moods, outfits, evolution math) to deserve its own file. It's re-exported
 * here so existing `@/types` imports keep working.
 */

export * from './pet';

import { AccessoryId, PetOutfit, SpeciesId } from './pet';

// ============================================
// PET STATE
// ============================================

export interface PetState {
  name: string;
  speciesId: SpeciesId;
  /** 0-100. Drives mood. */
  health: number;
  /** Lifetime XP from workouts. Drives the evolution stage. */
  xp: number;
  outfit: PetOutfit;
  unlockedSpecies: SpeciesId[];
  unlockedAccessories: AccessoryId[];
  lastWorkoutDate: string | null;
  /**
   * How far health decay has already been charged up to. Kept separate
   * from `lastWorkoutDate` so decay can be applied repeatedly without
   * charging the same day twice. See `checkHealthDecay`.
   */
  lastDecayAt: string | null;
  lastFedAt: string | null;
  createdAt: string;
  /** False until the user has picked a pet and named it. */
  hasOnboarded: boolean;
}

// ============================================
// LOGIN
// ============================================

export interface LoginState {
  email: string;
  password: string;
  isLoggedIn: boolean;
  _hasHydrated: boolean;
}

// ============================================
// WORKOUTS
// ============================================

export type WorkoutType =
  | 'cardio'
  | 'strength'
  | 'yoga'
  | 'walking'
  | 'running'
  | 'cycling'
  | 'swimming'
  | 'other';

export type WorkoutIntensity = 'light' | 'moderate' | 'intense';

export interface Workout {
  id: string;
  type: WorkoutType;
  duration: number; // minutes
  intensity: WorkoutIntensity;
  date: string; // ISO string
  source: 'manual' | 'health-api';
}
