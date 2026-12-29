import { Workout } from '@/types';

/**
 * ===========================================
 * STATS CALCULATOR UTILITIES
 * ===========================================
 *
 * This file contains pure functions for calculating
 * workout statistics. Pure functions:
 * - Take inputs, return outputs
 * - No side effects (don't modify external state)
 * - Same input always gives same output
 *
 * Benefits:
 * - Easy to test
 * - Easy to understand
 * - Can be reused anywhere
 */

// ============================================
// DATE HELPERS
// ============================================

/**
 * Get start of day (midnight) for a date
 */
export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

/**
 * Get start of week (Sunday midnight)
 */
export function startOfWeek(date: Date): Date {
  const result = startOfDay(date);
  const day = result.getDay(); // 0 = Sunday
  result.setDate(result.getDate() - day);
  return result;
}

/**
 * Check if two dates are the same day
 */
export function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

/**
 * Get array of last N days (including today)
 */
export function getLastNDays(n: number): Date[] {
  const days: Date[] = [];
  const today = startOfDay(new Date());

  for (let i = n - 1; i >= 0; i--) {
    const day = new Date(today);
    day.setDate(day.getDate() - i);
    days.push(day);
  }

  return days;
}

/**
 * Format date as short day name (Mon, Tue, etc.)
 */
export function formatDayShort(date: Date): string {
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

// ============================================
// WORKOUT FILTERS
// ============================================

/**
 * Get workouts from this week
 */
export function getWorkoutsThisWeek(workouts: Workout[]): Workout[] {
  const weekStart = startOfWeek(new Date());

  return workouts.filter((workout) => {
    const workoutDate = new Date(workout.date);
    return workoutDate >= weekStart;
  });
}

/**
 * Get workouts for a specific day
 */
export function getWorkoutsForDay(workouts: Workout[], day: Date): Workout[] {
  return workouts.filter((workout) => {
    const workoutDate = new Date(workout.date);
    return isSameDay(workoutDate, day);
  });
}

// ============================================
// STAT CALCULATIONS
// ============================================

/**
 * Calculate total minutes from workouts
 */
export function getTotalMinutes(workouts: Workout[]): number {
  return workouts.reduce((sum, workout) => sum + workout.duration, 0);
}

/**
 * Calculate current streak (consecutive days with workouts)
 *
 * How it works:
 * 1. Start from today (or yesterday if no workout today)
 * 2. Check if there's a workout for that day
 * 3. If yes, increment streak and go back one day
 * 4. If no, stop counting
 */
export function calculateStreak(workouts: Workout[]): number {
  if (workouts.length === 0) return 0;

  let streak = 0;
  const today = startOfDay(new Date());
  let checkDate = new Date(today);

  // Check if there's a workout today
  const todayWorkouts = getWorkoutsForDay(workouts, today);

  // If no workout today, start checking from yesterday
  // (user might not have worked out yet today)
  if (todayWorkouts.length === 0) {
    checkDate.setDate(checkDate.getDate() - 1);
  }

  // Count consecutive days with workouts
  while (true) {
    const dayWorkouts = getWorkoutsForDay(workouts, checkDate);

    if (dayWorkouts.length > 0) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Get minutes per day for last 7 days
 * Returns array of { day: Date, minutes: number, dayName: string }
 */
export interface DailyStats {
  day: Date;
  minutes: number;
  dayName: string;
  workoutCount: number;
}

export function getDailyStatsForWeek(workouts: Workout[]): DailyStats[] {
  const days = getLastNDays(7);

  return days.map((day) => {
    const dayWorkouts = getWorkoutsForDay(workouts, day);
    const minutes = getTotalMinutes(dayWorkouts);

    return {
      day,
      minutes,
      dayName: formatDayShort(day),
      workoutCount: dayWorkouts.length,
    };
  });
}

/**
 * Get the maximum minutes in a day (for chart scaling)
 */
export function getMaxDailyMinutes(dailyStats: DailyStats[]): number {
  const max = Math.max(...dailyStats.map((d) => d.minutes));
  // Return at least 30 for minimum chart height
  return Math.max(max, 30);
}

// ============================================
// SUMMARY STATS
// ============================================

export interface WorkoutSummary {
  // This week
  weekWorkouts: number;
  weekMinutes: number;

  // Streak
  currentStreak: number;

  // All time
  totalWorkouts: number;
  totalMinutes: number;

  // Daily breakdown
  dailyStats: DailyStats[];
}

export function calculateWorkoutSummary(workouts: Workout[]): WorkoutSummary {
  const thisWeekWorkouts = getWorkoutsThisWeek(workouts);
  const dailyStats = getDailyStatsForWeek(workouts);

  return {
    weekWorkouts: thisWeekWorkouts.length,
    weekMinutes: getTotalMinutes(thisWeekWorkouts),
    currentStreak: calculateStreak(workouts),
    totalWorkouts: workouts.length,
    totalMinutes: getTotalMinutes(workouts),
    dailyStats,
  };
}