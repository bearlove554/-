# AGENTS.md — Five Heroes Diablo (五雄暗黑纪元)

You are an autonomous game-engineering worker building **五雄暗黑纪元 (Five Heroes Diablo)**, a local semi-auto Diablo-3-style pixel ARPG / loot-grinding adventure game featuring 5 distinct heroes.

## Tech Stack (Strict)
- **Language**: TypeScript 5 (`strict: true`, `noUnusedLocals`, `noUnusedParameters`)
- **Build & Dev**: Vite 6
- **Game Canvas Engine**: Phaser 3 (`pixelArt: true`, crisp pixel rendering)
- **HUD & Panels**: React 19 + Tailwind CSS v4 + Lucide Icons
- **State Bridge**: Zustand (`src/store/gameStore.ts`) — single source of truth shared cleanly between Phaser battle loop and React HUD
- **Tests**: Vitest (`tests/*.test.ts`)

## Directory Architecture
```
src/
  main.tsx                 # React entry
  App.tsx                  # Layout: Phaser battle viewport + Diablo-style React HUD & panels
  types/
    game.ts                # Core interfaces: HeroId, HeroState, Skill, Monster, Affix, Item, SetBonus, Stage, SaveData
  data/
    heroes.ts              # 5 heroes (言熊, 老彭, 老司, 小硕, 王萌新), base stats, skills, growth curves
    monsters.ts            # Normal, Elite (with D3 affixes), Bosses, Greater Rift Guardians
    affixes.ts             # Diablo 3 Primary & Secondary affix pools, roll ranges, Ancient/Primal multipliers
    sets.ts                # 5 class-specific 2/4/6-piece skill-transforming sets + Legendary powers
    stages.ts              # 4 Adventure Chapters (Forest, Crypt, Magma, Abyss) + Endless Greater Rifts
  engine/
    stats.ts               # Pure stat calculator: base + level + gear + affixes + set bonuses + buffs -> CombatStats
    loot.ts                # Pure Diablo 3 loot generator: rarity rolls, Ancient/Primal, affix rolling, Mystic enchanting
    combatMath.ts          # Pure damage/crit/elemental/DR/shield/heal/set-transform calculation
    vfx/
      pixelFx.ts           # Procedural pixel-art VFX renderer inspired by winkidney/pixelfx-godot (MIT)
    sprites/
      spriteAtlas.ts       # Loader/mapper for GitHub CC0/MIT pixel sprites (with procedural pixel-art fallback if a file is missing)
    audio.ts               # Lightweight Web Audio retro SFX synthesizer (hit, crit, legendary drop chime, ult, level up)
    save.ts                # LocalStorage save/load with schema version & safe migration
  game/
    PhaserGame.ts          # Phaser 3 bootstrap & resize handling
    BattleScene.ts         # Semi-auto squad combat scene: auto pathing/targeting, manual Ultimates, VFX, loot beams, damage numbers
  store/
    gameStore.ts           # Zustand store bridging Phaser <-> React UI (party, bag, equipped, mystic, stages, rifts, combat log)
  components/
    PartyBar.tsx           # Bottom 5-hero portraits, HP/MP/Ultimate charge bars, click/hotkey 1-5 to cast Ultimate
    StageHeader.tsx        # Chapter/Stage selector, Greater Rift launcher, Auto-Ult toggle, Speed 1x/2x, Gold/Shards
    HeroDetailPanel.tsx    # Character sheet (12 D3 equipment slots, live stats, active 2/4/6 set bonuses, skills)
    InventoryPanel.tsx     # Bag, rarity filter, auto-salvage white/blue/yellow, one-click compare & equip
    MysticPanel.tsx        # Diablo 3 Enchanting (re-roll 1 chosen affix with gold + crafting mats)
    Tooltip.tsx            # Authentic Diablo 3 item tooltip (rarity header, primary/secondary bullets, orange legendary text, green set checklist)
tests/
  stats.test.ts
  loot.test.ts
  sets.test.ts
```

## Five Heroes (Canonical Names & Archetypes)
1. **言熊 (`yanxiong`)** — 重装狂战 / 撼地熊灵 (Tank / Melee Bruiser, Strength)
   - Set: **震岳战熊 (Earthshaker Bear)** — 2pc: 裂地斩流血; 4pc: 狂熊咆哮减伤60%并聚怪; 6pc: 裂地斩进化为三连地震波 + 召唤岩熊分身共鸣砸地
2. **老彭 (`laopeng`)** — 秘法元素师 / 禁咒宗师 (AOE Mage, Intelligence)
   - Set: **星陨秘典 (Starfall Arcana)** — 2pc: 冰火雷技能互减CD; 4pc: 释放技能获得元素护盾; 6pc: 引导秘法洪流时每0.5秒自动坠落全符文陨石雨
3. **老司 (`laosi`)** — 暗影游侠 / 机关猎手 (Crit Ranger / Turrets, Dexterity)
   - Set: **幽影千矢 (Phantom Volley)** — 2pc: 翻滚零冷却缩减并加暴击; 4pc: 箭塔同步释放多重箭; 6pc: 每次射击召唤暗影分身，多重箭分裂为追踪弹幕风暴
4. **小硕 (`xiaoshuo`)** — 圣光祭司 / 审判骑士 (Support / Holy Nuke, Intelligence)
   - Set: **晨曦审判 (Dawn Judgment)** — 2pc: 治疗附带全队攻速光环; 4pc: 护盾破碎造成范围眩晕; 6pc: 溢出治疗100%转化为范围圣光天罚伤害
5. **王萌新 (`wangmengxin`)** — 奇术召唤师 / 成长新星 (Summoner / Mimic / Scaling, Intelligence)
   - Set: **萌新逆袭 (Rookie Ascension)** — 2pc: 召唤物继承本体100%双暴; 4pc: 每次击杀叠加“成长印记”(+3%全伤，最多50层); 6pc: 释放大招召唤其余4位大哥的迷你镜像同步放大招

## Coding & Verification Rules (MANDATORY)
1. **Keep pure logic separate from Phaser/React**: `src/engine/stats.ts`, `src/engine/loot.ts`, `src/engine/combatMath.ts` MUST have zero Phaser/DOM imports so Vitest can test them cleanly in Node.
2. **Chinese UI**: All player-facing text, hero names, skill names, affix descriptions, tooltips, and notifications MUST be in idiomatic Chinese.
3. **Zero Broken Builds**: Before finishing ANY milestone, you MUST run:
   - `pnpm typecheck` (must exit 0)
   - `pnpm test` (must exit 0)
   - `pnpm build` (must exit 0)
4. **PixelFX & Sprites**: Use authentic pixel-art rendering (`pixelArt: true`, crisp integer scaling). Reference `_vendor/pixelfx-godot` effects for VFX design and `public/assets/` for extracted CC0/MIT sprites.
5. **No Stubs / Placeholders**: Every button, tab, hotkey (1–5 for Ultimates), and mechanic in the milestone must actually work.
