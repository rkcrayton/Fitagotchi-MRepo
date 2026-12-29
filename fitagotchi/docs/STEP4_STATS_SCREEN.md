# Fitagotchi - Step 4: Stats & Workout History

This document explains the stats screen and data visualization built in Step 4.

---

## Table of Contents

1. [Overview](#overview)
2. [Pure Utility Functions](#pure-utility-functions)
3. [Derived State Pattern](#derived-state-pattern)
4. [Component Composition](#component-composition)
5. [Building a Bar Chart](#building-a-bar-chart)
6. [Streak Calculation](#streak-calculation)
7. [Date Handling](#date-handling)
8. [Empty States](#empty-states)

---

## Overview

Step 4 adds a stats screen that displays workout analytics and history.

### What Was Built

| Feature | Description |
|---------|-------------|
| Stat Cards | Weekly workouts, minutes, streak display |
| Weekly Chart | Bar chart of daily workout minutes |
| All-Time Stats | Total workouts and minutes |
| Workout History | Scrollable list of all workouts |
| Empty State | Friendly message when no data |

### Files Created/Modified

```
utils/statsCalculator.ts   - Pure functions for stat calculations
app/(tabs)/stats.tsx       - Stats screen UI
```

---

## Pure Utility Functions

### What Are Pure Functions?

A pure function:
1. Given the same input, always returns the same output
2. Has no side effects (doesn't modify external state)

```typescript
// PURE: Only depends on input, returns new value
function getTotalMinutes(workouts: Workout[]): number {
  return workouts.reduce((sum, w) => sum + w.duration, 0);
}

// IMPURE: Modifies external state
let total = 0;
function addToTotal(minutes: number): void {
  total += minutes; // Side effect!
}
```

### Why Pure Functions?

| Benefit | Explanation |
|---------|-------------|
| Testable | Pass input, check output. No mocking needed. |
| Predictable | Same input = same output. Always. |
| Reusable | No dependencies on external state. |
| Debuggable | Easy to trace data flow. |

### Our Stats Calculator

```typescript
// utils/statsCalculator.ts

// Pure function: filters workouts to this week
export function getWorkoutsThisWeek(workouts: Workout[]): Workout[] {
  const weekStart = startOfWeek(new Date());
  return workouts.filter((workout) => {
    const workoutDate = new Date(workout.date);
    return workoutDate >= weekStart;
  });
}

// Pure function: sums up duration
export function getTotalMinutes(workouts: Workout[]): number {
  return workouts.reduce((sum, workout) => sum + workout.duration, 0);
}

// Pure function: combines multiple calculations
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
```

### The reduce() Method

`reduce()` is powerful for aggregating arrays:

```typescript
// Syntax: array.reduce((accumulator, currentItem) => newAccumulator, initialValue)

// Sum all durations
const total = workouts.reduce((sum, workout) => sum + workout.duration, 0);

// How it works step by step:
// Initial: sum = 0
// Step 1:  sum = 0 + 30 = 30   (first workout: 30 min)
// Step 2:  sum = 30 + 45 = 75  (second workout: 45 min)
// Step 3:  sum = 75 + 20 = 95  (third workout: 20 min)
// Result:  95
```

---

## Derived State Pattern

### Stored vs Derived State

```typescript
// ❌ STORED STATE (can get out of sync)
const [workouts, setWorkouts] = useState([]);
const [weeklyCount, setWeeklyCount] = useState(0);
const [totalMinutes, setTotalMinutes] = useState(0);

// Every time workouts change, you must remember to update stats!
// Easy to forget, leads to bugs.

// ✅ DERIVED STATE (always accurate)
const { workouts } = useWorkoutStore();
const summary = calculateWorkoutSummary(workouts);
// summary.weekWorkouts, summary.totalMinutes, etc.

// Stats are calculated on every render.
// Always in sync with workouts. No bugs.
```

### When to Derive vs Store

| Derive (Calculate) | Store (useState/Zustand) |
|--------------------|--------------------------|
| Can be computed from other state | Is the source of truth |
| Would duplicate data | Cannot be calculated |
| Needs to stay in sync | User input |

**Examples:**
- Total minutes → Derive from workouts
- Current streak → Derive from workouts
- Workout list → Store (it's the source)
- Pet health → Store (it's the source)

### Performance Consideration

Deriving state means recalculating on every render. For our app, this is fine because:
- Workout array is small (dozens, not thousands)
- Calculations are simple (O(n) at worst)
- React is fast

For large datasets, consider `useMemo`:

```typescript
// Only recalculate when workouts changes
const summary = useMemo(
  () => calculateWorkoutSummary(workouts),
  [workouts]
);
```

---

## Component Composition

### Breaking Down the UI

Instead of one giant component, we create small, focused pieces:

```typescript
// Small, single-purpose component
function StatCard({ title, value, subtitle }: StatCardProps) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statTitle}>{title}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {subtitle && <Text style={styles.statSubtitle}>{subtitle}</Text>}
    </View>
  );
}
```

### Benefits of Composition

| Benefit | Example |
|---------|---------|
| Reusability | Use `StatCard` three times with different props |
| Readability | Main component is a clear outline |
| Testability | Can test `StatCard` in isolation |
| Maintainability | Change card style in one place |

### Our Component Structure

```
StatsScreen (main)
├── petStatus (inline)
├── StatCard × 3 (reusable)
├── WeeklyChart (sub-component)
├── allTimeStats (inline)
└── WorkoutHistoryItem × N (reusable)
```

### Inline vs Extracted Components

```typescript
// INLINE: Simple, used once, few lines
<View style={styles.petStatus}>
  <Text>{petName}</Text>
  <View style={styles.healthBadge}>
    <Text>{health}% Health</Text>
  </View>
</View>

// EXTRACTED: Complex, reusable, or many lines
function WeeklyChart({ dailyStats }: WeeklyChartProps) {
  // 50+ lines of chart logic
  return (
    <View style={styles.chart}>
      {/* Complex rendering */}
    </View>
  );
}
```

**Rule of thumb:** Extract when:
- Component is reused
- Component is complex (>20 lines)
- Component has its own logic/state

---

## Building a Bar Chart

### The Challenge

Create a bar chart without a charting library:

```
     30        45                 30
    ████      ████               ████
    ████      ████████           ████
    ████      ████████           ████     ░░░░
    Mon  Tue  Wed  Thu  Fri  Sat  Sun
```

### The Solution: Percentage-Based Heights

```typescript
function WeeklyChart({ dailyStats }: WeeklyChartProps) {
  // 1. Find the maximum value (for scaling)
  const maxMinutes = getMaxDailyMinutes(dailyStats); // e.g., 45
  const maxBarHeight = 100; // pixels

  return (
    <View style={styles.chart}>
      {dailyStats.map((day, index) => {
        // 2. Calculate height as percentage of max
        const barHeight = day.minutes > 0
          ? (day.minutes / maxMinutes) * maxBarHeight
          : 4; // Minimum height for empty days

        // Example: 30 minutes when max is 45
        // barHeight = (30 / 45) * 100 = 66.67px

        return (
          <View key={index} style={styles.chartBar}>
            <Text>{day.minutes > 0 ? day.minutes : ''}</Text>
            <View style={[styles.bar, { height: barHeight }]} />
            <Text>{day.dayName}</Text>
          </View>
        );
      })}
    </View>
  );
}
```

### Chart Layout with Flexbox

```typescript
chart: {
  flexDirection: 'row',        // Bars side by side
  justifyContent: 'space-between', // Even spacing
  alignItems: 'flex-end',      // Bars grow upward from bottom
  height: 140,                 // Fixed chart height
},
chartBar: {
  alignItems: 'center',        // Center bar and labels
  flex: 1,                     // Equal width for each day
},
bar: {
  width: 24,                   // Fixed bar width
  borderRadius: 4,             // Rounded corners
  minHeight: 4,                // Visible even when empty
},
```

### Visual Breakdown

```
┌─────────────────────────────────────────────────────────────┐
│  Chart Container (flexDirection: 'row', alignItems: 'flex-end')
│                                                             │
│    ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐  ┌─────┐
│    │ 30  │  │ 45  │  │     │  │     │  │     │  │ 30  │  │     │
│    │     │  │     │  │     │  │     │  │     │  │     │  │     │
│    │ ██  │  │ ██  │  │     │  │     │  │     │  │ ██  │  │ ░░  │
│    │ ██  │  │ ██  │  │     │  │     │  │     │  │ ██  │  │     │
│    │ ██  │  │ ██  │  │ ░░  │  │ ░░  │  │ ░░  │  │ ██  │  │     │
│    │ Mon │  │ Tue │  │ Wed │  │ Thu │  │ Fri │  │ Sat │  │ Sun │
│    └─────┘  └─────┘  └─────┘  └─────┘  └─────┘  └─────┘  └─────┘
│       ↑         ↑                                    ↑        ↑
│    chartBar  chartBar                            chartBar  chartBar
│    (flex:1)  (flex:1)                            (flex:1)  (flex:1)
└─────────────────────────────────────────────────────────────┘
```

---

## Streak Calculation

### What Is a Streak?

Consecutive days with at least one workout, counting backwards from today.

```
Today: Monday
       Sun  Mon  Tue  Wed  Thu  Fri  Sat  Sun  Mon
        ✓    ✓    ✓    ✓    ✗    ✓    ✓    ✓    ←Today
                       ↑
                  Streak breaks here

Streak = 4 days (Thu, Fri, Sat, Sun, Mon)
Wait, no workout Thursday, so:
Streak = 1 day (just Monday)
```

### The Algorithm

```typescript
export function calculateStreak(workouts: Workout[]): number {
  if (workouts.length === 0) return 0;

  let streak = 0;
  const today = startOfDay(new Date());
  let checkDate = new Date(today);

  // Special case: If no workout TODAY, start from yesterday
  // (User might not have worked out yet today)
  const todayWorkouts = getWorkoutsForDay(workouts, today);
  if (todayWorkouts.length === 0) {
    checkDate.setDate(checkDate.getDate() - 1);
  }

  // Count backwards until we find a day with no workout
  while (true) {
    const dayWorkouts = getWorkoutsForDay(workouts, checkDate);

    if (dayWorkouts.length > 0) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1); // Go back one day
    } else {
      break; // Streak broken
    }
  }

  return streak;
}
```

### Step-by-Step Example

```
Workouts: Mon, Tue, Wed (today), no Thu

Step 1: Check today (Wed) → Has workout → streak = 1
Step 2: Go back to Tue → Has workout → streak = 2
Step 3: Go back to Mon → Has workout → streak = 3
Step 4: Go back to Sun → No workout → STOP

Result: 3-day streak
```

---

## Date Handling

### Helper Functions

```typescript
// Get midnight of a date (for day comparisons)
export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

// Get start of week (Sunday)
export function startOfWeek(date: Date): Date {
  const result = startOfDay(date);
  const day = result.getDay(); // 0 = Sunday, 1 = Monday, etc.
  result.setDate(result.getDate() - day);
  return result;
}

// Check if two dates are the same calendar day
export function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}
```

### Why startOfDay?

Comparing dates with times is tricky:

```typescript
// These are different even though same day!
const a = new Date('2024-01-15T10:30:00');
const b = new Date('2024-01-15T14:45:00');
a === b; // false
a.getTime() === b.getTime(); // false

// Normalize to midnight for day comparison
const aDay = startOfDay(a); // 2024-01-15T00:00:00
const bDay = startOfDay(b); // 2024-01-15T00:00:00
aDay.getTime() === bDay.getTime(); // true
```

### Generating Last 7 Days

```typescript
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

// getLastNDays(7) returns:
// [6 days ago, 5 days ago, 4 days ago, 3 days ago, 2 days ago, yesterday, today]
```

### Date Formatting

```typescript
// Short day name: "Mon", "Tue", etc.
export function formatDayShort(date: Date): string {
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

// Full date and time in history
const dateStr = date.toLocaleDateString('en-US', {
  weekday: 'short',  // "Mon"
  month: 'short',    // "Jan"
  day: 'numeric',    // "15"
});
// Result: "Mon, Jan 15"

const timeStr = date.toLocaleTimeString('en-US', {
  hour: 'numeric',   // "10" or "2"
  minute: '2-digit', // "30"
});
// Result: "10:30 AM"
```

---

## Empty States

### Why Empty States Matter

When there's no data, don't show a broken or confusing UI:

```typescript
// ❌ BAD: Blank screen or weird layout
if (workouts.length === 0) {
  return <View />; // Just... nothing
}

// ✅ GOOD: Helpful empty state
if (workouts.length === 0) {
  return <EmptyState />;
}
```

### Our Empty State Component

```typescript
function EmptyState() {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>📊</Text>
      <Text style={styles.emptyTitle}>No workouts yet</Text>
      <Text style={styles.emptySubtitle}>
        Log your first workout to see your stats!
      </Text>
    </View>
  );
}
```

### Empty State Best Practices

| Element | Purpose |
|---------|---------|
| Icon/Illustration | Visual interest, breaks up blank space |
| Clear title | Explains the situation |
| Helpful message | Tells user what to do next |
| Optional CTA button | Direct action ("Log Workout") |

---

## Complete Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    USER LOGS WORKOUT                        │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  workoutStore.addWorkout()                                  │
│  workouts: [..., newWorkout]                                │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  StatsScreen re-renders (Zustand triggers update)          │
│  const { workouts } = useWorkoutStore();                    │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  calculateWorkoutSummary(workouts)                          │
│  - getWorkoutsThisWeek()                                    │
│  - getTotalMinutes()                                        │
│  - calculateStreak()                                        │
│  - getDailyStatsForWeek()                                   │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  UI renders with new data                                   │
│  - StatCards show updated counts                            │
│  - WeeklyChart bars update                                  │
│  - History shows new workout                                │
└─────────────────────────────────────────────────────────────┘
```

---

## Key Takeaways

1. **Pure functions** are predictable, testable, and reusable
2. **Derived state** prevents sync bugs - calculate, don't store
3. **Component composition** keeps code readable and maintainable
4. **Percentage-based charts** work without complex libraries
5. **Date normalization** (startOfDay) simplifies day comparisons
6. **Empty states** guide users when there's no data

---

## Files Reference

### utils/statsCalculator.ts

```
Functions:
├── startOfDay(date)           - Normalize to midnight
├── startOfWeek(date)          - Get Sunday of week
├── isSameDay(date1, date2)    - Compare calendar days
├── getLastNDays(n)            - Array of recent dates
├── formatDayShort(date)       - "Mon", "Tue", etc.
├── getWorkoutsThisWeek()      - Filter to current week
├── getWorkoutsForDay()        - Filter to specific day
├── getTotalMinutes()          - Sum durations
├── calculateStreak()          - Consecutive days count
├── getDailyStatsForWeek()     - Minutes per day
├── getMaxDailyMinutes()       - Highest day (for chart)
└── calculateWorkoutSummary()  - All stats combined
```

### app/(tabs)/stats.tsx

```
Components:
├── StatCard           - Single stat display
├── WeeklyChart        - 7-day bar chart
├── WorkoutHistoryItem - Single workout row
├── EmptyState         - No data message
└── StatsScreen        - Main screen (default export)
```

---

## Next Steps

- **Step 5**: Apple Health / Google Fit integration
- **Step 6**: Push notifications