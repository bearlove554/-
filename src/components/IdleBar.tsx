import { useEffect, useState, type ReactElement } from 'react';
import { useGameStore } from '@/store/gameStore';
import { computeIdleRates, formatDuration } from '@/engine/idle';
import type { AutoSalvageFilter, VfxQuality } from '@/types/game';

export function IdleBar(): ReactElement {
  const idleConfig = useGameStore((state) => state.idleConfig);
  const idleStats = useGameStore((state) => state.idleStats);
  const setIdleConfig = useGameStore((state) => state.setIdleConfig);
  const resetIdleStats = useGameStore((state) => state.resetIdleStats);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const rates = computeIdleRates(idleStats, now);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-amber-300/10 bg-[#0d0b16] px-4 py-1.5 text-[11px] text-zinc-300">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-black text-emerald-300 ring-1 ring-emerald-400/35">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          放置刷宝中
        </span>
        <span className="font-mono text-zinc-400">{formatDuration(rates.elapsedSec)}</span>
        <span className="text-zinc-600">|</span>
        <span className="font-mono">
          ⚔ <b className="text-zinc-100">{idleStats.kills}</b> 怪 · 🚩 <b className="text-amber-200">{idleStats.stagesCleared}</b> 关
        </span>
        <span className="hidden text-zinc-600 sm:inline">|</span>
        <span className="hidden font-mono text-amber-300/90 sm:inline">🪙 {rates.goldPerMin.toLocaleString()}/分</span>
        <span className="hidden font-mono text-emerald-300/90 md:inline">✨ {rates.xpPerMin.toLocaleString()}经验/分</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
        {idleStats.legendaryDrops > 0 && (
          <span className="rounded bg-orange-500/15 px-1.5 py-0.5 font-bold text-orange-300 ring-1 ring-orange-400/30">
            传奇×{idleStats.legendaryDrops}
          </span>
        )}
        {idleStats.setDrops > 0 && (
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-300 ring-1 ring-emerald-400/30">
            套装×{idleStats.setDrops}
          </span>
        )}
        {idleStats.uniqueDrops > 0 && (
          <span className="rounded bg-purple-500/15 px-1.5 py-0.5 font-bold text-purple-200 ring-1 ring-purple-400/35">
            独特×{idleStats.uniqueDrops}
          </span>
        )}
        {idleStats.autoSalvagedCount > 0 && (
          <span className="rounded bg-zinc-800/80 px-1.5 py-0.5 text-zinc-400">
            ♻ 自动分解×{idleStats.autoSalvagedCount}
          </span>
        )}
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-1.5 text-[10px]">
        <label className="flex items-center gap-1 text-zinc-400" title="特效多了可切到「流畅」大幅提升帧率">
          <span>特效</span>
          <select
            value={idleConfig.vfxQuality ?? 'medium'}
            onChange={(event) => setIdleConfig({ vfxQuality: event.target.value as VfxQuality })}
            className="rounded border border-zinc-700/80 bg-[#151320] px-1.5 py-0.5 text-[10px] font-bold text-sky-200 outline-none focus:border-sky-300/60"
          >
            <option value="low">流畅(省性能)</option>
            <option value="medium">均衡(推荐)</option>
            <option value="high">华丽(全开)</option>
          </select>
        </label>

        <label className="flex items-center gap-1 text-zinc-400">
          <span>自动分解</span>
          <select
            value={idleConfig.autoSalvage}
            onChange={(event) => setIdleConfig({ autoSalvage: event.target.value as AutoSalvageFilter })}
            className="rounded border border-zinc-700/80 bg-[#151320] px-1.5 py-0.5 text-[10px] font-bold text-zinc-100 outline-none focus:border-amber-300/60"
          >
            <option value="off">关闭</option>
            <option value="common">仅白装</option>
            <option value="magic">白+蓝装</option>
            <option value="rare">白+蓝+黄装</option>
          </select>
        </label>

        <button
          type="button"
          onClick={() => setIdleConfig({ autoSkillOnLevelUp: !idleConfig.autoSkillOnLevelUp })}
          className={
            'rounded border px-2 py-0.5 font-bold transition ' +
            (idleConfig.autoSkillOnLevelUp
              ? 'border-purple-400/60 bg-purple-500/15 text-purple-200'
              : 'border-zinc-700/80 bg-[#151320] text-zinc-400 hover:text-zinc-200')
          }
          title="英雄升级时自动按推荐路线加满技能树，挂机自动解锁大招"
        >
          自动加点 {idleConfig.autoSkillOnLevelUp ? '开' : '关'}
        </button>

        <button
          type="button"
          onClick={() => setIdleConfig({ autoEquipOnClear: !idleConfig.autoEquipOnClear })}
          className={
            'rounded border px-2 py-0.5 font-bold transition ' +
            (idleConfig.autoEquipOnClear
              ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
              : 'border-zinc-700/80 bg-[#151320] text-zinc-400 hover:text-zinc-200')
          }
          title="每通关一次自动为五雄穿戴背包里的更强装备"
        >
          自动换装 {idleConfig.autoEquipOnClear ? '开' : '关'}
        </button>

        <button
          type="button"
          onClick={() => setIdleConfig({ autoRetreatOnDefeat: !idleConfig.autoRetreatOnDefeat })}
          className={
            'rounded border px-2 py-0.5 font-bold transition ' +
            (idleConfig.autoRetreatOnDefeat
              ? 'border-amber-300/60 bg-amber-500/15 text-amber-200'
              : 'border-zinc-700/80 bg-[#151320] text-zinc-400 hover:text-zinc-200')
          }
          title="挂机推图团灭时 5 秒后自动退回上一关继续刷宝，永不卡死"
        >
          团灭退关 {idleConfig.autoRetreatOnDefeat ? '开' : '关'}
        </button>

        <button
          type="button"
          onClick={() => setIdleConfig({ fastSettlement: !idleConfig.fastSettlement })}
          className={
            'rounded border px-2 py-0.5 font-bold transition ' +
            (idleConfig.fastSettlement
              ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
              : 'border-zinc-700/80 bg-[#151320] text-zinc-400 hover:text-zinc-200')
          }
          title="极速连刷模式：通关结算倒计时缩短至 2 秒，刷图效率翻倍"
        >
          极速连刷 {idleConfig.fastSettlement ? '开' : '关'}
        </button>

        <button
          type="button"
          onClick={resetIdleStats}
          className="rounded border border-zinc-800 bg-zinc-900/70 px-1.5 py-0.5 text-zinc-500 transition hover:border-zinc-600 hover:text-zinc-200"
          title="清零本次挂机统计"
        >
          重置
        </button>
      </div>
    </div>
  );
}
