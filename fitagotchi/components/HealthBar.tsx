/**
 * Health bar.
 *
 * Two deliberate details:
 *  - Gains spring, losses ease. Earning health should feel better than
 *    losing it, and the motion curve is where that's expressed.
 *  - The fill color interpolates continuously across the health range, so
 *    the bar shifts from green to amber to red as the pet declines rather
 *    than snapping between states.
 */

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Txt } from '@/components/ui';
import { useTheme } from '@/components/useTheme';
import { HealthGradientStops, Motion, Radius, Spacing } from '@/constants/theme';

interface HealthBarProps {
  health: number;
  /** Hides the label row for compact placements. */
  compact?: boolean;
}

export default function HealthBar({ health, compact = false }: HealthBarProps) {
  const { colors } = useTheme();
  const animatedHealth = useSharedValue(health);

  useEffect(() => {
    animatedHealth.value =
      health > animatedHealth.value
        ? withSpring(health, Motion.springSoft)
        : withTiming(health, { duration: Motion.slow, easing: Easing.out(Easing.quad) });
  }, [health]);

  const healthColor = useDerivedValue(() =>
    interpolateColor(animatedHealth.value, [0, 20, 40, 60, 80, 100], [...HealthGradientStops])
  );

  const fillStyle = useAnimatedStyle(() => ({
    width: `${animatedHealth.value}%`,
    backgroundColor: healthColor.value,
  }));

  return (
    <View style={styles.container}>
      {!compact && (
        <View style={styles.labelRow}>
          <Txt variant="micro" color="subtle">
            HEALTH
          </Txt>
          <Txt variant="bodyStrong">{Math.round(health)}%</Txt>
        </View>
      )}

      <View style={[styles.track, { backgroundColor: colors.surfaceSunken }]}>
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.sm,
  },
  track: {
    height: 12,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
});
