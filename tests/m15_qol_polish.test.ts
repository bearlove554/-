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

import { useGameStore } from '@/store/gameStore';
import { HERO_BY_ID } from '@/data/heroes';
import type { EquipmentItem } from '@/types/game';

const makeItem = (id: string, slot: EquipmentItem['slot'], value: number, extra: Partial<EquipmentItem> = {}): EquipmentItem => ({
  id,
  name: `测试装备-${id}`,
  rarity: 'legendary',
  slot,
  level: 20,
  icon: slot,
  affixes: [{ id: 'strength', kind: 'primary', name: '力量', value, unit: 'flat', description: `力量 +${value}` }],
  ...extra,
});

describe('M15 QoL & Polish Systems', () => {
  beforeEach(() => {
    useGameStore.getState().resetSave();
  });

  it('autoEquipAll distributes class-set gear to matching heroes and upgrades the whole squad', () => {
    const store = useGameStore.getState();
    const bearHelm = makeItem('bear-helm', 'helm', 180, { rarity: 'set', setId: HERO_BY_ID.yanxiong.setId, setName: '大地之熊' });
    const mageWeapon = makeItem('mage-wep', 'weapon', 220, { rarity: 'set', setId: HERO_BY_ID.laopeng.setId, setName: '奥术星辰' });
    const generalRing = makeItem('gen-ring', 'ring1', 150);

    store.addItem(bearHelm);
    store.addItem(mageWeapon);
    store.addItem(generalRing);

    const upgraded = useGameStore.getState().autoEquipAll();
    const after = useGameStore.getState();

    expect(upgraded).toBe(3);
    expect(after.equipped.yanxiong.helm?.id).toBe('bear-helm');
    expect(after.equipped.laopeng.weapon?.id).toBe('mage-wep');
    expect(after.bag.length).toBe(0);
  });

  it('castAllReadyUltimates fires only unlocked & 100%-energy heroes simultaneously', () => {
    const firedHeroes: string[] = [];
    useGameStore.getState().registerEngine({
      onUltimate: (heroId) => firedHeroes.push(heroId),
    });

    useGameStore.setState((state) => ({
      skillTrees: {
        ...state.skillTrees,
        yanxiong: [...state.skillTrees.yanxiong, 'yanxiong-skill-3'],
        laopeng: [...state.skillTrees.laopeng, 'laopeng-skill-3'],
        // laosi has 100% energy but ultimate not unlocked yet
      },
      party: {
        ...state.party,
        yanxiong: { ...state.party.yanxiong, ultimateEnergy: 100, alive: true },
        laopeng: { ...state.party.laopeng, ultimateEnergy: 100, alive: true },
        laosi: { ...state.party.laosi, ultimateEnergy: 100, alive: true },
      },
    }));

    const count = useGameStore.getState().castAllReadyUltimates();
    expect(count).toBe(2);
    expect(firedHeroes).toEqual(['yanxiong', 'laopeng']);
    expect(useGameStore.getState().party.yanxiong.ultimateEnergy).toBe(0);
    expect(useGameStore.getState().party.laosi.ultimateEnergy).toBe(100);
  });

  it('setBossHud updates and clears live boss / goblin telemetry cleanly', () => {
    useGameStore.getState().setBossHud({
      id: 'goblin-1',
      name: '宝藏哥布林',
      hp: 850,
      maxHp: 1000,
      tier: 'goblin',
      grievousWounds: 0,
      escapeSec: 6.4,
      focused: true,
    });
    expect(useGameStore.getState().bossHud?.tier).toBe('goblin');
    expect(useGameStore.getState().bossHud?.focused).toBe(true);

    useGameStore.getState().setBossHud(undefined);
    expect(useGameStore.getState().bossHud).toBeUndefined();
  });
});
