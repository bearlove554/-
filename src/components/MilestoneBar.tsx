import { useState, type ReactElement } from 'react';
import { evaluateMilestones } from '@/data/milestones';
import { GEM_DEFS } from '@/data/gems';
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
  const [bountyOpen, setBountyOpen] = useState(false);
  const party = useGameStore((state) => state.party);
  const equipped = useGameStore((state) => state.equipped);
  const skillTrees = useGameStore((state) => state.skillTrees);
  const currentChapter = useGameStore((state) => state.currentChapter);
  const ownedPetIds = useGameStore((state) => state.ownedPetIds);
  const riftUnlockedTier = useGameStore((state) => state.riftUnlockedTier);
  const claimedMilestones = useGameStore((state) => state.claimedMilestones);
  const claimMilestone = useGameStore((state) => state.claimMilestone);
  const bounties = useGameStore((state) => state.bounties);
  const bountiesCompleted = useGameStore((state) => state.bountiesCompleted);
  const claimBounty = useGameStore((state) => state.claimBounty);

  const list = evaluateMilestones(
    { party, equipped, skillTrees, currentChapter, ownedPetIds, riftUnlockedTier },
    claimedMilestones,
  );
  const active = list.find((entry) => !entry.claimed);
  const doneCount = list.filter((entry) => entry.claimed).length;

  const readyBounties = bounties.filter((b) => !b.claimed && b.progress >= b.target).length;
  const claimedInBatch = bounties.filter((b) => b.claimed).length;

  return (
    <div className="border-b border-amber-300/15 bg-gradient-to-r from-amber-950/25 via-[#14111f] to-[#12101c]">
      {!active ? (
        <div className="flex items-center justify-between px-3 py-1.5 text-[11px] text-emerald-200">
          <span>✦ 全部远征里程碑已完成（{doneCount}/{list.length}）</span>
          <span className="text-[10px] text-emerald-300/70">五雄已成传奇</span>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 px-3 py-2">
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
      )}

      <div className="border-t border-white/[0.06] bg-[#100d1a]/85 px-3 py-1.5">
        <button
          type="button"
          onClick={() => setBountyOpen((v) => !v)}
          className="flex w-full items-center justify-between text-[11px] font-bold text-sky-200 transition hover:text-amber-200"
        >
          <span className="flex items-center gap-1.5">
            <span>🗺 悬赏任务板</span>
            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] text-sky-300">
              魔盒进度 {claimedInBatch}/3 · 累计 {bountiesCompleted}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            {readyBounties > 0 && (
              <span className="animate-pulse rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-zinc-950">
                {readyBounties} 可领
              </span>
            )}
            <span className="text-[10px] text-zinc-400">{bountyOpen ? '收起 ▲' : '展开 ▾'}</span>
          </span>
        </button>

        {bountyOpen && (
          <div className="mt-2 space-y-1.5 pb-1">
            <div className="text-[10px] text-amber-200/80">
              每完成本轮全部 3 项悬赏，自动开启 <b className="text-amber-300">🎁 赫拉迪姆魔盒</b>（必出传奇/套装/独特 + 3 颗宝石）！
            </div>
            {bounties.map((b) => {
              const ready = !b.claimed && b.progress >= b.target;
              const pct = Math.min(100, Math.round((b.progress / Math.max(1, b.target)) * 100));
              const gem = GEM_DEFS[b.rewardGemType];
              return (
                <div key={b.id} className="rounded-lg border border-zinc-800 bg-[#141122] px-2.5 py-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={b.claimed ? 'text-zinc-500 line-through' : 'font-bold text-zinc-100'}>{b.title}</span>
                    {b.claimed ? (
                      <span className="text-[10px] text-emerald-400">✓ 已领</span>
                    ) : ready ? (
                      <button
                        onClick={() => claimBounty(b.id)}
                        className="rounded bg-amber-300 px-2 py-0.5 text-[10px] font-black text-zinc-950 transition hover:bg-amber-200"
                      >
                        领取
                      </button>
                    ) : (
                      <span className="font-mono text-[10px] text-zinc-400">
                        {b.progress}/{b.target}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-zinc-900">
                    <div className="h-full bg-gradient-to-r from-sky-500 to-amber-300 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1 text-[10px] text-zinc-400">
                    奖励：<span className="text-amber-300">{b.rewardGold}金</span> · <span className="text-purple-300">{b.rewardSouls}魂</span> ·{' '}
                    <span style={{ color: gem.color }}>
                      {gem.icon} {gem.name}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
