import { useEffect, type ReactElement } from 'react';
import { useGameStore } from '@/store/gameStore';

export function LootToastStack(): ReactElement {
  const toasts = useGameStore((state) => state.lootToasts);
  const dismiss = useGameStore((state) => state.dismissLootToast);

  useEffect(() => {
    const timers = toasts.map((toast) => window.setTimeout(() => dismiss(toast.id), Math.max(0, 4500 - (Date.now() - toast.at))));
    return () => timers.forEach(window.clearTimeout);
  }, [toasts, dismiss]);

  return <div className="pointer-events-none fixed right-4 top-20 z-[180] flex w-80 flex-col gap-2">{toasts.map(({ id, item }) => {
    const color = item.primal ? 'border-red-400 text-red-100' : item.rarity === 'unique' ? 'border-purple-300 text-amber-100 shadow-[0_0_22px_#a855f766]' : item.rarity === 'set' ? 'border-emerald-400 text-emerald-100' : item.rarity === 'legendary' ? 'border-orange-400 text-orange-100' : 'border-yellow-300 text-yellow-100';
    const quality = item.primal ? '太古' : item.ancient ? '远古' : item.rarity === 'unique' ? '◆ 独特' : item.rarity === 'set' ? '套装' : item.rarity === 'legendary' ? '传奇' : '稀有';
    return <button key={id} onClick={() => dismiss(id)} className={`pointer-events-auto rounded border bg-zinc-950/95 px-3 py-2 text-left shadow-xl animate-[toast-in_0.24s_ease-out] ${color}`}><div className="text-[10px] font-bold tracking-[0.2em] opacity-70">战利品掉落 · {quality}</div><div className="mt-0.5 flex items-center gap-2 text-sm font-black"><span>{item.icon}</span><span>{item.name}</span></div></button>;
  })}</div>;
}
