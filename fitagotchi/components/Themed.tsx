/**
 * Theme-aware primitives.
 *
 * `Text` and `View` pick their colors from the active theme so screens
 * don't have to branch on the color scheme. Pass `lightColor`/`darkColor`
 * to override for a one-off case.
 */

import { Text as DefaultText, View as DefaultView } from 'react-native';

import { ThemeColors } from '@/constants/theme';
import { useTheme } from './useTheme';

type ThemeProps = {
  lightColor?: string;
  darkColor?: string;
};

export type TextProps = ThemeProps & DefaultText['props'];
export type ViewProps = ThemeProps & DefaultView['props'];

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: keyof ThemeColors
) {
  const theme = useTheme();
  const colorFromProps = theme.dark ? props.dark : props.light;

  return colorFromProps ?? theme.colors[colorName];
}

export function Text(props: TextProps) {
  const { style, lightColor, darkColor, ...otherProps } = props;
  const color = useThemeColor({ light: lightColor, dark: darkColor }, 'text');

  return <DefaultText style={[{ color }, style]} {...otherProps} />;
}

/**
 * A plain View that paints the screen background. Note this is *opaque* —
 * for a transparent container just use React Native's View directly, which
 * avoids the nested-background problem the old screens worked around with
 * `darkColor="#ffffff"`.
 */
export function View(props: ViewProps) {
  const { style, lightColor, darkColor, ...otherProps } = props;
  const backgroundColor = useThemeColor({ light: lightColor, dark: darkColor }, 'background');

  return <DefaultView style={[{ backgroundColor }, style]} {...otherProps} />;
}
