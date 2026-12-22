import { describe, expect, it } from 'vitest';
import { HEROES } from '@/data/heroes';
import { calculateOfflineSummary, parseSave, serializeSave, OFFLINE_CAP_MS } from '@/engine/save';
import { getRiftProgression } from '@/engine/rift';
import { calculateCombatStats } from '@/engine/stats';
import type { ParagonData, SaveData } from '@/types/game';

const save: SaveData = { version: 3, savedAt: 1000, party: {} as SaveData['party'], bag: [], equipped: {} as SaveData['equipped'], currentChapter: 'forest', currentStageId: 'forest-1', riftFloor: 4, gold: 200, forgottenSouls: 3, paragon: { level: 2, allocations: { primary: 1, crit: 1, attackSpeed: 0, allResist: 0 } } };

describe('M5 存档与大秘境', () => {
  it('序列化并解析存档字段', () => { expect(parseSave(serializeSave(save))).toMatchObject({ version: 3, riftFloor: 4, gold: 200, paragon: save.paragon }); });
  it('离线收益最多按八小时计算', () => { const result = calculateOfflineSummary(0, OFFLINE_CAP_MS * 2); expect(result.elapsedMs).toBe(OFFLINE_CAP_MS); expect(result.gold).toBe(8 * 60 * 8); });
  it('巅峰分配提升主属性、暴击与抗性', () => { const allocation: ParagonData = { level: 3, allocations: { primary: 1, crit: 1, attackSpeed: 0, allResist: 1 } }; const base = calculateCombatStats(HEROES[0], 70); const enhanced = calculateCombatStats(HEROES[0], 70, [], [], allocation); expect(enhanced.damage).toBeGreaterThan(base.damage); expect(enhanced.critChance).toBeGreaterThan(base.critChance); expect(enhanced.allResist).toBeGreaterThan(base.allResist); expect(enhanced.paragonLevel).toBe(3); });
  it('常规通关解锁下一层，限时内通关跳三层', () => { expect(getRiftProgression(5, 5, 121)).toEqual({ unlockedTier: 6, nextTier: 6 }); expect(getRiftProgression(5, 5, 120)).toEqual({ unlockedTier: 8, nextTier: 8 }); });
});
