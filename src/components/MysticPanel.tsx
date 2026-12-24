import { useMemo, useState, type ReactElement } from 'react';
import { useGameStore } from '@/store/gameStore';
import {
  CUBE_EXTRACT_COST,
  MAX_ENHANCE_LEVEL,
  getEnhanceCost,
  getExtractablePower,
  resolveCubePowerMeta,
} from '@/engine/cubeAndForge';
import { GEM_DEFS, GEM_TYPES, gemKey, getGemDescription, getGemDisplayName, MAX_GEM_TIER } from '@/data/gems';
import type { CubeSlot, EquipmentItem } from '@/types/game';

type WorkshopTab = 'enchant' | 'cube' | 'forge' | 'gems';

const cubeSlotLabels: Record<CubeSlot, string> = {
  weapon: '武器威能槽',
  armor: '防具威能槽',
  jewelry: '饰品威能槽',
};

export function MysticPanel(): ReactElement {
  const [subTab, setSubTab] = useState<WorkshopTab>('enchant');
  const [feedback, setFeedback] = useState('');
  const bag = useGameStore((state) => state.bag);
  const equipped = useGameStore((state) => state.equipped);
  const selected = useGameStore((state) => state.selectedMysticItemId);
  const candidates = useGameStore((state) => state.enchantCandidates);
  const beginEnchant = useGameStore((state) => state.beginEnchant);
  const chooseEnchant = useGameStore((state) => state.chooseEnchant);
  const gold = useGameStore((state) => state.gold);
  const forgottenSouls = useGameStore((state) => state.forgottenSouls);
  const materials = useGameStore((state) => state.materials);
  const cubeExtractedIds = useGameStore((state) => state.cubeExtractedIds);
  const cubeActive = useGameStore((state) => state.cubeActive);
  const extractToCube = useGameStore((state) => state.extractToCube);
  const equipCubePower = useGameStore((state) => state.equipCubePower);
  const enhanceItem = useGameStore((state) => state.enhanceItem);
  const gems = useGameStore((state) => state.gems);
  const upgradeGem = useGameStore((state) => state.upgradeGem);
  const socketGem = useGameStore((state) => state.socketGem);
  const unsocketGem = useGameStore((state) => state.unsocketGem);

  const [itemId, setItemId] = useState(selected ?? '');
  const pool = useMemo(
    () => [...bag, ...Object.values(equipped).flatMap((slots) => Object.values(slots).filter((item): item is EquipmentItem => Boolean(item)))],
    [bag, equipped],
  );
  const item = pool.find((entry) => entry.id === itemId);
  const extractableBag = useMemo(
    () =>
      bag
        .map((entry) => ({ item: entry, power: getExtractablePower(entry) }))
        .filter((pair): pair is { item: EquipmentItem; power: NonNullable<ReturnType<typeof getExtractablePower>> } => Boolean(pair.power)),
    [bag],
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-1 rounded-lg border border-zinc-800 bg-[#12101c] p-1">
        {(
          [
            ['enchant', '✨ 附魔'],
            ['cube', '🔮 魔盒'],
            ['forge', '⚒ 强化'],
            ['gems', '💎 宝石'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              setSubTab(id);
              setFeedback('');
            }}
            className={`rounded-md px-1.5 py-1.5 text-[11px] font-bold transition ${
              subTab === id ? 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-300/40' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="rounded-lg border border-amber-300/35 bg-amber-950/30 px-2.5 py-2 text-[11px] font-semibold text-amber-100">
          {feedback}
        </div>
      )}

      {subTab === 'enchant' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-amber-300/20 bg-amber-300/5 p-2.5 text-[11px] leading-relaxed text-amber-100/75">
            每件装备只能锁定一条词缀重铸。首次选择后，其他词缀永久保持不变；三项候选包含保留原词缀。
          </div>
          <select
            value={itemId}
            onChange={(event) => setItemId(event.target.value)}
            className="w-full rounded-md border border-zinc-700/80 bg-[#14121f] px-2.5 py-2 text-xs text-zinc-100"
          >
            <option value="">选择要附魔的装备</option>
            {pool.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.enhanceLevel ? `+${entry.enhanceLevel} ` : ''}
                {entry.name}
              </option>
            ))}
          </select>
          {item && (
            <>
              <div className="rounded-lg border border-zinc-800 bg-[#12101a] p-2.5">
                <div className="mb-2 flex items-center gap-2">
                  <img
                    src={import.meta.env.BASE_URL + 'assets/custom/icons/' + item.slot + '.png'}
                    alt=""
                    className="h-8 w-8 object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  <div className="text-xs font-bold text-zinc-100">
                    {item.enhanceLevel ? `+${item.enhanceLevel} ` : ''}
                    {item.name}
                  </div>
                </div>
                {item.affixes.map((affix, index) => (
                  <button
                    key={`${affix.id}-${index}`}
                    onClick={() => beginEnchant(item, index)}
                    disabled={item.enchantedAffixIndex !== undefined && item.enchantedAffixIndex !== index}
                    className={`mt-1 flex w-full justify-between rounded-md px-2.5 py-1.5 text-[11px] transition ${
                      item.enchantedAffixIndex === index
                        ? 'bg-amber-300/20 text-amber-200 ring-1 ring-amber-300/40'
                        : 'bg-zinc-950/70 text-zinc-300 hover:bg-zinc-900 disabled:opacity-30'
                    }`}
                  >
                    <span>
                      {item.enchantedAffixIndex === index ? '🔒 ' : ''}
                      {affix.description}
                    </span>
                    <span className="text-zinc-500">{affix.kind === 'primary' ? '主' : '副'}</span>
                  </button>
                ))}
              </div>
              {candidates.length > 0 && (
                <div className="rounded-lg border border-purple-400/35 bg-purple-950/20 p-2.5">
                  <div className="mb-2 text-xs font-bold text-purple-200">选择重铸结果</div>
                  {candidates.map((candidate, index) => (
                    <button
                      key={`${candidate.id}-${index}`}
                      onClick={() => chooseEnchant(candidate)}
                      className="mb-1.5 flex w-full justify-between rounded-md border border-zinc-800 bg-zinc-950/80 px-2.5 py-1.5 text-[11px] text-zinc-200 transition hover:border-purple-300"
                    >
                      <span>{candidate.description}</span>
                      <span className="text-zinc-500">候选 {index + 1}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {subTab === 'cube' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-purple-400/30 bg-gradient-to-b from-purple-950/35 to-[#12101a] p-2.5 text-[11px] leading-relaxed text-purple-100/80">
            消耗背包中的传奇/独特装备永久萃取威能（{CUBE_EXTRACT_COST.souls} 遗忘之魂 + {CUBE_EXTRACT_COST.gold} 金币），全队共享 3 个魔盒槽位，低级神装永不过时！
          </div>

          <div className="space-y-2">
            {(['weapon', 'armor', 'jewelry'] as const).map((slot) => {
              const activeId = cubeActive[slot];
              const activeMeta = activeId ? resolveCubePowerMeta(activeId) : undefined;
              const options = cubeExtractedIds
                .map((id) => resolveCubePowerMeta(id))
                .filter((meta): meta is NonNullable<typeof meta> => Boolean(meta))
                .filter((meta) => meta.cubeSlot === slot);
              return (
                <div key={slot} className="rounded-lg border border-purple-400/25 bg-[#12101a] p-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-purple-200">
                    <span>🔮 {cubeSlotLabels[slot]}</span>
                    <span className="text-[10px] text-amber-200">{activeMeta ? activeMeta.name : '未装配'}</span>
                  </div>
                  {activeMeta && <div className="mt-1 text-[10px] text-zinc-400">{activeMeta.description}</div>}
                  <select
                    value={activeId ?? ''}
                    onChange={(event) => equipCubePower(slot, event.target.value || undefined)}
                    className="mt-2 w-full rounded-md border border-zinc-700/80 bg-[#0d0c14] px-2 py-1.5 text-[11px] text-zinc-100"
                  >
                    <option value="">不装配</option>
                    {options.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          <div className="rounded-lg border border-zinc-800 bg-[#12101a] p-2.5">
            <div className="mb-2 text-xs font-bold text-amber-200">可萃取背包装备（{extractableBag.length}）</div>
            {extractableBag.length === 0 ? (
              <div className="text-[11px] text-zinc-500">背包中暂无带传奇或独特威能的装备。</div>
            ) : (
              <div className="space-y-1.5">
                {extractableBag.slice(0, 8).map(({ item: bagItem, power }) => {
                  const owned = cubeExtractedIds.includes(power.id);
                  const canAfford = gold >= CUBE_EXTRACT_COST.gold && forgottenSouls >= CUBE_EXTRACT_COST.souls;
                  return (
                    <div key={bagItem.id} className="flex items-center justify-between gap-2 rounded-md border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5">
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-bold text-amber-200">{bagItem.name}</div>
                        <div className="truncate text-[10px] text-zinc-500">
                          {cubeSlotLabels[power.cubeSlot]} · {power.name}
                        </div>
                      </div>
                      <button
                        disabled={owned || !canAfford}
                        onClick={() => {
                          const ok = extractToCube(bagItem.id);
                          setFeedback(ok ? `已成功萃取威能「${ok}」！` : '金币或遗忘之魂不足。');
                        }}
                        className="shrink-0 rounded bg-purple-500/20 px-2 py-1 text-[10px] font-bold text-purple-100 ring-1 ring-purple-400/40 transition hover:bg-purple-500/35 disabled:opacity-40"
                      >
                        {owned ? '已收录' : '萃取'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'forge' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-amber-400/25 bg-gradient-to-b from-amber-950/25 to-[#12101a] p-2.5 text-[11px] text-zinc-300">
            <div>每强化 +1 级，装备全部词条效果永久 <b className="text-amber-200">+8%</b>（最高 +15 级 = +120%）。</div>
            <div className="mt-1.5 flex flex-wrap gap-2.5 font-mono text-[10px] text-zinc-400">
              <span className="text-amber-300">🪙 {gold.toLocaleString()}</span>
              <span>万用材料 {materials.reusableParts}</span>
              <span className="text-sky-300">奥术之尘 {materials.arcaneDust}</span>
              <span className="text-purple-300">✦ {forgottenSouls}魂</span>
            </div>
          </div>

          <select
            value={itemId}
            onChange={(event) => setItemId(event.target.value)}
            className="w-full rounded-md border border-zinc-700/80 bg-[#14121f] px-2.5 py-2 text-xs text-zinc-100"
          >
            <option value="">选择要强化的装备</option>
            {pool.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.enhanceLevel ? `+${entry.enhanceLevel} ` : ''}
                {entry.name}（Lv.{entry.level}）
              </option>
            ))}
          </select>

          {item && (() => {
            const cur = item.enhanceLevel ?? 0;
            const cost = getEnhanceCost(cur);
            const maxed = cur >= MAX_ENHANCE_LEVEL;
            return (
              <div className="rounded-lg border border-amber-300/30 bg-[#12101a] p-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src={import.meta.env.BASE_URL + 'assets/custom/icons/' + item.slot + '.png'}
                    alt=""
                    className="h-9 w-9 rounded bg-zinc-950/90 p-0.5 object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  <div>
                    <div className="text-xs font-black text-amber-100">
                      {cur > 0 ? `${cur >= 10 ? '★' : ''}+${cur} ` : ''}
                      {item.name}
                    </div>
                    <div className="text-[10px] text-emerald-300">
                      当前全词条倍率：+{cur * 8}%{!maxed && ` → 下一级 +${(cur + 1) * 8}%`}
                    </div>
                  </div>
                </div>
                {!maxed && (
                  <div className="mt-2.5 rounded bg-zinc-950/70 px-2.5 py-1.5 text-[10px] text-zinc-400">
                    强化消耗：金币 {cost.gold}
                    {cost.parts > 0 ? ` · 万用材料 ${cost.parts}` : ''}
                    {cost.dust > 0 ? ` · 奥术之尘 ${cost.dust}` : ''}
                    {cost.souls > 0 ? ` · 遗忘之魂 ${cost.souls}` : ''}
                  </div>
                )}
                <button
                  disabled={maxed}
                  onClick={() => {
                    const res = enhanceItem(item.id);
                    setFeedback(res.message);
                  }}
                  className="mt-2.5 w-full rounded-md bg-gradient-to-r from-amber-400 to-amber-300 px-3 py-2 text-xs font-black text-zinc-950 transition hover:brightness-110 disabled:opacity-40"
                >
                  {maxed ? '已强化至满级 +15' : `⚒ 强化至 +${cur + 1}`}
                </button>
              </div>
            );
          })()}
        </div>
      )}

      {subTab === 'gems' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-sky-400/25 bg-sky-950/20 p-2.5 text-[11px] leading-relaxed text-sky-100/85">
            击杀精英/首领或完成悬赏可掉落暗黑宝石。<b>3 颗同阶宝石可合成 1 颗高阶宝石</b>；每件装备可镶嵌 1 颗，随时无损拆卸替换。
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-amber-200">宝石袋 & 三合一升阶</div>
            {GEM_TYPES.map((type) => {
              const def = GEM_DEFS[type];
              return (
                <div key={type} className="rounded-lg border border-zinc-800 bg-[#12101a] p-2.5">
                  <div className="flex items-center justify-between text-xs font-bold" style={{ color: def.color }}>
                    <span>
                      {def.icon} {def.name}
                    </span>
                    <span className="text-[10px] text-zinc-400">{def.effectLabel}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {[1, 2, 3, 4, 5].map((tier) => {
                      const count = gems[gemKey(type, tier)] ?? 0;
                      const canMerge = tier < MAX_GEM_TIER && count >= 3;
                      return (
                        <div key={tier} className="flex items-center gap-1 rounded bg-zinc-950/90 px-2 py-1 text-[10px] ring-1 ring-white/5">
                          <span className="text-zinc-300">
                            {tier}阶 ×<b className="font-mono text-amber-200">{count}</b>
                          </span>
                          {canMerge && (
                            <button
                              onClick={() => setFeedback(upgradeGem(type, tier).message)}
                              className="rounded bg-amber-400/25 px-1.5 py-0.5 text-[9px] font-black text-amber-100 hover:bg-amber-400/40"
                            >
                              3合1↑
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-sky-200">装备镶嵌</div>
            <select
              value={itemId}
              onChange={(event) => setItemId(event.target.value)}
              className="w-full rounded-md border border-zinc-700/80 bg-[#14121f] px-2.5 py-2 text-xs text-zinc-100 outline-none focus:border-sky-300/60"
            >
              <option value="">选择要镶嵌宝石的装备</option>
              {pool.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.gem ? `${GEM_DEFS[entry.gem.type].icon}[${entry.gem.tier}阶] ` : ''}
                  {entry.name}（Lv.{entry.level}）
                </option>
              ))}
            </select>

            {item && (
              <div className="rounded-lg border border-sky-400/30 bg-[#12101a] p-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-black text-amber-100">{item.name}</div>
                  {item.gem ? (
                    <button
                      onClick={() => setFeedback(unsocketGem(item.id).message)}
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-300 hover:border-rose-400/60 hover:text-rose-200"
                    >
                      无损拆卸
                    </button>
                  ) : (
                    <span className="text-[10px] text-zinc-500">当前空槽</span>
                  )}
                </div>
                {item.gem && (
                  <div className="mt-1 text-[11px]" style={{ color: GEM_DEFS[item.gem.type].color }}>
                    已镶嵌：{GEM_DEFS[item.gem.type].icon} {getGemDisplayName(item.gem.type, item.gem.tier)}（
                    {getGemDescription(item.gem.type, item.gem.tier)}）
                  </div>
                )}
                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  {GEM_TYPES.flatMap((type) =>
                    [5, 4, 3, 2, 1]
                      .filter((tier) => (gems[gemKey(type, tier)] ?? 0) > 0)
                      .slice(0, 1)
                      .map((tier) => (
                        <button
                          key={`${type}-${tier}`}
                          onClick={() => setFeedback(socketGem(item.id, type, tier).message)}
                          className="rounded-md border border-zinc-700/80 bg-zinc-900/90 px-2 py-1.5 text-left text-[10px] transition hover:border-sky-400/60"
                        >
                          <div className="font-bold" style={{ color: GEM_DEFS[type].color }}>
                            {GEM_DEFS[type].icon} 镶嵌 {getGemDisplayName(type, tier)}
                          </div>
                          <div className="mt-0.5 text-[9px] text-zinc-400">{getGemDescription(type, tier)}</div>
                        </button>
                      )),
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
