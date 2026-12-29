import { lightTheme, darkTheme, Theme } from '@/constants/theme';
import { useColorScheme } from './useColorScheme';

/**
 * The single entry point for theme values in a component.
 *
 *   const { colors, shadows } = useTheme();
 *
 * Styles that depend on theme go inline or in a `useMemo`'d StyleSheet —
 * anything static (spacing, radius, type) can stay in a module-level
 * StyleSheet.create since those tokens don't change with the color scheme.
 */
export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? darkTheme : lightTheme;
}
