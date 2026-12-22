import type { Affix, EquipmentItem, EquipSlot, ItemRarity } from '@/types/game';

const slots: EquipSlot[] = ['head', 'shoulders', 'chest', 'gloves', 'bracers', 'belt', 'pants', 'boots', 'amulet', 'ring1', 'ring2', 'weapon'];
const names: Record<EquipSlot, string> = { head: '头盔', shoulders: '肩甲', chest: '胸甲', gloves: '手套', bracers: '护腕', belt: '腰带', pants: '腿甲', boots: '战靴', amulet: '护符', ring1: '戒指', ring2: '戒指', weapon: '武器' };
const affix = (id: string, name: string, value: number, unit: string, kind: Affix['kind'] = 'primary'): Affix => ({ id, name, value, unit, kind, description: '+' + value + unit + ' ' + name });

export const rollEquipmentItem = (level: number, rarity: ItemRarity = 'legendary', random = Math.random): EquipmentItem => {
  const slot = slots[Math.floor(random() * slots.length)];
  const affixes: Affix[] = [affix('damage-percent', '伤害', 8 + Math.floor(random() * 14), '%'), affix('vitality', '体能', 8 + Math.floor(random() * 16), '')];
  if (random() > 0.42) affixes.push(affix('crit-chance', '暴击几率', 4 + Math.floor(random() * 7), '%'));
  if (random() > 0.56) affixes.push(affix('all-resist', '全抗性', 12 + Math.floor(random() * 24), ''));
  const ancient = rarity === 'ancient' || (rarity === 'legendary' && random() > 0.82);
  const primal = rarity === 'primal' || (ancient && random() > 0.92);
  const finalRarity: ItemRarity = primal ? 'primal' : ancient ? 'ancient' : rarity;
  const prefix = primal ? '远古太古' : ancient ? '远古' : rarity === 'set' ? '套装' : '传奇';
  return { id: 'item-' + Date.now() + '-' + Math.floor(random() * 100000), name: prefix + names[slot], rarity: finalRarity, slot, level, icon: slot, affixes, legendaryPower: '击中时有概率释放对应元素的像素余波。', ancient, primal };
};
