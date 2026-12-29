/**
 * ===========================================
 * PET AVATAR
 * ===========================================
 *
 * The one component that draws every pet in the app.
 *
 * It composes the parts in `./parts` into a stack of absolutely-positioned
 * SVG layers that all share the same 200x200 viewBox, so they line up at
 * any size. Each layer that needs independent motion is wrapped in an
 * `Animated.View` driven by `usePetAnimation`:
 *
 *     shadow                        — contact shadow, shrinks as it hops
 *     └ body wrapper                — breathe / bob / tilt / hop
 *        ├ tail                     — wag
 *        ├ wings                    — flap
 *        ├ body + feet + collar     — static within the wrapper
 *        ├ arms                     — wave
 *        └ head wrapper             — nod / droop
 *           ├ ears + face + mouth
 *           ├ eyes                  — blink
 *           └ hat + face item
 *     effects                       — z's, sparkles, hearts
 *
 * Pass `animated={false}` for thumbnails: everything collapses into a
 * single static <Svg> with no loops running.
 */

import { useId, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Ellipse, G } from 'react-native-svg';

import { getSpecies } from '@/constants/species';
import {
  EMPTY_OUTFIT,
  PetActivity,
  PetMood,
  PetOutfit,
  PetStage,
  SpeciesId,
} from '@/types/pet';

import { GROUND_Y, VIEWBOX, geometryForStage } from './geometry';
import { usePetAnimation } from './usePetAnimation';
import { Arms, BodyParts, Feet } from './parts/BodyParts';
import { HeadParts } from './parts/HeadParts';
import { Eyes } from './parts/Eyes';
import { Tail, Wings } from './parts/Appendages';
import { FaceAccessory, HatAccessory, NeckAccessory } from './parts/Accessories';
import { Egg } from './parts/Egg';
import { PetEffects } from './parts/Effects';

// ============================================
// PROPS
// ============================================

export interface PetAvatarProps {
  species: SpeciesId;
  stage: PetStage;
  mood: PetMood;
  activity?: PetActivity;
  outfit?: PetOutfit;
  /** Rendered size in px. The pet always fills this square. */
  size?: number;
  animated?: boolean;
  /** Tapping the pet. Also plays the squish + heart burst. */
  onPoke?: () => void;
  /** 0-1 toward hatching, only used by the egg stage. */
  hatchProgress?: number;
  showShadow?: boolean;
}

// A full-bleed SVG layer in the shared coordinate space.
function Layer({ children }: { children: React.ReactNode }) {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
    >
      {children}
    </Svg>
  );
}

// ============================================
// COMPONENT
// ============================================

export default function PetAvatar({
  species: speciesId,
  stage,
  mood,
  activity = 'idle',
  outfit = EMPTY_OUTFIT,
  size = 240,
  animated = true,
  onPoke,
  hatchProgress = 0,
  showShadow = true,
}: PetAvatarProps) {
  const species = getSpecies(speciesId);
  const geo = geometryForStage(stage);
  const isEgg = stage === 'egg';

  // Clip paths must be unique per <Svg> on web, and useId is stable across
  // re-renders so the clip reference never dangles.
  const uid = useId().replace(/:/g, '');

  const [burstId, setBurstId] = useState(0);

  const anim = usePetAnimation({
    mood,
    activity: isEgg ? 'idle' : activity,
    geometry: geo,
    animated,
    hasWings: species.extra === 'wings' && geo.showExtra,
  });

  const handlePress = () => {
    anim.poke();
    setBurstId((n) => n + 1);
    onPoke?.();
  };

  const shadow = (
    <Ellipse
      cx={100}
      cy={GROUND_Y + 6}
      rx={isEgg ? 46 : geo.shadowRx}
      ry={isEgg ? 9 : 10}
      fill={species.palette.ink}
      opacity={0.12}
    />
  );

  // ============================================
  // STATIC VARIANT — thumbnails, pickers
  // ============================================

  if (!animated) {
    return (
      <View style={{ width: size, height: size }}>
        <Layer>
          {showShadow && shadow}
          {isEgg ? (
            <Egg species={species} progress={hatchProgress} clipId={`egg-${uid}`} />
          ) : (
            <G>
              <Tail geo={geo} species={species} />
              <Wings geo={geo} species={species} />
              <BodyParts geo={geo} species={species} clipId={`body-${uid}`} />
              <Feet geo={geo} species={species} />
              <NeckAccessory id={outfit.neck} geo={geo} species={species} />
              <Arms geo={geo} species={species} />
              <HeadParts geo={geo} species={species} mood={mood} activity={activity} />
              <Eyes geo={geo} species={species} mood={mood} activity={activity} />
              <HatAccessory id={outfit.hat} geo={geo} species={species} />
              <FaceAccessory id={outfit.face} geo={geo} species={species} />
            </G>
          )}
        </Layer>
      </View>
    );
  }

  // ============================================
  // ANIMATED VARIANT
  // ============================================

  const content = (
    <View style={{ width: size, height: size }}>
      {showShadow && (
        <Animated.View
          style={[StyleSheet.absoluteFill, anim.styles.shadow, { transformOrigin: '50% 95%' }]}
        >
          <Layer>{shadow}</Layer>
        </Animated.View>
      )}

      <Animated.View
        style={[StyleSheet.absoluteFill, anim.styles.body, { transformOrigin: anim.origins.body }]}
      >
        {isEgg ? (
          <Layer>
            <Egg species={species} progress={hatchProgress} clipId={`egg-${uid}`} />
          </Layer>
        ) : (
          <>
            <Animated.View
              style={[StyleSheet.absoluteFill, anim.styles.tail, { transformOrigin: anim.origins.tail }]}
            >
              <Layer>
                <Tail geo={geo} species={species} />
              </Layer>
            </Animated.View>

            <Animated.View
              style={[StyleSheet.absoluteFill, anim.styles.wing, { transformOrigin: anim.origins.wing }]}
            >
              <Layer>
                <Wings geo={geo} species={species} />
              </Layer>
            </Animated.View>

            <Layer>
              <BodyParts geo={geo} species={species} clipId={`body-${uid}`} />
              <Feet geo={geo} species={species} />
              <NeckAccessory id={outfit.neck} geo={geo} species={species} />
            </Layer>

            <Animated.View
              style={[StyleSheet.absoluteFill, anim.styles.arm, { transformOrigin: anim.origins.arm }]}
            >
              <Layer>
                <Arms geo={geo} species={species} />
              </Layer>
            </Animated.View>

            <Animated.View
              style={[StyleSheet.absoluteFill, anim.styles.head, { transformOrigin: anim.origins.head }]}
            >
              <Layer>
                <HeadParts geo={geo} species={species} mood={mood} activity={activity} />
              </Layer>

              <Animated.View
                style={[StyleSheet.absoluteFill, anim.styles.eye, { transformOrigin: anim.origins.eye }]}
              >
                <Layer>
                  <Eyes geo={geo} species={species} mood={mood} activity={activity} />
                </Layer>
              </Animated.View>

              <Layer>
                <HatAccessory id={outfit.hat} geo={geo} species={species} />
                <FaceAccessory id={outfit.face} geo={geo} species={species} />
              </Layer>
            </Animated.View>
          </>
        )}
      </Animated.View>

      <PetEffects activity={activity} size={size} burstId={burstId} />
    </View>
  );

  if (!onPoke && !animated) return content;

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${species.name}, ${mood}. Tap to pet.`}
    >
      {content}
    </Pressable>
  );
}
