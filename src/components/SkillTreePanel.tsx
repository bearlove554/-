import type { ReactElement } from 'react';
import { SKILL_TREES, availableSkillPoints, canAllocateNode } from '@/data/skillTrees';
import { HERO_BY_ID } from '@/data/heroes';
import { useGameStore } from '@/store/gameStore';

const tierNames: Record<1 | 2 | 3 | 4, string> = {
  1: '初识',
  2: '专精',
  3: '精通',
  4: '终极觉醒',
};

const tierLevels: Record<1 | 2 | 3 | 4, number> = {
  1: 1,
  2: 3,
  3: 6,
  4: 10,
};

export function SkillTreePanel(): ReactElement {
  const heroId = useGameStore((state) => state.selectedHeroId);
  const level = useGameStore((state) => state.party[heroId].level);
  const allocated = useGameStore((state) => state.skillTrees[heroId]);
  const allocate = useGameStore((state) => state.allocateNode);
  const respec = useGameStore((state) => state.respecHeroSkills);
  const recommend = useGameStore((state) => state.autoAllocateSkills);
  const points = availableSkillPoints(heroId, level, allocated);
  const nodes = SKILL_TREES[heroId];
  const hero = HERO_BY_ID[heroId];

  return (
    <div className="space-y-3">
      <header className="rounded-lg border border-purple-400/30 bg-gradient-to-b from-purple-950/35 to-[#12101a] p-3 shadow-[inset_0_1px_0_rgba(216,180,254,0.12)]">
        <div className="flex items-center justify-between">
          <div className="text-sm font-black" style={{ color: hero.color }}>
            {hero.name} · 技能树
          </div>
          <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 ring-1 ring-amber-300/30">
            可用 {points} 点
          </span>
        </div>
        <div className="mt-1 text-[11px] text-zinc-400">
          当前等级 Lv.{level} · 已点亮 {allocated.length}/{nodes.length} 节点
        </div>
        <div className="mt-2.5 flex gap-2">
          <button
            onClick={() => recommend(heroId)}
            className="rounded-md border border-amber-300/45 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-100 transition hover:border-amber-200 hover:bg-amber-400/20"
          >
            推荐加点
          </button>
          <button
            onClick={() => respec(heroId)}
            className="rounded-md border border-zinc-700/80 bg-zinc-900/90 px-2.5 py-1 text-[10px] text-zinc-300 transition hover:border-zinc-500 hover:text-white"
          >
            免费洗点
          </button>
        </div>
      </header>

      {([1, 2, 3, 4] as const).map((tier) => (
        <section key={tier} className="space-y-1.5">
          <div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-zinc-400">
            <span>
              第{tier}阶 · {tierNames[tier]}
            </span>
            <span className="text-zinc-600">· Lv.{tierLevels[tier]} 解锁</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {nodes
              .filter((node) => node.tier === tier)
              .map((node) => {
                const owned = allocated.includes(node.id);
                const possible = canAllocateNode(heroId, level, allocated, node.id);
                const locked = !owned && !possible;
                return (
                  <button
                    key={node.id}
                    disabled={!possible}
                    onClick={() => allocate(heroId, node.id)}
                    className={
                      'rounded-lg border p-2.5 text-left transition ' +
                      (owned
                        ? 'border-emerald-400/60 bg-emerald-950/25 shadow-[inset_0_1px_0_rgba(52,211,153,0.12)]'
                        : locked
                          ? 'border-zinc-800/80 bg-zinc-950/40 opacity-50'
                          : 'border-amber-300/45 bg-[#161324] hover:border-amber-200 hover:bg-[#1c1830]')
                    }
                  >
                    <div className="flex justify-between gap-2 text-[11px] font-bold">
                      <span className={owned ? 'text-emerald-200' : possible ? 'text-amber-100' : 'text-zinc-400'}>
                        {owned ? '✓ ' : locked ? '🔒 ' : '◆ '}
                        {node.name}
                      </span>
                      <span className={owned ? 'text-emerald-400/80' : possible ? 'text-amber-300' : 'text-zinc-600'}>
                        {owned ? '已掌握' : node.cost ? `${node.cost} 点` : '已掌握'}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] leading-relaxed text-zinc-400">{node.description}</div>
                  </button>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}
