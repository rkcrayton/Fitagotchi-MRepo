/**
 * Body, markings, feet and arms.
 *
 * Every part here returns bare SVG elements (no <Svg> wrapper) so the
 * renderer can decide which parts share a layer and which get their own
 * animated one. Nothing is stroked — the style is flat shapes with a
 * darker shade underneath, which also means overlapping ellipses merge
 * into one silhouette instead of showing seams.
 */

import { ClipPath, Defs, Ellipse, G, Path } from 'react-native-svg';

import { PatternKind, Species } from '@/constants/species';
import { PetGeometry } from '../geometry';

const CX = 100;

// ============================================
// MARKINGS
// ============================================

interface PatternProps {
  kind: PatternKind;
  geo: PetGeometry;
  color: string;
}

function Markings({ kind, geo, color }: PatternProps) {
  const { bodyCy, bodyRx, bodyRy } = geo;

  switch (kind) {
    case 'spots': {
      // Scattered at fixed fractions of the body so they scale with stage.
      const spots: Array<[number, number, number]> = [
        [-0.56, -0.34, 0.2],
        [0.52, -0.1, 0.16],
        [-0.3, 0.42, 0.14],
        [0.3, 0.5, 0.11],
      ];
      return (
        <G opacity={0.85}>
          {spots.map(([fx, fy, fr], i) => (
            <Ellipse
              key={i}
              cx={CX + fx * bodyRx}
              cy={bodyCy + fy * bodyRy}
              rx={fr * bodyRx}
              ry={fr * bodyRx * 0.86}
              fill={color}
            />
          ))}
        </G>
      );
    }

    case 'stripes': {
      // Three arcs sweeping across the back.
      const stripes = [-0.5, -0.12, 0.26];
      return (
        <G opacity={0.65}>
          {stripes.map((fy, i) => {
            const y = bodyCy + fy * bodyRy;
            const w = bodyRx * 1.1;
            return (
              <Path
                key={i}
                d={`M ${CX - w} ${y} Q ${CX} ${y - bodyRy * 0.22} ${CX + w} ${y}`}
                stroke={color}
                strokeWidth={bodyRy * 0.14}
                strokeLinecap="round"
                fill="none"
              />
            );
          })}
        </G>
      );
    }

    case 'scales': {
      // Rows of small arcs, offset like roof tiles.
      const rows = [-0.45, -0.1, 0.25];
      const perRow = 4;
      return (
        <G opacity={0.55}>
          {rows.map((fy, r) =>
            Array.from({ length: perRow }).map((_, c) => {
              const stagger = r % 2 === 0 ? 0 : 0.5;
              const fx = (c + stagger - (perRow - 1) / 2) * 0.46;
              const x = CX + fx * bodyRx;
              const y = bodyCy + fy * bodyRy;
              const s = bodyRx * 0.17;
              return (
                <Path
                  key={`${r}-${c}`}
                  d={`M ${x - s} ${y} Q ${x} ${y - s * 0.95} ${x + s} ${y}`}
                  stroke={color}
                  strokeWidth={bodyRy * 0.075}
                  strokeLinecap="round"
                  fill="none"
                />
              );
            })
          )}
        </G>
      );
    }

    case 'gloss': {
      // A single wet-looking highlight — reads as a liquid body.
      return (
        <G>
          <Ellipse
            cx={CX - bodyRx * 0.4}
            cy={bodyCy - bodyRy * 0.42}
            rx={bodyRx * 0.26}
            ry={bodyRx * 0.17}
            fill={color}
            opacity={0.5}
            transform={`rotate(-28 ${CX - bodyRx * 0.4} ${bodyCy - bodyRy * 0.42})`}
          />
          <Ellipse
            cx={CX - bodyRx * 0.18}
            cy={bodyCy - bodyRy * 0.56}
            rx={bodyRx * 0.1}
            ry={bodyRx * 0.07}
            fill={color}
            opacity={0.4}
          />
        </G>
      );
    }

    case 'none':
    default:
      return null;
  }
}

// ============================================
// BODY
// ============================================

interface BodyPartsProps {
  geo: PetGeometry;
  species: Species;
  /** Must be unique within the enclosing <Svg>. */
  clipId: string;
}

export function BodyParts({ geo, species, clipId }: BodyPartsProps) {
  const p = species.palette;
  const { bodyCy, bodyRx, bodyRy } = geo;

  return (
    <G>
      <Defs>
        <ClipPath id={clipId}>
          <Ellipse cx={CX} cy={bodyCy} rx={bodyRx} ry={bodyRy} />
        </ClipPath>
      </Defs>

      {/* Main silhouette */}
      <Ellipse cx={CX} cy={bodyCy} rx={bodyRx} ry={bodyRy} fill={p.body} />

      {/* Shading and markings, clipped so they never spill past the body */}
      <G clipPath={`url(#${clipId})`}>
        <Ellipse
          cx={CX}
          cy={bodyCy + bodyRy * 0.62}
          rx={bodyRx}
          ry={bodyRy * 0.7}
          fill={p.bodyShade}
          opacity={0.5}
        />
        <Markings kind={species.pattern} geo={geo} color={p.pattern} />
      </G>

      {/* Belly, over the shading */}
      <Ellipse
        cx={CX}
        cy={geo.bellyCy}
        rx={geo.bellyRx}
        ry={geo.bellyRy}
        fill={p.belly}
        opacity={0.95}
      />
    </G>
  );
}

// ============================================
// FEET
// ============================================

export function Feet({ geo, species }: { geo: PetGeometry; species: Species }) {
  const p = species.palette;

  return (
    <G>
      {[-1, 1].map((side) => (
        <G key={side}>
          <Ellipse
            cx={CX + side * geo.footGap}
            cy={geo.footCy}
            rx={geo.footRx}
            ry={geo.footRy}
            fill={p.body}
          />
          {/* Paw pad */}
          <Ellipse
            cx={CX + side * geo.footGap}
            cy={geo.footCy + geo.footRy * 0.22}
            rx={geo.footRx * 0.52}
            ry={geo.footRy * 0.5}
            fill={p.belly}
            opacity={0.85}
          />
        </G>
      ))}
    </G>
  );
}

// ============================================
// ARMS
// ============================================

/**
 * Arms are one layer so the wave animation can rotate them together —
 * which mirrors into one arm up, one arm down, exactly like a wave.
 */
export function Arms({ geo, species }: { geo: PetGeometry; species: Species }) {
  if (!geo.hasArms) return null;

  const p = species.palette;

  return (
    <G>
      {[-1, 1].map((side) => (
        <Ellipse
          key={side}
          cx={CX + side * geo.armGap}
          cy={geo.armCy}
          rx={geo.armRx}
          ry={geo.armRy}
          fill={p.body}
          transform={`rotate(${side * 14} ${CX + side * geo.armGap} ${geo.armCy - geo.armRy})`}
        />
      ))}
    </G>
  );
}
