import type { ReactElement } from 'react';
import { useGameStore } from '@/store/gameStore';

export function BossHpBar(): ReactElement | null {
  const boss = useGameStore((state) => state.bossHud);
  if (!boss || boss.hp <= 0) return null;

  const pct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
  const isGoblin = boss.tier === 'goblin';
  const isGuardian = boss.tier === 'guardian';

  return (
    <div className="pointer-events-none absolute left-1/2 top-2.5 z-30 w-[min(92%,460px)] -translate-x-1/2">
      <div
        className={
          'rounded-xl border px-3.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.65)] backdrop-blur-sm ' +
          (isGoblin
            ? 'border-amber-300/75 bg-gradient-to-b from-amber-950/90 to-[#1a1207]/90'
            : isGuardian
              ? 'border-purple-400/65 bg-gradient-to-b from-purple-950/90 to-[#140b1f]/90'
              : 'border-rose-400/60 bg-gradient-to-b from-rose-950/90 to-[#180a10]/90')
        }
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex min-w-0 items-center gap-1.5 font-black tracking-wide">
            <span>{isGoblin ? '💰' : isGuardian ? '🌀' : '👑'}</span>
            <span className={isGoblin ? 'truncate text-amber-200' : isGuardian ? 'truncate text-purple-200' : 'truncate text-rose-100'}>
              {isGoblin ? '宝藏哥布林 · 限时拦截' : isGuardian ? `秘境守护者 · ${boss.name}` : `首领 · ${boss.name}`}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {boss.focused && (
              <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 ring-1 ring-rose-400/50">
                🎯 集火中
              </span>
            )}
            {boss.grievousWounds > 0 && (
              <span className="rounded bg-red-500/25 px-1.5 py-0.5 text-[10px] font-bold text-red-200 ring-1 ring-red-400/40">
                🩸 重伤 -{Math.round(boss.grievousWounds * 100)}%回血
              </span>
            )}
            {isGoblin && boss.escapeSec !== undefined && (
              <span className="animate-pulse rounded bg-amber-400/25 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-100 ring-1 ring-amber-300/60">
                逃跑 {boss.escapeSec.toFixed(1)}s
              </span>
            )}
          </div>
        </div>

        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-zinc-950/95 ring-1 ring-white/10">
          <div
            className={
              'h-full transition-all duration-150 ' +
              (isGoblin
                ? 'bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-200'
                : isGuardian
                  ? 'bg-gradient-to-r from-purple-600 via-fuchsia-400 to-amber-300'
                  : 'bg-gradient-to-r from-red-700 via-rose-500 to-amber-400')
            }
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-zinc-300">
          <span>
            {Math.ceil(boss.hp).toLocaleString()} / {boss.maxHp.toLocaleString()} ({pct.toFixed(1)}%)
          </span>
          <span className="text-zinc-400">
            {isGoblin ? '点击哥布林集火击杀爆 3 件重宝！' : '点击怪物可强制全队集火'}
          </span>
        </div>
      </div>
    </div>
  );
}
