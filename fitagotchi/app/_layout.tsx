import FontAwesome from '@expo/vector-icons/FontAwesome';
import { ThemeProvider, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo } from 'react';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useLoginStore } from '@/store/loginStore';
import { usePetStore } from '@/store/petStore';
import { useTheme } from '@/components/useTheme';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(auth)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return <RootLayoutNav />;
}

/**
 * Routing gate.
 *
 * Note this renders the navigator unconditionally and only *redirects* once
 * stores have hydrated. Returning null while waiting would blank the whole
 * app — including the server render on web, which never finishes hydrating
 * because there's no storage there.
 */
function RootLayoutNav() {
  const theme = useTheme();
  const { isLoggedIn, _hasHydrated } = useLoginStore();
  const hasOnboarded = usePetStore((s) => s.hasOnboarded);
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (!_hasHydrated) return;

    const group = segments[0];
    const inAuthGroup = group === '(auth)';
    const inOnboarding = group === 'onboarding';

    // The art lab lives in the (auth) group, so the redirect below would
    // bounce it straight to the tabs whenever you're signed in — which
    // made it unreachable in exactly the state you normally develop in.
    // Dev-only, and the route itself already returns null outside __DEV__.
    if (__DEV__ && segments[segments.length - 1] === 'petlab') return;

    if (!isLoggedIn) {
      if (!inAuthGroup) router.replace('/(auth)/login');
      return;
    }

    // Logged in but hasn't adopted a pet yet.
    if (!hasOnboarded) {
      if (!inOnboarding) router.replace('/onboarding');
      return;
    }

    if (inAuthGroup || inOnboarding) router.replace('/(tabs)');
  }, [isLoggedIn, hasOnboarded, _hasHydrated, segments]);

  // Match the navigator chrome to our own palette so push/pop transitions
  // don't flash a default white or black background.
  const navTheme = useMemo(() => {
    const base = theme.dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
        primary: theme.colors.accent,
      },
    };
  }, [theme]);

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="closet" options={{ presentation: 'modal', title: 'Closet' }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Settings' }} />
      </Stack>
    </ThemeProvider>
  );
}
