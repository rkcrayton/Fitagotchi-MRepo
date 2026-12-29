/**
 * Eyes get their own layer so blinking can squash them vertically without
 * touching the rest of the face.
 *
 * Open eyes are an ink ellipse plus a highlight. Three states replace that
 * with drawn-closed shapes instead, because a blink transform can't express
 * them: asleep (downward arcs), celebrating (happy upward squints) and
 * weak (crossed out).
 */

import { Ellipse, G, Path } from 'react-native-svg';

import { Species } from '@/constants/species';
import { PetActivity, PetMood } from '@/types/pet';
import { PetGeometry } from '../geometry';

const CX = 100;

interface EyesProps {
  geo: PetGeometry;
  species: Species;
  mood: PetMood;
  activity: PetActivity;
}

export function Eyes({ geo, species, mood, activity }: EyesProps) {
  const p = species.palette;
  const { eyeCy, eyeGap, eyeRx, eyeRy } = geo;
  const stroke = eyeRx * 0.46;

  // ---- Asleep: lids closed, curving down ----
  if (activity === 'sleeping') {
    return (
      <G>
        {[-1, 1].map((side) => {
          const cx = CX + side * eyeGap;
          return (
            <Path
              key={side}
              d={`M ${cx - eyeRx} ${eyeCy} Q ${cx} ${eyeCy + eyeRy * 1.1} ${cx + eyeRx} ${eyeCy}`}
              stroke={p.ink}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
            />
          );
        })}
      </G>
    );
  }

  // ---- Celebrating: happy squints ----
  if (activity === 'celebrating') {
    return (
      <G>
        {[-1, 1].map((side) => {
          const cx = CX + side * eyeGap;
          return (
            <Path
              key={side}
              d={`M ${cx - eyeRx} ${eyeCy + eyeRy * 0.5} Q ${cx} ${eyeCy - eyeRy * 1.1} ${cx + eyeRx} ${eyeCy + eyeRy * 0.5}`}
              stroke={p.ink}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
            />
          );
        })}
      </G>
    );
  }

  // ---- Weak: crossed out ----
  if (mood === 'weak') {
    return (
      <G opacity={0.85}>
        {[-1, 1].map((side) => {
          const cx = CX + side * eyeGap;
          const r = eyeRx * 0.95;
          return (
            <G key={side}>
              <Path
                d={`M ${cx - r} ${eyeCy - r} L ${cx + r} ${eyeCy + r}`}
                stroke={p.ink}
                strokeWidth={stroke}
                strokeLinecap="round"
              />
              <Path
                d={`M ${cx + r} ${eyeCy - r} L ${cx - r} ${eyeCy + r}`}
                stroke={p.ink}
                strokeWidth={stroke}
                strokeLinecap="round"
              />
            </G>
          );
        })}
      </G>
    );
  }

  // ---- Open ----
  // A tired pet's eyes are half-lidded; a sad pet's are slightly smaller
  // and sit a touch lower.
  const lid = mood === 'tired' ? 0.52 : mood === 'sad' ? 0.84 : 1;
  const ry = eyeRy * lid;
  const dy = mood === 'tired' ? eyeRy * 0.2 : 0;

  return (
    <G>
      {[-1, 1].map((side) => {
        const cx = CX + side * eyeGap;
        return (
          <G key={side}>
            <Ellipse cx={cx} cy={eyeCy + dy} rx={eyeRx} ry={ry} fill={p.ink} />
            {/* Catchlight — placed up and to the same side for both eyes so
                the pet reads as looking at you, not cross-eyed. */}
            <Ellipse
              cx={cx - eyeRx * 0.3}
              cy={eyeCy + dy - ry * 0.38}
              rx={eyeRx * 0.3}
              ry={ry * 0.3}
              fill="#FFFFFF"
              opacity={0.9}
            />
          </G>
        );
      })}
    </G>
  );
}
