import type { HeroId, SetDefinition, SetId } from '@/types/game';

export interface LegendaryPower {
  id: string;
  name: string;
  description: string;
  color: string;
  setRequirementReduction?: number;
}

const setPieces = (name: string): string[] => [`${name}·冠`, `${name}·肩`, `${name}·甲`, `${name}·护手`, `${name}·腰`, `${name}·战靴`];

export const SET_DEFINITIONS: SetDefinition[] = [
  {
    id: 'earthshaker-bear', name: '震岳战熊', heroId: 'yanxiong', color: '#d99a58', pieces: setPieces('震岳战熊'), legendaryPower: '裂地斩会留下持续震荡的余震区域。',
    bonuses: [
      { id: 'bear-bleed', pieces: 2, description: '裂地猛击附加3秒流血，每秒造成150%武器伤害。', effectId: 'status/bleeding' },
      { id: 'bear-roar', pieces: 4, description: '狂熊咆哮提供60%减伤并将附近敌人聚到身边。', damageReduction: 0.6, effectId: 'impacts/ground-slam' },
      { id: 'bear-earthquake', pieces: 6, description: '裂地斩进化为三连震荡波，并召唤岩熊幻影同步砸地。', skillTransform: '三连震荡波·岩熊共鸣', effectId: 'moves/earth-stomp' },
    ],
  },
  {
    id: 'starfall-arcana', name: '星陨秘典', heroId: 'laopeng', color: '#9f8cff', pieces: setPieces('星陨秘典'), legendaryPower: '元素技能命中时有概率召唤额外符文。',
    bonuses: [
      { id: 'arcana-cycle', pieces: 2, description: '冰、火、雷技能互相减少1.2秒冷却。', cooldownReduction: 0.12, effectId: 'arcane/arcane-missiles' },
      { id: 'arcana-shield', pieces: 4, description: '每次施法生成相当于15%最大生命的元素护盾。', skillTransform: '元素护盾', effectId: 'holy/divine-shield' },
      { id: 'arcana-meteor', pieces: 6, description: '引导秘法洪流时每0.5秒自动坠落全符文陨石雨。', skillTransform: '全符文陨石雨', effectId: 'fire/meteor' },
    ],
  },
  {
    id: 'phantom-volley', name: '幽影千矢', heroId: 'laosi', color: '#64c6b2', pieces: setPieces('幽影千矢'), legendaryPower: '翻滚后下一次攻击必定射出追踪箭。',
    bonuses: [
      { id: 'volley-roll', pieces: 2, description: '翻滚冷却减半，并获得25%暴击率。', cooldownReduction: 0.25, effectId: 'moves/dash-strike' },
      { id: 'volley-turret', pieces: 4, description: '箭塔同步释放多重箭，额外攻击两名敌人。', skillTransform: '箭塔多重箭', effectId: 'moves/arrow-shot' },
      { id: 'volley-phantom', pieces: 6, description: '每次射击召唤暗影分身，多重箭分裂为追踪弹幕风暴。', skillTransform: '追踪弹幕风暴', effectId: 'shadow/shadow-tendrils' },
    ],
  },
  {
    id: 'dawn-judgment', name: '晨曦审判', heroId: 'xiaoshuo', color: '#ffe28a', pieces: setPieces('晨曦审判'), legendaryPower: '治疗技能会在目标脚下留下圣光领域。',
    bonuses: [
      { id: 'dawn-aura', pieces: 2, description: '治疗附加全队25%攻速光环，持续5秒。', attackSpeedMultiplier: 0.25, effectId: 'holy/blessing' },
      { id: 'dawn-break', pieces: 4, description: '护盾破碎时触发范围眩晕并造成圣光伤害。', skillTransform: '护盾爆裂', effectId: 'holy/smite' },
      { id: 'dawn-overflow', pieces: 6, description: '溢出治疗100%转化为范围圣光天罚伤害。', skillTransform: '溢出天罚', effectId: 'holy/sunburst' },
    ],
  },
  {
    id: 'rookie-ascension', name: '萌新逆袭', heroId: 'wangmengxin', color: '#8de6a7', pieces: setPieces('萌新逆袭'), legendaryPower: '成长印记层数越高，召唤物越大，最多获得150%全伤。',
    bonuses: [
      { id: 'rookie-crit', pieces: 2, description: '召唤物继承本体100%暴击率与暴击伤害。', damageMultiplier: 0.1, effectId: 'critters/slime' },
      { id: 'rookie-growth', pieces: 4, description: '每次击杀叠加成长印记（+3%全伤，最多50层）。', damageMultiplier: 0.15, effectId: 'nature/healing-bloom' },
      { id: 'rookie-mirror', pieces: 6, description: '释放大招时召唤其余四位大哥的迷你镜像同步释放大招。', skillTransform: '四位大哥镜像', effectId: 'spawn/summon-rise' },
    ],
  },
];

export const LEGENDARY_POWERS: LegendaryPower[] = [
  { id: 'royal-grandeur', name: '皇家华戒', description: '套装激活所需件数减少1件，最低仍需2件。', color: '#ffad45', setRequirementReduction: 1 },
  { id: 'echoing-fury', name: '回荡狂怒', description: '击杀敌人获得狂怒，攻击速度与移动速度提高10%，最多叠加5层。', color: '#ff8b5c' },
  { id: 'etched-sigil', name: '蚀刻符印', description: '引导技能期间自动释放一个已装备的非引导法术。', color: '#bf9cff' },
  { id: 'depth-diggers', name: '深渊挖掘裤', description: '站立不动时资源消耗技能伤害提高100%。', color: '#c486ff' },
  { id: 'mantle-channeling', name: '引导披肩', description: '引导技能期间获得25%伤害减免与25%伤害加成。', color: '#8cc8ff' },
  { id: 'unity', name: '团结', description: '每位装备团结的英雄使全队受到的伤害降低8%。', color: '#e8e2c4' },
  { id: 'tasker-and-theo', name: '塔斯克与西奥', description: '召唤物攻击速度提高50%。', color: '#8de6a7' },
  { id: 'squirts-necklace', name: '斯奎特的项链', description: '未受伤时伤害逐步提高，受伤后重置。', color: '#f2d07b' },
  { id: 'convention-of-elements', name: '元素嘉年华', description: '元素轮转期间对应元素伤害提高200%。', color: '#d7a8ff' },
  { id: 'obsidian-ring', name: '黄道黑曜石戒', description: '资源消耗技能命中时随机减少一个技能冷却。', color: '#9ca3af' },
  { id: 'the-furnace', name: '焚炉', description: '对精英与首领造成的伤害提高50%。', color: '#ff6c4d' },
  { id: 'nemesis-bracers', name: '复仇者护腕', description: '点击祭坛会召唤一只额外精英怪，并提高其掉落。', color: '#ffcb68' },
];

export const SET_BY_ID: Record<SetId, SetDefinition> = Object.fromEntries(SET_DEFINITIONS.map((set) => [set.id, set])) as Record<SetId, SetDefinition>;
export const POWER_BY_ID: Record<string, LegendaryPower> = Object.fromEntries(LEGENDARY_POWERS.map((power) => [power.id, power]));
export const getSetDefinitionForHero = (heroId: HeroId): SetDefinition => SET_DEFINITIONS.find((set) => set.heroId === heroId) ?? SET_DEFINITIONS[0];
