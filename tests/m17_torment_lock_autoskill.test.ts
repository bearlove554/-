import { describe, expect, it, beforeEach, vi } from 'vitest';

vi.hoisted(() => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
    clear: () => mem.clear(),
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    get length() {
      return mem.size;
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true });
});

import { getTormentTier, MAX_TORMENT_LEVEL, TORMENT_TIERS } from '@/data/torment';
import { shouldAutoSalvage } from '@/engine/idle';
import { useGameStore } from '@/store/gameStore';
import type { EquipmentItem } from '@/types/game';

const makeRare = (id: string, locked = false): EquipmentItem => ({
  id,
  name: `稀有件-${id}`,
  rarity: 'rare',
  slot: 'ring1',
  level: 20,
  icon: 'ring1',
  locked,
  affixes: [{ id: 'strength', kind: 'primary', name: '力量', value: 60, unit: 'flat', description: '力量 +60' }],
});

describe('M17 Torment Tiers, Item Lock & Auto-Skill-Allocate', () => {
  beforeEach(() => {
    useGameStore.getState().resetSave();
  });

  it('scales Torment tiers monotonically and clamps out-of-range inputs', () => {
    expect(TORMENT_TIERS.length).toBe(MAX_TORMENT_LEVEL + 1);
    expect(getTormentTier(-3).level).toBe(0);
    expect(getTormentTier(99).level).toBe(MAX_TORMENT_LEVEL);
    for (let i = 1; i < TORMENT_TIERS.length; i += 1) {
      expect(TORMENT_TIERS[i].enemyHpMultiplier).toBeGreaterThan(TORMENT_TIERS[i - 1].enemyHpMultiplier);
      expect(TORMENT_TIERS[i].lootMultiplier).toBeGreaterThan(TORMENT_TIERS[i - 1].lootMultiplier);
      expect(TORMENT_TIERS[i].goldXpMultiplier).toBeGreaterThan(TORMENT_TIERS[i - 1].goldXpMultiplier);
    }
  });

  it('protects locked items from single salvage, batch salvage, and auto-salvage', () => {
    const item = makeRare('lock-1');
    useGameStore.getState().addItem(item);
    useGameStore.getState().toggleLockItem('lock-1');

    const lockedItem = useGameStore.getState().bag[0];
    expect(lockedItem.locked).toBe(true);
    expect(shouldAutoSalvage(lockedItem, 'rare')).toBe(false);

    useGameStore.getState().salvageOne(lockedItem);
    expect(useGameStore.getState().bag.length).toBe(1);

    useGameStore.getState().salvageBasics();
    expect(useGameStore.getState().bag.length).toBe(1);

    useGameStore.getState().toggleLockItem('lock-1');
    useGameStore.getState().salvageBasics();
    expect(useGameStore.getState().bag.length).toBe(0);
  });

  it('auto-allocates recommended skills on level up when autoSkillOnLevelUp is enabled', () => {
    useGameStore.getState().setIdleConfig({ autoSkillOnLevelUp: true });
    useGameStore.getState().gainXp('yanxiong', 50000);
    const state = useGameStore.getState();
    expect(state.party.yanxiong.level).toBeGreaterThanOrEqual(10);
    expect(state.skillTrees.yanxiong).toContain('yanxiong-skill-3');
  });
});
