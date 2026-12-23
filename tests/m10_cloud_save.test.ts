import { describe, expect, it, vi } from 'vitest';
import { decodeSaveCode, detectSaveConflict, hashPassphrase, SupabaseCloudProvider, encodeSaveCode, type SaveSummary } from '@/engine/cloudSave';
import type { SaveData } from '@/types/game';

const save = { version: 3, savedAt: 1700000000000, party: { yanxiong: { level: 12 } }, bag: [], equipped: {}, currentChapter: 'forest', currentStageId: 'forest-1', riftFloor: 8, gold: 12345, forgottenSouls: 4, paragon: { level: 2, allocations: { primary: 1, crit: 0, attackSpeed: 0, allResist: 0 } } } as unknown as SaveData;
const summary = (patch: Partial<SaveSummary> = {}): SaveSummary => ({ updatedAt: 100, maxLevel: 10, highestRift: 5, gold: 1000, paragonLevel: 1, ...patch });
const response = (body: unknown, ok = true): Response => ({ ok, status: ok ? 200 : 400, statusText: ok ? 'OK' : 'Bad Request', text: async () => JSON.stringify(body) } as Response);

describe('M10 云存档与排行榜', () => {
  it('分享码可以无损往返，并拒绝损坏内容', () => {
    const code = encodeSaveCode(save);
    expect(code.startsWith('FHD1:')).toBe(true);
    expect(decodeSaveCode(code)).toEqual(save);
    expect(() => decodeSaveCode('bad-code')).toThrow();
    expect(() => decodeSaveCode('FHD1:not-valid-json')).toThrow();
  });

  it('正确判断云端更新、本地更新、同时分叉与完全一致', () => {
    expect(detectSaveConflict(summary(), summary({ updatedAt: 200, gold: 2000 }))).toBe('cloud-newer');
    expect(detectSaveConflict(summary({ updatedAt: 200 }), summary({ gold: 2000 }))).toBe('local-newer');
    expect(detectSaveConflict(summary(), summary({ updatedAt: 100, gold: 2000 }))).toBe('diverged');
    expect(detectSaveConflict(summary(), summary())).toBe('none');
  });

  it('口令摘要稳定且带盐不同', async () => {
    const first = await hashPassphrase('熊熊冲锋');
    expect(first).toBe(await hashPassphrase('熊熊冲锋'));
    expect(first).not.toBe(await hashPassphrase('熊熊冲锋', 'another-salt'));
    expect(first).not.toBe(await hashPassphrase('不同口令'));
  });

  it('通过原生 fetch 调用三个 Supabase RPC', async () => {
    const calls: Array<{ url: string; body: string }> = [];
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => { const url = String(input); calls.push({ url, body: String(init?.body) });
      if (url.endsWith('/upsert_cloud_save')) return response({ payload: save, player_name: '言熊', highest_rift: 8, max_level: 12, updated_at: '2026-01-01T00:00:00.000Z' });
      if (url.endsWith('/load_cloud_save')) return response([{ payload: save, player_name: '言熊', highest_rift: 8, max_level: 12, updated_at: '2026-01-01T00:00:00.000Z' }]);
      return response([{ rank: 1, player_name: '言熊', highest_rift: 8, best_time_sec: 77, total_dps: 123456 }]);
    });
    const provider = new SupabaseCloudProvider({ url: 'https://demo.supabase.co/', anonKey: 'anon-key', fetchImpl });
    const upserted = await provider.upsertCloudSave({ slotId: 'slot-a', passphraseHash: 'hash', playerName: '言熊', payload: save, highestRift: 8, maxLevel: 12, bestTimeSec: 77, totalDps: 123456 });
    const loaded = await provider.loadCloudSave('slot-a', 'hash');
    const leaderboard = await provider.getRiftLeaderboard();
    expect(upserted.playerName).toBe('言熊');
    expect(loaded.payload).toEqual(save);
    expect(leaderboard[0].highestRift).toBe(8);
    expect(calls.map((call) => call.url)).toEqual(['https://demo.supabase.co/rest/v1/rpc/upsert_cloud_save', 'https://demo.supabase.co/rest/v1/rpc/load_cloud_save', 'https://demo.supabase.co/rest/v1/rpc/get_rift_leaderboard']);
    expect(JSON.parse(calls[0].body).p_slot_id).toBe('slot-a');
  });

  it('将 Supabase INVALID_PASSPHRASE 转成可识别错误', async () => {
    const fetchImpl = vi.fn(async () => response({ message: 'INVALID_PASSPHRASE' }, false));
    const provider = new SupabaseCloudProvider({ url: 'https://demo.supabase.co', anonKey: 'anon-key', fetchImpl });
    await expect(provider.loadCloudSave('slot-a', 'wrong')).rejects.toMatchObject({ code: 'INVALID_PASSPHRASE' });
  });
});
