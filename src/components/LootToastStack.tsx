import { useEffect, type ReactElement } from 'react';
import { useGameStore } from '@/store/gameStore';
import type { EquipSlot } from '@/types/game';

const slotLabel: Record<EquipSlot, string> = {
  helm: '头盔',
  shoulders: '肩甲',
  chest: '胸甲',
  gloves: '手套',
  belt: '腰带',
  pants: '腿甲',
  boots: '战靴',
  weapon: '武器',
  offhand: '副手',
  amulet: '护符',
  ring1: '戒指',
  ring2: '戒指',
};

export function LootToastStack(): ReactElement {
  const toasts = useGameStore((state) => state.lootToasts);
  const dismiss = useGameStore((state) => state.dismissLootToast);

  useEffect(() => {
    const timers = toasts.map((toast) => window.setTimeout(() => dismiss(toast.id), Math.max(0, 4500 - (Date.now() - toast.at))));
    return () => timers.forEach(window.clearTimeout);
  }, [toasts, dismiss]);

  return (
    <div className="pointer-events-none fixed right-4 top-20 z-[180] flex w-80 flex-col gap-2">
      {toasts.map(({ id, item }) => {
        const color = item.primal
          ? 'border-red-400 text-red-100'
          : item.rarity === 'unique'
            ? 'border-purple-300 text-amber-100 shadow-[0_0_22px_#a855f766]'
            : item.rarity === 'set'
              ? 'border-emerald-400 text-emerald-100'
              : item.rarity === 'legendary'
                ? 'border-orange-400 text-orange-100'
                : 'border-yellow-300 text-yellow-100';
        const quality = item.primal
          ? '太古'
          : item.ancient
            ? '远古'
            : item.rarity === 'unique'
              ? '◆ 独特'
              : item.rarity === 'set'
                ? '套装'
                : item.rarity === 'legendary'
                  ? '传奇'
                  : '稀有';
        return (
          <button
            key={id}
            onClick={() => dismiss(id)}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border bg-[#0e0c16]/95 px-3 py-2 text-left shadow-xl backdrop-blur-sm ${color}`}
          >
            <img
              src={import.meta.env.BASE_URL + 'assets/custom/icons/' + item.slot + '.png'}
              alt=""
              className="h-9 w-9 shrink-0 rounded border border-white/10 bg-zinc-950/90 p-0.5 object-contain"
              style={{ imageRendering: 'pixelated' }}
            />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold tracking-[0.18em] opacity-75">
                战利品掉落 · {quality} · {slotLabel[item.slot]}
              </div>
              <div className="mt-0.5 truncate text-sm font-black">{item.name}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
