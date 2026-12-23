import { useState, type ReactElement } from 'react';
import { HEROES } from '@/data/heroes';
import { useGameStore } from '@/store/gameStore';

export function CombatMeter(): ReactElement {
  const [open, setOpen] = useState(false);
  const meter = useGameStore((state) => state.combatMeter);
  const reset = useGameStore((state) => state.resetCombatMeter);
  const totals = ['damage', 'tanked', 'healing'] as const;
  const labels = { damage: '输出伤害', tanked: '承受伤害', healing: '治疗量' };
  return <div className="absolute right-3 top-3 z-50 w-56 rounded border border-amber-300/30 bg-zinc-950/80 p-2 shadow-xl backdrop-blur"><div className="flex items-center justify-between"><button onClick={() => setOpen(!open)} className="text-xs font-black text-amber-100">战斗统计 {open ? '−' : '+'}</button><button onClick={reset} className="text-[10px] text-zinc-500 hover:text-red-300">重置</button></div>{open && <div className="mt-2 space-y-2">{totals.map((stat) => { const max = Math.max(1, ...HEROES.map((hero) => meter[hero.id][stat])); return <section key={stat}><div className="mb-1 text-[9px] font-bold tracking-wider text-zinc-500">{labels[stat]}</div>{HEROES.map((hero) => <div key={hero.id} className="mb-1 flex items-center gap-2 text-[9px]"><span className="w-10 text-zinc-300">{hero.name}</span><div className="h-1.5 flex-1 rounded bg-zinc-800"><div className="h-full rounded bg-gradient-to-r from-amber-700 to-amber-300" style={{ width: (meter[hero.id][stat] / max * 100) + '%' }} /></div><span className="w-12 text-right tabular-nums text-zinc-400">{meter[hero.id][stat].toLocaleString()}</span></div>)}</section>; })}</div>}</div>;
}
