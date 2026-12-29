/**
 * ===========================================
 * UI KIT
 * ===========================================
 *
 * Small, theme-aware building blocks shared by every screen. They exist so
 * screens describe *what* they show rather than repeating padding, radius
 * and shadow values — and so light/dark stays correct in one place.
 */

import { ReactNode } from 'react';
import {
  Pressable,
  PressableProps,
  ScrollView,
  ScrollViewProps,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { Motion, Radius, Spacing, Type } from '@/constants/theme';
import { useTheme } from '@/components/useTheme';

// ============================================
// SCREEN
// ============================================

interface ScreenProps extends ScrollViewProps {
  children: ReactNode;
  /** Set false for screens that manage their own scrolling or fill the view. */
  scroll?: boolean;
  /** Extra bottom padding so content clears the tab bar. */
  padBottom?: number;
}

export function Screen({ children, scroll = true, padBottom = 48, style, ...rest }: ScreenProps) {
  const { colors } = useTheme();

  const body = scroll ? (
    <ScrollView
      style={[{ flex: 1 }, style]}
      contentContainerStyle={{ padding: Spacing.xl, paddingBottom: padBottom }}
      showsVerticalScrollIndicator={false}
      {...rest}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, padding: Spacing.xl }, style as ViewStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      {body}
    </SafeAreaView>
  );
}

// ============================================
// TEXT
// ============================================

type TypeVariant = keyof typeof Type;
type ColorRole = 'text' | 'muted' | 'subtle' | 'accent' | 'onAccent';

interface TxtProps {
  children: ReactNode;
  variant?: TypeVariant;
  color?: ColorRole;
  style?: TextStyle | TextStyle[];
  numberOfLines?: number;
}

export function Txt({ children, variant = 'body', color = 'text', style, numberOfLines }: TxtProps) {
  const { colors } = useTheme();

  const palette: Record<ColorRole, string> = {
    text: colors.text,
    muted: colors.textMuted,
    subtle: colors.textSubtle,
    accent: colors.accentText,
    onAccent: colors.textOnAccent,
  };

  return (
    <Text
      numberOfLines={numberOfLines}
      style={[Type[variant] as TextStyle, { color: palette[color] }, style]}
    >
      {children}
    </Text>
  );
}

// ============================================
// CARD
// ============================================

interface CardProps {
  children: ReactNode;
  style?: ViewStyle | ViewStyle[];
  /** `sunken` reads as an inset area rather than a raised card. */
  variant?: 'raised' | 'flat' | 'sunken';
  padded?: boolean;
}

export function Card({ children, style, variant = 'raised', padded = true }: CardProps) {
  const { colors, shadows } = useTheme();

  const background =
    variant === 'sunken' ? colors.surfaceSunken : variant === 'flat' ? colors.surfaceAlt : colors.surface;

  return (
    <View
      style={[
        {
          backgroundColor: background,
          borderRadius: Radius.lg,
          padding: padded ? Spacing.lg : 0,
        },
        variant === 'raised' && shadows.card,
        variant !== 'raised' && { borderWidth: 1, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

// ============================================
// SECTION HEADER
// ============================================

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionHeader}>
      <Txt variant="heading">{title}</Txt>
      {action}
    </View>
  );
}

// ============================================
// BUTTON
// ============================================

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends Omit<PressableProps, 'style'> {
  title: string;
  variant?: ButtonVariant;
  /** Renders to the left of the label. */
  icon?: ReactNode;
  fullWidth?: boolean;
  style?: ViewStyle;
  /** Fires a light haptic tap on press. Default true. */
  haptic?: boolean;
}

export function Button({
  title,
  variant = 'primary',
  icon,
  fullWidth = true,
  style,
  haptic = true,
  onPress,
  disabled,
  ...rest
}: ButtonProps) {
  const { colors, shadows } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const palette = {
    primary: { bg: colors.accent, fg: colors.textOnAccent, border: 'transparent' },
    secondary: { bg: colors.surface, fg: colors.text, border: colors.borderStrong },
    ghost: { bg: 'transparent', fg: colors.accentText, border: 'transparent' },
  }[variant];

  return (
    <Animated.View style={[fullWidth && { alignSelf: 'stretch' }, animatedStyle, style]}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPressIn={() => {
          scale.value = withTiming(0.97, { duration: 90, easing: Easing.out(Easing.quad) });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, Motion.springBouncy);
        }}
        onPress={(e) => {
          if (haptic && Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
          onPress?.(e);
        }}
        style={[
          styles.button,
          {
            backgroundColor: palette.bg,
            borderColor: palette.border,
            borderWidth: variant === 'secondary' ? 1 : 0,
            opacity: disabled ? 0.45 : 1,
          },
          variant === 'primary' && shadows.card,
        ]}
        {...rest}
      >
        {icon}
        <Text style={[Type.subheading as TextStyle, { color: palette.fg }]}>{title}</Text>
      </Pressable>
    </Animated.View>
  );
}

// ============================================
// CHIP — selectable pill
// ============================================

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: string;
  disabled?: boolean;
}

export function Chip({ label, selected, onPress, icon, disabled }: ChipProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => {
        if (Platform.OS !== 'web') {
          Haptics.selectionAsync().catch(() => {});
        }
        onPress?.();
      }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.accent : colors.surfaceAlt,
          borderColor: selected ? colors.accent : colors.border,
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      {icon ? <Text style={styles.chipIcon}>{icon}</Text> : null}
      <Text
        style={[
          Type.caption as TextStyle,
          { color: selected ? colors.textOnAccent : colors.textMuted, fontWeight: '600' },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// ============================================
// PROGRESS BAR
// ============================================

interface ProgressBarProps {
  /** 0-1. */
  value: number;
  color?: string;
  height?: number;
  /** Springs up and eases down, so gains feel better than losses. */
  animated?: boolean;
}

export function ProgressBar({ value, color, height = 10, animated = true }: ProgressBarProps) {
  const { colors } = useTheme();
  const clamped = Math.max(0, Math.min(1, value));
  const width = useSharedValue(clamped);

  if (animated) {
    width.value =
      clamped > width.value
        ? withSpring(clamped, Motion.springSoft)
        : withTiming(clamped, { duration: Motion.slow, easing: Easing.out(Easing.quad) });
  } else {
    width.value = clamped;
  }

  const fillStyle = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));

  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: colors.surfaceSunken,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={[
          { height: '100%', borderRadius: height / 2, backgroundColor: color ?? colors.accent },
          fillStyle,
        ]}
      />
    </View>
  );
}

// ============================================
// STAT TILE
// ============================================

interface StatTileProps {
  label: string;
  value: string | number;
  caption?: string;
  accent?: string;
}

export function StatTile({ label, value, caption, accent }: StatTileProps) {
  const { colors } = useTheme();

  return (
    <Card variant="flat" style={styles.statTile}>
      <Txt variant="micro" color="subtle" style={styles.statLabel}>
        {label.toUpperCase()}
      </Txt>
      <Text style={[Type.stat as TextStyle, { color: accent ?? colors.text }]}>{value}</Text>
      {caption ? (
        <Txt variant="caption" color="subtle">
          {caption}
        </Txt>
      ) : null}
    </Card>
  );
}

// ============================================
// BADGE
// ============================================

export function Badge({ label, color, bg }: { label: string; color?: string; bg?: string }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.badge, { backgroundColor: bg ?? colors.accentSoft }]}>
      <Text style={[Type.micro as TextStyle, { color: color ?? colors.accentText }]}>{label}</Text>
    </View>
  );
}

// ============================================
// ROW — evenly spaced horizontal group
// ============================================

export function Row({ children, gap = Spacing.md, style }: { children: ReactNode; gap?: number; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', gap }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  chipIcon: {
    fontSize: 15,
  },
  statTile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.sm,
  },
  statLabel: {
    marginBottom: Spacing.xs,
  },
  badge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
});
