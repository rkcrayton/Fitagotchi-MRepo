/**
 * ===========================================
 * PIXEL MOTION
 * ===========================================
 *
 * Deliberately not continuous sine easing.
 *
 * That engine moves everything on continuous `Easing.inOut(Easing.sin)`
 * loops. Perfectly smooth, perfectly periodic, perfectly symmetric, never
 * stops — which is exactly what makes a character read as generated
 * rather than animated.
 *
 * This one is frame-based, the way sprite animation actually works:
 *
 *  - **Snap and hold.** Values jump between whole-pixel positions and sit
 *    there. `withTiming(v, { duration: 0 })` behind a `withDelay` is a
 *    held frame. Nothing tweens.
 *  - **Anticipation.** A hop dips down before it rises.
 *  - **Follow-through.** Ears and tail lag the body by a frame instead of
 *    running on their own private clock, so the parts feel connected.
 *  - **Idle breaks.** Every several seconds the pet does a one-off thing —
 *    an ear twitch, a look around, a wag, a hop. Irregularity is what
 *    sells "alive"; a loop that never varies reads as a screensaver.
 *
 * All offsets are in sprite pixels. The renderer multiplies by the pixel
 * scale and rounds, so nothing ever lands off-grid.
 */

import { useCallback, useEffect } from 'react';
import {
  cancelAnimation,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { PetActivity, PetMood } from '@/types/pet';

/** A held frame: keep the current value for `hold` ms, then snap to `v`. */
function frame(v: number, hold: number) {
  return withDelay(hold, withTiming(v, { duration: 0 }));
}

function sequence(steps: [value: number, hold: number][]) {
  const [first, ...rest] = steps.map(([v, h]) => frame(v, h));
  return rest.length ? withSequence(first, ...rest) : first;
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * How lively each mood is, 0-1. Nearly every timing below scales off
 * this, so tuning the feel of the whole app is mostly tuning this table.
 */
const MOOD_ENERGY: Record<PetMood, number> = {
  happy: 1,
  content: 0.78,
  tired: 0.5,
  sad: 0.34,
  weak: 0.18,
};

export function energyForMood(mood: PetMood): number {
  return MOOD_ENERGY[mood];
}

export interface PixelMotion {
  bodyY: SharedValue<number>;
  headY: SharedValue<number>;
  headX: SharedValue<number>;
  earY: SharedValue<number>;
  tailY: SharedValue<number>;
  tailX: SharedValue<number>;
  /** 0 = eyes open, 1 = eyes shut. Swaps the head frame, not a transform. */
  blink: SharedValue<number>;
  /** Squash offsets, added on top of the idle motion. See `poke`. */
  pokeBody: SharedValue<number>;
  pokeHead: SharedValue<number>;
  /** Run the squash-and-recover. Safe to call mid-animation. */
  poke: () => void;
}

export interface PixelMotionArgs {
  mood: PetMood;
  activity: PetActivity;
  animated?: boolean;
}

export function usePixelMotion({ mood, activity, animated = true }: PixelMotionArgs): PixelMotion {
  const bodyY = useSharedValue(0);
  const headY = useSharedValue(0);
  const headX = useSharedValue(0);
  const earY = useSharedValue(0);
  const tailY = useSharedValue(0);
  const tailX = useSharedValue(0);
  const blink = useSharedValue(0);
  // Kept separate from bodyY/headY so a poke can land mid-breath without
  // the two fighting over one value — they're summed at render time.
  const pokeBody = useSharedValue(0);
  const pokeHead = useSharedValue(0);

  const energy = energyForMood(mood);
  const asleep = activity === 'sleeping';
  const unwell = activity === 'sick' || mood === 'weak';
  const celebrating = activity === 'celebrating';

  // ============================================
  // BREATHING
  // ============================================

  // Two frames. The head drops a pixel a beat after the body, so the
  // creature compresses rather than sliding as one block.
  useEffect(() => {
    if (!animated) {
      bodyY.value = 0;
      headY.value = 0;
      earY.value = 0;
      return;
    }

    // Sleep is slow and deep; a weak pet barely moves at all.
    const beat = asleep ? 1100 : Math.round(900 - energy * 420);
    const BREATH_STEPS = 12;

    const loop = (sv: SharedValue<number>, lag: number, depth: number) => {
      sv.value = withDelay(
        lag,
        withSequence(
          ...Array.from({ length: BREATH_STEPS }, (_, i) =>
            sequence([[i % 2 === 0 ? depth : 0, beat]])
          )
        )
      );
    };

    const run = () => {
      loop(bodyY, 0, 1);
      loop(headY, Math.round(beat * 0.25), 1);
      loop(earY, Math.round(beat * 0.45), 1); // ears trail furthest behind
    };

    run();
    // withSequence can't repeat forever with per-step delays, so the cycle
    // is re-armed on a timer rather than with withRepeat. The interval has
    // to match the sequence's own length — 12 steps of one beat each. Any
    // longer and the pet visibly stops breathing between cycles.
    const timer = setInterval(run, beat * BREATH_STEPS);

    return () => {
      clearInterval(timer);
      cancelAnimation(bodyY);
      cancelAnimation(headY);
      cancelAnimation(earY);
    };
  }, [animated, energy, asleep]);

  // ============================================
  // TAIL
  // ============================================

  useEffect(() => {
    if (!animated || asleep) {
      tailX.value = withTiming(0, { duration: 0 });
      tailY.value = withTiming(0, { duration: 0 });
      return;
    }

    // A slow idle sway; the celebration wag is handled by idle breaks.
    const beat = Math.round(820 - energy * 320);
    const amp = unwell ? 0 : 1;

    const run = () => {
      tailX.value = withSequence(
        ...Array.from({ length: 12 }, (_, i) => sequence([[i % 2 === 0 ? amp : -amp, beat]]))
      );
    };
    run();
    const timer = setInterval(run, beat * 24);

    return () => {
      clearInterval(timer);
      cancelAnimation(tailX);
    };
  }, [animated, energy, asleep, unwell]);

  // ============================================
  // BLINK
  // ============================================

  useEffect(() => {
    if (!animated || asleep || mood === 'weak') {
      blink.value = 0;
      return;
    }

    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const gap = 2200 + Math.random() * (2800 + (1 - energy) * 2600);
      timer = setTimeout(() => {
        // Occasionally a double blink. Costs nothing, reads as alive.
        const double = Math.random() < 0.25;
        blink.value = double
          ? sequence([[1, 0], [0, 90], [1, 110], [0, 90]])
          : sequence([[1, 0], [0, 110]]);
        schedule();
      }, gap);
    };
    schedule();

    return () => clearTimeout(timer);
  }, [animated, energy, asleep, mood]);

  // ============================================
  // IDLE BREAKS
  // ============================================

  useEffect(() => {
    if (!animated || asleep || unwell) return;

    let timer: ReturnType<typeof setTimeout>;

    const earTwitch = () => {
      earY.value = sequence([[-1, 0], [0, 90], [-1, 70], [0, 90]]);
    };

    const lookAround = () => {
      headX.value = sequence([[-1, 0], [-1, 420], [1, 60], [1, 420], [0, 60]]);
    };

    const wag = () => {
      tailX.value = sequence([
        [2, 0], [-2, 90], [2, 90], [-2, 90], [2, 90], [0, 90],
      ]);
    };

    const hop = () => {
      // Anticipation, lift, land, settle. The dip is what makes it land.
      bodyY.value = sequence([[1, 0], [1, 110], [-3, 60], [-3, 150], [0, 70], [1, 40], [0, 70]]);
      headY.value = withDelay(
        40,
        sequence([[1, 0], [1, 110], [-3, 60], [-3, 150], [0, 70], [1, 40], [0, 70]])
      );
      earY.value = withDelay(
        110,
        sequence([[1, 0], [-2, 130], [-2, 120], [1, 90], [0, 80]])
      );
    };

    const breaks = [earTwitch, lookAround, wag, hop, earTwitch, lookAround];

    const schedule = () => {
      // Never the same gap twice — a regular beat is as dead as no beat.
      const gap = 5000 + Math.random() * (7000 + (1 - energy) * 6000);
      timer = setTimeout(() => {
        pick(breaks)();
        schedule();
      }, gap);
    };
    schedule();

    return () => clearTimeout(timer);
  }, [animated, energy, asleep, unwell]);

  // ============================================
  // CELEBRATION
  // ============================================

  useEffect(() => {
    if (!animated || !celebrating) return;

    bodyY.value = sequence([
      [1, 0], [1, 120], [-4, 70], [-4, 160], [0, 80],
      [1, 60], [-3, 90], [-3, 140], [0, 80], [1, 50], [0, 70],
    ]);
    headY.value = withDelay(
      50,
      sequence([[1, 0], [1, 120], [-4, 70], [-4, 160], [0, 80], [1, 60], [-3, 90], [-3, 140], [0, 80]])
    );
    earY.value = withDelay(
      130,
      sequence([[1, 0], [-3, 140], [-3, 120], [1, 100], [-2, 120], [0, 110]])
    );
    tailX.value = sequence([
      [2, 0], [-2, 80], [2, 80], [-2, 80], [2, 80], [-2, 80], [0, 80],
    ]);
  }, [animated, celebrating]);

  // ============================================
  // POKE
  // ============================================

  /**
   * Squash and recover.
   *
   * Done with whole-pixel offsets rather than a scale transform: scaling a
   * pixel sprite by a fraction makes some pixels a device-pixel wider than
   * their neighbours, and the grid visibly shimmers. Sinking the head
   * further than the body compresses the creature instead, which reads as
   * squash without touching a single pixel's size.
   *
   * The recovery overshoots upward before settling — a squash that returns
   * straight to rest looks like a dropped frame rather than a bounce.
   */
  const poke = useCallback(() => {
    if (!animated) return;
    cancelAnimation(pokeBody);
    cancelAnimation(pokeHead);
    // Head sinks furthest and recovers last, so the body leads the bounce.
    pokeBody.value = sequence([[2, 0], [-2, 110], [0, 90]]);
    pokeHead.value = sequence([[3, 0], [-3, 110], [0, 110]]);
  }, [animated, pokeBody, pokeHead]);

  return { bodyY, headY, headX, earY, tailY, tailX, blink, pokeBody, pokeHead, poke };
}
