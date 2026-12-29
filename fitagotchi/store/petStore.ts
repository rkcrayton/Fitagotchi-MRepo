import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { createAppStorage } from './persistStorage';
import { PetState, WorkoutIntensity } from '@/types';
import {
  AccessoryId,
  AccessorySlot,
  EMPTY_OUTFIT,
  PetActivity,
  PetStage,
  SpeciesId,
  stageForXp,
} from '@/types/pet';
import { STARTER_ACCESSORIES } from '@/constants/accessories';
import { STARTER_SPECIES } from '@/constants/species';

/**
 * ===========================================
 * PET STORE
 * ===========================================
 *
 * Owns everything about the creature itself: who it is, how it's doing,
 * how grown it is, and what it's wearing.
 *
 * Two things deliberately live *outside* persisted state:
 *
 *  - `activity` (sleeping / eating / celebrating) is transient. It's kept
 *    in the store but never written to storage, because a pet that was
 *    mid-celebration when you closed the app shouldn't still be
 *    celebrating three days later.
 *
 *  - Derived values (mood, stage, stage progress) are computed from
 *    health and XP at render time rather than stored, so they can never
 *    drift out of sync.
 */

// ============================================
// TUNING
// ============================================

/** How much XP a workout is worth. Mirrors the health formula's shape. */
const XP_INTENSITY_MULTIPLIER: Record<WorkoutIntensity, number> = {
  light: 1,
  moderate: 1.3,
  intense: 1.7,
};

export function xpForWorkout(duration: number, intensity: WorkoutIntensity): number {
  // 1 XP per minute, scaled by intensity, plus a flat 5 for showing up.
  return Math.round((5 + duration) * XP_INTENSITY_MULTIPLIER[intensity]);
}

/** Health lost per full day without a workout. */
const DECAY_PER_DAY = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Health restored by feeding, and the cooldown between meals. */
const FEED_HEALTH = 3;
const FEED_COOLDOWN_MS = 4 * 60 * 60 * 1000;

/** How long transient activities stay on screen. */
const CELEBRATE_MS = 3200;
const EAT_MS = 2600;

/** Below this, the pet reads as genuinely unwell. */
const SICK_THRESHOLD = 15;

// ============================================
// STORE SHAPE
// ============================================

interface PetStore extends PetState {
  // --- transient (not persisted) ---
  /** Temporary activity override, with the timestamp it expires at. */
  transient: { activity: PetActivity; until: number } | null;
  /**
   * Manual sleep control. `null` follows the clock (asleep overnight),
   * `true` is a forced nap, `false` means the user woke it up.
   */
  sleepOverride: boolean | null;

  // --- identity ---
  setName: (name: string) => void;
  setSpecies: (id: SpeciesId) => void;
  completeOnboarding: (name: string, species: SpeciesId) => void;

  // --- health & growth ---
  addHealth: (amount: number) => void;
  decreaseHealth: (amount: number) => void;
  addXp: (amount: number) => void;
  setLastWorkoutDate: (date: string) => void;
  checkHealthDecay: () => void;
  /** Logs the effects of a workout: health, XP, timestamp and a celebration. */
  recordWorkout: (duration: number, intensity: WorkoutIntensity) => {
    healthGain: number;
    xpGain: number;
    evolvedTo: PetStage | null;
  };

  // --- care ---
  feed: () => boolean;
  canFeed: () => boolean;
  toggleSleep: () => void;
  wake: () => void;
  celebrate: () => void;

  // --- cosmetics ---
  wear: (slot: AccessorySlot, id: AccessoryId) => void;
  unlock: (species: SpeciesId[], accessories: AccessoryId[]) => {
    species: SpeciesId[];
    accessories: AccessoryId[];
  };
}

// ============================================
// STORE
// ============================================

export const usePetStore = create<PetStore>()(
  persist(
    (set, get) => ({
      // ---- persisted ----
      name: 'Buddy',
      speciesId: 'pup',
      health: 100,
      xp: 0,
      outfit: { ...EMPTY_OUTFIT },
      unlockedSpecies: [...STARTER_SPECIES],
      unlockedAccessories: [...STARTER_ACCESSORIES],
      lastWorkoutDate: null,
      lastDecayAt: null,
      lastFedAt: null,
      createdAt: new Date().toISOString(),
      hasOnboarded: false,

      // ---- transient ----
      transient: null,
      sleepOverride: null,

      // ============================================
      // IDENTITY
      // ============================================

      setName: (name) => set({ name: name.trim() || 'Buddy' }),

      setSpecies: (speciesId) => set({ speciesId }),

      completeOnboarding: (name, speciesId) =>
        set({
          name: name.trim() || 'Buddy',
          speciesId,
          hasOnboarded: true,
          createdAt: new Date().toISOString(),
        }),

      // ============================================
      // HEALTH & GROWTH
      // ============================================

      addHealth: (amount) =>
        set((state) => ({ health: Math.min(100, state.health + amount) })),

      decreaseHealth: (amount) =>
        set((state) => ({ health: Math.max(0, state.health - amount) })),

      addXp: (amount) => set((state) => ({ xp: state.xp + Math.max(0, amount) })),

      // A workout clears the slate: nothing before now is owed any more.
      setLastWorkoutDate: (date) => set({ lastWorkoutDate: date, lastDecayAt: date }),

      /**
       * Charges health for whole days gone by without a workout.
       *
       * This has to be idempotent: it runs on every mount of the home
       * screen and every time the app comes back to the foreground, and
       * the pet must not be charged twice for the same day. So rather
       * than recomputing the total from `lastWorkoutDate` each call, we
       * keep an anchor — `lastDecayAt` — marking the point everything up
       * to which has already been paid for, and advance it as we charge.
       *
       * The anchor only ever moves in whole days, so the part-day
       * remainder carries over and still counts toward the next one.
       */
      checkHealthDecay: () => {
        const { lastWorkoutDate, lastDecayAt, createdAt, health } = get();

        // A pet that has never worked out decays from its adoption day —
        // otherwise doing nothing at all would be free.
        const anchorIso = lastDecayAt ?? lastWorkoutDate ?? createdAt;
        if (!anchorIso) return;

        const anchor = new Date(anchorIso).getTime();
        if (Number.isNaN(anchor)) return;

        const daysWithout = Math.floor((Date.now() - anchor) / DAY_MS);
        if (daysWithout <= 0) return;

        set({
          health: Math.max(0, health - daysWithout * DECAY_PER_DAY),
          lastDecayAt: new Date(anchor + daysWithout * DAY_MS).toISOString(),
        });
      },

      recordWorkout: (duration, intensity) => {
        const before = get();
        const stageBefore = stageForXp(before.xp);

        // Health gain uses the same curve as the workout store so the
        // preview the user saw before submitting is what they get.
        const healthGain = Math.round(
          (10 + Math.floor(duration / 10)) *
            ({ light: 1, moderate: 1.25, intense: 1.5 }[intensity])
        );
        const xpGain = xpForWorkout(duration, intensity);

        const xp = before.xp + xpGain;
        const stageAfter = stageForXp(xp);
        const now = new Date().toISOString();

        set({
          health: Math.min(100, before.health + healthGain),
          xp,
          lastWorkoutDate: now,
          lastDecayAt: now,
          // Working out always wakes the pet up and makes it happy.
          sleepOverride: false,
          transient: { activity: 'celebrating', until: Date.now() + CELEBRATE_MS },
        });

        return {
          healthGain,
          xpGain,
          evolvedTo: stageAfter !== stageBefore ? stageAfter : null,
        };
      },

      // ============================================
      // CARE
      // ============================================

      canFeed: () => {
        const { lastFedAt } = get();
        if (!lastFedAt) return true;
        return Date.now() - new Date(lastFedAt).getTime() > FEED_COOLDOWN_MS;
      },

      feed: () => {
        if (!get().canFeed()) return false;

        set((state) => ({
          health: Math.min(100, state.health + FEED_HEALTH),
          lastFedAt: new Date().toISOString(),
          sleepOverride: false,
          transient: { activity: 'eating', until: Date.now() + EAT_MS },
        }));
        return true;
      },

      toggleSleep: () =>
        set((state) => ({
          // Flip relative to what's actually on screen right now, so the
          // button always does what its label says.
          sleepOverride: !isAsleepNow(state.sleepOverride),
          transient: null,
        })),

      wake: () => set({ sleepOverride: false }),

      celebrate: () =>
        set({ transient: { activity: 'celebrating', until: Date.now() + CELEBRATE_MS } }),

      // ============================================
      // COSMETICS
      // ============================================

      wear: (slot, id) =>
        set((state) => ({
          // Tapping the item you're already wearing takes it off.
          outfit: { ...state.outfit, [slot]: state.outfit[slot] === id ? 'none' : id },
        })),

      unlock: (species, accessories) => {
        const state = get();
        const newSpecies = species.filter((s) => !state.unlockedSpecies.includes(s));
        const newAccessories = accessories.filter(
          (a) => !state.unlockedAccessories.includes(a)
        );

        if (newSpecies.length || newAccessories.length) {
          set({
            unlockedSpecies: [...state.unlockedSpecies, ...newSpecies],
            unlockedAccessories: [...state.unlockedAccessories, ...newAccessories],
          });
        }

        return { species: newSpecies, accessories: newAccessories };
      },
    }),
    {
      name: 'pet-storage',
      version: 2,
      storage: createAppStorage(),

      // Transient fields are intentionally left out.
      partialize: (state) => ({
        name: state.name,
        speciesId: state.speciesId,
        health: state.health,
        xp: state.xp,
        outfit: state.outfit,
        unlockedSpecies: state.unlockedSpecies,
        unlockedAccessories: state.unlockedAccessories,
        lastWorkoutDate: state.lastWorkoutDate,
        lastDecayAt: state.lastDecayAt,
        lastFedAt: state.lastFedAt,
        createdAt: state.createdAt,
        hasOnboarded: state.hasOnboarded,
      }),

      /**
       * v1 stored only { name, health, lastWorkoutDate, createdAt }.
       * Existing pets keep their name and health, start as a Pup, and are
       * treated as already onboarded so they aren't sent back through the
       * adoption flow.
       */
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as Partial<PetState>;
        if (version >= 2) return old as PetState;

        return {
          name: old.name ?? 'Buddy',
          speciesId: 'pup',
          health: old.health ?? 100,
          xp: 0,
          outfit: { ...EMPTY_OUTFIT },
          unlockedSpecies: [...STARTER_SPECIES],
          unlockedAccessories: [...STARTER_ACCESSORIES],
          lastWorkoutDate: old.lastWorkoutDate ?? null,
          lastDecayAt: null,
          lastFedAt: null,
          createdAt: old.createdAt ?? new Date().toISOString(),
          hasOnboarded: true,
        } as PetState;
      },
    }
  )
);

// ============================================
// DERIVED: WHAT IS THE PET DOING?
// ============================================

/** Pets doze between 10pm and 6am unless the user says otherwise. */
function isNight(now = new Date()): boolean {
  const hour = now.getHours();
  return hour >= 22 || hour < 6;
}

function isAsleepNow(sleepOverride: boolean | null): boolean {
  return sleepOverride ?? isNight();
}

/**
 * Resolves the pet's current activity from transient state, the clock and
 * its health. Call this from a component — it reads the clock, so it has
 * to run at render time rather than being stored.
 */
export function resolveActivity(
  transient: PetStore['transient'],
  sleepOverride: boolean | null,
  health: number
): PetActivity {
  if (transient && Date.now() < transient.until) return transient.activity;
  if (isAsleepNow(sleepOverride)) return 'sleeping';
  if (health < SICK_THRESHOLD) return 'sick';
  return 'idle';
}

export { isAsleepNow, SICK_THRESHOLD, FEED_COOLDOWN_MS };
