import { LEGENDARY_POWERS, SET_DEFINITIONS } from '@/data/sets';
import { useGameStore } from '@/store/gameStore';
import type { ReactElement } from 'react';

export function CodexPanel(): ReactElement {
  const { bag, equipped, trySet, trialBackup } = useGameStore();
  const items = [...bag, ...Object.values(equipped).flatMap((slots) => Object.values(slots))];
  const collectedSets = new Set(items.flatMap((item) => item?.setId ? [item.setId] : []));
  const collectedPowers = new Set(items.flatMap((item) => item?.powerId ? [item.powerId] : []));
  return <div className="space-y-4"><div className="text-sm font-bold text-amber-100">五雄套装图鉴 · 已收集 {collectedSets.size}/5 套 · 威能 {collectedPowers.size}/{LEGENDARY_POWERS.length}</div>{SET_DEFINITIONS.map((set) => <section key={set.id} className="rounded border border-zinc-800 bg-zinc-900/60 p-3"><div className="flex items-center justify-between gap-2"><div className="font-bold" style={{ color: set.color }}>{set.name} {collectedSets.has(set.id) ? '✓' : '· 未收集'}</div><button onClick={() => trySet(set.heroId)} className="rounded border border-amber-300/40 bg-amber-300/10 px-2 py-1 text-[10px] font-bold text-amber-100">{trialBackup?.heroId === set.heroId ? '结束体验并恢复装备' : '体验套装 / 试穿6件套'}</button></div><div className="mt-1 text-[11px] text-zinc-400">{set.legendaryPower}</div>{set.bonuses.map((bonus) => <div key={bonus.pieces} className="mt-2 text-[11px] leading-relaxed text-zinc-400"><span className="mr-1 text-amber-200">{bonus.pieces}件</span>{bonus.description}</div>)}</section>)}<section className="rounded border border-zinc-800 bg-zinc-900/60 p-3"><div className="mb-2 text-xs font-bold text-orange-200">十二传奇威能</div>{LEGENDARY_POWERS.map((power) => <div key={power.id} className="border-t border-zinc-800 py-2"><div className="text-[11px] font-bold" style={{ color: power.color }}>{power.name} {collectedPowers.has(power.id) ? '✓' : '· 未收集'}</div><div className="text-[10px] text-zinc-500">{power.description}</div></div>)}</section></div>;
}
