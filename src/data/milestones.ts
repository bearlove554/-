import type { EquipmentItem, HeroId, HeroRuntime } from '@/types/game';
export interface MilestoneState { party: Record<HeroId, HeroRuntime>; equipped: Record<HeroId, Partial<Record<string, EquipmentItem>>>; skillTrees: Record<HeroId, string[]>; currentChapter: string; ownedPetIds: string[]; riftUnlockedTier: number; }
export interface ExpeditionMilestone { id: string; title: string; description: string; reward: { gold?: number; souls?: number; item?: 'legendary' | 'unique' }; }
export const EXPEDITION_MILESTONES: ExpeditionMilestone[] = [
 { id: 'ms-level-2', title: '初试锋芒', description: '任意主角达到 Lv.2', reward: { gold: 800 } },
 { id: 'ms-skill-node', title: '点亮天赋', description: '在技能树中点亮任意 1 个新节点', reward: { souls: 15 } },
 { id: 'ms-equip-3', title: '武装五雄', description: '全队累计穿戴至少 3 件装备', reward: { gold: 1500, souls: 20 } },
 { id: 'ms-chapter-2', title: '征服密林', description: '进入第 2 章「骸骨地窖」或更高章节', reward: { item: 'legendary' } },
 { id: 'ms-capture-pet', title: '萌宠相伴', description: '捕获至少 1 只变异宝宝', reward: { souls: 35 } },
 { id: 'ms-rift-3', title: '秘境先驱', description: '解锁大秘境第 3 层或更高', reward: { item: 'unique' } },
];
export interface MilestoneProgress { milestone: ExpeditionMilestone; complete: boolean; current: number; target: number; claimed: boolean; }
export const evaluateMilestones = (state: MilestoneState, claimedMilestones: string[] = []): MilestoneProgress[] => {
 const level = Math.max(...Object.values(state.party).map((hero) => hero.level));
 const nodes = Object.values(state.skillTrees).reduce((sum, entries) => sum + entries.filter((id) => !id.endsWith('-skill-0')).length, 0);
 const equipment = Object.values(state.equipped).reduce((sum, slots) => sum + Object.values(slots).filter(Boolean).length, 0);
 const chapter = state.currentChapter === 'forest' ? 1 : state.currentChapter === 'crypt' ? 2 : state.currentChapter === 'magma' ? 3 : state.currentChapter === 'abyss' ? 4 : 1;
 const values = [level, nodes, equipment, chapter, state.ownedPetIds.length, state.riftUnlockedTier];
 const targets = [2, 1, 3, 2, 1, 3];
 return EXPEDITION_MILESTONES.map((milestone, index) => ({ milestone, current: Math.min(values[index], targets[index]), target: targets[index], complete: values[index] >= targets[index], claimed: claimedMilestones.includes(milestone.id) }));
};
export const claimMilestoneOnce = (claimed: string[], id: string, complete: boolean): string[] => complete && !claimed.includes(id) && EXPEDITION_MILESTONES.some((entry) => entry.id === id) ? [...claimed, id] : claimed;
