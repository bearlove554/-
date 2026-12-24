import { POWER_BY_ID, SET_BY_ID } from '@/data/sets';
import type { Affix, CombatStats, CubeActive, EquipmentItem, HeroConfig, PetAura, SetBonus, SetId } from '@/types/game';
import type { ParagonData } from '@/types/game';
import { getSkillModifiers } from '@/data/skillTrees';
import { getUniqueModifiers } from '@/data/uniques';
import { buildCubeVirtualItems, getEnhanceMultiplier } from '@/engine/cubeAndForge';
import { aggregateSocketedGems } from '@/data/gems';
import type { CodexAura } from '@/engine/codexAura';

const affixTotal = (items: EquipmentItem[], id: string): number =>
  items.reduce(
    (sum, item) =>
      sum +
      item.affixes
        .filter((affix) => affix.id === id)
        .reduce((inner, affix) => inner + affix.value * getEnhanceMultiplier(item.enhanceLevel), 0),
    0,
  );
const hasAffix = (items: EquipmentItem[], id: string): boolean => items.some((item) => item.affixes.some((affix) => affix.id === id));

export const countSetPieces = (items: EquipmentItem[], setId: SetId): number => items.filter((item) => item.setId === setId).length;
export const getEffectiveSetPieceCount = (items: EquipmentItem[], setId: SetId, cubeActive?: CubeActive): number => {
  const combined = cubeActive ? [...items, ...buildCubeVirtualItems(cubeActive)] : items;
  return countSetPieces(items, setId) + (combined.some((item) => item.powerId === 'royal-grandeur') ? POWER_BY_ID['royal-grandeur'].setRequirementReduction ?? 0 : 0);
};
export const getActiveSetBonuses = (items: EquipmentItem[], setId: SetId, cubeActive?: CubeActive): SetBonus[] =>
  SET_BY_ID[setId].bonuses.filter((bonus) => getEffectiveSetPieceCount(items, setId, cubeActive) >= bonus.pieces);
export const getSkillTransformation = (items: EquipmentItem[], hero: HeroConfig, cubeActive?: CubeActive): string | undefined =>
  getActiveSetBonuses(items, hero.setId, cubeActive).filter((bonus) => bonus.skillTransform).at(-1)?.skillTransform;

export const calculateCombatStats = (
  hero: HeroConfig,
  level: number,
  equipment: EquipmentItem[] = [],
  suppliedBonuses: SetBonus[] = [],
  paragon?: ParagonData,
  allocatedSkills: string[] = [],
  petAura: Partial<PetAura> = {},
  cubeActive?: CubeActive,
  codexAura?: Partial<CodexAura>,
): CombatStats => {
  const safeLevel = Math.max(1, Math.floor(level));
  const combinedWithCube = cubeActive ? [...equipment, ...buildCubeVirtualItems(cubeActive)] : equipment;
  const gemBonus = aggregateSocketedGems(equipment.map((item) => item.gem));
  const setBonuses = suppliedBonuses.length > 0 ? suppliedBonuses : getActiveSetBonuses(equipment, hero.setId, cubeActive);
  const points = safeLevel >= 70 ? paragon?.allocations : undefined;
  const strength = hero.baseStats.strength + hero.growth.strength * (safeLevel - 1) + affixTotal(equipment, 'strength') + (hero.primaryAttribute === 'strength' ? (points?.primary ?? 0) * 5 : 0);
  const dexterity = hero.baseStats.dexterity + hero.growth.dexterity * (safeLevel - 1) + affixTotal(equipment, 'dexterity') + (hero.primaryAttribute === 'dexterity' ? (points?.primary ?? 0) * 5 : 0) + (points?.attackSpeed ?? 0) * 0.5;
  const intelligence = hero.baseStats.intelligence + hero.growth.intelligence * (safeLevel - 1) + affixTotal(equipment, 'intelligence') + (hero.primaryAttribute === 'intelligence' ? (points?.primary ?? 0) * 5 : 0);
  const vitality = hero.baseStats.vitality + hero.growth.vitality * (safeLevel - 1) + affixTotal(equipment, 'vitality');
  const primary = hero.primaryAttribute === 'strength' ? strength : hero.primaryAttribute === 'dexterity' ? dexterity : intelligence;
  const setDamageMultiplier = 1 + setBonuses.reduce((sum, bonus) => sum + (bonus.damageMultiplier ?? 0), 0);
  const setAttackSpeedMultiplier = 1 + setBonuses.reduce((sum, bonus) => sum + (bonus.attackSpeedMultiplier ?? 0), 0);
  const modifiers = getSkillModifiers(hero.id, allocatedSkills);
  const unique = getUniqueModifiers(combinedWithCube);
  const elementalBonus: CombatStats['elementalBonus'] = {};
  for (const element of ['physical', 'fire', 'ice', 'lightning', 'holy', 'arcane', 'shadow', 'nature'] as const) {
    const value = affixTotal(equipment, 'elemental-' + element);
    if (value > 0) elementalBonus[element] = value / 100;
  }
  const effectivePieces = getEffectiveSetPieceCount(equipment, hero.setId, cubeActive);
  const critChance = Math.min(0.95, 0.05 + affixTotal(equipment, 'crit-chance') / 100 + modifiers.crit + (hero.id === 'laosi' && effectivePieces >= 2 ? 0.25 : 0) + (points?.crit ?? 0) * 0.005 + (codexAura?.critChanceBonus ?? 0));
  const critDamage = 1.5 + affixTotal(equipment, 'crit-damage') / 100 + gemBonus.critDamagePct / 100 + (petAura.critDamage ?? 0);
  const maxHp = Math.round(260 + vitality * 18 + affixTotal(equipment, 'max-hp') + gemBonus.maxHp);
  const maxMp = Math.round(110 + intelligence * 7 + affixTotal(equipment, 'max-mp'));
  const extraHits = Math.floor(affixTotal(equipment, 'extra-hits'));
  const extraHitChance = Math.min(0.95, (petAura.extraHitChance ?? 0));
  const comboChance = Math.min(0.95, affixTotal(equipment, 'combo-chance') / 100 + (petAura.comboChance ?? 0));
  const healReduction = Math.min(0.9, affixTotal(equipment, 'heal-reduction') / 100 + (petAura.healReduction ?? 0));
  const triumphHeal = Math.min(1, affixTotal(equipment, 'triumph-heal') / 100 + (petAura.triumphHeal ?? 0));
  const aggroBonus = Math.min(1, affixTotal(equipment, 'aggro-bonus') / 100);
  const magicFind = Math.max(0, affixTotal(equipment, 'magic-find') / 100 + (petAura.magicFind ?? 0) / 100 + (codexAura?.magicFindBonus ?? 0));
  const goldFind = Math.max(0, affixTotal(equipment, 'gold-find') / 100 + (petAura.goldFind ?? 0) / 100 + (codexAura?.goldFindBonus ?? 0));
  const damage = Math.round((primary * 3.2 + strength * 0.35 + dexterity * 0.25 + intelligence * 0.25 + affixTotal(equipment, 'damage-flat') + gemBonus.damageFlat) * (1 + affixTotal(equipment, 'damage-percent') / 100 + affixTotal(equipment, 'skill-damage') / 100 + modifiers.damage + (codexAura?.damageBonus ?? 0)) * setDamageMultiplier * unique.damageMultiplier);
  return { level: safeLevel, primaryAttribute: hero.primaryAttribute, damage, maxHp: Math.round(maxHp * (1 + modifiers.health)), maxMp, armor: Math.round(strength * 2.2 + affixTotal(equipment, 'armor')), allResist: Math.round(intelligence * 1.4 + affixTotal(equipment, 'all-resist') + gemBonus.allResist + (points?.allResist ?? 0) * 5), attackSpeed: Math.max(0.25, (0.72 + dexterity / 180 + affixTotal(equipment, 'attack-speed') / 100 + (points?.attackSpeed ?? 0) * 0.005) * setAttackSpeedMultiplier), moveSpeed: Math.max(50, 100 + dexterity * 0.35 + affixTotal(equipment, 'move-speed')), critChance, critDamage, cooldownReduction: Math.min(0.75, affixTotal(equipment, 'cooldown-reduction') / 100 + gemBonus.cooldownPct / 100 + modifiers.cooldown + unique.cooldownReduction + (hero.id === 'laopeng' && effectivePieces >= 2 ? 0.12 : 0)), lifeOnHit: affixTotal(equipment, 'life-on-hit') + gemBonus.lifeOnHit, damageReduction: Math.min(0.85, setBonuses.reduce((sum, bonus) => sum + (bonus.damageReduction ?? 0), 0) + affixTotal(equipment, 'damage-reduction') / 100 + unique.damageReduction), elementalBonus, setDamageMultiplier, setAttackSpeedMultiplier, setPieces: effectivePieces, activeSetBonuses: setBonuses, shield: 0, paragonLevel: safeLevel >= 70 ? paragon?.level ?? 0 : 0, ultimateDamageMultiplier: unique.ultimateMultiplier, extraHits, extraHitChance, comboChance, healReduction, triumphHeal, aggroBonus, magicFind, goldFind };
};

export const calculateItemPower = (item: EquipmentItem): number =>
  Math.round(
    item.affixes.reduce(
      (sum, affix) => sum + affix.value * (affix.id === 'damage-percent' || affix.id === 'crit-chance' || affix.id === 'crit-damage' ? 4 : 1),
      item.level * 2 +
        (item.rarity === 'unique' ? 180 : item.rarity === 'set' ? 120 : item.rarity === 'legendary' ? 100 : item.rarity === 'rare' ? 40 : 0) +
        (item.quality === 'primal' ? 100 : item.quality === 'ancient' ? 50 : 0) +
        (item.gem ? item.gem.tier * 45 : 0),
    ) * getEnhanceMultiplier(item.enhanceLevel),
  );

export const summarizeAffixes = (items: EquipmentItem[]): Affix[] => items.flatMap((item) => item.affixes);
export const hasEquipmentAffix = hasAffix;
