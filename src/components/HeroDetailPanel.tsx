import type { ReactElement } from 'react';
import { HERO_BY_ID } from '@/data/heroes';
import { SET_BY_ID } from '@/data/sets';
import { getActiveSetBonuses, getEffectiveSetPieceCount } from '@/engine/stats';
import { useGameStore } from '@/store/gameStore';
import { ItemTooltipTrigger } from '@/components/Tooltip';
import { GEM_DEFS } from '@/data/gems';
import { getHeroVfxGrowth } from '@/engine/vfx/vfxGrowth';
import type { AutoSkillStrategy, EquipmentItem, EquipSlot, HeroId, ItemRarity } from '@/types/game';

const slots: Array<[EquipSlot, string]> = [
  ['helm', '头盔'],
  ['shoulders', '肩甲'],
  ['chest', '胸甲'],
  ['gloves', '手套'],
  ['belt', '腰带'],
  ['pants', '腿甲'],
  ['boots', '战靴'],
  ['weapon', '武器'],
  ['offhand', '副手'],
  ['amulet', '护符'],
  ['ring1', '戒指1'],
  ['ring2', '戒指2'],
];

const roleLabels: Record<string, string> = {
  tank: '重装坦克',
  mage: '元素法师',
  ranger: '机关游侠',
  support: '圣光辅助',
  summoner: '奇术召唤',
};

const rarityColors: Record<ItemRarity, string> = {
  common: '#e5e7eb',
  magic: '#67a7ff',
  rare: '#ffd166',
  legendary: '#ff9d4d',
  set: '#75e39b',
  unique: '#c4a1ff',
};

export function HeroDetailPanel({ heroId }: { heroId: HeroId }): ReactElement {
  const hero = HERO_BY_ID[heroId];
  const runtime = useGameStore((state) => state.party[heroId]);
  const equipped = useGameStore((state) => state.equipped[heroId]);
  const paragon = useGameStore((state) => state.paragon);
  const strategy = useGameStore((state) => state.strategies[heroId]);
  const setStrategy = useGameStore((state) => state.setAutoSkillStrategy);
  const allocateParagon = useGameStore((state) => state.allocateParagon);
  const items = Object.values(equipped).filter((item): item is EquipmentItem => Boolean(item));
  const set = SET_BY_ID[hero.setId];
  const count = getEffectiveSetPieceCount(items, hero.setId);
  const active = getActiveSetBonuses(items, hero.setId);
  const vfxGrowth = getHeroVfxGrowth(runtime.level, count);

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-amber-300/15 bg-gradient-to-b from-[#171422] to-[#110f19] p-3 shadow-[inset_0_1px_0_rgba(255,215,130,0.08)]">
        <div className="flex justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src={import.meta.env.BASE_URL + 'assets/custom/hero_' + heroId + '_portrait.png'}
                alt=""
                className="h-11 w-11 rounded-md border border-amber-300/25 bg-zinc-950/90 object-cover"
                style={{ imageRendering: 'pixelated' }}
              />
              <div>
                <div className="text-lg font-black tracking-wide" style={{ color: hero.color }}>
                  {hero.name}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {hero.title} · {roleLabels[hero.role] ?? hero.role} · Lv.{runtime.level}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                  <span
                    className="rounded px-1.5 py-0.5 font-bold ring-1 ring-white/10"
                    style={{ color: vfxGrowth.badgeColor, backgroundColor: `${vfxGrowth.badgeColor}18` }}
                    title={vfxGrowth.nextHint}
                  >
                    特效阶位：{vfxGrowth.label}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="text-right text-xs text-zinc-400">
            <div>
              DPS <span className="font-mono font-bold text-emerald-300">{runtime.dps}</span>
            </div>
            <div className="mt-0.5">
              套装 <span className="font-bold" style={{ color: set.color }}>{count}/6</span>
            </div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1.5 text-xs">
          <Stat label="伤害" value={runtime.stats.damage} />
          <Stat label="生命" value={`${Math.ceil(runtime.hp).toLocaleString()} / ${runtime.maxHp.toLocaleString()}`} />
          <Stat label="护盾" value={Math.round(runtime.stats.shield).toLocaleString()} />
          <Stat label="护甲" value={runtime.stats.armor} />
          <Stat label="全抗" value={runtime.stats.allResist} />
          <Stat label="暴击 / 攻速" value={`${Math.round(runtime.stats.critChance * 100)}% / ${runtime.stats.attackSpeed.toFixed(2)}`} />
        </div>
        {(runtime.activeBuffs ?? []).filter((b) => b.expiresAt > Date.now()).length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1 border-t border-white/5 pt-2">
            {(runtime.activeBuffs ?? [])
              .filter((b) => b.expiresAt > Date.now())
              .map((buff) => (
                <span key={buff.id} className="rounded bg-zinc-950/90 px-2 py-0.5 text-[10px] font-bold ring-1 ring-white/10" style={{ color: buff.color }}>
                  ▲ {buff.label}
                </span>
              ))}
          </div>
        )}
      </div>

      <div className="rounded-lg border border-cyan-400/20 bg-cyan-950/15 p-2.5">
        <div className="text-xs font-bold text-cyan-200">自动施法策略</div>
        <select
          value={strategy}
          onChange={(event) => setStrategy(heroId, event.target.value as AutoSkillStrategy)}
          className="mt-1.5 w-full rounded-md border border-zinc-700/80 bg-[#12101a] px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-cyan-400/60"
        >
          <option value="balanced">均衡循环：依次释放技能</option>
          <option value="burst">爆发优先：最高伤害与终极</option>
          <option value="support">保命/控制：治疗、嘲讽、冰霜重伤</option>
        </select>
      </div>

      {runtime.level >= 70 && (
        <div className="rounded-lg border border-purple-400/30 bg-purple-950/20 p-2.5">
          <div className="mb-2 text-xs font-bold text-purple-200">
            巅峰等级 {paragon.level} · 可用{' '}
            {Math.max(0, paragon.level - Object.values(paragon.allocations).reduce((sum, value) => sum + value, 0))} 点
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['primary', '主属性'],
                ['crit', '暴击'],
                ['attackSpeed', '攻速'],
                ['allResist', '全抗'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => allocateParagon(key)}
                className="rounded-md border border-zinc-700/80 bg-[#12101a] px-2 py-1.5 text-[11px] text-zinc-200 transition hover:border-purple-300/60"
              >
                {label} +{paragon.allocations[key]}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-amber-200">
          <span>12 槽装备</span>
          <span className="text-[10px] font-normal text-zinc-500">悬停查看完整词条</span>
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-1.5">
          {slots.map(([slot, label]) => (
            <EquipmentSlot key={slot} label={label} slot={slot} item={equipped[slot]} />
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-zinc-800/90 bg-[#12101a]/80 p-2.5">
        <div className="text-xs font-bold" style={{ color: set.color }}>
          {set.name} · 已装备 {count}/6
        </div>
        {active.length === 0 && <div className="mt-1 text-[11px] text-zinc-500">再装备 {Math.max(0, 2 - count)} 件激活第一档。</div>}
        {set.bonuses.map((bonus) => (
          <div key={bonus.pieces} className={`mt-1 text-[11px] leading-relaxed ${count >= bonus.pieces ? 'text-emerald-300' : 'text-zinc-500'}`}>
            {count >= bonus.pieces ? '✓' : '○'} {bonus.pieces}件：{bonus.description}
          </div>
        ))}
      </div>

      <div>
        <div className="mb-2 text-xs font-bold text-amber-200">技能与套装变形</div>
        {hero.skills.map((skill, index) => (
          <div key={skill.id} className="mb-1.5 rounded-lg border border-zinc-800/90 bg-[#12101a]/80 p-2.5">
            <div className={`text-xs font-bold ${skill.isUltimate ? 'text-amber-200' : 'text-zinc-200'}`}>
              {index === 3 ? '★ 终极 · ' : ''}
              {skill.name}
            </div>
            <div className="mt-1 text-[11px] leading-relaxed text-zinc-400">{skill.description}</div>
            {index === 1 && count >= 6 && <div className="mt-1 text-[11px] font-bold text-orange-300">已变形：{set.bonuses[2].skillTransform}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

function EquipmentSlot({ label, slot, item }: { label: string; slot: EquipSlot; item?: EquipmentItem }): ReactElement {
  const accent = item ? (item.primal || item.quality === 'primal' ? '#ef4444' : rarityColors[item.rarity]) : undefined;
  return (
    <ItemTooltipTrigger item={item}>
      <div
        className="rounded-lg border bg-[#100e18] p-2 transition hover:bg-[#161322]"
        style={{ borderColor: accent ? `${accent}66` : 'rgba(63,63,70,0.6)' }}
      >
        <div className="flex items-center gap-2">
          <img
            src={import.meta.env.BASE_URL + 'assets/custom/icons/' + slot + '.png'}
            alt=""
            className={`h-8 w-8 shrink-0 rounded bg-zinc-950/80 p-0.5 object-contain ${item ? 'opacity-100' : 'opacity-40'}`}
            style={{ imageRendering: 'pixelated' }}
          />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] text-zinc-500">{label}</div>
            {item ? (
              <div className="truncate text-[11px] font-bold" style={{ color: accent }}>
                {item.locked ? '🔒 ' : ''}
                {item.gem ? `${GEM_DEFS[item.gem.type].icon} ` : ''}
                {item.enhanceLevel ? `${item.enhanceLevel >= 10 ? '★' : ''}+${item.enhanceLevel} ` : ''}
                {item.name}
              </div>
            ) : (
              <div className="text-[11px] text-zinc-600">空槽</div>
            )}
          </div>
        </div>
        {item && <div className="mt-1 text-[10px] text-zinc-500">Lv.{item.level} · {item.affixes.length} 条词缀</div>}
      </div>
    </ItemTooltipTrigger>
  );
}

function Stat({ label, value }: { label: string; value: number | string }): ReactElement {
  return (
    <div className="flex justify-between rounded-md border border-white/[0.04] bg-zinc-950/70 px-2.5 py-1.5">
      <span className="text-zinc-400">{label}</span>
      <span className="font-mono font-bold text-zinc-100">{value}</span>
    </div>
  );
}
