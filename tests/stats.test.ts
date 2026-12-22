import { describe, expect, it } from 'vitest';
import { HEROES } from '@/data/heroes';
import { calculateDamageReduction, calculateHealing, calculateSkillDamage } from '@/engine/combatMath';
import { calculateCombatStats } from '@/engine/stats';
import type { EquipmentItem } from '@/types/game';

const weapon: EquipmentItem = { id: 'test-weapon', name: '测试重刃', rarity: 'legendary', slot: 'weapon', level: 10, icon: 'sword', affixes: [
  { id: 'damage-flat', name: '伤害', kind: 'primary', value: 40, unit: '', description: '+40 伤害' },
  { id: 'crit-chance', name: '暴击几率', kind: 'primary', value: 15, unit: '%', description: '+15% 暴击几率' },
  { id: 'elemental-fire', name: '火焰技能伤害', kind: 'primary', value: 20, unit: '%', description: '+20% 火焰技能伤害' },
] };

describe('英雄属性计算', () => {
  it('覆盖五位英雄并保持各自主属性差异', () => {
    const stats = HEROES.map((hero) => calculateCombatStats(hero, 1));
    expect(stats).toHaveLength(5);
    expect(new Set(stats.map((entry) => entry.damage)).size).toBeGreaterThan(1);
    expect(stats.every((entry) => entry.maxHp > 0 && entry.maxMp > 0 && entry.damage > 0)).toBe(true);
  });

  it('等级成长会提升生命、法力和伤害', () => {
    const hero = HEROES[0];
    const levelOne = calculateCombatStats(hero, 1);
    const levelTen = calculateCombatStats(hero, 10);
    expect(levelTen.level).toBe(10);
    expect(levelTen.damage).toBeGreaterThan(levelOne.damage);
    expect(levelTen.maxHp).toBeGreaterThan(levelOne.maxHp);
    expect(levelTen.maxMp).toBeGreaterThan(levelOne.maxMp);
  });

  it('装备词缀参与暴击、伤害和元素加成', () => {
    const hero = HEROES.find((entry) => entry.id === 'laopeng') ?? HEROES[0];
    const base = calculateCombatStats(hero, 1);
    const geared = calculateCombatStats(hero, 1, [weapon]);
    expect(geared.damage).toBeGreaterThan(base.damage);
    expect(geared.critChance).toBeGreaterThan(base.critChance);
    expect(geared.elementalBonus.fire).toBe(0.2);
  });

  it('暴击、元素伤害和减伤公式可复现', () => {
    const hero = HEROES.find((entry) => entry.id === 'laopeng') ?? HEROES[0];
    const attacker = calculateCombatStats(hero, 10, [weapon]);
    const skill = hero.skills[0];
    const normal = calculateSkillDamage(attacker, { armor: 0, allResist: 0 }, skill, () => 0.99);
    const critical = calculateSkillDamage(attacker, { armor: 0, allResist: 0 }, skill, () => 0);
    expect(critical.critical).toBe(true);
    expect(critical.amount).toBeGreaterThan(normal.amount);
    expect(calculateDamageReduction(320, 0, 'physical')).toBeCloseTo(0.5);
    expect(calculateDamageReduction(0, 320, 'fire')).toBeCloseTo(0.5);
  });

  it('治疗会记录溢出量', () => {
    const stats = calculateCombatStats(HEROES[3], 5);
    const result = calculateHealing(stats, stats.maxHp - 1, stats.maxHp, 3);
    expect(result.amount).toBe(1);
    expect(result.overflow).toBeGreaterThan(0);
  });
});
