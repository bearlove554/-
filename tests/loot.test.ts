import { describe, expect, it } from 'vitest';
import { rollEquipmentItem, rollLootDrop, salvageItem, autoSalvage, enchantAffix, chooseEnchantCandidate } from '@/engine/loot';

describe('M3/M4 掉落与附魔系统', () => {
  it('支持五种稀有度与远古/太古品质边界', () => {
    const rarities = ['common', 'magic', 'rare', 'legendary', 'set'] as const;
    rarities.forEach((rarity) => {
      const item = rollEquipmentItem(100, rarity, () => 0);
      expect(item.rarity).toBe(rarity);
      expect(item.quality).toBe(rarity === 'legendary' || rarity === 'set' ? 'primal' : 'normal');
      expect(item.affixes.length).toBeGreaterThan(0);
      expect(['none', 'set', 'primal', 'legendary']).toContain(item.beam);
    });
  });

  it('高层掉落携带传奇/套装光柱元数据并支持智能主属性偏向', () => {
    const item = rollLootDrop('rift-guardian', 80, 500, 'intelligence', () => 0.99);
    let calls = 0;
    const smartItem = rollEquipmentItem(80, 'legendary', () => [0.7, 0.99, 0.99][calls++] ?? 0.1, 'intelligence');
    expect(['legendary', 'set']).toContain(item.rarity);
    expect(['legendary', 'set', 'primal']).toContain(item.beam);
    expect(smartItem.slot).toBe('offhand');
    expect(smartItem.affixes.some((affix) => affix.id === 'intelligence')).toBe(true);
  });

  it('分解白蓝黄并保留传奇和套装', () => {
    const items = (['common', 'magic', 'rare', 'legendary', 'set'] as const).map((rarity, index) => ({ ...rollEquipmentItem(20, rarity, () => 0.4), id: String(index) }));
    const result = autoSalvage(items);
    expect(result.salvaged).toHaveLength(3);
    expect(result.kept.map((item) => item.rarity)).toEqual(['legendary', 'set']);
    expect(result.materials.reusableParts).toBeGreaterThan(0);
    expect(result.gold).toBeGreaterThan(0);
  });

  it('附魔只允许锁定一个词缀并可选择三候选之一', () => {
    const item = rollEquipmentItem(70, 'legendary', () => 0.4);
    const preview = enchantAffix(item, 0, () => 0.2);
    expect(preview.item.enchantedAffixIndex).toBe(0);
    expect(preview.candidates).toHaveLength(3);
    expect(() => enchantAffix(preview.item, 1, () => 0.2)).toThrow('只能锁定');
    const changed = chooseEnchantCandidate(preview.item, 0, preview.candidates[1]);
    expect(changed.affixes[0]).toEqual(preview.candidates[1]);
    expect(changed.enchantedAffixIndex).toBe(0);
  });

  it('分解远古与太古会提高材料收益', () => {
    const normal = rollEquipmentItem(70, 'legendary', () => 0.4);
    const primal = rollEquipmentItem(100, 'legendary', () => 0);
    expect(salvageItem(primal).materials.forgottenSouls).toBeGreaterThan(salvageItem(normal).materials.forgottenSouls);
  });
});
