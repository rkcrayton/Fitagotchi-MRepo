/**
 * ===========================================
 * UNLOCKS
 * ===========================================
 *
 * Species and accessories are earned from workout milestones. Both use the
 * same `UnlockRule` shape, so one evaluator covers them.
 *
 * Pure functions — the caller decides what to do with the result.
 */

import { ACCESSORIES } from '@/constants/accessories';
import { SPECIES_LIST, UnlockRule, describeUnlock } from '@/constants/species';
import { AccessoryId, SpeciesId } from '@/types/pet';
import { WorkoutSummary } from './statsCalculator';

export interface UnlockProgress {
  met: boolean;
  /** 0-1 toward the requirement. */
  ratio: number;
  current: number;
  target: number;
  label: string;
}

export function evaluateRule(rule: UnlockRule, summary: WorkoutSummary): UnlockProgress {
  if (rule.kind === 'starter') {
    return { met: true, ratio: 1, current: 1, target: 1, label: describeUnlock(rule) };
  }

  const current =
    rule.kind === 'totalWorkouts'
      ? summary.totalWorkouts
      : rule.kind === 'totalMinutes'
        ? summary.totalMinutes
        : summary.currentStreak;

  return {
    met: current >= rule.value,
    ratio: Math.min(1, current / rule.value),
    current,
    target: rule.value,
    label: describeUnlock(rule),
  };
}

/**
 * Everything the user has now earned. Includes things they already own —
 * the store filters those out, which keeps this function pure and makes it
 * safe to call on every app open.
 */
export function evaluateUnlocks(summary: WorkoutSummary): {
  species: SpeciesId[];
  accessories: AccessoryId[];
} {
  return {
    species: SPECIES_LIST.filter((s) => evaluateRule(s.unlock, summary).met).map((s) => s.id),
    accessories: ACCESSORIES.filter((a) => evaluateRule(a.unlock, summary).met).map((a) => a.id),
  };
}
