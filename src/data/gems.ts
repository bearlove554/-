export type GemType = 'ruby' | 'emerald' | 'amethyst' | 'diamond';

export interface SocketedGem {
  type: GemType;
  tier: number; // 1..5
}

export interface GemDef {
  type: GemType;
  name: string;
  icon: string;
  color: string;
  effectLabel: string;
  /** Values indexed by tier-1 (tier 1..5) */
  primaryValues: [number, number, number, number, number];
  secondaryValues?: [number, number, number, number, number];
}

export const GEM_TIER_NAMES = ['', '碎裂', '瑕疵', '无瑕', '皇家', '无瑕皇家'] as const;
export const MAX_GEM_TIER = 5;
export const GEM_TYPES: GemType[] = ['ruby', 'emerald', 'amethyst', 'diamond'];

export const GEM_DEFS: Record<GemType, GemDef> = {
  ruby: {
    type: 'ruby',
    name: '红宝石',
    icon: '🔴',
    color: '#fb7185',
    effectLabel: '基础伤害',
    primaryValues: [28, 62, 120, 210, 360],
  },
  emerald: {
    type: 'emerald',
    name: '绿宝石',
    icon: '🟢',
    color: '#4ade80',
    effectLabel: '暴击伤害',
    primaryValues: [18, 36, 60, 92, 135], // percent
  },
  amethyst: {
    type: 'amethyst',
    name: '紫宝石',
    icon: '🟣',
    color: '#c084fc',
    effectLabel: '生命 / 击回',
    primaryValues: [220, 480, 900, 1550, 2600], // maxHp
    secondaryValues: [14, 28, 50, 82, 130], // lifeOnHit
  },
  diamond: {
    type: 'diamond',
    name: '钻石',
    icon: '💎',
    color: '#38bdf8',
    effectLabel: '全抗 / 冷却',
    primaryValues: [22, 46, 80, 125, 190], // allResist
    secondaryValues: [3, 5, 8, 11, 15], // cooldownReduction percent
  },
};

export const gemKey = (type: GemType, tier: number): string => `${type}-${tier}`;

export const getGemDisplayName = (type: GemType, tier: number): string =>
  `${GEM_TIER_NAMES[Math.max(1, Math.min(MAX_GEM_TIER, tier))]}${GEM_DEFS[type].name}`;

export const getGemDescription = (type: GemType, tier: number): string => {
  const idx = Math.max(0, Math.min(MAX_GEM_TIER - 1, tier - 1));
  const def = GEM_DEFS[type];
  if (type === 'ruby') return `基础伤害 +${def.primaryValues[idx]}`;
  if (type === 'emerald') return `暴击伤害 +${def.primaryValues[idx]}%`;
  if (type === 'amethyst') return `最大生命 +${def.primaryValues[idx]}，击中回复 +${def.secondaryValues?.[idx] ?? 0}`;
  return `全元素抗性 +${def.primaryValues[idx]}，冷却缩减 +${def.secondaryValues?.[idx] ?? 0}%`;
};

export interface GemStatBonus {
  damageFlat: number;
  critDamagePct: number;
  maxHp: number;
  lifeOnHit: number;
  allResist: number;
  cooldownPct: number;
}

export const aggregateSocketedGems = (gems: Array<SocketedGem | undefined>): GemStatBonus => {
  const acc: GemStatBonus = { damageFlat: 0, critDamagePct: 0, maxHp: 0, lifeOnHit: 0, allResist: 0, cooldownPct: 0 };
  for (const gem of gems) {
    if (!gem) continue;
    const idx = Math.max(0, Math.min(MAX_GEM_TIER - 1, gem.tier - 1));
    const def = GEM_DEFS[gem.type];
    if (!def) continue;
    if (gem.type === 'ruby') acc.damageFlat += def.primaryValues[idx];
    else if (gem.type === 'emerald') acc.critDamagePct += def.primaryValues[idx];
    else if (gem.type === 'amethyst') {
      acc.maxHp += def.primaryValues[idx];
      acc.lifeOnHit += def.secondaryValues?.[idx] ?? 0;
    } else if (gem.type === 'diamond') {
      acc.allResist += def.primaryValues[idx];
      acc.cooldownPct += def.secondaryValues?.[idx] ?? 0;
    }
  }
  return acc;
};

export const rollRandomGemDrop = (tormentLevel = 0, rng: () => number = Math.random): SocketedGem => {
  const type = GEM_TYPES[Math.floor(rng() * GEM_TYPES.length)];
  const roll = rng();
  let tier = 1;
  if (tormentLevel >= 4 && roll < 0.25) tier = 3;
  else if (tormentLevel >= 2 && roll < 0.45) tier = 2;
  else if (roll < 0.18) tier = 2;
  return { type, tier };
};
