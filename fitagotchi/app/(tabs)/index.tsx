/**
 * Home — your pet.
 *
 * The whole screen is built around one job: show how the pet is doing and
 * make it obvious what to do about it. Health and evolution progress sit
 * directly under the creature, care actions directly under those.
 */

import { useEffect } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import PixelPet from '@/components/pet/pixel/PixelPet';
import HealthBar from '@/components/HealthBar';
import { Badge, Button, Card, ProgressBar, Row, Screen, Txt } from '@/components/ui';
import { useTheme } from '@/components/useTheme';
import { getSpecies } from '@/constants/species';
import { Radius, Spacing, colorForHealth } from '@/constants/theme';
import { usePet } from '@/hooks/usePet';
import { usePetStore } from '@/store/petStore';
import { useWorkoutStore } from '@/store/workoutStore';
import { MOOD_LABELS, MOOD_LINES, STAGE_LABELS } from '@/types/pet';
import { calculateStreak } from '@/utils/statsCalculator';

export default function PetScreen() {
  const { colors, shadows } = useTheme();
  const router = useRouter();

  const pet = usePet();
  const { checkHealthDecay, feed, canFeed, toggleSleep } = usePetStore();
  const workouts = useWorkoutStore((s) => s.workouts);

  const species = getSpecies(pet.speciesId);
  const streak = calculateStreak(workouts);
  const healthColor = colorForHealth(pet.health);

  // Decay is charged on open and again whenever the app comes back to the
  // foreground — otherwise a session left running for days would keep
  // showing stale health. `checkHealthDecay` is idempotent, so running it
  // more often than necessary costs the pet nothing.
  useEffect(() => {
    checkHealthDecay();

    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') checkHealthDecay();
    });
    return () => sub.remove();
  }, [checkHealthDecay]);

  const handleFeed = () => {
    const fed = feed();
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(
        fed ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning
      ).catch(() => {});
    }
  };

  // What the pet "says" — activity first, then mood.
  const speech =
    pet.activity === 'sleeping'
      ? 'Shhh... dreaming about squats.'
      : pet.activity === 'eating'
        ? 'Mmm, thank you!'
        : pet.activity === 'celebrating'
          ? 'That was a great workout!'
          : MOOD_LINES[pet.mood];

  return (
    <Screen padBottom={Spacing['4xl']}>
      {/* ============================================
          HEADER
          ============================================ */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Txt variant="micro" color="subtle">
            {species.name.toUpperCase()} · {STAGE_LABELS[pet.stage].toUpperCase()}
          </Txt>
          <Txt variant="display" numberOfLines={1}>
            {pet.name}
          </Txt>
        </View>

        <Row gap={Spacing.sm}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open closet"
            onPress={() => router.push('/closet')}
            style={[styles.iconButton, { backgroundColor: colors.surface }, shadows.card]}
          >
            <FontAwesome name="magic" size={18} color={colors.accentText} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => router.push('/modal')}
            style={[styles.iconButton, { backgroundColor: colors.surface }, shadows.card]}
          >
            <FontAwesome name="cog" size={18} color={colors.textMuted} />
          </Pressable>
        </Row>
      </View>

      {/* ============================================
          THE PET
          ============================================ */}
      <Animated.View entering={FadeIn.duration(400)} style={styles.stage}>
        {/* A soft pool of light so the pet sits in a place rather than
            floating on the page background. */}
        <View style={[styles.spotlight, { backgroundColor: colors.backgroundAlt, borderColor: colors.border }]} />

        {/* 240 is a whole multiple of the 40px sprite grid, so nothing
            lands on a half pixel. PixelPet rounds to the nearest multiple
            anyway, but picking one that already fits keeps the layout
            honest about the size it actually gets. */}
        <PixelPet
          speciesId={pet.speciesId}
          stage={pet.stage}
          mood={pet.mood}
          activity={pet.activity}
          outfit={pet.outfit}
          size={240}
          hatchProgress={pet.progress.ratio}
          onPoke={() => {
            if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }}
        />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).duration(360)}>
        <View style={[styles.speech, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Txt variant="body" color="muted" style={styles.speechText}>
            {speech}
          </Txt>
        </View>
      </Animated.View>

      {/* ============================================
          VITALS
          ============================================ */}
      <Animated.View entering={FadeInDown.delay(180).duration(360)}>
        <Card style={styles.vitals}>
          <View style={styles.vitalsHeader}>
            <Badge label={MOOD_LABELS[pet.mood].toUpperCase()} color="#FFFFFF" bg={healthColor} />
            {streak > 0 ? <Badge label={`🔥 ${streak} DAY STREAK`} /> : null}
          </View>

          <HealthBar health={pet.health} />

          {/* Evolution */}
          <View style={styles.xpBlock}>
            <View style={styles.xpLabelRow}>
              <Txt variant="micro" color="subtle">
                {pet.progress.nextStage
                  ? `GROWTH TO ${STAGE_LABELS[pet.progress.nextStage].toUpperCase()}`
                  : 'FULLY GROWN'}
              </Txt>
              <Txt variant="caption" color="muted">
                {pet.progress.nextStage ? `${pet.progress.xpToNextStage} XP to go` : `${pet.xp} XP`}
              </Txt>
            </View>
            <ProgressBar value={pet.progress.ratio} color={colors.violet} />
          </View>
        </Card>
      </Animated.View>

      {/* ============================================
          CARE
          ============================================ */}
      <Animated.View entering={FadeInDown.delay(240).duration(360)} style={styles.care}>
        <Row>
          <Button
            title={pet.isAsleep ? 'Wake up' : 'Nap'}
            variant="secondary"
            onPress={toggleSleep}
            icon={
              <FontAwesome
                name={pet.isAsleep ? 'sun-o' : 'moon-o'}
                size={16}
                color={colors.text}
              />
            }
          />
          <Button
            title={canFeed() ? 'Feed' : 'Full'}
            variant="secondary"
            disabled={!canFeed()}
            onPress={handleFeed}
            icon={<FontAwesome name="cutlery" size={15} color={colors.text} />}
          />
        </Row>

        <Button
          title="Log a workout"
          onPress={() => router.push('/(tabs)/workouts')}
          icon={<FontAwesome name="plus" size={15} color={colors.textOnAccent} />}
          style={styles.primaryCta}
        />
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  headerText: {
    flex: 1,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.md,
  },
  spotlight: {
    position: 'absolute',
    width: 216,
    height: 216,
    borderRadius: 108,
    borderWidth: 1,
    bottom: 24,
  },
  speech: {
    alignSelf: 'center',
    maxWidth: 320,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    marginTop: Spacing.xs,
  },
  speechText: {
    textAlign: 'center',
    fontStyle: 'italic',
  },
  vitals: {
    marginTop: Spacing.xl,
    gap: Spacing.lg,
  },
  vitalsHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  xpBlock: {
    gap: Spacing.sm,
  },
  xpLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  care: {
    marginTop: Spacing.xl,
    gap: Spacing.md,
  },
  primaryCta: {
    marginTop: Spacing.xs,
  },
});
