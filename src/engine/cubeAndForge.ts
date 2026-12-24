import { POWER_BY_ID } from '@/data/sets';
import { UNIQUE_BY_ID } from '@/data/uniques';
import type { CubeActive, CubeSlot, EquipmentItem, EquipSlot } from '@/types/game';

export const MAX_ENHANCE_LEVEL = 15;
export const ENHANCE_BONUS_PER_LEVEL = 0.08;
export const CUBE_EXTRACT_COST = { gold: 1500, souls: 15 } as const;

export interface ExtractablePower {
  id: string;
  name: string;
  description: string;
  cubeSlot: CubeSlot;
  rarity: 'legendary' | 'unique';
}

export interface EnhanceCost {
  gold: number;
  parts: number;
  dust: number;
  souls: number;
}

export const getCubeSlotForEquipSlot = (slot: EquipSlot): CubeSlot => {
  if (slot === 'weapon' || slot === 'offhand') return 'weapon';
  if (slot === 'amulet' || slot === 'ring1' || slot === 'ring2') return 'jewelry';
  return 'armor';
};

export const getExtractablePower = (item: EquipmentItem): ExtractablePower | undefined => {
  if (item.rarity === 'unique' && item.uniqueId && UNIQUE_BY_ID[item.uniqueId]) {
    const unique = UNIQUE_BY_ID[item.uniqueId];
    return {
      id: unique.id,
      name: unique.name,
      description: unique.description,
      cubeSlot: getCubeSlotForEquipSlot(unique.slot),
      rarity: 'unique',
    };
  }
  if (item.powerId && POWER_BY_ID[item.powerId]) {
    const power = POWER_BY_ID[item.powerId];
    return {
      id: power.id,
      name: power.name,
      description: power.description,
      cubeSlot: getCubeSlotForEquipSlot(item.slot),
      rarity: 'legendary',
    };
  }
  return undefined;
};

export const resolveCubePowerMeta = (powerId: string): ExtractablePower | undefined => {
  if (UNIQUE_BY_ID[powerId]) {
    const unique = UNIQUE_BY_ID[powerId];
    return {
      id: unique.id,
      name: unique.name,
      description: unique.description,
      cubeSlot: getCubeSlotForEquipSlot(unique.slot),
      rarity: 'unique',
    };
  }
  if (POWER_BY_ID[powerId]) {
    const power = POWER_BY_ID[powerId];
    const cubeSlot: CubeSlot = power.id === 'royal-grandeur' ? 'jewelry' : 'weapon';
    return {
      id: power.id,
      name: power.name,
      description: power.description,
      cubeSlot,
      rarity: 'legendary',
    };
  }
  return undefined;
};

/** Converts active Kanai Cube slots into lightweight virtual items for unified stat & set evaluation. */
export const buildCubeVirtualItems = (cubeActive?: CubeActive): EquipmentItem[] => {
  if (!cubeActive) return [];
  const ids = [cubeActive.weapon, cubeActive.armor, cubeActive.jewelry].filter((id): id is string => Boolean(id));
  return ids.flatMap((id): EquipmentItem[] => {
    if (UNIQUE_BY_ID[id]) {
      const unique = UNIQUE_BY_ID[id];
      return [{ id: `cube-${id}`, name: unique.name, rarity: 'unique', slot: unique.slot, level: 70, icon: '✦', affixes: [], uniqueId: unique.id, powerId: unique.id }];
    }
    if (POWER_BY_ID[id]) {
      const power = POWER_BY_ID[id];
      return [{ id: `cube-${id}`, name: power.name, rarity: 'legendary', slot: 'ring1', level: 70, icon: '✦', affixes: [], powerId: power.id }];
    }
    return [];
  });
};

export const getEnhanceMultiplier = (enhanceLevel = 0): number => {
  const safe = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, Math.floor(enhanceLevel)));
  return 1 + safe * ENHANCE_BONUS_PER_LEVEL;
};

export const getEnhanceCost = (currentLevel = 0): EnhanceCost => {
  const next = Math.max(1, Math.min(MAX_ENHANCE_LEVEL, Math.floor(currentLevel) + 1));
  return {
    gold: Math.round(200 * next * (next > 10 ? 1.4 : 1)),
    parts: next <= 5 ? next * 2 : 10,
    dust: next >= 4 ? (next - 3) * 2 : 0,
    souls: next >= 10 ? next - 8 : 0,
  };
};

export const enhanceEquipmentItem = (item: EquipmentItem): EquipmentItem => {
  const current = item.enhanceLevel ?? 0;
  if (current >= MAX_ENHANCE_LEVEL) return item;
  return { ...item, enhanceLevel: current + 1 };
};
