import { useEffect, useRef, useState, type ReactElement } from 'react';
import Phaser from 'phaser';
import { createPhaserGame } from '@/game/PhaserGame';
import { useGameStore } from '@/store/gameStore';
import { PartyBar } from '@/components/PartyBar';
import { StageHeader } from '@/components/StageHeader';
import { HeroDetailPanel } from '@/components/HeroDetailPanel';
import { InventoryPanel } from '@/components/InventoryPanel';
import { MysticPanel } from '@/components/MysticPanel';
import { CodexPanel } from '@/components/CodexPanel';
import { LootToastStack } from '@/components/LootToastStack';
import { SkillTreePanel } from '@/components/SkillTreePanel';
import { CombatMeter } from '@/components/CombatMeter';
import { MerchantPanel } from '@/components/MerchantPanel';
import { CloudSaveModal } from '@/components/CloudSaveModal';
import { PetPanel } from '@/components/PetPanel';
import { VictoryBanner } from '@/components/VictoryBanner';
import { UltimateCutIn } from '@/components/UltimateCutIn';
import { DefeatBanner } from '@/components/DefeatBanner';
import { MilestoneBar } from '@/components/MilestoneBar';
import { BossHpBar } from '@/components/BossHpBar';
import { IdleBar } from '@/components/IdleBar';
import { MassacreBadge } from '@/components/MassacreBadge';
import { saveToStorage, parseSave } from '@/engine/save';
import { setAudioOptions } from '@/engine/audio';
import { calculateItemPower } from '@/engine/stats';
import { canAllocateNode, isSkillUnlocked, SKILL_TREES } from '@/data/skillTrees';
import { HEROES } from '@/data/heroes';
import type { GamePanel } from '@/types/game';

const tabs: Array<[GamePanel, string]> = [
  ['heroes', '英雄'],
  ['skills', '技能树'],
  ['inventory', '背包'],
  ['mystic', '工坊'],
  ['merchant', '秘商'],
  ['pets', '宠物'],
  ['codex', '图鉴'],
];

export default function App(): ReactElement {
  const viewportRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const activePanel = useGameStore((state) => state.activePanel);
  const setActivePanel = useGameStore((state) => state.setActivePanel);
  const selectedHeroId = useGameStore((state) => state.selectedHeroId);
  const setSelectedHero = useGameStore((state) => state.setSelectedHero);
  const combatLog = useGameStore((state) => state.combatLog);
  const party = useGameStore((state) => state.party);
  const skillTrees = useGameStore((state) => state.skillTrees);
  const bag = useGameStore((state) => state.bag);
  const equipped = useGameStore((state) => state.equipped);
  const castAllReadyUltimates = useGameStore((state) => state.castAllReadyUltimates);
  const offlineSummary = useGameStore((state) => state.offlineSummary);
  const claimOfflineRewards = useGameStore((state) => state.claimOfflineRewards);
  const [confirmReset, setConfirmReset] = useState(false);

  const readyUltCount = HEROES.filter(
    (hero) => party[hero.id].alive && party[hero.id].ultimateEnergy >= 100 && isSkillUnlocked(hero.id, skillTrees[hero.id], 3),
  ).length;

  const allocatableSkillHeroes = HEROES.filter((hero) =>
    SKILL_TREES[hero.id].some((node) => canAllocateNode(hero.id, party[hero.id].level, skillTrees[hero.id], node.id)),
  ).length;

  const bagUpgradeCount = bag.filter((item) => {
    const cur = equipped[selectedHeroId][item.slot];
    return calculateItemPower(item) > (cur ? calculateItemPower(cur) : 0);
  }).length;

  useEffect(() => {
    const state = useGameStore.getState();
    setAudioOptions(state.audio);
    const timer = window.setInterval(() => saveToStorage(useGameStore.getState().exportSave()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let timer: number | undefined;
    let previous = JSON.stringify(useGameStore.getState().exportSave());
    const unsubscribe = useGameStore.subscribe((next) => {
      const snapshot = JSON.stringify(next.exportSave());
      if (snapshot === previous) return;
      previous = snapshot;
      if (!next.cloudProfile || next.cloudStatus === 'conflict') return;
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void useGameStore.getState().uploadCloud();
      }, 60000);
    });
    return () => {
      unsubscribe();
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!viewportRef.current || gameRef.current) return;
    gameRef.current = createPhaserGame(viewportRef.current);
    return () => {
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, []);

  const exportSave = (): void => {
    const text = JSON.stringify(useGameStore.getState().exportSave());
    void navigator.clipboard?.writeText(text);
    window.prompt('复制以下存档 JSON：', text);
  };

  const importSave = (): void => {
    const text = window.prompt('粘贴存档 JSON：');
    if (!text) return;
    try {
      useGameStore.getState().importSave(parseSave(text));
    } catch {
      window.alert('存档格式无效，未导入。');
    }
  };

  const logDotColor = (kind: string): string =>
    kind === 'loot' ? 'text-amber-300' : kind === 'heal' ? 'text-emerald-300' : kind === 'damage' ? 'text-rose-300' : kind === 'stage' ? 'text-purple-300' : 'text-sky-300';

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#08070d] pb-[env(safe-area-inset-bottom)] text-zinc-100 lg:h-full lg:min-h-0 lg:overflow-hidden lg:pb-0">
      <StageHeader />
      <IdleBar />
      <CloudSaveModal />
      <LootToastStack />
      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-2.5 lg:grid-cols-[minmax(0,1fr)_376px] lg:p-3">
        <div className="flex min-h-0 min-w-0 flex-col gap-2.5">
          <section className="relative flex min-h-[240px] h-[38vh] max-h-[380px] min-w-0 flex-col overflow-hidden rounded-xl border border-amber-300/15 bg-[#090d16] shadow-[inset_0_1px_0_rgba(255,215,130,0.06),0_16px_48px_rgba(0,0,0,0.6)] lg:h-auto lg:max-h-none lg:min-h-0 lg:flex-1">
            <div
              ref={viewportRef}
              className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden [&>canvas]:!h-full [&>canvas]:!w-full [&>canvas]:max-h-full [&>canvas]:max-w-full"
            />
            <BossHpBar />
            <MassacreBadge />
            <CombatMeter />
            <VictoryBanner />
            <UltimateCutIn />
            <DefeatBanner />
            {readyUltCount >= 2 && (
              <button
                type="button"
                onClick={() => castAllReadyUltimates()}
                className="absolute bottom-3 right-3 z-30 animate-bounce rounded-lg border border-amber-200/80 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-3.5 py-2 text-xs font-black text-zinc-950 shadow-[0_0_24px_rgba(251,191,36,0.55)] transition hover:brightness-110 active:scale-95"
              >
                🔥 全队大招齐射 (Space) ×{readyUltCount}
              </button>
            )}
            <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-md border border-amber-300/15 bg-zinc-950/80 px-3 py-1.5 text-[11px] text-zinc-400 backdrop-blur-sm sm:block">
              按 <span className="font-bold text-amber-200">1-5</span> 单人大招 · <span className="font-bold text-amber-200">Space</span> 全队齐射 · <span className="font-bold text-rose-200">点怪集火</span> · <span className="font-bold text-sky-200">点神殿领增益</span>
            </div>
          </section>
          <PartyBar />
        </div>

        <aside className="flex flex-col rounded-xl border border-amber-300/15 bg-[#0d0c14] shadow-[inset_0_1px_0_rgba(255,215,130,0.06),0_16px_48px_rgba(0,0,0,0.55)] lg:min-h-0 lg:overflow-hidden">
          <MilestoneBar />
          <div className="grid grid-cols-7 border-b border-amber-300/15 bg-[#12101c]">
            {tabs.map(([id, label]) => {
              const badge =
                id === 'skills' && allocatableSkillHeroes > 0
                  ? { text: String(allocatableSkillHeroes), cls: 'bg-amber-400 text-zinc-950' }
                  : id === 'inventory' && bag.length >= 55
                    ? { text: '满', cls: 'bg-rose-500 text-white' }
                    : id === 'inventory' && bagUpgradeCount > 0
                      ? { text: String(Math.min(9, bagUpgradeCount)), cls: 'bg-emerald-400 text-zinc-950' }
                      : undefined;
              return (
                <button
                  key={id}
                  onClick={() => setActivePanel(id)}
                  className={`relative border-b-2 px-1 py-2.5 text-[11px] font-bold transition ${
                    activePanel === id
                      ? 'border-amber-300 bg-gradient-to-b from-amber-400/15 to-transparent text-amber-100'
                      : 'border-transparent text-zinc-500 hover:bg-white/[0.03] hover:text-zinc-200'
                  }`}
                >
                  {label}
                  {badge && (
                    <span className={`absolute right-0.5 top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full px-1 text-[9px] font-black leading-none shadow ${badge.cls}`}>
                      {badge.text}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {(activePanel === 'heroes' || activePanel === 'skills' || activePanel === 'inventory') && (
            <div className="grid grid-cols-5 gap-1 border-b border-white/[0.06] bg-[#100e19] px-2 py-1.5">
              {HEROES.map((hero) => {
                const active = selectedHeroId === hero.id;
                const canSkill = SKILL_TREES[hero.id].some((node) => canAllocateNode(hero.id, party[hero.id].level, skillTrees[hero.id], node.id));
                return (
                  <button
                    key={hero.id}
                    type="button"
                    onClick={() => setSelectedHero(hero.id)}
                    className={
                      'relative flex items-center justify-center gap-1 rounded-md border px-1 py-1 text-[10px] font-black transition ' +
                      (active
                        ? 'border-amber-300/75 bg-amber-400/15 text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.18)]'
                        : 'border-zinc-800/90 bg-zinc-950/60 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200')
                    }
                  >
                    <img
                      src={import.meta.env.BASE_URL + 'assets/custom/hero_' + hero.id + '_portrait.png'}
                      alt=""
                      className="h-4 w-4 shrink-0 rounded-sm object-cover"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <span className="truncate" style={{ color: active ? hero.color : undefined }}>
                      {hero.name}
                    </span>
                    {canSkill && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />}
                  </button>
                );
              })}
            </div>
          )}
          <div className="p-3.5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {activePanel === 'heroes' && <HeroDetailPanel heroId={selectedHeroId} />}
            {activePanel === 'skills' && <SkillTreePanel />}
            {activePanel === 'inventory' && <InventoryPanel />}
            {activePanel === 'mystic' && <MysticPanel />}
            {activePanel === 'merchant' && <MerchantPanel />}
            {activePanel === 'pets' && <PetPanel />}
            {(activePanel === 'sets' || activePanel === 'codex') && <CodexPanel />}
          </div>
          <div className="flex items-center gap-2 border-t border-zinc-800/80 bg-[#100e18] px-3 py-2">
            <button onClick={exportSave} className="rounded-md border border-zinc-700/80 bg-zinc-900/80 px-2.5 py-1 text-[10px] font-semibold text-zinc-300 transition hover:border-amber-300/50 hover:text-amber-100">
              导出JSON
            </button>
            <button onClick={importSave} className="rounded-md border border-zinc-700/80 bg-zinc-900/80 px-2.5 py-1 text-[10px] font-semibold text-zinc-300 transition hover:border-amber-300/50 hover:text-amber-100">
              导入JSON
            </button>
            <button onClick={() => setConfirmReset(true)} className="ml-auto rounded-md border border-red-900/70 bg-red-950/30 px-2.5 py-1 text-[10px] font-semibold text-red-300 transition hover:border-red-500/70 hover:bg-red-950/60">
              重置存档
            </button>
          </div>
          <div className="border-t border-zinc-800/80 bg-[#0a0910] px-3 py-2.5">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-zinc-500">战斗记录</div>
            <div className="max-h-[96px] space-y-1 overflow-y-auto pr-1 text-[11px] text-zinc-400">
              {combatLog.slice(0, 10).map((entry) => (
                <div key={entry.id} className="truncate">
                  <span className={`mr-1.5 ${logDotColor(entry.kind)}`}>●</span>
                  {entry.message}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </main>
      {offlineSummary && (
        <div className="fixed inset-0 z-[200] grid place-items-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl border border-amber-300/35 bg-[#12101c] p-5 shadow-2xl">
            <div className="text-lg font-black text-amber-100">离线远征结算</div>
            <p className="mt-3 text-sm text-zinc-300">
              离线 {Math.floor(offlineSummary.elapsedMs / 3600000)} 小时 {Math.floor((offlineSummary.elapsedMs % 3600000) / 60000)} 分钟，获得{' '}
              <b className="text-amber-300">{offlineSummary.gold.toLocaleString()}</b> 金币、
              <b className="text-emerald-300">{offlineSummary.xp.toLocaleString()}</b> 经验
              {offlineSummary.lootCount > 0 ? <> 与 <b className="text-purple-300">{offlineSummary.lootCount} 件</b> 高阶战利品</> : null}。
            </p>
            <button
              onClick={() => claimOfflineRewards()}
              className="mt-4 w-full rounded-md bg-amber-300 px-3 py-2 text-sm font-bold text-zinc-950 transition hover:bg-amber-200"
            >
              一键领取离线收益
            </button>
          </div>
        </div>
      )}
      {confirmReset && (
        <div className="fixed inset-0 z-[210] grid place-items-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-xl border border-red-400/35 bg-[#12101c] p-5 shadow-2xl">
            <div className="font-bold text-red-200">确认重置存档？</div>
            <p className="mt-2 text-xs text-zinc-400">英雄、装备与秘境进度将恢复初始状态。</p>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setConfirmReset(false)} className="rounded-md border border-zinc-700 px-3 py-1.5 text-xs transition hover:border-zinc-500">
                取消
              </button>
              <button
                onClick={() => {
                  useGameStore.getState().resetSave();
                  setConfirmReset(false);
                }}
                className="rounded-md bg-red-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-400"
              >
                确认重置
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
