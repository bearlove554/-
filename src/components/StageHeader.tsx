import { useEffect, useState, type ReactElement } from 'react';
import { ADVENTURE_CHAPTERS, ADVENTURE_STAGES } from '@/data/stages';
import { useGameStore } from '@/store/gameStore';
import { setAudioOptions } from '@/engine/audio';
import { UNIQUE_BY_ID } from '@/data/uniques';
import { aggregateBlessings, BLESSING_BY_ID, getStreakMultipliers, SHRINE_DEFS } from '@/data/roguelike';
import { getTormentTier, TORMENT_TIERS } from '@/data/torment';
import type { CloudStatus } from '@/engine/cloudSave';

export function StageHeader(): ReactElement {
  const state = useGameStore();
  const [showBlessings, setShowBlessings] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!state.activeShrine) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [state.activeShrine]);

  const currentStages = ADVENTURE_STAGES.filter((stage) => stage.chapterId === state.currentChapter);
  const currentStage = currentStages.find((stage) => stage.id === state.currentStageId) ?? currentStages[0];
  const cloudPillLabel = (status: CloudStatus, syncedAt?: number): string =>
    status === 'synced'
      ? '☁ 已同步 ' + new Date(syncedAt ?? Date.now()).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
      : status === 'syncing'
        ? '☁ 同步中...'
        : status === 'conflict'
          ? '☁ 冲突待处理'
          : '☁ 云存档 / 排行';

  const streak = getStreakMultipliers(state.winStreak);
  const torment = getTormentTier(state.tormentLevel);
  const shrineLeftSec = state.activeShrine ? Math.max(0, Math.ceil((state.activeShrine.expiresAt - now) / 1000)) : 0;
  const shrineActive = state.activeShrine && shrineLeftSec > 0 ? SHRINE_DEFS[state.activeShrine.type] : undefined;
  const agg = aggregateBlessings(state.activeBlessings);
  const blessingCounts = state.activeBlessings.reduce<Record<string, number>>((acc, id) => {
    acc[id] = (acc[id] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <header className="relative flex flex-wrap items-center gap-2.5 border-b border-amber-300/15 bg-gradient-to-b from-[#14111e] to-[#0a0910] px-4 py-2.5 shadow-[inset_0_-1px_0_rgba(255,215,130,0.06),0_6px_24px_rgba(0,0,0,0.45)]">
      <div className="mr-auto min-w-[205px]">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300/75">
          <span>远征进度</span>
          {state.winStreak > 0 && (
            <span className="rounded-full bg-orange-500/20 px-1.5 py-0.5 tracking-normal text-orange-200 ring-1 ring-orange-400/35">
              🔥 {state.winStreak}连胜 · 掉宝×{streak.lootMultiplier}
            </span>
          )}
          {state.activeBlessings.length > 0 && (
            <button
              type="button"
              onClick={() => setShowBlessings((v) => !v)}
              className="rounded-full bg-purple-500/25 px-1.5 py-0.5 tracking-normal text-purple-100 ring-1 ring-purple-400/50 transition hover:bg-purple-500/40"
              title="点击查看已叠肉鸽赐福详情"
            >
              ⚡ 赐福×{state.activeBlessings.length} ▾
            </button>
          )}
          {shrineActive && (
            <span className="animate-pulse rounded-full bg-amber-400/25 px-1.5 py-0.5 font-mono tracking-normal text-amber-100 ring-1 ring-amber-300/60">
              {shrineActive.shortLabel} {shrineLeftSec}s
            </span>
          )}
        </div>
        <div className="mt-0.5 text-base font-black tracking-wide text-amber-100">
          {state.inRift ? '无尽大秘境' : currentStage?.chapterName} <span className="text-zinc-600">·</span>{' '}
          <span className="text-zinc-100">{state.inRift ? state.riftFloor + ' 层' : currentStage?.name}</span>
        </div>
        <div className="mt-1.5 h-1.5 w-48 overflow-hidden rounded-full bg-zinc-800/90 ring-1 ring-white/5">
          <div
            className="h-full bg-gradient-to-r from-purple-500 via-amber-400 to-amber-200 transition-all duration-300"
            style={{ width: state.riftProgress + '%' }}
          />
        </div>
      </div>

      {showBlessings && state.activeBlessings.length > 0 && (
        <div className="absolute left-4 top-full z-[160] mt-1.5 w-[min(92vw,380px)] rounded-xl border border-purple-400/45 bg-[#120e1e]/98 p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)] backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="text-xs font-black text-purple-200">⚡ 本轮肉鸽赐福总览（{state.activeBlessings.length}/12）</div>
            <button onClick={() => setShowBlessings(false)} className="text-xs text-zinc-400 hover:text-zinc-100">
              ✕
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
            {agg.damageMultiplier !== 1 && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-200">伤害×{agg.damageMultiplier.toFixed(2)}</span>}
            {agg.attackSpeedBonus > 0 && <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-200">攻速+{Math.round(agg.attackSpeedBonus * 100)}%</span>}
            {agg.critChanceBonus > 0 && <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-200">暴击+{Math.round(agg.critChanceBonus * 100)}%</span>}
            {agg.extraHits > 0 && <span className="rounded bg-yellow-500/15 px-1.5 py-0.5 text-yellow-200">额外攻击+{agg.extraHits}</span>}
            {agg.lifestealRate > 0 && <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-200">吸血{Math.round(agg.lifestealRate * 100)}%</span>}
            {agg.lootMultiplier > 1 && <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-purple-200">掉宝×{agg.lootMultiplier.toFixed(2)}</span>}
          </div>
          <div className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {Object.entries(blessingCounts).map(([id, count]) => {
              const def = BLESSING_BY_ID[id];
              if (!def) return null;
              return (
                <div key={id} className="rounded-lg border border-purple-400/20 bg-zinc-950/75 px-2.5 py-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className={def.rarity === 'legendary' ? 'text-amber-300' : def.rarity === 'epic' ? 'text-purple-300' : 'text-sky-300'}>
                      {def.icon} {def.name}
                    </span>
                    <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] text-purple-200">×{count}</span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-zinc-400">{def.description}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <select
        value={state.tormentLevel}
        disabled={state.inRift}
        onChange={(event) => state.setTormentLevel(Number(event.target.value))}
        className="rounded-md border border-rose-400/40 bg-[#18101c] px-2 py-1.5 text-xs font-bold outline-none transition hover:border-rose-300/70 focus:border-rose-300"
        style={{ color: torment.color }}
        title={`当前难度：${torment.name}（怪物血×${torment.enemyHpMultiplier} / 掉宝×${torment.lootMultiplier} / 金币经验×${torment.goldXpMultiplier}）`}
      >
        {TORMENT_TIERS.map((tier) => (
          <option key={tier.level} value={tier.level}>
            {tier.level === 0 ? '难度：普通' : `🔥 ${tier.shortName} (掉宝×${tier.lootMultiplier})`}
          </option>
        ))}
      </select>

      <select
        value={state.currentChapter}
        disabled={state.inRift}
        onChange={(event) => {
          const chapter = ADVENTURE_CHAPTERS.find((entry) => entry.id === event.target.value);
          if (chapter) state.setStage(chapter.stages[0].id, chapter.id);
        }}
        className="rounded-md border border-zinc-700/80 bg-[#151320] px-2.5 py-1.5 text-xs text-zinc-100 outline-none transition hover:border-amber-300/45 focus:border-amber-300/70"
      >
        <option value="forest">第1章 · 幽暗密林</option>
        <option value="crypt">第2章 · 骸骨地窖</option>
        <option value="magma">第3章 · 熔岩炼狱</option>
        <option value="abyss">第4章 · 深渊圣殿</option>
      </select>

      <select
        value={state.currentStageId}
        disabled={state.inRift}
        onChange={(event) => state.setStage(event.target.value)}
        className="max-w-[200px] rounded-md border border-zinc-700/80 bg-[#151320] px-2.5 py-1.5 text-xs text-zinc-100 outline-none transition hover:border-amber-300/45 focus:border-amber-300/70"
      >
        {currentStages.map((stage) => (
          <option key={stage.id} value={stage.id}>
            {stage.isSpecial ? '✨ ' : ''}
            {stage.isBossStage ? '首领：' : '第' + stage.stageNumber + '关 · '}
            {stage.name}
          </option>
        ))}
      </select>

      {currentStage?.isSpecial && (
        <div className="max-w-[230px] rounded-md border border-purple-400/35 bg-purple-950/35 px-2.5 py-1 text-[10px] text-purple-100 shadow-[inset_0_1px_0_rgba(216,180,254,0.12)]">
          <b>✨ 特殊掉落</b>
          <div className="truncate text-amber-200">
            专属：{(currentStage.exclusiveUniqueIds ?? []).map((id) => UNIQUE_BY_ID[id]?.name).filter(Boolean).join('、')}
          </div>
          <div className="truncate text-purple-200/60">{currentStage.specialTag}</div>
        </div>
      )}

      <button
        onClick={() => state.setRiftMode(!state.inRift)}
        className={
          'rounded-md border px-3 py-1.5 text-xs font-bold transition ' +
          (state.inRift
            ? 'border-purple-300/80 bg-purple-500/20 text-purple-100 shadow-[0_0_12px_rgba(168,85,247,0.22)]'
            : 'border-zinc-700/80 bg-[#151320] text-zinc-200 hover:border-purple-300/60 hover:text-purple-100')
        }
      >
        {state.inRift ? '返回章节' : '进入大秘境'}
      </button>

      {state.inRift && (
        <div className="flex items-center gap-1.5 rounded-md border border-purple-400/35 bg-[#151320] px-2.5 py-1">
          <span className="text-[11px] text-zinc-400">层 / 解锁{state.riftUnlockedTier}</span>
          <input
            type="number"
            min={1}
            max={state.riftUnlockedTier}
            value={state.riftFloor}
            onChange={(event) => state.setRiftFloor(Number(event.target.value))}
            className="w-12 rounded bg-zinc-900/90 text-center text-xs text-zinc-100 outline-none ring-1 ring-zinc-700"
          />
          <span className="font-mono text-xs font-bold text-amber-200">{Math.ceil(state.riftTimeLeft)}s</span>
        </div>
      )}

      <button
        onClick={() => state.setCloudModalOpen(true)}
        className={
          'rounded-md border px-3 py-1.5 text-xs font-bold transition ' +
          (state.cloudStatus === 'synced'
            ? 'border-emerald-400/50 bg-emerald-950/35 text-emerald-200 hover:border-emerald-300'
            : state.cloudStatus === 'syncing'
              ? 'border-amber-300/50 bg-amber-950/35 text-amber-200'
              : state.cloudStatus === 'conflict'
                ? 'border-rose-400/60 bg-rose-950/40 text-rose-200 animate-pulse'
                : 'border-zinc-700/80 bg-[#151320] text-zinc-200 hover:border-amber-300/50')
        }
      >
        {cloudPillLabel(state.cloudStatus, state.cloudLastSyncedAt)}
      </button>

      <div className="flex items-center gap-2 rounded-md border border-zinc-800 bg-[#12101a] px-2.5 py-1">
        <button
          onClick={() => {
            const muted = !state.audio.muted;
            state.setAudio({ muted });
            setAudioOptions({ muted });
          }}
          className="text-xs text-zinc-300 transition hover:text-amber-200"
        >
          {state.audio.muted ? '🔇' : '🔊'}
        </button>
        <input
          aria-label="音效音量"
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={state.audio.volume}
          onChange={(event) => {
            const volume = Number(event.target.value);
            state.setAudio({ volume });
            setAudioOptions({ volume });
          }}
          className="w-14"
        />
      </div>

      <button
        onClick={state.toggleAutoUlt}
        className={
          'rounded-md border px-2.5 py-1.5 text-xs font-bold transition ' +
          (state.autoUlt ? 'border-amber-300/60 bg-amber-400/12 text-amber-100' : 'border-zinc-700/80 bg-[#151320] text-zinc-400 hover:text-zinc-200')
        }
      >
        自动终极 {state.autoUlt ? '开' : '关'}
      </button>

      <button
        onClick={state.toggleAutoAdvance}
        className={
          'rounded-md border px-2.5 py-1.5 text-xs font-bold transition ' +
          (state.autoAdvance ? 'border-emerald-400/55 bg-emerald-500/12 text-emerald-100' : 'border-zinc-700/80 bg-[#151320] text-zinc-400 hover:text-zinc-200')
        }
      >
        自动推进 {state.autoAdvance ? '开' : '关'}
      </button>

      <div className="flex rounded-md border border-zinc-700/80 bg-[#151320] p-0.5">
        <button
          onClick={() => state.setGameSpeed(1)}
          className={'rounded px-2 py-1 text-xs font-bold transition ' + (state.gameSpeed === 1 ? 'bg-zinc-700 text-white' : 'text-zinc-500 hover:text-zinc-200')}
        >
          1x
        </button>
        <button
          onClick={() => state.setGameSpeed(2)}
          className={'rounded px-2 py-1 text-xs font-bold transition ' + (state.gameSpeed === 2 ? 'bg-amber-400/25 text-amber-100' : 'text-zinc-500 hover:text-zinc-200')}
        >
          2x
        </button>
        <button
          onClick={() => state.setGameSpeed(3)}
          className={'rounded px-2 py-1 text-xs font-bold transition ' + (state.gameSpeed === 3 ? 'bg-rose-500/30 text-rose-100' : 'text-zinc-500 hover:text-zinc-200')}
          title="3倍速极速挂机刷图"
        >
          3x
        </button>
      </div>

      <div className="flex items-center gap-3 rounded-md border border-amber-300/15 bg-[#12101a] px-3 py-1.5 text-xs font-semibold shadow-[inset_0_1px_0_rgba(255,215,130,0.06)]">
        <span className="text-amber-300">🪙 {state.gold.toLocaleString()}</span>
        <span className="text-purple-300">✦ {state.forgottenSouls}</span>
      </div>
    </header>
  );
}
