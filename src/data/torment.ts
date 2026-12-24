export interface TormentTier {
  level: number;
  name: string;
  shortName: string;
  enemyHpMultiplier: number;
  enemyAttackMultiplier: number;
  lootMultiplier: number;
  goldXpMultiplier: number;
  legendaryBonus: number;
  primalMultiplier: number;
  color: string;
}

export const TORMENT_TIERS: TormentTier[] = [
  {
    level: 0,
    name: '普通难度',
    shortName: '普通',
    enemyHpMultiplier: 1.0,
    enemyAttackMultiplier: 1.0,
    lootMultiplier: 1.0,
    goldXpMultiplier: 1.0,
    legendaryBonus: 0,
    primalMultiplier: 1.0,
    color: '#d4d4d8',
  },
  {
    level: 1,
    name: '苦痛 I',
    shortName: '苦痛 I',
    enemyHpMultiplier: 1.8,
    enemyAttackMultiplier: 1.25,
    lootMultiplier: 1.5,
    goldXpMultiplier: 1.6,
    legendaryBonus: 0.08,
    primalMultiplier: 1.2,
    color: '#fbbf24',
  },
  {
    level: 2,
    name: '苦痛 II',
    shortName: '苦痛 II',
    enemyHpMultiplier: 3.2,
    enemyAttackMultiplier: 1.5,
    lootMultiplier: 2.1,
    goldXpMultiplier: 2.4,
    legendaryBonus: 0.16,
    primalMultiplier: 1.4,
    color: '#fb923c',
  },
  {
    level: 3,
    name: '苦痛 III',
    shortName: '苦痛 III',
    enemyHpMultiplier: 5.5,
    enemyAttackMultiplier: 1.75,
    lootMultiplier: 2.8,
    goldXpMultiplier: 3.5,
    legendaryBonus: 0.24,
    primalMultiplier: 1.65,
    color: '#f97316',
  },
  {
    level: 4,
    name: '苦痛 IV',
    shortName: '苦痛 IV',
    enemyHpMultiplier: 9.0,
    enemyAttackMultiplier: 2.0,
    lootMultiplier: 3.6,
    goldXpMultiplier: 5.0,
    legendaryBonus: 0.32,
    primalMultiplier: 1.9,
    color: '#f43f5e',
  },
  {
    level: 5,
    name: '苦痛 V',
    shortName: '苦痛 V',
    enemyHpMultiplier: 14.5,
    enemyAttackMultiplier: 2.25,
    lootMultiplier: 4.6,
    goldXpMultiplier: 7.0,
    legendaryBonus: 0.4,
    primalMultiplier: 2.2,
    color: '#e11d48',
  },
  {
    level: 6,
    name: '苦痛 VI',
    shortName: '苦痛 VI',
    enemyHpMultiplier: 22.0,
    enemyAttackMultiplier: 2.5,
    lootMultiplier: 6.0,
    goldXpMultiplier: 10.0,
    legendaryBonus: 0.5,
    primalMultiplier: 2.6,
    color: '#c084fc',
  },
];

export const MAX_TORMENT_LEVEL = TORMENT_TIERS.length - 1;

export const getTormentTier = (level: number): TormentTier => {
  const clamped = Math.max(0, Math.min(MAX_TORMENT_LEVEL, Math.floor(level || 0)));
  return TORMENT_TIERS[clamped];
};
