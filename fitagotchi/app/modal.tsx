/**
 * Settings.
 *
 * Presented as a modal from the home screen. Small on purpose — renaming
 * the pet and signing out were the two things the app had no way to do.
 */

import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import PixelPet from '@/components/pet/pixel/PixelPet';
import { Button, Card, SectionHeader, Txt } from '@/components/ui';
import { useTheme } from '@/components/useTheme';
import { getSpecies } from '@/constants/species';
import { Radius, Spacing, Type } from '@/constants/theme';
import { usePet } from '@/hooks/usePet';
import { usePetStore } from '@/store/petStore';
import { useLoginStore } from '@/store/loginStore';
import { STAGE_LABELS } from '@/types/pet';

export default function SettingsScreen() {
  const { colors } = useTheme();
  const pet = usePet();
  const setName = usePetStore((s) => s.setName);
  const toggleSleep = usePetStore((s) => s.toggleSleep);
  const checkLoggedIn = useLoginStore((s) => s.checkLoggedIn);
  const email = useLoginStore((s) => s.email);

  const [draftName, setDraftName] = useState(pet.name);
  const species = getSpecies(pet.speciesId);

  const handleSignOut = () => {
    // Signing out only clears the session — the pet and its history stay
    // on the device, so coming back doesn't cost you your progress.
    if (Platform.OS === 'web') {
      checkLoggedIn(false);
      return;
    }

    Alert.alert('Sign out?', 'Your pet and workout history stay on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => checkLoggedIn(false) },
    ]);
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={['left', 'right', 'bottom']}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <PixelPet
            speciesId={pet.speciesId}
            stage={pet.stage}
            mood={pet.mood}
            outfit={pet.outfit}
            size={160}
            animated={false}
          />
          <Txt variant="caption" color="muted">
            {species.name} · {STAGE_LABELS[pet.stage]} · {pet.xp} XP
          </Txt>
        </View>

        {/* ---- Name ---- */}
        <SectionHeader title="Pet name" />
        <Card>
          <TextInput
            value={draftName}
            onChangeText={setDraftName}
            onBlur={() => setName(draftName)}
            onSubmitEditing={() => setName(draftName)}
            maxLength={16}
            returnKeyType="done"
            placeholder="Buddy"
            placeholderTextColor={colors.textSubtle}
            style={[
              Type.subheading,
              styles.input,
              { color: colors.text, backgroundColor: colors.surfaceSunken },
            ]}
          />
        </Card>

        {/* ---- Sleep ---- */}
        <View style={styles.section}>
          <SectionHeader title="Care" />
          <Card>
            <View style={styles.settingRow}>
              <View style={styles.settingText}>
                <Txt variant="bodyStrong">Nap mode</Txt>
                <Txt variant="caption" color="subtle">
                  Pets doze off overnight on their own. Flip this to override.
                </Txt>
              </View>
              <Switch
                value={pet.isAsleep}
                onValueChange={toggleSleep}
                trackColor={{ false: colors.surfaceSunken, true: colors.accent }}
              />
            </View>
          </Card>
        </View>

        {/* ---- Account ---- */}
        <View style={styles.section}>
          <SectionHeader title="Account" />
          <Card>
            <Txt variant="caption" color="subtle">
              SIGNED IN AS
            </Txt>
            <Txt variant="bodyStrong" style={styles.email}>
              {email || 'Not signed in'}
            </Txt>
          </Card>
          <Button title="Sign out" variant="secondary" onPress={handleSignOut} style={styles.signOut} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing['4xl'] },
  hero: { alignItems: 'center', gap: Spacing.xs, marginBottom: Spacing.xl },
  section: { marginTop: Spacing['2xl'] },
  input: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
  },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  settingText: { flex: 1, gap: 2 },
  email: { marginTop: 2 },
  signOut: { marginTop: Spacing.md },
});
