import { useEffect, useRef, type ReactElement } from 'react';
import Phaser from 'phaser';
import { createPhaserGame } from '@/game/PhaserGame';
import { SET_DEFINITIONS } from '@/data/sets';
import { useGameStore } from '@/store/gameStore';
import { PartyBar } from '@/components/PartyBar';
import { StageHeader } from '@/components/StageHeader';
import { HeroDetailPanel } from '@/components/HeroDetailPanel';
import { InventoryPanel } from '@/components/InventoryPanel';
import { MysticPanel } from '@/components/MysticPanel';
import type { GamePanel } from '@/types/game';

const tabs: Array<[GamePanel, string]> = [['heroes', '英雄'], ['inventory', '背包'], ['mystic', '附魔'], ['sets', '套装图鉴']];

export default function App(): ReactElement {
  const viewportRef = useRef<HTMLDivElement>(null); const gameRef = useRef<Phaser.Game | null>(null); const activePanel = useGameStore((state) => state.activePanel); const setActivePanel = useGameStore((state) => state.setActivePanel); const selectedHeroId = useGameStore((state) => state.selectedHeroId); const combatLog = useGameStore((state) => state.combatLog);
  useEffect(() => { if (!viewportRef.current || gameRef.current) return; gameRef.current = createPhaserGame(viewportRef.current); return () => { gameRef.current?.destroy(true); gameRef.current = null; }; }, []);
  return <div className="flex h-full min-h-0 flex-col bg-zinc-950 text-zinc-100"><StageHeader /><main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_360px] gap-3 p-3"><section className="relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-zinc-800 bg-[#0b0f18] shadow-2xl"><div ref={viewportRef} className="flex min-h-0 flex-1 items-center justify-center [&>canvas]:max-h-full [&>canvas]:max-w-full" /><div className="pointer-events-none absolute bottom-3 left-3 rounded border border-zinc-700/80 bg-zinc-950/75 px-3 py-2 text-[11px] text-zinc-400">按 <span className="text-amber-200">1-5</span> 释放对应英雄终极技能 · 点按底部卡片也可施放</div></section><aside className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 shadow-xl"><div className="grid grid-cols-4 border-b border-zinc-800 bg-zinc-900/80">{tabs.map(([id, label]) => <button key={id} onClick={() => setActivePanel(id)} className={`border-b-2 px-1 py-3 text-[11px] font-bold ${activePanel === id ? 'border-amber-300 text-amber-100' : 'border-transparent text-zinc-500 hover:text-zinc-200'}`}>{label}</button>)}</div><div className="min-h-0 flex-1 overflow-y-auto p-4">{activePanel === 'heroes' && <HeroDetailPanel heroId={selectedHeroId} />}{activePanel === 'inventory' && <InventoryPanel />}{activePanel === 'mystic' && <MysticPanel />}{activePanel === 'sets' && <SetPanel />}</div><div className="border-t border-zinc-800 bg-zinc-950/60 p-3"><div className="mb-2 text-[10px] uppercase tracking-[0.22em] text-zinc-600">战斗记录</div><div className="space-y-1 text-[11px] text-zinc-400">{combatLog.slice(0, 6).map((entry) => <div key={entry.id} className="truncate"><span className="mr-1 text-zinc-600">·</span>{entry.message}</div>)}</div></div></aside></main><PartyBar /></div>;
}

function SetPanel(): ReactElement { return <div className="space-y-3"><div className="text-sm font-bold text-amber-100">五套传承与传奇威能</div>{SET_DEFINITIONS.map((set) => <div key={set.id} className="rounded border border-zinc-800 bg-zinc-900/60 p-3"><div className="font-bold" style={{ color: set.color }}>{set.name}</div><div className="mt-1 text-[11px] text-zinc-500">{set.legendaryPower}</div>{set.bonuses.map((bonus) => <div key={bonus.pieces} className="mt-2 text-[11px] leading-relaxed text-zinc-400"><span className="mr-1 text-amber-200">{bonus.pieces}件</span>{bonus.description}</div>)}</div>)}</div>; }
