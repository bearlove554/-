import { SET_DEFINITIONS } from '@/data/sets';
import { UNIQUES } from '@/data/uniques';
import { rollEquipmentItem } from '@/engine/loot';
import { getAffixDefinition } from '@/data/affixes';
import type { Affix, EquipmentItem, EquipSlot, HeroId } from '@/types/game';

export const MERCHANT_COSTS = { setCrate: { souls: 20, gold: 2500 }, uniqueBox: { souls: 35, gold: 5000 }, godBlessing: { souls: 50, gold: 8000 } } as const;
export interface MerchantWallet { forgottenSouls: number; gold: number; }
export interface MerchantPurchase<T = EquipmentItem> { wallet: MerchantWallet; result: T; }

const SET_SLOTS: EquipSlot[] = ['helm', 'shoulders', 'chest', 'gloves', 'pants', 'boots'];
const canPay = (wallet: MerchantWallet, cost: { souls: number; gold: number }): boolean => wallet.forgottenSouls >= cost.souls && wallet.gold >= cost.gold;
const pay = (wallet: MerchantWallet, cost: { souls: number; gold: number }): MerchantWallet => ({ forgottenSouls: wallet.forgottenSouls - cost.souls, gold: wallet.gold - cost.gold });

export const buySetCrate = (wallet: MerchantWallet, heroId: HeroId, level: number, random = Math.random): MerchantPurchase => {
  if (!canPay(wallet, MERCHANT_COSTS.setCrate)) throw new Error('遗忘之魂或金币不足。');
  const set = SET_DEFINITIONS.find((entry) => entry.heroId === heroId);
  if (!set) throw new Error('未知职业套装。');
  const index = Math.floor(random() * set.pieces.length);
  const rolled = rollEquipmentItem(level, 'set', random, heroId);
  return { wallet: pay(wallet, MERCHANT_COSTS.setCrate), result: { ...rolled, name: set.pieces[index], setId: set.id, setName: set.name, rarity: 'set', slot: SET_SLOTS[index] ?? rolled.slot, beam: 'set' } };
};

export const buyUniqueMysteryBox = (wallet: MerchantWallet, level: number, random = Math.random): MerchantPurchase => {
  if (!canPay(wallet, MERCHANT_COSTS.uniqueBox)) throw new Error('遗忘之魂或金币不足。');
  const unique = UNIQUES[Math.floor(random() * UNIQUES.length)];
  return { wallet: pay(wallet, MERCHANT_COSTS.uniqueBox), result: rollEquipmentItem(level, 'unique', random, unique.heroId, unique.id) };
};

export const blessItem = (wallet: MerchantWallet, item: EquipmentItem, random = Math.random): MerchantPurchase<EquipmentItem> => {
  if (!canPay(wallet, MERCHANT_COSTS.godBlessing)) throw new Error('遗忘之魂或金币不足。');
  const affixId = random() < 0.5 ? 'extra-hits' : 'combo-chance';
  const definition = getAffixDefinition(affixId);
  const existing = item.affixes.findIndex((affix) => affix.id === affixId);
  const affix: Affix = { id: affixId, name: definition.name, kind: definition.kind, value: definition.max, unit: definition.unit, description: '+' + definition.max + definition.unit + definition.name };
  const affixes = existing >= 0 ? item.affixes.map((entry, index) => index === existing ? affix : entry) : [...item.affixes, affix];
  return { wallet: pay(wallet, MERCHANT_COSTS.godBlessing), result: { ...item, affixes, quality: item.quality === 'normal' ? 'ancient' : 'primal', ancient: true, primal: item.quality !== 'normal' } };
};
