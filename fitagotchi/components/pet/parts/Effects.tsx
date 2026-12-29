/**
 * Particle overlays: sleep z's, celebration sparkles, eating crumbs and
 * the little burst of hearts when you tap your pet.
 *
 * These are plain RN views rather than SVG — they live above the pet stack
 * and never need to be clipped to it, so views are simpler and cheaper.
 */

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  cancelAnimation,
} from 'react-native-reanimated';

import { PetActivity } from '@/types/pet';

// ============================================
// ONE PARTICLE
// ============================================

interface ParticleProps {
  char: string;
  /** Start position as a fraction of the container, 0-1. */
  x: number;
  y: number;
  /** Horizontal drift and vertical travel, in fractions of container size. */
  driftX: number;
  travelY: number;
  fontSize: number;
  duration: number;
  delay: number;
  /** One-shot particles play once; looping ones repeat forever. */
  loop: boolean;
  containerSize: number;
  endScale?: number;
}

function Particle({
  char,
  x,
  y,
  driftX,
  travelY,
  fontSize,
  duration,
  delay,
  loop,
  containerSize,
  endScale = 1.1,
}: ParticleProps) {
  const t = useSharedValue(0);

  useEffect(() => {
    const anim = withTiming(1, { duration, easing: Easing.out(Easing.quad) });
    t.value = 0;
    t.value = withDelay(delay, loop ? withRepeat(anim, -1, false) : anim);

    return () => cancelAnimation(t);
  }, [duration, delay, loop]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.18, 0.65, 1], [0, 1, 0.85, 0]),
    transform: [
      { translateX: t.value * driftX * containerSize },
      { translateY: t.value * travelY * containerSize },
      { scale: interpolate(t.value, [0, 0.3, 1], [0.4, 1, endScale]) },
    ],
  }));

  return (
    <Animated.Text
      style={[
        styles.particle,
        {
          left: x * containerSize,
          top: y * containerSize,
          fontSize,
        },
        style,
      ]}
    >
      {char}
    </Animated.Text>
  );
}

// ============================================
// EFFECT SETS
// ============================================

interface PetEffectsProps {
  activity: PetActivity;
  /** Container edge length in px. Particles scale with it. */
  size: number;
  /**
   * Bump this number to fire a one-shot heart burst (used when the pet is
   * tapped). Changing the value remounts the burst so it replays.
   */
  burstId?: number;
}

export function PetEffects({ activity, size, burstId = 0 }: PetEffectsProps) {
  return (
    <View style={styles.container}>
      {activity === 'sleeping' && (
        <>
          {[0, 1, 2].map((i) => (
            <Particle
              key={`z-${i}`}
              char="z"
              x={0.66}
              y={0.22}
              driftX={0.16}
              travelY={-0.26}
              fontSize={size * (0.09 + i * 0.03)}
              duration={2400}
              delay={i * 800}
              loop
              containerSize={size}
            />
          ))}
        </>
      )}

      {activity === 'eating' && (
        <>
          {[0, 1, 2].map((i) => (
            <Particle
              key={`crumb-${i}`}
              char="·"
              x={0.42 + i * 0.08}
              y={0.56}
              driftX={(i - 1) * 0.1}
              travelY={0.14}
              fontSize={size * 0.16}
              duration={700}
              delay={i * 220}
              loop
              containerSize={size}
            />
          ))}
        </>
      )}

      {activity === 'celebrating' && (
        <>
          {SPARKLES.map((s, i) => (
            <Particle
              key={`spark-${i}`}
              char="✦"
              x={s.x}
              y={s.y}
              driftX={s.driftX}
              travelY={s.travelY}
              fontSize={size * s.scale}
              duration={1100}
              delay={i * 130}
              loop
              containerSize={size}
            />
          ))}
        </>
      )}

      {burstId > 0 && (
        <View key={burstId} style={StyleSheet.absoluteFill}>
          {HEARTS.map((h, i) => (
            <Particle
              key={i}
              char="♥"
              x={h.x}
              y={h.y}
              driftX={h.driftX}
              travelY={-0.3}
              fontSize={size * 0.11}
              duration={900}
              delay={i * 90}
              loop={false}
              containerSize={size}
              endScale={0.7}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const SPARKLES = [
  { x: 0.16, y: 0.3, driftX: -0.1, travelY: -0.16, scale: 0.1 },
  { x: 0.78, y: 0.26, driftX: 0.1, travelY: -0.18, scale: 0.08 },
  { x: 0.3, y: 0.14, driftX: -0.04, travelY: -0.12, scale: 0.07 },
  { x: 0.68, y: 0.5, driftX: 0.12, travelY: -0.1, scale: 0.09 },
  { x: 0.22, y: 0.58, driftX: -0.12, travelY: -0.12, scale: 0.07 },
];

const HEARTS = [
  { x: 0.42, y: 0.34, driftX: -0.12 },
  { x: 0.54, y: 0.28, driftX: 0.1 },
  { x: 0.48, y: 0.4, driftX: 0.02 },
];

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    // Particles must never swallow taps meant for the pet underneath.
    pointerEvents: 'none',
  },
  particle: {
    position: 'absolute',
    color: '#F07A4B',
    fontWeight: '700',
  },
});
