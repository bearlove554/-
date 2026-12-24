import type { AutoSalvageFilter, EquipmentItem, IdleConfig, IdleSessionStats } from '@/types/game';

export const DEFAULT_IDLE_CONFIG: IdleConfig = {
  autoSalvage: 'magic',
  autoEquipOnClear: false,
  autoRetreatOnDefeat: true,
  fastSettlement: false,
  autoSkillOnLevelUp: true,
  vfxQuality: 'medium',
};

export const createIdleSessionStats = (now = Date.now()): IdleSessionStats => ({
  startedAt: now,
  kills: 0,
  stagesCleared: 0,
  goldEarned: 0,
  xpEarned: 0,
  autoSalvagedCount: 0,
  legendaryDrops: 0,
  setDrops: 0,
  uniqueDrops: 0,
  primalDrops: 0,
});

const SALVAGE_RANK: Record<AutoSalvageFilter, number> = {
  off: 0,
  common: 1,
  magic: 2,
  rare: 3,
};

const ITEM_SALVAGE_TIER: Partial<Record<EquipmentItem['rarity'], number>> = {
  common: 1,
  magic: 2,
  rare: 3,
};

/**
 * Determines whether a newly dropped item should be automatically salvaged on pickup.
 * Never auto-salvages legendary, set, unique, ancient, or primal gear.
 */
export const shouldAutoSalvage = (item: EquipmentItem, filter: AutoSalvageFilter): boolean => {
  if (filter === 'off' || item.locked) return false;
  if (item.primal || item.ancient || item.quality === 'ancient' || item.quality === 'primal') return false;
  if (item.rarity === 'legendary' || item.rarity === 'set' || item.rarity === 'unique') return false;
  const tier = ITEM_SALVAGE_TIER[item.rarity];
  if (!tier) return false;
  return tier <= SALVAGE_RANK[filter];
};

export const computeIdleRates = (
  stats: IdleSessionStats,
  now = Date.now(),
): { elapsedSec: number; goldPerMin: number; xpPerMin: number; killsPerMin: number } => {
  const elapsedSec = Math.max(1, Math.floor((now - stats.startedAt) / 1000));
  const minutes = Math.max(1 / 60, elapsedSec / 60);
  return {
    elapsedSec,
    goldPerMin: Math.round(stats.goldEarned / minutes),
    xpPerMin: Math.round(stats.xpEarned / minutes),
    killsPerMin: Number((stats.kills / minutes).toFixed(1)),
  };
};

export const rollOfflineLootCount = (elapsedMs: number): number => {
  const minutes = Math.floor(Math.max(0, elapsedMs) / 60_000);
  if (minutes < 15) return 0;
  return Math.min(6, Math.max(1, Math.floor(minutes / 30)));
};

export const formatDuration = (totalSeconds: number): string => {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};
