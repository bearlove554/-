import type { HeroId } from '@/types/game';

export type SynergyId = 'bear-peng' | 'si-shuo' | 'brothers-rookie';
export interface SynergyDefinition { id: SynergyId; name: string; heroes: HeroId[]; description: string; }
export const SQUAD_SYNERGIES: SynergyDefinition[] = [
  { id: 'bear-peng', name: '熊彭联动 · 震荡爆燃', heroes: ['yanxiong', 'laopeng'], description: '言熊施放裂地斩或熊灵咆哮后 4 秒内，老彭范围伤害提高 30% 并附加灼烧。' },
  { id: 'si-shuo', name: '司硕连携 · 圣箭齐发', heroes: ['laosi', 'xiaoshuo'], description: '老司暴击为小硕回复 8 点终极能量；小硕治疗或护盾时发射 140% 攻击力的追踪圣光箭。' },
  { id: 'brothers-rookie', name: '大哥带飞 · 萌新觉醒', heroes: ['yanxiong', 'laopeng', 'laosi', 'xiaoshuo', 'wangmengxin'], description: '四位大哥施放终极技为王萌新叠层，4 层触发镜像轰炸并清空层数。' },
];
export const BEAR_PENG_WINDOW_MS = 4000;
export const BEAR_PENG_DAMAGE_BONUS = 0.3;
export const SI_SHUO_CRIT_ENERGY = 8;
export const SI_SHUO_ARROW_MULTIPLIER = 1.4;
export const ROOKIE_MAX_STACKS = 4;
export const ROOKIE_BOMBARDMENT_MULTIPLIER = 2.8;
export const isBearPengWindowActive = (activatedAt: number | undefined, now: number): boolean => activatedAt !== undefined && now - activatedAt >= 0 && now - activatedAt < BEAR_PENG_WINDOW_MS;
export const nextRookieSynergyStacks = (stacks: number): { stacks: number; triggered: boolean } => { const next = Math.min(ROOKIE_MAX_STACKS, Math.max(0, stacks) + 1); return next === ROOKIE_MAX_STACKS ? { stacks: 0, triggered: true } : { stacks: next, triggered: false }; };
export const incrementSynergyCount = (counts: Record<SynergyId, number>, id: SynergyId): Record<SynergyId, number> => ({ ...counts, [id]: counts[id] + 1 });
