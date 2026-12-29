/**
 * Adoption flow: pick a species, then name it.
 *
 * Shown once, after login, before the pet ever appears in the tabs. Locked
 * species are visible but greyed with their requirement spelled out — seeing
 * what's coming is half the motivation.
 */

import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import PixelPet from '@/components/pet/pixel/PixelPet';
import { Button, Card, Txt } from '@/components/ui';
import { useTheme } from '@/components/useTheme';
import { SPECIES_LIST, describeUnlock } from '@/constants/species';
import { Radius, Spacing, Type } from '@/constants/theme';
import { usePetStore } from '@/store/petStore';
import { SpeciesId } from '@/types/pet';

export default function Onboarding() {
  const { colors, shadows } = useTheme();
  const unlockedSpecies = usePetStore((s) => s.unlockedSpecies);
  const completeOnboarding = usePetStore((s) => s.completeOnboarding);

  const [step, setStep] = useState<'pick' | 'name'>('pick');
  const [selected, setSelected] = useState<SpeciesId>(unlockedSpecies[0] ?? 'pup');
  const [name, setName] = useState('');

  const chosen = SPECIES_LIST.find((s) => s.id === selected)!;

  const handleAdopt = () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    completeOnboarding(name, selected);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {step === 'pick' ? (
          <Animated.View entering={FadeIn.duration(260)} exiting={FadeOut.duration(140)}>
            <Txt variant="display" style={styles.title}>
              Choose your buddy
            </Txt>
            <Txt variant="body" color="muted" style={styles.subtitle}>
              Your workouts keep them healthy. Pick the one you want to look after.
            </Txt>

            {/* Hero preview of the current selection */}
            <View style={styles.hero}>
              <PixelPet speciesId={selected} stage="adult" mood="happy" size={200} />
              <Txt variant="title" style={styles.heroName}>
                {chosen.name}
              </Txt>
              <Txt variant="caption" color="muted" style={styles.heroTagline}>
                {chosen.tagline}
              </Txt>
            </View>

            {/* Roster */}
            <View style={styles.grid}>
              {SPECIES_LIST.map((species, i) => {
                const locked = !unlockedSpecies.includes(species.id);
                const active = species.id === selected;

                return (
                  <Animated.View key={species.id} entering={FadeInDown.delay(i * 60).duration(300)}>
                    <Pressable
                      disabled={locked}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active, disabled: locked }}
                      onPress={() => {
                        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                        setSelected(species.id);
                      }}
                      style={[
                        styles.tile,
                        {
                          backgroundColor: colors.surface,
                          borderColor: active ? colors.accent : colors.border,
                          borderWidth: active ? 2 : 1,
                          opacity: locked ? 0.55 : 1,
                        },
                        active && shadows.raised,
                      ]}
                    >
                      <PixelPet
                        speciesId={species.id}
                        stage="teen"
                        mood={locked ? 'tired' : 'happy'}
                        size={80}
                        animated={false}
                        showShadow={false}
                      />
                      <Txt variant="bodyStrong">{species.name}</Txt>
                      {locked ? (
                        <Txt variant="micro" color="subtle" numberOfLines={2} style={styles.lockText}>
                          🔒 {describeUnlock(species.unlock)}
                        </Txt>
                      ) : null}
                    </Pressable>
                  </Animated.View>
                );
              })}
            </View>

            <Button title={`Adopt ${chosen.name}`} onPress={() => setStep('name')} style={styles.cta} />
          </Animated.View>
        ) : (
          <Animated.View entering={FadeIn.duration(260)}>
            <Txt variant="display" style={styles.title}>
              What's their name?
            </Txt>
            <Txt variant="body" color="muted" style={styles.subtitle}>
              You can change this later.
            </Txt>

            <View style={styles.hero}>
              <PixelPet speciesId={selected} stage="baby" mood="happy" size={200} />
            </View>

            <Card>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Buddy"
                placeholderTextColor={colors.textSubtle}
                maxLength={16}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleAdopt}
                style={[
                  Type.title,
                  styles.nameInput,
                  { color: colors.text, backgroundColor: colors.surfaceSunken },
                ]}
              />
            </Card>

            <Button title="Start caring" onPress={handleAdopt} style={styles.cta} />
            <Button title="Pick a different pet" variant="ghost" onPress={() => setStep('pick')} />
          </Animated.View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing['4xl'] },
  title: { marginTop: Spacing.lg },
  subtitle: { marginTop: Spacing.sm, marginBottom: Spacing.xl },
  hero: { alignItems: 'center', marginBottom: Spacing.xl },
  heroName: { marginTop: Spacing.sm },
  heroTagline: { textAlign: 'center', marginTop: Spacing.xs, maxWidth: 280 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    justifyContent: 'center',
  },
  tile: {
    width: 108,
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.lg,
  },
  lockText: { textAlign: 'center' },
  cta: { marginTop: Spacing['2xl'] },
  nameInput: {
    textAlign: 'center',
    paddingVertical: Spacing.lg,
    borderRadius: Radius.md,
  },
});
