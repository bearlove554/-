import type { Affix, CombatStats, EquipmentItem, HeroConfig, SetBonus } from '@/types/game';

const affixTotal = (items: EquipmentItem[], id: string): number => items.flatMap((item) => item.affixes).filter((affix) => affix.id === id).reduce((sum, affix) => sum + affix.value, 0);
const hasAffix = (items: EquipmentItem[], id: string): boolean => items.some((item) => item.affixes.some((affix) => affix.id === id));

export const countSetPieces = (items: EquipmentItem[], setId: HeroConfig['setId']): number => items.filter((item) => item.setId === setId).length;

export const calculateCombatStats = (hero: HeroConfig, level: number, equipment: EquipmentItem[] = [], setBonuses: SetBonus[] = []): CombatStats => {
  const safeLevel = Math.max(1, Math.floor(level));
  const strength = hero.baseStats.strength + hero.growth.strength * (safeLevel - 1) + affixTotal(equipment, 'strength');
  const dexterity = hero.baseStats.dexterity + hero.growth.dexterity * (safeLevel - 1) + affixTotal(equipment, 'dexterity');
  const intelligence = hero.baseStats.intelligence + hero.growth.intelligence * (safeLevel - 1) + affixTotal(equipment, 'intelligence');
  const vitality = hero.baseStats.vitality + hero.growth.vitality * (safeLevel - 1) + affixTotal(equipment, 'vitality');
  const primary = hero.primaryAttribute === 'strength' ? strength : hero.primaryAttribute === 'dexterity' ? dexterity : intelligence;
  const setDamageMultiplier = 1 + setBonuses.reduce((sum, bonus) => sum + (bonus.damageMultiplier ?? 0), 0);
  const setAttackSpeedMultiplier = 1 + setBonuses.reduce((sum, bonus) => sum + (bonus.attackSpeedMultiplier ?? 0), 0);
  const elementalBonus: CombatStats['elementalBonus'] = {};
  for (const element of ['physical', 'fire', 'ice', 'lightning', 'holy', 'arcane', 'shadow', 'nature'] as const) {
    const value = affixTotal(equipment, 'elemental-' + element);
    if (value > 0) elementalBonus[element] = value / 100;
  }
  const critChance = Math.min(0.95, 0.05 + affixTotal(equipment, 'crit-chance') / 100);
  const critDamage = 1.5 + affixTotal(equipment, 'crit-damage') / 100;
  const maxHp = Math.round(260 + vitality * 18 + affixTotal(equipment, 'max-hp'));
  const maxMp = Math.round(110 + intelligence * 7 + affixTotal(equipment, 'max-mp'));
  return { level: safeLevel, primaryAttribute: hero.primaryAttribute, damage: Math.round((primary * 3.2 + strength * 0.35 + dexterity * 0.25 + intelligence * 0.25 + affixTotal(equipment, 'damage-flat')) * (1 + affixTotal(equipment, 'damage-percent') / 100) * setDamageMultiplier), maxHp, maxMp, armor: Math.round(strength * 2.2 + affixTotal(equipment, 'armor')), allResist: Math.round(intelligence * 1.4 + affixTotal(equipment, 'all-resist')), attackSpeed: Math.max(0.25, (0.72 + dexterity / 180 + affixTotal(equipment, 'attack-speed') / 100) * setAttackSpeedMultiplier), moveSpeed: Math.max(50, 100 + dexterity * 0.35 + affixTotal(equipment, 'move-speed')), critChance, critDamage, cooldownReduction: Math.min(0.75, affixTotal(equipment, 'cooldown-reduction') / 100), lifeOnHit: affixTotal(equipment, 'life-on-hit'), damageReduction: Math.min(0.85, setBonuses.reduce((sum, bonus) => sum + (bonus.damageReduction ?? 0), 0) + affixTotal(equipment, 'damage-reduction') / 100), elementalBonus, setDamageMultiplier, setAttackSpeedMultiplier };
};

export const summarizeAffixes = (items: EquipmentItem[]): Affix[] => items.flatMap((item) => item.affixes);
export const hasEquipmentAffix = hasAffix;
