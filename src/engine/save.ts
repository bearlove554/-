import { createSkillTrees, sanitizeSkillTree } from '@/data/skillTrees';
import { HERO_IDS } from '@/types/game';
import type { SaveData } from '@/types/game';

export const SAVE_KEY = 'five-heroes-diablo-save';
export const OFFLINE_CAP_MS = 8 * 60 * 60 * 1000;
export interface OfflineSummary { elapsedMs: number; gold: number; xp: number; lootCount: number; }

export const serializeSave = (save: SaveData): string => JSON.stringify({ ...save, version: 3 });
export const parseSave = (value: string): SaveData => {
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== 'object' || !('party' in parsed) || !('bag' in parsed)) throw new Error('存档格式无效。');
  const save = parsed as SaveData;
  const party = save.party;
  const skillTrees = Object.fromEntries(HERO_IDS.map((heroId) => [heroId, sanitizeSkillTree(heroId, party[heroId]?.level ?? 1, save.skillTrees?.[heroId])])) as SaveData['skillTrees'];
  return { ...save, skillTrees: skillTrees ?? createSkillTrees(), strategies: save.strategies ?? Object.fromEntries(HERO_IDS.map((heroId) => [heroId, 'balanced'])), ownedPetIds: save.ownedPetIds ?? [], activePetIds: (save.activePetIds ?? []).slice(0, 2), claimedMilestones: Array.isArray(save.claimedMilestones) ? save.claimedMilestones.filter((id): id is string => typeof id === 'string') : [], version: 3 };
};
export const calculateOfflineSummary = (savedAt: number, now = Date.now()): OfflineSummary => {
  const elapsedMs = Math.min(OFFLINE_CAP_MS, Math.max(0, now - savedAt));
  const minutes = Math.floor(elapsedMs / 60_000);
  const lootCount = minutes < 15 ? 0 : Math.min(6, Math.max(1, Math.floor(minutes / 30)));
  return { elapsedMs, gold: minutes * 8, xp: minutes * 12, lootCount };
};
export const saveToStorage = (save: SaveData, storage: Pick<Storage, 'setItem'> = localStorage): void => storage.setItem(SAVE_KEY, serializeSave(save));
export const loadFromStorage = (storage: Pick<Storage, 'getItem'> = localStorage): SaveData | undefined => {
  const value = storage.getItem(SAVE_KEY);
  if (!value) return undefined;
  try { return parseSave(value); } catch { return undefined; }
};
