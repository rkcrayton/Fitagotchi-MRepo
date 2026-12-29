/**
 * The pre-hatch stage.
 *
 * The shell is tinted from the species palette so the egg hints at what's
 * coming, and cracks appear progressively as XP accumulates — by the time
 * it hatches the egg looks ready to go.
 */

import { ClipPath, Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';

import { Species } from '@/constants/species';
import { EGG_GEOMETRY } from '../geometry';

interface EggProps {
  species: Species;
  /** 0-1 progress toward hatching. Drives how many cracks show. */
  progress: number;
  clipId: string;
}

export function Egg({ species, progress, clipId }: EggProps) {
  const { cx, cy, rx, ry } = EGG_GEOMETRY;
  const { shell, shellShade, speck } = species.egg;

  // Cracks arrive in three waves so there's visible change between logs.
  const cracks = progress >= 0.75 ? 3 : progress >= 0.45 ? 2 : progress >= 0.18 ? 1 : 0;

  const speckles: Array<[number, number, number]> = [
    [-0.42, -0.3, 0.1],
    [0.36, -0.46, 0.08],
    [0.2, 0.1, 0.12],
    [-0.3, 0.38, 0.09],
    [0.46, 0.4, 0.07],
    [-0.08, -0.62, 0.06],
  ];

  return (
    <G>
      <Defs>
        {/* A gradient rather than a shading ellipse: an ellipse's top edge
            reads as a hard band across the shell at this scale. */}
        <LinearGradient id={`${clipId}-grad`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={shell} />
          <Stop offset="0.52" stopColor={shell} />
          <Stop offset="1" stopColor={shellShade} />
        </LinearGradient>
        <ClipPath id={clipId}>
          {/* Egg shape: narrower at the top than the bottom. */}
          <Path
            d={
              `M ${cx} ${cy - ry} ` +
              `C ${cx + rx * 0.72} ${cy - ry} ${cx + rx} ${cy - ry * 0.1} ${cx + rx} ${cy + ry * 0.26} ` +
              `C ${cx + rx} ${cy + ry} ${cx + rx * 0.56} ${cy + ry} ${cx} ${cy + ry} ` +
              `C ${cx - rx * 0.56} ${cy + ry} ${cx - rx} ${cy + ry} ${cx - rx} ${cy + ry * 0.26} ` +
              `C ${cx - rx} ${cy - ry * 0.1} ${cx - rx * 0.72} ${cy - ry} ${cx} ${cy - ry} Z`
            }
          />
        </ClipPath>
      </Defs>

      <G clipPath={`url(#${clipId})`}>
        {/* Shell */}
        <Ellipse cx={cx} cy={cy} rx={rx * 1.2} ry={ry * 1.2} fill={`url(#${clipId}-grad)`} />

        {/* Top light — kept small and soft; a large one reads as a dent
            rather than a sheen. */}
        <Ellipse
          cx={cx - rx * 0.32}
          cy={cy - ry * 0.5}
          rx={rx * 0.24}
          ry={ry * 0.14}
          fill="#FFFFFF"
          opacity={0.32}
          transform={`rotate(-20 ${cx - rx * 0.32} ${cy - ry * 0.5})`}
        />

        {/* Speckles */}
        <G opacity={0.5}>
          {speckles.map(([fx, fy, fr], i) => (
            <Ellipse
              key={i}
              cx={cx + fx * rx}
              cy={cy + fy * ry}
              rx={fr * rx}
              ry={fr * rx * 0.88}
              fill={speck}
            />
          ))}
        </G>

        {/* Cracks */}
        {cracks >= 1 && (
          <Path
            d={`M ${cx - rx * 0.6} ${cy - ry * 0.1} l ${rx * 0.22} ${ry * 0.1} l ${-rx * 0.1} ${ry * 0.14} l ${rx * 0.28} ${ry * 0.08}`}
            stroke={shellShade}
            strokeWidth={2.4}
            strokeLinecap="round"
            fill="none"
            opacity={0.9}
          />
        )}
        {cracks >= 2 && (
          <Path
            d={`M ${cx + rx * 0.14} ${cy - ry * 0.52} l ${rx * 0.16} ${ry * 0.14} l ${-rx * 0.14} ${ry * 0.12} l ${rx * 0.2} ${ry * 0.16}`}
            stroke={shellShade}
            strokeWidth={2.4}
            strokeLinecap="round"
            fill="none"
            opacity={0.9}
          />
        )}
        {cracks >= 3 && (
          <Path
            d={
              `M ${cx - rx * 0.9} ${cy + ry * 0.3} l ${rx * 0.3} ${-ry * 0.08} ` +
              `l ${rx * 0.12} ${ry * 0.16} l ${rx * 0.32} ${-ry * 0.1} l ${rx * 0.2} ${ry * 0.14}`
            }
            stroke={shellShade}
            strokeWidth={2.8}
            strokeLinecap="round"
            fill="none"
          />
        )}
      </G>
    </G>
  );
}
