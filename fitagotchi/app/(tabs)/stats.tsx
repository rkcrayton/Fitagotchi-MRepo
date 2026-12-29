/**
 * Stats.
 *
 * All values here are derived from the workout list on every render rather
 * than stored, so they can never disagree with the log itself.
 */

import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';

import PixelPet from '@/components/pet/pixel/PixelPet';
import { Badge, Card, ProgressBar, Row, Screen, SectionHeader, StatTile, Txt } from '@/components/ui';
import { useTheme } from '@/components/useTheme';
import { Radius, Spacing, colorForHealth } from '@/constants/theme';
import { usePet } from '@/hooks/usePet';
import { useWorkoutStore } from '@/store/workoutStore';
import { STAGE_LABELS, Workout, WorkoutType } from '@/types';
import {
  DailyStats,
  calculateWorkoutSummary,
  getMaxDailyMinutes,
} from '@/utils/statsCalculator';

const WORKOUT_ICONS: Record<WorkoutType, string> = {
  walking: '🚶',
  running: '🏃',
  cycling: '🚴',
  swimming: '🏊',
  strength: '💪',
  yoga: '🧘',
  cardio: '❤️',
  other: '⭐',
};

const WORKOUT_LABELS: Record<WorkoutType, string> = {
  walking: 'Walking',
  running: 'Running',
  cycling: 'Cycling',
  swimming: 'Swimming',
  strength: 'Strength',
  yoga: 'Yoga',
  cardio: 'Cardio',
  other: 'Other',
};

// ============================================
// WEEKLY CHART
// ============================================

const CHART_HEIGHT = 110;

function WeeklyChart({ dailyStats }: { dailyStats: DailyStats[] }) {
  const { colors } = useTheme();
  const maxMinutes = getMaxDailyMinutes(dailyStats);
  const today = new Date().toDateString();

  return (
    <Card variant="flat">
      <View style={styles.chart}>
        {dailyStats.map((day, index) => {
          const isToday = day.day.toDateString() === today;
          // Empty days keep a 3px stub so the baseline stays readable.
          const height = day.minutes > 0 ? Math.max(6, (day.minutes / maxMinutes) * CHART_HEIGHT) : 3;

          return (
            <View key={index} style={styles.chartColumn}>
              <Txt variant="micro" color="subtle" style={styles.chartValue}>
                {day.minutes > 0 ? day.minutes : ''}
              </Txt>

              <View style={styles.chartBarArea}>
                <Animated.View
                  entering={FadeInUp.delay(index * 50).duration(400)}
                  style={[
                    styles.bar,
                    {
                      height,
                      backgroundColor:
                        day.minutes > 0
                          ? isToday
                            ? colors.accent
                            : colors.violet
                          : colors.surfaceSunken,
                    },
                  ]}
                />
              </View>

              <Txt variant="micro" color={isToday ? 'accent' : 'subtle'}>
                {day.dayName.slice(0, 1)}
              </Txt>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

// ============================================
// HISTORY ROW
// ============================================

function HistoryItem({ workout, first }: { workout: Workout; first: boolean }) {
  const { colors } = useTheme();
  const date = new Date(workout.date);

  return (
    <View
      style={[styles.historyRow, !first && { borderTopWidth: 1, borderTopColor: colors.border }]}
    >
      <Txt variant="heading">{WORKOUT_ICONS[workout.type]}</Txt>

      <View style={styles.historyText}>
        <Txt variant="bodyStrong">{WORKOUT_LABELS[workout.type]}</Txt>
        <Txt variant="caption" color="subtle">
          {workout.duration} min · {workout.intensity}
          {workout.source === 'health-api' ? ' · synced' : ''}
        </Txt>
      </View>

      <View style={styles.historyDate}>
        <Txt variant="caption" color="muted">
          {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
        </Txt>
        <Txt variant="micro" color="subtle">
          {date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
        </Txt>
      </View>
    </View>
  );
}

// ============================================
// SCREEN
// ============================================

export default function StatsScreen() {
  const { colors } = useTheme();
  const workouts = useWorkoutStore((s) => s.workouts);
  const pet = usePet();

  const summary = calculateWorkoutSummary(workouts);

  // ---- Empty state ----
  if (workouts.length === 0) {
    return (
      <Screen scroll={false}>
        <View style={styles.empty}>
          <PixelPet
            speciesId={pet.speciesId}
            stage={pet.stage}
            mood="tired"
            outfit={pet.outfit}
            size={160}
          />
          <Txt variant="title" style={styles.emptyTitle}>
            No workouts yet
          </Txt>
          <Txt variant="body" color="muted" style={styles.emptyBody}>
            Log your first workout and {pet.name}'s stats will start filling in here.
          </Txt>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Txt variant="display">Stats</Txt>

      {/* ---- Pet summary ---- */}
      <Animated.View entering={FadeInDown.duration(300)}>
        <Card style={styles.petCard}>
          <PixelPet
            speciesId={pet.speciesId}
            stage={pet.stage}
            mood={pet.mood}
            outfit={pet.outfit}
            size={80}
            animated={false}
          />
          <View style={styles.petCardText}>
            <Txt variant="heading">{pet.name}</Txt>
            <Txt variant="caption" color="muted">
              {STAGE_LABELS[pet.stage]} · {pet.xp} XP
            </Txt>
            <View style={styles.petBadges}>
              <Badge
                label={`${Math.round(pet.health)}% HEALTH`}
                color="#FFFFFF"
                bg={colorForHealth(pet.health)}
              />
            </View>
          </View>
        </Card>
      </Animated.View>

      {/* ---- Headline numbers ---- */}
      <Animated.View entering={FadeInDown.delay(60).duration(300)} style={styles.section}>
        <Row>
          <StatTile label="This week" value={summary.weekWorkouts} caption="workouts" />
          <StatTile label="Minutes" value={summary.weekMinutes} caption="this week" />
          <StatTile
            label="Streak"
            value={summary.currentStreak}
            caption={summary.currentStreak === 1 ? 'day' : 'days'}
            accent={summary.currentStreak > 0 ? colors.accent : undefined}
          />
        </Row>
      </Animated.View>

      {/* ---- Week chart ---- */}
      <Animated.View entering={FadeInDown.delay(120).duration(300)} style={styles.section}>
        <SectionHeader title="Last 7 days" />
        <WeeklyChart dailyStats={summary.dailyStats} />
      </Animated.View>

      {/* ---- Growth ---- */}
      <Animated.View entering={FadeInDown.delay(180).duration(300)} style={styles.section}>
        <SectionHeader title="Growth" />
        <Card>
          <View style={styles.growthLabels}>
            <Txt variant="bodyStrong">{STAGE_LABELS[pet.stage]}</Txt>
            <Txt variant="caption" color="muted">
              {pet.progress.nextStage
                ? `${pet.progress.xpIntoStage} / ${pet.progress.xpForStage} XP`
                : 'Fully grown'}
            </Txt>
          </View>
          <ProgressBar value={pet.progress.ratio} color={colors.violet} height={12} />
          {pet.progress.nextStage ? (
            <Txt variant="caption" color="subtle" style={styles.growthHint}>
              {pet.progress.xpToNextStage} XP until {STAGE_LABELS[pet.progress.nextStage]}.
            </Txt>
          ) : null}
        </Card>
      </Animated.View>

      {/* ---- All time ---- */}
      <Animated.View entering={FadeInDown.delay(240).duration(300)} style={styles.section}>
        <SectionHeader title="All time" />
        <Row>
          <StatTile label="Workouts" value={summary.totalWorkouts} />
          <StatTile label="Minutes" value={summary.totalMinutes} />
          <StatTile
            label="Avg session"
            value={Math.round(summary.totalMinutes / summary.totalWorkouts)}
            caption="min"
          />
        </Row>
      </Animated.View>

      {/* ---- History ---- */}
      <View style={styles.section}>
        <SectionHeader title="History" />
        <Card padded={false}>
          {workouts.map((workout, i) => (
            <HistoryItem key={workout.id} workout={workout} first={i === 0} />
          ))}
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: Spacing['2xl'] },

  petCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  petCardText: { flex: 1, gap: 2 },
  petBadges: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xs },

  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  chartColumn: { flex: 1, alignItems: 'center', gap: Spacing.xs },
  chartValue: { height: 14 },
  chartBarArea: { height: CHART_HEIGHT, justifyContent: 'flex-end' },
  bar: { width: 22, borderRadius: Radius.sm },

  growthLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.sm,
  },
  growthHint: { marginTop: Spacing.sm },

  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  historyText: { flex: 1, gap: 2 },
  historyDate: { alignItems: 'flex-end', gap: 2 },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { marginTop: Spacing.lg },
  emptyBody: { textAlign: 'center', marginTop: Spacing.sm, maxWidth: 290 },
});
