import { useEffect, useState, type ReactElement } from 'react';
import { getMassacreTier, MASSACRE_WINDOW_MS } from '@/engine/massacre';
import { useGameStore } from '@/store/gameStore';

export function MassacreBadge(): ReactElement | null {
  const count = useGameStore((state) => state.massacreCount);
  const expiresAt = useGameStore((state) => state.massacreExpiresAt);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (count < 5 || expiresAt <= Date.now()) return;
    const timer = window.setInterval(() => setNow(Date.now()), 120);
    return () => window.clearInterval(timer);
  }, [count, expiresAt]);

  const leftMs = expiresAt - now;
  if (count < 5 || leftMs <= 0) return null;

  const tier = getMassacreTier(count);
  const pct = Math.max(0, Math.min(100, (leftMs / MASSACRE_WINDOW_MS) * 100));

  return (
    <div className="pointer-events-none absolute left-3 top-3 z-30">
      <div
        className="rounded-lg border bg-[#140c18]/90 px-3 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-sm"
        style={{ borderColor: `${tier.color}77` }}
      >
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono text-base font-black leading-none" style={{ color: tier.color }}>
            🔥 {count} 连杀
          </span>
          <span className="text-[11px] font-black text-zinc-100">{tier.label}</span>
        </div>
        {tier.xpBonus > 0 && (
          <div className="mt-0.5 text-[10px] font-bold text-amber-200">
            经验 +{Math.round(tier.xpBonus * 100)}% · 金币 +{Math.round(tier.goldBonus * 100)}%
          </div>
        )}
        <div className="mt-1 h-1 w-36 overflow-hidden rounded-full bg-zinc-900">
          <div className="h-full transition-all duration-100" style={{ width: `${pct}%`, backgroundColor: tier.color }} />
        </div>
      </div>
    </div>
  );
}
