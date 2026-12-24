import type { ReactElement } from 'react';
import { evaluateMilestones } from '@/data/milestones';
import { useGameStore } from '@/store/gameStore';

const formatReward = (reward: { gold?: number; souls?: number; item?: 'legendary' | 'unique' }): string => {
  const parts: string[] = [];
  if (reward.gold) parts.push(`${reward.gold.toLocaleString()}金`);
  if (reward.souls) parts.push(`${reward.souls}魂`);
  if (reward.item === 'legendary') parts.push('保底传奇×1');
  if (reward.item === 'unique') parts.push('紫金独特×1');
  return parts.join(' + ');
};

export function MilestoneBar(): ReactElement {
  const party = useGameStore((state) => state.party);
  const equipped = useGameStore((state) => state.equipped);
  const skillTrees = useGameStore((state) => state.skillTrees);
  const currentChapter = useGameStore((state) => state.currentChapter);
  const ownedPetIds = useGameStore((state) => state.ownedPetIds);
  const riftUnlockedTier = useGameStore((state) => state.riftUnlockedTier);
  const claimedMilestones = useGameStore((state) => state.claimedMilestones);
  const claimMilestone = useGameStore((state) => state.claimMilestone);

  const list = evaluateMilestones(
    { party, equipped, skillTrees, currentChapter, ownedPetIds, riftUnlockedTier },
    claimedMilestones,
  );
  const active = list.find((entry) => !entry.claimed);
  const doneCount = list.filter((entry) => entry.claimed).length;

  if (!active) {
    return (
      <div className="flex items-center justify-between border-b border-amber-300/15 bg-gradient-to-r from-emerald-950/35 to-[#12101c] px-3 py-1.5 text-[11px] text-emerald-200">
        <span>✦ 全部远征里程碑已完成（{doneCount}/{list.length}）</span>
        <span className="text-[10px] text-emerald-300/70">五雄已成传奇</span>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 border-b border-amber-300/15 bg-gradient-to-r from-amber-950/25 via-[#14111f] to-[#12101c] px-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-100">
          <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[9px] text-amber-300">
            目标 {doneCount + 1}/{list.length}
          </span>
          <span className="truncate">{active.milestone.title}</span>
          <span className="ml-auto font-mono text-[10px] text-zinc-400">
            {active.current}/{active.target}
          </span>
        </div>
        <div className="mt-0.5 truncate text-[10px] text-zinc-400">
          {active.milestone.description} · 奖励：<span className="text-amber-200">{formatReward(active.milestone.reward)}</span>
        </div>
      </div>
      {active.complete ? (
        <button
          onClick={() => claimMilestone(active.milestone.id)}
          className="shrink-0 animate-pulse rounded-md bg-gradient-to-r from-amber-400 to-amber-300 px-2.5 py-1 text-[10px] font-black text-zinc-950 shadow-[0_0_12px_rgba(251,191,36,0.45)] transition hover:brightness-110"
        >
          领取奖励
        </button>
      ) : (
        <span className="shrink-0 rounded border border-zinc-700/80 bg-zinc-900/80 px-2 py-0.5 text-[10px] text-zinc-500">进行中</span>
      )}
    </div>
  );
}
