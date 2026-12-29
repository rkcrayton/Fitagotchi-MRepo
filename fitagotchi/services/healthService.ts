import { Platform } from 'react-native';
import { Workout, WorkoutType, WorkoutIntensity } from '@/types';

/**
 * ===========================================
 * HEALTH SERVICE - ABSTRACTION LAYER
 * ===========================================
 *
 * This service provides a unified interface for:
 * - Apple HealthKit (iOS)
 * - Google Health Connect (Android)
 *
 * KEY CONCEPTS:
 *
 * 1. Platform Abstraction
 *    - Same API for iOS and Android
 *    - Implementation differs internally
 *
 * 2. Permission Handling
 *    - Must request before accessing data
 *    - Users can deny or grant partially
 *
 * 3. Data Mapping
 *    - Health APIs have their own workout types
 *    - We map them to our app's types
 */

// ============================================
// TYPES
// ============================================

export interface HealthPermissionStatus {
  canRead: boolean;
  canWrite: boolean;
  notDetermined: boolean;
}

export interface HealthWorkout {
  id: string;
  type: WorkoutType;
  duration: number; // minutes
  intensity: WorkoutIntensity;
  startDate: string; // ISO string
  endDate: string; // ISO string
  calories?: number;
  distance?: number; // meters
  source: string; // "Apple Watch", "Fitbit", etc.
}

export interface HealthServiceInterface {
  isAvailable(): Promise<boolean>;
  requestPermissions(): Promise<boolean>;
  getPermissionStatus(): Promise<HealthPermissionStatus>;
  getWorkouts(startDate: Date, endDate: Date): Promise<HealthWorkout[]>;
}

// ============================================
// WORKOUT TYPE MAPPING
// ============================================

/**
 * Maps health API workout types to our app's types.
 *
 * HealthKit uses numbers (HKWorkoutActivityType)
 * Health Connect uses strings
 *
 * We normalize everything to our WorkoutType
 */

// HealthKit activity type numbers (iOS)
const HEALTHKIT_TYPE_MAP: Record<number, WorkoutType> = {
  37: 'running',      // HKWorkoutActivityTypeRunning
  52: 'walking',      // HKWorkoutActivityTypeWalking
  13: 'cycling',      // HKWorkoutActivityTypeCycling
  46: 'swimming',     // HKWorkoutActivityTypeSwimming
  20: 'strength',     // HKWorkoutActivityTypeFunctionalStrengthTraining
  50: 'yoga',         // HKWorkoutActivityTypeYoga
  // Many more...
};

// Health Connect activity types (Android)
const HEALTH_CONNECT_TYPE_MAP: Record<string, WorkoutType> = {
  'running': 'running',
  'walking': 'walking',
  'biking': 'cycling',
  'swimming': 'swimming',
  'weight_training': 'strength',
  'yoga': 'yoga',
  'cardio': 'cardio',
  // Many more...
};

export function mapHealthKitType(activityType: number): WorkoutType {
  return HEALTHKIT_TYPE_MAP[activityType] || 'other';
}

export function mapHealthConnectType(activityType: string): WorkoutType {
  return HEALTH_CONNECT_TYPE_MAP[activityType.toLowerCase()] || 'other';
}

// ============================================
// INTENSITY ESTIMATION
// ============================================

/**
 * Estimate workout intensity from calories and duration.
 * This is a rough heuristic since health APIs don't always
 * provide intensity directly.
 */
export function estimateIntensity(
  calories: number | undefined,
  durationMinutes: number
): WorkoutIntensity {
  if (!calories || durationMinutes === 0) return 'moderate';

  // Calories per minute
  const calPerMin = calories / durationMinutes;

  // Rough thresholds (vary by person, but reasonable defaults)
  if (calPerMin < 5) return 'light';
  if (calPerMin < 10) return 'moderate';
  return 'intense';
}

// ============================================
// UNAVAILABLE SERVICE (no native module)
// ============================================

/**
 * Stand-in used when neither HealthKit nor Health Connect can be reached —
 * Expo Go, the simulator, or any build without the native module linked.
 *
 * It deliberately returns *nothing*. An earlier version of this file had a
 * mock that generated plausible random workouts instead, which meant
 * tapping "Connect" wrote invented sessions into real history and inflated
 * streaks, XP and evolution with exercise nobody did. Fake data in a
 * fitness tracker is worse than no data: the whole point of the pet is
 * that its state means something. If you need sample data for screenshots,
 * seed the workout store directly rather than teaching this layer to lie.
 */
class UnavailableHealthService implements HealthServiceInterface {
  async isAvailable(): Promise<boolean> {
    return false;
  }

  async requestPermissions(): Promise<boolean> {
    return false;
  }

  async getPermissionStatus(): Promise<HealthPermissionStatus> {
    return { canRead: false, canWrite: false, notDetermined: false };
  }

  async getWorkouts(): Promise<HealthWorkout[]> {
    return [];
  }
}

// ============================================
// REAL HEALTHKIT SERVICE (iOS)
// ============================================

/**
 * Real HealthKit implementation.
 *
 * NOTE: This requires a development build with react-native-health
 * installed. It won't work in Expo Go.
 *
 * Installation:
 * npx expo install react-native-health
 * npx expo prebuild
 * npx expo run:ios
 */
class HealthKitService implements HealthServiceInterface {
  private AppleHealthKit: any = null;

  constructor() {
    // Dynamic import to avoid crash in Expo Go
    try {
      this.AppleHealthKit = require('react-native-health').default;
    } catch (e) {
      console.log('HealthKit not available (expected in Expo Go)');
    }
  }

  async isAvailable(): Promise<boolean> {
    if (!this.AppleHealthKit) return false;

    return new Promise((resolve) => {
      this.AppleHealthKit.isAvailable((err: any, available: boolean) => {
        resolve(available && !err);
      });
    });
  }

  async requestPermissions(): Promise<boolean> {
    if (!this.AppleHealthKit) return false;

    const permissions = {
      permissions: {
        read: ['Workout', 'ActiveEnergyBurned', 'DistanceWalkingRunning'],
        write: [],
      },
    };

    return new Promise((resolve) => {
      this.AppleHealthKit.initHealthKit(permissions, (err: any) => {
        resolve(!err);
      });
    });
  }

  async getPermissionStatus(): Promise<HealthPermissionStatus> {
    // HealthKit doesn't provide direct permission status check
    // We infer from whether we can access data
    const available = await this.isAvailable();
    return {
      canRead: available,
      canWrite: false,
      notDetermined: false,
    };
  }

  async getWorkouts(startDate: Date, endDate: Date): Promise<HealthWorkout[]> {
    if (!this.AppleHealthKit) return [];

    const options = {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    };

    return new Promise((resolve) => {
      this.AppleHealthKit.getWorkouts(options, (err: any, results: any[]) => {
        if (err || !results) {
          resolve([]);
          return;
        }

        const workouts: HealthWorkout[] = results.map((workout) => ({
          id: workout.id || `hk-${workout.start}`,
          type: mapHealthKitType(workout.activityType),
          duration: Math.round(workout.duration / 60), // seconds to minutes
          intensity: estimateIntensity(workout.calories, workout.duration / 60),
          startDate: workout.start,
          endDate: workout.end,
          calories: workout.calories,
          distance: workout.distance,
          source: workout.sourceName || 'Apple Health',
        }));

        resolve(workouts);
      });
    });
  }
}

// ============================================
// REAL HEALTH CONNECT SERVICE (Android)
// ============================================

/**
 * Real Health Connect implementation.
 *
 * NOTE: This requires a development build with expo-health-connect
 * installed. It won't work in Expo Go.
 *
 * Installation:
 * npx expo install expo-health-connect
 * npx expo prebuild
 * npx expo run:android
 */
class HealthConnectService implements HealthServiceInterface {
  private HealthConnect: any = null;

  constructor() {
    // Dynamic import to avoid crash in Expo Go
    try {
      this.HealthConnect = require('expo-health-connect');
    } catch (e) {
      console.log('Health Connect not available (expected in Expo Go)');
    }
  }

  async isAvailable(): Promise<boolean> {
    if (!this.HealthConnect) return false;

    try {
      const status = await this.HealthConnect.getSdkStatus();
      return status === this.HealthConnect.SdkAvailabilityStatus.SDK_AVAILABLE;
    } catch {
      return false;
    }
  }

  async requestPermissions(): Promise<boolean> {
    if (!this.HealthConnect) return false;

    try {
      await this.HealthConnect.requestPermission([
        { accessType: 'read', recordType: 'ExerciseSession' },
        { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
        { accessType: 'read', recordType: 'Distance' },
      ]);
      return true;
    } catch {
      return false;
    }
  }

  async getPermissionStatus(): Promise<HealthPermissionStatus> {
    if (!this.HealthConnect) {
      return { canRead: false, canWrite: false, notDetermined: true };
    }

    try {
      const granted = await this.HealthConnect.getGrantedPermissions();
      const hasRead = granted.some((p: any) =>
        p.recordType === 'ExerciseSession' && p.accessType === 'read'
      );
      return {
        canRead: hasRead,
        canWrite: false,
        notDetermined: !hasRead,
      };
    } catch {
      return { canRead: false, canWrite: false, notDetermined: true };
    }
  }

  async getWorkouts(startDate: Date, endDate: Date): Promise<HealthWorkout[]> {
    if (!this.HealthConnect) return [];

    try {
      const result = await this.HealthConnect.readRecords('ExerciseSession', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startDate.toISOString(),
          endTime: endDate.toISOString(),
        },
      });

      return result.records.map((session: any) => {
        const start = new Date(session.startTime);
        const end = new Date(session.endTime);
        const durationMs = end.getTime() - start.getTime();
        const durationMins = Math.round(durationMs / 60000);

        return {
          id: session.metadata?.id || `hc-${session.startTime}`,
          type: mapHealthConnectType(session.exerciseType),
          duration: durationMins,
          intensity: 'moderate' as WorkoutIntensity, // Health Connect doesn't provide this
          startDate: session.startTime,
          endDate: session.endTime,
          source: session.metadata?.dataOrigin?.packageName || 'Health Connect',
        };
      });
    } catch {
      return [];
    }
  }
}

// ============================================
// SERVICE FACTORY
// ============================================

/**
 * Creates the appropriate health service based on platform
 * and availability.
 *
 * Falls back to a service that reports nothing when the native module
 * isn't linked (Expo Go, the simulator, a build without the dependency).
 */

let healthServiceInstance: HealthServiceInterface | null = null;

export async function getHealthService(): Promise<HealthServiceInterface> {
  if (healthServiceInstance) {
    return healthServiceInstance;
  }

  // Try real service first
  if (Platform.OS === 'ios') {
    const service = new HealthKitService();
    if (await service.isAvailable()) {
      healthServiceInstance = service;
      return service;
    }
  } else if (Platform.OS === 'android') {
    const service = new HealthConnectService();
    if (await service.isAvailable()) {
      healthServiceInstance = service;
      return service;
    }
  }

  console.log('Health sync unavailable (native module not linked)');
  healthServiceInstance = new UnavailableHealthService();
  return healthServiceInstance;
}

/**
 * Whether this device can actually import workouts. The UI uses this to
 * decide whether to offer sync at all — there is no point showing a
 * "Connect" button that cannot do anything.
 */
export async function isHealthSyncAvailable(): Promise<boolean> {
  const service = await getHealthService();
  return service.isAvailable();
}

// ============================================
// CONVERSION HELPERS
// ============================================

/**
 * Convert HealthWorkout to our app's Workout type
 */
export function healthWorkoutToAppWorkout(hw: HealthWorkout): Omit<Workout, 'id'> {
  return {
    type: hw.type,
    duration: hw.duration,
    intensity: hw.intensity,
    date: hw.startDate,
    source: 'health-api',
  };
}

/**
 * Check if a health workout already exists in our store
 * (to avoid duplicates when syncing)
 */
export function isDuplicateWorkout(
  healthWorkout: HealthWorkout,
  existingWorkouts: Workout[]
): boolean {
  const hwDate = new Date(healthWorkout.startDate);

  return existingWorkouts.some((existing) => {
    if (existing.source !== 'health-api') return false;

    const existingDate = new Date(existing.date);
    const timeDiff = Math.abs(hwDate.getTime() - existingDate.getTime());

    // Consider duplicate if same type and within 5 minutes
    return (
      existing.type === healthWorkout.type &&
      timeDiff < 5 * 60 * 1000
    );
  });
}