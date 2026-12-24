import type { GemType } from '@/data/gems';

export type BountyKind = 'kills' | 'stages' | 'bosses' | 'salvage';

export interface BountyTask {
  id: string;
  kind: BountyKind;
  title: string;
  target: number;
  progress: number;
  rewardGold: number;
  rewardSouls: number;
  rewardGemType: GemType;
  claimed: boolean;
}

const BOUNTY_TEMPLATES: Array<{
  kind: BountyKind;
  title: (target: number) => string;
  baseTarget: number;
  gold: number;
  souls: number;
  gem: GemType;
}> = [
  { kind: 'kills', title: (t) => `清剿 ${t} 只暗黑怪物`, baseTarget: 20, gold: 480, souls: 3, gem: 'ruby' },
  { kind: 'stages', title: (t) => `完成 ${t} 次关卡推图`, baseTarget: 3, gold: 650, souls: 5, gem: 'emerald' },
  { kind: 'bosses', title: (t) => `讨伐 ${t} 只首领或哥布林`, baseTarget: 2, gold: 720, souls: 6, gem: 'amethyst' },
  { kind: 'salvage', title: (t) => `分解或自动分解 ${t} 件装备`, baseTarget: 6, gold: 520, souls: 4, gem: 'diamond' },
];

export const createBountyBoard = (tier = 1, rng: () => number = Math.random): BountyTask[] => {
  const scale = 1 + Math.max(0, tier - 1) * 0.25;
  const pool = [...BOUNTY_TEMPLATES];
  const picked: BountyTask[] = [];
  while (picked.length < 3 && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    const tpl = pool.splice(idx, 1)[0];
    const target = Math.max(1, Math.round(tpl.baseTarget * (1 + Math.min(2, (tier - 1) * 0.15))));
    picked.push({
      id: `bounty-${tpl.kind}-${Date.now()}-${picked.length}-${Math.floor(rng() * 1000)}`,
      kind: tpl.kind,
      title: tpl.title(target),
      target,
      progress: 0,
      rewardGold: Math.round(tpl.gold * scale),
      rewardSouls: Math.round(tpl.souls * scale),
      rewardGemType: tpl.gem,
      claimed: false,
    });
  }
  return picked;
};

export const advanceBounties = (bounties: BountyTask[], kind: BountyKind, delta = 1): BountyTask[] => {
  if (delta <= 0) return bounties;
  let changed = false;
  const next = bounties.map((b) => {
    if (b.claimed || b.kind !== kind || b.progress >= b.target) return b;
    changed = true;
    return { ...b, progress: Math.min(b.target, b.progress + delta) };
  });
  return changed ? next : bounties;
};
