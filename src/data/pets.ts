import type { PetAura } from '@/types/game';

export interface PetDefinition {
  id: string;
  name: string;
  description: string;
  aura: Partial<PetAura>;
}

export const PETS: PetDefinition[] = [
  { id: 'treasure-goblin-baby', name: '寻宝哥布林宝宝', description: '金光闪闪的寻宝宝宝。', aura: { magicFind: 25, goldFind: 25 } },
  { id: 'berserk-wolf-baby', name: '狂暴战狼宝宝', description: '每次攻击都有机会追加连击。', aura: { critDamage: 0.18, comboChance: 0.18 } },
  { id: 'holy-slime-baby', name: '圣光史莱姆宝宝', description: '波次结束时为全队恢复生命。', aura: { triumphHeal: 0.2 } },
  { id: 'abyss-eye-baby', name: '深渊魔眼宝宝', description: '让攻击更容易触发额外次数。', aura: { extraHitChance: 0.1 } },
  { id: 'lava-dragon-baby', name: '熔岩幼龙宝宝', description: '提升全队暴击伤害。', aura: { critDamage: 0.24 } },
  { id: 'ice-spirit-baby', name: '寒冰精灵宝宝', description: '敌人受到的治疗效果降低。', aura: { healReduction: 0.3 } },
  { id: 'thunder-mouse-baby', name: '雷鸣鼠宝宝', description: '提高连击触发率。', aura: { comboChance: 0.12 } },
  { id: 'forest-fairy-baby', name: '森语妖精宝宝', description: '提高凯旋续航。', aura: { triumphHeal: 0.12 } },
  { id: 'iron-tortoise-baby', name: '玄甲龟宝宝', description: '稳定吸引敌方注意。', aura: { extraHitChance: 0.04 } },
  { id: 'void-bat-baby', name: '虚空蝙蝠宝宝', description: '削弱首领再生。', aura: { healReduction: 0.22 } },
];

export const PET_BY_ID: Record<string, PetDefinition> = Object.fromEntries(PETS.map((pet) => [pet.id, pet]));

export const rollMutantPet = (random = Math.random): PetDefinition | undefined => {
  if (random() >= 0.1) return undefined;
  return PETS[Math.floor(random() * PETS.length)];
};

export const calculatePetAura = (activePetIds: string[]): PetAura => {
  const aura: PetAura = { magicFind: 0, goldFind: 0, critDamage: 0, comboChance: 0, extraHitChance: 0, triumphHeal: 0, healReduction: 0 };
  activePetIds.slice(0, 2).forEach((id) => {
    const pet = PET_BY_ID[id];
    if (!pet) return;
    (Object.keys(aura) as Array<keyof PetAura>).forEach((key) => { aura[key] += pet.aura[key] ?? 0; });
  });
  return aura;
};
