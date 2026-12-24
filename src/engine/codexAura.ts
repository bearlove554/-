import { LEGENDARY_POWERS, SET_DEFINITIONS } from '@/data/sets';
import { UNIQUES } from '@/data/uniques';
import { PETS } from '@/data/pets';
import type { EquipmentItem } from '@/types/game';

export interface CodexAura {
  collectedCount: number;
  totalCount: number;
  damageBonus: number; // e.g. 0.10 = +10%
  critChanceBonus: number; // e.g. 0.025 = +2.5%
  magicFindBonus: number; // e.g. 0.20 = +20%
  goldFindBonus: number; // e.g. 0.25 = +25%
}

export const TOTAL_CODEX_ENTRIES = SET_DEFINITIONS.length + LEGENDARY_POWERS.length + UNIQUES.length + PETS.length;

export const extractCodexKeysFromItem = (item?: EquipmentItem): string[] => {
  if (!item) return [];
  const keys: string[] = [];
  if (item.setId) keys.push(`set:${item.setId}`);
  if (item.powerId) keys.push(`power:${item.powerId}`);
  if (item.uniqueId) keys.push(`unique:${item.uniqueId}`);
  return keys;
};

export const mergeCodexIds = (existing: string[], items: Array<EquipmentItem | undefined>, petIds: string[]): string[] => {
  const set = new Set(existing);
  for (const item of items) {
    for (const k of extractCodexKeysFromItem(item)) set.add(k);
  }
  for (const petId of petIds) {
    set.add(`pet:${petId}`);
  }
  return Array.from(set);
};

export const calculateCodexAura = (codexIds: string[]): CodexAura => {
  const collectedCount = codexIds.length;
  return {
    collectedCount,
    totalCount: TOTAL_CODEX_ENTRIES,
    damageBonus: Number((collectedCount * 0.02).toFixed(3)),
    critChanceBonus: Number(Math.min(0.2, collectedCount * 0.005).toFixed(4)),
    magicFindBonus: Number((collectedCount * 0.04).toFixed(3)),
    goldFindBonus: Number((collectedCount * 0.05).toFixed(3)),
  };
};
