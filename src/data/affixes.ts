import type { AffixKind, EquipSlot, PrimaryAttribute } from '@/types/game';

export interface AffixDefinition {
  id: string;
  name: string;
  kind: AffixKind;
  unit: string;
  min: number;
  max: number;
  slots: EquipSlot[];
  description: string;
  smartAttributes?: PrimaryAttribute[];
}

const ALL_SLOTS: EquipSlot[] = ['helm', 'shoulders', 'chest', 'gloves', 'belt', 'pants', 'boots', 'weapon', 'offhand', 'amulet', 'ring1', 'ring2'];
const ARMOR_SLOTS: EquipSlot[] = ['helm', 'shoulders', 'chest', 'gloves', 'belt', 'pants', 'boots'];
const JEWELRY_SLOTS: EquipSlot[] = ['amulet', 'ring1', 'ring2'];

const primary = (id: string, name: string, min: number, max: number, unit = '', slots = ALL_SLOTS, description = '', smartAttributes?: PrimaryAttribute[]): AffixDefinition => ({ id, name, kind: 'primary', unit, min, max, slots, description: description || `${name}提高你的战斗能力。`, smartAttributes });
const secondary = (id: string, name: string, min: number, max: number, unit = '', slots = ALL_SLOTS, description = ''): AffixDefinition => ({ id, name, kind: 'secondary', unit, min, max, slots, description: description || `${name}提供额外的冒险收益。` });

export const PRIMARY_AFFIXES: AffixDefinition[] = [
  primary('strength', '力量', 20, 120, '', [...ARMOR_SLOTS, 'weapon'], '提升物理伤害与护甲。', ['strength']),
  primary('dexterity', '敏捷', 20, 120, '', [...ARMOR_SLOTS, 'weapon'], '提升攻击速度与闪避倾向。', ['dexterity']),
  primary('intelligence', '智力', 20, 120, '', [...ARMOR_SLOTS, 'offhand'], '提升元素伤害与全元素抗性。', ['intelligence']),
  primary('vitality', '体能', 20, 150, '', ALL_SLOTS, '提升最大生命值。'),
  primary('damage-flat', '武器伤害', 8, 80, '', ['weapon', 'offhand'], '直接提高面板伤害。'),
  primary('crit-chance', '暴击几率', 2, 10, '%', ['gloves', 'amulet', 'ring1', 'ring2', 'helm'], '提高造成暴击的概率。'),
  primary('crit-damage', '暴击伤害', 10, 50, '%', ['gloves', 'amulet', 'ring1', 'ring2', 'weapon'], '提高暴击伤害倍率。'),
  primary('attack-speed', '攻击速度', 2, 12, '%', ['gloves', 'weapon', 'ring1', 'ring2'], '提高基础攻击与技能循环速度。'),
  primary('cooldown-reduction', '冷却缩减', 2, 10, '%', ['shoulders', 'gloves', 'amulet', 'ring1', 'ring2', 'offhand'], '缩短非终极技能冷却时间。'),
  primary('skill-damage', '技能伤害', 5, 15, '%', ['helm', 'amulet', 'offhand'], '提高所有技能造成的伤害。'),
  primary('elemental-fire', '火焰技能伤害', 5, 20, '%', [...JEWELRY_SLOTS, 'offhand'], '提高火焰技能伤害。'),
  primary('elemental-ice', '冰霜技能伤害', 5, 20, '%', [...JEWELRY_SLOTS, 'offhand'], '提高冰霜技能伤害。'),
  primary('elemental-lightning', '闪电技能伤害', 5, 20, '%', [...JEWELRY_SLOTS, 'offhand'], '提高闪电技能伤害。'),
  primary('elemental-holy', '圣光技能伤害', 5, 20, '%', [...JEWELRY_SLOTS, 'offhand'], '提高圣光技能伤害。'),
  primary('elemental-arcane', '奥术技能伤害', 5, 20, '%', [...JEWELRY_SLOTS, 'offhand'], '提高奥术技能伤害。'),
  primary('elemental-shadow', '暗影技能伤害', 5, 20, '%', [...JEWELRY_SLOTS, 'offhand'], '提高暗影技能伤害。'),
  primary('area-damage', '范围伤害', 5, 20, '%', ['shoulders', 'gloves', 'amulet', 'ring1', 'ring2', 'offhand'], '对范围内额外目标造成伤害。'),
  primary('armor', '护甲', 35, 180, '', ARMOR_SLOTS, '降低受到的物理伤害。'),
  primary('max-hp', '最大生命', 80, 500, '', ALL_SLOTS, '直接提高最大生命值。'),
  primary('extra-hits', '攻击次数', 1, 2, '', ['weapon', 'gloves', 'ring1', 'ring2'], '每次攻击额外造成指定次数的打击。'),
  primary('combo-chance', '连击率', 4, 20, '%', ALL_SLOTS, '有概率触发一次额外连击。'),
];

export const SECONDARY_AFFIXES: AffixDefinition[] = [
  secondary('all-resist', '全元素抗性', 12, 80, '', ALL_SLOTS, '降低受到的元素伤害。'),
  secondary('life-on-hit', '击中回血', 10, 180, '', ALL_SLOTS, '命中敌人时恢复生命。'),
  secondary('gold-find', '金币获取', 5, 25, '%', ALL_SLOTS, '提高怪物金币掉落。'),
  secondary('magic-find', '寻魔率', 5, 30, '%', ALL_SLOTS, '提高稀有、传奇与套装掉落概率。'),
  secondary('thorns', '荆棘反伤', 25, 260, '', ALL_SLOTS, '受到近战攻击时反弹伤害。'),
  secondary('damage-reduction', '伤害减免', 2, 8, '%', ARMOR_SLOTS, '降低受到的所有伤害。'),
  secondary('move-speed', '移动速度', 2, 12, '%', ['boots'], '提高战场移动速度。'),
  secondary('heal-reduction', '重伤减疗', 10, 50, '%', ALL_SLOTS, '使敌人的治疗与再生效果降低。'),
  secondary('triumph-heal', '凯旋续航', 5, 25, '%', ALL_SLOTS, '每波结束时恢复全队生命。'),
  secondary('aggro-bonus', '受击率', 5, 30, '%', ['helm', 'chest', 'belt', 'pants'], '提高敌人优先攻击你的概率。'),
];

export const AFFIXES = [...PRIMARY_AFFIXES, ...SECONDARY_AFFIXES];
export const AFFIX_BY_ID: Record<string, AffixDefinition> = Object.fromEntries(AFFIXES.map((affix) => [affix.id, affix]));

export const getAffixRollCap = (definition: AffixDefinition, quality: 'normal' | 'ancient' | 'primal'): number => quality === 'primal' ? definition.max : quality === 'ancient' ? definition.min + (definition.max - definition.min) * 0.9 : definition.max;

export const getAffixDefinition = (id: string): AffixDefinition => AFFIX_BY_ID[id] ?? PRIMARY_AFFIXES[0];

export const getSlotName = (slot: EquipSlot): string => ({ helm: '头盔', shoulders: '肩甲', chest: '胸甲', gloves: '手套', belt: '腰带', pants: '腿甲', boots: '战靴', weapon: '武器', offhand: '副手', amulet: '护符', ring1: '戒指', ring2: '戒指' }[slot]);
