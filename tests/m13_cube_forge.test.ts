import { describe, expect, it } from 'vitest';
import { HERO_BY_ID } from '@/data/heroes';
import {
  CUBE_EXTRACT_COST,
  MAX_ENHANCE_LEVEL,
  enhanceEquipmentItem,
  getCubeSlotForEquipSlot,
  getEnhanceCost,
  getEnhanceMultiplier,
  getExtractablePower,
} from '@/engine/cubeAndForge';
import { calculateCombatStats, calculateItemPower, getEffectiveSetPieceCount } from '@/engine/stats';
import type { EquipmentItem } from '@/types/game';

const sampleSword: EquipmentItem = {
  id: 'sword-1',
  name: '狂熊巨刃',
  rarity: 'legendary',
  slot: 'weapon',
  level: 20,
  icon: '⚔',
  affixes: [{ id: 'strength', kind: 'primary', name: '力量', value: 100, unit: 'flat', description: '力量 +100' }],
  powerId: 'royal-grandeur',
};

describe('M13 卡奈魔盒萃取与铁匠强化', () => {
  it('正确映射魔盒槽位与提取传奇/独特威能', () => {
    expect(getCubeSlotForEquipSlot('weapon')).toBe('weapon');
    expect(getCubeSlotForEquipSlot('chest')).toBe('armor');
    expect(getCubeSlotForEquipSlot('ring1')).toBe('jewelry');
    expect(CUBE_EXTRACT_COST.souls).toBeGreaterThan(0);

    const extracted = getExtractablePower(sampleSword);
    expect(extracted?.id).toBe('royal-grandeur');
  });

  it('卡奈魔盒装配皇家华戒与虚空裂隙王冠可实时生效', () => {
    const oneSetPiece: EquipmentItem = {
      id: 'set-1',
      name: '震岳战熊·冠',
      rarity: 'set',
      slot: 'helm',
      level: 30,
      icon: '✦',
      affixes: [],
      setId: 'earthshaker-bear',
    };
    expect(getEffectiveSetPieceCount([oneSetPiece], 'earthshaker-bear')).toBe(1);
    expect(getEffectiveSetPieceCount([oneSetPiece], 'earthshaker-bear', { jewelry: 'royal-grandeur' })).toBe(2);

    const base = calculateCombatStats(HERO_BY_ID.laopeng, 30, []);
    const withCube = calculateCombatStats(HERO_BY_ID.laopeng, 30, [], [], undefined, [], {}, { armor: 'void-crown' });
    expect(withCube.cooldownReduction).toBeGreaterThan(base.cooldownReduction);
    expect(withCube.ultimateDamageMultiplier).toBeGreaterThan(1);
  });

  it('铁匠强化 +1~+15 按比例放大装备属性与战力并封顶', () => {
    expect(getEnhanceMultiplier(0)).toBe(1);
    expect(getEnhanceMultiplier(10)).toBeCloseTo(1.8);
    expect(getEnhanceMultiplier(99)).toBeCloseTo(1 + MAX_ENHANCE_LEVEL * 0.08);
    expect(getEnhanceCost(0).gold).toBeGreaterThan(0);
    expect(getEnhanceCost(12).souls).toBeGreaterThan(0);

    const baseStats = calculateCombatStats(HERO_BY_ID.yanxiong, 20, [sampleSword]);
    let enhanced = sampleSword;
    for (let i = 0; i < 10; i += 1) enhanced = enhanceEquipmentItem(enhanced);
    expect(enhanced.enhanceLevel).toBe(10);

    const boostedStats = calculateCombatStats(HERO_BY_ID.yanxiong, 20, [enhanced]);
    expect(boostedStats.damage).toBeGreaterThan(baseStats.damage);
    expect(calculateItemPower(enhanced)).toBeGreaterThan(calculateItemPower(sampleSword));
  });
});
