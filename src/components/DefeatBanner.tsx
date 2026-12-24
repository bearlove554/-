import { useEffect, useState, type ReactElement } from 'react';
import { useGameStore } from '@/store/gameStore';

export function DefeatBanner(): ReactElement | null {
  const defeat = useGameStore((state) => state.defeatSummary);
  const autoRetreat = useGameStore((state) => state.idleConfig.autoRetreatOnDefeat);
  const [countdown, setCountdown] = useState(5);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!defeat) return;
    setCountdown(5);
    setPaused(false);
  }, [defeat]);

  useEffect(() => {
    if (!defeat || !autoRetreat || paused) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          const store = useGameStore.getState();
          if (store.defeatSummary?.canRetreat) store.retreatAfterDefeat();
          else store.retryAfterDefeat();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [defeat, autoRetreat, paused]);

  if (!defeat) return null;

  return (
    <div className="absolute inset-0 z-[100] grid place-items-center overflow-y-auto bg-[#07050b]/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="defeat-title">
      <div className="w-full max-w-lg rounded-xl border border-amber-300/35 bg-[linear-gradient(145deg,#211018,#100d13_58%,#1e1710)] p-5 shadow-[0_24px_80px_rgba(0,0,0,.8)]">
        <div className="mb-2 h-px bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />
        <h2 id="defeat-title" className="text-center text-xl font-black tracking-wide text-[#f2c3a2]">
          ☠ 远征受挫 · 全队阵亡
        </h2>
        <p className="mt-3 text-center text-sm font-bold text-amber-100">
          {defeat.stageName}
          {defeat.isRift ? ' · 第 ' + defeat.riftFloor + ' 层' : ''}
        </p>
        <p className="mt-1 text-center text-xs text-zinc-400">
          推进至第 {defeat.waveReached} / {defeat.totalWaves} 波，远征暂告一段落。
        </p>
        <div className="mt-4 rounded-lg border border-red-200/10 bg-black/25 p-3 text-xs leading-6 text-zinc-300">
          <div className="mb-1 font-bold text-amber-200">整备建议</div>
          <div>• 升级技能树并在工坊强化装备</div>
          <div>• 将小硕调为「保命/控制」策略</div>
          <div>• 退回上一关安全挂机刷装，稳步提升战力</div>
        </div>
        {autoRetreat && (
          <div className="mt-3 flex items-center justify-between rounded-md border border-amber-400/30 bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-200">
            <span>
              {paused ? '已暂停自动退关' : `🛡 挂机防卡死：${countdown}s 后自动${defeat.canRetreat ? '退回上一关刷宝' : '重整再战'}`}
            </span>
            <button onClick={() => setPaused((v) => !v)} className="rounded bg-zinc-900/80 px-2 py-0.5 text-[10px] font-bold text-zinc-200 hover:text-amber-200">
              {paused ? '继续倒计时' : '暂停'}
            </button>
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            onClick={() => useGameStore.getState().retreatAfterDefeat()}
            className="rounded-md border border-amber-300/40 bg-amber-900/35 px-3 py-2.5 text-xs font-black text-amber-100 transition hover:bg-amber-800/55"
          >
            {defeat.retreatLabel}
          </button>
          <button
            onClick={() => useGameStore.getState().retryAfterDefeat()}
            className="rounded-md border border-red-200/40 bg-gradient-to-b from-red-700/70 to-red-950 px-3 py-2.5 text-xs font-black text-white transition hover:from-red-600"
          >
            重整旗鼓再战
          </button>
        </div>
        <div className="mt-3 h-px bg-gradient-to-r from-transparent via-amber-300/45 to-transparent" />
      </div>
    </div>
  );
}
