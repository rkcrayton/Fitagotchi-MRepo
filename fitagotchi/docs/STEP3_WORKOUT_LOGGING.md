# Fitagotchi - Step 3: Workout Logging

This document explains the workout logging system built in Step 3.

---

## Table of Contents

1. [Overview](#overview)
2. [Data Flow](#data-flow)
3. [Form State Management](#form-state-management)
4. [React Native Form Components](#react-native-form-components)
5. [Health Gain Formula](#health-gain-formula)
6. [Coordinating Multiple Stores](#coordinating-multiple-stores)
7. [Rendering Lists](#rendering-lists)
8. [Styling Patterns](#styling-patterns)

---

## Overview

Step 3 adds the ability to log workouts, which restores the pet's health.

### What Was Built

| Feature | Description |
|---------|-------------|
| Workout type selector | Horizontal scrolling buttons with icons |
| Duration input | Preset buttons + custom text input |
| Intensity selector | Three-option toggle (light/moderate/intense) |
| Health preview | Real-time calculation of health gain |
| Submit & feedback | Saves workout, updates pet, shows confirmation |
| Recent workouts | List of last 5 logged workouts |

### Files Modified

```
app/(tabs)/workouts.tsx  - Main workout logging screen
```

### Files Used (already existed)

```
store/workoutStore.ts    - Workout history & calculateHealthGain()
store/petStore.ts        - Pet health management
types/index.ts           - TypeScript types
```

---

## Data Flow

When a user logs a workout, here's what happens:

```
┌─────────────────────────────────────────────────────────────┐
│  1. USER SUBMITS FORM                                       │
│     - Type: running                                         │
│     - Duration: 30 minutes                                  │
│     - Intensity: moderate                                   │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  2. VALIDATE INPUT                                          │
│     - Check duration is a valid number > 0                  │
│     - Show Alert if invalid                                 │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  3. CALCULATE HEALTH GAIN                                   │
│     calculateHealthGain(30, 'moderate')                     │
│     = (10 + 3) × 1.25 = 16%                                 │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  4. UPDATE WORKOUT STORE                                    │
│     addWorkout({                                            │
│       type: 'running',                                      │
│       duration: 30,                                         │
│       intensity: 'moderate',                                │
│       date: '2024-01-15T10:30:00.000Z',                     │
│       source: 'manual'                                      │
│     })                                                      │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  5. UPDATE PET STORE                                        │
│     addHealth(16)           → Pet health increases          │
│     setLastWorkoutDate(...) → Resets decay timer            │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  6. USER FEEDBACK                                           │
│     - Show success Alert                                    │
│     - Reset form to defaults                                │
│     - Pet screen auto-updates (Zustand reactivity)          │
└─────────────────────────────────────────────────────────────┘
```

---

## Form State Management

### The useState Pattern

Each form field gets its own state variable:

```typescript
// Workout type - uses our custom WorkoutType
const [selectedType, setSelectedType] = useState<WorkoutType>('walking');

// Duration - string because TextInput returns strings
const [duration, setDuration] = useState<string>('30');

// Intensity - uses our custom WorkoutIntensity
const [intensity, setIntensity] = useState<WorkoutIntensity>('moderate');
```

### Why String for Duration?

React Native's `TextInput` always returns a string, even with `keyboardType="number-pad"`:

```typescript
// TextInput gives us strings
<TextInput
  value={duration}           // "30" (string)
  onChangeText={setDuration} // Receives string
/>

// Convert when needed
const handleSubmit = () => {
  const durationNum = parseInt(duration, 10); // Now a number
  // ...
};
```

### Controlled vs Uncontrolled Components

We use **controlled components** where React manages the input value:

```typescript
// CONTROLLED (what we use)
<TextInput
  value={duration}           // Value FROM state
  onChangeText={setDuration} // Changes go TO state
/>

// UNCONTROLLED (not recommended in React)
<TextInput
  defaultValue="30"          // Initial value only
  // No way to know current value!
/>
```

**Benefits of controlled:**
- Single source of truth (state)
- Can validate/transform on every keystroke
- Easy to reset form
- Can compute derived values (like health preview)

---

## React Native Form Components

### TextInput

The basic text input component:

```typescript
<TextInput
  style={styles.durationInput}
  value={duration}              // Current value (controlled)
  onChangeText={setDuration}    // Called on every keystroke
  keyboardType="number-pad"     // Shows numeric keyboard
  placeholder="Enter minutes"   // Placeholder text
  placeholderTextColor="#999"   // Placeholder color
  maxLength={3}                 // Max characters
/>
```

**Common keyboardType values:**
- `"default"` - Standard keyboard
- `"number-pad"` - Numbers only
- `"decimal-pad"` - Numbers with decimal
- `"email-address"` - Email-optimized
- `"phone-pad"` - Phone number

### ScrollView (Horizontal)

For scrollable option lists:

```typescript
<ScrollView
  horizontal                         // Scroll horizontally
  showsHorizontalScrollIndicator={false}  // Hide scrollbar
  style={styles.typeScroller}
>
  {WORKOUT_OPTIONS.map((option) => (
    <Pressable key={option.type}>
      {/* Option content */}
    </Pressable>
  ))}
</ScrollView>
```

### Pressable

Touch handler for custom buttons:

```typescript
<Pressable
  style={[
    styles.typeButton,
    selectedType === option.type && styles.typeButtonSelected,
  ]}
  onPress={() => setSelectedType(option.type)}
>
  <Text>{option.label}</Text>
</Pressable>
```

**Pressable vs TouchableOpacity:**
- `Pressable` is newer and more flexible
- Supports `pressed` state for custom feedback
- Can customize hit area with `hitSlop`

### Alert

Native modal dialogs:

```typescript
// Simple alert
Alert.alert('Title', 'Message');

// With buttons
Alert.alert(
  'Confirm',
  'Are you sure?',
  [
    { text: 'Cancel', style: 'cancel' },
    { text: 'OK', onPress: () => doSomething() },
  ]
);
```

---

## Health Gain Formula

### The Calculation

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

### Formula Breakdown

```
Health Gain = (Base + Duration Bonus) × Intensity Multiplier

Where:
- Base = 10 (every workout gives at least 10%)
- Duration Bonus = floor(minutes / 10)
- Intensity Multiplier = 1.0 / 1.25 / 1.5
```

### Example Calculations

| Duration | Intensity | Base | Duration Bonus | Multiplier | Total |
|----------|-----------|------|----------------|------------|-------|
| 15 min | Light | 10 | 1 | 1.0 | 11% |
| 30 min | Light | 10 | 3 | 1.0 | 13% |
| 30 min | Moderate | 10 | 3 | 1.25 | 16% |
| 30 min | Intense | 10 | 3 | 1.5 | 20% |
| 45 min | Moderate | 10 | 4 | 1.25 | 18% |
| 60 min | Intense | 10 | 6 | 1.5 | 24% |

### Live Preview

The form shows a real-time preview:

```typescript
const previewHealthGain = (): number => {
  const durationNum = parseInt(duration, 10);
  if (isNaN(durationNum) || durationNum <= 0) return 0;
  return calculateHealthGain(durationNum, intensity);
};

// In render:
<Text style={styles.previewValue}>+{previewHealthGain()}%</Text>
```

This recalculates every time `duration` or `intensity` changes.

---

## Coordinating Multiple Stores

### Using Both Stores

```typescript
export default function WorkoutsScreen() {
  // Workout store - for workout history
  const { addWorkout, getRecentWorkouts } = useWorkoutStore();

  // Pet store - for health management
  const { addHealth, setLastWorkoutDate, name: petName } = usePetStore();

  // ...
}
```

### The Submission Flow

```typescript
const handleSubmit = () => {
  // 1. Validate
  const durationNum = parseInt(duration, 10);
  if (isNaN(durationNum) || durationNum <= 0) {
    Alert.alert('Invalid Duration', 'Please enter a valid duration.');
    return;
  }

  // 2. Calculate
  const healthGain = calculateHealthGain(durationNum, intensity);

  // 3. Update workout store
  addWorkout({
    type: selectedType,
    duration: durationNum,
    intensity,
    date: new Date().toISOString(),
    source: 'manual',
  });

  // 4. Update pet store
  addHealth(healthGain);
  setLastWorkoutDate(new Date().toISOString());

  // 5. Feedback
  Alert.alert('Workout Logged!', `${petName} gained ${healthGain}% health!`);

  // 6. Reset form
  setDuration('30');
  setIntensity('moderate');
};
```

### Why Two Stores?

Separation of concerns:
- **workoutStore** - Knows about workouts (history, types, dates)
- **petStore** - Knows about the pet (health, name, decay)

This makes each store simpler and more focused.

---

## Rendering Lists

### The .map() Pattern

```typescript
const WORKOUT_OPTIONS = [
  { type: 'walking', label: 'Walking', icon: '🚶' },
  { type: 'running', label: 'Running', icon: '🏃' },
  // ...
];

// In render:
{WORKOUT_OPTIONS.map((option) => (
  <Pressable
    key={option.type}  // Required unique identifier
    onPress={() => setSelectedType(option.type)}
  >
    <Text>{option.icon}</Text>
    <Text>{option.label}</Text>
  </Pressable>
))}
```

### Why Keys Matter

React uses `key` to track which items changed:

```typescript
// GOOD - stable, unique key
key={option.type}     // "walking", "running", etc.
key={workout.id}      // "abc123", "def456", etc.

// BAD - index can shift when items reorder
key={index}           // 0, 1, 2...

// BAD - missing key
// (React will warn in console)
```

### Conditional Rendering

Show section only if there's data:

```typescript
{recentWorkouts.length > 0 && (
  <View style={styles.section}>
    <Text>Recent Workouts</Text>
    {recentWorkouts.map((workout) => (
      // ...
    ))}
  </View>
)}
```

The `&&` operator returns the right side only if left side is truthy.

---

## Styling Patterns

### Conditional Styles

Apply styles based on state:

```typescript
<Pressable
  style={[
    styles.typeButton,                                      // Always applied
    selectedType === option.type && styles.typeButtonSelected,  // Conditional
  ]}
>
```

When the condition is `false`, React ignores `false` in the style array.

### Layout with Flexbox

Row of equal-width buttons:

```typescript
intensityRow: {
  flexDirection: 'row',  // Horizontal layout
  gap: 10,               // Space between items
},
intensityButton: {
  flex: 1,               // Each takes equal space
  padding: 12,
  borderRadius: 12,
  alignItems: 'center',  // Center content horizontally
},
```

### Negative Margins for Full-Width Scroll

Make horizontal scroll extend to screen edges:

```typescript
typeScroller: {
  marginHorizontal: -20,  // Pull out to edges
  paddingHorizontal: 20,  // But keep content padded
},
```

This creates "peek" effect where content is visible at edges.

### Color Scheme

Consistent colors used throughout:

```typescript
// Primary action (buttons, selections)
backgroundColor: '#4CAF50'  // Green

// Selected state
backgroundColor: '#4CAF50'
color: 'white'

// Unselected state
backgroundColor: '#f0f0f0'
color: '#666'

// Health preview box
backgroundColor: '#e8f5e9'  // Light green
color: '#2e7d32'            // Dark green
```

---

## Date Formatting Helper

### Relative Time Display

```typescript
function formatDate(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString();
}
```

**Output examples:**
- 30 seconds ago → "Just now"
- 5 minutes ago → "5m ago"
- 3 hours ago → "3h ago"
- 2 days ago → "2d ago"
- 10 days ago → "1/15/2024"

---

## Complete Form Flow

```
┌────────────────────────────────────────────────────────────┐
│                    WORKOUTS SCREEN                         │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  What did you do?                                          │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐            │
│  │  🚶  │ │  🏃  │ │  🚴  │ │  🏊  │ │  💪  │  →→→       │
│  │Walk │ │ Run  │ │Cycle │ │Swim  │ │Strng │            │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘            │
│                                                            │
│  How long? (minutes)                                       │
│  ┌────┐ ┌────┐ ┌────┐ ┌────┐                              │
│  │ 15 │ │ 30 │ │ 45 │ │ 60 │                              │
│  └────┘ └────┘ └────┘ └────┘                              │
│  ┌─────────────────────────────────┐                      │
│  │              30                 │                      │
│  └─────────────────────────────────┘                      │
│                                                            │
│  Intensity                                                 │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐                   │
│  │  Light   │ │ Moderate │ │  Intense │                   │
│  │Easy efft │ │Somewhat  │ │Very hard │                   │
│  └──────────┘ └──────────┘ └──────────┘                   │
│                                                            │
│  ┌─────────────────────────────────┐                      │
│  │ Health Gain            +16%     │                      │
│  └─────────────────────────────────┘                      │
│  ┌─────────────────────────────────┐                      │
│  │         LOG WORKOUT             │                      │
│  └─────────────────────────────────┘                      │
│                                                            │
│  Recent Workouts                                           │
│  ┌─────────────────────────────────┐                      │
│  │ 🏃 Running                      │                      │
│  │    30 min • moderate    5m ago  │                      │
│  └─────────────────────────────────┘                      │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

---

## Key Takeaways

1. **useState for forms** - Each field gets its own state
2. **Controlled components** - React manages input values
3. **TextInput returns strings** - Parse to numbers when needed
4. **Multiple stores work together** - Each handles its own domain
5. **map() for lists** - Always include unique `key` prop
6. **Conditional styles** - Use array syntax with `&&`
7. **Alert for feedback** - Native modal dialogs

---

## Next Steps

- **Step 4**: Stats screen with workout history and charts
- **Step 5**: Apple Health / Google Fit integration
- **Step 6**: Push notifications