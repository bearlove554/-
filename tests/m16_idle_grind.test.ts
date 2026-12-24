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

import { computeIdleRates, createIdleSessionStats, rollOfflineLootCount, shouldAutoSalvage } from '@/engine/idle';
import { useGameStore } from '@/store/gameStore';
import type { EquipmentItem } from '@/types/game';

const makeDrop = (id: string, rarity: EquipmentItem['rarity'], extra: Partial<EquipmentItem> = {}): EquipmentItem => ({
  id,
  name: `测试掉落-${id}`,
  rarity,
  slot: 'weapon',
  level: 15,
  icon: 'weapon',
  affixes: [{ id: 'strength', kind: 'primary', name: '力量', value: 50, unit: 'flat', description: '力量 +50' }],
  ...extra,
});

describe('M16 Idle Grinding & Auto-Salvage Loop', () => {
  beforeEach(() => {
    useGameStore.getState().resetSave();
  });

  it('shouldAutoSalvage filters low rarities and NEVER salvages legendary/set/unique/primal gear', () => {
    expect(shouldAutoSalvage(makeDrop('c1', 'common'), 'magic')).toBe(true);
    expect(shouldAutoSalvage(makeDrop('m1', 'magic'), 'magic')).toBe(true);
    expect(shouldAutoSalvage(makeDrop('r1', 'rare'), 'magic')).toBe(false);
    expect(shouldAutoSalvage(makeDrop('r2', 'rare'), 'rare')).toBe(true);
    expect(shouldAutoSalvage(makeDrop('l1', 'legendary'), 'rare')).toBe(false);
    expect(shouldAutoSalvage(makeDrop('s1', 'set'), 'rare')).toBe(false);
    expect(shouldAutoSalvage(makeDrop('u1', 'unique'), 'rare')).toBe(false);
    expect(shouldAutoSalvage(makeDrop('p1', 'rare', { primal: true }), 'rare')).toBe(false);
  });

  it('receiveDropItem auto-salvages trash into gold/materials while keeping high-tier loot in bag', () => {
    const store = useGameStore.getState();
    store.setIdleConfig({ autoSalvage: 'magic' });
    const goldBefore = store.gold;

    const trashRes = useGameStore.getState().receiveDropItem(makeDrop('blue-1', 'magic'));
    const legRes = useGameStore.getState().receiveDropItem(makeDrop('leg-1', 'legendary'));
    const after = useGameStore.getState();

    expect(trashRes.kept).toBe(false);
    expect(trashRes.salvagedGold).toBeGreaterThan(0);
    expect(legRes.kept).toBe(true);
    expect(after.gold).toBeGreaterThan(goldBefore);
    expect(after.bag.map((i) => i.id)).toEqual(['leg-1']);
    expect(after.idleStats.autoSalvagedCount).toBe(1);
    expect(after.idleStats.legendaryDrops).toBe(1);
  });

  it('computeIdleRates and rollOfflineLootCount calculate accurate farming rates and offline loot', () => {
    const start = 1_000_000;
    const stats = { ...createIdleSessionStats(start), kills: 60, goldEarned: 3000, xpEarned: 1500 };
    const rates = computeIdleRates(stats, start + 120_000);
    expect(rates.elapsedSec).toBe(120);
    expect(rates.goldPerMin).toBe(1500);
    expect(rates.xpPerMin).toBe(750);
    expect(rates.killsPerMin).toBe(30);

    expect(rollOfflineLootCount(10 * 60_000)).toBe(0);
    expect(rollOfflineLootCount(20 * 60_000)).toBe(1);
    expect(rollOfflineLootCount(8 * 60 * 60_000)).toBe(6);
  });
});
