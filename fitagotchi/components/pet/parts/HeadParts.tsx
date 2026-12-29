/**
 * Head: ears, skull, muzzle, mouth, cheeks, brows and species flourishes.
 *
 * The mouth and brows are where mood becomes legible, so they get the most
 * attention here — a tired pet and a sad pet differ by a few degrees of
 * curve, and that reads instantly on a 200-unit face.
 */

import { Ellipse, G, Path } from 'react-native-svg';

import { EarShape, Species } from '@/constants/species';
import { PetActivity, PetMood } from '@/types/pet';
import { PetGeometry } from '../geometry';

const CX = 100;

/** Species whose faces read better with a lighter muzzle patch. */
const MUZZLED = new Set(['pup', 'kit', 'drake']);

// ============================================
// EARS
// ============================================

interface EarsProps {
  shape: EarShape;
  geo: PetGeometry;
  species: Species;
}

export function Ears({ shape, geo, species }: EarsProps) {
  const p = species.palette;
  const s = geo.earScale;
  const { headCy, headRx, headRy } = geo;

  if (shape === 'none') return null;

  return (
    <G>
      {[-1, 1].map((side) => {
        // Where the ear meets the skull.
        const ax = CX + side * headRx * 0.66;
        const ay = headCy - headRy * 0.6;

        switch (shape) {
          case 'floppy': {
            const w = headRx * 0.3 * s;
            const h = headRy * 0.82 * s;
            const cy = ay + h * 0.55;
            return (
              <G key={side}>
                <Ellipse
                  cx={ax + side * w * 0.5}
                  cy={cy}
                  rx={w}
                  ry={h}
                  fill={p.bodyShade}
                  transform={`rotate(${side * 18} ${ax} ${ay})`}
                />
                <Ellipse
                  cx={ax + side * w * 0.5}
                  cy={cy + h * 0.12}
                  rx={w * 0.52}
                  ry={h * 0.66}
                  fill={p.earInner}
                  opacity={0.55}
                  transform={`rotate(${side * 18} ${ax} ${ay})`}
                />
              </G>
            );
          }

          case 'pointy': {
            const w = headRx * 0.38 * s;
            const h = headRy * 0.62 * s;
            const bx = CX + side * headRx * 0.48;
            const by = headCy - headRy * 0.72;
            return (
              <G key={side}>
                <Path
                  d={`M ${bx - w} ${by + h * 0.3} L ${bx + side * w * 0.55} ${by - h} L ${bx + w} ${by + h * 0.3} Z`}
                  fill={p.body}
                />
                <Path
                  d={`M ${bx - w * 0.5} ${by + h * 0.22} L ${bx + side * w * 0.42} ${by - h * 0.6} L ${bx + w * 0.5} ${by + h * 0.22} Z`}
                  fill={p.earInner}
                  opacity={0.8}
                />
              </G>
            );
          }

          case 'horn': {
            const h = headRy * 0.66 * s;
            const bx = CX + side * headRx * 0.52;
            const by = headCy - headRy * 0.76;
            const tipX = bx + side * h * 0.42;
            const tipY = by - h;
            return (
              <Path
                key={side}
                d={
                  `M ${bx - side * h * 0.17} ${by} ` +
                  `Q ${bx + side * h * 0.1} ${by - h * 0.65} ${tipX} ${tipY} ` +
                  `Q ${bx + side * h * 0.34} ${by - h * 0.4} ${bx + side * h * 0.2} ${by} Z`
                }
                fill={p.earInner}
              />
            );
          }

          case 'frill': {
            // Three feathery lobes fanning out from the side of the head.
            const baseX = CX + side * headRx * 0.9;
            const baseY = headCy - headRy * 0.18;
            const len = headRx * 0.46 * s;
            return (
              <G key={side}>
                {[-1, 0, 1].map((i) => {
                  const angle = -26 + i * 30;
                  const rad = (angle * Math.PI) / 180;
                  const ex = baseX + side * Math.cos(rad) * len;
                  const ey = baseY + Math.sin(rad) * len;
                  return (
                    <G key={i}>
                      <Path
                        d={`M ${baseX} ${baseY} Q ${(baseX + ex) / 2 + side * 4} ${(baseY + ey) / 2 - 6} ${ex} ${ey}`}
                        stroke={p.earInner}
                        strokeWidth={len * 0.3}
                        strokeLinecap="round"
                        fill="none"
                      />
                      <Ellipse cx={ex} cy={ey} rx={len * 0.26} ry={len * 0.26} fill={p.earInner} />
                    </G>
                  );
                })}
              </G>
            );
          }

          default:
            return null;
        }
      })}
    </G>
  );
}

// ============================================
// SKULL
// ============================================

export function HeadShape({ geo, species }: { geo: PetGeometry; species: Species }) {
  const p = species.palette;

  return (
    <G>
      <Ellipse cx={CX} cy={geo.headCy} rx={geo.headRx} ry={geo.headRy} fill={p.body} />
      {/* Soft top light, so the head doesn't read as a flat disc */}
      <Ellipse
        cx={CX - geo.headRx * 0.22}
        cy={geo.headCy - geo.headRy * 0.46}
        rx={geo.headRx * 0.5}
        ry={geo.headRy * 0.3}
        fill="#FFFFFF"
        opacity={0.14}
      />
    </G>
  );
}

// ============================================
// MOUTH
// ============================================

interface MouthProps {
  geo: PetGeometry;
  species: Species;
  mood: PetMood;
  activity: PetActivity;
}

function Mouth({ geo, species, mood, activity }: MouthProps) {
  const p = species.palette;
  const hasMuzzle = MUZZLED.has(species.id);

  // Mouths sit on the muzzle when there is one, otherwise lower on the face.
  const my = hasMuzzle ? geo.muzzleCy + geo.muzzleRy * 0.34 : geo.headCy + geo.headRy * 0.42;
  const w = geo.muzzleRx * 0.78;
  const stroke = geo.headRx * 0.062;

  // Activities override the mood expression.
  if (activity === 'eating') {
    return (
      <G>
        <Ellipse cx={CX} cy={my + w * 0.1} rx={w * 0.52} ry={w * 0.6} fill={p.ink} />
        <Ellipse cx={CX} cy={my + w * 0.34} rx={w * 0.3} ry={w * 0.26} fill={p.cheek} />
      </G>
    );
  }

  if (activity === 'sleeping') {
    // A small open "o" — the snore shape.
    return <Ellipse cx={CX} cy={my + w * 0.08} rx={w * 0.26} ry={w * 0.3} fill={p.ink} opacity={0.75} />;
  }

  if (activity === 'celebrating' || mood === 'happy') {
    // Open grin with a tongue.
    const d = `M ${CX - w} ${my - w * 0.08} Q ${CX} ${my + w * 1.02} ${CX + w} ${my - w * 0.08} Z`;
    return (
      <G>
        <Path d={d} fill={p.ink} />
        <Path
          d={`M ${CX - w * 0.42} ${my + w * 0.44} Q ${CX} ${my + w * 1.0} ${CX + w * 0.42} ${my + w * 0.44} Z`}
          fill={p.cheek}
        />
      </G>
    );
  }

  if (mood === 'content') {
    return (
      <Path
        d={`M ${CX - w * 0.68} ${my} Q ${CX} ${my + w * 0.62} ${CX + w * 0.68} ${my}`}
        stroke={p.ink}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
      />
    );
  }

  if (mood === 'tired') {
    // Nearly flat, with the faintest downward set.
    return (
      <Path
        d={`M ${CX - w * 0.56} ${my} Q ${CX} ${my + w * 0.12} ${CX + w * 0.56} ${my}`}
        stroke={p.ink}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
      />
    );
  }

  if (mood === 'sad') {
    return (
      <Path
        d={`M ${CX - w * 0.6} ${my + w * 0.3} Q ${CX} ${my - w * 0.22} ${CX + w * 0.6} ${my + w * 0.3}`}
        stroke={p.ink}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
      />
    );
  }

  // weak — a small wavering line
  return (
    <Path
      d={
        `M ${CX - w * 0.52} ${my} ` +
        `q ${w * 0.26} ${-w * 0.2} ${w * 0.52} 0 ` +
        `q ${w * 0.26} ${w * 0.2} ${w * 0.52} 0`
      }
      stroke={p.ink}
      strokeWidth={stroke}
      strokeLinecap="round"
      fill="none"
    />
  );
}

// ============================================
// BROWS
// ============================================

/**
 * Brows only appear for the states that need them. They do most of the
 * work in distinguishing tired from sad from weak.
 */
function Brows({ geo, species, mood, activity }: MouthProps) {
  if (activity === 'sleeping' || activity === 'celebrating') return null;
  if (mood === 'happy' || mood === 'content') return null;

  const p = species.palette;
  const y = geo.eyeCy - geo.eyeRy * 2.5;
  const len = geo.eyeRx * 1.7;
  const stroke = geo.eyeRx * 0.42;

  // Tired brows sit flat; sad and weak brows angle up toward the middle,
  // which is the universal "worried" cue.
  const innerLift = mood === 'tired' ? 0.1 : 0.62;

  return (
    <G opacity={0.82}>
      {[-1, 1].map((side) => {
        const inner = CX + side * (geo.eyeGap - len * 0.4);
        const outer = CX + side * (geo.eyeGap + len * 0.6);
        return (
          <Path
            key={side}
            d={`M ${inner} ${y - len * innerLift} L ${outer} ${y + len * 0.12}`}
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

// ============================================
// GILLS (Axo only, teen and up)
// ============================================

function Gills({ geo, species }: { geo: PetGeometry; species: Species }) {
  const p = species.palette;
  const y = geo.headCy + geo.headRy * 0.3;
  const len = geo.headRx * 0.3;

  return (
    <G opacity={0.9}>
      {[-1, 1].map((side) =>
        [0, 1].map((i) => {
          const sx = CX + side * geo.headRx * 0.86;
          const sy = y + i * len * 0.7;
          return (
            <Path
              key={`${side}-${i}`}
              d={`M ${sx} ${sy} q ${side * len * 0.6} ${len * 0.1} ${side * len} ${len * 0.45}`}
              stroke={p.earInner}
              strokeWidth={len * 0.3}
              strokeLinecap="round"
              fill="none"
            />
          );
        })
      )}
    </G>
  );
}

// ============================================
// ASSEMBLED FACE (everything but the eyes)
// ============================================

interface HeadPartsProps {
  geo: PetGeometry;
  species: Species;
  mood: PetMood;
  activity: PetActivity;
}

export function HeadParts({ geo, species, mood, activity }: HeadPartsProps) {
  const p = species.palette;
  const hasMuzzle = MUZZLED.has(species.id);
  const showGills = species.extra === 'gills' && geo.showExtra;

  // Blush is strongest when the pet is thriving and fades as it declines.
  const blushOpacity =
    activity === 'celebrating' ? 0.75 : mood === 'happy' ? 0.6 : mood === 'content' ? 0.42 : 0.2;

  return (
    <G>
      <Ears shape={species.ears} geo={geo} species={species} />
      {showGills && <Gills geo={geo} species={species} />}
      <HeadShape geo={geo} species={species} />

      {hasMuzzle && (
        <Ellipse
          cx={CX}
          cy={geo.muzzleCy}
          rx={geo.muzzleRx}
          ry={geo.muzzleRy}
          fill={p.belly}
          opacity={0.92}
        />
      )}

      {/* Cheeks, behind the nose and mouth */}
      <G opacity={blushOpacity}>
        {[-1, 1].map((side) => (
          <Ellipse
            key={side}
            cx={CX + side * geo.cheekGap}
            cy={geo.cheekCy}
            rx={geo.cheekR}
            ry={geo.cheekR * 0.72}
            fill={p.cheek}
          />
        ))}
      </G>

      {hasMuzzle && (
        <Ellipse
          cx={CX}
          cy={geo.muzzleCy - geo.muzzleRy * 0.42}
          rx={geo.muzzleRx * 0.3}
          ry={geo.muzzleRy * 0.26}
          fill={p.ink}
        />
      )}

      <Mouth geo={geo} species={species} mood={mood} activity={activity} />
      <Brows geo={geo} species={species} mood={mood} activity={activity} />
    </G>
  );
}
