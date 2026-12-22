import type { SaveData } from '@/types/game';

export const SAVE_KEY = 'five-heroes-diablo-save';
export const OFFLINE_CAP_MS = 8 * 60 * 60 * 1000;
export interface OfflineSummary { elapsedMs: number; gold: number; xp: number; }

export const serializeSave = (save: SaveData): string => JSON.stringify({ ...save, version: 3 });
export const parseSave = (value: string): SaveData => {
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== 'object' || !('party' in parsed) || !('bag' in parsed)) throw new Error('存档格式无效。');
  return { ...(parsed as SaveData), version: 3 };
};
export const calculateOfflineSummary = (savedAt: number, now = Date.now()): OfflineSummary => {
  const elapsedMs = Math.min(OFFLINE_CAP_MS, Math.max(0, now - savedAt));
  const minutes = Math.floor(elapsedMs / 60_000);
  return { elapsedMs, gold: minutes * 8, xp: minutes * 12 };
};
export const saveToStorage = (save: SaveData, storage: Pick<Storage, 'setItem'> = localStorage): void => storage.setItem(SAVE_KEY, serializeSave(save));
export const loadFromStorage = (storage: Pick<Storage, 'getItem'> = localStorage): SaveData | undefined => {
  const value = storage.getItem(SAVE_KEY);
  if (!value) return undefined;
  try { return parseSave(value); } catch { return undefined; }
};
