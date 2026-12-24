import { useMemo, useState, type ReactElement } from 'react';
import { HEROES, HERO_BY_ID } from '@/data/heroes';
import { useGameStore } from '@/store/gameStore';
import { ItemTooltipTrigger } from '@/components/Tooltip';
import { calculateItemPower } from '@/engine/stats';
import type { EquipmentItem, HeroId, ItemRarity } from '@/types/game';

const rarityNames: Record<ItemRarity, string> = {
  common: '白色普通',
  magic: '蓝色魔法',
  rare: '黄色稀有',
  legendary: '橙色传奇',
  set: '绿色套装',
  unique: '紫金独特',
};

const rarityRank: Record<ItemRarity, number> = {
  common: 1,
  magic: 2,
  rare: 3,
  legendary: 4,
  set: 5,
  unique: 6,
};

const rarityColors: Record<ItemRarity, string> = {
  common: '#e5e7eb',
  magic: '#67a7ff',
  rare: '#ffd166',
  legendary: '#ff9d4d',
  set: '#75e39b',
  unique: '#c4a1ff',
};

const slotNames: Record<EquipmentItem['slot'], string> = {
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

export function InventoryPanel(): ReactElement {
  const bag = useGameStore((state) => state.bag);
  const equipped = useGameStore((state) => state.equipped);
  const autoEquip = useGameStore((state) => state.autoEquipBetter);
  const autoEquipAll = useGameStore((state) => state.autoEquipAll);
  const heroId = useGameStore((state) => state.selectedHeroId);
  const equip = useGameStore((state) => state.equipItem);
  const toggleLock = useGameStore((state) => state.toggleLockItem);
  const salvageOne = useGameStore((state) => state.salvageOne);
  const salvageBasics = useGameStore((state) => state.salvageBasics);
  const [rarity, setRarity] = useState<ItemRarity | 'all'>('all');
  const [heroFilter, setHeroFilter] = useState<HeroId | 'all'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'power' | 'rarity'>('recent');

  const filtered = useMemo(() => {
    const list = bag
      .filter((item) => rarity === 'all' || item.rarity === rarity)
      .filter((item) => heroFilter === 'all' || item.setId === HEROES.find((hero) => hero.id === heroFilter)?.setId);
    if (sortBy === 'power') return [...list].sort((a, b) => calculateItemPower(b) - calculateItemPower(a));
    if (sortBy === 'rarity') {
      return [...list].sort(
        (a, b) =>
          (b.primal ? 10 : b.ancient ? 2 : 0) +
          rarityRank[b.rarity] -
          ((a.primal ? 10 : a.ancient ? 2 : 0) + rarityRank[a.rarity]) ||
          calculateItemPower(b) - calculateItemPower(a),
      );
    }
    return list;
  }, [bag, rarity, heroFilter, sortBy]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-black text-amber-100">背包 · {bag.length}/60</div>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => autoEquipAll()}
            className="rounded-md border border-amber-300/60 bg-gradient-to-r from-amber-500/20 to-emerald-500/20 px-2 py-1 text-[10px] font-black text-amber-100 transition hover:border-amber-200 hover:brightness-110"
            title="智能为五位英雄一键穿戴各自更强的套装与高战力装备"
          >
            全队换装
          </button>
          <button
            onClick={() => autoEquip(heroId)}
            className="rounded-md border border-emerald-400/45 bg-emerald-950/30 px-2 py-1 text-[10px] font-bold text-emerald-200 transition hover:border-emerald-300"
          >
            单人换装
          </button>
          <button
            onClick={salvageBasics}
            className="rounded-md border border-zinc-700/80 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-300 transition hover:border-rose-400/70 hover:text-rose-200"
          >
            分解白蓝黄
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <select
          value={rarity}
          onChange={(event) => setRarity(event.target.value as ItemRarity | 'all')}
          className="rounded-md border border-zinc-700/80 bg-[#14121f] px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-amber-300/60"
        >
          <option value="all">全部稀有度</option>
          {Object.entries(rarityNames).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
        <select
          value={heroFilter}
          onChange={(event) => setHeroFilter(event.target.value as HeroId | 'all')}
          className="rounded-md border border-zinc-700/80 bg-[#14121f] px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-amber-300/60"
        >
          <option value="all">全部套装</option>
          {HEROES.map((hero) => (
            <option key={hero.id} value={hero.id}>
              {hero.name}套装
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value as 'recent' | 'power' | 'rarity')}
          className="rounded-md border border-zinc-700/80 bg-[#14121f] px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-amber-300/60"
        >
          <option value="recent">按最新掉落</option>
          <option value="power">按战力最高</option>
          <option value="rarity">按品质稀有</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-700/80 bg-[#100e18]/60 p-6 text-center text-xs text-zinc-500">
          击败小怪、精英、首领或大秘境守护者获取传奇、套装与独特装备。
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {filtered.map((item) => (
            <BagItem
              key={item.id}
              item={item}
              heroId={heroId}
              onEquip={() => equip(heroId, item)}
              onToggleLock={() => toggleLock(item.id)}
              onSalvage={() => salvageOne(item)}
              compare={equipped[heroId][item.slot]}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BagItem({
  item,
  heroId,
  onEquip,
  onToggleLock,
  onSalvage,
  compare,
}: {
  item: EquipmentItem;
  heroId: HeroId;
  onEquip: () => void;
  onToggleLock: () => void;
  onSalvage: () => void;
  compare?: EquipmentItem;
}): ReactElement {
  const color = item.primal || item.quality === 'primal' ? '#ef4444' : rarityColors[item.rarity];
  const itemPower = calculateItemPower(item);
  const comparePower = compare ? calculateItemPower(compare) : undefined;
  const isUp = comparePower === undefined || itemPower >= comparePower;
  const pct = comparePower !== undefined ? Math.round((Math.abs(itemPower - comparePower) / Math.max(1, comparePower)) * 100) : 100;

  return (
    <ItemTooltipTrigger item={item} compare={compare}>
      <div
        className="rounded-lg border bg-[#12101a] p-2 transition hover:bg-[#171423]"
        style={{ borderColor: `${color}55` }}
      >
        <div className="flex items-center gap-2">
          <img
            src={import.meta.env.BASE_URL + 'assets/custom/icons/' + item.slot + '.png'}
            alt=""
            className="h-8 w-8 shrink-0 rounded bg-zinc-950/80 p-0.5 object-contain"
            style={{ imageRendering: 'pixelated' }}
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] font-bold" style={{ color }}>
              {item.name}
              {(item.enhanceLevel ?? 0) > 0 && <span className="ml-1 text-amber-300">+{item.enhanceLevel}</span>}
            </div>
            <div className="text-[10px] text-zinc-500">
              {slotNames[item.slot]} · Lv.{item.level}
            </div>
          </div>
        </div>
        <div className={'mt-1.5 text-[10px] font-black ' + (isUp ? 'text-emerald-300' : 'text-rose-300')}>
          {isUp ? '↑ +' : '↓ -'}
          {pct}% 战力
        </div>
        <div className="mt-2 flex gap-1">
          <button
            onClick={onEquip}
            className="flex-1 rounded bg-zinc-800/90 px-1.5 py-1 text-[10px] font-semibold text-zinc-100 transition hover:bg-emerald-900/60"
          >
            给{HERO_BY_ID[heroId].name}
          </button>
          <button
            onClick={onToggleLock}
            className={
              'rounded px-1.5 py-1 text-[10px] transition ' +
              (item.locked ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/40' : 'bg-zinc-900 text-zinc-500 hover:text-zinc-200')
            }
            title={item.locked ? '已锁定保护（点击解锁）' : '点击锁定，防止误拆'}
          >
            {item.locked ? '🔒' : '🔓'}
          </button>
          <button
            onClick={onSalvage}
            disabled={Boolean(item.locked)}
            className={
              'rounded px-1.5 py-1 text-[10px] transition ' +
              (item.locked
                ? 'cursor-not-allowed bg-zinc-950 text-zinc-700'
                : 'bg-zinc-900 text-zinc-400 hover:bg-rose-950/70 hover:text-rose-200')
            }
            title={item.locked ? '装备已锁定，无法分解' : '分解此装备'}
          >
            分
          </button>
        </div>
      </div>
    </ItemTooltipTrigger>
  );
}
