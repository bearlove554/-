import { create } from 'zustand';
import { HEROES, HERO_BY_ID } from '@/data/heroes';
import { DEFAULT_STAGE_ID } from '@/data/stages';
import { calculateCombatStats } from '@/engine/stats';
import type { CombatLogEntry, EquipmentItem, EquipSlot, GamePanel, GameSpeed, HeroId, HeroRuntime, SaveData } from '@/types/game';

export interface EngineCallbacks { onUltimate?: (heroId: HeroId) => void; onStageChange?: () => void; }
export interface GameState {
  party: Record<HeroId, HeroRuntime>; partyOrder: HeroId[]; bag: EquipmentItem[]; equipped: Record<HeroId, Partial<Record<EquipSlot, EquipmentItem>>>; currentChapter: string; currentStageId: string; riftFloor: number; riftProgress: number; inRift: boolean; autoUlt: boolean; gameSpeed: GameSpeed; gold: number; forgottenSouls: number; combatLog: CombatLogEntry[]; selectedHeroId: HeroId; activePanel: GamePanel; engine: EngineCallbacks;
  setActivePanel: (panel: GamePanel) => void; setSelectedHero: (heroId: HeroId) => void; setStage: (stageId: string, chapterId?: string) => void; setRiftMode: (enabled: boolean) => void; setRiftFloor: (floor: number) => void; setRiftProgress: (progress: number) => void; toggleAutoUlt: () => void; setGameSpeed: (speed: GameSpeed) => void; updateHero: (heroId: HeroId, patch: Partial<HeroRuntime>) => void; gainXp: (heroId: HeroId, amount: number) => void; addGold: (amount: number) => void; addSouls: (amount: number) => void; addItem: (item: EquipmentItem) => void; addCombatLog: (entry: Omit<CombatLogEntry, 'id' | 'at'>) => void; castUltimate: (heroId: HeroId) => boolean; registerEngine: (callbacks: EngineCallbacks) => void; equipItem: (heroId: HeroId, item: EquipmentItem) => void; exportSave: () => SaveData;
}

const xpForLevel = (level: number): number => Math.round(100 * Math.pow(level, 1.28));
const createRuntime = (heroId: HeroId): HeroRuntime => { const hero = HERO_BY_ID[heroId]; const stats = calculateCombatStats(hero, 1); return { id: heroId, level: 1, xp: 0, xpToNext: xpForLevel(1), hp: stats.maxHp, maxHp: stats.maxHp, mp: stats.maxMp, maxMp: stats.maxMp, ultimateEnergy: 0, alive: true, dps: Math.round(stats.damage * stats.attackSpeed), stats }; };
const initialParty = Object.fromEntries(HEROES.map((hero) => [hero.id, createRuntime(hero.id)])) as Record<HeroId, HeroRuntime>;
const initialEquipped = Object.fromEntries(HEROES.map((hero) => [hero.id, {}])) as Record<HeroId, Partial<Record<EquipSlot, EquipmentItem>>>;

export const useGameStore = create<GameState>((set, get) => ({
  party: initialParty, partyOrder: HEROES.map((hero) => hero.id), bag: [], equipped: initialEquipped, currentChapter: 'forest', currentStageId: DEFAULT_STAGE_ID, riftFloor: 1, riftProgress: 0, inRift: false, autoUlt: true, gameSpeed: 1, gold: 1250, forgottenSouls: 0, combatLog: [{ id: 'boot', at: Date.now(), kind: 'system', message: '五雄集结，准备深入幽暗密林。' }], selectedHeroId: 'yanxiong', activePanel: 'heroes', engine: {},
  setActivePanel: (activePanel) => set({ activePanel }), setSelectedHero: (selectedHeroId) => set({ selectedHeroId }),
  setStage: (currentStageId, currentChapter) => { set((state) => ({ currentStageId, currentChapter: currentChapter ?? state.currentChapter, inRift: false, riftProgress: 0 })); get().engine.onStageChange?.(); },
  setRiftMode: (inRift) => { set({ inRift, riftProgress: 0 }); get().engine.onStageChange?.(); }, setRiftFloor: (riftFloor) => set({ riftFloor: Math.max(1, Math.min(1000, Math.floor(riftFloor))), riftProgress: 0 }), setRiftProgress: (riftProgress) => set({ riftProgress: Math.max(0, Math.min(100, riftProgress)) }), toggleAutoUlt: () => set((state) => ({ autoUlt: !state.autoUlt })), setGameSpeed: (gameSpeed) => set({ gameSpeed }),
  updateHero: (heroId, patch) => set((state) => ({ party: { ...state.party, [heroId]: { ...state.party[heroId], ...patch } } })),
  gainXp: (heroId, amount) => set((state) => { const current = state.party[heroId]; let level = current.level; let xp = current.xp + Math.max(0, amount); let xpToNext = current.xpToNext; while (xp >= xpToNext) { xp -= xpToNext; level += 1; xpToNext = xpForLevel(level); } const stats = calculateCombatStats(HERO_BY_ID[heroId], level); const leveled = level > current.level; return { party: { ...state.party, [heroId]: { ...current, level, xp, xpToNext, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: leveled ? stats.maxHp : Math.min(stats.maxHp, current.hp), mp: leveled ? stats.maxMp : Math.min(stats.maxMp, current.mp), dps: Math.round(stats.damage * stats.attackSpeed) } } }; }),
  addGold: (amount) => set((state) => ({ gold: Math.max(0, state.gold + amount) })), addSouls: (amount) => set((state) => ({ forgottenSouls: Math.max(0, state.forgottenSouls + amount) })), addItem: (item) => set((state) => ({ bag: [item, ...state.bag].slice(0, 60) })),
  addCombatLog: (entry) => set((state) => ({ combatLog: [{ ...entry, id: String(Date.now()) + '-' + Math.random(), at: Date.now() }, ...state.combatLog].slice(0, 80) })),
  castUltimate: (heroId) => { const hero = get().party[heroId]; if (!hero || hero.ultimateEnergy < 100 || !hero.alive) return false; set((state) => ({ party: { ...state.party, [heroId]: { ...state.party[heroId], ultimateEnergy: 0 } } })); get().addCombatLog({ kind: 'system', heroId, message: HERO_BY_ID[heroId].name + ' 释放了终极技能「' + HERO_BY_ID[heroId].skills[3].name + '」！' }); get().engine.onUltimate?.(heroId); return true; },
  registerEngine: (engine) => set({ engine }), equipItem: (heroId, item) => set((state) => ({ equipped: { ...state.equipped, [heroId]: { ...state.equipped[heroId], [item.slot]: item } }, bag: state.bag.filter((entry) => entry.id !== item.id) })),
  exportSave: () => { const state = get(); return { version: 1, savedAt: Date.now(), party: state.party, bag: state.bag, equipped: state.equipped, currentChapter: state.currentChapter, currentStageId: state.currentStageId, riftFloor: state.riftFloor, gold: state.gold, forgottenSouls: state.forgottenSouls }; },
}));

export const getHeroRuntime = (heroId: HeroId): HeroRuntime => useGameStore.getState().party[heroId];
