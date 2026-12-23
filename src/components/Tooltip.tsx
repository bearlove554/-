import type { ReactElement } from 'react';
import { SET_BY_ID } from '@/data/sets';
import { getEffectiveSetPieceCount } from '@/engine/stats';
import { useGameStore } from '@/store/gameStore';
import type { EquipmentItem } from '@/types/game';

const rarityColor: Record<EquipmentItem['rarity'], string> = { common: '#e5e7eb', magic: '#67a7ff', rare: '#ffd166', legendary: '#ff9d4d', set: '#75e39b', unique: '#c4a1ff' };
const qualityLabel = (item: EquipmentItem): string => item.quality === 'primal' || item.primal ? '太古' : item.quality === 'ancient' || item.ancient ? '远古' : '普通';

export function Tooltip({ item, compare }: { item: EquipmentItem; compare?: EquipmentItem }): ReactElement {
  const set = item.setId ? SET_BY_ID[item.setId] : undefined;
  const equipped = useGameStore((state) => state.equipped);
  const setCount = set ? getEffectiveSetPieceCount(Object.values(equipped).flatMap((slots) => Object.values(slots).filter((entry): entry is EquipmentItem => Boolean(entry))), set.id) : 0;
  return <div className="w-72 rounded border-2 bg-zinc-950/95 p-3 text-xs shadow-2xl" style={{ borderColor: item.primal || item.quality === 'primal' ? '#dc2626' : rarityColor[item.rarity] }}>
    <div className="flex items-start justify-between gap-2"><div className="flex items-center gap-2"><img src={import.meta.env.BASE_URL + "assets/custom/icons/" + item.slot + ".png"} alt="" className="h-8 w-8 object-contain" style={{ imageRendering: "pixelated" }} /><div className="font-black" style={{ color: rarityColor[item.rarity] }}>{item.name}</div></div><span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">{qualityLabel(item)}</span></div>
    {item.rarity === 'unique' && <div className="mt-1 text-[10px] font-black tracking-widest text-purple-200">◆ 独特 · 紫金传奇</div>}
    <div className="mt-1 text-[10px] text-zinc-500">{item.slot} · 等级 {item.level} · {item.rarity === 'set' ? '套装' : item.rarity === 'legendary' ? '传奇' : '装备'}</div>
    <div className="my-2 border-t border-zinc-800" />
    <div className="space-y-1">{item.affixes.filter((affix) => affix.kind === 'primary').map((affix, index) => <div key={`${affix.id}-${index}`} className="text-emerald-300">◆ {affix.description}</div>)}</div>
    {item.affixes.some((affix) => affix.kind === 'secondary') && <div className="mt-2 space-y-1 border-t border-zinc-800 pt-2">{item.affixes.filter((affix) => affix.kind === 'secondary').map((affix, index) => <div key={`${affix.id}-${index}`} className="text-zinc-300">◇ {affix.description}</div>)}</div>}
    {item.legendaryPower && <div className="mt-2 border-t border-zinc-800 pt-2 leading-relaxed text-orange-300">◆ {item.legendaryPower}</div>}
    {set && <div className="mt-2 border-t border-zinc-800 pt-2"><div className="font-bold" style={{ color: set.color }}>{set.name} [{setCount}/6]</div>{set.bonuses.map((bonus) => <div key={bonus.pieces} className={setCount >= bonus.pieces ? 'mt-1 text-emerald-300' : 'mt-1 text-zinc-600'}>{setCount >= bonus.pieces ? '✓' : '○'} {bonus.pieces}件：{bonus.description}</div>)}</div>}
    {compare && <div className="mt-2 border-t border-zinc-800 pt-2 text-zinc-400">与当前装备相比：<span className={item.level >= compare.level ? 'text-emerald-300' : 'text-red-300'}>{item.level >= compare.level ? '更高等级' : '较低等级'}</span></div>}
  </div>;
}
