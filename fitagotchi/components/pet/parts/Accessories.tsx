/**
 * Cosmetics. Each item is positioned from the head/body geometry rather
 * than fixed coordinates, so one drawing fits every species and stage.
 *
 * Hats and face items ride with the head layer; neck items stay with the
 * body so a collar doesn't bob when the pet nods.
 */

import { Ellipse, G, Path, Rect } from 'react-native-svg';

import { getAccessory } from '@/constants/accessories';
import { Species } from '@/constants/species';
import { AccessoryId } from '@/types/pet';
import { PetGeometry } from '../geometry';

const CX = 100;

interface ItemProps {
  id: AccessoryId;
  geo: PetGeometry;
  species: Species;
}

// ============================================
// HEAD
// ============================================

export function HatAccessory({ id, geo, species }: ItemProps) {
  const item = getAccessory(id);
  if (!item || item.slot !== 'hat') return null;

  const { primary, secondary } = item.colors;
  const { headCy, headRx, headRy } = geo;
  const topY = headCy - headRy;

  switch (id) {
    case 'cap': {
      const w = headRx * 0.95;
      const dome = headRy * 0.72;
      // The brim rides *down* on the skull rather than balancing on top,
      // which is what makes a hat read as worn.
      const brimY = topY + headRy * 0.3;
      // Apex of the quadratic is halfway to its control point.
      const apexY = (brimY + (topY - dome * 0.75)) / 2;

      return (
        <G>
          {/* Crown */}
          <Path
            d={`M ${CX - w} ${brimY} Q ${CX} ${topY - dome * 0.75} ${CX + w} ${brimY} Z`}
            fill={primary}
          />
          {/* Brim: a shallow lens across the brow */}
          <Path
            d={
              `M ${CX - w * 1.08} ${brimY} ` +
              `Q ${CX} ${brimY + dome * 0.52} ${CX + w * 1.08} ${brimY} ` +
              `Q ${CX} ${brimY + dome * 0.16} ${CX - w * 1.08} ${brimY} Z`
            }
            fill={secondary}
          />
          {/* Button, seated on the crown */}
          <Ellipse cx={CX} cy={apexY + dome * 0.06} rx={w * 0.1} ry={w * 0.1} fill={secondary} />
        </G>
      );
    }

    case 'beanie': {
      const w = headRx * 0.96;
      const h = headRy * 0.66;
      return (
        <G>
          <Path
            d={`M ${CX - w} ${topY + h * 0.72} Q ${CX} ${topY - h * 0.95} ${CX + w} ${topY + h * 0.72} Z`}
            fill={primary}
          />
          {/* Folded brim */}
          <Rect
            x={CX - w * 1.02}
            y={topY + h * 0.6}
            width={w * 2.04}
            height={h * 0.38}
            rx={h * 0.19}
            fill={secondary}
          />
          {/* Pom, seated on the crown rather than floating above it */}
          <Ellipse cx={CX} cy={topY - h * 0.62} rx={w * 0.2} ry={w * 0.2} fill={secondary} />
        </G>
      );
    }

    case 'headband': {
      const w = headRx * 1.0;
      const y = topY + headRy * 0.46;
      const h = headRy * 0.2;
      return (
        <G>
          <Path
            d={`M ${CX - w} ${y + h} Q ${CX} ${y - h * 1.7} ${CX + w} ${y + h} L ${CX + w} ${y + h * 2.2} Q ${CX} ${y + h * 0.3} ${CX - w} ${y + h * 2.2} Z`}
            fill={primary}
          />
          <Path
            d={`M ${CX - w * 0.5} ${y - h * 0.5} Q ${CX} ${y - h * 1.3} ${CX + w * 0.5} ${y - h * 0.5}`}
            stroke={secondary}
            strokeWidth={h * 0.5}
            strokeLinecap="round"
            fill="none"
          />
        </G>
      );
    }

    case 'crown': {
      const w = headRx * 0.62;
      const h = headRy * 0.46;
      const baseY = topY + h * 0.52;
      return (
        <G>
          <Path
            d={
              `M ${CX - w} ${baseY} ` +
              `L ${CX - w * 0.72} ${baseY - h} L ${CX - w * 0.36} ${baseY - h * 0.32} ` +
              `L ${CX} ${baseY - h * 1.28} L ${CX + w * 0.36} ${baseY - h * 0.32} ` +
              `L ${CX + w * 0.72} ${baseY - h} L ${CX + w} ${baseY} Z`
            }
            fill={primary}
          />
          <Rect
            x={CX - w}
            y={baseY - h * 0.08}
            width={w * 2}
            height={h * 0.34}
            rx={h * 0.17}
            fill={secondary}
          />
        </G>
      );
    }

    case 'flower': {
      const r = headRx * 0.24;
      const fx = CX + headRx * 0.52;
      const fy = topY + headRy * 0.1;
      return (
        <G>
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <Ellipse
                key={deg}
                cx={fx + Math.cos(rad) * r * 1.1}
                cy={fy + Math.sin(rad) * r * 1.1}
                rx={r * 0.72}
                ry={r * 0.72}
                fill={primary}
              />
            );
          })}
          <Ellipse cx={fx} cy={fy} rx={r * 0.56} ry={r * 0.56} fill={secondary} />
        </G>
      );
    }

    default:
      return null;
  }
}

// ============================================
// FACE
// ============================================

export function FaceAccessory({ id, geo }: ItemProps) {
  const item = getAccessory(id);
  if (!item || item.slot !== 'face') return null;

  const { primary, secondary } = item.colors;
  const { eyeCy, eyeGap, eyeRx, headRx } = geo;

  switch (id) {
    case 'shades': {
      const lw = eyeRx * 2.1;
      const lh = eyeRx * 1.5;
      return (
        <G>
          {[-1, 1].map((side) => (
            <Rect
              key={side}
              x={CX + side * eyeGap - lw / 2}
              y={eyeCy - lh / 2}
              width={lw}
              height={lh}
              rx={lh * 0.34}
              fill={primary}
            />
          ))}
          <Rect
            x={CX - eyeGap * 0.5}
            y={eyeCy - lh * 0.12}
            width={eyeGap}
            height={lh * 0.22}
            fill={primary}
          />
          {/* Glare */}
          <Path
            d={`M ${CX - eyeGap - lw * 0.3} ${eyeCy + lh * 0.3} L ${CX - eyeGap + lw * 0.1} ${eyeCy - lh * 0.34}`}
            stroke={secondary}
            strokeWidth={eyeRx * 0.4}
            strokeLinecap="round"
          />
        </G>
      );
    }

    case 'goggles': {
      const r = eyeRx * 1.5;
      return (
        <G>
          {/* Strap */}
          <Path
            d={`M ${CX - headRx} ${eyeCy} Q ${CX} ${eyeCy - r * 0.3} ${CX + headRx} ${eyeCy}`}
            stroke={secondary}
            strokeWidth={r * 0.46}
            fill="none"
          />
          {[-1, 1].map((side) => (
            <G key={side}>
              <Ellipse cx={CX + side * eyeGap} cy={eyeCy} rx={r} ry={r} fill={secondary} />
              <Ellipse cx={CX + side * eyeGap} cy={eyeCy} rx={r * 0.74} ry={r * 0.74} fill={primary} opacity={0.75} />
            </G>
          ))}
        </G>
      );
    }

    default:
      return null;
  }
}

// ============================================
// NECK
// ============================================

export function NeckAccessory({ id, geo, species }: ItemProps) {
  const item = getAccessory(id);
  if (!item || item.slot !== 'neck') return null;

  const { primary, secondary } = item.colors;
  const { headCy, headRy, bodyRx } = geo;
  // Neck items are drawn *under* the head layer, so they have to clear the
  // chin or the head simply covers them.
  const neckY = headCy + headRy + bodyRx * 0.1;
  const halfWidth = bodyRx * 0.66;

  switch (id) {
    case 'collar': {
      const h = headRy * 0.24;
      return (
        <G>
          <Rect
            x={CX - halfWidth}
            y={neckY - h / 2}
            width={halfWidth * 2}
            height={h}
            rx={h * 0.5}
            fill={primary}
          />
          <Ellipse cx={CX} cy={neckY + h * 0.95} rx={h * 0.62} ry={h * 0.62} fill={secondary} />
        </G>
      );
    }

    case 'scarf': {
      const h = headRy * 0.28;
      return (
        <G>
          <Rect
            x={CX - halfWidth * 1.05}
            y={neckY - h / 2}
            width={halfWidth * 2.1}
            height={h}
            rx={h * 0.42}
            fill={primary}
          />
          {/* Hanging end */}
          <Path
            d={
              `M ${CX + halfWidth * 0.3} ${neckY + h * 0.3} ` +
              `L ${CX + halfWidth * 0.78} ${neckY + h * 0.3} ` +
              `L ${CX + halfWidth * 0.68} ${neckY + h * 2.4} ` +
              `L ${CX + halfWidth * 0.2} ${neckY + h * 2.2} Z`
            }
            fill={secondary}
          />
        </G>
      );
    }

    case 'medal': {
      const r = headRy * 0.26;
      const dropY = neckY + r * 2.4;
      return (
        <G>
          {[-1, 1].map((side) => (
            <Path
              key={side}
              d={`M ${CX + side * halfWidth * 0.5} ${neckY - r * 0.4} L ${CX} ${dropY - r * 0.6}`}
              stroke={secondary}
              strokeWidth={r * 0.46}
              strokeLinecap="round"
            />
          ))}
          <Ellipse cx={CX} cy={dropY} rx={r} ry={r} fill={primary} />
          <Ellipse cx={CX} cy={dropY} rx={r * 0.58} ry={r * 0.58} fill={secondary} opacity={0.6} />
        </G>
      );
    }

    default:
      return null;
  }
}
