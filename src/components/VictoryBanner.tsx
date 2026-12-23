import { useEffect, useState, type ReactElement } from 'react';
import { useGameStore } from '@/store/gameStore';
import { ItemTooltipTrigger } from '@/components/Tooltip';
import type { ItemRarity } from '@/types/game';

const rarityColors: Record<ItemRarity, string> = {
  common: '#e5e7eb',
  magic: '#67a7ff',
  rare: '#ffd166',
  legendary: '#ff9d4d',
  set: '#75e39b',
  unique: '#c4a1ff',
};

export function VictoryBanner(): ReactElement | null {
  const summary = useGameStore((state) => state.victorySummary);
  const togglePause = useGameStore((state) => state.toggleVictoryPause);
  const continueNow = useGameStore((state) => state.continueAfterVictory);
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (!summary) return;
    setRemainingMs(summary.durationMs);
  }, [summary?.createdAt]);

  useEffect(() => {
    if (!summary || summary.paused) return;
    const timer = window.setInterval(() => {
      setRemainingMs((prev) => {
        if (prev <= 100) {
          window.clearInterval(timer);
          useGameStore.getState().continueAfterVictory();
          return 0;
        }
        return prev - 100;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [summary?.createdAt, summary?.paused]);

  if (!summary) return null;

  const progressPct = Math.max(0, Math.min(100, (remainingMs / Math.max(1, summary.durationMs)) * 100));

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-xl border border-amber-300/45 bg-gradient-to-b from-[#1a1526]/98 to-[#0d0b14]/98 p-4 shadow-[0_24px_64px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,215,130,0.18)]">
        <div className="text-center">
          <div className="text-[10px] font-bold uppercase tracking-[0.32em] text-amber-300/80">
            {summary.isRift ? `大秘境 第 ${summary.riftFloor} 层 通关` : '战役胜利'}
          </div>
          <div className="mt-1 text-lg font-black tracking-wide text-amber-100">✦ {summary.stageName} · 战利品结算 ✦</div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg border border-amber-400/25 bg-amber-950/25 py-2">
            <div className="text-[10px] text-amber-200/70">收获金币</div>
            <div className="mt-0.5 font-mono text-sm font-black text-amber-300">+{summary.gold.toLocaleString()}</div>
          </div>
          <div className="rounded-lg border border-purple-400/25 bg-purple-950/25 py-2">
            <div className="text-[10px] text-purple-200/70">遗忘之魂</div>
            <div className="mt-0.5 font-mono text-sm font-black text-purple-300">+{summary.souls}</div>
          </div>
          <div className="rounded-lg border border-emerald-400/25 bg-emerald-950/25 py-2">
            <div className="text-[10px] text-emerald-200/70">小队经验</div>
            <div className="mt-0.5 font-mono text-sm font-black text-emerald-300">+{summary.xp.toLocaleString()}</div>
          </div>
        </div>

        {summary.pets.length > 0 && (
          <div className="mt-2.5 rounded-lg border border-yellow-300/40 bg-yellow-950/30 px-3 py-1.5 text-center text-xs font-bold text-yellow-200">
            ✨ 捕获变异宝宝：{summary.pets.join('、')}
          </div>
        )}

        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-zinc-300">
            <span>本场掉落装备（{summary.items.length} 件）</span>
            <span className="text-[10px] font-normal text-zinc-500">悬停查看属性</span>
          </div>
          {summary.items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-950/50 py-3 text-center text-[11px] text-zinc-500">
              本场未掉落装备，已收获金币与经验。
            </div>
          ) : (
            <div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
              {summary.items.slice(0, 8).map((item) => {
                const color = item.primal || item.quality === 'primal' ? '#ef4444' : rarityColors[item.rarity];
                return (
                  <ItemTooltipTrigger key={item.id} item={item}>
                    <div
                      className="flex items-center gap-2 rounded-md border bg-[#12101c] px-2 py-1.5 transition hover:bg-[#1a1628]"
                      style={{ borderColor: `${color}66` }}
                    >
                      <img
                        src={import.meta.env.BASE_URL + 'assets/custom/icons/' + item.slot + '.png'}
                        alt=""
                        className="h-7 w-7 shrink-0 rounded bg-zinc-950/90 p-0.5 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-bold" style={{ color }}>
                          {item.name}
                        </div>
                        <div className="text-[9px] text-zinc-500">Lv.{item.level} · {item.affixes.length}词缀</div>
                      </div>
                    </div>
                  </ItemTooltipTrigger>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-3.5">
          <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-400">
            <span>{summary.nextLabel}</span>
            <span className="font-mono text-amber-200">
              {summary.paused ? '已暂停整备' : `${(remainingMs / 1000).toFixed(1)}s 后出发`}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-200 transition-all duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="mt-3 flex gap-2">
            <button
              onClick={togglePause}
              className="flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-amber-300/60"
            >
              {summary.paused ? '恢复倒计时' : '暂停整备'}
            </button>
            <button
              onClick={continueNow}
              className="flex-1 rounded-md bg-gradient-to-r from-amber-400 to-amber-300 px-3 py-1.5 text-xs font-black text-zinc-950 transition hover:brightness-110"
            >
              立即下一战 →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
