import { describe, expect, it } from 'vitest';
import { HEROES } from '@/data/heroes';
import { AMBIENT_PRESETS, getRetreatStageId, isPartyWiped } from '@/engine/vfx/atmosphere';
import { calculateCombatStats } from '@/engine/stats';
import type { HeroId, HeroRuntime } from '@/types/game';

const createParty = (aliveCount: number): Record<HeroId, HeroRuntime> => Object.fromEntries(
  HEROES.map((hero, index) => {
    const stats = calculateCombatStats(hero, 1);
    const alive = index < aliveCount;
    return [hero.id, { id: hero.id, level: 1, xp: 0, xpToNext: 100, hp: alive ? stats.maxHp : 0, maxHp: stats.maxHp, mp: stats.maxMp, maxMp: stats.maxMp, ultimateEnergy: 0, alive, dps: 1, stats }];
  }),
) as Record<HeroId, HeroRuntime>;

describe('M11 战场氛围与败北纯逻辑', () => {
  it('提供全部五种主题氛围预设', () => {
    expect(Object.keys(AMBIENT_PRESETS).sort()).toEqual(['abyss', 'crypt', 'forest', 'magma', 'rift']);
    expect(AMBIENT_PRESETS.forest.label).toBe('萤火虫');
    expect(AMBIENT_PRESETS.crypt.label).toBe('幽蓝鬼火');
    expect(AMBIENT_PRESETS.magma.label).toBe('熔岩火星');
    expect(AMBIENT_PRESETS.abyss.label).toBe('虚空星尘');
    expect(AMBIENT_PRESETS.rift.label).toBe('虚空星尘');
  });

  it('仅在五名英雄全部倒下时判定全队阵亡', () => {
    expect(isPartyWiped(createParty(0))).toBe(true);
    expect(isPartyWiped(createParty(1))).toBe(false);
  });

  it('退回上一关且第一关保持不变', () => {
    expect(getRetreatStageId('forest-1')).toBe('forest-1');
    expect(getRetreatStageId('crypt-4')).toBe('crypt-3');
    expect(getRetreatStageId('forest-boss')).toBe('forest-5');
  });
});
