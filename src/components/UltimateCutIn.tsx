import { useEffect } from 'react';
import { HERO_BY_ID } from '@/data/heroes';
import { useGameStore } from '@/store/gameStore';

export function UltimateCutIn(): React.ReactElement | null {
  const cutIn = useGameStore((state) => state.ultimateCutIn);
  useEffect(() => {
    if (!cutIn) return;
    const id = cutIn.id;
    const timer = window.setTimeout(() => useGameStore.getState().clearUltimateCutIn(id), 1000);
    return () => window.clearTimeout(timer);
  }, [cutIn?.id]);
  if (!cutIn) return null;
  const hero = HERO_BY_ID[cutIn.heroId];
  return <div key={cutIn.id} className="pointer-events-none absolute inset-x-0 top-14 z-[80] flex justify-center overflow-hidden px-3" aria-live="polite">
    <div className="ultimate-cut-in relative flex w-full max-w-2xl items-center gap-3 overflow-hidden border-y border-white/25 bg-gradient-to-r from-[#0a0b12]/95 via-[#181522]/95 to-[#090a10]/95 px-3 py-2 shadow-[0_10px_40px_rgba(0,0,0,.7)]" style={{ '--hero-tint': cutIn.color } as React.CSSProperties}>
      <div className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: cutIn.color, boxShadow: '0 0 22px 5px ' + cutIn.color + '88' }} />
      <img src={import.meta.env.BASE_URL + 'assets/custom/hero_' + cutIn.heroId + '_portrait.png'} alt="" className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-md border border-white/25 bg-zinc-950/90 object-cover [image-rendering:pixelated]" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2"><span className="text-lg font-black tracking-wide text-white drop-shadow">{hero.name}</span><span className="text-xs font-semibold text-zinc-300">{hero.title}</span></div>
        <div className="my-0.5 text-[10px] font-black tracking-[.3em]" style={{ color: cutIn.color }}>★ 终极爆发 ★</div>
        <div className="truncate text-base font-black text-amber-50">{cutIn.skillName}</div>
      </div>
      <div className="hidden pr-2 text-2xl font-black italic text-white/10 sm:block">AWAKEN</div>
      <div className="absolute inset-0 -z-0 bg-[linear-gradient(115deg,transparent_10%,color-mix(in_srgb,var(--hero-tint)_15%,transparent)_48%,transparent_82%)]" />
    </div>
    <style>{'@keyframes ultimate-cut-in { 0% { opacity: 0; transform: translate3d(18%,0,0) skewX(-9deg); } 12% { opacity: 1; transform: translate3d(0,0,0) skewX(-3deg); } 86% { opacity: 1; transform: translate3d(0,0,0) skewX(-3deg); } 100% { opacity: 0; transform: translate3d(-5%,0,0) skewX(-6deg); } } .ultimate-cut-in { animation: ultimate-cut-in .95s cubic-bezier(.18,.78,.22,1) both; }'}</style>
  </div>;
}
