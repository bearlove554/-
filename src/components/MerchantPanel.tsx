import { useState, type ReactElement } from 'react';
import { HEROES } from '@/data/heroes';
import { MERCHANT_COSTS } from '@/engine/merchant';
import { useGameStore } from '@/store/gameStore';
import type { HeroId } from '@/types/game';

export function MerchantPanel(): ReactElement {
  const state = useGameStore();
  const [heroId, setHeroId] = useState<HeroId>('yanxiong');
  const [feedback, setFeedback] = useState<string>('');
  const equipped = Object.values(state.equipped)
    .flatMap((slots) => Object.values(slots))
    .filter((item): item is NonNullable<typeof item> => Boolean(item) && (item.rarity === 'legendary' || item.rarity === 'set' || item.rarity === 'unique'));

  const notify = (message: string): void => {
    setFeedback(message);
    state.addCombatLog({ kind: 'system', message });
  };

  const canBuySet = state.forgottenSouls >= MERCHANT_COSTS.setCrate.souls && state.gold >= MERCHANT_COSTS.setCrate.gold;
  const canBuyUnique = state.forgottenSouls >= MERCHANT_COSTS.uniqueBox.souls && state.gold >= MERCHANT_COSTS.uniqueBox.gold;
  const canBless = state.forgottenSouls >= MERCHANT_COSTS.godBlessing.souls && state.gold >= MERCHANT_COSTS.godBlessing.gold;

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-purple-400/30 bg-gradient-to-b from-purple-950/35 to-[#12101a] p-3 shadow-[inset_0_1px_0_rgba(216,180,254,0.12)]">
        <div className="text-base font-black text-purple-100">灵魂秘商</div>
        <div className="mt-1 text-[11px] text-zinc-400">用遗忘之魂定向兑换，彻底告别非酋卡毕业。</div>
        <div className="mt-2 flex gap-3 text-xs font-semibold">
          <span className="text-amber-300">🪙 {state.gold.toLocaleString()}</span>
          <span className="text-purple-300">✦ {state.forgottenSouls} 遗忘之魂</span>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-amber-300/35 bg-amber-950/30 px-3 py-2 text-[11px] font-semibold text-amber-100">
          {feedback}
        </div>
      )}

      <div className="rounded-lg border border-zinc-800/90 bg-[#12101a] p-3">
        <div className="mb-2 text-xs font-bold text-emerald-200">职业套装秘匣</div>
        <select
          value={heroId}
          onChange={(event) => setHeroId(event.target.value as HeroId)}
          className="w-full rounded-md border border-zinc-700/80 bg-[#0d0c14] px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-emerald-400/60"
        >
          {HEROES.map((hero) => (
            <option key={hero.id} value={hero.id}>
              {hero.name} · {hero.title}
            </option>
          ))}
        </select>
        <button
          disabled={!canBuySet}
          onClick={() => {
            const item = state.buySetCrate(heroId);
            notify(item ? '秘商交付了保底套装：' + item.name + '（已入背包）' : '遗忘之魂或金币不足。');
          }}
          className="mt-2 w-full rounded-md border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
        >
          兑换套装秘匣 · {MERCHANT_COSTS.setCrate.souls}魂 / {MERCHANT_COSTS.setCrate.gold}金
        </button>
      </div>

      <div className="rounded-lg border border-zinc-800/90 bg-[#12101a] p-3">
        <div className="mb-2 text-xs font-bold text-fuchsia-200">独特散件盲盒</div>
        <button
          disabled={!canBuyUnique}
          onClick={() => {
            const item = state.buyUniqueMysteryBox();
            notify(item ? '盲盒开出紫金独特装备：' + item.name + '！（已入背包）' : '遗忘之魂或金币不足。');
          }}
          className="w-full rounded-md border border-fuchsia-400/40 bg-fuchsia-500/15 px-3 py-2 text-xs font-bold text-fuchsia-100 transition hover:bg-fuchsia-500/25 disabled:cursor-not-allowed disabled:opacity-40"
        >
          抽取随机独特散件 · {MERCHANT_COSTS.uniqueBox.souls}魂 / {MERCHANT_COSTS.uniqueBox.gold}金
        </button>
      </div>

      <div className="rounded-lg border border-zinc-800/90 bg-[#12101a] p-3">
        <div className="mb-1 text-xs font-bold text-amber-200">神赐卷轴</div>
        <div className="mb-2 text-[10px] leading-relaxed text-zinc-400">
          为已装备的传奇、套装或独特装备附加「攻击次数 / 连击」词缀并提升品质（{MERCHANT_COSTS.godBlessing.souls}魂 / {MERCHANT_COSTS.godBlessing.gold}金）。
        </div>
        {equipped.length === 0 ? (
          <div className="text-xs text-zinc-500">暂无可强化的传奇/套装/独特装备。</div>
        ) : (
          equipped.slice(0, 8).map((item) => (
            <button
              key={item.id}
              disabled={!canBless}
              onClick={() => notify(state.useGodBlessingScroll(item) ? '神赐卷轴强化了：' + item.name + '！' : '材料不足。')}
              className="mb-1.5 flex w-full items-center justify-between rounded-md border border-zinc-800 bg-[#0d0c14] px-2.5 py-1.5 text-left text-[11px] transition hover:border-amber-300/60 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="truncate text-zinc-200">{item.name}</span>
              <span className="ml-2 shrink-0 font-bold text-amber-300">强化</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
