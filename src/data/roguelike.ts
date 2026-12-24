export type BlessingRarity = 'rare' | 'epic' | 'legendary';
export type ShrineType = 'frenzy' | 'conduit' | 'invuln';

export interface RoguelikeBlessing {
  id: string;
  name: string;
  rarity: BlessingRarity;
  icon: string;
  description: string;
  tag: string;
}

export interface BlessingAggregate {
  damageMultiplier: number;
  maxHpMultiplier: number;
  attackSpeedBonus: number;
  critChanceBonus: number;
  damageReductionBonus: number;
  incomingDamageMultiplier: number;
  extraHits: number;
  cooldownReductionBonus: number;
  ultEnergyMultiplier: number;
  lifestealRate: number;
  meteorOnCritChance: number;
  executeThreshold: number;
  chainLightningChance: number;
  skillHealPercent: number;
  lootMultiplier: number;
  enemyHpMultiplier: number;
  eventRateMultiplier: number;
}

export interface StreakMultipliers {
  streak: number;
  lootMultiplier: number;
  goldMultiplier: number;
  enemyHpMultiplier: number;
  enemyAttackMultiplier: number;
  label: string;
}

export interface ShrineDef {
  type: ShrineType;
  name: string;
  shortLabel: string;
  description: string;
  color: string;
  tint: number;
  durationMs: number;
}

export const SHRINE_DEFS: Record<ShrineType, ShrineDef> = {
  frenzy: {
    type: 'frenzy',
    name: '狂暴神殿',
    shortLabel: '⚡ 狂暴 ×1.8攻速',
    description: '12秒内全队攻速提升80%，暴击率+40%',
    color: '#fbbf24',
    tint: 0xfbbf24,
    durationMs: 12000,
  },
  conduit: {
    type: 'conduit',
    name: '雷电神殿',
    shortLabel: '🌩 雷电护体',
    description: '12秒内每0.8秒自动劈落全场天雷轰击所有敌人',
    color: '#38bdf8',
    tint: 0x38bdf8,
    durationMs: 12000,
  },
  invuln: {
    type: 'invuln',
    name: '圣盾神殿',
    shortLabel: '🛡 圣盾无敌',
    description: '10秒内全队免疫一切伤害，无视首领重击',
    color: '#fde68a',
    tint: 0xfde68a,
    durationMs: 10000,
  },
};

export const ROGUELIKE_BLESSINGS: RoguelikeBlessing[] = [
  {
    id: 'meteor-on-crit',
    name: '天降陨石',
    rarity: 'legendary',
    icon: '☄',
    tag: '暴击联动',
    description: '任意英雄打出暴击时，30%概率在敌人头顶免费砸下一颗范围火球陨石。',
  },
  {
    id: 'execute-boom',
    name: '死神斩杀',
    rarity: 'legendary',
    icon: '☠',
    tag: '清屏质变',
    description: '生命低于22%的非首领敌人直接斩杀，并引发120%攻击力的连环爆炸。',
  },
  {
    id: 'treasure-radar',
    name: '寻宝雷达',
    rarity: 'legendary',
    icon: '🧭',
    tag: '奇遇翻倍',
    description: '宝藏哥布林与战场神殿出现概率翻倍，且本轮掉宝与金币 +45%。',
  },
  {
    id: 'overload-barrage',
    name: '超载狂袭',
    rarity: 'epic',
    icon: '⚡',
    tag: '高风险爽局',
    description: '全队额外攻击次数 +1，但全队受到的伤害提高 18%。',
  },
  {
    id: 'greed-pact',
    name: '贪婪契约',
    rarity: 'epic',
    icon: '💰',
    tag: '贪婪加注',
    description: '本轮金币与爆率 +90%，但敌人最大生命提高 30%。',
  },
  {
    id: 'lightning-chain',
    name: '静电连锁',
    rarity: 'epic',
    icon: '🌩',
    tag: '群体电弧',
    description: '全队攻击与技能有 25% 概率触发弹射闪电，对额外敌人造成 90% 雷伤。',
  },
  {
    id: 'glass-cannon',
    name: '玻璃大炮',
    rarity: 'epic',
    icon: '🔥',
    tag: '极限输出',
    description: '全队最终伤害 +40%，但最大生命值 -15%。',
  },
  {
    id: 'holy-echo',
    name: '圣光回响',
    rarity: 'rare',
    icon: '✨',
    tag: '团队续航',
    description: '任意英雄释放技能时，回复全队 5% 最大生命，溢出部分转化为护盾。',
  },
  {
    id: 'iron-fortress',
    name: '钢铁堡垒',
    rarity: 'rare',
    icon: '🛡',
    tag: '稳健攻坚',
    description: '全队最大生命 +20%，受到的所有伤害降低 16%。',
  },
  {
    id: 'battle-frenzy',
    name: '嗜血狂潮',
    rarity: 'rare',
    icon: '⚔',
    tag: '攻速暴击',
    description: '全队攻击速度 +22%，暴击率 +10%。',
  },
  {
    id: 'ultimate-surge',
    name: '奥能涌动',
    rarity: 'rare',
    icon: '🔮',
    tag: '大招循环',
    description: '全队终极能量获取 +40%，技能冷却缩减 +10%。',
  },
  {
    id: 'vampire-fang',
    name: '吸血獠牙',
    rarity: 'rare',
    icon: '🩸',
    tag: '攻击吸血',
    description: '全队造成伤害的 4% 转化为自身生命回复。',
  },
];

export const BLESSING_BY_ID: Record<string, RoguelikeBlessing> = Object.fromEntries(
  ROGUELIKE_BLESSINGS.map((b) => [b.id, b]),
);

export const rollBlessingChoices = (ownedIds: string[] = [], rng: () => number = Math.random): RoguelikeBlessing[] => {
  const unowned = ROGUELIKE_BLESSINGS.filter((b) => !ownedIds.includes(b.id));
  const pool = unowned.length >= 3 ? [...unowned] : [...ROGUELIKE_BLESSINGS];
  const picked: RoguelikeBlessing[] = [];
  while (picked.length < 3 && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
};

export const aggregateBlessings = (blessingIds: string[]): BlessingAggregate => {
  const acc: BlessingAggregate = {
    damageMultiplier: 1,
    maxHpMultiplier: 1,
    attackSpeedBonus: 0,
    critChanceBonus: 0,
    damageReductionBonus: 0,
    incomingDamageMultiplier: 1,
    extraHits: 0,
    cooldownReductionBonus: 0,
    ultEnergyMultiplier: 1,
    lifestealRate: 0,
    meteorOnCritChance: 0,
    executeThreshold: 0,
    chainLightningChance: 0,
    skillHealPercent: 0,
    lootMultiplier: 1,
    enemyHpMultiplier: 1,
    eventRateMultiplier: 1,
  };

  for (const id of blessingIds) {
    switch (id) {
      case 'meteor-on-crit':
        acc.meteorOnCritChance = Math.min(0.75, acc.meteorOnCritChance + 0.3);
        break;
      case 'execute-boom':
        acc.executeThreshold = Math.min(0.32, Math.max(acc.executeThreshold, 0.22) + (acc.executeThreshold > 0 ? 0.04 : 0));
        break;
      case 'treasure-radar':
        acc.eventRateMultiplier = Math.min(2.5, acc.eventRateMultiplier * 2);
        acc.lootMultiplier += 0.45;
        break;
      case 'overload-barrage':
        acc.extraHits = Math.min(3, acc.extraHits + 1);
        acc.incomingDamageMultiplier += 0.18;
        break;
      case 'greed-pact':
        acc.lootMultiplier += 0.9;
        acc.enemyHpMultiplier += 0.3;
        break;
      case 'lightning-chain':
        acc.chainLightningChance = Math.min(0.75, acc.chainLightningChance + 0.25);
        break;
      case 'glass-cannon':
        acc.damageMultiplier += 0.4;
        acc.maxHpMultiplier = Math.max(0.65, acc.maxHpMultiplier - 0.15);
        break;
      case 'holy-echo':
        acc.skillHealPercent = Math.min(0.15, acc.skillHealPercent + 0.05);
        break;
      case 'iron-fortress':
        acc.maxHpMultiplier += 0.2;
        acc.damageReductionBonus = Math.min(0.45, acc.damageReductionBonus + 0.16);
        break;
      case 'battle-frenzy':
        acc.attackSpeedBonus = Math.min(0.9, acc.attackSpeedBonus + 0.22);
        acc.critChanceBonus = Math.min(0.4, acc.critChanceBonus + 0.1);
        break;
      case 'ultimate-surge':
        acc.ultEnergyMultiplier = Math.min(2.5, acc.ultEnergyMultiplier + 0.4);
        acc.cooldownReductionBonus = Math.min(0.35, acc.cooldownReductionBonus + 0.1);
        break;
      case 'vampire-fang':
        acc.lifestealRate = Math.min(0.12, acc.lifestealRate + 0.04);
        break;
      default:
        break;
    }
  }
  return acc;
};

/**
 * Smooth, controlled Win-Streak difficulty & reward curve:
 * - Rewards scale generously up to 3.0x loot/gold at 8+ streak.
 * - Enemy HP scales smoothly (+12% per streak) to match stacked Roguelike Blessings so fights stay exciting.
 * - Enemy ATK scales gently (+5.5% per streak, soft-capped at +65%) to avoid unfair sudden 1-shots.
 */
export const getStreakMultipliers = (winStreak: number): StreakMultipliers => {
  const s = Math.max(0, Math.floor(winStreak));
  const lootMultiplier = Number(Math.min(3.0, 1 + s * 0.22).toFixed(2));
  const goldMultiplier = Number(Math.min(3.0, 1 + s * 0.25).toFixed(2));
  const enemyHpMultiplier = Number((1 + s * 0.12).toFixed(2));
  const enemyAttackMultiplier = Number((1 + Math.min(0.65, s * 0.055)).toFixed(2));
  const label =
    s >= 8 ? '🔥 传说狂热' : s >= 5 ? '🔥 史诗连胜' : s >= 3 ? '🔥 渐入佳境' : s >= 1 ? '🔥 连胜中' : '平稳探索';
  return { streak: s, lootMultiplier, goldMultiplier, enemyHpMultiplier, enemyAttackMultiplier, label };
};
