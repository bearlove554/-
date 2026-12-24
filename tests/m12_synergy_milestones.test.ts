import { describe, expect, it } from 'vitest';
import {
  BEAR_PENG_DAMAGE_BONUS,
  BEAR_PENG_WINDOW_MS,
  ROOKIE_MAX_STACKS,
  SQUAD_SYNERGIES,
  incrementSynergyCount,
  isBearPengWindowActive,
  nextRookieSynergyStacks,
} from '@/data/synergies';
import { EXPEDITION_MILESTONES, claimMilestoneOnce, evaluateMilestones, type MilestoneState } from '@/data/milestones';
import { HEROES, HERO_BY_ID } from '@/data/heroes';
import { calculateCombatStats } from '@/engine/stats';
import { createSkillTrees } from '@/data/skillTrees';
import type { HeroId, HeroRuntime } from '@/types/game';

const buildMilestoneState = (): MilestoneState => {
  const party = Object.fromEntries(
    HEROES.map((hero) => {
      const stats = calculateCombatStats(hero, 1);
      return [
        hero.id,
        {
          id: hero.id,
          level: 1,
          xp: 0,
          xpToNext: 100,
          hp: stats.maxHp,
          maxHp: stats.maxHp,
          mp: stats.maxMp,
          maxMp: stats.maxMp,
          ultimateEnergy: 0,
          alive: true,
          dps: Math.round(stats.damage * stats.attackSpeed),
          stats,
        } satisfies HeroRuntime,
      ];
    }),
  ) as Record<HeroId, HeroRuntime>;

  return {
    party,
    equipped: { yanxiong: {}, laopeng: {}, laosi: {}, xiaoshuo: {}, wangmengxin: {} },
    skillTrees: createSkillTrees(),
    currentChapter: 'forest',
    ownedPetIds: [],
    riftUnlockedTier: 1,
  };
};

describe('M12 五雄羁绊连携与远征里程碑', () => {
  it('熊彭联动 4 秒窗口判定与增伤倍率正确', () => {
    expect(SQUAD_SYNERGIES).toHaveLength(3);
    expect(BEAR_PENG_DAMAGE_BONUS).toBe(0.3);
    expect(isBearPengWindowActive(1000, 1000)).toBe(true);
    expect(isBearPengWindowActive(1000, 1000 + BEAR_PENG_WINDOW_MS - 1)).toBe(true);
    expect(isBearPengWindowActive(1000, 1000 + BEAR_PENG_WINDOW_MS)).toBe(false);
    expect(isBearPengWindowActive(undefined, 2000)).toBe(false);
  });

  it('大哥带飞叠满 4 层触发镜像轰炸并清空层数', () => {
    let stacks = 0;
    for (let i = 1; i < ROOKIE_MAX_STACKS; i += 1) {
      const step = nextRookieSynergyStacks(stacks);
      expect(step.triggered).toBe(false);
      expect(step.stacks).toBe(i);
      stacks = step.stacks;
    }
    const burst = nextRookieSynergyStacks(stacks);
    expect(burst.triggered).toBe(true);
    expect(burst.stacks).toBe(0);

    const counts = incrementSynergyCount({ 'bear-peng': 0, 'si-shuo': 0, 'brothers-rookie': 0 }, 'brothers-rookie');
    expect(counts['brothers-rookie']).toBe(1);
  });

  it('远征里程碑进度评估与幂等领取正确', () => {
    expect(EXPEDITION_MILESTONES).toHaveLength(6);
    const state = buildMilestoneState();
    const initial = evaluateMilestones(state, []);
    expect(initial.every((entry) => !entry.complete)).toBe(true);

    // 升级到 Lv.2 并点亮 1 个新技能节点
    state.party.yanxiong = { ...state.party.yanxiong, level: 2, stats: calculateCombatStats(HERO_BY_ID.yanxiong, 2) };
    state.skillTrees.yanxiong = [...state.skillTrees.yanxiong, 'yanxiong-passive-1'];
    state.currentChapter = 'crypt';
    state.ownedPetIds = ['pet-goblin'];
    state.riftUnlockedTier = 3;

    const progressed = evaluateMilestones(state, []);
    expect(progressed.find((m) => m.milestone.id === 'ms-level-2')?.complete).toBe(true);
    expect(progressed.find((m) => m.milestone.id === 'ms-skill-node')?.complete).toBe(true);
    expect(progressed.find((m) => m.milestone.id === 'ms-chapter-2')?.complete).toBe(true);
    expect(progressed.find((m) => m.milestone.id === 'ms-capture-pet')?.complete).toBe(true);
    expect(progressed.find((m) => m.milestone.id === 'ms-rift-3')?.complete).toBe(true);

    const once = claimMilestoneOnce([], 'ms-level-2', true);
    expect(once).toEqual(['ms-level-2']);
    const twice = claimMilestoneOnce(once, 'ms-level-2', true);
    expect(twice).toEqual(['ms-level-2']);
  });
});
