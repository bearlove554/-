import { getActiveSetBonuses, getEffectiveSetPieceCount, getSkillTransformation } from '@/engine/stats';
import { HERO_BY_ID } from '@/data/heroes';
import type { CombatStats, ElementType, EquipmentItem, HeroId, MonsterDef, SkillDef } from '@/types/game';

export interface DamageResult { amount: number; rawAmount: number; critical: boolean; element: ElementType; reduction: number; }
export interface HealResult { amount: number; overflow: number; }
export interface AttackSequence { hits: number; comboTriggered: boolean; }

export const calculateAttackSequence = (stats: Pick<CombatStats, 'extraHits' | 'comboChance'> & Partial<Pick<CombatStats, 'extraHitChance'>>, random = Math.random): AttackSequence => {
  const comboTriggered = random() < Math.min(1, Math.max(0, stats.comboChance));
  const petExtraHit = random() < Math.min(1, Math.max(0, stats.extraHitChance ?? 0));
  return { hits: Math.max(1, 1 + Math.max(0, Math.floor(stats.extraHits)) + (comboTriggered || petExtraHit ? 1 : 0)), comboTriggered: comboTriggered || petExtraHit };
};

export const applyGrievousWounds = (healing: number, healReduction = 0): number => Math.max(0, Math.round(healing * (1 - Math.min(0.9, Math.max(0, healReduction)))));
export const calculateBossRegen = (maxHp: number, regenPerSecond: number, elapsedSeconds: number, healReduction = 0): number => applyGrievousWounds(maxHp * regenPerSecond * elapsedSeconds, healReduction);
export const calculateTriumphHeal = (maxHp: number, triumphHeal: number): number => Math.max(0, Math.round(maxHp * Math.min(1, Math.max(0, triumphHeal))));

export const calculateDamageReduction = (armor: number, allResist: number, element: ElementType): number => Math.min(0.85, Math.max(0, (element === 'physical' ? armor : allResist) / ((element === 'physical' ? armor : allResist) + 320)));
export const rollCritical = (critChance: number, random = Math.random): boolean => random() < Math.min(1, Math.max(0, critChance));
export const calculateSkillDamage = (attacker: CombatStats, defender: Pick<MonsterDef, 'armor' | 'allResist'>, skill: SkillDef, random = Math.random): DamageResult => { const critical = rollCritical(attacker.critChance, random); const elemental = attacker.elementalBonus[skill.element] ?? 0; const rawAmount = attacker.damage * skill.coefficient * (1 + elemental); const critAmount = critical ? rawAmount * attacker.critDamage : rawAmount; const reduction = calculateDamageReduction(defender.armor, defender.allResist, skill.element); return { amount: Math.max(1, Math.round(critAmount * (1 - reduction))), rawAmount: Math.round(rawAmount), critical, element: skill.element, reduction }; };
export const calculateBasicDamage = (attacker: CombatStats, defender: Pick<MonsterDef, 'armor' | 'allResist'>, element: ElementType = 'physical', random = Math.random): DamageResult => calculateSkillDamage(attacker, defender, { id: 'basic', name: '基础攻击', description: '', element, targetMode: 'single-enemy', coefficient: 1, cooldown: 0, resourceCost: 0, effectId: 'impacts/hit-spark' }, random);
export const calculateIncomingDamage = (attack: number, defender: CombatStats, element: ElementType = 'physical'): number => Math.max(1, Math.round(attack * (1 - calculateDamageReduction(defender.armor, defender.allResist, element)) * (1 - defender.damageReduction)));
export const calculateHealing = (caster: CombatStats, targetCurrentHp: number, targetMaxHp: number, multiplier: number): HealResult => { const raw = Math.max(0, caster.damage * multiplier + caster.maxHp * 0.08); const amount = Math.min(Math.round(raw), Math.max(0, targetMaxHp - targetCurrentHp)); return { amount, overflow: Math.max(0, Math.round(raw) - amount) }; };
export const calculateShield = (caster: CombatStats, multiplier: number): number => Math.round(caster.maxHp * multiplier + caster.damage * 0.5);
export const applyDamage = (currentHp: number, damage: number): number => Math.max(0, currentHp - Math.max(0, Math.round(damage)));
export const applyHealing = (currentHp: number, maxHp: number, healing: number): number => Math.min(maxHp, currentHp + Math.max(0, Math.round(healing)));

export const getSetTransformation = (heroId: HeroId, equipment: EquipmentItem[]): string | undefined => getSkillTransformation(equipment, HERO_BY_ID[heroId]);

export const calculateTransformedSkillDamage = (heroId: HeroId, equipment: EquipmentItem[], attacker: CombatStats, defender: Pick<MonsterDef, 'armor' | 'allResist'>, skill: SkillDef, random = Math.random, modifiers: { damage?: number; ultimate?: boolean } = {}): DamageResult => {
  const result = calculateSkillDamage(attacker, defender, skill, random);
  const pieces = getEffectiveSetPieceCount(equipment, HERO_BY_ID[heroId].setId);
  const multiplier = (pieces >= 6 ? 1.35 : pieces >= 4 ? 1.15 : pieces >= 2 ? 1.08 : 1) * (1 + (modifiers.damage ?? 0)) * (modifiers.ultimate ? attacker.ultimateDamageMultiplier ?? 1 : 1);
  return { ...result, amount: Math.max(1, Math.round(result.amount * multiplier)), rawAmount: Math.round(result.rawAmount * multiplier) };
};

export const calculateHolyOverflowSmite = (caster: CombatStats, overflow: number, defender: Pick<MonsterDef, 'armor' | 'allResist'>, random = Math.random): DamageResult => {
  const raw = Math.max(0, overflow);
  const reduction = calculateDamageReduction(defender.armor, defender.allResist, 'holy');
  const critical = rollCritical(caster.critChance, random);
  const amount = raw * (critical ? caster.critDamage : 1) * (1 - reduction);
  return { amount: Math.max(0, Math.round(amount)), rawAmount: Math.round(raw), critical, element: 'holy', reduction };
};

export const getSetCombatTags = (heroId: HeroId, equipment: EquipmentItem[]): string[] => getActiveSetBonuses(equipment, HERO_BY_ID[heroId].setId).map((bonus) => bonus.effectId ?? bonus.description);
