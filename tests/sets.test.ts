import { describe, expect, it } from 'vitest';
import { HEROES } from '@/data/heroes';
import { SET_DEFINITIONS } from '@/data/sets';
import { calculateCombatStats, getActiveSetBonuses, getEffectiveSetPieceCount, getSkillTransformation } from '@/engine/stats';
import { calculateTransformedSkillDamage } from '@/engine/combatMath';
import type { EquipmentItem } from '@/types/game';

const setItems = (setId: EquipmentItem['setId'], count: number, powerId?: string): EquipmentItem[] => Array.from({ length: count }, (_, index) => ({ id: `${setId}-${index}`, name: '套装测试', rarity: 'set', quality: 'normal', slot: (['helm', 'shoulders', 'chest', 'gloves', 'belt', 'pants'] as const)[index], level: 70, icon: 'set', affixes: [], setId, powerId }));

describe('五职业套装变形', () => {
  it('每套都拥有可验证的2/4/6件阈值', () => {
    SET_DEFINITIONS.forEach((set) => {
      const two = setItems(set.id, 2);
      const four = setItems(set.id, 4);
      const six = setItems(set.id, 6);
      expect(getActiveSetBonuses(two, set.id)).toHaveLength(1);
      expect(getActiveSetBonuses(four, set.id)).toHaveLength(2);
      expect(getActiveSetBonuses(six, set.id)).toHaveLength(3);
      expect(getSkillTransformation(six, HEROES.find((hero) => hero.id === set.heroId)!)).toBe(set.bonuses[2].skillTransform);
    });
  });

  it('皇家华戒减少一件需求但最低仍为2件', () => {
    const set = SET_DEFINITIONS[0];
    expect(getEffectiveSetPieceCount(setItems(set.id, 1, 'royal-grandeur'), set.id)).toBe(2);
    expect(getActiveSetBonuses(setItems(set.id, 1, 'royal-grandeur'), set.id)).toHaveLength(1);
  });

  it('五位英雄装备六件套后面板与转化伤害均生效', () => {
    SET_DEFINITIONS.forEach((set) => {
      const hero = HEROES.find((entry) => entry.id === set.heroId)!;
      const equipment = setItems(set.id, 6);
      const stats = calculateCombatStats(hero, 30, equipment);
      const result = calculateTransformedSkillDamage(hero.id, equipment, stats, { armor: 0, allResist: 0 }, hero.skills[1], () => 0.99);
      expect(stats.setPieces).toBe(6);
      expect(stats.activeSetBonuses).toHaveLength(3);
      expect(result.amount).toBeGreaterThan(0);
    });
  });
});
