/**
 * ===========================================
 * usePet
 * ===========================================
 *
 * One hook that hands a screen everything it needs to draw the pet.
 *
 * Mood, stage and activity are all *derived* — never stored — so they can't
 * drift out of sync with health and XP. Activity additionally depends on the
 * wall clock (pets doze overnight, celebrations expire), so this hook keeps
 * a small timer that re-renders exactly when the answer would change,
 * instead of polling on an interval.
 */

import { useEffect, useState } from 'react';

import { usePetStore, resolveActivity } from '@/store/petStore';
import { useWorkoutStore } from '@/store/workoutStore';
import { calculateWorkoutSummary } from '@/utils/statsCalculator';
import { evaluateUnlocks } from '@/utils/unlocks';
import { getMoodFromHealth, getStageProgress } from '@/types/pet';

export function usePet() {
  const pet = usePetStore();

  // Bumping this forces a re-render so `resolveActivity` is re-evaluated.
  const [, setTick] = useState(0);
  const { transient, sleepOverride, health } = pet;

  useEffect(() => {
    // Wake up the moment a transient activity ends...
    if (transient) {
      const ms = transient.until - Date.now();
      if (ms > 0) {
        const timer = setTimeout(() => setTick((n) => n + 1), ms + 30);
        return () => clearTimeout(timer);
      }
    }

    // ...otherwise check back at the next minute boundary, which is enough
    // to catch the pet drifting off to sleep at 10pm.
    const timer = setTimeout(() => setTick((n) => n + 1), 60_000);
    return () => clearTimeout(timer);
  }, [transient, sleepOverride]);

  const mood = getMoodFromHealth(health);
  const activity = resolveActivity(transient, sleepOverride, health);
  const progress = getStageProgress(pet.xp);

  return {
    ...pet,
    mood,
    activity,
    stage: progress.stage,
    progress,
    isAsleep: activity === 'sleeping',
  };
}

/**
 * Grants any species/accessories the user has earned.
 *
 * Mount this once (the tab layout does) — it re-checks whenever the workout
 * list changes, which covers both app launch and logging a new workout.
 */
export function useUnlockSync() {
  const workouts = useWorkoutStore((s) => s.workouts);
  const unlock = usePetStore((s) => s.unlock);

  useEffect(() => {
    const earned = evaluateUnlocks(calculateWorkoutSummary(workouts));
    unlock(earned.species, earned.accessories);
  }, [workouts, unlock]);
}
