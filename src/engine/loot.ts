import { AFFIXES, getAffixDefinition, getAffixRollCap, getSlotName, PRIMARY_AFFIXES, SECONDARY_AFFIXES } from '@/data/affixes';
import { LEGENDARY_POWERS, SET_DEFINITIONS } from '@/data/sets';
import { UNIQUES } from '@/data/uniques';
import type { Affix, EquipmentItem, EquipSlot, HeroId, ItemQuality, ItemRarity, PrimaryAttribute, SalvageMaterials } from '@/types/game';

export type MonsterTier = 'normal' | 'champion' | 'elite' | 'boss' | 'rift-guardian' | string;
export interface LootDrop extends EquipmentItem { beam: 'none' | 'legendary' | 'set' | 'primal' | 'unique'; }
export interface SalvageResult { materials: SalvageMaterials; gold: number; }
export interface AutoSalvageResult extends SalvageResult { kept: EquipmentItem[]; salvaged: EquipmentItem[]; }
export interface EnchantResult { item: EquipmentItem; candidates: Affix[]; affixIndex: number; }

const SLOTS: EquipSlot[] = ['helm', 'shoulders', 'chest', 'gloves', 'belt', 'pants', 'boots', 'weapon', 'offhand', 'amulet', 'ring1', 'ring2'];
const NAMES: Record<EquipSlot, string> = { helm: '头盔', shoulders: '肩甲', chest: '胸甲', gloves: '手套', belt: '腰带', pants: '腿甲', boots: '战靴', weapon: '武器', offhand: '副手', amulet: '护符', ring1: '戒指', ring2: '戒指' };
const qualityOf = (item: EquipmentItem): ItemQuality => item.quality ?? (item.primal ? 'primal' : item.ancient ? 'ancient' : 'normal');
const id = (random: () => number): string => `item-${Date.now()}-${Math.floor(random() * 1e6)}`;
const PREFIXES = ['精钢', '噬魂', '星辉', '暗影', '远古', '寒霜', '烈焰', '秘银', '荒野', '圣耀'];

const chooseRarity = (tier: MonsterTier, magicFind: number, random: () => number): ItemRarity => {
  const bonus = tier === 'rift-guardian' ? 0.22 : tier === 'boss' ? 0.16 : tier === 'elite' ? 0.1 : tier === 'champion' ? 0.04 : 0;
  const roll = random() + Math.min(0.18, magicFind / 1000) + bonus;
  return roll > 1.12 ? 'set' : roll > 0.84 ? 'legendary' : roll > 0.52 ? 'rare' : roll > 0.24 ? 'magic' : 'common';
};

const chooseQuality = (level: number, tier: MonsterTier, random: () => number): ItemQuality => {
  const ancient = Math.min(0.24, 0.01 + Math.max(0, level - 50) * 0.0012 + (tier === 'rift-guardian' ? 0.08 : tier === 'boss' ? 0.04 : 0));
  const primal = Math.min(0.035, level >= 70 ? 0.005 + (level - 70) * 0.0004 : 0);
  if (random() < primal) return 'primal';
  if (random() < ancient) return 'ancient';
  return 'normal';
};

const rollAffix = (affixId: string, quality: ItemQuality, random: () => number, forced?: number): Affix => {
  const definition = getAffixDefinition(affixId);
  const max = getAffixRollCap(definition, quality);
  const value = forced ?? (quality === 'primal' ? max : Math.round(definition.min + random() * (max - definition.min)));
  return { id: definition.id, name: definition.name, kind: definition.kind, value, unit: definition.unit, description: `+${value}${definition.unit}${definition.name}` };
};

const rollAffixes = (slot: EquipSlot, rarity: ItemRarity, quality: ItemQuality, focus: HeroId | PrimaryAttribute | undefined, random: () => number): Affix[] => {
  const count = rarity === 'common' ? 1 : rarity === 'magic' ? 2 : rarity === 'rare' ? 4 : 5;
  const result: Affix[] = [];
  const attribute = focus === 'strength' || focus === 'dexterity' || focus === 'intelligence' ? focus : undefined;
  const focused = attribute ? AFFIXES.find((entry) => entry.kind === 'primary' && entry.slots.includes(slot) && entry.smartAttributes?.includes(attribute)) : undefined;
  if (focused) result.push(rollAffix(focused.id, quality, random));
  while (result.length < count) {
    const kind = result.length < Math.min(3, count) ? 'primary' : 'secondary';
    const pool = AFFIXES.filter((entry) => entry.kind === kind && entry.slots.includes(slot) && !result.some((current) => current.id === entry.id));
    if (pool.length === 0) break;
    let definition = pool[Math.floor(random() * pool.length)];
    const focused = attribute ? pool.filter((entry) => entry.smartAttributes?.includes(attribute)) : [];
    if (focused.length > 0 && random() < 0.7) definition = focused[Math.floor(random() * focused.length)];
    result.push(rollAffix(definition.id, quality, random));
  }
  return result;
};

export const rollEquipmentItem = (level: number, rarity: ItemRarity = 'legendary', random = Math.random, focus?: HeroId | PrimaryAttribute, uniqueId?: string): LootDrop => {
  if (rarity === 'unique') {
    const unique = uniqueId ? UNIQUES.find((entry) => entry.id === uniqueId) : UNIQUES[Math.floor(random() * UNIQUES.length)];
    if (!unique) throw new Error('未知的独特装备。');
    return { id: id(random), name: unique.name, rarity, uniqueId: unique.id, slot: unique.id === 'lone-wolf-ring' && random() < .5 ? 'ring2' : unique.slot, level: Math.max(1, Math.floor(level)), icon: unique.slot, affixes: rollAffixes(unique.slot, 'legendary', 'normal', focus, random), legendaryPower: unique.description, powerId: unique.id, beam: 'unique' };
  }
  const slot = SLOTS[Math.floor(random() * SLOTS.length)];
  const quality = rarity === 'legendary' || rarity === 'set' ? chooseQuality(level, level >= 70 ? 'rift-guardian' : 'elite', random) : 'normal';
  const set = rarity === 'set' ? SET_DEFINITIONS[Math.floor(random() * SET_DEFINITIONS.length)] : undefined;
  const power = rarity === 'legendary' ? LEGENDARY_POWERS[Math.floor(random() * LEGENDARY_POWERS.length)] : undefined;
  const name = `${quality === 'primal' ? '太古' : quality === 'ancient' ? '远古' : ''}${set?.name ?? power?.name ?? PREFIXES[Math.floor(random() * PREFIXES.length)]}${set ? '' : NAMES[slot]}`;
  return { id: id(random), name, rarity, quality, slot, level: Math.max(1, Math.floor(level)), icon: slot, affixes: rollAffixes(slot, rarity, quality, focus, random), setId: set?.id, setName: set?.name, legendaryPower: power?.description, powerId: power?.id, ancient: quality === 'ancient', primal: quality === 'primal', beam: quality === 'primal' ? 'primal' : rarity === 'set' ? 'set' : rarity === 'legendary' ? 'legendary' : 'none' };
};

export const rollLootDrop = (monsterTier: MonsterTier, stageLevel: number, magicFind = 0, heroFocus?: HeroId | PrimaryAttribute, random = Math.random): LootDrop => {
  const rarity = chooseRarity(monsterTier, magicFind, random);
  const item = rollEquipmentItem(stageLevel, rarity, random, heroFocus);
  return { ...item, beam: item.quality === 'primal' ? 'primal' : item.rarity === 'unique' ? 'unique' : item.rarity === 'set' ? 'set' : item.rarity === 'legendary' ? 'legendary' : 'none' };
};

export const salvageItem = (item: EquipmentItem): SalvageResult => {
  const multiplier = ({ common: 1, magic: 2, rare: 4, legendary: 8, set: 10, unique: 12 } as Record<ItemRarity, number>)[item.rarity] * (qualityOf(item) === 'primal' ? 3 : qualityOf(item) === 'ancient' ? 2 : 1);
  return { materials: { reusableParts: item.rarity === 'common' ? multiplier : 0, arcaneDust: item.rarity === 'magic' ? multiplier : item.rarity === 'rare' ? multiplier * 2 : 0, forgottenSouls: item.rarity === 'legendary' || item.rarity === 'set' || item.rarity === 'unique' ? multiplier : 0 }, gold: Math.max(10, Math.round(item.level * multiplier * 1.5)) };
};

export const autoSalvage = (items: EquipmentItem[]): AutoSalvageResult => {
  const salvaged = items.filter((item) => !item.locked && (item.rarity === 'common' || item.rarity === 'magic' || item.rarity === 'rare'));
  return salvaged.reduce<AutoSalvageResult>((total, item) => { const result = salvageItem(item); return { kept: total.kept, salvaged: total.salvaged, gold: total.gold + result.gold, materials: { reusableParts: total.materials.reusableParts + result.materials.reusableParts, arcaneDust: total.materials.arcaneDust + result.materials.arcaneDust, forgottenSouls: total.materials.forgottenSouls + result.materials.forgottenSouls } }; }, { kept: items.filter((item) => !salvaged.includes(item)), salvaged, gold: 0, materials: { reusableParts: 0, arcaneDust: 0, forgottenSouls: 0 } });
};

export const rollEnchantCandidates = (item: EquipmentItem, affixIndex: number, random = Math.random): Affix[] => {
  const current = item.affixes[affixIndex];
  if (!current || item.enchantedAffixIndex !== undefined && item.enchantedAffixIndex !== affixIndex) return [];
  const pool = (getAffixDefinition(current.id).kind === 'primary' ? PRIMARY_AFFIXES : SECONDARY_AFFIXES).filter((entry) => entry.slots.includes(item.slot) && entry.id !== current.id);
  const candidates = [current];
  while (candidates.length < Math.min(3, pool.length + 1)) { const available = pool.filter((entry) => !candidates.some((currentCandidate) => currentCandidate.id === entry.id)); if (available.length === 0) break; const next = available[Math.floor(random() * available.length)]; candidates.push(rollAffix(next.id, qualityOf(item), random)); }
  return candidates;
};

export const enchantAffix = (item: EquipmentItem, affixIndex: number, random = Math.random): EnchantResult => {
  if (item.enchantedAffixIndex !== undefined && item.enchantedAffixIndex !== affixIndex) throw new Error('每件装备只能锁定一条词缀进行附魔。');
  if (!item.affixes[affixIndex]) throw new Error('无效的词缀位置。');
  const enchanted = { ...item, enchantedAffixIndex: affixIndex };
  return { item: enchanted, candidates: rollEnchantCandidates(enchanted, affixIndex, random), affixIndex };
};

export const chooseEnchantCandidate = (item: EquipmentItem, affixIndex: number, candidate: Affix): EquipmentItem => {
  if (item.enchantedAffixIndex !== affixIndex) throw new Error('请先锁定要附魔的词缀。');
  const affixes = item.affixes.slice(); affixes[affixIndex] = candidate; return { ...item, affixes };
};
export const salvageLabel = (item: EquipmentItem): string => `${getSlotName(item.slot)} · ${item.name}`;
