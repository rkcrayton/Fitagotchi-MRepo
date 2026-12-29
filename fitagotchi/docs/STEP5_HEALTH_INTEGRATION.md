# Fitagotchi - Step 5: Health API Integration

This document explains the Apple HealthKit and Google Health Connect integration built in Step 5.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Platform Abstraction](#platform-abstraction)
4. [Service Factory Pattern](#service-factory-pattern)
5. [Health Data Mapping](#health-data-mapping)
6. [Duplicate Detection](#duplicate-detection)
7. [Cross-Store Coordination](#cross-store-coordination)
8. [Permission Handling](#permission-handling)
9. [Mock Service for Development](#mock-service-for-development)
10. [Production Deployment](#production-deployment)

---

## Overview

Step 5 adds automatic workout syncing from device health apps:

| Platform | Health App | API |
|----------|------------|-----|
| iOS | Apple Health | HealthKit |
| Android | Google Fit / Samsung Health | Health Connect |

### What Was Built

| Feature | Description |
|---------|-------------|
| Health Service | Unified interface for both platforms |
| Permission Flow | Request and track health data access |
| Workout Sync | Import workouts from device |
| Duplicate Detection | Prevent importing same workout twice |
| Auto-Sync | Sync automatically when app opens |
| Mock Service | Fake data for Expo Go development |

### Files Created

```
services/healthService.ts  - Platform abstraction & implementations
store/healthStore.ts       - Sync state management
components/HealthSync.tsx  - UI for sync controls
```

---

## Architecture

### High-Level Flow

```
┌─────────────────────────────────────────────────────────────┐
│                     DEVICE HEALTH APP                       │
│              (Apple Health / Health Connect)                │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ Native API
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    HEALTH SERVICE LAYER                     │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────┐ │
│  │  HealthKit      │  │ Health Connect  │  │    Mock     │ │
│  │  Service (iOS)  │  │ Service (And.)  │  │   Service   │ │
│  └────────┬────────┘  └────────┬────────┘  └──────┬──────┘ │
│           └────────────────────┼──────────────────┘        │
│                                ▼                            │
│                    HealthServiceInterface                   │
│                    (unified API)                            │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      HEALTH STORE                           │
│  - Permission state                                         │
│  - Sync status                                              │
│  - Coordinates with workoutStore & petStore                 │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      WORKOUT STORE                          │
│  - Receives synced workouts                                 │
│  - Merges with manual workouts                              │
│  - Marks source as 'health-api'                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Platform Abstraction

### The Problem

iOS and Android have completely different health APIs:

```typescript
// iOS HealthKit
AppleHealthKit.getWorkouts(options, (err, results) => { ... });

// Android Health Connect
const result = await HealthConnect.readRecords('ExerciseSession', { ... });
```

Different:
- Method names
- Parameter formats
- Response structures
- Workout type identifiers

### The Solution: Unified Interface

```typescript
// services/healthService.ts

export interface HealthServiceInterface {
  isAvailable(): Promise<boolean>;
  requestPermissions(): Promise<boolean>;
  getPermissionStatus(): Promise<HealthPermissionStatus>;
  getWorkouts(startDate: Date, endDate: Date): Promise<HealthWorkout[]>;
}
```

Now the rest of the app uses this interface without knowing which platform it's on:

```typescript
// In healthStore.ts
const service = await getHealthService(); // Returns correct implementation
const workouts = await service.getWorkouts(startDate, endDate);
// Works on iOS, Android, and Expo Go!
```

### Benefits

| Benefit | Explanation |
|---------|-------------|
| Single codebase | App code doesn't branch on platform |
| Easy testing | Swap in mock implementation |
| Future-proof | Add new platforms without changing app |
| Maintainable | Platform logic isolated in one file |

---

## Service Factory Pattern

### What Is It?

A factory creates objects without specifying exact class:

```typescript
// Factory function
export async function getHealthService(): Promise<HealthServiceInterface> {
  // Try iOS first
  if (Platform.OS === 'ios') {
    const service = new HealthKitService();
    if (await service.isAvailable()) {
      return service;
    }
  }

  // Try Android
  if (Platform.OS === 'android') {
    const service = new HealthConnectService();
    if (await service.isAvailable()) {
      return service;
    }
  }

  // Fall back to mock
  return new MockHealthService();
}
```

### Why Use It?

```typescript
// WITHOUT factory - code everywhere needs platform checks
if (Platform.OS === 'ios') {
  const healthKit = new HealthKitService();
  await healthKit.requestPermissions();
} else {
  const healthConnect = new HealthConnectService();
  await healthConnect.requestPermissions();
}

// WITH factory - clean and simple
const service = await getHealthService();
await service.requestPermissions();
```

### Singleton Pattern

We also use singleton to reuse the same service instance:

```typescript
let healthServiceInstance: HealthServiceInterface | null = null;

export async function getHealthService(): Promise<HealthServiceInterface> {
  // Return cached instance if exists
  if (healthServiceInstance) {
    return healthServiceInstance;
  }

  // Create and cache new instance
  healthServiceInstance = new HealthKitService();
  return healthServiceInstance;
}
```

---

## Health Data Mapping

### The Challenge

Health APIs use different identifiers for workout types:

```
iOS HealthKit:       37 (number)     → Running
Android Health:      "running"       → Running
Our App:             "running"       → Running
```

### Mapping Tables

```typescript
// iOS HealthKit uses enum numbers
const HEALTHKIT_TYPE_MAP: Record<number, WorkoutType> = {
  37: 'running',      // HKWorkoutActivityTypeRunning
  52: 'walking',      // HKWorkoutActivityTypeWalking
  13: 'cycling',      // HKWorkoutActivityTypeCycling
  46: 'swimming',     // HKWorkoutActivityTypeSwimming
  20: 'strength',     // HKWorkoutActivityTypeFunctionalStrengthTraining
  50: 'yoga',         // HKWorkoutActivityTypeYoga
};

// Android Health Connect uses strings
const HEALTH_CONNECT_TYPE_MAP: Record<string, WorkoutType> = {
  'running': 'running',
  'walking': 'walking',
  'biking': 'cycling',    // Different name!
  'swimming': 'swimming',
  'weight_training': 'strength',  // Different name!
  'yoga': 'yoga',
};
```

### Mapper Functions

```typescript
export function mapHealthKitType(activityType: number): WorkoutType {
  return HEALTHKIT_TYPE_MAP[activityType] || 'other';
}

export function mapHealthConnectType(activityType: string): WorkoutType {
  return HEALTH_CONNECT_TYPE_MAP[activityType.toLowerCase()] || 'other';
}
```

### Intensity Estimation

Health APIs don't always provide intensity, so we estimate:

```typescript
export function estimateIntensity(
  calories: number | undefined,
  durationMinutes: number
): WorkoutIntensity {
  if (!calories || durationMinutes === 0) return 'moderate';

  const calPerMin = calories / durationMinutes;

  if (calPerMin < 5) return 'light';      // < 5 cal/min
  if (calPerMin < 10) return 'moderate';  // 5-10 cal/min
  return 'intense';                        // > 10 cal/min
}
```

---

## Duplicate Detection

### The Problem

User syncs Monday, then syncs again Tuesday. We don't want Monday's workouts imported twice.

### The Solution

Check if a "similar" workout already exists:

```typescript
export function isDuplicateWorkout(
  healthWorkout: HealthWorkout,
  existingWorkouts: Workout[]
): boolean {
  const hwDate = new Date(healthWorkout.startDate);

  return existingWorkouts.some((existing) => {
    // Only compare against other health-api workouts
    if (existing.source !== 'health-api') return false;

    const existingDate = new Date(existing.date);
    const timeDiff = Math.abs(hwDate.getTime() - existingDate.getTime());

    // Same type AND within 5 minutes = duplicate
    return (
      existing.type === healthWorkout.type &&
      timeDiff < 5 * 60 * 1000  // 5 minutes in milliseconds
    );
  });
}
```

### Why 5 Minutes?

Health app timestamps might vary slightly:
- Apple Watch syncs at 10:30:15
- iPhone records it as 10:30:00

5-minute window catches these variations.

### Usage in Sync

```typescript
const healthWorkouts = await service.getWorkouts(startDate, endDate);
const existingWorkouts = useWorkoutStore.getState().workouts;

// Filter out duplicates
const newWorkouts = healthWorkouts.filter(
  (hw) => !isDuplicateWorkout(hw, existingWorkouts)
);

// Only add truly new workouts
for (const hw of newWorkouts) {
  useWorkoutStore.getState().addWorkout(workoutData);
}
```

---

## Cross-Store Coordination

### The Challenge

Syncing involves three stores:

1. **healthStore** - Manages sync state
2. **workoutStore** - Stores workout data
3. **petStore** - Updates pet health

### How Zustand Stores Communicate

Zustand stores are independent, but can access each other:

```typescript
// In healthStore.ts

syncWorkouts: async () => {
  // 1. Get workouts from device
  const healthWorkouts = await service.getWorkouts(startDate, endDate);

  // 2. Access workoutStore directly
  const existingWorkouts = useWorkoutStore.getState().workouts;

  // 3. Add new workouts to workoutStore
  for (const hw of newWorkouts) {
    useWorkoutStore.getState().addWorkout(workoutData);
  }

  // 4. Update petStore
  usePetStore.getState().addHealth(totalHealthGain);
  usePetStore.getState().setLastWorkoutDate(new Date().toISOString());
}
```

### Key Pattern: `useStore.getState()`

```typescript
// Inside a component (reactive)
const { workouts } = useWorkoutStore();

// Inside another store or function (non-reactive)
const workouts = useWorkoutStore.getState().workouts;
```

`getState()` gives direct access without React hooks.

---

## Permission Handling

### Permission States

```typescript
interface HealthPermissionStatus {
  canRead: boolean;      // Can read workout data
  canWrite: boolean;     // Can write workout data
  notDetermined: boolean; // User hasn't been asked yet
}
```

### State Machine

```
                    ┌─────────────────┐
                    │  Not Determined │
                    │  (initial)      │
                    └────────┬────────┘
                             │
                    requestPermission()
                             │
              ┌──────────────┴──────────────┐
              ▼                              ▼
     ┌─────────────────┐           ┌─────────────────┐
     │    Granted      │           │     Denied      │
     │                 │           │                 │
     └─────────────────┘           └─────────────────┘
              │                              │
              ▼                              ▼
     Can sync workouts              Show "enable in
                                    Settings" message
```

### UI States

```typescript
// Not connected yet
if (!isPermissionGranted) {
  return (
    <View>
      <Text>Connect to import workouts</Text>
      <Button onPress={requestPermission}>Connect</Button>
    </View>
  );
}

// Connected
return (
  <View>
    <Text>Health App Connected</Text>
    <Button onPress={syncWorkouts}>Sync</Button>
  </View>
);
```

---

## Mock Service for Development

### Why Mock?

Expo Go doesn't include native health modules. Without mock:

```
ERROR: Cannot find module 'react-native-health'
App crashes immediately
```

With mock:

```
App works, shows simulated data
Can develop full UI flow
```

### Mock Implementation

```typescript
class MockHealthService implements HealthServiceInterface {
  private permissionGranted = false;

  async isAvailable(): Promise<boolean> {
    return true; // Always "available"
  }

  async requestPermissions(): Promise<boolean> {
    await this.delay(1000); // Simulate dialog
    this.permissionGranted = true;
    return true;
  }

  async getWorkouts(startDate: Date, endDate: Date): Promise<HealthWorkout[]> {
    await this.delay(500); // Simulate API call
    return this.generateMockWorkouts(startDate, endDate);
  }

  private generateMockWorkouts(...): HealthWorkout[] {
    // Generate realistic fake data
    const types = ['running', 'walking', 'cycling'];
    const sources = ['Apple Watch', 'Fitbit', 'Garmin'];

    // Create 0-2 random workouts per day
    // ...
  }
}
```

### Automatic Fallback

```typescript
export async function getHealthService(): Promise<HealthServiceInterface> {
  // Try real service
  if (Platform.OS === 'ios') {
    const service = new HealthKitService();
    if (await service.isAvailable()) {
      return service; // Use real HealthKit
    }
  }

  // Native not available, use mock
  console.log('Using mock health service');
  return new MockHealthService();
}
```

---

## Production Deployment

### Expo Go Limitations

Expo Go is a pre-built app. It includes common native modules but NOT:
- HealthKit
- Health Connect
- Other specialized native APIs

### Development Builds

For production, create a custom build with native modules:

```bash
# 1. Install native packages
npx expo install react-native-health     # iOS HealthKit
npx expo install expo-health-connect     # Android Health Connect

# 2. Generate native project files
npx expo prebuild

# 3. Configure permissions (automatic with expo-health-connect)

# 4. Build and run
npx expo run:ios      # Run on iOS device/simulator
npx expo run:android  # Run on Android device/emulator
```

### iOS Configuration

Add to `ios/[AppName]/Info.plist`:

```xml
<key>NSHealthShareUsageDescription</key>
<string>Fitagotchi needs access to your workouts to keep your pet healthy!</string>
<key>NSHealthUpdateUsageDescription</key>
<string>Fitagotchi can log workouts to Apple Health.</string>
```

### Android Configuration

Add to `android/app/src/main/AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.health.READ_EXERCISE" />
```

---

## Component: HealthSync

### Visual States

**Not Connected:**
```
┌────────────────────────────────────────────────────────────┐
│  ❤️  Health App Sync                                       │
│      Connect to import workouts automatically              │
│                                                            │
│      ┌─────────────────────┐                               │
│      │      Connect        │                               │
│      └─────────────────────┘                               │
└────────────────────────────────────────────────────────────┘
```

**Connected:**
```
┌────────────────────────────────────────────────────────────┐
│  ✓  Health App Connected                           🔄      │
│     Last synced: 5m ago (3 workouts)                       │
│  ─────────────────────────────────────────────────────     │
│     Auto-sync                              [=========]     │
│     Sync when you open the app                             │
└────────────────────────────────────────────────────────────┘
```

**Syncing:**
```
┌────────────────────────────────────────────────────────────┐
│  ✓  Health App Connected                           ⟳       │
│     Syncing...                                 (spinning)  │
└────────────────────────────────────────────────────────────┘
```

### Auto-Sync Logic

```typescript
useEffect(() => {
  if (isPermissionGranted && autoSyncEnabled) {
    // Only sync if last sync was more than 1 hour ago
    if (lastSyncDate) {
      const hoursSinceSync = (Date.now() - new Date(lastSyncDate).getTime()) / 3600000;
      if (hoursSinceSync < 1) return;
    }
    syncWorkouts();
  }
}, [isPermissionGranted, autoSyncEnabled]);
```

---

## Data Flow Summary

```
User taps "Connect"
        │
        ▼
requestPermission()
        │
        ├── iOS: HealthKit permission dialog
        │
        └── Android: Health Connect permission dialog
        │
        ▼
Permission granted → syncWorkouts()
        │
        ▼
getHealthService() → returns appropriate service
        │
        ▼
service.getWorkouts(last 7 days)
        │
        ▼
Map to app workout format
        │
        ▼
Filter duplicates
        │
        ▼
Add to workoutStore
        │
        ▼
Calculate total health gain
        │
        ▼
Update petStore.health
        │
        ▼
UI updates automatically (Zustand reactivity)
```

---

## Key Takeaways

1. **Platform abstraction** hides iOS/Android differences behind unified interface
2. **Factory pattern** creates correct implementation based on platform
3. **Mock service** enables development without native modules
4. **Duplicate detection** prevents re-importing same workouts
5. **Cross-store coordination** lets stores communicate via `getState()`
6. **Dynamic imports** prevent crashes when native modules missing
7. **Development builds** required for production health API access

---

## Files Reference

### services/healthService.ts

```
Interfaces:
├── HealthServiceInterface   - Unified API contract
├── HealthWorkout            - Workout from health app
└── HealthPermissionStatus   - Permission state

Classes:
├── MockHealthService        - Fake data for dev
├── HealthKitService         - iOS implementation
└── HealthConnectService     - Android implementation

Functions:
├── getHealthService()       - Factory function
├── mapHealthKitType()       - iOS type → app type
├── mapHealthConnectType()   - Android type → app type
├── estimateIntensity()      - Calories → intensity
├── healthWorkoutToAppWorkout() - Convert formats
└── isDuplicateWorkout()     - Detect duplicates
```

### store/healthStore.ts

```
State:
├── isPermissionGranted
├── isPermissionDenied
├── isSyncing
├── lastSyncDate
├── lastSyncCount
├── autoSyncEnabled
└── error

Actions:
├── requestPermission()
├── checkPermission()
├── syncWorkouts()
├── setAutoSync()
└── clearError()
```

---

## Next Steps

- **Step 6**: Push notifications for workout reminders