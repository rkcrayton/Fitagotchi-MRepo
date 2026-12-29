# Fitagotchi - Step 1 Implementation Guide

This document explains everything built in Step 1: Project Setup & Basic Structure.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Tech Stack](#tech-stack)
3. [Folder Structure](#folder-structure)
4. [Navigation Setup](#navigation-setup)
5. [State Management with Zustand](#state-management-with-zustand)
6. [Components](#components)
7. [TypeScript Types](#typescript-types)
8. [Data Persistence](#data-persistence)
9. [How It All Connects](#how-it-all-connects)

---

## Project Overview

Fitagotchi is a React Native app built with Expo. The core concept: a digital pet whose health depends on the user's workout activity. In Step 1, we established the foundation:

- Tab-based navigation
- Pet display with mood states
- Health tracking system
- Persistent storage

---

## Tech Stack

| Technology | Purpose |
|------------|---------|
| **Expo** | React Native framework with built-in tooling |
| **Expo Router** | File-based navigation (similar to Next.js) |
| **Zustand** | Lightweight state management |
| **AsyncStorage** | Local data persistence |
| **TypeScript** | Type safety |

### Why These Choices?

**Expo** simplifies React Native development by handling native configurations, providing a development server, and offering easy access to device APIs.

**Expo Router** uses file-based routing where the file path becomes the URL/route:
- `app/(tabs)/index.tsx` → Home tab
- `app/(tabs)/workouts.tsx` → Workouts tab

**Zustand** is simpler than Redux with less boilerplate. A store is just a hook:
```typescript
const { health, name } = usePetStore();
```

---

## Folder Structure

```
fitagotchi/
├── app/                    # Screens (Expo Router)
│   ├── (tabs)/             # Tab group
│   │   ├── _layout.tsx     # Tab bar configuration
│   │   ├── index.tsx       # Pet screen (home)
│   │   ├── workouts.tsx    # Workout logging
│   │   └── stats.tsx       # Statistics
│   ├── _layout.tsx         # Root layout
│   ├── modal.tsx           # Modal screen
│   └── +not-found.tsx      # 404 page
├── components/             # Reusable UI components
│   ├── Pet.tsx             # Pet display
│   ├── HealthBar.tsx       # Health indicator
│   └── Themed.tsx          # Theme-aware Text/View
├── store/                  # Zustand state stores
│   ├── petStore.ts         # Pet state & actions
│   └── workoutStore.ts     # Workout history
├── types/                  # TypeScript definitions
│   └── index.ts            # All app types
├── constants/              # App constants
│   └── Colors.ts           # Theme colors
└── assets/                 # Images, fonts
```

### Key Concepts

**`(tabs)` folder**: The parentheses create a "group" in Expo Router. Files inside share the tab layout but `(tabs)` doesn't appear in the URL.

**`_layout.tsx` files**: Define how child routes are rendered. The tabs layout wraps screens in a tab bar.

---

## Navigation Setup

### Root Layout (`app/_layout.tsx`)

The root layout wraps the entire app with:
- Font loading
- Theme provider (dark/light mode)
- Stack navigator for modals

```typescript
export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });

  // Wait for fonts before rendering
  if (!loaded) return null;

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}
```

### Tab Layout (`app/(tabs)/_layout.tsx`)

Configures the bottom tab bar with three tabs:

```typescript
export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
        headerShown: useClientOnlyValue(false, true),
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Pet',
          tabBarIcon: ({ color }) => <TabBarIcon name="heart" color={color} />,
        }}
      />
      <Tabs.Screen
        name="workouts"
        options={{
          title: 'Workouts',
          tabBarIcon: ({ color }) => <TabBarIcon name="plus-circle" color={color} />,
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',
          tabBarIcon: ({ color }) => <TabBarIcon name="bar-chart" color={color} />,
        }}
      />
    </Tabs>
  );
}
```

**How it works:**
- `<Tabs>` creates a bottom tab navigator
- Each `<Tabs.Screen>` defines a tab
- `name` matches the filename (e.g., `index` → `index.tsx`)
- Icons come from `@expo/vector-icons/FontAwesome`

---

## State Management with Zustand

### Pet Store (`store/petStore.ts`)

Manages the pet's state: name, health, and last workout date.

```typescript
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface PetStore extends PetState {
  setName: (name: string) => void;
  addHealth: (amount: number) => void;
  decreaseHealth: (amount: number) => void;
  setLastWorkoutDate: (date: string) => void;
  checkHealthDecay: () => void;
}

export const usePetStore = create<PetStore>()(
  persist(
    (set, get) => ({
      // Initial state
      name: 'Buddy',
      health: 100,
      lastWorkoutDate: null,
      createdAt: new Date().toISOString(),

      // Actions
      setName: (name) => set({ name }),

      addHealth: (amount) =>
        set((state) => ({
          health: Math.min(100, state.health + amount), // Cap at 100
        })),

      decreaseHealth: (amount) =>
        set((state) => ({
          health: Math.max(0, state.health - amount), // Floor at 0
        })),

      setLastWorkoutDate: (date) => set({ lastWorkoutDate: date }),

      checkHealthDecay: () => {
        const { lastWorkoutDate, health } = get();
        if (!lastWorkoutDate) return;

        const lastWorkout = new Date(lastWorkoutDate);
        const now = new Date();
        const hoursSinceWorkout =
          (now.getTime() - lastWorkout.getTime()) / (1000 * 60 * 60);

        // Lose 5% health for every 24 hours without workout
        const daysWithoutWorkout = Math.floor(hoursSinceWorkout / 24);
        if (daysWithoutWorkout > 0) {
          const decay = daysWithoutWorkout * 5;
          set({ health: Math.max(0, health - decay) });
        }
      },
    }),
    {
      name: 'pet-storage',           // Key in AsyncStorage
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
```

**Key Zustand Concepts:**

1. **`create()`** - Creates a store hook
2. **`set()`** - Updates state (like setState in React)
3. **`get()`** - Reads current state
4. **`persist()`** - Middleware that saves state to storage

### Workout Store (`store/workoutStore.ts`)

Manages workout history and health calculations:

```typescript
export function calculateHealthGain(
  duration: number,
  intensity: WorkoutIntensity
): number {
  const intensityMultiplier = {
    light: 1,
    moderate: 1.25,
    intense: 1.5,
  };

  const baseGain = 10;                              // +10% for any workout
  const durationBonus = Math.floor(duration / 10);  // +1% per 10 minutes
  const total = (baseGain + durationBonus) * intensityMultiplier[intensity];

  return Math.round(total);
}
```

### Using Stores in Components

```typescript
// In any component:
import { usePetStore } from '@/store/petStore';

export default function PetScreen() {
  // Destructure what you need from the store
  const { name, health, checkHealthDecay } = usePetStore();

  useEffect(() => {
    checkHealthDecay(); // Check on mount
  }, []);

  return <Text>{name}'s health: {health}%</Text>;
}
```

---

## Components

### Pet Component (`components/Pet.tsx`)

Displays the pet with mood-based visuals:

```typescript
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Themed';
import { PetMood } from '@/types';

interface PetProps {
  mood: PetMood;
}

// Map moods to ASCII faces
const moodEmojis: Record<PetMood, string> = {
  happy: '(^_^)',
  content: '(o_o)',
  tired: '(-_-)',
  sad: '(;_;)',
  weak: '(x_x)',
};

// Map moods to border colors
const moodColors: Record<PetMood, string> = {
  happy: '#4CAF50',    // Green
  content: '#8BC34A',  // Light green
  tired: '#FFC107',    // Yellow
  sad: '#FF9800',      // Orange
  weak: '#f44336',     // Red
};

export default function Pet({ mood }: PetProps) {
  return (
    <View style={[styles.container, { borderColor: moodColors[mood] }]}>
      <Text style={styles.pet}>{moodEmojis[mood]}</Text>
    </View>
  );
}
```

**React Native Styling:**
- Uses `StyleSheet.create()` for performance
- Styles are JavaScript objects, not CSS
- `flexbox` is the default layout system

### HealthBar Component (`components/HealthBar.tsx`)

Visual health indicator with color coding:

```typescript
function getHealthColor(health: number): string {
  if (health >= 80) return '#4CAF50';  // Green
  if (health >= 60) return '#8BC34A';  // Light green
  if (health >= 40) return '#FFC107';  // Yellow
  if (health >= 20) return '#FF9800';  // Orange
  return '#f44336';                     // Red
}

export default function HealthBar({ health }: HealthBarProps) {
  const color = getHealthColor(health);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Health</Text>
      <View style={styles.barBackground}>
        {/* Dynamic width based on health percentage */}
        <View
          style={[
            styles.barFill,
            { width: `${health}%`, backgroundColor: color },
          ]}
        />
      </View>
      <Text style={styles.percentage}>{Math.round(health)}%</Text>
    </View>
  );
}
```

**Key Technique:** Dynamic styles using array syntax:
```typescript
style={[styles.barFill, { width: `${health}%` }]}
```
This merges the static `styles.barFill` with dynamic inline styles.

---

## TypeScript Types

All types are centralized in `types/index.ts`:

```typescript
// Pet mood based on health level
export type PetMood = 'happy' | 'content' | 'tired' | 'sad' | 'weak';

// Pet state structure
export interface PetState {
  name: string;
  health: number;           // 0-100
  lastWorkoutDate: string | null;
  createdAt: string;
}

// Available workout types
export type WorkoutType =
  | 'cardio'
  | 'strength'
  | 'yoga'
  | 'walking'
  | 'running'
  | 'cycling'
  | 'swimming'
  | 'other';

// Workout intensity levels
export type WorkoutIntensity = 'light' | 'moderate' | 'intense';

// Single workout record
export interface Workout {
  id: string;
  type: WorkoutType;
  duration: number;         // minutes
  intensity: WorkoutIntensity;
  date: string;             // ISO string
  source: 'manual' | 'health-api';
}

// Helper function to convert health to mood
export function getMoodFromHealth(health: number): PetMood {
  if (health >= 80) return 'happy';
  if (health >= 60) return 'content';
  if (health >= 40) return 'tired';
  if (health >= 20) return 'sad';
  return 'weak';
}
```

---

## Data Persistence

Data persists using **AsyncStorage** + **Zustand persist middleware**.

### How It Works

1. User changes pet name → `setName('Max')` called
2. Zustand updates state
3. Persist middleware serializes state to JSON
4. AsyncStorage saves to device storage
5. On app restart, persist middleware loads from AsyncStorage
6. State is restored automatically

### Storage Keys

- `pet-storage` - Pet state (name, health, lastWorkoutDate)
- `workout-storage` - Workout history array

---

## How It All Connects

### Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        App Launch                            │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  Zustand loads persisted state from AsyncStorage            │
│  - Pet: { name: 'Buddy', health: 100, lastWorkoutDate: ... }│
│  - Workouts: [...]                                          │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  PetScreen mounts                                           │
│  - Calls checkHealthDecay() to update health if needed      │
│  - Gets { name, health } from usePetStore()                 │
│  - Calculates mood using getMoodFromHealth(health)          │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  Components Render                                          │
│  - <Pet mood={mood} /> displays ASCII face                  │
│  - <HealthBar health={health} /> shows colored bar          │
│  - Mood text displays based on pet's feeling                │
└─────────────────────────────────────────────────────────────┘
```

### Component Hierarchy

```
RootLayout
└── ThemeProvider
    └── Stack Navigator
        ├── TabLayout (tabs)
        │   ├── PetScreen (index.tsx)
        │   │   ├── Pet
        │   │   └── HealthBar
        │   ├── WorkoutsScreen
        │   └── StatsScreen
        └── ModalScreen
```

---

## Running the App

```bash
# Start development server
npx expo start

# Run on iOS simulator
npx expo start --ios

# Run on Android emulator
npx expo start --android

# Type check
npx tsc --noEmit
```

---

## Next Steps

- **Step 2**: Add pet animations and visual polish
- **Step 3**: Implement workout logging form
- **Step 4**: Build stats and history screens
- **Step 5**: Integrate Apple Health / Google Fit
- **Step 6**: Add push notifications