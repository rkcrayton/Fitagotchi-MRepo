/**
 * Log a workout.
 *
 * The form is deliberately all-on-one-screen: type, duration, intensity,
 * submit. The reward preview updates live as you change the inputs, so the
 * connection between effort and your pet's health is visible before you
 * commit — that's the whole motivational loop of the app.
 */

import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import FontAwesome from '@expo/vector-icons/FontAwesome';

import HealthSync from '@/components/HealthSync';
import PixelPet from '@/components/pet/pixel/PixelPet';
import { Button, Card, Chip, Row, Screen, SectionHeader, Txt } from '@/components/ui';
import { useTheme } from '@/components/useTheme';
import { Radius, Spacing, Type } from '@/constants/theme';
import { usePet } from '@/hooks/usePet';
import { usePetStore, xpForWorkout } from '@/store/petStore';
import { calculateHealthGain, useWorkoutStore } from '@/store/workoutStore';
import { STAGE_LABELS, WorkoutIntensity, WorkoutType } from '@/types';

// ============================================
// OPTIONS
// ============================================

const WORKOUT_OPTIONS: { type: WorkoutType; label: string; icon: string }[] = [
  { type: 'walking', label: 'Walking', icon: '🚶' },
  { type: 'running', label: 'Running', icon: '🏃' },
  { type: 'cycling', label: 'Cycling', icon: '🚴' },
  { type: 'swimming', label: 'Swimming', icon: '🏊' },
  { type: 'strength', label: 'Strength', icon: '💪' },
  { type: 'yoga', label: 'Yoga', icon: '🧘' },
  { type: 'cardio', label: 'Cardio', icon: '❤️' },
  { type: 'other', label: 'Other', icon: '⭐' },
];

const INTENSITY_OPTIONS: { value: WorkoutIntensity; label: string; description: string }[] = [
  { value: 'light', label: 'Light', description: 'Easy effort' },
  { value: 'moderate', label: 'Moderate', description: 'Somewhat hard' },
  { value: 'intense', label: 'Intense', description: 'Very hard' },
];

const DURATION_PRESETS = [15, 30, 45, 60];

// ============================================
// SCREEN
// ============================================

export default function WorkoutsScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const [selectedType, setSelectedType] = useState<WorkoutType>('walking');
  const [duration, setDuration] = useState('30');
  const [intensity, setIntensity] = useState<WorkoutIntensity>('moderate');
  const [justLogged, setJustLogged] = useState<null | {
    healthGain: number;
    xpGain: number;
    evolvedTo: string | null;
  }>(null);

  const { addWorkout, getRecentWorkouts } = useWorkoutStore();
  const recordWorkout = usePetStore((s) => s.recordWorkout);
  const pet = usePet();

  const recentWorkouts = getRecentWorkouts(4);

  const durationNum = parseInt(duration, 10);
  const validDuration = !isNaN(durationNum) && durationNum > 0;
  const previewHealth = validDuration ? calculateHealthGain(durationNum, intensity) : 0;
  const previewXp = validDuration ? xpForWorkout(durationNum, intensity) : 0;

  const handleSubmit = () => {
    if (!validDuration) return;

    addWorkout({
      type: selectedType,
      duration: durationNum,
      intensity,
      date: new Date().toISOString(),
      source: 'manual',
    });

    // One call updates health, XP, the last-workout timestamp, wakes the
    // pet and kicks off its celebration animation.
    const result = recordWorkout(durationNum, intensity);

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    setJustLogged(result);
    setDuration('30');
    setIntensity('moderate');
  };

  // ============================================
  // CONFIRMATION
  // ============================================

  if (justLogged) {
    return (
      <Screen scroll={false}>
        <View style={styles.confirm}>
          <PixelPet
            speciesId={pet.speciesId}
            stage={pet.stage}
            mood="happy"
            activity="celebrating"
            outfit={pet.outfit}
            size={200}
          />

          <Txt variant="title" style={styles.confirmTitle}>
            Nice work!
          </Txt>
          <Txt variant="body" color="muted" style={styles.confirmBody}>
            {pet.name} gained {justLogged.healthGain}% health and {justLogged.xpGain} XP.
          </Txt>

          {justLogged.evolvedTo ? (
            <Card variant="flat" style={styles.evolveCard}>
              <Txt variant="subheading" color="accent">
                ✨ {pet.name} grew into a {STAGE_LABELS[justLogged.evolvedTo as keyof typeof STAGE_LABELS]}!
              </Txt>
            </Card>
          ) : null}

          <View style={styles.confirmActions}>
            <Button title="See your pet" onPress={() => { setJustLogged(null); router.push('/(tabs)'); }} />
            <Button title="Log another" variant="ghost" onPress={() => setJustLogged(null)} />
          </View>
        </View>
      </Screen>
    );
  }

  // ============================================
  // FORM
  // ============================================

  return (
    <Screen>
      <Txt variant="display">Log a workout</Txt>
      <Txt variant="body" color="muted" style={styles.lede}>
        Every session feeds {pet.name}.
      </Txt>

      <View style={styles.syncBlock}>
        <HealthSync />
      </View>

      {/* ---- Type ---- */}
      <Animated.View entering={FadeInDown.duration(300)}>
        <SectionHeader title="What did you do?" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.typeRow}
        >
          {WORKOUT_OPTIONS.map((option) => {
            const selected = selectedType === option.type;
            return (
              <Pressable
                key={option.type}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  setSelectedType(option.type);
                }}
                style={[
                  styles.typeTile,
                  {
                    backgroundColor: selected ? colors.accent : colors.surface,
                    borderColor: selected ? colors.accent : colors.border,
                  },
                ]}
              >
                <Txt variant="heading" style={styles.typeIcon}>
                  {option.icon}
                </Txt>
                <Txt
                  variant="micro"
                  color={selected ? 'onAccent' : 'muted'}
                >
                  {option.label}
                </Txt>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>

      {/* ---- Duration ---- */}
      <Animated.View entering={FadeInDown.delay(60).duration(300)} style={styles.section}>
        <SectionHeader title="How long?" />
        <Card>
          <View style={styles.durationRow}>
            <TextInput
              value={duration}
              onChangeText={setDuration}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="30"
              placeholderTextColor={colors.textSubtle}
              style={[
                Type.display,
                styles.durationInput,
                { color: colors.text, backgroundColor: colors.surfaceSunken },
              ]}
            />
            <Txt variant="subheading" color="muted">
              minutes
            </Txt>
          </View>

          <Row style={styles.presetRow}>
            {DURATION_PRESETS.map((preset) => (
              <Chip
                key={preset}
                label={`${preset}`}
                selected={duration === String(preset)}
                onPress={() => setDuration(String(preset))}
              />
            ))}
          </Row>
        </Card>
      </Animated.View>

      {/* ---- Intensity ---- */}
      <Animated.View entering={FadeInDown.delay(120).duration(300)} style={styles.section}>
        <SectionHeader title="How hard?" />
        <Row>
          {INTENSITY_OPTIONS.map((option) => {
            const selected = intensity === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  setIntensity(option.value);
                }}
                style={[
                  styles.intensityTile,
                  {
                    backgroundColor: selected ? colors.accent : colors.surface,
                    borderColor: selected ? colors.accent : colors.border,
                  },
                ]}
              >
                <Txt variant="bodyStrong" color={selected ? 'onAccent' : 'text'}>
                  {option.label}
                </Txt>
                <Txt variant="micro" color={selected ? 'onAccent' : 'subtle'}>
                  {option.description}
                </Txt>
              </Pressable>
            );
          })}
        </Row>
      </Animated.View>

      {/* ---- Reward preview + submit ---- */}
      <Animated.View entering={FadeInDown.delay(180).duration(300)} style={styles.section}>
        <Card variant="flat" style={styles.preview}>
          <View style={styles.previewItem}>
            <Txt variant="micro" color="subtle">
              HEALTH
            </Txt>
            <Txt variant="stat" color="accent">
              +{previewHealth}%
            </Txt>
          </View>
          <View style={[styles.previewDivider, { backgroundColor: colors.border }]} />
          <View style={styles.previewItem}>
            <Txt variant="micro" color="subtle">
              GROWTH
            </Txt>
            <Txt variant="stat" style={{ color: colors.violetText }}>
              +{previewXp} XP
            </Txt>
          </View>
        </Card>

        <Button
          title="Log workout"
          onPress={handleSubmit}
          disabled={!validDuration}
          icon={<FontAwesome name="check" size={15} color={colors.textOnAccent} />}
          style={styles.submit}
        />
        {!validDuration ? (
          <Txt variant="caption" color="subtle" style={styles.validationHint}>
            Enter a duration in minutes to continue.
          </Txt>
        ) : null}
      </Animated.View>

      {/* ---- Recent ---- */}
      {recentWorkouts.length > 0 && (
        <View style={styles.section}>
          <SectionHeader title="Recent" />
          <Card padded={false}>
            {recentWorkouts.map((workout, i) => (
              <View
                key={workout.id}
                style={[
                  styles.recentRow,
                  i > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                ]}
              >
                <Txt variant="heading">
                  {WORKOUT_OPTIONS.find((w) => w.type === workout.type)?.icon ?? '⭐'}
                </Txt>
                <View style={styles.recentText}>
                  <Txt variant="bodyStrong">
                    {WORKOUT_OPTIONS.find((w) => w.type === workout.type)?.label ?? workout.type}
                  </Txt>
                  <Txt variant="caption" color="subtle">
                    {workout.duration} min · {workout.intensity}
                  </Txt>
                </View>
                <Txt variant="caption" color="subtle">
                  {formatRelative(workout.date)}
                </Txt>
              </View>
            ))}
          </Card>
        </View>
      )}
    </Screen>
  );
}

// ============================================
// HELPERS
// ============================================

function formatRelative(isoString: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diffMs / 60000);

  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  if (mins < 10080) return `${Math.floor(mins / 1440)}d ago`;
  return new Date(isoString).toLocaleDateString();
}

const styles = StyleSheet.create({
  lede: { marginTop: Spacing.xs },
  syncBlock: { marginTop: Spacing.xl, marginBottom: Spacing['2xl'] },
  section: { marginTop: Spacing['2xl'] },

  typeRow: { gap: Spacing.sm, paddingRight: Spacing.xl },
  typeTile: {
    width: 78,
    alignItems: 'center',
    gap: 2,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  typeIcon: { fontSize: 24 },

  durationRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  durationInput: {
    flex: 1,
    // Without this a flex child refuses to shrink below its content width
    // on web, pushing the "minutes" label outside the card.
    minWidth: 0,
    textAlign: 'center',
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
  },
  presetRow: { marginTop: Spacing.md },

  intensityTile: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.md,
    borderWidth: 1,
  },

  preview: { flexDirection: 'row', alignItems: 'center' },
  previewItem: { flex: 1, alignItems: 'center', gap: 2 },
  previewDivider: { width: 1, alignSelf: 'stretch', marginVertical: Spacing.xs },
  submit: { marginTop: Spacing.lg },
  validationHint: { textAlign: 'center', marginTop: Spacing.sm },

  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  recentText: { flex: 1, gap: 2 },

  confirm: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  confirmTitle: { marginTop: Spacing.lg },
  confirmBody: { textAlign: 'center', maxWidth: 300 },
  evolveCard: { marginTop: Spacing.lg, alignItems: 'center' },
  confirmActions: { alignSelf: 'stretch', marginTop: Spacing['3xl'], gap: Spacing.sm },
});
