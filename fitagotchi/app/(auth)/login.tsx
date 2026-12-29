/**
 * Login.
 *
 * Auth is still local-only: there's no backend call here yet, so a valid
 * email and a non-empty password sign you in and the session lives in
 * `loginStore`. The form validates and reports errors properly so wiring a
 * real endpoint later is a one-function change in `handleLogin`.
 */

import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import PixelPet from '@/components/pet/pixel/PixelPet';
import { Button, Txt } from '@/components/ui';
import { useTheme } from '@/components/useTheme';
import { Radius, Spacing, Type } from '@/constants/theme';
import { useLoginStore } from '@/store/loginStore';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { colors } = useTheme();
  const { setEmail: persistEmail, setPassword: persistPassword, checkLoggedIn } = useLoginStore();

  const [email, setEmail] = useState(useLoginStore.getState().email);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleLogin = () => {
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError(null);
    persistEmail(email.trim());
    persistPassword(password);
    checkLoggedIn(true);
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={['left', 'top', 'right']}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ---- Brand ---- */}
          <Animated.View entering={FadeIn.duration(400)} style={styles.header}>
            <PixelPet speciesId="pup" stage="baby" mood="happy" size={160} />
            <Txt variant="display" style={styles.title}>
              Fitagotchi
            </Txt>
            <Txt variant="body" color="muted" style={styles.subtitle}>
              Keep your pet healthy. Keep yourself fit.
            </Txt>
          </Animated.View>

          {/* ---- Form ---- */}
          <Animated.View entering={FadeInDown.delay(120).duration(360)}>
            <Txt variant="micro" color="subtle" style={styles.label}>
              EMAIL
            </Txt>
            <TextInput
              style={[
                Type.body,
                styles.input,
                { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              placeholder="you@example.com"
              placeholderTextColor={colors.textSubtle}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setError(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
            />

            <Txt variant="micro" color="subtle" style={styles.label}>
              PASSWORD
            </Txt>
            <TextInput
              style={[
                Type.body,
                styles.input,
                { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              placeholder="At least 6 characters"
              placeholderTextColor={colors.textSubtle}
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setError(null);
              }}
              secureTextEntry
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={handleLogin}
            />

            {error ? (
              <Txt variant="caption" style={[styles.error, { color: colors.accentText }]}>
                {error}
              </Txt>
            ) : null}

            <Button title="Log in" onPress={handleLogin} style={styles.loginButton} />

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Txt variant="caption" color="subtle" style={styles.dividerText}>
                or
              </Txt>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            <Button
              title="Continue with Google"
              variant="secondary"
              icon={<FontAwesome name="google" size={16} color={colors.text} />}
              onPress={() => setError('Google sign-in isn’t connected yet.')}
            />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing['3xl'],
  },
  header: { alignItems: 'center', marginBottom: Spacing['2xl'] },
  title: { marginTop: Spacing.sm },
  subtitle: { marginTop: Spacing.xs, textAlign: 'center' },
  label: { marginBottom: Spacing.xs, marginTop: Spacing.md },
  input: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderWidth: 1,
  },
  error: { marginTop: Spacing.md },
  loginButton: { marginTop: Spacing.xl },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: Spacing.xl },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { marginHorizontal: Spacing.md },
});
