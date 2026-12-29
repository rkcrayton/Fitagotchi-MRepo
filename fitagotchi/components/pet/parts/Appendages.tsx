/**
 * Tails and wings — the parts that sit behind the body.
 *
 * Both are drawn around the body's own radius so they stay in proportion
 * as the pet grows, and both get their own animated layer (wag, flap).
 */

import { Ellipse, G, Path } from 'react-native-svg';

import { Species, TailShape } from '@/constants/species';
import { PetGeometry } from '../geometry';

const CX = 100;

// ============================================
// TAIL
// ============================================

export function Tail({ geo, species }: { geo: PetGeometry; species: Species }) {
  const shape: TailShape = species.tail;
  if (shape === 'none') return null;

  const p = species.palette;
  const s = geo.tailScale;
  const { bodyCy, bodyRx, bodyRy } = geo;

  // Attachment point on the pet's left hip (screen left), so the tail
  // silhouette doesn't collide with the wag pivot.
  const ax = CX - bodyRx * 0.72;
  const ay = bodyCy + bodyRy * 0.12;

  switch (shape) {
    case 'curl': {
      const len = bodyRx * 0.86 * s;
      return (
        <Path
          d={
            `M ${ax} ${ay} ` +
            `q ${-len * 0.62} ${len * 0.1} ${-len * 0.8} ${-len * 0.42} ` +
            `q ${-len * 0.12} ${-len * 0.46} ${len * 0.3} ${-len * 0.5}`
          }
          stroke={p.bodyShade}
          strokeWidth={bodyRx * 0.26 * s}
          strokeLinecap="round"
          fill="none"
        />
      );
    }

    case 'long': {
      const len = bodyRx * 1.25 * s;
      return (
        <Path
          d={
            `M ${ax} ${ay} ` +
            `q ${-len * 0.7} ${len * 0.06} ${-len * 0.92} ${-len * 0.5} ` +
            `q ${-len * 0.08} ${-len * 0.34} ${len * 0.14} ${-len * 0.44}`
          }
          stroke={p.bodyShade}
          strokeWidth={bodyRx * 0.17 * s}
          strokeLinecap="round"
          fill="none"
        />
      );
    }

    case 'spade': {
      const len = bodyRx * 0.95 * s;
      const tipX = ax - len * 0.95;
      const tipY = ay - len * 0.62;
      const spade = len * 0.3;
      return (
        <G>
          <Path
            d={`M ${ax} ${ay} q ${-len * 0.6} ${len * 0.12} ${tipX - ax} ${tipY - ay}`}
            stroke={p.bodyShade}
            strokeWidth={bodyRx * 0.22 * s}
            strokeLinecap="round"
            fill="none"
          />
          {/* Arrow tip */}
          <Path
            d={
              `M ${tipX - spade * 0.2} ${tipY + spade * 0.9} ` +
              `L ${tipX - spade * 1.1} ${tipY - spade * 0.3} ` +
              `L ${tipX + spade * 0.7} ${tipY - spade * 0.65} Z`
            }
            fill={p.earInner}
          />
        </G>
      );
    }

    case 'paddle': {
      const len = bodyRx * 0.8 * s;
      return (
        <Ellipse
          cx={ax - len * 0.5}
          cy={ay - len * 0.2}
          rx={len * 0.66}
          ry={len * 0.42}
          fill={p.bodyShade}
          transform={`rotate(-24 ${ax} ${ay})`}
        />
      );
    }

    default:
      return null;
  }
}

// ============================================
// WINGS
// ============================================

export function Wings({ geo, species }: { geo: PetGeometry; species: Species }) {
  if (species.extra !== 'wings' || !geo.showExtra) return null;

  const p = species.palette;
  const { bodyCy, bodyRx, bodyRy } = geo;
  const span = bodyRx * 1.25;
  const rise = bodyRy * 1.15;

  return (
    <G>
      {[-1, 1].map((side) => {
        // Shoulder height, tucked just inside the body outline.
        const ax = CX + side * bodyRx * 0.5;
        const ay = bodyCy - bodyRy * 0.55;

        // x/y helpers in "fractions of the wing's own span" keep the path
        // readable and let the whole wing scale with the pet.
        const x = (f: number) => ax + side * span * f;
        const y = (f: number) => ay - rise * f;

        return (
          <G key={side}>
            <Path
              d={
                // Leading edge: sweep up and out to the tip.
                `M ${ax} ${ay} ` +
                `Q ${x(0.3)} ${y(1.12)} ${x(0.98)} ${y(0.92)} ` +
                // Down the outer edge toward the first finger.
                `L ${x(0.82)} ${y(0.3)} ` +
                // Two scallops back toward the body.
                `Q ${x(0.74)} ${y(0.42)} ${x(0.6)} ${y(0.18)} ` +
                `Q ${x(0.5)} ${y(0.3)} ${x(0.36)} ${y(0.04)} ` +
                `Q ${x(0.26)} ${y(0.16)} ${ax} ${ay} Z`
              }
              fill={p.earInner}
            />
            {/* Finger bones, fanning from the shoulder to each scallop point */}
            {[0.98, 0.6, 0.36].map((f, i) => (
              <Path
                key={i}
                d={`M ${ax} ${ay} Q ${x(f * 0.5)} ${y(f * 0.75)} ${x(f)} ${y(i === 0 ? 0.92 : f * 0.4)}`}
                stroke={p.bodyShade}
                strokeWidth={bodyRx * 0.055}
                strokeLinecap="round"
                fill="none"
                opacity={0.45}
              />
            ))}
          </G>
        );
      })}
    </G>
  );
}
