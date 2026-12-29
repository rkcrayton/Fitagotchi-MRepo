/**
 * ===========================================
 * PIXEL PET RENDERER
 * ===========================================
 *
 * Composites the sprite's layers and drives them with `usePixelMotion`.
 *
 * Two rules keep the art crisp:
 *
 *  1. **Pixels are vector rects, not an image.** React Native's <Image>
 *     bilinear-filters, which turns pixel art to mush at any scale. SVG
 *     rects stay hard-edged at any size.
 *  2. **Integer scale only.** The requested size is snapped to a whole
 *     multiple of the sprite grid, so every pixel lands on a device-pixel
 *     boundary and every animated offset is a whole number of them.
 *
 * Blinking swaps a pre-built head frame via opacity rather than
 * rebuilding the sprite, so it never costs a React render.
 */

import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { ACCESSORY_BY_ID, SLOT_ORDER } from '@/constants/accessories';
import { getSpecies } from '@/constants/species';
import {
  EMPTY_OUTFIT,
  PetActivity,
  PetMood,
  PetOutfit,
  PetStage,
  SpeciesId,
} from '@/types/pet';
import { buildAccessory } from './accessories';
import {
  LAYER_ORDER,
  SPRITE_SIZE,
  buildEgg,
  buildEggShadow,
  STAGES,
  buildShadow,
  buildSprite,
  toRects,
  type Grid,
  type LayerName,
  type PixelRect,
  type Slot,
} from './sprite';
import { accessoryColors, pixelPalette, type SlotColors } from './palette';
import { usePixelMotion } from './usePixelMotion';

const AnimatedSvg = Animated.createAnimatedComponent(Svg);

// ============================================
// LAYER
// ============================================

function RectLayer({ rects, colors, size }: { rects: PixelRect[]; colors: SlotColors; size: number }) {
  return (
    // Absolute so sibling layers in the same animated group overlap
    // instead of stacking down the column — a worn item laid out in flow
    // lands a full sprite-height below the pet, i.e. off the view.
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${SPRITE_SIZE} ${SPRITE_SIZE}`}
      style={StyleSheet.absoluteFill}
    >
      {rects.map((r, i) => (
        <Rect
          key={i}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          fill={colors[r.slot]}
        />
      ))}
    </Svg>
  );
}

// ============================================
// COMPONENT
// ============================================

export interface PixelPetProps {
  speciesId: SpeciesId;
  stage: PetStage;
  mood: PetMood;
  /** Defaults to idle, matching PetAvatar. */
  activity?: PetActivity;
  /** Thumbnails in a grid sit in their own tile and want no contact shadow. */
  showShadow?: boolean;
  /** Worn items. Head items ride the head layer, neck items the body. */
  outfit?: PetOutfit;
  /** 0-1 toward hatching. Only the egg stage uses it. */
  hatchProgress?: number;
  /** Snapped down to a whole multiple of the 40px sprite grid. */
  size?: number;
  animated?: boolean;
  onPoke?: () => void;
  style?: ViewStyle;
}

// ============================================
// SLEEP Z's
// ============================================

/** A 4x4 pixel Z. Drawn once and reused by all three drifters. */
const Z_ART: PixelRect[] = (() => {
  const rows = ['oooo', '..o.', '.o..', 'oooo'];
  const out: PixelRect[] = [];
  rows.forEach((row, y) =>
    row.split('').forEach((ch, x) => {
      if (ch === 'o') out.push({ x, y, w: 1, h: 1, slot: 'o' });
    })
  );
  return out;
})();

/**
 * One Z drifting up from the pet's head and fading out.
 *
 * Its own component because each drifter needs its own shared value, and
 * hooks can't be called in a loop. The three are staggered so they read as
 * a trail rather than a pulse.
 */
function SleepZ({
  index,
  scale,
  stage,
  colors,
}: {
  index: number;
  scale: number;
  stage: Exclude<PetStage, 'egg'>;
  colors: SlotColors;
}) {
  const t = useSharedValue(0);
  const PERIOD = 2400;

  useEffect(() => {
    t.value = withDelay(
      index * (PERIOD / 3),
      withRepeat(withTiming(1, { duration: PERIOD, easing: Easing.linear }), -1, false)
    );
    return () => cancelAnimation(t);
  }, [index, t]);

  // Bigger Z's for bigger pets, but always a whole number of sprite
  // pixels — a half-pixel Z next to a crisp sprite looks like a bug.
  const zScale = Math.max(1, Math.round(scale * (0.5 + index * 0.18)));
  const p = STAGES[stage];
  const left = (20 + p.headRx * 0.55) * scale;
  const top = (p.headCy - p.headRy - 1) * scale;

  const anim = useAnimatedStyle(() => ({
    transform: [
      { translateY: -t.value * 9 * scale },
      { translateX: t.value * 2.5 * scale },
    ],
    // Fade in quickly, then out over the rest of the drift.
    opacity: t.value < 0.2 ? t.value / 0.2 : 1 - (t.value - 0.2) / 0.8,
  }));

  return (
    <Animated.View style={[styles.layer, { left, top }, anim]}>
      <Svg width={4 * zScale} height={4 * zScale} viewBox="0 0 4 4">
        {Z_ART.map((r, i) => (
          <Rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={colors.o} />
        ))}
      </Svg>
    </Animated.View>
  );
}

export default function PixelPet({
  speciesId,
  stage,
  mood,
  activity = 'idle',
  showShadow = true,
  outfit = EMPTY_OUTFIT,
  hatchProgress = 0,
  size = 240,
  animated = true,
  onPoke,
  style,
}: PixelPetProps) {
  const isEgg = stage === 'egg';
  // The egg has its own sprite; `drawStage` only matters for the rest.
  const drawStage: Exclude<PetStage, 'egg'> = isEgg ? 'baby' : stage;

  const scale = Math.max(1, Math.round(size / SPRITE_SIZE));
  const rendered = scale * SPRITE_SIZE;

  const colors = useMemo(() => pixelPalette(getSpecies(speciesId).palette), [speciesId]);

  const asleep = activity === 'sleeping';

  // Built once per look. Motion never rebuilds these.
  const { layers, blinkHead, shadow, egg } = useMemo(() => {
    const sprite = buildSprite({ species: speciesId, stage: drawStage, mood, asleep });
    const blinkSprite = buildSprite({
      species: speciesId, stage: drawStage, mood, asleep, blinking: true,
    });
    const asRects = (g: Grid) => toRects(g);
    return {
      layers: Object.fromEntries(
        LAYER_ORDER.map((name) => [name, asRects(sprite[name])])
      ) as Record<LayerName, PixelRect[]>,
      blinkHead: asRects(blinkSprite.head),
      shadow: asRects(isEgg ? buildEggShadow() : buildShadow(drawStage)),
      egg: isEgg ? asRects(buildEgg(hatchProgress)) : [],
    };
  }, [speciesId, drawStage, mood, asleep, isEgg, hatchProgress]);

  // Worn items, each with its own colour map so one builder serves every
  // colourway. Rebuilt only when the outfit or the stage changes.
  const worn = useMemo(
    () =>
      SLOT_ORDER.flatMap((slot) => {
        const id = outfit[slot];
        const grid = buildAccessory(slot, id, drawStage);
        const item = ACCESSORY_BY_ID[id];
        if (!grid || !item) return [];
        return [{ slot, rects: toRects(grid), primary: item.colors.primary, secondary: item.colors.secondary }];
      }),
    [outfit, drawStage]
  );

  const m = usePixelMotion({ mood, activity, animated });

  // Every offset is whole sprite-pixels times the integer scale, so the art
  // can never land between device pixels. The rounding is written out in
  // each worklet rather than shared through a helper: these run on the UI
  // thread, and calling a plain JS closure from there throws.
  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.round(m.bodyY.value + m.pokeBody.value) * scale }],
  }));
  const headStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: Math.round(m.headX.value) * scale },
      { translateY: Math.round(m.headY.value + m.pokeHead.value) * scale },
    ],
  }));
  const earStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: Math.round(m.headX.value) * scale },
      { translateY: Math.round(m.earY.value + m.pokeHead.value) * scale },
    ],
  }));
  const tailStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: Math.round(m.tailX.value) * scale },
      { translateY: Math.round(m.tailY.value) * scale },
    ],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    // The shadow tightens as the pet leaves the ground.
    opacity: 0.16 - Math.min(0.1, Math.max(0, -m.bodyY.value) * 0.03),
  }));
  const openEyes = useAnimatedStyle(() => ({ opacity: m.blink.value > 0.5 ? 0 : 1 }));
  const shutEyes = useAnimatedStyle(() => ({ opacity: m.blink.value > 0.5 ? 1 : 0 }));

  const layerStyle = [styles.layer, { width: rendered, height: rendered }];

  // Worn items are drawn in the group that carries the part they sit on,
  // so they inherit its motion. A hat animated apart from the head it sits
  // on slides around during the bob.
  const wornIn = (slot: 'hat' | 'face' | 'neck') =>
    worn
      .filter((w) => w.slot === slot)
      .map((w, i) => (
        <RectLayer
          key={`${slot}-${i}`}
          rects={w.rects}
          colors={accessoryColors(colors, w.primary, w.secondary)}
          size={rendered}
        />
      ));

  const art = isEgg ? (
    // The egg doesn't breathe or blink; it just sits in the nest and
    // cracks. Running the full rig for it would animate nothing.
    <View style={[{ width: rendered, height: rendered }, style]}>
      {showShadow && (
        <View style={layerStyle}>
          <RectLayer rects={shadow} colors={colors} size={rendered} />
        </View>
      )}
      <Animated.View style={[layerStyle, bodyStyle]}>
        <RectLayer rects={egg} colors={colors} size={rendered} />
      </Animated.View>
    </View>
  ) : (
    <View style={[{ width: rendered, height: rendered }, style]}>
      {showShadow && (
        <Animated.View style={[layerStyle, shadowStyle]}>
          <RectLayer rects={shadow} colors={colors} size={rendered} />
        </Animated.View>
      )}

      <Animated.View style={[layerStyle, bodyStyle]}>
        <RectLayer rects={layers.wing} colors={colors} size={rendered} />
      </Animated.View>

      <Animated.View style={[layerStyle, tailStyle]}>
        <RectLayer rects={layers.tail} colors={colors} size={rendered} />
      </Animated.View>

      <Animated.View style={[layerStyle, earStyle]}>
        <RectLayer rects={layers.earL} colors={colors} size={rendered} />
      </Animated.View>
      <Animated.View style={[layerStyle, earStyle]}>
        <RectLayer rects={layers.earR} colors={colors} size={rendered} />
      </Animated.View>

      <Animated.View style={[layerStyle, bodyStyle]}>
        <RectLayer rects={layers.body} colors={colors} size={rendered} />
        {wornIn('neck')}
      </Animated.View>

      <Animated.View style={[layerStyle, headStyle]}>
        <Animated.View style={[layerStyle, openEyes]}>
          <RectLayer rects={layers.head} colors={colors} size={rendered} />
        </Animated.View>
        <Animated.View style={[layerStyle, shutEyes]}>
          <RectLayer rects={blinkHead} colors={colors} size={rendered} />
        </Animated.View>
        {wornIn('face')}
        {wornIn('hat')}
      </Animated.View>

      {asleep && animated && (
        <View style={layerStyle}>
          {[0, 1, 2].map((i) => (
            <SleepZ key={i} index={i} scale={scale} stage={drawStage} colors={colors} />
          ))}
        </View>
      )}
    </View>
  );

  // Only wrap in a Pressable when there's something to do with the tap —
  // an always-on Pressable swallows touches meant for the scroll view.
  if (!onPoke) return art;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        m.poke();
        onPoke();
      }}
    >
      {art}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
});
