import { useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SET_BY_ID } from '@/data/sets';
import { calculateItemPower, getEffectiveSetPieceCount } from '@/engine/stats';
import { useGameStore } from '@/store/gameStore';
import type { EquipmentItem, EquipSlot, ItemRarity } from '@/types/game';

const rarityColor: Record<ItemRarity, string> = {
  common: '#e5e7eb',
  magic: '#67a7ff',
  rare: '#ffd166',
  legendary: '#ff9d4d',
  set: '#75e39b',
  unique: '#c4a1ff',
};

const rarityLabel: Record<ItemRarity, string> = {
  common: '普通',
  magic: '魔法',
  rare: '稀有',
  legendary: '传奇',
  set: '套装',
  unique: '独特',
};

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

const qualityLabel = (item: EquipmentItem): string =>
  item.quality === 'primal' || item.primal ? '太古' : item.quality === 'ancient' || item.ancient ? '远古' : '普通';

export function Tooltip({ item, compare }: { item: EquipmentItem; compare?: EquipmentItem }): ReactElement {
  const set = item.setId ? SET_BY_ID[item.setId] : undefined;
  const equipped = useGameStore((state) => state.equipped);
  const setCount = set
    ? getEffectiveSetPieceCount(
        Object.values(equipped).flatMap((slots) => Object.values(slots).filter((entry): entry is EquipmentItem => Boolean(entry))),
        set.id,
      )
    : 0;
  const itemPower = calculateItemPower(item);
  const comparePower = compare ? calculateItemPower(compare) : undefined;
  const powerDelta = comparePower !== undefined ? Math.round(((itemPower - comparePower) / Math.max(1, comparePower)) * 100) : undefined;
  const borderColor = item.primal || item.quality === 'primal' ? '#ef4444' : rarityColor[item.rarity];

  return (
    <div
      className="w-72 rounded-lg border-2 bg-[#0d0b14]/98 p-3 text-xs shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-md"
      style={{ borderColor }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src={import.meta.env.BASE_URL + 'assets/custom/icons/' + item.slot + '.png'}
            alt=""
            className="h-9 w-9 shrink-0 rounded border border-white/10 bg-zinc-950/90 p-0.5 object-contain"
            style={{ imageRendering: 'pixelated' }}
          />
          <div className="min-w-0">
            <div className="truncate font-black" style={{ color: rarityColor[item.rarity] }}>
              {item.enhanceLevel ? `${item.enhanceLevel >= 10 ? '★' : ''}+${item.enhanceLevel} ` : ''}
              {item.name}
            </div>
            <div className="mt-0.5 text-[10px] text-zinc-400">
              {slotLabel[item.slot]} · Lv.{item.level} · {rarityLabel[item.rarity]}
            </div>
          </div>
        </div>
        <span
          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
            item.primal || item.quality === 'primal'
              ? 'bg-red-950/80 text-red-200 ring-1 ring-red-400/50'
              : item.ancient || item.quality === 'ancient'
                ? 'bg-amber-950/80 text-amber-200 ring-1 ring-amber-400/40'
                : 'bg-zinc-800/90 text-zinc-300'
          }`}
        >
          {qualityLabel(item)}
        </span>
      </div>
      {item.rarity === 'unique' && (
        <div className="mt-1.5 rounded bg-purple-950/50 px-2 py-0.5 text-[10px] font-black tracking-widest text-purple-200 ring-1 ring-purple-400/30">
          ◆ 独特 · 紫金机制散件
        </div>
      )}
      <div className="my-2 border-t border-zinc-800/90" />
      <div className="space-y-1">
        {item.affixes
          .filter((affix) => affix.kind === 'primary')
          .map((affix, index) => (
            <div key={`${affix.id}-${index}`} className="text-emerald-300">
              ◆ {affix.description}
            </div>
          ))}
      </div>
      {item.affixes.some((affix) => affix.kind === 'secondary') && (
        <div className="mt-2 space-y-1 border-t border-zinc-800/90 pt-2">
          {item.affixes
            .filter((affix) => affix.kind === 'secondary')
            .map((affix, index) => (
              <div key={`${affix.id}-${index}`} className="text-zinc-300">
                ◇ {affix.description}
              </div>
            ))}
        </div>
      )}
      {item.legendaryPower && (
        <div className="mt-2 border-t border-zinc-800/90 pt-2 leading-relaxed text-orange-300">◆ {item.legendaryPower}</div>
      )}
      {set && (
        <div className="mt-2 border-t border-zinc-800/90 pt-2">
          <div className="font-bold" style={{ color: set.color }}>
            {set.name} [{setCount}/6]
          </div>
          {set.bonuses.map((bonus) => (
            <div key={bonus.pieces} className={setCount >= bonus.pieces ? 'mt-1 text-emerald-300' : 'mt-1 text-zinc-500'}>
              {setCount >= bonus.pieces ? '✓' : '○'} {bonus.pieces}件：{bonus.description}
            </div>
          ))}
        </div>
      )}
      {powerDelta !== undefined && (
        <div className="mt-2 flex items-center justify-between border-t border-zinc-800/90 pt-2 text-[11px] text-zinc-400">
          <span>综合战力对比</span>
          <span className={powerDelta >= 0 ? 'font-black text-emerald-300' : 'font-black text-rose-300'}>
            {powerDelta >= 0 ? `↑ +${powerDelta}%` : `↓ ${powerDelta}%`}
          </span>
        </div>
      )}
    </div>
  );
}

/** Portal-backed hover tooltip that floats cleanly to the left of the sidebar without ever being clipped. */
export function ItemTooltipTrigger({
  item,
  compare,
  children,
}: {
  item?: EquipmentItem;
  compare?: EquipmentItem;
  children: ReactNode;
}): ReactElement {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const handleEnter = (event: React.MouseEvent<HTMLDivElement>): void => {
    if (!item) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const tooltipWidth = 296;
    const left = rect.left > tooltipWidth + 16 ? rect.left - tooltipWidth - 10 : Math.min(window.innerWidth - tooltipWidth - 12, rect.right + 10);
    const top = Math.max(12, Math.min(window.innerHeight - 340, rect.top - 12));
    setPos({ top, left });
  };

  return (
    <div onMouseEnter={handleEnter} onMouseLeave={() => setPos(null)}>
      {children}
      {item &&
        pos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="pointer-events-none fixed z-[300]" style={{ top: pos.top, left: pos.left }}>
            <Tooltip item={item} compare={compare} />
          </div>,
          document.body,
        )}
    </div>
  );
}
