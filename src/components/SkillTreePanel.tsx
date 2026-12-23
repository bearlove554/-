import type { ReactElement } from 'react';
import { SKILL_TREES, availableSkillPoints, canAllocateNode } from '@/data/skillTrees';
import { HERO_BY_ID } from '@/data/heroes';
import { useGameStore } from '@/store/gameStore';

export function SkillTreePanel(): ReactElement {
  const heroId = useGameStore((state) => state.selectedHeroId);
  const level = useGameStore((state) => state.party[heroId].level);
  const allocated = useGameStore((state) => state.skillTrees[heroId]);
  const allocate = useGameStore((state) => state.allocateNode);
  const respec = useGameStore((state) => state.respecHeroSkills);
  const recommend = useGameStore((state) => state.autoAllocateSkills);
  const points = availableSkillPoints(heroId, level, allocated);
  const nodes = SKILL_TREES[heroId];
  return <div className="space-y-3"><header className="rounded border border-purple-400/30 bg-purple-950/20 p-3"><div className="text-sm font-black text-purple-100">{HERO_BY_ID[heroId].name} · 技能树</div><div className="mt-1 text-[11px] text-zinc-400">等级 {level} · 可用技能点 <b className="text-amber-200">{points}</b></div><div className="mt-2 flex gap-2"><button onClick={() => recommend(heroId)} className="rounded border border-amber-300/40 px-2 py-1 text-[10px] text-amber-100">推荐加点</button><button onClick={() => respec(heroId)} className="rounded border border-zinc-700 px-2 py-1 text-[10px] text-zinc-300">免费洗点</button></div></header>{([1, 2, 3, 4] as const).map((tier) => <section key={tier} className="space-y-1.5"><div className="text-[10px] font-bold tracking-widest text-zinc-500">第{tier}阶 · {tier === 1 ? '初识' : '进阶'} · 等级{[1,3,6,10][tier-1]}解锁</div><div className="grid grid-cols-1 gap-1.5">{nodes.filter((node) => node.tier === tier).map((node) => { const owned = allocated.includes(node.id); const possible = canAllocateNode(heroId, level, allocated, node.id); const locked = !owned && !possible; return <button key={node.id} disabled={!possible} onClick={() => allocate(heroId, node.id)} className={'rounded border p-2 text-left transition ' + (owned ? 'border-emerald-400/70 bg-emerald-950/30' : locked ? 'border-zinc-800 bg-zinc-950/40 opacity-50' : 'border-purple-400/40 bg-zinc-900 hover:border-purple-300')}><div className="flex justify-between gap-2 text-[11px] font-bold"><span>{owned ? '✓ ' : locked ? '🔒 ' : '◇ '}{node.name}</span><span className="text-zinc-500">{node.cost ? node.cost + '点' : '已掌握'}</span></div><div className="mt-1 text-[10px] leading-relaxed text-zinc-400">{node.description}</div></button>; })}</div></section>)}</div>;
}
