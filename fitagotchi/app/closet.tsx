/**
 * Closet — swap species and dress the pet.
 *
 * Presented as a modal from the home screen. Locked items stay visible with
 * a progress bar toward their requirement: the point of cosmetics here is
 * to give the next workout a reason, so hiding them would waste them.
 */

import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import PixelPet from '@/components/pet/pixel/PixelPet';
import { Card, ProgressBar, SectionHeader, Txt } from '@/components/ui';
import { useTheme } from '@/components/useTheme';
import { ACCESSORIES, SLOT_LABELS, SLOT_ORDER } from '@/constants/accessories';
import { SPECIES_LIST } from '@/constants/species';
import { Radius, Spacing } from '@/constants/theme';
import { usePet } from '@/hooks/usePet';
import { usePetStore } from '@/store/petStore';
import { AccessorySlot } from '@/types/pet';
import { calculateWorkoutSummary } from '@/utils/statsCalculator';
import { useWorkoutStore } from '@/store/workoutStore';
import { evaluateRule } from '@/utils/unlocks';

export default function Closet() {
  const { colors, shadows } = useTheme();
  const pet = usePet();
  const { setSpecies, wear } = usePetStore();
  const workouts = useWorkoutStore((s) => s.workouts);
  const summary = calculateWorkoutSummary(workouts);

  const tap = () => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Live preview of everything selected below */}
        <View style={styles.preview}>
          <View style={[styles.spotlight, { backgroundColor: colors.backgroundAlt, borderColor: colors.border }]} />
          <PixelPet
            speciesId={pet.speciesId}
            stage={pet.stage === 'egg' ? 'baby' : pet.stage}
            mood="happy"
            outfit={pet.outfit}
            size={200}
          />
        </View>

        {/* ============================================
            SPECIES
            ============================================ */}
        <SectionHeader title="Pets" />
        <View style={styles.grid}>
          {SPECIES_LIST.map((species) => {
            const progress = evaluateRule(species.unlock, summary);
            const owned = pet.unlockedSpecies.includes(species.id);
            const active = pet.speciesId === species.id;

            return (
              <Pressable
                key={species.id}
                disabled={!owned}
                accessibilityRole="button"
                accessibilityState={{ selected: active, disabled: !owned }}
                onPress={() => {
                  tap();
                  setSpecies(species.id);
                }}
                style={[
                  styles.tile,
                  {
                    backgroundColor: colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                    borderWidth: active ? 2 : 1,
                  },
                  active && shadows.raised,
                ]}
              >
                <PixelPet
                  speciesId={species.id}
                  stage="teen"
                  mood={owned ? 'happy' : 'tired'}
                  size={80}
                  animated={false}
                  showShadow={false}
                />
                <Txt variant="caption" color={owned ? 'text' : 'subtle'}>
                  {species.name}
                </Txt>

                {!owned && (
                  <View style={styles.lockBlock}>
                    <ProgressBar value={progress.ratio} height={5} animated={false} />
                    <Txt variant="micro" color="subtle" numberOfLines={2} style={styles.lockText}>
                      {progress.current}/{progress.target} · {progress.label}
                    </Txt>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* ============================================
            ACCESSORIES, BY SLOT
            ============================================ */}
        {SLOT_ORDER.map((slot: AccessorySlot) => (
          <View key={slot} style={styles.slotSection}>
            <SectionHeader title={SLOT_LABELS[slot]} />
            <View style={styles.grid}>
              {/* Explicit "none" option so taking an item off is obvious */}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: pet.outfit[slot] === 'none' }}
                onPress={() => {
                  tap();
                  wear(slot, 'none');
                }}
                style={[
                  styles.itemTile,
                  {
                    backgroundColor: colors.surface,
                    borderColor: pet.outfit[slot] === 'none' ? colors.accent : colors.border,
                    borderWidth: pet.outfit[slot] === 'none' ? 2 : 1,
                  },
                ]}
              >
                <Txt variant="heading" color="subtle">
                  ∅
                </Txt>
                <Txt variant="micro" color="subtle">
                  None
                </Txt>
              </Pressable>

              {ACCESSORIES.filter((a) => a.slot === slot).map((item) => {
                const progress = evaluateRule(item.unlock, summary);
                const owned = pet.unlockedAccessories.includes(item.id);
                const active = pet.outfit[slot] === item.id;

                return (
                  <Pressable
                    key={item.id}
                    disabled={!owned}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active, disabled: !owned }}
                    onPress={() => {
                      tap();
                      wear(slot, item.id);
                    }}
                    style={[
                      styles.itemTile,
                      {
                        backgroundColor: colors.surface,
                        borderColor: active ? colors.accent : colors.border,
                        borderWidth: active ? 2 : 1,
                        opacity: owned ? 1 : 0.6,
                      },
                    ]}
                  >
                    {/* Swatch standing in for the item's colors */}
                    <View style={styles.swatchRow}>
                      <View style={[styles.swatch, { backgroundColor: item.colors.primary, borderColor: colors.border }]} />
                      <View style={[styles.swatch, { backgroundColor: item.colors.secondary, borderColor: colors.border }]} />
                    </View>

                    <Txt variant="micro" color={owned ? 'text' : 'subtle'} numberOfLines={1}>
                      {item.name}
                    </Txt>

                    {!owned && (
                      <View style={styles.lockBlock}>
                        <ProgressBar value={progress.ratio} height={4} animated={false} />
                        <Txt variant="micro" color="subtle" numberOfLines={2} style={styles.lockText}>
                          {progress.current}/{progress.target}
                        </Txt>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        <Card variant="flat" style={styles.tip}>
          <Txt variant="caption" color="muted">
            New pets and gear unlock as you log workouts, build streaks and rack up minutes.
          </Txt>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing['4xl'] },
  preview: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  spotlight: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    bottom: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  tile: {
    width: 100,
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.lg,
  },
  itemTile: {
    width: 92,
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
  },
  swatchRow: { flexDirection: 'row', gap: 3 },
  // A hairline keeps white or very light items visible on the card.
  swatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1 },
  lockBlock: { alignSelf: 'stretch', gap: 3, marginTop: 2 },
  lockText: { textAlign: 'center' },
  slotSection: { marginTop: Spacing['2xl'] },
  tip: { marginTop: Spacing['2xl'] },
});
