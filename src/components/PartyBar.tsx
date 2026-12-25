import { useEffect, type ReactElement } from 'react';
import { HERO_BY_ID } from '@/data/heroes';
import { useGameStore } from '@/store/gameStore';
import { isSkillUnlocked } from '@/data/skillTrees';
import type { HeroId } from '@/types/game';

const heroOrder: HeroId[] = ['yanxiong', 'laopeng', 'laosi', 'xiaoshuo', 'wangmengxin'];

export function PartyBar(): ReactElement {
  const party = useGameStore((state) => state.party);
  const skillTrees = useGameStore((state) => state.skillTrees);
  const selectedHeroId = useGameStore((state) => state.selectedHeroId);
  const setSelectedHero = useGameStore((state) => state.setSelectedHero);
  const castUltimate = useGameStore((state) => state.castUltimate);
  const castAllReadyUltimates = useGameStore((state) => state.castAllReadyUltimates);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (event.code === 'Space') {
        event.preventDefault();
        castAllReadyUltimates();
        return;
      }
      const index = Number(event.key) - 1;
      if (index >= 0 && index < heroOrder.length) castUltimate(heroOrder[index]);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [castUltimate, castAllReadyUltimates]);

  const now = Date.now();

  return (
    <div className="grid grid-cols-5 gap-1 rounded-xl border border-amber-300/15 bg-gradient-to-b from-[#13111d] to-[#0b0912] p-1.5 shadow-[inset_0_1px_0_rgba(255,215,130,0.06),0_10px_28px_rgba(0,0,0,0.45)] lg:gap-2 lg:p-2">
      {heroOrder.map((heroId, index) => {
        const hero = HERO_BY_ID[heroId];
        const runtime = party[heroId];
        const ultUnlocked = isSkillUnlocked(heroId, skillTrees[heroId], 3);
        const ultReady = runtime.ultimateEnergy >= 100 && ultUnlocked;
        const shield = Math.round(runtime.stats.shield);
        const buffs = (runtime.activeBuffs ?? []).filter((b) => b.expiresAt > now);
        const hpPct = Math.max(0, Math.min(100, (runtime.hp / Math.max(1, runtime.maxHp)) * 100));
        const selected = selectedHeroId === heroId;

        return (
          <button
            key={heroId}
            type="button"
            onClick={() => {
              setSelectedHero(heroId);
              if (ultReady) castUltimate(heroId);
            }}
            className={
              'group relative min-w-0 overflow-hidden rounded-lg border px-1.5 py-1.5 text-left transition lg:px-2.5 lg:py-2 ' +
              (ultReady
                ? 'border-amber-300/90 bg-gradient-to-b from-amber-400/20 to-[#15121f] shadow-[0_0_16px_rgba(245,200,105,0.28)]'
                : selected
                  ? 'border-amber-300/75 bg-gradient-to-b from-amber-300/15 to-[#14121e] shadow-[inset_0_1px_0_rgba(255,215,130,0.16)]'
                  : 'border-zinc-800 bg-[#12101a]/90 hover:border-zinc-600/80 hover:bg-[#171422]')
            }
          >
            {/* Mobile compact layout: all 5 heroes visible in 1 screen! */}
            <div className="flex flex-col items-center lg:hidden">
              <div className="relative">
                <img
                  src={import.meta.env.BASE_URL + 'assets/custom/hero_' + heroId + '_portrait.png'}
                  alt={hero.name}
                  className="h-9 w-9 rounded-md border border-amber-300/25 bg-zinc-950/90 object-cover"
                  style={{ imageRendering: 'pixelated' }}
                />
                {ultReady && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 animate-pulse items-center justify-center rounded-full bg-amber-300 text-[9px] font-black text-zinc-950 shadow">
                    ⚡
                  </span>
                )}
              </div>
              <div className="mt-1 w-full truncate text-center text-[10px] font-black leading-tight" style={{ color: hero.color }}>
                {hero.name}
              </div>
              <div className="font-mono text-[9px] leading-tight text-zinc-400">Lv.{runtime.level}</div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900 ring-1 ring-white/5">
                <div className="h-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-all duration-200" style={{ width: `${hpPct}%` }} />
              </div>
              <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-zinc-900">
                <div
                  className={'h-full transition-all duration-200 ' + (ultReady ? 'bg-amber-300' : 'bg-amber-600/75')}
                  style={{ width: `${runtime.ultimateEnergy}%` }}
                />
              </div>
            </div>

            {/* Desktop rich card layout */}
            <div className="hidden lg:block">
              <div className="flex items-center gap-2">
                <img
                  src={import.meta.env.BASE_URL + 'assets/custom/hero_' + heroId + '_portrait.png'}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-md border border-amber-300/20 bg-zinc-950/80 object-cover"
                  style={{ imageRendering: 'pixelated' }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-zinc-800/90 px-1 font-mono text-[10px] text-zinc-400">{index + 1}</span>
                    <span className="truncate text-sm font-black tracking-wide" style={{ color: hero.color }}>
                      {hero.name}
                    </span>
                    <span className="ml-auto text-[10px] font-semibold text-zinc-400">Lv.{runtime.level}</span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[10px] text-zinc-500">
                    <span>{hero.title}</span>
                    <span className="font-mono text-zinc-300">DPS {runtime.dps}</span>
                  </div>
                </div>
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[10px]">
                <span className="text-emerald-300">
                  HP {Math.ceil(runtime.hp).toLocaleString()}/{runtime.maxHp.toLocaleString()}
                  {shield > 0 && <span className="ml-1 text-amber-200">+盾{shield}</span>}
                </span>
                <span className="text-amber-300/90">{Math.round(runtime.ultimateEnergy)}%</span>
              </div>
              <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-zinc-900 ring-1 ring-white/5">
                <div className="h-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-all duration-200" style={{ width: `${hpPct}%` }} />
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-zinc-900">
                <div
                  className={'h-full transition-all duration-200 ' + (ultReady ? 'bg-gradient-to-r from-amber-300 to-yellow-100 shadow-[0_0_10px_#f5d06f]' : 'bg-amber-600/75')}
                  style={{ width: `${runtime.ultimateEnergy}%` }}
                />
              </div>
              {buffs.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {buffs.slice(0, 3).map((buff) => (
                    <span key={buff.id} className="rounded bg-zinc-950/90 px-1.5 py-0.5 text-[9px] font-bold ring-1 ring-white/10" style={{ color: buff.color }}>
                      ▲ {buff.label}
                    </span>
                  ))}
                </div>
              )}
              {!ultUnlocked ? (
                <span className="absolute right-1.5 top-1 rounded bg-zinc-800/90 px-1.5 py-0.5 text-[9px] text-zinc-400 ring-1 ring-white/5">技能树解锁</span>
              ) : (
                ultReady && (
                  <span className="absolute right-1.5 top-1 animate-pulse rounded bg-amber-300 px-1.5 py-0.5 text-[9px] font-black text-zinc-950 shadow">
                    终极就绪
                  </span>
                )
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
