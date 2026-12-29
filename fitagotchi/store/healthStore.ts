import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createAppStorage } from './persistStorage';
import {
  getHealthService,
  healthWorkoutToAppWorkout,
  isDuplicateWorkout,
  HealthWorkout,
} from '@/services/healthService';
import { useWorkoutStore } from './workoutStore';
import { usePetStore, xpForWorkout } from './petStore';
import { calculateHealthGain } from './workoutStore';

/**
 * ===========================================
 * HEALTH SYNC STORE
 * ===========================================
 *
 * Manages:
 * - Permission status
 * - Sync state (loading, last sync time)
 * - Auto-sync settings
 *
 * This store coordinates between:
 * - Health Service (fetches from device)
 * - Workout Store (saves workouts)
 * - Pet Store (updates health)
 */

interface HealthSyncState {
  /**
   * Whether this device can import workouts at all, i.e. whether the
   * native health module is linked. `null` until checked. Not persisted —
   * it is a property of the build, not of the user.
   */
  isAvailable: boolean | null;

  // Permission
  isPermissionGranted: boolean;
  isPermissionDenied: boolean;

  // Sync status
  isSyncing: boolean;
  lastSyncDate: string | null;
  lastSyncCount: number;

  // Settings
  autoSyncEnabled: boolean;

  // Error
  error: string | null;
}

interface HealthSyncActions {
  // Permission
  requestPermission: () => Promise<boolean>;
  checkPermission: () => Promise<void>;

  // Sync
  syncWorkouts: () => Promise<number>;

  // Settings
  setAutoSync: (enabled: boolean) => void;

  // Error
  clearError: () => void;
}

type HealthStore = HealthSyncState & HealthSyncActions;

export const useHealthStore = create<HealthStore>()(
  persist(
    (set, get) => ({
      // ============================================
      // INITIAL STATE
      // ============================================

      isAvailable: null,
      isPermissionGranted: false,
      isPermissionDenied: false,
      isSyncing: false,
      lastSyncDate: null,
      lastSyncCount: 0,
      autoSyncEnabled: true,
      error: null,

      // ============================================
      // PERMISSION ACTIONS
      // ============================================

      requestPermission: async () => {
        try {
          const service = await getHealthService();
          const granted = await service.requestPermissions();

          set({
            isPermissionGranted: granted,
            isPermissionDenied: !granted,
            error: null,
          });

          return granted;
        } catch (error) {
          set({
            error: 'Failed to request health permissions',
            isPermissionDenied: true,
          });
          return false;
        }
      },

      checkPermission: async () => {
        try {
          const service = await getHealthService();
          const available = await service.isAvailable();

          if (!available) {
            // No native module: nothing to grant, nothing to sync. Clear
            // any permission left over from an older build so the UI
            // can't claim a connection that doesn't exist.
            set({
              isAvailable: false,
              isPermissionGranted: false,
              isPermissionDenied: false,
            });
            return;
          }

          const status = await service.getPermissionStatus();

          set({
            isAvailable: true,
            isPermissionGranted: status.canRead,
            isPermissionDenied: !status.canRead && !status.notDetermined,
          });
        } catch (error) {
          console.log('Error checking permissions:', error);
        }
      },

      // ============================================
      // SYNC ACTIONS
      // ============================================

      syncWorkouts: async () => {
        const { isPermissionGranted, isSyncing } = get();

        // Guard: Don't sync if already syncing or no permission
        if (isSyncing) return 0;
        if (!isPermissionGranted) {
          set({ error: 'Health permissions not granted' });
          return 0;
        }

        set({ isSyncing: true, error: null });

        try {
          const service = await getHealthService();

          // Get workouts from last 7 days
          const endDate = new Date();
          const startDate = new Date();
          startDate.setDate(startDate.getDate() - 7);

          const healthWorkouts = await service.getWorkouts(startDate, endDate);

          // Get existing workouts to check for duplicates
          const existingWorkouts = useWorkoutStore.getState().workouts;

          // Filter out duplicates
          const newWorkouts = healthWorkouts.filter(
            (hw) => !isDuplicateWorkout(hw, existingWorkouts)
          );

          // Add new workouts to store
          let totalHealthGain = 0;
          let totalXpGain = 0;

          for (const hw of newWorkouts) {
            const workoutData = healthWorkoutToAppWorkout(hw);
            useWorkoutStore.getState().addWorkout(workoutData);

            totalHealthGain += calculateHealthGain(hw.duration, hw.intensity);
            totalXpGain += xpForWorkout(hw.duration, hw.intensity);
          }

          // Update pet health if we got new workouts
          if (newWorkouts.length > 0 && totalHealthGain > 0) {
            usePetStore.getState().addHealth(totalHealthGain);
            // Synced workouts count toward evolution just like logged ones.
            usePetStore.getState().addXp(totalXpGain);
            usePetStore.getState().setLastWorkoutDate(new Date().toISOString());
            usePetStore.getState().celebrate();
          }

          set({
            isSyncing: false,
            lastSyncDate: new Date().toISOString(),
            lastSyncCount: newWorkouts.length,
          });

          return newWorkouts.length;
        } catch (error) {
          set({
            isSyncing: false,
            error: 'Failed to sync workouts from health app',
          });
          return 0;
        }
      },

      // ============================================
      // SETTINGS ACTIONS
      // ============================================

      setAutoSync: (enabled) => {
        set({ autoSyncEnabled: enabled });
      },

      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: 'health-sync-storage',
      storage: createAppStorage(),
      // Only persist these fields
      partialize: (state) => ({
        isPermissionGranted: state.isPermissionGranted,
        autoSyncEnabled: state.autoSyncEnabled,
        lastSyncDate: state.lastSyncDate,
      }),
    }
  )
);