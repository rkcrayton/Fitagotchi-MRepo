/**
 * ===========================================
 * ACCESSORY REGISTRY
 * ===========================================
 *
 * Cosmetics earned from workout milestones. Like species, these are data —
 * `components/pet/parts/Accessories.tsx` draws each `id`.
 *
 * One item per slot can be worn at a time.
 */

import { AccessoryId, AccessorySlot } from '@/types/pet';
import { UnlockRule } from './species';

export interface Accessory {
  id: AccessoryId;
  slot: AccessorySlot;
  name: string;
  /** Two-tone colors used by the renderer. */
  colors: { primary: string; secondary: string };
  unlock: UnlockRule;
}

export const SLOT_LABELS: Record<AccessorySlot, string> = {
  hat: 'Head',
  face: 'Face',
  neck: 'Neck',
};

export const SLOT_ORDER: AccessorySlot[] = ['hat', 'face', 'neck'];

export const ACCESSORIES: Accessory[] = [
  // ---------- Head ----------
  {
    id: 'cap',
    slot: 'hat',
    name: 'Gym Cap',
    colors: { primary: '#F07A4B', secondary: '#C6552F' },
    unlock: { kind: 'starter' },
  },
  {
    id: 'flower',
    slot: 'hat',
    name: 'Daisy',
    colors: { primary: '#FFFFFF', secondary: '#F4C84A' },
    unlock: { kind: 'totalWorkouts', value: 5 },
  },
  {
    id: 'headband',
    slot: 'hat',
    name: 'Sweatband',
    colors: { primary: '#4C8DF0', secondary: '#FFFFFF' },
    unlock: { kind: 'streak', value: 3 },
  },
  {
    id: 'beanie',
    slot: 'hat',
    name: 'Cozy Beanie',
    colors: { primary: '#8B6FD4', secondary: '#6A4FB0' },
    unlock: { kind: 'totalWorkouts', value: 20 },
  },
  {
    id: 'crown',
    slot: 'hat',
    name: 'Gold Crown',
    colors: { primary: '#F4C84A', secondary: '#D8A520' },
    unlock: { kind: 'streak', value: 30 },
  },

  // ---------- Face ----------
  {
    id: 'shades',
    slot: 'face',
    name: 'Shades',
    colors: { primary: '#2B2B32', secondary: '#55555F' },
    unlock: { kind: 'totalMinutes', value: 300 },
  },
  {
    id: 'goggles',
    slot: 'face',
    name: 'Swim Goggles',
    colors: { primary: '#4ECDC4', secondary: '#2B9C96' },
    unlock: { kind: 'totalWorkouts', value: 40 },
  },

  // ---------- Neck ----------
  {
    id: 'collar',
    slot: 'neck',
    name: 'Name Collar',
    colors: { primary: '#E5484D', secondary: '#F4C84A' },
    unlock: { kind: 'starter' },
  },
  {
    id: 'scarf',
    slot: 'neck',
    name: 'Knit Scarf',
    colors: { primary: '#45A06A', secondary: '#2F7A4E' },
    unlock: { kind: 'totalMinutes', value: 150 },
  },
  {
    id: 'medal',
    slot: 'neck',
    name: 'Gold Medal',
    colors: { primary: '#F4C84A', secondary: '#C99A17' },
    unlock: { kind: 'totalWorkouts', value: 50 },
  },
];

export const ACCESSORY_BY_ID: Record<string, Accessory> = Object.fromEntries(
  ACCESSORIES.map((a) => [a.id, a])
);

export function getAccessory(id: AccessoryId): Accessory | null {
  if (id === 'none') return null;
  return ACCESSORY_BY_ID[id] ?? null;
}

export function accessoriesForSlot(slot: AccessorySlot): Accessory[] {
  return ACCESSORIES.filter((a) => a.slot === slot);
}

export const STARTER_ACCESSORIES: AccessoryId[] = ACCESSORIES.filter(
  (a) => a.unlock.kind === 'starter'
).map((a) => a.id);
