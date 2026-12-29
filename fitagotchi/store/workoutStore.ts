import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createAppStorage } from './persistStorage';
import { Workout, WorkoutType, WorkoutIntensity } from '@/types';

interface WorkoutStore {
  workouts: Workout[];
  addWorkout: (workout: Omit<Workout, 'id'>) => Workout;
  getWorkoutsForDate: (date: string) => Workout[];
  getRecentWorkouts: (limit: number) => Workout[];
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

export function calculateHealthGain(duration: number, intensity: WorkoutIntensity): number {
  // Base: +10% for any workout
  // +1% per 10 minutes
  // Intensity bonus: light = 1x, moderate = 1.25x, intense = 1.5x
  const intensityMultiplier = {
    light: 1,
    moderate: 1.25,
    intense: 1.5,
  };

  const baseGain = 10;
  const durationBonus = Math.floor(duration / 10);
  const total = (baseGain + durationBonus) * intensityMultiplier[intensity];

  return Math.round(total);
}

export const useWorkoutStore = create<WorkoutStore>()(
  persist(
    (set, get) => ({
      workouts: [],

      addWorkout: (workoutData) => {
        const workout: Workout = {
          ...workoutData,
          id: generateId(),
        };
        set((state) => ({
          workouts: [workout, ...state.workouts],
        }));
        return workout;
      },

      getWorkoutsForDate: (date: string) => {
        const targetDate = new Date(date).toDateString();
        return get().workouts.filter(
          (w) => new Date(w.date).toDateString() === targetDate
        );
      },

      getRecentWorkouts: (limit: number) => {
        return get().workouts.slice(0, limit);
      },
    }),
    {
      name: 'workout-storage',
      storage: createAppStorage(),
    }
  )
);