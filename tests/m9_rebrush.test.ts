import { describe, expect, it } from 'vitest';
import { calculateAttackSequence, applyGrievousWounds, calculateBossRegen } from '@/engine/combatMath';
import { buySetCrate, buyUniqueMysteryBox, blessItem, MERCHANT_COSTS } from '@/engine/merchant';
import { calculatePetAura, rollMutantPet } from '@/data/pets';
import { parseSave } from '@/engine/save';
import { HERO_BY_ID } from '@/data/heroes';

describe('M9 再刷一把机制', () => {
  it('计算攻击次数与连击触发', () => {
    expect(calculateAttackSequence({ extraHits: 2, comboChance: 1 }, () => 0).hits).toBe(4);
    expect(calculateAttackSequence({ extraHits: 0, comboChance: 0 }, () => 0.99).hits).toBe(1);
  });

  it('重伤将首领再生降低到至少五成', () => {
    expect(applyGrievousWounds(100, 0.5)).toBe(50);
    expect(calculateBossRegen(10000, 0.01, 1, 0)).toBe(100);
    expect(calculateBossRegen(10000, 0.01, 1, 0.5)).toBe(50);
  });

  it('秘商保证套装、独特装备与神赐词缀', () => {
    const wallet = { forgottenSouls: 100, gold: 20000 };
    const setPurchase = buySetCrate(wallet, 'laopeng', 70, () => 0);
    expect(setPurchase.wallet.forgottenSouls).toBe(100 - MERCHANT_COSTS.setCrate.souls);
    expect(setPurchase.result.rarity).toBe('set');
    expect(setPurchase.result.setId).toBe(HERO_BY_ID.laopeng.setId);
    const uniquePurchase = buyUniqueMysteryBox(wallet, 70, () => 0);
    expect(uniquePurchase.result.rarity).toBe('unique');
    const blessed = blessItem(wallet, setPurchase.result, () => 0);
    expect(blessed.result.affixes.some((affix) => affix.id === 'extra-hits')).toBe(true);
  });

  it('变异宝宝光环最多取两只并支持十成捕获测试', () => {
    const aura = calculatePetAura(['treasure-goblin-baby', 'berserk-wolf-baby', 'holy-slime-baby']);
    expect(aura.magicFind).toBe(25);
    expect(aura.comboChance).toBe(0.18);
    expect(rollMutantPet(() => 0)?.id).toBeTruthy();
    expect(rollMutantPet(() => 0.99)).toBeUndefined();
  });

  it('旧存档迁移策略与宠物字段', () => {
    const hero = HERO_BY_ID.yanxiong;
    const save = parseSave(JSON.stringify({ version: 3, savedAt: Date.now(), party: { yanxiong: { id: hero.id, level: 1, xp: 0, xpToNext: 100, hp: 1, maxHp: 1, mp: 1, maxMp: 1, ultimateEnergy: 0, alive: true, dps: 1, stats: hero.baseStats } }, bag: [], equipped: {}, currentChapter: 'forest', currentStageId: 'forest-1', riftFloor: 1, gold: 0, forgottenSouls: 0 }));
    expect(save.version).toBe(3);
    expect(save.ownedPetIds).toEqual([]);
    expect(save.activePetIds).toEqual([]);
    expect(save.strategies?.yanxiong).toBe('balanced');
  });
});
