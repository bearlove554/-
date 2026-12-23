import type { EquipmentItem, EquipSlot, HeroId } from '@/types/game';

export interface UniqueDefinition { id: string; name: string; slot: EquipSlot; heroId?: HeroId; description: string; }
export const UNIQUES: UniqueDefinition[] = [
  { id: 'bear-earth-boots', name: '熊王碎地靴', slot: 'boots', heroId: 'yanxiong', description: '受击或嘲讽时触发裂地震荡波，造成180%攻击力范围物理伤害。' },
  { id: 'tri-element-cube', name: '三元素魔方', slot: 'offhand', heroId: 'laopeng', description: '每释放3次技能，免费向全场释放冰火雷风暴，每种元素造成100%攻击力伤害。' },
  { id: 'perpetual-turret', name: '永动机关匣', slot: 'belt', heroId: 'laosi', description: '箭塔上限+2；箭塔攻击有30%概率额外发射150%攻击力追踪爆裂箭。' },
  { id: 'backlight-chalice', name: '逆光圣杯', slot: 'offhand', heroId: 'xiaoshuo', description: '护盾持续期间全队暴击率+20%；护盾结束或破碎时爆发180%攻击力圣光新星。' },
  { id: 'rookie-cheatsheet', name: '萌新作弊小抄', slot: 'amulet', heroId: 'wangmengxin', description: '每次击杀寻魔率+2%，上限100%；召唤史莱姆有35%概率进化为双倍体格与伤害的黄金巨型史莱姆。' },
  { id: 'lone-wolf-ring', name: '独行侠之戒', slot: 'ring1', description: '每穿戴1件非套装传奇或独特装备，全伤害+40%，受到伤害-5%。同名效果不叠加。' },
  { id: 'goblin-greed', name: '哥布林贪婪护腕', slot: 'gloves', description: '金币获取+80%；每拾取装备回复全队8%最大生命。' },
  { id: 'void-crown', name: '虚空裂隙王冠', slot: 'helm', description: '全技能冷却缩减+15%，终极技能伤害+65%。' },
];
export const UNIQUE_BY_ID = Object.fromEntries(UNIQUES.map((entry) => [entry.id, entry])) as Record<string, UniqueDefinition>;
export const hasUnique = (equipment: EquipmentItem[], uniqueId: string): boolean => equipment.some((item) => item.rarity === 'unique' && item.uniqueId === uniqueId);
export const getUniqueModifiers = (equipment: EquipmentItem[]) => {
  const loneWolfPieces = hasUnique(equipment, 'lone-wolf-ring') ? equipment.filter((item) => !item.setId && (item.rarity === 'legendary' || item.rarity === 'unique')).length : 0;
  return { loneWolfPieces, damageMultiplier: 1 + .4 * loneWolfPieces, damageReduction: .05 * loneWolfPieces, cooldownReduction: hasUnique(equipment, 'void-crown') ? .15 : 0, ultimateMultiplier: hasUnique(equipment, 'void-crown') ? 1.65 : 1, turretCap: hasUnique(equipment, 'perpetual-turret') ? 2 : 0, goldMultiplier: hasUnique(equipment, 'goblin-greed') ? 1.8 : 1 };
};
