import { describe, expect, it } from 'vitest';
import {
  ROGUELIKE_BLESSINGS,
  SHRINE_DEFS,
  aggregateBlessings,
  getStreakMultipliers,
  rollBlessingChoices,
} from '@/data/roguelike';

describe('M14 肉鸽三选一赐福、战场神殿与平滑连胜难度曲线', () => {
  it('每次正确抽取 3 张不重复的肉鸽赐福卡', () => {
    expect(ROGUELIKE_BLESSINGS.length).toBeGreaterThanOrEqual(12);
    const choices = rollBlessingChoices(['meteor-on-crit'], () => 0.25);
    expect(choices).toHaveLength(3);
    expect(new Set(choices.map((c) => c.id)).size).toBe(3);
    expect(choices.some((c) => c.id === 'meteor-on-crit')).toBe(false);
  });

  it('赐福叠加产生明确的局内构筑收益并受安全上限保护', () => {
    const agg = aggregateBlessings(['meteor-on-crit', 'execute-boom', 'overload-barrage', 'greed-pact', 'vampire-fang']);
    expect(agg.meteorOnCritChance).toBeGreaterThan(0);
    expect(agg.executeThreshold).toBeCloseTo(0.22);
    expect(agg.extraHits).toBe(1);
    expect(agg.incomingDamageMultiplier).toBeGreaterThan(1);
    expect(agg.lootMultiplier).toBeGreaterThan(1.5);
    expect(agg.enemyHpMultiplier).toBeGreaterThan(1);
    expect(agg.lifestealRate).toBeCloseTo(0.04);
  });

  it('连胜狂热难度曲线平滑增长且敌人攻击存在防秒杀软上限', () => {
    const s0 = getStreakMultipliers(0);
    const s3 = getStreakMultipliers(3);
    const s8 = getStreakMultipliers(8);
    const s20 = getStreakMultipliers(20);

    expect(s0.enemyHpMultiplier).toBe(1);
    expect(s3.lootMultiplier).toBeGreaterThan(s0.lootMultiplier);
    expect(s8.lootMultiplier).toBeLessThanOrEqual(3.0);
    expect(s8.enemyHpMultiplier).toBeGreaterThan(s3.enemyHpMultiplier);
    // 软上限确保高层连胜不会莫名被小怪一刀秒
    expect(s20.enemyAttackMultiplier).toBeCloseTo(1.65);
    expect(Object.keys(SHRINE_DEFS).sort()).toEqual(['conduit', 'frenzy', 'invuln']);
  });
});
