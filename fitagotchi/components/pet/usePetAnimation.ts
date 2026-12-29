/**
 * ===========================================
 * PET ANIMATION ENGINE
 * ===========================================
 *
 * All of a pet's motion lives here so the renderer stays declarative.
 *
 * The approach: the pet is drawn as a stack of absolutely-positioned SVG
 * layers that share one 200x200 viewBox, and each layer is wrapped in an
 * `Animated.View`. That means every bit of motion is an ordinary RN
 * transform running on the UI thread — no animated SVG attributes, which
 * keeps it fast and predictable across platforms.
 *
 * Layers and what moves them:
 *   shadow  — tightens as the pet rises, so it reads as leaving the ground
 *   body    — breathing (squash/stretch), idle bob, tilt, hops
 *   tail    — continuous wag, speed set by mood
 *   wings   — flap (Drake only)
 *   arms    — wave during celebrations
 *   head    — nod while eating, droop when unwell
 *   eyes    — blink (scaleY around the eye line)
 */

import { useEffect } from 'react';
import {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  withDelay,
  cancelAnimation,
  Easing,
  interpolate,
} from 'react-native-reanimated';

import { PetActivity, PetMood } from '@/types/pet';
import { PetGeometry } from './geometry';
import { Motion } from '@/constants/theme';

// ============================================
// MOOD ENERGY
// ============================================

/**
 * One number, 0-1, that scales every animation's speed and amplitude.
 * A thriving pet is springy; a weak one barely moves. Tuning the feel of
 * the whole app is mostly tuning this table.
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

// ============================================
// HOOK
// ============================================

export interface PetAnimationArgs {
  mood: PetMood;
  activity: PetActivity;
  geometry: PetGeometry;
  /** Set false for static thumbnails — skips every loop. */
  animated?: boolean;
  /** Drake flaps; everyone else doesn't. */
  hasWings?: boolean;
}

export function usePetAnimation({
  mood,
  activity,
  geometry,
  animated = true,
  hasWings = false,
}: PetAnimationArgs) {
  // ============================================
  // SHARED VALUES
  // ============================================

  /** Breathing, 0 → 1 → 0. Drives squash/stretch and the idle bob. */
  const breath = useSharedValue(0);
  /** Extra lift from hops and pokes, in viewBox units (negative = up). */
  const lift = useSharedValue(0);
  /** Whole-body rotation in degrees. */
  const tilt = useSharedValue(0);
  /** Punchy scale multiplier for pokes and celebrations. */
  const pop = useSharedValue(1);

  /** Tail swing in degrees. */
  const wag = useSharedValue(0);
  /** Wing flap, 0 → 1. */
  const flap = useSharedValue(0);
  /** Arm wave in degrees. */
  const wave = useSharedValue(0);
  /** Head nod, in viewBox units. */
  const nod = useSharedValue(0);
  /** 0 = eyes open, 1 = fully closed. */
  const blink = useSharedValue(0);

  const energy = MOOD_ENERGY[mood];
  const isAsleep = activity === 'sleeping';
  const isUnwell = activity === 'sick' || mood === 'weak';

  // ============================================
  // BREATHING + IDLE BOB
  // ============================================

  useEffect(() => {
    if (!animated) {
      breath.value = 0;
      return;
    }

    // Sleep is slow and deep; illness is slow and shallow.
    const period = isAsleep ? 2200 : 1500 - energy * 550;

    breath.value = withRepeat(
      withSequence(
        withTiming(1, { duration: period, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: period, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    return () => cancelAnimation(breath);
  }, [animated, energy, isAsleep]);

  // ============================================
  // RESTING TILT
  // ============================================

  useEffect(() => {
    if (!animated) {
      tilt.value = 0;
      return;
    }

    if (isAsleep) {
      // Lean into the pillow.
      tilt.value = withTiming(-7, { duration: Motion.slow });
      return;
    }

    if (isUnwell) {
      // A slow, unsteady sway.
      tilt.value = withRepeat(
        withSequence(
          withTiming(2.5, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
          withTiming(-2.5, { duration: 1800, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
      return;
    }

    if (mood === 'happy') {
      // A cheerful little rock, only for the happiest state.
      tilt.value = withRepeat(
        withSequence(
          withTiming(3.5, { duration: 520, easing: Easing.inOut(Easing.sin) }),
          withTiming(-3.5, { duration: 520, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      );
      return;
    }

    tilt.value = withTiming(0, { duration: Motion.base });

    return () => cancelAnimation(tilt);
  }, [animated, mood, isAsleep, isUnwell]);

  // ============================================
  // TAIL WAG
  // ============================================

  useEffect(() => {
    if (!animated || isAsleep) {
      wag.value = withTiming(0, { duration: Motion.slow });
      return;
    }

    const amplitude = 4 + energy * 11;
    const period = 760 - energy * 400;

    wag.value = withRepeat(
      withSequence(
        withTiming(amplitude, { duration: period, easing: Easing.inOut(Easing.sin) }),
        withTiming(-amplitude, { duration: period, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    return () => cancelAnimation(wag);
  }, [animated, energy, isAsleep]);

  // ============================================
  // WING FLAP
  // ============================================

  useEffect(() => {
    if (!animated || !hasWings || isAsleep) {
      flap.value = withTiming(0, { duration: Motion.base });
      return;
    }

    const period = 900 - energy * 420;

    flap.value = withRepeat(
      withTiming(1, { duration: period, easing: Easing.inOut(Easing.quad) }),
      -1,
      true
    );

    return () => cancelAnimation(flap);
  }, [animated, hasWings, energy, isAsleep]);

  // ============================================
  // BLINKING
  // ============================================

  useEffect(() => {
    // Sleeping and weak pets draw closed eyes as a shape instead, so the
    // blink loop would fight the artwork.
    if (!animated || isAsleep || mood === 'weak') {
      blink.value = 0;
      return;
    }

    let timer: ReturnType<typeof setTimeout>;

    const scheduleBlink = () => {
      // Tired pets blink more slowly and hold it longer — a cheap but
      // surprisingly readable signal that something's off.
      const gap = 1800 + Math.random() * (2600 + (1 - energy) * 2400);
      const closeMs = 60 + (1 - energy) * 70;
      const holdMs = (1 - energy) * 160;

      timer = setTimeout(() => {
        blink.value = withSequence(
          withTiming(1, { duration: closeMs, easing: Easing.in(Easing.quad) }),
          withDelay(holdMs, withTiming(0, { duration: closeMs * 1.4, easing: Easing.out(Easing.quad) }))
        );
        scheduleBlink();
      }, gap);
    };

    scheduleBlink();

    return () => clearTimeout(timer);
  }, [animated, energy, isAsleep, mood]);

  // ============================================
  // ACTIVITY: EATING
  // ============================================

  useEffect(() => {
    if (!animated || activity !== 'eating') {
      nod.value = withTiming(0, { duration: Motion.base });
      return;
    }

    // Quick head dips, like it's tucking into a bowl.
    nod.value = withRepeat(
      withSequence(
        withTiming(5, { duration: 190, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 190, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      false
    );

    return () => cancelAnimation(nod);
  }, [animated, activity]);

  // ============================================
  // ACTIVITY: CELEBRATING
  // ============================================

  useEffect(() => {
    if (!animated || activity !== 'celebrating') {
      return;
    }

    // Three hops, each a little smaller, then settle.
    lift.value = withSequence(
      withSpring(-26, Motion.springPop),
      withSpring(0, { damping: 9, stiffness: 300 }),
      withSpring(-17, Motion.springPop),
      withSpring(0, { damping: 9, stiffness: 300 }),
      withSpring(-9, Motion.springPop),
      withSpring(0, Motion.springBouncy)
    );

    // Arms up and waving through the hops.
    wave.value = withSequence(
      withTiming(-34, { duration: 150 }),
      withRepeat(
        withSequence(
          withTiming(-20, { duration: 170 }),
          withTiming(-44, { duration: 170 })
        ),
        5,
        true
      ),
      withSpring(0, Motion.springSoft)
    );

    return () => {
      cancelAnimation(lift);
      cancelAnimation(wave);
    };
  }, [animated, activity]);

  // ============================================
  // POKE — called when the user taps the pet
  // ============================================

  const poke = () => {
    // Squish down, then spring back past the resting size.
    pop.value = withSequence(
      withTiming(0.93, { duration: 90, easing: Easing.out(Easing.quad) }),
      withSpring(1, Motion.springPop)
    );
    lift.value = withSequence(
      withSpring(-12 - energy * 10, Motion.springPop),
      withSpring(0, Motion.springBouncy)
    );
  };

  // ============================================
  // ANIMATED STYLES, ONE PER LAYER
  // ============================================

  /**
   * Transforms are expressed in viewBox units (200 wide) and the renderer
   * scales the whole stack, so a 96px thumbnail and a 260px hero pet
   * animate identically.
   */
  const bodyStyle = useAnimatedStyle(() => {
    // Breathing is a squash/stretch pair: as the pet gets taller it also
    // gets narrower, which preserves volume and reads as alive rather
    // than as a zoom.
    const amount = (isAsleep ? 0.05 : 0.018 + energy * 0.032) * 1;
    const scaleY = 1 + breath.value * amount;
    const scaleX = 1 - breath.value * amount * 0.65;

    // Light pets lift a little on the inhale.
    const bob = -breath.value * (isAsleep ? 0 : 1.5 + energy * 3.5);

    return {
      transform: [
        { translateY: bob + lift.value },
        { scaleX: scaleX * pop.value },
        { scaleY: scaleY * pop.value },
        { rotate: `${tilt.value}deg` },
      ],
    };
  });

  const shadowStyle = useAnimatedStyle(() => {
    // The higher the pet, the smaller and fainter its contact shadow.
    const height = Math.max(0, -lift.value);
    const shrink = interpolate(height, [0, 30], [1, 0.72], 'clamp');
    const fade = interpolate(height, [0, 30], [1, 0.45], 'clamp');

    return {
      opacity: (isAsleep ? 0.8 : 1) * fade,
      transform: [{ scaleX: shrink }, { scaleY: shrink }],
    };
  });

  const tailStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${wag.value}deg` }],
  }));

  const wingStyle = useAnimatedStyle(() => ({
    // Flapping is mostly a vertical squeeze of the wing shape plus a tilt.
    transform: [
      { scaleY: 1 - flap.value * 0.42 },
      { rotate: `${-flap.value * 12}deg` },
    ],
  }));

  const armStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${wave.value}deg` }],
  }));

  const headStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: nod.value },
      // A drooping head sells "unwell" better than any facial expression.
      { rotate: `${isUnwell ? 4 : 0}deg` },
    ],
  }));

  const eyeStyle = useAnimatedStyle(() => ({
    // Blink by flattening the eyes against their own center line.
    transform: [{ scaleY: 1 - blink.value * 0.92 }],
  }));

  return {
    poke,
    energy,
    styles: {
      body: bodyStyle,
      shadow: shadowStyle,
      tail: tailStyle,
      wing: wingStyle,
      arm: armStyle,
      head: headStyle,
      eye: eyeStyle,
    },
    /** Transform origins, as percentages of the 200-unit viewBox. */
    origins: {
      /** Pets pivot around their feet, not their middle. */
      body: `50% ${(geometry.footCy / 200) * 100}%`,
      tail: `50% ${(geometry.bodyCy / 200) * 100}%`,
      wing: `50% ${(geometry.bodyCy / 200) * 100}%`,
      arm: `50% ${((geometry.armCy - geometry.armRy) / 200) * 100}%`,
      head: `50% ${((geometry.headCy + geometry.headRy) / 200) * 100}%`,
      eye: `50% ${(geometry.eyeCy / 200) * 100}%`,
    },
  };
}

export type PetAnimation = ReturnType<typeof usePetAnimation>;
