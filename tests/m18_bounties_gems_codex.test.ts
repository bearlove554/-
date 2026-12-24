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

import { HERO_BY_ID } from '@/data/heroes';
import { calculateCodexAura } from '@/engine/codexAura';
import { calculateCombatStats } from '@/engine/stats';
import { useGameStore } from '@/store/gameStore';
import type { EquipmentItem } from '@/types/game';

const makeSword = (id: string): EquipmentItem => ({
  id,
  name: `测试长剑-${id}`,
  rarity: 'legendary',
  slot: 'weapon',
  level: 20,
  icon: 'weapon',
  powerId: 'royal-grandeur',
  affixes: [{ id: 'strength', kind: 'primary', name: '力量', value: 50, unit: 'flat', description: '力量 +50' }],
});

describe('M18 Bounties, Dark Gems & Codex Permanent Aura', () => {
  beforeEach(() => {
    useGameStore.getState().resetSave();
  });

  it('merges 3 gems into higher tier, sockets into gear to boost stats, and unsockets losslessly', () => {
    const store = useGameStore.getState();
    store.addGem('ruby', 1, 1); // starter 2 + 1 = 3
    const mergeRes = useGameStore.getState().upgradeGem('ruby', 1);
    expect(mergeRes.ok).toBe(true);
    expect(useGameStore.getState().gems['ruby-2']).toBe(1);

    const sword = makeSword('gem-sword');
    useGameStore.getState().equipItem('yanxiong', sword);
    const dmgBefore = useGameStore.getState().party.yanxiong.stats.damage;

    const sockRes = useGameStore.getState().socketGem('gem-sword', 'ruby', 2);
    expect(sockRes.ok).toBe(true);
    expect(useGameStore.getState().party.yanxiong.stats.damage).toBeGreaterThan(dmgBefore);
    expect(useGameStore.getState().gems['ruby-2']).toBe(0);

    const unsockRes = useGameStore.getState().unsocketGem('gem-sword');
    expect(unsockRes.ok).toBe(true);
    expect(useGameStore.getState().gems['ruby-2']).toBe(1);
    expect(useGameStore.getState().party.yanxiong.stats.damage).toBe(dmgBefore);
  });

  it('completes all 3 bounties to trigger Horadric Cache bonus item and refreshes the board', () => {
    const initialBounties = useGameStore.getState().bounties;
    expect(initialBounties.length).toBe(3);

    // Force-complete all 3 bounties on current board
    useGameStore.setState((s) => ({
      bounties: s.bounties.map((b) => ({ ...b, progress: b.target })),
    }));

    const bagBefore = useGameStore.getState().bag.length;
    for (const b of initialBounties) {
      expect(useGameStore.getState().claimBounty(b.id)).toBe(true);
    }

    const after = useGameStore.getState();
    expect(after.bountiesCompleted).toBe(3);
    expect(after.bag.length).toBe(bagBefore + 1);
    expect(after.bounties.every((b) => !b.claimed)).toBe(true);
  });

  it('persists codex entries on drop and boosts combat stats via permanent Codex Aura', () => {
    const sword = makeSword('codex-sword');
    useGameStore.getState().receiveDropItem(sword);
    expect(useGameStore.getState().codexIds).toContain('power:royal-grandeur');

    const aura = calculateCodexAura(['set:bear-earth', 'power:royal-grandeur', 'unique:goblin-greed', 'pet:flame-pup']);
    expect(aura.collectedCount).toBe(4);
    expect(aura.damageBonus).toBeCloseTo(0.08, 3);
    expect(aura.magicFindBonus).toBeCloseTo(0.16, 3);

    const baseStats = calculateCombatStats(HERO_BY_ID.yanxiong, 20, []);
    const auraStats = calculateCombatStats(HERO_BY_ID.yanxiong, 20, [], [], undefined, [], {}, undefined, aura);
    expect(auraStats.damage).toBeGreaterThan(baseStats.damage);
    expect(auraStats.critChance).toBeGreaterThan(baseStats.critChance);
    expect(auraStats.magicFind).toBeGreaterThan(baseStats.magicFind);
  });
});
