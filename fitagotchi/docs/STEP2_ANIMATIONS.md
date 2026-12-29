# Fitagotchi - Step 2: Animations & Interactivity

This document explains the animation system added in Step 2.

---

## Table of Contents

1. [Overview](#overview)
2. [React Native Reanimated](#react-native-reanimated)
3. [Pet Component Animations](#pet-component-animations)
4. [Health Bar Animations](#health-bar-animations)
5. [Touch Interactions](#touch-interactions)
6. [Animation Cheat Sheet](#animation-cheat-sheet)

---

## Overview

In Step 2, we transformed static components into animated, interactive elements:

| Component | Before | After |
|-----------|--------|-------|
| Pet | Static face | Pulsing animation, tap response, mood-based speed |
| HealthBar | Instant changes | Smooth width transition, color interpolation |

---

## React Native Reanimated

### What Is It?

React Native Reanimated is an animation library that runs on the **native UI thread** instead of JavaScript. This means:

- **60 FPS animations** even when JS is busy
- **No jank or stuttering**
- **Gesture-driven animations** possible

### Installation

Already included with Expo's tabs template. If you need to add it manually:

```bash
npx expo install react-native-reanimated
```

### Core Concepts

#### 1. Shared Values

```typescript
import { useSharedValue } from 'react-native-reanimated';

const scale = useSharedValue(1);
```

**What it is:** A value that can be read/written from both JavaScript and the native UI thread.

**How it differs from useState:**

| `useState` | `useSharedValue` |
|------------|------------------|
| Triggers re-render on change | No re-render needed |
| Runs on JS thread | Runs on UI thread |
| For UI state | For animation values |

#### 2. Animated Styles

```typescript
import { useAnimatedStyle } from 'react-native-reanimated';

const animatedStyle = useAnimatedStyle(() => {
  return {
    transform: [{ scale: scale.value }],
  };
});
```

**What it is:** A style object that automatically updates when shared values change.

**Key rule:** Always access shared values with `.value` inside `useAnimatedStyle`.

#### 3. Animated Components

```typescript
import Animated from 'react-native-reanimated';

<Animated.View style={[styles.container, animatedStyle]} />
```

**What it is:** Special versions of React Native components that support animated styles.

Available: `Animated.View`, `Animated.Text`, `Animated.Image`, `Animated.ScrollView`

---

## Pet Component Animations

### File: `components/Pet.tsx`

### Animation 1: Breathing/Pulsing Effect

The pet continuously scales up and down, simulating breathing:

```typescript
// Shared value for scale (starts at normal size)
const scale = useSharedValue(1);

useEffect(() => {
  const speed = moodAnimationSpeed[mood]; // Faster when happy

  scale.value = withRepeat(
    withSequence(
      // Scale up to 105%
      withTiming(1.05, {
        duration: speed,
        easing: Easing.inOut(Easing.ease)
      }),
      // Scale back to 100%
      withTiming(1, {
        duration: speed,
        easing: Easing.inOut(Easing.ease)
      })
    ),
    -1,   // Repeat forever
    true  // Reverse direction
  );
}, [mood]);
```

**Breaking it down:**

1. `withTiming(1.05, {...})` - Animate scale to 1.05 over `speed` milliseconds
2. `withSequence(a, b)` - Run animation `a`, then `b`
3. `withRepeat(anim, -1, true)` - Repeat forever, reversing each time

### Animation 2: Happy Wiggle

Only when the pet is happy, it wiggles side to side:

```typescript
const rotation = useSharedValue(0);

useEffect(() => {
  if (mood === 'happy') {
    rotation.value = withRepeat(
      withSequence(
        withTiming(3, { duration: 150 }),   // Rotate 3° right
        withTiming(-3, { duration: 150 }),  // Rotate 3° left
        withTiming(0, { duration: 150 })    // Back to center
      ),
      -1,
      false
    );
  } else {
    // Reset rotation for non-happy moods
    rotation.value = withTiming(0, { duration: 300 });
  }
}, [mood]);
```

### Animation 3: Tap Bounce

When the user taps the pet:

```typescript
const handleTap = () => {
  scale.value = withSequence(
    // Quick bounce up
    withSpring(1.2, { damping: 2, stiffness: 200 }),
    // Settle back
    withSpring(1.05, { damping: 10, stiffness: 100 })
  );
};
```

**Spring physics:**
- `damping` - How quickly it settles (lower = more bouncy)
- `stiffness` - How snappy the animation (higher = faster)

### Connecting to Styles

```typescript
const animatedPetStyle = useAnimatedStyle(() => {
  return {
    transform: [
      { scale: scale.value },
      { rotate: `${rotation.value}deg` },
    ],
  };
});

// In render:
<Animated.View style={[styles.container, animatedPetStyle]}>
```

### Mood-Based Animation Speed

```typescript
const moodAnimationSpeed: Record<PetMood, number> = {
  happy: 500,    // Fast, energetic
  content: 800,  // Normal
  tired: 1200,   // Sluggish
  sad: 1500,     // Very slow
  weak: 2000,    // Barely moving
};
```

This creates a visual feedback loop: healthier pet = livelier animations.

---

## Health Bar Animations

### File: `components/HealthBar.tsx`

### Animation 1: Smooth Width Transition

When health changes, the bar animates to the new width:

```typescript
const animatedHealth = useSharedValue(health);

useEffect(() => {
  if (health > animatedHealth.value) {
    // Gaining health - bouncy spring
    animatedHealth.value = withSpring(health, {
      damping: 15,
      stiffness: 100,
    });
  } else {
    // Losing health - smooth decrease
    animatedHealth.value = withTiming(health, {
      duration: 500,
      easing: Easing.out(Easing.ease),
    });
  }
}, [health]);
```

**Why different animations?**
- Gaining health feels rewarding with a bounce
- Losing health feels more natural with a smooth drain

### Animation 2: Color Interpolation

The bar color smoothly transitions based on health:

```typescript
import { interpolateColor, useDerivedValue } from 'react-native-reanimated';

const healthColor = useDerivedValue(() => {
  return interpolateColor(
    animatedHealth.value,
    [0, 20, 40, 60, 80, 100],  // Input breakpoints
    [
      '#f44336',  // 0%  - Red (critical)
      '#FF9800',  // 20% - Orange (low)
      '#FFC107',  // 40% - Yellow (medium)
      '#8BC34A',  // 60% - Light green (good)
      '#4CAF50',  // 80% - Green (great)
      '#4CAF50',  // 100% - Green (great)
    ]
  );
});
```

**How interpolateColor works:**

```
Health: 30
         ↓
Input:  [0, 20, 40, ...]
         ↓
Output: Blend between #FF9800 (20%) and #FFC107 (40%)
         ↓
Result: Orange-ish yellow
```

### Connecting to Styles

```typescript
const animatedFillStyle = useAnimatedStyle(() => {
  return {
    width: `${animatedHealth.value}%`,
    backgroundColor: healthColor.value,
  };
});

// In render:
<Animated.View style={[styles.barFill, animatedFillStyle]} />
```

---

## Touch Interactions

### Pressable Component

React Native's `Pressable` handles touch events:

```typescript
import { Pressable } from 'react-native';

<Pressable onPress={handleTap}>
  <Animated.View>
    {/* Pet content */}
  </Animated.View>
</Pressable>
```

### Touch Feedback Pattern

```typescript
const [isTapped, setIsTapped] = useState(false);

const handleTap = () => {
  // 1. Set visual state
  setIsTapped(true);

  // 2. Trigger animation
  scale.value = withSequence(
    withSpring(1.2, { damping: 2, stiffness: 200 }),
    withSpring(1.05, { damping: 10, stiffness: 100 })
  );

  // 3. Reset after animation
  setTimeout(() => setIsTapped(false), 500);
};
```

### Speech Bubble on Tap

```typescript
{isTapped && (
  <View style={styles.speechBubble}>
    <Text style={styles.speechText}>
      {mood === 'happy' && '♥'}
      {mood === 'content' && '!'}
      {mood === 'tired' && 'zzz'}
      {mood === 'sad' && '...'}
      {mood === 'weak' && '...'}
    </Text>
  </View>
)}
```

---

## Animation Cheat Sheet

### Timing Functions

| Function | Description | Use Case |
|----------|-------------|----------|
| `withTiming(value, config)` | Linear/eased animation | Smooth transitions |
| `withSpring(value, config)` | Physics-based spring | Bouncy effects |
| `withDecay(config)` | Momentum-based | Fling gestures |

### Composition Functions

| Function | Description | Example |
|----------|-------------|---------|
| `withSequence(a, b, c)` | Run in order | Bounce up, then down |
| `withRepeat(anim, reps, reverse)` | Loop animation | Breathing effect |
| `withDelay(ms, anim)` | Wait before starting | Staggered animations |

### Easing Functions

```typescript
import { Easing } from 'react-native-reanimated';

// Common easings
Easing.linear        // Constant speed
Easing.ease          // Subtle acceleration/deceleration
Easing.in(Easing.ease)   // Start slow, end fast
Easing.out(Easing.ease)  // Start fast, end slow
Easing.inOut(Easing.ease) // Slow at both ends
Easing.bounce        // Bouncy at end
```

### Config Options

**withTiming config:**
```typescript
{
  duration: 500,           // milliseconds
  easing: Easing.ease,     // easing function
}
```

**withSpring config:**
```typescript
{
  damping: 10,      // How quickly it settles (1-20)
  stiffness: 100,   // How snappy (50-200)
  mass: 1,          // Weight of the object
  velocity: 0,      // Initial velocity
}
```

---

## Debug Controls

We added temporary debug buttons to test animations:

```typescript
<Pressable onPress={() => decreaseHealth(15)}>
  <Text>-15 HP</Text>
</Pressable>

<Pressable onPress={() => addHealth(15)}>
  <Text>+15 HP</Text>
</Pressable>
```

These let you:
- Test health bar animations
- See mood changes affect pet animation speed
- Verify color interpolation works

**Remove these before production!**

---

## Key Takeaways

1. **Shared values** are the foundation - they hold animation state
2. **Animated styles** connect shared values to visual properties
3. **Composition functions** let you build complex animations from simple ones
4. **Springs** feel more natural than linear timing for UI feedback
5. **Mood affects animation speed** - creates emotional connection with the pet

---

## Next Steps

- **Step 3**: Workout logging form (actually change health through workouts)
- **Step 4**: Stats screen with charts
- **Step 5**: Health API integration
- **Step 6**: Push notifications