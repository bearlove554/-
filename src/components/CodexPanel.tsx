import { LEGENDARY_POWERS, SET_DEFINITIONS } from '@/data/sets';
import { UNIQUES } from '@/data/uniques';
import { SQUAD_SYNERGIES } from '@/data/synergies';
import { getUniqueStageName } from '@/data/stages';
import { calculateCodexAura } from '@/engine/codexAura';
import { useGameStore } from '@/store/gameStore';
import type { ReactElement } from 'react';

export function CodexPanel(): ReactElement {
  const { bag, equipped, trySet, trialBackup, synergyCounts, codexIds } = useGameStore();
  const items = [...bag, ...Object.values(equipped).flatMap((slots) => Object.values(slots))];
  const collectedSets = new Set([
    ...items.flatMap((item) => (item?.setId ? [item.setId] : [])),
    ...codexIds.filter((k) => k.startsWith('set:')).map((k) => k.slice(4)),
  ]);
  const collectedPowers = new Set([
    ...items.flatMap((item) => (item?.powerId ? [item.powerId] : [])),
    ...codexIds.filter((k) => k.startsWith('power:')).map((k) => k.slice(6)),
    ...codexIds.filter((k) => k.startsWith('unique:')).map((k) => k.slice(7)),
  ]);
  const aura = calculateCodexAura(codexIds);

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-purple-400/40 bg-gradient-to-br from-purple-950/35 via-[#151126] to-amber-950/20 p-3 shadow-[inset_0_1px_0_rgba(216,180,254,0.16)]">
        <div className="flex items-center justify-between">
          <div className="text-xs font-black text-purple-200">📖 图鉴收集永久全队光环</div>
          <span className="rounded-full bg-purple-500/25 px-2 py-0.5 font-mono text-[10px] font-bold text-purple-100 ring-1 ring-purple-400/40">
            已点亮 {aura.collectedCount} / {aura.totalCount}
          </span>
        </div>
        <div className="mt-1 text-[10px] text-zinc-400">
          每点亮 1 项套装、传奇威能、独特散件或变异宠物，全队永久累加属性（装备分解后依然永久保留）：
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="rounded bg-zinc-950/75 px-2 py-1 text-amber-200">
            全伤害 <b className="font-mono">+{Math.round(aura.damageBonus * 100)}%</b>
          </div>
          <div className="rounded bg-zinc-950/75 px-2 py-1 text-rose-200">
            暴击率 <b className="font-mono">+{(aura.critChanceBonus * 100).toFixed(1)}%</b>
          </div>
          <div className="rounded bg-zinc-950/75 px-2 py-1 text-purple-200">
            掉宝率 <b className="font-mono">+{Math.round(aura.magicFindBonus * 100)}%</b>
          </div>
          <div className="rounded bg-zinc-950/75 px-2 py-1 text-emerald-200">
            金币获取 <b className="font-mono">+{Math.round(aura.goldFindBonus * 100)}%</b>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-amber-300/30 bg-gradient-to-b from-amber-950/25 to-[#12101a] p-3">
        <div className="mb-2 text-xs font-black text-amber-200">⚡ 五雄羁绊连携（自动生效）</div>
        {SQUAD_SYNERGIES.map((syn) => (
          <div key={syn.id} className="border-t border-amber-300/15 py-2 first:border-t-0 first:pt-0">
            <div className="flex items-center justify-between text-[11px] font-bold text-amber-100">
              <span>{syn.name}</span>
              <span className="font-mono text-[10px] text-emerald-300">已触发 {synergyCounts[syn.id] ?? 0} 次</span>
            </div>
            <div className="mt-0.5 text-[10px] leading-relaxed text-zinc-400">{syn.description}</div>
          </div>
        ))}
      </section>

      <div className="text-sm font-bold text-amber-100">
        五雄套装图鉴 · 已收集 {collectedSets.size}/5 套 · 威能 {collectedPowers.size}/{LEGENDARY_POWERS.length + UNIQUES.length}
      </div>

      {SET_DEFINITIONS.map((set) => (
        <section key={set.id} className="rounded border border-zinc-800 bg-zinc-900/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold" style={{ color: set.color }}>
              {set.name} {collectedSets.has(set.id) ? '✓' : '· 未收集'}
            </div>
            <button
              onClick={() => trySet(set.heroId)}
              className="rounded border border-amber-300/40 bg-amber-300/10 px-2 py-1 text-[10px] font-bold text-amber-100"
            >
              {trialBackup?.heroId === set.heroId ? '结束体验并恢复装备' : '体验套装 / 试穿6件套'}
            </button>
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">{set.legendaryPower}</div>
          {set.bonuses.map((bonus) => (
            <div key={bonus.pieces} className="mt-2 text-[11px] leading-relaxed text-zinc-400">
              <span className="mr-1 text-amber-200">{bonus.pieces}件</span>
              {bonus.description}
            </div>
          ))}
        </section>
      ))}

      <section className="rounded border border-zinc-800 bg-zinc-900/60 p-3">
        <div className="mb-2 text-xs font-bold text-orange-200">十二传奇威能</div>
        {LEGENDARY_POWERS.map((power) => (
          <div key={power.id} className="border-t border-zinc-800 py-2">
            <div className="text-[11px] font-bold" style={{ color: power.color }}>
              {power.name} {collectedPowers.has(power.id) ? '✓' : '· 未收集'}
            </div>
            <div className="text-[10px] text-zinc-500">{power.description}</div>
          </div>
        ))}
      </section>

      <section className="rounded border border-purple-300/30 bg-purple-950/10 p-3">
        <div className="mb-2 text-xs font-bold text-purple-200">独特散件图鉴</div>
        {UNIQUES.map((unique) => (
          <div key={unique.id} className="border-t border-purple-900/40 py-2">
            <div className="text-[11px] font-bold text-amber-200">
              ◆ {unique.name} {collectedPowers.has(unique.id) ? '✓ 已收集' : '· 未收集'}
            </div>
            <div className="text-[10px] text-zinc-400">{unique.description}</div>
            <div className="text-[10px] text-purple-300">专属地图：{getUniqueStageName(unique.id)}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
