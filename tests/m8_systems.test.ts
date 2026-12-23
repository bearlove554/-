import { describe, expect, it } from 'vitest';
import { HEROES } from '@/data/heroes';
import { ADVENTURE_STAGES, getSpecialUniqueDrop, getUniqueStageName } from '@/data/stages';
import { SKILL_TREES, autoAllocateSkills, canAllocateNode, createSkillTrees, getSkillModifiers, isSkillUnlocked, respecSkillTree } from '@/data/skillTrees';
import { UNIQUES, getUniqueModifiers } from '@/data/uniques';
import { rollEquipmentItem } from '@/engine/loot';
import { calculateCombatStats } from '@/engine/stats';

describe('M8 技能树与独特装备', () => {
  it('初始技能免费掌握，节点需满足等级、点数和前置条件', () => {
    const heroId = 'yanxiong';
    const starter = createSkillTrees()[heroId];
    expect(isSkillUnlocked(heroId, starter, 0)).toBe(true);
    expect(isSkillUnlocked(heroId, starter, 1)).toBe(false);
    const second = SKILL_TREES[heroId].find((node) => node.skillIndex === 1)!;
    expect(canAllocateNode(heroId, 2, starter, second.id)).toBe(false);
    expect(canAllocateNode(heroId, 3, starter, second.id)).toBe(true);
    const thirdSkill = SKILL_TREES[heroId].find((node) => node.skillIndex === 2)!;
    expect(canAllocateNode(heroId, 6, starter, thirdSkill.id)).toBe(false);
  });

  it('自动加点按前置推进，免费洗点回到初始技能', () => {
    for (const hero of HEROES) {
      const allocated = autoAllocateSkills(hero.id, 20);
      expect(isSkillUnlocked(hero.id, allocated, 3)).toBe(true);
      expect(respecSkillTree(hero.id)).toEqual([hero.id + '-skill-0']);
    }
  });

  it('符文加点会改变战斗属性', () => {
    const heroId = 'yanxiong';
    const rune = SKILL_TREES[heroId].find((node) => node.id === heroId + '-rune-0-0')!;
    const base = calculateCombatStats(HEROES.find((hero) => hero.id === heroId)!, 3);
    const modified = calculateCombatStats(HEROES.find((hero) => hero.id === heroId)!, 3, [], [], undefined, [heroId + '-skill-0', rune.id]);
    expect(getSkillModifiers(heroId, [rune.id]).damage).toBeGreaterThan(0);
    expect(modified.damage).toBeGreaterThan(base.damage);
  });

  it('八件独特装备均有地图归属，独行侠之戒强化非套装散件', () => {
    expect(UNIQUES).toHaveLength(8);
    const ring = rollEquipmentItem(10, 'unique', () => 0, undefined, 'lone-wolf-ring');
    const legendary = rollEquipmentItem(10, 'legendary', () => 0.34);
    const modifiers = getUniqueModifiers([ring, legendary]);
    expect(modifiers.loneWolfPieces).toBe(2);
    expect(modifiers.damageMultiplier).toBe(1.8);
    expect(modifiers.damageReduction).toBeCloseTo(.1);
    for (const unique of UNIQUES) expect(getUniqueStageName(unique.id)).not.toBe('未发现');
  });

  it('特殊地图只从本地图独特表抽取专属装备', () => {
    const special = ADVENTURE_STAGES.filter((stage) => stage.isSpecial);
    expect(special.length).toBeGreaterThanOrEqual(4);
    for (const stage of special) { const uniqueId = getSpecialUniqueDrop(stage, () => 0); expect(uniqueId).toBeDefined(); expect(stage.exclusiveUniqueIds).toContain(uniqueId); }
    expect(getSpecialUniqueDrop(ADVENTURE_STAGES[0], () => 0)).toBeUndefined();
  });

  it('所有随机装备名称都不暴露英文槽位或稀有度标识', () => {
    const forbidden = /shoulders|rare|common|magic|ring1|ring2|legendary|unique|helm|gloves|boots/i;
    const rarities = ['common', 'magic', 'rare', 'legendary', 'set'] as const;
    let seed = 37;
    const random = (): number => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (const rarity of rarities) for (let index = 0; index < 100; index += 1) expect(rollEquipmentItem(30, rarity, random).name).not.toMatch(forbidden);
  });
});
