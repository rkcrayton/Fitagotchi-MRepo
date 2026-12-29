/**
 * ===========================================
 * FITAGOTCHI DESIGN SYSTEM
 * ===========================================
 *
 * Every color, space, radius and shadow in the app comes from here.
 * Screens should never hardcode a hex value — if a color is missing,
 * add it as a token so light and dark stay in sync.
 *
 * Style direction: "soft & cozy" — warm cream neutrals, generous
 * rounding, soft diffuse shadows, one confident coral accent.
 */

// ============================================
// PALETTES
// ============================================

const lightPalette = {
  // Backgrounds, back to front
  background: '#FDF6E8',   // Warm cream — the app canvas
  backgroundAlt: '#F3E3C4', // Deeper cream for inset areas and the pet stage
  surface: '#FFFFFF',       // Cards
  surfaceAlt: '#FBF3E4',    // Nested chips/rows inside a card
  surfaceSunken: '#F1E6D2', // Inputs, progress tracks

  // Type
  text: '#3D3630',          // Primary copy
  textMuted: '#857A6C',     // Secondary copy
  textSubtle: '#A89C8B',    // Captions, timestamps
  textOnAccent: '#FFFFFF',

  // Lines
  border: '#EBDDC4',
  borderStrong: '#DCC9A8',

  // Brand accent
  accent: '#F07A4B',        // Warm coral
  accentPressed: '#D9653A',
  accentSoft: '#FDE6DA',    // Tinted background for accent content
  accentText: '#B9512A',    // Accent-colored type on accentSoft

  // Secondary accent — used for XP / progression
  violet: '#8B6FD4',
  violetSoft: '#EDE6FB',
  violetText: '#5E45A8',

  // Shadow
  shadow: '#8A6B3D',
};

const darkPalette: typeof lightPalette = {
  background: '#1B1715',
  backgroundAlt: '#231E1B',
  surface: '#2A2421',
  surfaceAlt: '#332B27',
  surfaceSunken: '#201B19',

  text: '#F6EEE2',
  textMuted: '#B7A897',
  textSubtle: '#8C7F70',
  textOnAccent: '#FFFFFF',

  border: '#3A322D',
  borderStrong: '#4A403A',

  accent: '#FF8D5E',
  accentPressed: '#E4703F',
  accentSoft: '#3B2821',
  accentText: '#FFB893',

  violet: '#A48BE6',
  violetSoft: '#2D2642',
  violetText: '#C4B2F5',

  shadow: '#000000',
};

// ============================================
// SEMANTIC HEALTH COLORS
// ============================================

/**
 * Health drives the pet's mood, the health bar, and status badges.
 * These read the same in both themes, so they live outside the palette.
 */
export const HealthColors = {
  critical: '#E5484D', // 0-19
  low: '#F2820D',      // 20-39
  medium: '#E8B931',   // 40-59
  good: '#8CC152',     // 60-79
  great: '#45A06A',    // 80-100
} as const;

/** The 6 stops the health bar interpolates between (0 → 100). */
export const HealthGradientStops = [
  HealthColors.critical,
  HealthColors.low,
  HealthColors.medium,
  HealthColors.good,
  HealthColors.great,
  HealthColors.great,
] as const;

export function colorForHealth(health: number): string {
  if (health >= 80) return HealthColors.great;
  if (health >= 60) return HealthColors.good;
  if (health >= 40) return HealthColors.medium;
  if (health >= 20) return HealthColors.low;
  return HealthColors.critical;
}

// ============================================
// SPACING — 4pt scale
// ============================================

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 56,
} as const;

// ============================================
// RADIUS — generous, cozy rounding
// ============================================

export const Radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

// ============================================
// TYPOGRAPHY
// ============================================

export const Type = {
  display: { fontSize: 34, fontWeight: '800', letterSpacing: -0.6 },
  title: { fontSize: 26, fontWeight: '700', letterSpacing: -0.4 },
  heading: { fontSize: 19, fontWeight: '700', letterSpacing: -0.2 },
  subheading: { fontSize: 16, fontWeight: '600' },
  body: { fontSize: 15, fontWeight: '400' },
  bodyStrong: { fontSize: 15, fontWeight: '600' },
  caption: { fontSize: 13, fontWeight: '500' },
  micro: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },
  // Big numbers on stat cards
  stat: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
} as const;

// ============================================
// SHADOWS — soft and diffuse, never harsh
// ============================================

type ShadowStyle = {
  shadowColor: string;
  shadowOpacity: number;
  shadowRadius: number;
  shadowOffset: { width: number; height: number };
  elevation: number;
};

function makeShadows(shadowColor: string, isDark: boolean) {
  const scale = isDark ? 1.8 : 1;
  const build = (opacity: number, radius: number, y: number, elevation: number): ShadowStyle => ({
    shadowColor,
    shadowOpacity: opacity * scale,
    shadowRadius: radius,
    shadowOffset: { width: 0, height: y },
    elevation,
  });

  return {
    none: build(0, 0, 0, 0),
    card: build(0.08, 14, 4, 2),
    raised: build(0.12, 22, 8, 6),
    floating: build(0.16, 30, 12, 12),
  };
}

// ============================================
// ASSEMBLED THEMES
// ============================================

export type ThemeColors = typeof lightPalette;
export type Theme = {
  dark: boolean;
  colors: ThemeColors;
  shadows: ReturnType<typeof makeShadows>;
};

export const lightTheme: Theme = {
  dark: false,
  colors: lightPalette,
  shadows: makeShadows(lightPalette.shadow, false),
};

export const darkTheme: Theme = {
  dark: true,
  colors: darkPalette,
  shadows: makeShadows(darkPalette.shadow, true),
};

// ============================================
// MOTION
// ============================================

/**
 * Shared durations so animations across the app feel like one system.
 */
export const Motion = {
  fast: 160,
  base: 260,
  slow: 420,
  // Spring presets for Reanimated's withSpring
  springSoft: { damping: 18, stiffness: 140, mass: 0.9 },
  springBouncy: { damping: 10, stiffness: 180, mass: 0.8 },
  springPop: { damping: 7, stiffness: 240, mass: 0.7 },
} as const;
