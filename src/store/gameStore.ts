import { create } from 'zustand';
import { HEROES, HERO_BY_ID } from '@/data/heroes';
import { ADVENTURE_STAGES, DEFAULT_STAGE_ID } from '@/data/stages';
import { getRetreatStageId } from '@/engine/vfx/atmosphere';
import { calculateCombatStats, calculateItemPower, getEffectiveSetPieceCount } from '@/engine/stats';
import { autoSalvage, chooseEnchantCandidate, enchantAffix, rollEquipmentItem, salvageItem } from '@/engine/loot';
import { CUBE_EXTRACT_COST, enhanceEquipmentItem, getEnhanceCost, getExtractablePower, MAX_ENHANCE_LEVEL } from '@/engine/cubeAndForge';
import { BLESSING_BY_ID, rollBlessingChoices, SHRINE_DEFS, type RoguelikeBlessing, type ShrineType } from '@/data/roguelike';
import { claimMilestoneOnce, evaluateMilestones, EXPEDITION_MILESTONES } from '@/data/milestones';
import { incrementSynergyCount, type SynergyId } from '@/data/synergies';
import { calculateOfflineSummary, loadFromStorage, saveToStorage } from '@/engine/save';
import { createIdleSessionStats, DEFAULT_IDLE_CONFIG, shouldAutoSalvage } from '@/engine/idle';
import { getTormentTier, MAX_TORMENT_LEVEL } from '@/data/torment';
import { gemKey, getGemDisplayName, MAX_GEM_TIER, rollRandomGemDrop, type GemType } from '@/data/gems';
import { advanceBounties, createBountyBoard, type BountyTask } from '@/data/bounties';
import { calculateCodexAura, extractCodexKeysFromItem, mergeCodexIds } from '@/engine/codexAura';
import { MASSACRE_WINDOW_MS } from '@/engine/massacre';
import { playSound } from '@/engine/audio';
import { SET_BY_ID } from '@/data/sets';
import { calculatePetAura, PET_BY_ID } from '@/data/pets';
import { buySetCrate, buyUniqueMysteryBox, blessItem } from '@/engine/merchant';
import type { AutoSkillStrategy } from '@/types/game';
import { getRiftProgression } from '@/engine/rift';
import { autoAllocateSkills as recommendSkills, canAllocateNode, createSkillTrees, modifyTreeSkill, respecSkillTree } from '@/data/skillTrees';
import type { Affix, CombatLogEntry, CubeActive, CubeSlot, EquipmentItem, EquipSlot, GamePanel, GameSpeed, HeroId, HeroRuntime, IdleConfig, IdleSessionStats, LootToast, ParagonData, SalvageMaterials, SaveData } from '@/types/game';
import { CloudSaveError, createCloudProvider, detectSaveConflict, hashPassphrase, saveSupabaseConfig, summarizeSave, type CloudSaveRecord, type CloudSaveProvider, type LeaderboardEntry, type SaveSummary } from '@/engine/cloudSave';

export interface EngineCallbacks { onUltimate?: (heroId: HeroId) => void; onStageChange?: () => void; onContinue?: () => void; onRetry?: () => void; onRetreat?: () => void; }
export interface DefeatSummary { stageName: string; isRift: boolean; riftFloor: number; waveReached: number; totalWaves: number; canRetreat: boolean; retreatLabel: string; }
export interface UltimateCutInData { id: string; heroId: HeroId; skillName: string; color: string; at: number; }
export interface BossHudInfo { id: string; name: string; hp: number; maxHp: number; tier: 'boss' | 'guardian' | 'goblin'; grievousWounds: number; escapeSec?: number; focused: boolean; }
export interface VictorySummary { createdAt: number; stageName: string; isRift: boolean; riftFloor: number; gold: number; souls: number; xp: number; items: EquipmentItem[]; pets: string[]; nextLabel: string; durationMs: number; paused: boolean; }
export interface CombatMeterStats { damage: number; tanked: number; healing: number; }
export interface CloudProfile { slotId: string; playerName: string; remembered: boolean; }
export interface CloudConflict { local: SaveSummary; cloud: SaveSummary; payload: SaveData; record: CloudSaveRecord; }
export interface GameState {
  cloudModalOpen: boolean; cloudStatus: 'local' | 'idle' | 'syncing' | 'synced' | 'error' | 'conflict'; cloudLastSyncedAt?: number; cloudError?: string; cloudProfile?: CloudProfile; cloudPassphraseHash?: string; cloudConflict?: CloudConflict; leaderboard: LeaderboardEntry[]; cloudProvider: CloudSaveProvider;
  party: Record<HeroId, HeroRuntime>; strategies: Record<HeroId, AutoSkillStrategy>; ownedPetIds: string[]; activePetIds: string[]; partyOrder: HeroId[]; bag: EquipmentItem[]; equipped: Record<HeroId, Partial<Record<EquipSlot, EquipmentItem>>>; currentChapter: string; currentStageId: string; riftFloor: number; riftUnlockedTier: number; riftProgress: number; riftTimeLeft: number; riftBestTime: number; inRift: boolean; guardianSpawned: boolean; paragon: ParagonData; ownedPowerIds: string[]; skillTrees: Record<HeroId, string[]>; combatMeter: Record<HeroId, CombatMeterStats>; synergyCounts: Record<SynergyId, number>; claimedMilestones: string[]; cubeExtractedIds: string[]; cubeActive: CubeActive; winStreak: number; activeBlessings: string[]; pendingBlessingChoices: RoguelikeBlessing[]; activeShrine?: { type: ShrineType; expiresAt: number }; bossHud?: BossHudInfo; massacreCount: number; massacreExpiresAt: number; tormentLevel: number; gems: Record<string, number>; codexIds: string[]; bounties: BountyTask[]; bountiesCompleted: number; idleConfig: IdleConfig; idleStats: IdleSessionStats; audio: { muted: boolean; volume: number }; offlineSummary?: { gold: number; xp: number; elapsedMs: number; lootCount: number }; victorySummary?: VictorySummary; defeatSummary?: DefeatSummary; ultimateCutIn?: UltimateCutInData; trialBackup?: { heroId: HeroId; equipped: Partial<Record<EquipSlot, EquipmentItem>>; runtime: HeroRuntime }; autoUlt: boolean; autoAdvance: boolean; gameSpeed: GameSpeed; gold: number; forgottenSouls: number; materials: SalvageMaterials; combatLog: CombatLogEntry[]; lootToasts: LootToast[]; selectedHeroId: HeroId; activePanel: GamePanel; selectedMysticItemId?: string; enchantCandidates: Affix[]; engine: EngineCallbacks;
  setActivePanel: (panel: GamePanel) => void; setCloudModalOpen: (open: boolean) => void; configureCloud: (profile: Omit<CloudProfile, 'remembered'> & { passphrase: string; remembered: boolean }) => Promise<void>; uploadCloud: () => Promise<void>; pullCloud: () => Promise<void>; refreshLeaderboard: () => Promise<void>; resolveCloudLoad: () => void; resolveCloudOverwrite: () => Promise<void>; disconnectCloud: () => void; setCloudConfig: (url: string, anonKey: string) => void; setAutoSkillStrategy: (heroId: HeroId, strategy: AutoSkillStrategy) => void; capturePet: (petId: string) => void; toggleActivePet: (petId: string) => void; buySetCrate: (heroId: HeroId) => EquipmentItem | undefined; buyUniqueMysteryBox: () => EquipmentItem | undefined; useGodBlessingScroll: (item: EquipmentItem) => boolean; setSelectedHero: (heroId: HeroId) => void; setStage: (stageId: string, chapterId?: string) => void; setRiftMode: (enabled: boolean) => void; setRiftFloor: (floor: number) => void; setRiftProgress: (progress: number) => void; setRiftTimeLeft: (seconds: number) => void; clearRift: (clearTime: number) => void; toggleAutoUlt: () => void; toggleAutoAdvance: () => void; setGameSpeed: (speed: GameSpeed) => void; setAudio: (audio: Partial<GameState['audio']>) => void; dismissOfflineSummary: () => void; setVictorySummary: (summary?: VictorySummary) => void; setDefeatSummary: (summary?: DefeatSummary) => void; triggerUltimateCutIn: (heroId: HeroId, skillName?: string) => void; clearUltimateCutIn: (id?: string) => void; retryAfterDefeat: () => void; retreatAfterDefeat: () => void; toggleVictoryPause: () => void; continueAfterVictory: () => void; allocateParagon: (stat: keyof ParagonData['allocations']) => void; allocateNode: (heroId: HeroId, nodeId: string) => boolean; respecHeroSkills: (heroId: HeroId) => void; autoAllocateSkills: (heroId: HeroId) => void; recordCombat: (heroId: HeroId, stat: keyof CombatMeterStats, amount: number) => void; recordSynergy: (id: SynergyId) => void; claimMilestone: (id: string) => boolean; extractToCube: (itemId: string) => string | undefined; equipCubePower: (slot: CubeSlot, powerId?: string) => void; enhanceItem: (itemId: string) => { ok: boolean; message: string }; incrementWinStreak: () => void; pickBlessing: (blessingId: string) => void; activateShrine: (type: ShrineType) => void; resetRunRoguelike: () => void; setBossHud: (bossHud?: BossHudInfo) => void; setTormentLevel: (level: number) => void; toggleLockItem: (itemId: string) => void; addGem: (type: GemType, tier: number, count?: number) => void; upgradeGem: (type: GemType, tier: number) => { ok: boolean; message: string }; socketGem: (itemId: string, type: GemType, tier: number) => { ok: boolean; message: string }; unsocketGem: (itemId: string) => { ok: boolean; message: string }; claimBounty: (bountyId: string) => boolean; setIdleConfig: (patch: Partial<IdleConfig>) => void; resetIdleStats: () => void; recordIdleKill: (isBossOrGoblin?: boolean) => void; recordIdleStageClear: () => void; receiveDropItem: (item: EquipmentItem) => { kept: boolean; salvagedGold: number }; claimOfflineRewards: () => void; autoEquipBetter: (heroId: HeroId) => void; autoEquipAll: () => number; castAllReadyUltimates: () => number; resetCombatMeter: () => void; trySet: (heroId: HeroId) => void; importSave: (save: SaveData) => void; resetSave: () => void; updateHero: (heroId: HeroId, patch: Partial<HeroRuntime>) => void; gainXp: (heroId: HeroId, amount: number) => void; addGold: (amount: number) => void; addSouls: (amount: number) => void; addItem: (item: EquipmentItem) => void; addLootToast: (item: EquipmentItem) => void; dismissLootToast: (id: string) => void; addCombatLog: (entry: Omit<CombatLogEntry, 'id' | 'at'>) => void; castUltimate: (heroId: HeroId) => boolean; registerEngine: (callbacks: EngineCallbacks) => void; equipItem: (heroId: HeroId, item: EquipmentItem) => void; salvageOne: (item: EquipmentItem) => void; salvageBasics: () => void; beginEnchant: (item: EquipmentItem, index: number) => void; chooseEnchant: (candidate: Affix) => void; exportSave: () => SaveData;
}

const xpForLevel = (level: number): number => Math.round(100 * Math.pow(level, 1.28));
const createRuntime = (heroId: HeroId): HeroRuntime => { const hero = HERO_BY_ID[heroId]; const stats = calculateCombatStats(hero, 1); return { id: heroId, level: 1, xp: 0, xpToNext: xpForLevel(1), hp: stats.maxHp, maxHp: stats.maxHp, mp: stats.maxMp, maxMp: stats.maxMp, ultimateEnergy: 0, alive: true, dps: Math.round(stats.damage * stats.attackSpeed), stats }; };
const initialParty = Object.fromEntries(HEROES.map((hero) => [hero.id, createRuntime(hero.id)])) as Record<HeroId, HeroRuntime>;
const initialEquipped = Object.fromEntries(HEROES.map((hero) => [hero.id, {}])) as Record<HeroId, Partial<Record<EquipSlot, EquipmentItem>>>;

const existingSave = loadFromStorage();
const defaultParagon: ParagonData = { level: 0, allocations: { primary: 0, crit: 0, attackSpeed: 0, allResist: 0 } };
const defaultStrategies = Object.fromEntries(HEROES.map((hero) => [hero.id, existingSave?.strategies?.[hero.id] ?? 'balanced'])) as Record<HeroId, AutoSkillStrategy>;
const defaultPets = existingSave?.ownedPetIds ?? [];
const defaultActivePets = (existingSave?.activePetIds ?? []).filter((id) => PET_BY_ID[id]).slice(0, 2);
const currentPetAura = (activePetIds: string[]): ReturnType<typeof calculatePetAura> => calculatePetAura(activePetIds);
const starterGems = (): Record<string, number> => ({ 'ruby-1': 2, 'emerald-1': 2, 'amethyst-1': 2, 'diamond-1': 2 });
const initialCodexIds = existingSave
  ? mergeCodexIds(
      existingSave.codexIds ?? [],
      [...(existingSave.bag ?? []), ...Object.values(existingSave.equipped ?? {}).flatMap((slots) => Object.values(slots ?? {}))],
      existingSave.ownedPetIds ?? [],
    )
  : [];
export const useGameStore = create<GameState>((set, get) => ({
  party: existingSave?.party ?? initialParty, strategies: defaultStrategies, ownedPetIds: defaultPets, activePetIds: defaultActivePets, partyOrder: HEROES.map((hero) => hero.id), bag: existingSave?.bag ?? [], equipped: existingSave?.equipped ?? initialEquipped, currentChapter: existingSave?.currentChapter ?? 'forest', currentStageId: existingSave?.currentStageId ?? DEFAULT_STAGE_ID, riftFloor: existingSave?.riftFloor ?? 1, riftUnlockedTier: existingSave?.riftFloor ?? 1, riftProgress: 0, riftTimeLeft: 180, riftBestTime: existingSave?.riftBestTime ?? 0, inRift: false, guardianSpawned: false, paragon: existingSave?.paragon ?? defaultParagon, ownedPowerIds: existingSave?.ownedPowerIds ?? [], skillTrees: existingSave?.skillTrees ?? createSkillTrees(), combatMeter: Object.fromEntries(HEROES.map((hero) => [hero.id, { damage: 0, tanked: 0, healing: 0 }])) as Record<HeroId, CombatMeterStats>, synergyCounts: { 'bear-peng': 0, 'si-shuo': 0, 'brothers-rookie': 0 }, claimedMilestones: existingSave?.claimedMilestones ?? [], cubeExtractedIds: existingSave?.cubeExtractedIds ?? [], cubeActive: existingSave?.cubeActive ?? {}, winStreak: 0, activeBlessings: [], pendingBlessingChoices: [], activeShrine: undefined, bossHud: undefined, massacreCount: 0, massacreExpiresAt: 0, tormentLevel: existingSave?.tormentLevel ?? 0, gems: existingSave?.gems ?? starterGems(), codexIds: initialCodexIds, bounties: createBountyBoard(Math.floor((existingSave?.bountiesCompleted ?? 0) / 3) + 1), bountiesCompleted: existingSave?.bountiesCompleted ?? 0, idleConfig: { ...DEFAULT_IDLE_CONFIG, ...(existingSave?.idleConfig ?? {}) }, idleStats: createIdleSessionStats(), audio: existingSave?.audio ?? { muted: false, volume: 0.55 }, offlineSummary: existingSave ? calculateOfflineSummary(existingSave.savedAt) : undefined, defeatSummary: undefined, ultimateCutIn: undefined, autoUlt: true, autoAdvance: true, gameSpeed: 1, gold: existingSave?.gold ?? 1250, forgottenSouls: existingSave?.forgottenSouls ?? 0, materials: existingSave?.materials ?? { reusableParts: 0, arcaneDust: 0, forgottenSouls: 0 }, cloudModalOpen: false, cloudStatus: 'local', cloudLastSyncedAt: undefined, cloudError: undefined, cloudProfile: undefined, cloudPassphraseHash: undefined, cloudConflict: undefined, leaderboard: [], cloudProvider: createCloudProvider(), combatLog: [{ id: 'boot', at: Date.now(), kind: 'system', message: '五雄集结，准备深入幽暗密林。' }], lootToasts: [], selectedHeroId: 'yanxiong', activePanel: 'heroes', enchantCandidates: [], engine: {},
  setActivePanel: (activePanel) => set({ activePanel }),
  setCloudModalOpen: (cloudModalOpen) => set({ cloudModalOpen }),
  setCloudConfig: (url, anonKey) => { saveSupabaseConfig({ url, anonKey }); set({ cloudProvider: createCloudProvider(), cloudStatus: 'idle', cloudError: undefined }); },
  configureCloud: async ({ slotId, playerName, passphrase, remembered }) => {
    const normalizedSlot = slotId.trim(); const normalizedName = playerName.trim();
    if (!normalizedSlot || !normalizedName || !passphrase) throw new CloudSaveError('INVALID_PROFILE', '请填写玩家昵称、存档 ID 和专属口令。');
    const provider = get().cloudProvider; const passphraseHash = await hashPassphrase(passphrase);
    set({ cloudStatus: 'syncing', cloudError: undefined, cloudProvider: provider });
    try {
      const record = await provider.loadCloudSave(normalizedSlot, passphraseHash); const local = summarizeSave(get().exportSave()); const cloud = { ...summarizeSave(record.payload), updatedAt: record.updatedAt }; const conflict = detectSaveConflict(local, cloud);
      set({ cloudProfile: { slotId: normalizedSlot, playerName: normalizedName || record.playerName, remembered }, cloudPassphraseHash: passphraseHash, cloudStatus: conflict === 'none' ? 'synced' : 'conflict', cloudLastSyncedAt: conflict === 'none' ? Date.now() : undefined, cloudConflict: conflict === 'none' ? undefined : { local, cloud, payload: record.payload, record } });
      if (conflict === 'none') get().importSave(record.payload);
    } catch (error) {
      if (error instanceof CloudSaveError && error.code === 'CLOUD_SAVE_NOT_FOUND') { set({ cloudProfile: { slotId: normalizedSlot, playerName: normalizedName, remembered }, cloudPassphraseHash: passphraseHash, cloudStatus: 'idle', cloudError: '云端暂无此存档，可以直接上传当前本地进度。' }); return; }
      const message = error instanceof Error ? error.message : '云端绑定失败。'; set({ cloudStatus: 'error', cloudError: message }); throw error;
    }
  },
  uploadCloud: async () => {
    const state = get(); if (!state.cloudProfile || !state.cloudPassphraseHash) { set({ cloudError: '请先绑定云端存档。' }); return; } if (state.cloudConflict) { set({ cloudStatus: 'conflict', cloudError: '请先处理存档冲突，不能直接覆盖。' }); return; }
    set({ cloudStatus: 'syncing', cloudError: undefined });
    try { const save = state.exportSave(); const summary = summarizeSave(save); const record = await state.cloudProvider.upsertCloudSave({ slotId: state.cloudProfile.slotId, passphraseHash: state.cloudPassphraseHash, playerName: state.cloudProfile.playerName, payload: save, highestRift: summary.highestRift, maxLevel: summary.maxLevel, bestTimeSec: save.riftBestTime ?? 0, totalDps: Math.round(Object.values(state.party).reduce((total, hero) => total + hero.dps, 0)) }); set({ cloudStatus: 'synced', cloudLastSyncedAt: record.updatedAt || Date.now(), cloudError: undefined }); } catch (error) { set({ cloudStatus: 'error', cloudError: error instanceof Error ? error.message : '上传失败。' }); throw error; }
  },
  pullCloud: async () => {
    const state = get(); if (!state.cloudProfile || !state.cloudPassphraseHash) { set({ cloudError: '请先绑定云端存档。' }); return; }
    set({ cloudStatus: 'syncing', cloudError: undefined });
    try { const record = await state.cloudProvider.loadCloudSave(state.cloudProfile.slotId, state.cloudPassphraseHash); const local = summarizeSave(state.exportSave()); const cloud = { ...summarizeSave(record.payload), updatedAt: record.updatedAt }; const conflict = detectSaveConflict(local, cloud); if (conflict !== 'none') { set({ cloudStatus: 'conflict', cloudConflict: { local, cloud, payload: record.payload, record }, cloudError: '检测到本地与云端进度不同，请选择保留哪一份。' }); return; } get().importSave(record.payload); set({ cloudStatus: 'synced', cloudLastSyncedAt: record.updatedAt || Date.now(), cloudConflict: undefined }); } catch (error) { set({ cloudStatus: 'error', cloudError: error instanceof Error ? error.message : '拉取失败。' }); throw error; }
  },
  refreshLeaderboard: async () => { try { const leaderboard = await get().cloudProvider.getRiftLeaderboard(20); set({ leaderboard, cloudError: undefined }); } catch (error) { set({ cloudError: error instanceof Error ? error.message : '排行榜加载失败。' }); throw error; } },
  resolveCloudLoad: () => { const conflict = get().cloudConflict; if (!conflict) return; get().importSave(conflict.payload); set({ cloudConflict: undefined, cloudStatus: 'synced', cloudLastSyncedAt: conflict.record.updatedAt || Date.now(), cloudError: undefined }); },
  resolveCloudOverwrite: async () => { set({ cloudConflict: undefined }); await get().uploadCloud(); },
  disconnectCloud: () => set({ cloudProfile: undefined, cloudPassphraseHash: undefined, cloudConflict: undefined, cloudStatus: 'local', cloudError: undefined, cloudLastSyncedAt: undefined }),
  setAutoSkillStrategy: (heroId, strategy) => { set((state) => ({ strategies: { ...state.strategies, [heroId]: strategy } })); saveToStorage(get().exportSave()); },
  capturePet: (petId) => { if (!PET_BY_ID[petId]) return; set((state) => ({ ownedPetIds: state.ownedPetIds.includes(petId) ? state.ownedPetIds : [...state.ownedPetIds, petId], codexIds: state.codexIds.includes(`pet:${petId}`) ? state.codexIds : [...state.codexIds, `pet:${petId}`] })); saveToStorage(get().exportSave()); },
  toggleActivePet: (petId) => { if (!PET_BY_ID[petId]) return; const current = get(); const activePetIds = current.activePetIds.includes(petId) ? current.activePetIds.filter((id) => id !== petId) : current.activePetIds.length < 2 ? [...current.activePetIds, petId] : current.activePetIds; set((state) => { const party = Object.fromEntries(HEROES.map((hero) => { const runtime = state.party[hero.id]; const equipment = Object.values(state.equipped[hero.id]).filter((item): item is EquipmentItem => Boolean(item)); const stats = calculateCombatStats(hero, runtime.level, equipment, [], state.paragon, state.skillTrees[hero.id], currentPetAura(activePetIds)); return [hero.id, { ...runtime, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: Math.min(runtime.hp, stats.maxHp), mp: Math.min(runtime.mp, stats.maxMp), dps: Math.round(stats.damage * stats.attackSpeed) }]; })) as Record<HeroId, HeroRuntime>; return { activePetIds, party }; }); saveToStorage(get().exportSave()); }, setSelectedHero: (selectedHeroId) => set({ selectedHeroId }),
  setStage: (currentStageId, currentChapter) => { set((state) => ({ currentStageId, currentChapter: currentChapter ?? state.currentChapter, inRift: false, riftProgress: 0 })); get().engine.onStageChange?.(); },
  setRiftMode: (inRift) => { set({ inRift, riftProgress: 0, riftTimeLeft: 180, guardianSpawned: false }); get().engine.onStageChange?.(); }, setRiftFloor: (riftFloor) => set({ riftFloor: Math.max(1, Math.min(get().riftUnlockedTier, Math.floor(riftFloor))), riftProgress: 0 }), setRiftProgress: (riftProgress) => set({ riftProgress: Math.max(0, Math.min(100, riftProgress)) }), setRiftTimeLeft: (riftTimeLeft) => set({ riftTimeLeft: Math.max(0, riftTimeLeft) }), clearRift: (clearTime) => set((state) => { const progression = getRiftProgression(state.riftFloor, state.riftUnlockedTier, clearTime); return { riftUnlockedTier: progression.unlockedTier, riftFloor: progression.nextTier, riftBestTime: state.riftBestTime === 0 ? clearTime : Math.min(state.riftBestTime, clearTime), riftProgress: 100, inRift: false }; }), toggleAutoUlt: () => set((state) => ({ autoUlt: !state.autoUlt })), toggleAutoAdvance: () => set((state) => ({ autoAdvance: !state.autoAdvance })), setGameSpeed: (gameSpeed) => set({ gameSpeed }), setAudio: (audio) => set((state) => ({ audio: { ...state.audio, ...audio } })), dismissOfflineSummary: () => set({ offlineSummary: undefined }), setVictorySummary: (victorySummary) => set({ victorySummary }), setDefeatSummary: (defeatSummary) => set({ defeatSummary }), triggerUltimateCutIn: (heroId, skillName) => { const hero = HERO_BY_ID[heroId]; set({ ultimateCutIn: { id: `ultimate-${Date.now()}-${Math.random()}`, heroId, skillName: skillName ?? modifyTreeSkill(heroId, get().skillTrees[heroId], hero.skills[3]).name, color: hero.color, at: Date.now() } }); }, clearUltimateCutIn: (id) => set((state) => !id || state.ultimateCutIn?.id === id ? { ultimateCutIn: undefined } : state), retryAfterDefeat: () => { const state = get(); if (!state.defeatSummary) return; const party = Object.fromEntries(HEROES.map((hero) => { const runtime = state.party[hero.id]; return [hero.id, { ...runtime, hp: runtime.maxHp, mp: runtime.maxMp, alive: true }]; })) as Record<HeroId, HeroRuntime>; set({ party, defeatSummary: undefined, victorySummary: undefined, winStreak: 0, activeBlessings: [], pendingBlessingChoices: [], activeShrine: undefined }); get().engine.onRetry?.(); }, retreatAfterDefeat: () => { const state = get(); if (!state.defeatSummary) return; const currentStageId = getRetreatStageId(state.currentStageId); const stage = ADVENTURE_STAGES.find((entry) => entry.id === currentStageId) ?? ADVENTURE_STAGES[0]; const party = Object.fromEntries(HEROES.map((hero) => { const runtime = state.party[hero.id]; return [hero.id, { ...runtime, hp: runtime.maxHp, mp: runtime.maxMp, alive: true }]; })) as Record<HeroId, HeroRuntime>; set({ party, currentStageId: stage.id, currentChapter: stage.chapterId, inRift: false, riftProgress: 0, riftTimeLeft: 180, guardianSpawned: false, autoAdvance: false, defeatSummary: undefined, victorySummary: undefined, winStreak: 0, activeBlessings: [], pendingBlessingChoices: [], activeShrine: undefined }); get().engine.onRetreat?.(); }, toggleVictoryPause: () => set((state) => state.victorySummary ? { victorySummary: { ...state.victorySummary, paused: !state.victorySummary.paused } } : state), continueAfterVictory: () => { if (!get().victorySummary) return; set({ victorySummary: undefined }); get().engine.onContinue?.(); },
  allocateParagon: (stat) => set((state) => { if (!Object.values(state.party).some((hero) => hero.level >= 70) || Object.values(state.paragon.allocations).reduce((sum, count) => sum + count, 0) >= state.paragon.level) return state; const paragon = { ...state.paragon, allocations: { ...state.paragon.allocations, [stat]: state.paragon.allocations[stat] + 1 } }; const party = Object.fromEntries(HEROES.map((hero) => { const current = state.party[hero.id]; const stats = calculateCombatStats(hero, current.level, Object.values(state.equipped[hero.id]).filter((item): item is EquipmentItem => Boolean(item)), [], paragon, state.skillTrees[hero.id]); return [hero.id, { ...current, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, dps: Math.round(stats.damage * stats.attackSpeed) }]; })) as typeof state.party; return { paragon, party }; }),
  allocateNode: (heroId, nodeId) => { const state = get(); const allocated = state.skillTrees[heroId]; if (!canAllocateNode(heroId, state.party[heroId].level, allocated, nodeId)) return false; const next = [...allocated, nodeId]; const runtime = state.party[heroId]; const stats = calculateCombatStats(HERO_BY_ID[heroId], runtime.level, Object.values(state.equipped[heroId]).filter((item): item is EquipmentItem => Boolean(item)), [], state.paragon, next); set({ skillTrees: { ...state.skillTrees, [heroId]: next }, party: { ...state.party, [heroId]: { ...runtime, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, dps: Math.round(stats.damage * stats.attackSpeed) } } }); saveToStorage(get().exportSave()); return true; },
  respecHeroSkills: (heroId) => { set((state) => { const skillTrees={...state.skillTrees,[heroId]:respecSkillTree(heroId)}; const runtime=state.party[heroId]; const stats=calculateCombatStats(HERO_BY_ID[heroId],runtime.level,Object.values(state.equipped[heroId]).filter((item):item is EquipmentItem=>Boolean(item)),[],state.paragon,skillTrees[heroId]); return {skillTrees,party:{...state.party,[heroId]:{...runtime,stats,maxHp:stats.maxHp,maxMp:stats.maxMp,hp:Math.min(runtime.hp,stats.maxHp),dps:Math.round(stats.damage*stats.attackSpeed)}}}; }); saveToStorage(get().exportSave()); },
  autoAllocateSkills: (heroId) => { set((state) => { const skillTrees={...state.skillTrees,[heroId]:recommendSkills(heroId,state.party[heroId].level)}; const runtime=state.party[heroId]; const stats=calculateCombatStats(HERO_BY_ID[heroId],runtime.level,Object.values(state.equipped[heroId]).filter((item):item is EquipmentItem=>Boolean(item)),[],state.paragon,skillTrees[heroId]); return {skillTrees,party:{...state.party,[heroId]:{...runtime,stats,maxHp:stats.maxHp,maxMp:stats.maxMp,dps:Math.round(stats.damage*stats.attackSpeed)}}}; }); saveToStorage(get().exportSave()); },
  recordCombat: (heroId, stat, amount) => { if (amount <= 0) return; set((state) => ({ combatMeter: { ...state.combatMeter, [heroId]: { ...state.combatMeter[heroId], [stat]: state.combatMeter[heroId][stat] + Math.round(amount) } } })); },
  recordSynergy: (id) => set((state) => ({ synergyCounts: incrementSynergyCount(state.synergyCounts, id) })),
  extractToCube: (itemId) => {
    const state = get();
    const item = state.bag.find((entry) => entry.id === itemId);
    if (!item) return undefined;
    const power = getExtractablePower(item);
    if (!power) return undefined;
    if (state.cubeExtractedIds.includes(power.id)) return power.name;
    if (state.gold < CUBE_EXTRACT_COST.gold || state.forgottenSouls < CUBE_EXTRACT_COST.souls) return undefined;
    const nextExtracted = [...state.cubeExtractedIds, power.id];
    const nextActive = state.cubeActive[power.cubeSlot] ? state.cubeActive : { ...state.cubeActive, [power.cubeSlot]: power.id };
    const party = Object.fromEntries(HEROES.map((hero) => { const runtime = state.party[hero.id]; const equipment = Object.values(state.equipped[hero.id]).filter((entry): entry is EquipmentItem => Boolean(entry)); const stats = calculateCombatStats(hero, runtime.level, equipment, [], state.paragon, state.skillTrees[hero.id], currentPetAura(state.activePetIds), nextActive); return [hero.id, { ...runtime, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: Math.min(runtime.hp, stats.maxHp), dps: Math.round(stats.damage * stats.attackSpeed) }]; })) as Record<HeroId, HeroRuntime>;
    set({ bag: state.bag.filter((entry) => entry.id !== itemId), gold: state.gold - CUBE_EXTRACT_COST.gold, forgottenSouls: state.forgottenSouls - CUBE_EXTRACT_COST.souls, cubeExtractedIds: nextExtracted, cubeActive: nextActive, party });
    playSound('enchant');
    get().addCombatLog({ kind: 'loot', message: `卡奈魔盒已萃取威能「${power.name}」！` });
    saveToStorage(get().exportSave());
    return power.name;
  },
  equipCubePower: (slot, powerId) => {
    const state = get();
    if (powerId && !state.cubeExtractedIds.includes(powerId)) return;
    const nextActive: CubeActive = { ...state.cubeActive, [slot]: powerId || undefined };
    const party = Object.fromEntries(HEROES.map((hero) => { const runtime = state.party[hero.id]; const equipment = Object.values(state.equipped[hero.id]).filter((entry): entry is EquipmentItem => Boolean(entry)); const stats = calculateCombatStats(hero, runtime.level, equipment, [], state.paragon, state.skillTrees[hero.id], currentPetAura(state.activePetIds), nextActive); return [hero.id, { ...runtime, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: Math.min(runtime.hp, stats.maxHp), dps: Math.round(stats.damage * stats.attackSpeed) }]; })) as Record<HeroId, HeroRuntime>;
    set({ cubeActive: nextActive, party });
    playSound('enchant');
    saveToStorage(get().exportSave());
  },
  enhanceItem: (itemId) => {
    const state = get();
    const allItems = [...state.bag, ...Object.values(state.equipped).flatMap((slots) => Object.values(slots).filter((e): e is EquipmentItem => Boolean(e)))];
    const target = allItems.find((entry) => entry.id === itemId);
    if (!target) return { ok: false, message: '未找到目标装备。' };
    const cur = target.enhanceLevel ?? 0;
    if (cur >= MAX_ENHANCE_LEVEL) return { ok: false, message: '该装备已达到最高强化等级 +15。' };
    const cost = getEnhanceCost(cur);
    if (state.gold < cost.gold || state.materials.reusableParts < cost.parts || state.materials.arcaneDust < cost.dust || state.forgottenSouls < cost.souls) {
      return { ok: false, message: `材料不足：需 ${cost.gold}金` + (cost.parts ? ` / ${cost.parts}万用材料` : '') + (cost.dust ? ` / ${cost.dust}奥术之尘` : '') + (cost.souls ? ` / ${cost.souls}遗忘之魂` : '') };
    }
    const upgraded = enhanceEquipmentItem(target);
    const bag = state.bag.map((entry) => (entry.id === itemId ? upgraded : entry));
    const equipped = Object.fromEntries(Object.entries(state.equipped).map(([hId, slots]) => [hId, Object.fromEntries(Object.entries(slots).map(([sl, entry]) => [sl, entry?.id === itemId ? upgraded : entry]))])) as typeof state.equipped;
    const party = Object.fromEntries(HEROES.map((hero) => { const runtime = state.party[hero.id]; const equipment = Object.values(equipped[hero.id]).filter((entry): entry is EquipmentItem => Boolean(entry)); const stats = calculateCombatStats(hero, runtime.level, equipment, [], state.paragon, state.skillTrees[hero.id], currentPetAura(state.activePetIds), state.cubeActive); return [hero.id, { ...runtime, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: Math.min(runtime.hp, stats.maxHp), dps: Math.round(stats.damage * stats.attackSpeed) }]; })) as Record<HeroId, HeroRuntime>;
    set({
      gold: state.gold - cost.gold,
      forgottenSouls: state.forgottenSouls - cost.souls,
      materials: { ...state.materials, reusableParts: state.materials.reusableParts - cost.parts, arcaneDust: state.materials.arcaneDust - cost.dust },
      bag,
      equipped,
      party,
    });
    playSound('enchant');
    get().addCombatLog({ kind: 'system', message: `铁匠铺强化成功：${upgraded.name} 已提升至 +${upgraded.enhanceLevel}！` });
    saveToStorage(get().exportSave());
    return { ok: true, message: `强化成功！${upgraded.name} 已达到 +${upgraded.enhanceLevel}（全词条 +${(upgraded.enhanceLevel ?? 0) * 8}%）` };
  },
  incrementWinStreak: () => set((state) => ({ winStreak: state.winStreak + 1, pendingBlessingChoices: rollBlessingChoices(state.activeBlessings) })),
  pickBlessing: (blessingId) => {
    const def = BLESSING_BY_ID[blessingId];
    if (!def) return;
    set((state) => ({ activeBlessings: [...state.activeBlessings, blessingId].slice(-12), pendingBlessingChoices: [] }));
    playSound('level');
    get().addCombatLog({ kind: 'system', message: `⚡ 获得局内赐福「${def.name}」：${def.description}` });
    if (get().victorySummary) get().continueAfterVictory();
  },
  activateShrine: (type) => {
    const def = SHRINE_DEFS[type];
    set({ activeShrine: { type, expiresAt: Date.now() + def.durationMs } });
    playSound('ultimate');
    get().addCombatLog({ kind: 'system', message: `⚡ 激活战场神殿「${def.name}」：${def.description}` });
  },
  resetRunRoguelike: () => set({ winStreak: 0, activeBlessings: [], pendingBlessingChoices: [], activeShrine: undefined }),
  setBossHud: (bossHud) => set({ bossHud }),
  setTormentLevel: (level) => {
    const clamped = Math.max(0, Math.min(MAX_TORMENT_LEVEL, Math.floor(level || 0)));
    const tier = getTormentTier(clamped);
    set({ tormentLevel: clamped });
    get().addCombatLog({ kind: 'stage', message: `🔥 难度切换为「${tier.name}」：掉宝×${tier.lootMultiplier}，金币经验×${tier.goldXpMultiplier}！` });
    saveToStorage(get().exportSave());
    get().engine.onStageChange?.();
  },
  toggleLockItem: (itemId) => {
    set((state) => ({
      bag: state.bag.map((item) => (item.id === itemId ? { ...item, locked: !item.locked } : item)),
      equipped: Object.fromEntries(
        Object.entries(state.equipped).map(([hId, slots]) => [
          hId,
          Object.fromEntries(Object.entries(slots).map(([sl, item]) => [sl, item?.id === itemId ? { ...item, locked: !item.locked } : item])),
        ]),
      ) as typeof state.equipped,
    }));
    saveToStorage(get().exportSave());
  },
  addGem: (type, tier, count = 1) => {
    if (count <= 0) return;
    const key = gemKey(type, tier);
    set((state) => ({ gems: { ...state.gems, [key]: (state.gems[key] ?? 0) + count } }));
  },
  upgradeGem: (type, tier) => {
    if (tier >= MAX_GEM_TIER) return { ok: false, message: '已达到最高宝石阶位（无瑕皇家）。' };
    const fromKey = gemKey(type, tier);
    const toKey = gemKey(type, tier + 1);
    const state = get();
    if ((state.gems[fromKey] ?? 0) < 3) return { ok: false, message: `合成需要 3 颗${getGemDisplayName(type, tier)}。` };
    set({
      gems: {
        ...state.gems,
        [fromKey]: (state.gems[fromKey] ?? 0) - 3,
        [toKey]: (state.gems[toKey] ?? 0) + 1,
      },
    });
    playSound('enchant');
    saveToStorage(get().exportSave());
    return { ok: true, message: `合成成功：获得 1 颗${getGemDisplayName(type, tier + 1)}！` };
  },
  socketGem: (itemId, type, tier) => {
    const state = get();
    const key = gemKey(type, tier);
    if ((state.gems[key] ?? 0) < 1) return { ok: false, message: '该宝石数量不足。' };
    const all = [...state.bag, ...Object.values(state.equipped).flatMap((slots) => Object.values(slots).filter((e): e is EquipmentItem => Boolean(e)))];
    const target = all.find((e) => e.id === itemId);
    if (!target) return { ok: false, message: '未找到目标装备。' };
    const nextGems = { ...state.gems, [key]: (state.gems[key] ?? 0) - 1 };
    if (target.gem) {
      const oldKey = gemKey(target.gem.type, target.gem.tier);
      nextGems[oldKey] = (nextGems[oldKey] ?? 0) + 1;
    }
    const updated: EquipmentItem = { ...target, gem: { type, tier } };
    const bag = state.bag.map((e) => (e.id === itemId ? updated : e));
    const equipped = Object.fromEntries(
      Object.entries(state.equipped).map(([hId, slots]) => [
        hId,
        Object.fromEntries(Object.entries(slots).map(([sl, e]) => [sl, e?.id === itemId ? updated : e])),
      ]),
    ) as typeof state.equipped;
    const codexAura = calculateCodexAura(state.codexIds);
    const party = Object.fromEntries(
      HEROES.map((hero) => {
        const runtime = state.party[hero.id];
        const items = Object.values(equipped[hero.id]).filter((e): e is EquipmentItem => Boolean(e));
        const stats = calculateCombatStats(hero, runtime.level, items, [], state.paragon, state.skillTrees[hero.id], currentPetAura(state.activePetIds), state.cubeActive, codexAura);
        return [hero.id, { ...runtime, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: Math.min(runtime.hp, stats.maxHp), dps: Math.round(stats.damage * stats.attackSpeed) }];
      }),
    ) as Record<HeroId, HeroRuntime>;
    set({ gems: nextGems, bag, equipped, party });
    playSound('enchant');
    saveToStorage(get().exportSave());
    return { ok: true, message: `已将${getGemDisplayName(type, tier)}镶嵌至「${updated.name}」！` };
  },
  unsocketGem: (itemId) => {
    const state = get();
    const all = [...state.bag, ...Object.values(state.equipped).flatMap((slots) => Object.values(slots).filter((e): e is EquipmentItem => Boolean(e)))];
    const target = all.find((e) => e.id === itemId);
    if (!target || !target.gem) return { ok: false, message: '该装备未镶嵌宝石。' };
    const oldKey = gemKey(target.gem.type, target.gem.tier);
    const nextGems = { ...state.gems, [oldKey]: (state.gems[oldKey] ?? 0) + 1 };
    const updated: EquipmentItem = { ...target, gem: undefined };
    const bag = state.bag.map((e) => (e.id === itemId ? updated : e));
    const equipped = Object.fromEntries(
      Object.entries(state.equipped).map(([hId, slots]) => [
        hId,
        Object.fromEntries(Object.entries(slots).map(([sl, e]) => [sl, e?.id === itemId ? updated : e])),
      ]),
    ) as typeof state.equipped;
    const codexAura = calculateCodexAura(state.codexIds);
    const party = Object.fromEntries(
      HEROES.map((hero) => {
        const runtime = state.party[hero.id];
        const items = Object.values(equipped[hero.id]).filter((e): e is EquipmentItem => Boolean(e));
        const stats = calculateCombatStats(hero, runtime.level, items, [], state.paragon, state.skillTrees[hero.id], currentPetAura(state.activePetIds), state.cubeActive, codexAura);
        return [hero.id, { ...runtime, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: Math.min(runtime.hp, stats.maxHp), dps: Math.round(stats.damage * stats.attackSpeed) }];
      }),
    ) as Record<HeroId, HeroRuntime>;
    set({ gems: nextGems, bag, equipped, party });
    saveToStorage(get().exportSave());
    return { ok: true, message: '宝石已无损拆回宝石袋。' };
  },
  claimBounty: (bountyId) => {
    const state = get();
    const found = state.bounties.find((b) => b.id === bountyId);
    if (!found || found.claimed || found.progress < found.target) return false;
    const nextBounties = state.bounties.map((b) => (b.id === bountyId ? { ...b, claimed: true } : b));
    const nextCompleted = state.bountiesCompleted + 1;
    const allClaimed = nextBounties.every((b) => b.claimed);
    const gemTier = state.tormentLevel >= 3 ? 2 : 1;
    const nextGems = { ...state.gems, [gemKey(found.rewardGemType, gemTier)]: (state.gems[gemKey(found.rewardGemType, gemTier)] ?? 0) + 1 };
    let bonusItem: EquipmentItem | undefined;
    if (allClaimed) {
      const maxLv = Math.max(5, ...Object.values(state.party).map((h) => h.level));
      const roll = Math.random();
      bonusItem = rollEquipmentItem(maxLv, roll < 0.2 ? 'unique' : roll < 0.55 ? 'set' : 'legendary', Math.random);
      for (let i = 0; i < 3; i += 1) {
        const g = rollRandomGemDrop(state.tormentLevel);
        nextGems[gemKey(g.type, g.tier)] = (nextGems[gemKey(g.type, g.tier)] ?? 0) + 1;
      }
    }
    const nextCodex = bonusItem ? mergeCodexIds(state.codexIds, [bonusItem], []) : state.codexIds;
    set({
      gold: state.gold + found.rewardGold,
      forgottenSouls: state.forgottenSouls + found.rewardSouls,
      gems: nextGems,
      bountiesCompleted: nextCompleted,
      bounties: allClaimed ? createBountyBoard(Math.floor(nextCompleted / 3) + 1) : nextBounties,
      bag: bonusItem ? [bonusItem, ...state.bag].slice(0, 60) : state.bag,
      codexIds: nextCodex,
    });
    if (bonusItem) {
      get().addLootToast(bonusItem);
      get().addCombatLog({ kind: 'loot', message: `🎁 三连悬赏完成！开启赫拉迪姆魔盒获得「${bonusItem.name}」与 3 颗宝石！` });
    } else {
      get().addCombatLog({ kind: 'loot', message: `🗺 领取悬赏「${found.title}」：+${found.rewardGold}金、+${found.rewardSouls}魂、+1${getGemDisplayName(found.rewardGemType, gemTier)}！` });
    }
    playSound('level');
    saveToStorage(get().exportSave());
    return true;
  },
  setIdleConfig: (patch) => {
    set((state) => ({ idleConfig: { ...state.idleConfig, ...patch } }));
    saveToStorage(get().exportSave());
  },
  resetIdleStats: () => set({ idleStats: createIdleSessionStats() }),
  recordIdleKill: (isBossOrGoblin = false) =>
    set((state) => {
      const now = Date.now();
      const nextMassacre = state.massacreExpiresAt > now ? state.massacreCount + 1 : 1;
      return {
        massacreCount: nextMassacre,
        massacreExpiresAt: now + MASSACRE_WINDOW_MS,
        idleStats: { ...state.idleStats, kills: state.idleStats.kills + 1 },
        bounties: isBossOrGoblin ? advanceBounties(advanceBounties(state.bounties, 'kills', 1), 'bosses', 1) : advanceBounties(state.bounties, 'kills', 1),
      };
    }),
  recordIdleStageClear: () =>
    set((state) => ({
      idleStats: { ...state.idleStats, stagesCleared: state.idleStats.stagesCleared + 1 },
      bounties: advanceBounties(state.bounties, 'stages', 1),
    })),
  receiveDropItem: (item) => {
    const state = get();
    const newKeys = extractCodexKeysFromItem(item).filter((k) => !state.codexIds.includes(k));
    const nextCodex = newKeys.length > 0 ? [...state.codexIds, ...newKeys] : state.codexIds;
    if (shouldAutoSalvage(item, state.idleConfig.autoSalvage)) {
      const salvaged = salvageItem(item);
      set((s) => ({
        gold: s.gold + salvaged.gold,
        forgottenSouls: s.forgottenSouls + salvaged.materials.forgottenSouls,
        materials: {
          reusableParts: s.materials.reusableParts + salvaged.materials.reusableParts,
          arcaneDust: s.materials.arcaneDust + salvaged.materials.arcaneDust,
          forgottenSouls: s.materials.forgottenSouls + salvaged.materials.forgottenSouls,
        },
        codexIds: nextCodex,
        bounties: advanceBounties(s.bounties, 'salvage', 1),
        idleStats: {
          ...s.idleStats,
          goldEarned: s.idleStats.goldEarned + salvaged.gold,
          autoSalvagedCount: s.idleStats.autoSalvagedCount + 1,
        },
      }));
      return { kept: false, salvagedGold: salvaged.gold };
    }
    set((s) => ({
      bag: [item, ...s.bag].slice(0, 60),
      codexIds: nextCodex,
      idleStats: {
        ...s.idleStats,
        legendaryDrops: s.idleStats.legendaryDrops + (item.rarity === 'legendary' ? 1 : 0),
        setDrops: s.idleStats.setDrops + (item.rarity === 'set' ? 1 : 0),
        uniqueDrops: s.idleStats.uniqueDrops + (item.rarity === 'unique' ? 1 : 0),
        primalDrops: s.idleStats.primalDrops + (item.primal || item.quality === 'primal' ? 1 : 0),
      },
    }));
    return { kept: true, salvagedGold: 0 };
  },
  claimOfflineRewards: () => {
    const state = get();
    const summary = state.offlineSummary;
    if (!summary) return;
    state.addGold(summary.gold);
    state.partyOrder.forEach((heroId) => state.gainXp(heroId, summary.xp));
    const maxLv = Math.max(1, ...Object.values(state.party).map((h) => h.level));
    const count = summary.lootCount ?? 0;
    for (let i = 0; i < count; i += 1) {
      const roll = Math.random();
      const rarity = roll < 0.12 ? 'set' : roll < 0.45 ? 'legendary' : 'rare';
      const item = rollEquipmentItem(maxLv, rarity, Math.random);
      const res = get().receiveDropItem(item);
      if (res.kept) get().addLootToast(item);
    }
    if (count > 0) get().addCombatLog({ kind: 'loot', message: `离线远征额外带回 ${count} 件高阶战利品！` });
    set({ offlineSummary: undefined });
    saveToStorage(get().exportSave());
  },
  claimMilestone: (id) => { const state = get(); const found = evaluateMilestones({ party: state.party, equipped: state.equipped, skillTrees: state.skillTrees, currentChapter: state.currentChapter, ownedPetIds: state.ownedPetIds, riftUnlockedTier: state.riftUnlockedTier }, state.claimedMilestones).find((entry) => entry.milestone.id === id); if (!found || !found.complete || found.claimed) return false; const nextClaimed = claimMilestoneOnce(state.claimedMilestones, id, true); if (nextClaimed.length === state.claimedMilestones.length) return false; const def = EXPEDITION_MILESTONES.find((m) => m.id === id); const maxLv = Math.max(...Object.values(state.party).map((h) => h.level)); let rewardItem: EquipmentItem | undefined; if (def?.reward.item === 'legendary') rewardItem = rollEquipmentItem(Math.max(5, maxLv), 'legendary', Math.random); if (def?.reward.item === 'unique') rewardItem = rollEquipmentItem(Math.max(10, maxLv), 'unique', Math.random); set((s) => ({ claimedMilestones: nextClaimed, gold: s.gold + (def?.reward.gold ?? 0), forgottenSouls: s.forgottenSouls + (def?.reward.souls ?? 0), bag: rewardItem ? [rewardItem, ...s.bag].slice(0, 60) : s.bag })); if (rewardItem) get().addLootToast(rewardItem); playSound('level'); get().addCombatLog({ kind: 'loot', message: `领取远征里程碑「${def?.title ?? id}」奖励！` }); saveToStorage(get().exportSave()); return true; },
  autoEquipBetter: (heroId) => { set((state) => { let slots = { ...state.equipped[heroId] }; let bag = [...state.bag]; let changed = false; for (const candidate of [...bag].sort((a,b) => calculateItemPower(b)-calculateItemPower(a))) { const current = slots[candidate.slot]; if (calculateItemPower(candidate) <= (current ? calculateItemPower(current) : 0) || current?.rarity === 'unique' && candidate.rarity !== 'unique') continue; const oldCount = current?.setId ? getEffectiveSetPieceCount(Object.values(slots).filter((item): item is EquipmentItem => Boolean(item)), current.setId) : 0; const next = { ...slots, [candidate.slot]: candidate }; const newCount = current?.setId ? getEffectiveSetPieceCount(Object.values(next).filter((item): item is EquipmentItem => Boolean(item)), current.setId) : 0; if ([2,4,6].some((threshold) => oldCount >= threshold && newCount < threshold)) continue; slots=next; bag=bag.filter((item)=>item.id!==candidate.id); if(current)bag.push(current); changed=true; } if(!changed)return state; const runtime=state.party[heroId]; const stats=calculateCombatStats(HERO_BY_ID[heroId],runtime.level,Object.values(slots).filter((item):item is EquipmentItem=>Boolean(item)),[],state.paragon,state.skillTrees[heroId], currentPetAura(state.activePetIds), state.cubeActive); return { equipped:{...state.equipped,[heroId]:slots},bag,party:{...state.party,[heroId]:{...runtime,stats,maxHp:stats.maxHp,maxMp:stats.maxMp,hp:Math.min(runtime.hp,stats.maxHp),dps:Math.round(stats.damage*stats.attackSpeed)}} }; }); saveToStorage(get().exportSave()); },
  autoEquipAll: () => {
    let totalChanged = 0;
    set((state) => {
      const equipped = Object.fromEntries(HEROES.map((hero) => [hero.id, { ...state.equipped[hero.id] }])) as typeof state.equipped;
      let bag = [...state.bag];
      const tryEquipForHero = (heroId: HeroId, onlyMatchingSet: boolean): void => {
        const heroSetId = HERO_BY_ID[heroId].setId;
        const candidates = [...bag]
          .filter((item) => (!onlyMatchingSet ? true : item.setId === heroSetId))
          .sort((a, b) => calculateItemPower(b) - calculateItemPower(a));
        for (const candidate of candidates) {
          if (!bag.some((entry) => entry.id === candidate.id)) continue;
          if (!onlyMatchingSet && candidate.setId && candidate.setId !== heroSetId) continue;
          const slots = equipped[heroId];
          const current = slots[candidate.slot];
          if (calculateItemPower(candidate) <= (current ? calculateItemPower(current) : 0)) continue;
          if (current?.rarity === 'unique' && candidate.rarity !== 'unique') continue;
          const oldCount = current?.setId ? getEffectiveSetPieceCount(Object.values(slots).filter((item): item is EquipmentItem => Boolean(item)), current.setId) : 0;
          const next = { ...slots, [candidate.slot]: candidate };
          const newCount = current?.setId ? getEffectiveSetPieceCount(Object.values(next).filter((item): item is EquipmentItem => Boolean(item)), current.setId) : 0;
          if ([2, 4, 6].some((threshold) => oldCount >= threshold && newCount < threshold)) continue;
          equipped[heroId] = next;
          bag = bag.filter((item) => item.id !== candidate.id);
          if (current) bag.push(current);
          totalChanged += 1;
        }
      };
      HEROES.forEach((hero) => tryEquipForHero(hero.id, true));
      HEROES.forEach((hero) => tryEquipForHero(hero.id, false));
      if (totalChanged === 0) return state;
      const party = Object.fromEntries(
        HEROES.map((hero) => {
          const runtime = state.party[hero.id];
          const items = Object.values(equipped[hero.id]).filter((item): item is EquipmentItem => Boolean(item));
          const stats = calculateCombatStats(hero, runtime.level, items, [], state.paragon, state.skillTrees[hero.id], currentPetAura(state.activePetIds), state.cubeActive);
          return [hero.id, { ...runtime, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: Math.min(runtime.hp, stats.maxHp), dps: Math.round(stats.damage * stats.attackSpeed) }];
        }),
      ) as Record<HeroId, HeroRuntime>;
      return { equipped, bag, party };
    });
    if (totalChanged > 0) {
      playSound('enchant');
      get().addCombatLog({ kind: 'system', message: `⚡ 全队智能换装完成：共为五雄更新 ${totalChanged} 件更强装备！` });
      saveToStorage(get().exportSave());
    } else {
      get().addCombatLog({ kind: 'system', message: '全队当前装备已是背包中的最优配置。' });
    }
    return totalChanged;
  },
  castAllReadyUltimates: () => {
    let fired = 0;
    for (const hero of HEROES) {
      if (get().castUltimate(hero.id)) fired += 1;
    }
    return fired;
  },
  resetCombatMeter: () => set({ combatMeter: Object.fromEntries(HEROES.map((hero) => [hero.id, { damage: 0, tanked: 0, healing: 0 }])) as Record<HeroId, CombatMeterStats> }),
  trySet: (heroId) => { const prior = get(); if (prior.trialBackup) { const backup = prior.trialBackup; set({ equipped: { ...prior.equipped, [backup.heroId]: backup.equipped }, party: { ...prior.party, [backup.heroId]: backup.runtime }, trialBackup: undefined }); if (backup.heroId === heroId) return; } const config = HERO_BY_ID[heroId]; const setDef = SET_BY_ID[config.setId]; const slots: EquipSlot[] = ['helm', 'shoulders', 'chest', 'gloves', 'pants', 'boots']; const items = setDef.pieces.slice(0, 6).map((name, index): EquipmentItem => ({ id: `try-${heroId}-${index}`, name, rarity: 'set', slot: slots[index], level: 70, icon: '✦', affixes: [], setId: config.setId, setName: setDef.name })); const state = get(); const trialBackup = { heroId, equipped: state.equipped[heroId], runtime: state.party[heroId] }; const equipped = { ...state.equipped, [heroId]: { ...Object.fromEntries(Object.entries(state.equipped[heroId]).filter(([slot]) => !slots.includes(slot as EquipSlot))), ...Object.fromEntries(items.map((item) => [item.slot, item])) } }; const stats = calculateCombatStats(config, state.party[heroId].level, Object.values(equipped[heroId]).filter((item): item is EquipmentItem => Boolean(item)), [], state.paragon, state.skillTrees[heroId]); set({ equipped, party: { ...state.party, [heroId]: { ...state.party[heroId], stats, maxHp: stats.maxHp, maxMp: stats.maxMp } }, selectedHeroId: heroId, activePanel: 'heroes', trialBackup }); },
  importSave: (save) => { set({ party: save.party, strategies: { ...defaultStrategies, ...(save.strategies ?? {}) }, ownedPetIds: save.ownedPetIds ?? [], activePetIds: (save.activePetIds ?? []).slice(0, 2), bag: save.bag, equipped: save.equipped, currentChapter: save.currentChapter, currentStageId: save.currentStageId, riftFloor: save.riftFloor, riftUnlockedTier: save.riftFloor, gold: save.gold, forgottenSouls: save.forgottenSouls, materials: save.materials ?? { reusableParts: 0, arcaneDust: 0, forgottenSouls: 0 }, paragon: save.paragon ?? defaultParagon, riftBestTime: save.riftBestTime ?? 0, ownedPowerIds: save.ownedPowerIds ?? [], skillTrees: save.skillTrees ?? createSkillTrees(), claimedMilestones: save.claimedMilestones ?? [], cubeExtractedIds: save.cubeExtractedIds ?? [], cubeActive: save.cubeActive ?? {}, tormentLevel: save.tormentLevel ?? 0, gems: save.gems ?? starterGems(), codexIds: mergeCodexIds(save.codexIds ?? [], [...save.bag, ...Object.values(save.equipped).flatMap((s) => Object.values(s))], save.ownedPetIds ?? []), bountiesCompleted: save.bountiesCompleted ?? 0, bounties: createBountyBoard(Math.floor((save.bountiesCompleted ?? 0) / 3) + 1), idleConfig: { ...DEFAULT_IDLE_CONFIG, ...(save.idleConfig ?? {}) }, audio: save.audio ?? { muted: false, volume: 0.55 }, trialBackup: undefined }); saveToStorage(get().exportSave()); },
  resetSave: () => { localStorage.removeItem('five-heroes-diablo-save'); set({ party: initialParty, strategies: Object.fromEntries(HEROES.map((hero) => [hero.id, 'balanced'])) as Record<HeroId, AutoSkillStrategy>, ownedPetIds: [], activePetIds: [], bag: [], equipped: initialEquipped, currentChapter: 'forest', currentStageId: DEFAULT_STAGE_ID, riftFloor: 1, riftUnlockedTier: 1, riftProgress: 0, gold: 1250, forgottenSouls: 0, materials: { reusableParts: 0, arcaneDust: 0, forgottenSouls: 0 }, paragon: defaultParagon, ownedPowerIds: [], skillTrees: createSkillTrees(), claimedMilestones: [], cubeExtractedIds: [], cubeActive: {}, tormentLevel: 0, gems: starterGems(), codexIds: [], bountiesCompleted: 0, bounties: createBountyBoard(1), idleConfig: DEFAULT_IDLE_CONFIG, idleStats: createIdleSessionStats(), synergyCounts: { 'bear-peng': 0, 'si-shuo': 0, 'brothers-rookie': 0 }, combatMeter: Object.fromEntries(HEROES.map((hero) => [hero.id, { damage: 0, tanked: 0, healing: 0 }])) as Record<HeroId, CombatMeterStats>, riftBestTime: 0, inRift: false, trialBackup: undefined, defeatSummary: undefined, ultimateCutIn: undefined }); },
  updateHero: (heroId, patch) => set((state) => ({ party: { ...state.party, [heroId]: { ...state.party[heroId], ...patch } } })),
  gainXp: (heroId, amount) => set((state) => { const current = state.party[heroId]; const gained = Math.max(0, amount); let level = current.level; let xp = current.xp + gained; let xpToNext = current.xpToNext; let paragon = state.paragon; while (xp >= xpToNext) { xp -= xpToNext; if (level < 70) level += 1; else paragon = { ...paragon, level: paragon.level + 1 }; xpToNext = xpForLevel(level >= 70 ? 70 + paragon.level : level); } const leveled = level > current.level || paragon.level > state.paragon.level; const nextTree = leveled && state.idleConfig.autoSkillOnLevelUp ? recommendSkills(heroId, level) : state.skillTrees[heroId]; const skillTrees = nextTree === state.skillTrees[heroId] ? state.skillTrees : { ...state.skillTrees, [heroId]: nextTree }; const equipment = Object.values(state.equipped[heroId]).filter((item): item is EquipmentItem => Boolean(item)); const stats = calculateCombatStats(HERO_BY_ID[heroId], level, equipment, [], paragon, nextTree, currentPetAura(state.activePetIds), state.cubeActive); if (leveled) playSound('level'); return { paragon, skillTrees, idleStats: gained > 0 ? { ...state.idleStats, xpEarned: state.idleStats.xpEarned + gained } : state.idleStats, party: { ...state.party, [heroId]: { ...current, level, xp, xpToNext, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: leveled ? stats.maxHp : Math.min(stats.maxHp, current.hp), mp: leveled ? stats.maxMp : Math.min(stats.maxMp, current.mp), dps: Math.round(stats.damage * stats.attackSpeed) } } }; }),
  addGold: (amount) => set((state) => ({ gold: Math.max(0, state.gold + amount), idleStats: amount > 0 ? { ...state.idleStats, goldEarned: state.idleStats.goldEarned + amount } : state.idleStats })), addSouls: (amount) => set((state) => ({ forgottenSouls: Math.max(0, state.forgottenSouls + amount) })), addItem: (item) => set((state) => ({ bag: [item, ...state.bag].slice(0, 60) })), addLootToast: (item) => set((state) => ({ lootToasts: [{ id: `loot-${Date.now()}-${Math.random()}`, item, at: Date.now() }, ...state.lootToasts].slice(0, 4) })), dismissLootToast: (id) => set((state) => ({ lootToasts: state.lootToasts.filter((toast) => toast.id !== id) })),
  addCombatLog: (entry) => set((state) => ({ combatLog: [{ ...entry, id: String(Date.now()) + '-' + Math.random(), at: Date.now() }, ...state.combatLog].slice(0, 80) })),
  castUltimate: (heroId) => { const hero = get().party[heroId]; if (!hero || !get().skillTrees[heroId].includes(`${heroId}-skill-3`) || hero.ultimateEnergy < 100 || !hero.alive) return false; set((state) => ({ party: { ...state.party, [heroId]: { ...state.party[heroId], ultimateEnergy: 0 } } })); get().triggerUltimateCutIn(heroId); playSound('ultimate'); get().addCombatLog({ kind: 'system', heroId, message: HERO_BY_ID[heroId].name + ' 释放了终极技能「' + HERO_BY_ID[heroId].skills[3].name + '」！' }); get().engine.onUltimate?.(heroId); return true; },
  registerEngine: (engine) => set({ engine }),
  buySetCrate: (heroId) => { const state = get(); try { const purchase = buySetCrate({ forgottenSouls: state.forgottenSouls, gold: state.gold }, heroId, state.party[heroId].level); set({ forgottenSouls: purchase.wallet.forgottenSouls, gold: purchase.wallet.gold, bag: [purchase.result, ...state.bag].slice(0, 60) }); state.addLootToast(purchase.result); return purchase.result; } catch { return undefined; } },
  buyUniqueMysteryBox: () => { const state = get(); try { const purchase = buyUniqueMysteryBox({ forgottenSouls: state.forgottenSouls, gold: state.gold }, Math.max(...Object.values(state.party).map((hero) => hero.level))); set({ forgottenSouls: purchase.wallet.forgottenSouls, gold: purchase.wallet.gold, bag: [purchase.result, ...state.bag].slice(0, 60) }); state.addLootToast(purchase.result); return purchase.result; } catch { return undefined; } },
  useGodBlessingScroll: (item) => { const state = get(); try { const purchase = blessItem({ forgottenSouls: state.forgottenSouls, gold: state.gold }, item); const bag = state.bag.map((entry) => entry.id === item.id ? purchase.result : entry); const equipped = Object.fromEntries(Object.entries(state.equipped).map(([heroId, slots]) => [heroId, Object.fromEntries(Object.entries(slots).map(([slot, entry]) => [slot, entry?.id === item.id ? purchase.result : entry]))])) as typeof state.equipped; const party = Object.fromEntries(HEROES.map((hero) => { const runtime = state.party[hero.id]; const equipment = Object.values(equipped[hero.id]).filter((entry): entry is EquipmentItem => Boolean(entry)); const stats = calculateCombatStats(hero, runtime.level, equipment, [], state.paragon, state.skillTrees[hero.id], currentPetAura(state.activePetIds)); return [hero.id, { ...runtime, stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: Math.min(runtime.hp, stats.maxHp), mp: Math.min(runtime.mp, stats.maxMp), dps: Math.round(stats.damage * stats.attackSpeed) }]; })) as Record<HeroId, HeroRuntime>; set({ forgottenSouls: purchase.wallet.forgottenSouls, gold: purchase.wallet.gold, bag, equipped, party }); return true; } catch { return false; } },
  equipItem: (heroId, item) => { set((state) => { const previous = state.equipped[heroId][item.slot]; const equipped = { ...state.equipped[heroId], [item.slot]: item }; const stats = calculateCombatStats(HERO_BY_ID[heroId], state.party[heroId].level, Object.values(equipped).filter((entry): entry is EquipmentItem => Boolean(entry)), [], state.paragon, state.skillTrees[heroId], currentPetAura(state.activePetIds), state.cubeActive); return { equipped: { ...state.equipped, [heroId]: equipped }, bag: [...state.bag.filter((entry) => entry.id !== item.id), ...(previous ? [previous] : [])], party: { ...state.party, [heroId]: { ...state.party[heroId], stats, maxHp: stats.maxHp, maxMp: stats.maxMp, hp: Math.min(state.party[heroId].hp, stats.maxHp), mp: Math.min(state.party[heroId].mp, stats.maxMp), dps: Math.round(stats.damage * stats.attackSpeed) } } }; }); saveToStorage(get().exportSave()); },
  salvageOne: (item) => set((state) => { if (item.locked) return state; const result = salvageItem(item); return { bag: state.bag.filter((entry) => entry.id !== item.id), gold: state.gold + result.gold, forgottenSouls: state.forgottenSouls + result.materials.forgottenSouls, materials: { reusableParts: state.materials.reusableParts + result.materials.reusableParts, arcaneDust: state.materials.arcaneDust + result.materials.arcaneDust, forgottenSouls: state.materials.forgottenSouls + result.materials.forgottenSouls }, bounties: advanceBounties(state.bounties, 'salvage', 1) }; }),
  salvageBasics: () => set((state) => { const result = autoSalvage(state.bag); return { bag: result.kept, gold: state.gold + result.gold, forgottenSouls: state.forgottenSouls + result.materials.forgottenSouls, materials: { reusableParts: state.materials.reusableParts + result.materials.reusableParts, arcaneDust: state.materials.arcaneDust + result.materials.arcaneDust, forgottenSouls: state.materials.forgottenSouls + result.materials.forgottenSouls }, bounties: advanceBounties(state.bounties, 'salvage', result.salvaged.length) }; }),
  beginEnchant: (item, index) => set(() => { const preview = enchantAffix(item, index); return { selectedMysticItemId: item.id, enchantCandidates: preview.candidates }; }),
  chooseEnchant: (candidate) => set((state) => { const item = [...state.bag, ...Object.values(state.equipped).flatMap((entries) => Object.values(entries))].find((entry): entry is EquipmentItem => Boolean(entry) && entry.id === state.selectedMysticItemId); if (!item || item.enchantedAffixIndex === undefined) return state; const updated = chooseEnchantCandidate(item, item.enchantedAffixIndex, candidate); const bag = state.bag.map((entry) => entry.id === updated.id ? updated : entry); const equipped = Object.fromEntries(Object.entries(state.equipped).map(([heroId, slots]) => [heroId, Object.fromEntries(Object.entries(slots).map(([slot, entry]) => [slot, entry?.id === updated.id ? updated : entry]))])) as typeof state.equipped; playSound('enchant'); saveToStorage({ version: 3, savedAt: Date.now(), party: state.party, bag, equipped, currentChapter: state.currentChapter, currentStageId: state.currentStageId, riftFloor: state.riftFloor, gold: state.gold, forgottenSouls: state.forgottenSouls, materials: state.materials, paragon: state.paragon, audio: state.audio, riftBestTime: state.riftBestTime, ownedPowerIds: state.ownedPowerIds, skillTrees: state.skillTrees, strategies: state.strategies, ownedPetIds: state.ownedPetIds, activePetIds: state.activePetIds }); return { bag, equipped, enchantCandidates: [], selectedMysticItemId: updated.id }; }),
  exportSave: () => { const state = get(); const party = state.trialBackup ? { ...state.party, [state.trialBackup.heroId]: state.trialBackup.runtime } : state.party; const equipped = state.trialBackup ? { ...state.equipped, [state.trialBackup.heroId]: state.trialBackup.equipped } : state.equipped; return { version: 4, savedAt: Date.now(), party, bag: state.bag, equipped, currentChapter: state.currentChapter, currentStageId: state.currentStageId, riftFloor: state.riftFloor, gold: state.gold, forgottenSouls: state.forgottenSouls, materials: state.materials, paragon: state.paragon, audio: state.audio, riftBestTime: state.riftBestTime, ownedPowerIds: state.ownedPowerIds, skillTrees: state.skillTrees, claimedMilestones: state.claimedMilestones, cubeExtractedIds: state.cubeExtractedIds, cubeActive: state.cubeActive, tormentLevel: state.tormentLevel, gems: state.gems, codexIds: state.codexIds, bountiesCompleted: state.bountiesCompleted, idleConfig: state.idleConfig, strategies: state.strategies, ownedPetIds: state.ownedPetIds, activePetIds: state.activePetIds }; },
}));

export const getHeroRuntime = (heroId: HeroId): HeroRuntime => useGameStore.getState().party[heroId];
