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

import { getMassacreTier } from '@/engine/massacre';
import { useGameStore } from '@/store/gameStore';

describe('M19 Massacre Killstreak System', () => {
  beforeEach(() => {
    useGameStore.getState().resetSave();
    useGameStore.setState({ massacreCount: 0, massacreExpiresAt: 0 });
  });

  it('escalates Massacre tiers cleanly across 10 / 25 / 50 / 100 kills', () => {
    expect(getMassacreTier(5).tier).toBe(0);
    expect(getMassacreTier(10).xpBonus).toBe(0.15);
    expect(getMassacreTier(25).xpBonus).toBe(0.35);
    expect(getMassacreTier(50).xpBonus).toBe(0.65);
    expect(getMassacreTier(100)).toMatchObject({ tier: 4, xpBonus: 1.0, goldBonus: 0.5 });
  });

  it('chains kills within the Massacre window and resets to 1 after expiry', () => {
    for (let i = 0; i < 12; i += 1) {
      useGameStore.getState().recordIdleKill();
    }
    expect(useGameStore.getState().massacreCount).toBe(12);
    expect(useGameStore.getState().massacreExpiresAt).toBeGreaterThan(Date.now());

    // Simulate expiry
    useGameStore.setState({ massacreExpiresAt: Date.now() - 1000 });
    useGameStore.getState().recordIdleKill();
    expect(useGameStore.getState().massacreCount).toBe(1);
  });
});
