import Phaser from 'phaser';
import { HEROES, HERO_BY_ID } from '@/data/heroes';
import { ADVENTURE_STAGES, createGreaterRift, getStageById, getSpecialUniqueDrop } from '@/data/stages';
import { ELITE_AFFIXES, MONSTER_BY_ID, MONSTERS, getElementTint, scaleMonster } from '@/data/monsters';
import { applyGrievousWounds, calculateAttackSequence, calculateBasicDamage, calculateHealing, calculateIncomingDamage, calculateHolyOverflowSmite, calculateShield, calculateTransformedSkillDamage } from '@/engine/combatMath';
import { rollEquipmentItem } from '@/engine/loot';
import { getEffectiveSetPieceCount } from '@/engine/stats';
import { getSkillModifiers, isSkillUnlocked, modifyTreeSkill } from '@/data/skillTrees';
import { hasUnique } from '@/data/uniques';
import { playSound } from '@/engine/audio';
import { saveToStorage } from '@/engine/save';
import { SET_BY_ID } from '@/data/sets';
import { customAssetPath, customHeroKey, customMonsterFile, preloadCustomSprite, preloadTinyDungeon } from '@/engine/sprites/spriteAtlas';
import { PixelFxRenderer, VFX_QUALITY_BUDGETS } from '@/engine/vfx/pixelFx';
import { getHeroVfxGrowth } from '@/engine/vfx/vfxGrowth';
import { AMBIENT_PRESETS, isPartyWiped, type AmbientTheme } from '@/engine/vfx/atmosphere';
import { useGameStore } from '@/store/gameStore';
import { PET_BY_ID, rollMutantPet } from '@/data/pets';
import { BEAR_PENG_DAMAGE_BONUS, isBearPengWindowActive, nextRookieSynergyStacks, ROOKIE_BOMBARDMENT_MULTIPLIER, SI_SHUO_ARROW_MULTIPLIER, SI_SHUO_CRIT_ENERGY } from '@/data/synergies';
import { aggregateBlessings, getStreakMultipliers, SHRINE_DEFS, type ShrineType } from '@/data/roguelike';
import { getTormentTier } from '@/data/torment';
import { getGemDisplayName, rollRandomGemDrop } from '@/data/gems';
import { getMassacreTier } from '@/engine/massacre';
import type { EquipmentItem, HeroId, MonsterDef, SkillDef } from '@/types/game';

interface HeroActor { heroId: HeroId; sprite: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text; hpText: Phaser.GameObjects.Text; bars: Phaser.GameObjects.Graphics; x: number; y: number; animOffsetX: number; animOffsetY: number; attackTimer: number; skillTimer: number; skillIndex: number; reviveTimer: number; }
interface AmbientParticle { graphics: Phaser.GameObjects.Graphics; x: number; y: number; phase: number; speed: number; size: number; }
interface MonsterActor { def: MonsterDef; sprite: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text; hpText: Phaser.GameObjects.Text; bars: Phaser.GameObjects.Graphics; x: number; y: number; hp: number; attackTimer: number; specialTimer: number; affixTimer: number; affixIndex: number; shieldUntil: number; regenTimer: number; grievousWounds: number; isGoblin?: boolean; escapeTimer?: number; alive: boolean; }

const WORLD_WIDTH = 1120;
const WORLD_HEIGHT = 560;
const HERO_POSITIONS: Array<[number, number]> = [[180, 340], [270, 410], [380, 360], [490, 420], [600, 350]];
const elementColors: Record<string, string> = { physical: '#f7e7ce', fire: '#ff8a32', ice: '#8bd7ff', lightning: '#fff38a', holy: '#fff3aa', arcane: '#d5a8ff', shadow: '#b8a4ff', nature: '#8df4aa' };

export class BattleScene extends Phaser.Scene {
  private heroes: HeroActor[] = [];
  private monsters: MonsterActor[] = [];
  private slimes: Phaser.GameObjects.Image[] = [];
  private turrets: Phaser.GameObjects.Image[] = [];
  private growthStacks = 0;
  private cheatStacks = 0;
  private bearPengActivatedAt?: number;
  private rookieBrotherStacks = 0;
  private focusedMonsterId?: string;
  private focusReticle?: Phaser.GameObjects.Graphics;
  private shrineContainer?: Phaser.GameObjects.Container;
  private conduitTickTimer = 0;
  private bossHudSyncTimer = 0;
  private activeDamageTexts = 0;
  private skillCasts: Record<HeroId, number> = { yanxiong: 0, laopeng: 0, laosi: 0, xiaoshuo: 0, wangmengxin: 0 };
  private growthBadge?: Phaser.GameObjects.Text;
  private arenaTintLayer?: Phaser.GameObjects.Graphics;
  private vfx!: PixelFxRenderer;
  private waveIndex = 0;
  private waveTransitioning = false;
  private awaitingVictoryContinue = false;
  private pendingVictoryAction: 'next-stage' | 'next-rift' | 'restart' = 'restart';
  private runGold = 0;
  private runXp = 0;
  private runItems: EquipmentItem[] = [];
  private runPets: string[] = [];
  private riftElapsed = 0;
  private ambientParticles: AmbientParticle[] = [];
  private ambientTheme?: AmbientTheme;
  private torchGlows: Phaser.GameObjects.Graphics[] = [];
  private hitstopTimer = 0;
  private awaitingDefeatAction = false;

  public constructor() { super('BattleScene'); }

  public preload(): void {
    preloadTinyDungeon(this, [0, ...HEROES.map((hero) => hero.spriteIndex), ...MONSTERS.map((entry) => entry.spriteIndex)]);
    HEROES.forEach((hero) => preloadCustomSprite(this, customHeroKey(hero.id), 'hero_' + hero.id + '.png', 32, 32));
    const loadedMonsterFiles = new Set<string>();
    MONSTERS.forEach((monster) => { const file = customMonsterFile(monster.id); if (loadedMonsterFiles.has(file)) return; loadedMonsterFiles.add(file); const boss = file.startsWith('boss_'); preloadCustomSprite(this, 'custom-monster-' + file, file, boss ? 64 : 32, boss ? 64 : 32); });
    ['forest', 'crypt', 'magma', 'abyss'].forEach((theme) => this.load.image('custom-floor-' + theme, customAssetPath('tiles/' + theme + '.png')));
    this.load.image('custom-summon-slime', customAssetPath('summon_slime.png'));
    this.load.image('custom-summon-turret', customAssetPath('summon_turret.png'));
  }

  public create(): void {
    this.vfx = new PixelFxRenderer(this);
    this.drawArena();
    this.createHeroes();
    const rookie = this.heroes.find((actor) => actor.heroId === 'wangmengxin');
    if (rookie) this.growthBadge = this.add.text(rookie.x, rookie.y - 72, '成长×0', { color: '#86efac', fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '14px', fontStyle: 'bold', stroke: '#10251a', strokeThickness: 4, backgroundColor: '#0b1c13dd', padding: { x: 6, y: 3 } }).setOrigin(0.5).setDepth(45);
    this.bindUltimateKeys();
    useGameStore.getState().registerEngine({ onUltimate: (heroId) => this.castUltimate(heroId), onStageChange: () => this.restartBattle(), onContinue: () => this.proceedAfterVictory(), onRetry: () => this.restartBattle(), onRetreat: () => this.restartBattle() });
    this.restartBattle();
  }

  public update(_time: number, delta: number): void {
    const state = useGameStore.getState();
    this.vfx.setQuality(state.idleConfig.vfxQuality ?? 'medium');
    const dt = Math.min(0.08, delta / 1000) * state.gameSpeed;
    this.vfx.update(dt);
    this.updateAtmosphere(dt);
    if (this.awaitingVictoryContinue || this.awaitingDefeatAction) { this.refreshHeroHud(); return; }
    if (this.hitstopTimer > 0) { this.hitstopTimer = Math.max(0, this.hitstopTimer - delta / 1000); this.refreshHeroHud(); return; }
    if (state.inRift) { this.riftElapsed += dt; state.setRiftTimeLeft(180 - this.riftElapsed); if (this.riftElapsed >= 180) { this.addCombatLog('stage', '秘境时限已到，队伍返回营地。'); state.setRiftMode(false); } }
    this.updateHeroes(dt);
    this.updateMonsters(dt);
    this.updateShrineConduit(dt);
    this.updateFocusReticle();
    this.syncBossHud(dt);
    if (isPartyWiped(useGameStore.getState().party)) { this.beginDefeat(); this.refreshHeroHud(); return; }
    this.refreshHeroHud();
    if (!this.waveTransitioning && this.monsters.length > 0 && this.monsters.every((monster) => !monster.alive)) this.finishWave();
  }

  public shutdown(): void { this.vfx?.destroy(); this.ambientParticles.forEach((particle) => particle.graphics.destroy()); this.ambientParticles = []; this.torchGlows.forEach((glow) => glow.destroy()); this.torchGlows = []; useGameStore.getState().setBossHud(undefined); useGameStore.getState().registerEngine({}); }

  private drawArena(): void {
    const background = this.add.graphics().setDepth(-100);
    background.fillStyle(0x090d16, 1).fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    background.fillStyle(0x151b2b, 1).fillRoundedRect(32, 82, WORLD_WIDTH - 64, 416, 12);
    const activeStage = getStageById(useGameStore.getState().currentStageId);
    const initialTheme = useGameStore.getState().inRift ? 'rift' : activeStage.theme;
    for (let row = 0; row < 13; row += 1) {
      for (let column = 0; column < 33; column += 1) {
        this.add
          .image(32 + column * 32 + 16, 82 + row * 32 + 16, 'custom-floor-' + (initialTheme === 'rift' ? 'abyss' : initialTheme))
          .setAlpha(0.82)
          .setDepth(-90);
      }
    }
    const frame = this.add.graphics().setDepth(-80);
    frame.lineStyle(8, 0x080910, 0.92).strokeRoundedRect(26, 76, WORLD_WIDTH - 52, 428, 16);
    frame.lineStyle(2, 0x4b425c, 0.9).strokeRoundedRect(32, 82, WORLD_WIDTH - 64, 416, 10);
    frame.lineStyle(1, 0xd9a95a, 0.38).strokeRoundedRect(36, 86, WORLD_WIDTH - 72, 408, 7);
    const banner = this.add.text(44, 24, '五雄暗黑纪元  ·  半自动远征', { color: '#f1c875', fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '20px', fontStyle: 'bold' }).setDepth(20);
    banner.setShadow(2, 2, '#000000', 4, true, true);
    this.add.text(44, 50, '自动推进 · 手动终极 · PixelFX 战斗演出', { color: '#8d98ad', fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '12px' }).setDepth(20);
    this.createAtmosphere(initialTheme);
  }

  private createHeroes(): void {
    this.heroes = HEROES.map((hero, index) => {
      const [x, y] = HERO_POSITIONS[index];
      const sprite = this.add.sprite(x, y, customHeroKey(hero.id)).setScale(2.5).setDepth(30);
      this.anims.create({ key: customHeroKey(hero.id) + '-idle', frames: this.anims.generateFrameNumbers(customHeroKey(hero.id), { start: 0, end: 1 }), frameRate: 2, repeat: -1 });
      this.anims.create({ key: customHeroKey(hero.id) + '-attack', frames: this.anims.generateFrameNumbers(customHeroKey(hero.id), { start: 2, end: 3 }), frameRate: 10, repeat: 0 });
      sprite.play(customHeroKey(hero.id) + '-idle');
      const label = this.add.text(x, y + 34, hero.name, { color: hero.color, fontSize: '13px', fontFamily: 'Microsoft YaHei, sans-serif', fontStyle: 'bold', align: 'center' }).setOrigin(0.5).setDepth(31);
      const hpText = this.add.text(x, y - 40, '', { color: '#dcfce7', fontSize: '10px', fontFamily: 'Consolas, Microsoft YaHei, monospace', fontStyle: 'bold', stroke: '#090d16', strokeThickness: 3 }).setOrigin(0.5).setDepth(32);
      const bars = this.add.graphics().setDepth(31);
      return { heroId: hero.id, sprite, label, hpText, bars, x, y, animOffsetX: 0, animOffsetY: 0, attackTimer: index * 0.25, skillTimer: 1.2 + index * 0.4, skillIndex: 0, reviveTimer: 0 };
    });
  }

  private restartBattle(): void {
    this.slimes.forEach((slime) => slime.destroy()); this.slimes = [];
    this.monsters.forEach((monster) => { monster.sprite.destroy(); monster.label.destroy(); monster.hpText.destroy(); monster.bars.destroy(); });
    this.monsters = [];
    this.arenaTintLayer?.destroy();
    const stage = this.currentStage();
    if (stage.arenaTint) this.arenaTintLayer = this.add.graphics().setDepth(-89).fillStyle(stage.arenaTint, .12).fillRoundedRect(32, 82, WORLD_WIDTH - 64, 416, 12);
    this.waveIndex = 0;
    this.waveTransitioning = false;
    this.awaitingVictoryContinue = false;
    this.awaitingDefeatAction = false;
    this.hitstopTimer = 0;
    this.runGold = 0;
    this.runXp = 0;
    this.runItems = [];
    this.runPets = [];
    this.focusedMonsterId = undefined;
    this.focusReticle?.clear();
    this.shrineContainer?.destroy();
    this.shrineContainer = undefined;
    useGameStore.getState().setVictorySummary(undefined);
    this.maybeSpawnShrine();
    this.growthStacks = 0;
    this.growthBadge?.setText('成长×0');
    if (useGameStore.getState().inRift) this.riftElapsed = 0;
    const theme = this.currentStage().theme; this.restyleAtmosphere(theme); this.children.list.filter((entry): entry is Phaser.GameObjects.Image => entry instanceof Phaser.GameObjects.Image && entry.depth === -90).forEach((tile) => tile.setTexture('custom-floor-' + (theme === 'rift' ? 'abyss' : theme)));
    this.heroes.forEach((actor) => { const runtime = useGameStore.getState().party[actor.heroId]; actor.attackTimer = 0.2; actor.skillTimer = 1; actor.skillIndex = 0; actor.reviveTimer = 0; actor.sprite.setAlpha(1); useGameStore.getState().updateHero(actor.heroId, { hp: runtime.maxHp, mp: runtime.maxMp, alive: true }); });
    this.spawnWave();
  }

  private beginDefeat(): void {
    if (this.awaitingDefeatAction) return;
    this.awaitingDefeatAction = true;
    this.waveTransitioning = false;
    this.awaitingVictoryContinue = false;
    this.time.removeAllEvents();
    const stage = this.currentStage();
    const state = useGameStore.getState();
    state.setVictorySummary(undefined);
    state.setDefeatSummary({ stageName: stage.name, isRift: Boolean(stage.isRift), riftFloor: state.riftFloor, waveReached: Math.min(stage.waves, this.waveIndex + 1), totalWaves: stage.waves, canRetreat: true, retreatLabel: stage.isRift ? '退出大秘境整备' : '退回上一关整备' });
    state.addCombatLog({ kind: 'stage', message: '五雄全员倒下，远征暂时中止。' });
  }

  private createAtmosphere(theme: AmbientTheme): void {
    this.ambientTheme = theme;
    this.torchGlows = [[48, 96], [WORLD_WIDTH - 48, 96], [48, WORLD_HEIGHT - 76], [WORLD_WIDTH - 48, WORLD_HEIGHT - 76]].map(([x, y]) => {
      const sconce = this.add.graphics().setDepth(-65);
      sconce.fillStyle(0x211715, 1).fillRect(x - 9, y - 7, 18, 22).lineStyle(2, 0x756044, 0.9).strokeRect(x - 9, y - 7, 18, 22);
      sconce.fillStyle(0xd58a39, 1).fillTriangle(x - 8, y - 7, x + 8, y - 7, x, y - 25);
      const glow = this.add.graphics().setDepth(-64).setBlendMode(Phaser.BlendModes.ADD);
      return glow;
    });
    const count = 22;
    this.ambientParticles = Array.from({ length: count }, (_, index) => {
      const graphics = this.add.graphics().setDepth(-63).setBlendMode(Phaser.BlendModes.ADD);
      return { graphics, x: 70 + Math.random() * (WORLD_WIDTH - 140), y: 120 + Math.random() * 340, phase: index * 1.7, speed: 0.65 + Math.random() * 0.8, size: 1.5 + Math.random() * 1.7 };
    });
    this.restyleAtmosphere(theme);
  }

  private restyleAtmosphere(theme: AmbientTheme): void {
    if (this.ambientTheme === theme && this.ambientParticles.length > 0) { this.ambientTheme = theme; } else this.ambientTheme = theme;
    const preset = AMBIENT_PRESETS[theme];
    this.ambientParticles.forEach((particle, index) => { particle.phase += index * 0.23; particle.graphics.clear().fillStyle(index % 4 === 0 ? preset.accent : preset.color, 0.42).fillCircle(0, 0, particle.size); });
  }

  private updateAtmosphere(dt: number): void {
    if (!this.ambientParticles.length) return;
    const theme = this.currentStage().theme;
    if (theme !== this.ambientTheme) this.restyleAtmosphere(theme);
    const preset = AMBIENT_PRESETS[theme];
    this.ambientParticles.forEach((particle) => {
      particle.phase += dt * particle.speed;
      particle.x += (preset.driftX + Math.sin(particle.phase * 1.3) * 5) * dt;
      particle.y += (preset.driftY + Math.cos(particle.phase) * 3) * dt;
      if (particle.x < 52) particle.x = WORLD_WIDTH - 52; if (particle.x > WORLD_WIDTH - 52) particle.x = 52;
      if (particle.y < 96) particle.y = WORLD_HEIGHT - 78; if (particle.y > WORLD_HEIGHT - 72) particle.y = 100;
      const flicker = 0.45 + (Math.sin(particle.phase * 3) + 1) * preset.flicker;
      particle.graphics.setPosition(particle.x, particle.y).setAlpha(flicker);
    });
    this.torchGlows.forEach((glow, index) => {
      const x = index % 2 === 0 ? 48 : WORLD_WIDTH - 48; const y = index < 2 ? 96 : WORLD_HEIGHT - 76;
      const pulse = 0.1 + (Math.sin(this.time.now / 145 + index * 1.9) + 1) * 0.055;
      glow.clear().fillStyle(0xffa43a, pulse * 0.25).fillCircle(x, y - 12, 42).fillStyle(0xffc15d, pulse * 0.7).fillCircle(x, y - 13, 16).fillStyle(0xffe3a0, pulse).fillCircle(x, y - 17, 5);
    });
  }

  private currentStage() { const state = useGameStore.getState(); return state.inRift ? createGreaterRift(state.riftFloor) : getStageById(state.currentStageId); }

  private spawnWave(): void {
    const stage = this.currentStage();
    const isBossWave = Boolean(stage.bossId) && (stage.isBossStage || this.waveIndex >= stage.waves - 1);
    const count = isBossWave ? 1 : 3 + (this.waveIndex % 2);
    for (let index = 0; index < count; index += 1) {
      const chosenId = isBossWave ? stage.bossId : stage.monsterPool[(this.waveIndex + index) % stage.monsterPool.length];
      if (!chosenId) continue;
      const base = MONSTER_BY_ID[chosenId];
      if (!base) continue;
      let def = scaleMonster(base, stage.level, useGameStore.getState().inRift ? useGameStore.getState().riftFloor : 0);
      const runState = useGameStore.getState();
      const streak = getStreakMultipliers(runState.winStreak);
      const blessings = aggregateBlessings(runState.activeBlessings);
      const torment = getTormentTier(runState.inRift ? 0 : runState.tormentLevel);
      def = { ...def, maxHp: Math.round(def.maxHp * streak.enemyHpMultiplier * blessings.enemyHpMultiplier * torment.enemyHpMultiplier), attack: Math.round(def.attack * streak.enemyAttackMultiplier * torment.enemyAttackMultiplier) };
      const mutantPet = !def.isBoss ? rollMutantPet() : undefined;
      if (mutantPet) def = { ...def, name: '[变异宝宝] ' + mutantPet.name, isMutantPet: true, mutantPetId: mutantPet.id };
      if (def.kind === 'rift-guardian' && useGameStore.getState().inRift) { useGameStore.setState({ guardianSpawned: true }); const banner = this.add.text(WORLD_WIDTH / 2, 92, '秘境守卫降临！', { color: '#ffd166', fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '30px', fontStyle: 'bold', stroke: '#391a12', strokeThickness: 7 }).setOrigin(0.5).setDepth(100); this.cameras.main.shake(600, 0.018); this.tweens.add({ targets: banner, alpha: 0, y: 66, delay: 1700, duration: 700, onComplete: () => banner.destroy() }); }
      const x = 820 + index * 74;
      const y = 250 + (index % 3) * 72;
      const file = customMonsterFile(base.id); const sprite = this.add.sprite(x, y, 'custom-monster-' + file).setScale(def.isBoss ? 1.45 : 2.2).setTint(getElementTint(def.element)).setDepth(28);
      const animationKey = 'custom-monster-idle-' + file;
      if (!this.anims.exists(animationKey)) this.anims.create({ key: animationKey, frames: this.anims.generateFrameNumbers('custom-monster-' + file, { start: 0, end: 1 }), frameRate: 2, repeat: -1 });
      sprite.play(animationKey);
      if (def.kind === 'champion' || def.kind === 'elite' || def.isBoss || def.isMutantPet) sprite.setTint(def.isMutantPet ? 0xffd23f : def.isBoss || def.kind === 'elite' ? 0xffd48a : 0x9dcaff);
      const labelColor = def.isMutantPet ? '#ffe066' : def.isBoss ? '#ffc857' : def.kind === 'elite' ? '#ffd166' : def.kind === 'champion' ? '#79b8ff' : '#c6cbd6';
      const affixText = def.eliteAffixes?.map((affix) => ELITE_AFFIXES[affix].name).join('·');
      const label = this.add.text(x, y - 46, def.name + (affixText ? '  ◆' + affixText : ''), { color: labelColor, fontSize: def.isBoss ? '15px' : '11px', fontFamily: 'Microsoft YaHei, sans-serif', fontStyle: 'bold', align: 'center' }).setOrigin(0.5).setDepth(31);
      const hpText = this.add.text(x, y - 35, '', { color: '#fecaca', fontSize: def.isBoss ? '11px' : '9px', fontFamily: 'Consolas, Microsoft YaHei, monospace', fontStyle: 'bold', stroke: '#100a14', strokeThickness: 3 }).setOrigin(0.5).setDepth(32);
      const bars = this.add.graphics().setDepth(31);
      this.monsters.push({ def: { ...def, id: def.id + '-' + this.waveIndex + '-' + index }, sprite, label, hpText, bars, x, y, hp: def.maxHp, attackTimer: 0.8 + index * 0.2, specialTimer: 6.5 + index * 0.45, affixTimer: 3.5 + index * 0.25, affixIndex: 0, shieldUntil: 0, regenTimer: 0, grievousWounds: 0, alive: true });
      const addedMonster = this.monsters[this.monsters.length - 1];
      sprite.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        if (!addedMonster.alive) return;
        this.focusedMonsterId = addedMonster.def.id;
        this.spawnDamageNumber(addedMonster.x, addedMonster.y - 62, '🎯 集火目标！', '#fb7185');
      });
      this.drawMonsterBar(addedMonster);
    }
    if (!isBossWave) this.maybeSpawnTreasureGoblin(stage.level);
    this.addCombatLog('stage', '第 ' + (this.waveIndex + 1) + ' 波敌人出现。');
  }

  private updateHeroes(dt: number): void {
    const state = useGameStore.getState();
    this.heroes.forEach((actor, index) => {
      const runtime = state.party[actor.heroId];
      if (!runtime.alive) { actor.reviveTimer += dt; actor.sprite.setAlpha(0.35); if (actor.reviveTimer > 3) { actor.reviveTimer = 0; useGameStore.getState().updateHero(actor.heroId, { alive: true, hp: runtime.maxHp }); this.addCombatLog('heal', HERO_BY_ID[actor.heroId].name + ' 在圣光中重新站起。'); } return; }
      const target = this.closestMonster(actor.x, actor.y);
      if (target) {
        const desiredX = index === 0 ? Math.max(250, target.x - 92) : 150 + index * 74;
        actor.x += (desiredX - actor.x) * Math.min(1, dt * 2.4);
        actor.y += ((index % 2 === 0 ? 330 : 400) - actor.y) * Math.min(1, dt * 2);
        actor.sprite.setPosition(actor.x + actor.animOffsetX, actor.y + actor.animOffsetY); actor.label.setPosition(actor.x, actor.y + 34); actor.hpText.setPosition(actor.x, actor.y - 40);
      }
      actor.attackTimer -= dt; actor.skillTimer -= dt;
      if (actor.heroId === 'wangmengxin') this.growthBadge?.setPosition(actor.x, actor.y - 72);
      const blessings = aggregateBlessings(state.activeBlessings);
      const shrineFrenzy = state.activeShrine?.type === 'frenzy' && state.activeShrine.expiresAt > Date.now();
      const effectiveAS = runtime.stats.attackSpeed * (1 + blessings.attackSpeedBonus) * (shrineFrenzy ? 1.8 : 1);
      if (actor.attackTimer <= 0 && target) { actor.attackTimer = 1 / Math.max(0.25, effectiveAS); this.executeHeroAttack(actor, target); }
      if (state.autoUlt && runtime.ultimateEnergy >= 100) useGameStore.getState().castUltimate(actor.heroId);
    });
  }

  private executeHeroAttack(actor: HeroActor, target: MonsterActor): void {
    const runtime = useGameStore.getState().party[actor.heroId];
    actor.sprite.play(customHeroKey(actor.heroId) + '-attack', true);
    actor.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => actor.sprite.play(customHeroKey(actor.heroId) + '-idle', true));
    const config = HERO_BY_ID[actor.heroId];
    const useSkill = actor.skillTimer <= 0;
    this.playHeroCastAction(actor, useSkill, false);
    const unlocked = [0, 1, 2].filter((skillIndex) => isSkillUnlocked(actor.heroId, useGameStore.getState().skillTrees[actor.heroId], skillIndex));
    const strategy = useGameStore.getState().strategies[actor.heroId];
    const skillIndex = strategy === 'burst' ? unlocked.slice().sort((a, c) => config.skills[c].coefficient - config.skills[a].coefficient)[0] : strategy === 'support' ? this.supportSkillIndex(actor.heroId, unlocked) : unlocked[actor.skillIndex++ % unlocked.length];
    const skill = useSkill && skillIndex !== undefined ? config.skills[skillIndex] : undefined;
    const blessings = aggregateBlessings(useGameStore.getState().activeBlessings);
    const shrineFrenzy = useGameStore.getState().activeShrine?.type === 'frenzy' && (useGameStore.getState().activeShrine?.expiresAt ?? 0) > Date.now();
    if (useSkill && skill) { playSound('magic'); actor.skillIndex += 1; actor.skillTimer = skill.cooldown * Math.max(0.2, 1 - runtime.stats.cooldownReduction - blessings.cooldownReductionBonus); this.showSkillCallout(actor.heroId, skill, false); this.executeSkill(actor.heroId, skill, target); if (blessings.skillHealPercent > 0) { this.heroes.forEach((ally) => { const cur = useGameStore.getState().party[ally.heroId]; if (!cur.alive) return; const heal = Math.round(cur.maxHp * blessings.skillHealPercent); const overflow = Math.max(0, cur.hp + heal - cur.maxHp); useGameStore.getState().updateHero(ally.heroId, { hp: Math.min(cur.maxHp, cur.hp + heal), ...(overflow > 0 ? { stats: { ...cur.stats, shield: cur.stats.shield + overflow } } : {}) }); }); } }
    else { const vfxCurve = getHeroVfxGrowth(runtime.level, runtime.stats.setPieces); const vfxBudget = VFX_QUALITY_BUDGETS[useGameStore.getState().idleConfig.vfxQuality ?? 'medium']; const boostedStats = { ...runtime.stats, critChance: Math.min(0.98, runtime.stats.critChance + blessings.critChanceBonus + (shrineFrenzy ? 0.4 : 0)), extraHits: runtime.stats.extraHits + blessings.extraHits }; const sequence = calculateAttackSequence(boostedStats); for (let hit = 0; hit < sequence.hits; hit += 1) { this.time.delayedCall(hit * 100, () => { if (!target.alive) return; const result = calculateBasicDamage(boostedStats, target.def, config.element); this.applyMonsterDamage(target, Math.round(result.amount * this.growthMultiplier(actor.heroId) * blessings.damageMultiplier), result.critical, config.element, actor.heroId); if (vfxBudget.allowBasicHitFx) this.spawnEffect('impacts/hit-spark', target.x, target.y, getElementTint(config.element), vfxCurve.basicScale); else this.spawnQuickSpark(target.x, target.y, getElementTint(config.element), result.critical); if (sequence.comboTriggered || hit > 0) this.spawnDamageNumber(target.x, target.y - 62 - hit * 8, '连击! ' + result.amount, '#ffe66d'); if (hit === sequence.hits - 1) playSound(result.critical ? 'crit' : 'melee'); }); } }
    useGameStore.getState().updateHero(actor.heroId, { ultimateEnergy: Math.min(100, runtime.ultimateEnergy + Math.round((useSkill ? 10 : 6) * blessings.ultEnergyMultiplier)), mp: Math.max(0, runtime.mp - (skill?.resourceCost ?? 0)) });
  }

  private executeSkill(heroId: HeroId, skill: SkillDef, target: MonsterActor): void {
    const runtime = useGameStore.getState().party[heroId];
    const state = useGameStore.getState();
    const equipment = Object.values(state.equipped[heroId]).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
    const tree = getSkillModifiers(heroId, state.skillTrees[heroId]);
    skill = modifyTreeSkill(heroId, state.skillTrees[heroId], skill);
    const pieces = getEffectiveSetPieceCount(equipment, HERO_BY_ID[heroId].setId);
    const vfxCurve = getHeroVfxGrowth(runtime.level, pieces);
    if (skill.targetMode === 'ally' || skill.targetMode === 'all-allies') {
      const recipients = skill.targetMode === 'ally' ? [this.lowestHealthHero()] : this.heroes;
      recipients.forEach((recipient) => {
        const current = useGameStore.getState().party[recipient.heroId];
        const healing = calculateHealing(runtime.stats, current.hp, current.maxHp, skill.healingMultiplier ?? 1);
        useGameStore.getState().updateHero(recipient.heroId, { hp: Math.min(current.maxHp, current.hp + healing.amount) });
        useGameStore.getState().recordCombat(heroId, 'healing', healing.amount);
        if (tree.smiteNova > 0) { const nearby = this.monsters.find((monster) => monster.alive && Math.hypot(monster.x - recipient.x, monster.y - recipient.y) < 180); if (nearby) this.applyMonsterDamage(nearby, Math.round(runtime.stats.damage * tree.smiteNova), false, 'holy', heroId); }
        const healer = this.heroes.find((entry) => entry.heroId === heroId);
        if (healer && healing.amount > 0) this.spawnHealBeam(healer.x, healer.y, recipient.x, recipient.y);
        if ((skill.shieldMultiplier ?? 0) > 0) { this.spawnShieldArc(recipient.x, recipient.y, getElementTint(skill.element)); const shield = calculateShield(runtime.stats, skill.shieldMultiplier ?? 0); useGameStore.getState().updateHero(recipient.heroId, { stats: { ...current.stats, shield } }); this.grantHeroBuff(recipient.heroId, 'holy-shield', `护盾 +${shield}`, '#fde68a', 6000, recipient.x, recipient.y); if (hasUnique(Object.values(useGameStore.getState().equipped[heroId]).filter((item): item is NonNullable<typeof item> => Boolean(item)), 'backlight-chalice')) { this.grantHeroBuff(recipient.heroId, 'chalice-crit', '暴击 +20%', '#f0abfc', 6000, recipient.x, recipient.y - 16); this.time.delayedCall(6000, () => { const active = useGameStore.getState().party[recipient.heroId]; useGameStore.getState().updateHero(recipient.heroId, { stats: { ...active.stats, shield: 0 } }); this.monsters.filter((monster) => monster.alive).forEach((monster) => this.applyMonsterDamage(monster, Math.round(runtime.stats.damage * 1.8), false, 'holy', heroId)); this.spawnEffect('holy/sunburst', recipient.x, recipient.y, 0xffe59a, 3.2); }); } }
        if (healing.amount > 0) this.spawnDamageNumber(recipient.x, recipient.y - 44, `+HP ${healing.amount}`, '#6ee7b7');
        if (heroId === 'xiaoshuo' && pieces >= 2 && healing.amount > 0) this.grantHeroBuff(recipient.heroId, 'dawn-haste', '攻速 +25%', '#a7f3d0', 5000, recipient.x, recipient.y - 14);
        if (heroId === 'xiaoshuo' && pieces >= 6 && healing.overflow > 0) {
          const victim = this.closestMonster(recipient.x, recipient.y);
          if (victim) { const smite = calculateHolyOverflowSmite(runtime.stats, healing.overflow, victim.def); this.applyMonsterDamage(victim, smite.amount, smite.critical, 'holy'); this.spawnEffect('holy/smite', victim.x, victim.y, 0xfff3aa, 2.6); }
        }
      });
      this.spawnEffect(skill.effectId, this.heroes.find((entry) => entry.heroId === heroId)?.x ?? 300, 360, getElementTint(skill.element), vfxCurve.skillScale);
      if (heroId === 'xiaoshuo') {
        const arrowTarget = this.closestMonster(400, 360);
        const healer = this.heroes.find((entry) => entry.heroId === 'xiaoshuo');
        if (arrowTarget && healer) {
          this.spawnProjectile(healer, arrowTarget.x, arrowTarget.y, 'xiaoshuo');
          this.applyMonsterDamage(arrowTarget, Math.round(runtime.stats.damage * SI_SHUO_ARROW_MULTIPLIER), false, 'holy', 'xiaoshuo');
          this.spawnEffect('projectiles/arrow', arrowTarget.x, arrowTarget.y, 0xfff3aa, 2.2);
          useGameStore.getState().recordSynergy('si-shuo');
          this.spawnDamageNumber(healer.x, healer.y - 68, '⚡ 司硕连携 · 圣箭齐发！', '#fde68a');
        }
      }
      return;
    }
    const targets = skill.targetMode === 'all-enemies' ? this.monsters.filter((entry) => entry.alive) : skill.targetMode === 'area-enemy' ? this.monsters.filter((entry) => entry.alive && Math.hypot(entry.x - target.x, entry.y - target.y) <= (skill.radius ?? 90)) : [target];
    targets.forEach((entry) => this.executeSkillHits(heroId, skill, entry, equipment, tree, state));
    this.spawnEffect(skill.effectId, target.x, target.y, getElementTint(skill.element), vfxCurve.skillScale);
    this.skillCasts[heroId] += 1;
    if (hasUnique(equipment, 'tri-element-cube') && this.skillCasts[heroId] % 3 === 0) { for (const element of ['ice', 'fire', 'lightning'] as const) { this.spawnEffect(element === 'ice' ? 'ice/frost-nova' : element === 'fire' ? 'fire/flame-pillar' : 'lightning/thunder-strike', WORLD_WIDTH / 2, WORLD_HEIGHT / 2, getElementTint(element), Math.min(3.6, vfxCurve.ultimateScale + 0.3)); this.monsters.filter((monster) => monster.alive).forEach((monster) => this.applyMonsterDamage(monster, runtime.stats.damage, false, element, heroId)); } }
    if (heroId === 'yanxiong') { if (vfxCurve.stage >= 2) this.spawnShockwave(target.x, target.y, 0xd8a453); if (skill.id === 'taunt' || skill.id === 'earthquake') { this.bearPengActivatedAt = this.time.now; } if (skill.id === 'taunt') { const bear = this.heroes[0]; if (bear) this.grantHeroBuff('yanxiong', 'bear-taunt', pieces >= 4 ? '减伤 60%' : '嘲讽减伤', '#fbbf24', 5000, bear.x, bear.y); } }
    if (heroId === 'laopeng' && (skill.targetMode === 'area-enemy' || skill.targetMode === 'all-enemies') && isBearPengWindowActive(this.bearPengActivatedAt, this.time.now)) {
      useGameStore.getState().recordSynergy('bear-peng');
      const mage = this.heroes.find((actor) => actor.heroId === 'laopeng');
      if (mage) this.spawnDamageNumber(mage.x, mage.y - 72, '⚡ 熊彭联动 · 震荡爆燃！', '#fb923c');
      targets.forEach((entry) => { if (entry.alive) this.applyMonsterDamage(entry, Math.round(runtime.stats.damage * skill.coefficient * BEAR_PENG_DAMAGE_BONUS), false, 'fire', 'laopeng'); });
      this.spawnEffect('fire/flame-pillar', target.x, target.y, 0xff8a32, vfxCurve.skillScale);
    }
    if (heroId === 'laosi' && skill.id === 'shadow-turret') this.spawnTurret(heroId, target.x - 40, target.y - 20);
    if (heroId === 'wangmengxin' && skill.id === 'summon-slime') this.spawnSlime(heroId, 0, hasUnique(equipment, 'rookie-cheatsheet') && Math.random() < .35);
    if (tree.mimic > 0 && heroId === 'wangmengxin' && skill.id === 'mimic-bolt') { const victim = this.monsters.find((monster) => monster.alive); if (victim) this.applyMonsterDamage(victim, Math.round(runtime.stats.damage * tree.mimic), false, skill.element, heroId); }
    if (heroId === 'yanxiong' && pieces >= 6) { for (let wave = 0; wave < 3; wave += 1) this.spawnEffect('impacts/ground-slam', target.x + wave * 38 - 38, target.y, 0xd99a58, 2.6); this.spawnEffect('spawn/summon-rise', target.x, target.y - 36, 0xd99a58, 2.6); }
    if (heroId === 'laopeng' && pieces >= 6) for (let meteor = 0; meteor < 5; meteor += 1) this.spawnEffect('fire/meteor', 720 + Math.random() * 300, 160 + Math.random() * 260, 0xff8a32, 0.7);
    if (heroId === 'laosi' && pieces >= 6) { this.spawnEffect('shadow/shadow-tendrils', target.x - 30, target.y, 0x9b8afb, 0.8); this.spawnEffect('projectiles/homing-missile', target.x + 20, target.y - 20, 0x64c6b2, 0.8); }
    if (heroId === 'xiaoshuo' && pieces >= 6) this.spawnEffect('holy/smite', target.x, target.y, 0xfff3aa, 2.6);
  }

  private supportSkillIndex(heroId: HeroId, unlocked: number[]): number | undefined {
    const preferred = heroId === 'xiaoshuo' ? [1, 2, 0] : heroId === 'yanxiong' ? [2, 1, 0] : heroId === 'laopeng' ? [1, 2, 0] : [0, 1, 2];
    return preferred.find((index) => unlocked.includes(index)) ?? unlocked[0];
  }

  private executeSkillHits(heroId: HeroId, skill: SkillDef, entry: MonsterActor, equipment: EquipmentItem[], tree: ReturnType<typeof getSkillModifiers>, state: ReturnType<typeof useGameStore.getState>): void {
    const runtime = state.party[heroId];
    const bonusCrit = (heroId === 'laosi' ? tree.multiCrit : 0) + (heroId === 'xiaoshuo' && Object.values(state.party).some((member) => member.stats.shield > 0) ? tree.shieldAura : 0) + (hasUnique(equipment, 'backlight-chalice') && Object.values(state.party).some((member) => member.stats.shield > 0) ? .2 : 0);
    const combatStats = bonusCrit > 0 ? { ...runtime.stats, critChance: Math.min(.95, runtime.stats.critChance + bonusCrit) } : runtime.stats;
    const sequence = calculateAttackSequence(combatStats);
    if (skill.id === 'frost-nova' || skill.id === 'rolling-shot' || runtime.stats.healReduction > 0) entry.grievousWounds = Math.max(entry.grievousWounds, Math.min(.9, .5 + runtime.stats.healReduction));
    for (let hit = 0; hit < sequence.hits; hit += 1) {
      this.time.delayedCall(hit * 100, () => { if (!entry.alive) return; this.spawnProjectile(this.heroes.find((actor) => actor.heroId === heroId), entry.x, entry.y, heroId); const result = calculateTransformedSkillDamage(heroId, equipment, combatStats, entry.def, skill); this.applyMonsterDamage(entry, Math.round(result.amount * this.growthMultiplier(heroId)), result.critical, skill.element, heroId); if (sequence.comboTriggered || hit > 0) this.spawnDamageNumber(entry.x, entry.y - 62 - hit * 8, '连击! ' + result.amount, '#ffe66d'); const extra = skill.element === 'ice' ? tree.frostShatter : skill.element === 'fire' ? tree.fireEcho : 0; if (extra > 0) this.applyMonsterDamage(entry, Math.round(runtime.stats.damage * extra), false, skill.element, heroId); });
    }
  }

  private castUltimate(heroId: HeroId): void {
    this.hitstopTimer = 0.045;
    const config = HERO_BY_ID[heroId]; const skill = modifyTreeSkill(heroId, useGameStore.getState().skillTrees[heroId], config.skills[3]); const runtime = useGameStore.getState().party[heroId];
    const caster = this.heroes.find((actor) => actor.heroId === heroId);
    if (caster) { caster.sprite.play(customHeroKey(heroId) + '-attack', true); caster.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => caster.sprite.play(customHeroKey(heroId) + '-idle', true)); this.playHeroCastAction(caster, true, true); }
    const target = this.closestMonster(500, 350); if (!target && skill.targetMode !== 'all-allies') return;
    if (skill.targetMode === 'all-allies') this.heroes.forEach((actor) => { const current = useGameStore.getState().party[actor.heroId]; useGameStore.getState().updateHero(actor.heroId, { hp: current.maxHp, alive: true }); });
    else this.monsters.filter((entry) => entry.alive).forEach((entry) => { const equipment = Object.values(useGameStore.getState().equipped[heroId]).filter((item): item is NonNullable<typeof item> => Boolean(item)); const result = calculateTransformedSkillDamage(heroId, equipment, runtime.stats, entry.def, skill, () => 0.01); this.applyMonsterDamage(entry, Math.round(result.amount * this.growthMultiplier(heroId)), true, skill.element, heroId); });
    const vfxCurve = getHeroVfxGrowth(runtime.level, runtime.stats.setPieces);
    this.spawnEffect(skill.effectId, target?.x ?? 460, target?.y ?? 330, getElementTint(skill.element), vfxCurve.skillScale);
    this.cameras.main.shake(vfxCurve.shakeDurationMs, vfxCurve.shakeIntensity); this.addCombatLog('damage', config.name + ' 释放「' + skill.name + '」（' + vfxCurve.label + '）！');
    if (heroId === 'yanxiong') { const waves = Math.max(1, Math.min(4, Math.ceil(vfxCurve.extraCount / 2))); for (let wave = 0; wave < waves; wave += 1) this.spawnEffect('impacts/ground-slam', 700 + wave * 74, 300 + (wave % 2) * 70, 0xd99a58, vfxCurve.ultimateScale); if (vfxCurve.stage >= 2) this.spawnEffect('spawn/summon-rise', target?.x ?? 760, target?.y ?? 330, 0xd99a58, vfxCurve.ultimateScale); }
    this.showSkillCallout(heroId, skill, true);
    if (heroId === 'laopeng') for (let meteor = 0; meteor < vfxCurve.extraCount; meteor += 1) this.spawnEffect('fire/meteor', 700 + Math.random() * 340, 140 + Math.random() * 300, 0xff8a32, vfxCurve.ultimateScale);
    if (heroId === 'laosi') { this.spawnTurret(heroId, (target?.x ?? 780) - 42, (target?.y ?? 330) - 22); this.spawnEffect('shadow/shadow-tendrils', target?.x ?? 780, target?.y ?? 330, 0x9b8afb, vfxCurve.ultimateScale); for (let arrow = 0; arrow < vfxCurve.extraCount; arrow += 1) this.spawnEffect('projectiles/homing-missile', 700 + Math.random() * 320, 160 + Math.random() * 270, 0x64c6b2, vfxCurve.skillScale); }
    if (heroId === 'xiaoshuo') for (const monster of this.monsters.filter((entry) => entry.alive)) this.spawnEffect('holy/smite', monster.x, monster.y, 0xfff3aa, vfxCurve.ultimateScale);
    if (heroId === 'wangmengxin') for (let index = 0; index < 3; index += 1) this.spawnSlime(heroId, index * 32);
    if (heroId === 'wangmengxin') for (const other of HEROES.filter((entry) => entry.id !== heroId)) { this.spawnEffect(other.skills[3].effectId, 400 + Math.random() * 300, 260 + Math.random() * 120, getElementTint(other.element), 0.65); this.addCombatLog('system', '萌新镜像同步释放：' + other.skills[3].name); }
    if (heroId !== 'wangmengxin') {
      const next = nextRookieSynergyStacks(this.rookieBrotherStacks);
      this.rookieBrotherStacks = next.stacks;
      const rookieActor = this.heroes.find((actor) => actor.heroId === 'wangmengxin');
      if (next.triggered && rookieActor) {
        useGameStore.getState().recordSynergy('brothers-rookie');
        const rookieStats = useGameStore.getState().party.wangmengxin.stats;
        this.spawnDamageNumber(rookieActor.x, rookieActor.y - 76, '⚡ 大哥带飞 · 萌新觉醒！', '#86efac');
        this.addCombatLog('damage', '⚡ 大哥带飞叠满 4 层，王萌新免费触发镜像轰炸！');
        this.monsters.filter((m) => m.alive).forEach((m) => {
          this.applyMonsterDamage(m, Math.round(rookieStats.damage * ROOKIE_BOMBARDMENT_MULTIPLIER), true, 'nature', 'wangmengxin');
          this.spawnEffect('explosions/firework-burst', m.x, m.y, 0x86efac, 2.8);
        });
      } else if (rookieActor) {
        this.grantHeroBuff('wangmengxin', 'brothers-carry', `大哥带飞 ${next.stacks}/4`, '#86efac', 12000, rookieActor.x, rookieActor.y);
      }
    }
  }

  private showSkillCallout(heroId: HeroId, skill: SkillDef, ultimate: boolean): void {
    const actor = this.heroes.find((entry) => entry.heroId === heroId);
    if (!actor) return;
    const equipment = Object.values(useGameStore.getState().equipped[heroId]).filter((item): item is NonNullable<typeof item> => Boolean(item));
    const transformed = skill.id === HERO_BY_ID[heroId].skills[1].id && getEffectiveSetPieceCount(equipment, HERO_BY_ID[heroId].setId) >= 6 ? SET_BY_ID[HERO_BY_ID[heroId].setId].bonuses[2]?.skillTransform : undefined;
    const name = transformed && skill.id !== HERO_BY_ID[heroId].skills[3].id ? transformed : skill.name;
    const color = transformed ? '#8dffb4' : elementColors[skill.element] ?? '#ffe9b0';
    const text = this.add.text(actor.x, actor.y - 67, ultimate ? `★ 终极 · ${name} ★` : `【${name}】`, { color, fontFamily: 'Microsoft YaHei, sans-serif', fontSize: ultimate ? '21px' : '17px', fontStyle: 'bold', stroke: '#100c16', strokeThickness: ultimate ? 7 : 5, shadow: { color: '#000000', blur: 10, fill: true }, padding: { x: 10, y: 5 }, backgroundColor: '#17111ddd' }).setOrigin(0.5).setDepth(120).setScale(0.65);
    this.tweens.add({ targets: text, scale: 1.15, duration: 120, ease: 'Back.easeOut', onComplete: () => this.tweens.add({ targets: text, scale: 1, duration: 110, ease: 'Cubic.easeOut', hold: 60, onComplete: () => this.tweens.add({ targets: text, y: text.y - 42, alpha: 0, duration: ultimate ? 1600 : 1150, ease: 'Cubic.easeOut', onComplete: () => text.destroy() }) }) });
    if (ultimate) this.cameras.main.flash(140, 255, 235, 175, true);
  }

  private spawnProjectile(origin: Pick<HeroActor, 'x' | 'y'> | undefined, targetX: number, targetY: number, heroId: HeroId): void {
    if (!origin) return;
    const tint = getElementTint(HERO_BY_ID[heroId].element);
    const projectile = this.add.graphics().setDepth(55).setBlendMode(Phaser.BlendModes.ADD);
    projectile.fillStyle(tint, 0.28).fillCircle(origin.x, origin.y - 8, heroId === 'laosi' ? 9 : 12).fillStyle(0xffffff, 0.95).fillCircle(origin.x, origin.y - 8, 4);
    this.tweens.add({ targets: projectile, x: targetX - origin.x, y: targetY - origin.y + 8, alpha: 0.2, duration: heroId === 'laosi' ? 170 : 300, ease: 'Cubic.easeIn', onComplete: () => projectile.destroy() });
  }

  private spawnTurret(heroId: HeroId, x: number, y: number): void {
    this.turrets = this.turrets.filter((turret) => turret.active); const state = useGameStore.getState(); const gear = Object.values(state.equipped[heroId]).filter((item): item is NonNullable<typeof item> => Boolean(item)); const cap = 1 + (hasUnique(gear, 'perpetual-turret') ? 2 : 0) + getSkillModifiers(heroId, state.skillTrees[heroId]).turretCap; while (this.turrets.length >= cap) this.turrets.shift()?.destroy();
    const turret = this.add.image(x, y, 'custom-summon-turret').setScale(2).setDepth(29);
    this.turrets.push(turret);
    const event = this.time.addEvent({ delay: 1200, repeat: 5, callback: () => {
      const target = this.closestMonster(turret.x, turret.y);
      if (!target) return;
      this.spawnProjectile(turret, target.x, target.y, heroId);
      const runtime = useGameStore.getState().party[heroId];
      const result = calculateBasicDamage(runtime.stats, target.def, 'shadow');
      this.applyMonsterDamage(target, Math.round(result.amount * 0.55), result.critical, 'shadow', heroId);
      if (Object.values(useGameStore.getState().equipped[heroId]).some((item) => item?.uniqueId === 'perpetual-turret') && Math.random() < .3) this.applyMonsterDamage(target, Math.round(runtime.stats.damage * 1.5), false, 'shadow', heroId);
    } });
    this.time.delayedCall(8400, () => { event.remove(false); if (turret.active) { this.tweens.add({ targets: turret, alpha: 0, duration: 300, onComplete: () => { turret.destroy(); this.turrets = this.turrets.filter((entry) => entry !== turret); } }); } });
  }

  private spawnSlime(heroId: HeroId, offset = 0, golden = false): void {
    this.slimes = this.slimes.filter((slime) => slime.active);
    const cap = 3 + getSkillModifiers(heroId, useGameStore.getState().skillTrees[heroId]).slimeCap; if (this.slimes.length >= cap) this.slimes.shift()?.destroy();
    const owner = this.heroes.find((actor) => actor.heroId === heroId);
    const slime = this.add.image((owner?.x ?? 600) + offset, (owner?.y ?? 350) - 24, 'custom-summon-slime').setScale(golden ? 4.2 : 2.1).setTint(golden ? 0xffd84d : 0xffffff).setDepth(29);
    this.slimes.push(slime);
    this.tweens.add({ targets: slime, y: slime.y - 18, duration: 360, yoyo: true, repeat: 14, ease: 'Sine.easeInOut' });
    const attack = this.time.addEvent({ delay: 1200, repeat: 6, callback: () => {
      const target = this.closestMonster(slime.x, slime.y);
      if (!target) return;
      const runtime = useGameStore.getState().party[heroId];
      const result = calculateBasicDamage(runtime.stats, target.def, 'nature');
      this.spawnProjectile(slime, target.x, target.y, heroId);
      this.applyMonsterDamage(target, Math.round(result.amount * (golden ? .9 : .45)), result.critical, 'nature', heroId);
    } });
    this.time.delayedCall(8600, () => { attack.remove(false); slime.destroy(); this.slimes = this.slimes.filter((entry) => entry !== slime); });
  }

  private spawnHealBeam(fromX: number, fromY: number, toX: number, toY: number): void {
    const beam = this.add.graphics().setDepth(54).setBlendMode(Phaser.BlendModes.ADD);
    beam.lineStyle(8, 0xffd46a, 0.22).lineBetween(fromX, fromY, toX, toY).lineStyle(2, 0xfff2a6, 0.95).lineBetween(fromX, fromY, toX, toY);
    this.tweens.add({ targets: beam, alpha: 0, duration: 560, onComplete: () => beam.destroy() });
  }

  private spawnShockwave(x: number, y: number, tint: number): void {
    const ring = this.add.graphics().setDepth(18).setBlendMode(Phaser.BlendModes.ADD);
    ring.lineStyle(5, tint, 0.9).strokeCircle(x, y, 24);
    this.tweens.add({ targets: ring, scale: 4.5, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }

  private growthMultiplier(heroId: HeroId): number { return heroId === 'wangmengxin' ? 1 + this.growthStacks * 0.03 : 1; }

  private spawnShieldArc(x: number, y: number, tint: number): void {
    const arc = this.add.graphics().setDepth(53).setBlendMode(Phaser.BlendModes.ADD);
    arc.lineStyle(4, tint, 0.9).strokeCircle(x, y, 33);
    this.tweens.add({ targets: arc, alpha: 0, scale: 1.3, duration: 680, onComplete: () => arc.destroy() });
  }

  private bossSlam(monster: MonsterActor): void {
    const warning = this.add.graphics().setDepth(16);
    warning.fillStyle(0xf43f5e, 0.13).fillCircle(monster.x, monster.y, 118).lineStyle(4, 0xfb7185, 0.9).strokeCircle(monster.x, monster.y, 118);
    const marker = this.add.text(monster.x, monster.y + 126, '首领重击 · 快躲开！', { color: '#fecdd3', fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '14px', fontStyle: 'bold', stroke: '#4c0519', strokeThickness: 4 }).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: warning, alpha: 0.25, duration: 260, yoyo: true, repeat: 3 });
    this.time.delayedCall(1650, () => {
      if (!monster.alive) { warning.destroy(); marker.destroy(); return; }
      this.spawnEffect('impacts/ground-slam', monster.x, monster.y, 0xff6578, 3.4);
      this.cameras.main.shake(220, 0.008);
      this.heroes.forEach((hero) => {
        const runtime = useGameStore.getState().party[hero.heroId];
        if (!runtime.alive || Math.hypot(hero.x - monster.x, hero.y - monster.y) > 118) return;
        const damage = calculateIncomingDamage(monster.def.attack * 1.4, runtime.stats, monster.def.element);
        this.applyHeroDamage(hero, damage, '#fb7185');
      });
      warning.destroy(); marker.destroy();
    });
  }

  private triggerEliteAffix(monster: MonsterActor): void {
    const affixes = monster.def.eliteAffixes ?? [];
    const affix = affixes[monster.affixIndex % affixes.length];
    monster.affixIndex += 1;
    if (affix === 'shielding') {
      monster.shieldUntil = this.time.now + 2500;
      this.spawnShieldArc(monster.x, monster.y, 0x67e8f9);
      monster.sprite.setTint(0x67e8f9);
      this.time.delayedCall(2500, () => { if (monster.alive) monster.sprite.setTint(monster.def.isBoss ? 0xffd48a : getElementTint(monster.def.element)); });
    } else if (affix === 'frozen') {
      this.spawnEffect('ice/frost-nova', monster.x, monster.y, 0x67e8f9, 3.4);
      this.heroes.forEach((hero) => { if (Math.hypot(hero.x - monster.x, hero.y - monster.y) < 190) hero.attackTimer += 0.45; });
    } else if (affix === 'arcane') {
      const victim = this.lowestHealthHero();
      this.spawnEffect('arcane/arcane-orb', victim.x, victim.y, 0xc084fc, 3.4);
      const runtime = useGameStore.getState().party[victim.heroId];
      const damage = calculateIncomingDamage(monster.def.attack * 0.8, runtime.stats, 'arcane');
      this.applyHeroDamage(victim, damage, '#d8b4fe');
    } else if (affix === 'molten') {
      const victim = this.lowestHealthHero();
      const poolX = victim.x;
      const poolY = victim.y;
      const pool = this.add.graphics().setDepth(17).setBlendMode(Phaser.BlendModes.ADD);
      pool.fillStyle(0xf97316, 0.28).fillCircle(poolX, poolY, 42).lineStyle(3, 0xfb923c, 0.85).strokeCircle(poolX, poolY, 42);
      this.time.delayedCall(1500, () => {
        if (!pool.active) return;
        this.spawnEffect('fire/flame-pillar', poolX, poolY, 0xfb923c, 3.4);
        const runtime = useGameStore.getState().party[victim.heroId];
        const currentVictim = this.heroes.find((hero) => hero.heroId === victim.heroId);
        if (runtime.alive && currentVictim && Math.hypot(currentVictim.x - poolX, currentVictim.y - poolY) < 70) {
          const damage = calculateIncomingDamage(monster.def.attack * 1.1, runtime.stats, 'fire');
          this.applyHeroDamage(currentVictim, damage, '#fb923c');
        }
        pool.destroy();
      });
    } else if (affix === 'fast') monster.attackTimer = Math.min(monster.attackTimer, 0.2);
  }

  private updateMonsters(dt: number): void {
    const state = useGameStore.getState();
    this.monsters.forEach((monster) => {
      if (!monster.alive) return;
      if (monster.isGoblin) {
        monster.escapeTimer = Math.max(0, (monster.escapeTimer ?? 10) - dt);
        monster.x -= Math.min(48 * dt, Math.max(0, monster.x - 90));
        monster.y += Math.sin(this.time.now / 180) * 1.4;
        monster.sprite.setPosition(monster.x, monster.y);
        monster.label.setPosition(monster.x, monster.y - 46).setText(`💰 宝藏哥布林 · ${Math.ceil(monster.escapeTimer)}s逃跑!`);
        monster.hpText.setPosition(monster.x, monster.y - 35);
        this.drawMonsterBar(monster);
        if (monster.escapeTimer <= 0) {
          monster.alive = false;
          this.spawnEffect('arcane/portal', monster.x, monster.y, 0xc084fc, 2.8);
          this.spawnDamageNumber(monster.x, monster.y - 50, '哥布林钻传送门逃跑了！', '#c084fc');
          monster.sprite.setAlpha(0); monster.label.setText(''); monster.hpText.setText(''); monster.bars.clear();
          this.addCombatLog('system', '宝藏哥布林逃进了传送门，下次记得点击集火拦截！');
        }
        return;
      }
      const tank = this.heroes[0]; const distance = Math.hypot(monster.x - tank.x, monster.y - tank.y);
      if (distance > 150) { monster.x -= Math.min(monster.def.moveSpeed * dt, distance - 150); monster.sprite.setPosition(monster.x, monster.y); monster.label.setPosition(monster.x, monster.y - 46); monster.hpText.setPosition(monster.x, monster.y - 35); }
      monster.attackTimer -= dt;
      if (monster.def.isBoss) { monster.regenTimer -= dt; if (monster.regenTimer <= 0) { monster.regenTimer = 1; const heal = applyGrievousWounds(Math.round(monster.def.maxHp * (monster.def.regenPerSecond ?? .012)), monster.grievousWounds); if (heal > 0 && monster.hp < monster.def.maxHp) { monster.hp = Math.min(monster.def.maxHp, monster.hp + heal); this.spawnDamageNumber(monster.x, monster.y - 58, '+' + heal, '#70f0a0'); monster.label.setText(monster.def.name + '  · 再生中' + (monster.grievousWounds >= .5 ? '  重伤 -50%' : '')); this.drawMonsterBar(monster); } } monster.specialTimer -= dt; if (monster.specialTimer <= 0) { monster.specialTimer = 7.5; this.bossSlam(monster); } }
      if (monster.def.eliteAffixes?.length) { monster.affixTimer -= dt; if (monster.affixTimer <= 0) { monster.affixTimer = 5.5; this.triggerEliteAffix(monster); } }
      if (monster.attackTimer <= 0 && distance <= 190) { monster.attackTimer = 1 / monster.def.attackSpeed; const tank = this.heroes[0]; const aliveHeroes = this.heroes.filter((actor) => state.party[actor.heroId].alive); const target = state.party[tank.heroId].alive && Math.random() < Math.min(.98, .8 + state.party[tank.heroId].stats.aggroBonus) ? tank : aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)] ?? tank; const runtime = state.party[target.heroId]; if (!runtime.alive) return; const incoming = calculateIncomingDamage(monster.def.attack, runtime.stats, monster.def.element); const { hpDamage, remainingHp } = this.applyHeroDamage(target, incoming, '#ff6b7a'); target.sprite.setTintFill(0xff5a6e); this.time.delayedCall(110, () => { if (target.sprite.active) target.sprite.clearTint(); }); this.spawnEffect('impacts/hit-spark', target.x, target.y, 0xff6d6d, 2.0); if (target.heroId === 'yanxiong') { this.spawnShieldArc(target.x, target.y, 0xf4c95d); const gear = Object.values(state.equipped.yanxiong).filter((item): item is NonNullable<typeof item> => Boolean(item)); const thorns = getSkillModifiers('yanxiong', state.skillTrees.yanxiong).thorns; if (hasUnique(gear, 'bear-earth-boots') || thorns > 0) this.monsters.filter((enemy) => enemy.alive && Math.hypot(enemy.x - target.x, enemy.y - target.y) < 150).forEach((enemy) => this.applyMonsterDamage(enemy, Math.round(runtime.stats.damage * (hasUnique(gear, 'bear-earth-boots') ? 1.8 : thorns)), false, 'physical', 'yanxiong')); } if (monster.def.eliteAffixes?.includes('vampiric')) { const healed = Math.min(monster.def.maxHp - monster.hp, Math.round(hpDamage * 0.35)); if (healed > 0) { monster.hp += healed; this.drawMonsterBar(monster); this.spawnDamageNumber(monster.x, monster.y - 42, `+HP ${healed}`, '#70f0a0'); } } if (remainingHp <= 0) this.addCombatLog('damage', HERO_BY_ID[target.heroId].name + ' 被击倒，稍后会重新加入战斗。'); }
    });
  }

  private applyMonsterDamage(monster: MonsterActor, amount: number, critical: boolean, element: string, sourceHeroId?: HeroId): void {
    if (!monster.alive) return;
    amount = this.time.now < monster.shieldUntil ? Math.round(amount * 0.3) : amount;
    monster.hp = Math.max(0, monster.hp - amount);
    if (sourceHeroId) {
      useGameStore.getState().recordCombat(sourceHeroId, 'damage', amount);
      const source = useGameStore.getState().party[sourceHeroId];
      if (source.stats.healReduction > 0) monster.grievousWounds = Math.max(monster.grievousWounds, source.stats.healReduction);
      const blessings = aggregateBlessings(useGameStore.getState().activeBlessings);
      if (blessings.lifestealRate > 0 && source.alive) {
        const leech = Math.max(1, Math.round(amount * blessings.lifestealRate));
        useGameStore.getState().updateHero(sourceHeroId, { hp: Math.min(source.maxHp, source.hp + leech) });
      }
      if (critical && blessings.meteorOnCritChance > 0 && Math.random() < blessings.meteorOnCritChance) {
        this.spawnEffect('fire/meteor', monster.x, monster.y, 0xff8a32, 2.8);
        const meteorDmg = Math.round(source.stats.damage * 1.5);
        monster.hp = Math.max(0, monster.hp - meteorDmg);
        this.spawnDamageNumber(monster.x, monster.y - 68, `☄ 陨石 ${meteorDmg}`, '#fb923c');
      }
      if (blessings.chainLightningChance > 0 && Math.random() < blessings.chainLightningChance) {
        const other = this.monsters.find((m) => m.alive && m.def.id !== monster.def.id);
        if (other) {
          const arcDmg = Math.round(source.stats.damage * 0.9);
          other.hp = Math.max(0, other.hp - arcDmg);
          this.drawMonsterBar(other);
          this.spawnEffect('lightning/lightning-strike', other.x, other.y, 0x38bdf8, 2.2);
          this.spawnDamageNumber(other.x, other.y - 54, `⚡ ${arcDmg}`, '#7dd3fc');
        }
      }
      if (!monster.def.isBoss && !monster.isGoblin && monster.hp > 0 && blessings.executeThreshold > 0 && monster.hp / monster.def.maxHp <= blessings.executeThreshold) {
        monster.hp = 0;
        this.spawnEffect('explosions/big-explosion', monster.x, monster.y, 0xf43f5e, 2.8);
        this.spawnDamageNumber(monster.x, monster.y - 66, '☠ 斩杀！', '#fda4af');
      }
    }
    this.drawMonsterBar(monster);
    this.spawnDamageNumber(monster.x, monster.y - 48, String(amount), critical ? '#ffe66d' : (elementColors[element] ?? '#ffffff'));
    if (critical) {
      if (VFX_QUALITY_BUDGETS[useGameStore.getState().idleConfig.vfxQuality ?? 'medium'].allowBasicHitFx) {
        this.spawnEffect('impacts/crit-hit', monster.x, monster.y, 0xffe66d);
      } else {
        this.spawnQuickSpark(monster.x, monster.y, 0xffe66d, true);
      }
      if (sourceHeroId === 'laosi') {
        const priest = useGameStore.getState().party.xiaoshuo;
        if (priest.alive) useGameStore.getState().updateHero('xiaoshuo', { ultimateEnergy: Math.min(100, priest.ultimateEnergy + SI_SHUO_CRIT_ENERGY) });
      }
    }
    if (monster.hp > 0) return;
    monster.alive = false;
    monster.sprite.setTint(0x4b5268).setAlpha(0.45);
    monster.label.setText(monster.def.name + ' · 已击败');
    if (monster.def.isMutantPet && monster.def.mutantPetId) { const petName = PET_BY_ID[monster.def.mutantPetId]?.name ?? monster.def.name; useGameStore.getState().capturePet(monster.def.mutantPetId); this.runPets.push(petName); this.addCombatLog('loot', '捕获变异宝宝：' + petName + '！'); }
    monster.bars.clear();
    monster.hpText.setText('');
    this.spawnEffect(monster.def.isBoss ? 'explosions/big-explosion' : 'spawn/shatter-death', monster.x, monster.y, getElementTint(monster.def.element));
    if (monster.def.eliteAffixes?.includes('molten')) this.spawnEffect('explosions/big-explosion', monster.x, monster.y, 0xff7a32, 3.4);
    if (Object.values(useGameStore.getState().equipped.wangmengxin).some((item) => item?.uniqueId === 'rookie-cheatsheet')) this.cheatStacks = Math.min(50, this.cheatStacks + 2);
    const rookieGear = Object.values(useGameStore.getState().equipped.wangmengxin).filter((item): item is NonNullable<typeof item> => Boolean(item));
    if (getEffectiveSetPieceCount(rookieGear, HERO_BY_ID.wangmengxin.setId) >= 4) {
      this.growthStacks = Math.min(50, this.growthStacks + 1);
      this.growthBadge?.setText('成长×' + this.growthStacks);
      if (this.growthBadge) this.tweens.add({ targets: this.growthBadge, scale: 1.25, duration: 110, yoyo: true });
      const rookie = this.heroes.find((actor) => actor.heroId === 'wangmengxin');
      if (rookie) this.grantHeroBuff('wangmengxin', 'growth-stack', `成长 +${this.growthStacks * 3}%伤`, '#86efac', 15000, rookie.x, rookie.y);
    }
    const curState = useGameStore.getState();
    const torment = getTormentTier(curState.inRift ? 0 : curState.tormentLevel);
    const massacre = curState.massacreExpiresAt > Date.now() ? getMassacreTier(curState.massacreCount) : getMassacreTier(0);
    const xpAward = Math.round((monster.def.isBoss ? 120 : 24) * torment.goldXpMultiplier * (1 + massacre.xpBonus));
    this.runXp += xpAward;
    const isBossOrGoblin = Boolean(monster.def.isBoss || monster.isGoblin);
    useGameStore.getState().recordIdleKill(isBossOrGoblin);
    if (isBossOrGoblin || (monster.def.kind === 'elite' && Math.random() < 0.35)) {
      const gem = rollRandomGemDrop(useGameStore.getState().tormentLevel);
      useGameStore.getState().addGem(gem.type, gem.tier, 1);
      this.spawnDamageNumber(monster.x, monster.y - 78, `💎 ${getGemDisplayName(gem.type, gem.tier)}`, '#38bdf8');
    }
    this.heroes.forEach((actor) => useGameStore.getState().gainXp(actor.heroId, xpAward));
    if (monster.isGoblin) {
      this.spawnEffect('explosions/firework-burst', monster.x, monster.y, 0xfbbf24, 3.6);
      this.cameras.main.shake(300, 0.014);
      this.spawnDamageNumber(monster.x, monster.y - 64, '💰 拦截宝藏哥布林！满地光柱！', '#fde047');
      this.addCombatLog('loot', '💰 成功击杀宝藏哥布林，爆出大量高稀有度装备！');
      this.spawnLoot(monster.x, monster.y, 'boss');
      return;
    }
    this.spawnLoot(monster.x, monster.y, monster.def.kind);
    if (monster.def.isBoss) this.cameras.main.shake(420, 0.016);
  }

  private syncBossHud(dt: number): void {
    this.bossHudSyncTimer += dt;
    if (this.bossHudSyncTimer < 0.12) return;
    this.bossHudSyncTimer = 0;
    const goblin = this.monsters.find((m) => m.alive && m.isGoblin);
    const boss = goblin ?? this.monsters.find((m) => m.alive && m.def.isBoss);
    const store = useGameStore.getState();
    if (!boss) {
      if (store.bossHud) store.setBossHud(undefined);
      return;
    }
    store.setBossHud({
      id: boss.def.id,
      name: boss.def.name,
      hp: boss.hp,
      maxHp: boss.def.maxHp,
      tier: boss.isGoblin ? 'goblin' : store.inRift ? 'guardian' : 'boss',
      grievousWounds: boss.grievousWounds,
      escapeSec: boss.isGoblin ? Math.max(0, boss.escapeTimer ?? 0) : undefined,
      focused: this.focusedMonsterId === boss.def.id,
    });
  }

  private finishWave(): void {
    useGameStore.getState().setBossHud(undefined);
    this.waveTransitioning = true; const state = useGameStore.getState(); this.heroes.forEach((actor) => { const runtime = state.party[actor.heroId]; const heal = Math.round(runtime.maxHp * runtime.stats.triumphHeal); if (heal > 0) { state.updateHero(actor.heroId, { hp: Math.min(runtime.maxHp, runtime.hp + heal) }); state.recordCombat(actor.heroId, 'healing', heal); this.spawnDamageNumber(actor.x, actor.y - 46, `凯旋 +HP ${heal}`, '#6ee7b7'); } }); const stage = this.currentStage(); state.setRiftProgress(Math.round(((this.waveIndex + 1) / stage.waves) * 100));
    this.time.delayedCall(700, () => { if (state.inRift && !state.guardianSpawned && this.waveIndex + 1 >= stage.waves - 1) { this.waveIndex += 1; this.waveTransitioning = false; this.spawnWave(); } else if (this.waveIndex + 1 < stage.waves) { this.waveIndex += 1; this.waveTransitioning = false; this.spawnWave(); } else { this.finishStage(); } });
  }

  private finishStage(): void {
    const stage = this.currentStage(); const state = useGameStore.getState();
    const streak = getStreakMultipliers(state.winStreak);
    const blessings = aggregateBlessings(state.activeBlessings);
    const torment = getTormentTier(state.inRift ? 0 : state.tormentLevel);
    const rewardGold = Math.round(stage.rewardGold * (stage.goldMultiplier ?? 1) * streak.goldMultiplier * blessings.lootMultiplier * torment.goldXpMultiplier);
    const rewardSouls = Math.round(stage.rewardSouls * (stage.materialsMultiplier ?? 1));
    state.addGold(rewardGold); state.addSouls(rewardSouls);
    state.recordIdleStageClear();
    state.incrementWinStreak();
    if (state.idleConfig.autoEquipOnClear) state.autoEquipAll();
    const settlementMs = state.idleConfig.fastSettlement ? 2000 : state.gameSpeed === 3 ? 3500 : 6000;
    if (typeof localStorage !== 'undefined') saveToStorage(useGameStore.getState().exportSave());
    state.setRiftProgress(100);
    playSound('level');
    this.addCombatLog('stage', stage.name + ' 清理完成（🔥' + useGameStore.getState().winStreak + '连胜），获得 ' + rewardGold + ' 金币与 ' + rewardSouls + ' 遗忘之魂。');
    const rarityRank: Record<string, number> = { unique: 6, set: 5, legendary: 4, rare: 3, magic: 2, common: 1 };
    const sortedItems = [...this.runItems].sort((a, b) => (b.primal ? 10 : 0) + (rarityRank[b.rarity] ?? 0) - ((a.primal ? 10 : 0) + (rarityRank[a.rarity] ?? 0)));
    let nextLabel = '即将重新挑战本关';
    if (state.inRift) {
      const clearedFloor = state.riftFloor;
      state.clearRift(180 - state.riftTimeLeft);
      const nextFloor = useGameStore.getState().riftFloor;
      this.pendingVictoryAction = 'next-rift';
      nextLabel = `即将深入：大秘境 第 ${nextFloor} 层`;
      this.awaitingVictoryContinue = true;
      useGameStore.getState().setVictorySummary({ createdAt: Date.now(), stageName: stage.name, isRift: true, riftFloor: clearedFloor, gold: this.runGold + rewardGold, souls: rewardSouls, xp: this.runXp, items: sortedItems, pets: [...new Set(this.runPets)], nextLabel, durationMs: settlementMs, paused: false });
      return;
    }
    const currentIndex = ADVENTURE_STAGES.findIndex((entry) => entry.id === stage.id);
    const nextStage = ADVENTURE_STAGES[currentIndex + 1];
    if (state.autoAdvance && nextStage) {
      this.pendingVictoryAction = 'next-stage';
      nextLabel = `即将推进：${nextStage.chapterName} · ${nextStage.name}`;
    } else {
      this.pendingVictoryAction = 'restart';
      nextLabel = `即将继续刷图：${stage.name}`;
    }
    this.awaitingVictoryContinue = true;
    useGameStore.getState().setVictorySummary({ createdAt: Date.now(), stageName: stage.name, isRift: false, riftFloor: state.riftFloor, gold: this.runGold + rewardGold, souls: rewardSouls, xp: this.runXp, items: sortedItems, pets: [...new Set(this.runPets)], nextLabel, durationMs: settlementMs, paused: false });
  }

  private proceedAfterVictory(): void {
    if (!this.awaitingVictoryContinue) return;
    this.awaitingVictoryContinue = false;
    const state = useGameStore.getState();
    if (this.pendingVictoryAction === 'next-rift') { state.setRiftMode(true); return; }
    if (this.pendingVictoryAction === 'next-stage') {
      const stage = this.currentStage();
      const currentIndex = ADVENTURE_STAGES.findIndex((entry) => entry.id === stage.id);
      const nextStage = ADVENTURE_STAGES[currentIndex + 1];
      if (nextStage) { state.setStage(nextStage.id, nextStage.chapterId); return; }
    }
    this.restartBattle();
  }

  private spawnLoot(x: number, y: number, kind: MonsterDef['kind']): void {
    const stage = this.currentStage();
    const torment = getTormentTier(useGameStore.getState().inRift ? 0 : useGameStore.getState().tormentLevel);
    const baseNormalDropChance = Math.min(0.65, 0.22 * torment.lootMultiplier);
    if (kind === 'normal' && Math.random() > baseNormalDropChance) return;
    if (kind !== 'boss' && kind !== 'rift-guardian' && kind !== 'elite' && kind !== 'champion' && kind !== 'normal') return;
    if (kind === 'champion' && Math.random() > Math.min(0.95, 0.75 * torment.lootMultiplier)) return;
    const isBoss = kind === 'boss' || kind === 'rift-guardian';
    const count = isBoss ? 2 + Math.floor(Math.random() * 3) + (torment.level >= 3 ? 1 : 0) : 1;
    for (let index = 0; index < count; index += 1) {
      const lootStats = Object.values(useGameStore.getState().party).reduce((totals, hero) => ({ magicFind: totals.magicFind + hero.stats.magicFind, goldFind: totals.goldFind + hero.stats.goldFind }), { magicFind: 0, goldFind: 0 });
      const rarityRoll = Math.max(0, Math.random() - this.cheatStacks / 100 - lootStats.magicFind / 10 - torment.legendaryBonus);
      const rarity = isBoss ? rarityRoll < 0.16 ? 'set' : rarityRoll < 0.52 ? 'legendary' : 'rare' : kind === 'elite' || kind === 'champion' ? rarityRoll < 0.18 ? 'legendary' : 'rare' : rarityRoll < 0.35 ? 'rare' : rarityRoll < 0.7 ? 'magic' : 'common';
      const uniqueId = getSpecialUniqueDrop(stage);
      const item = uniqueId ? rollEquipmentItem(stage.level, 'unique', Math.random, undefined, uniqueId) : rollEquipmentItem(stage.level, rarity, Math.random, HERO_BY_ID.yanxiong.primaryAttribute);
      const dropX = x + (index - (count - 1) / 2) * 32;
      const dropOutcome = useGameStore.getState().receiveDropItem(item);
      const dropState = useGameStore.getState();
      const massacreGold = dropState.massacreExpiresAt > Date.now() ? 1 + getMassacreTier(dropState.massacreCount).goldBonus : 1;
      const droppedGold = Math.round((8 + stage.level * 3) * (stage.goldMultiplier ?? 1) * massacreGold * (Object.values(dropState.equipped).some((slots) => Object.values(slots).some((gear) => gear?.uniqueId === 'goblin-greed')) ? 1.8 : 1) * (1 + lootStats.goldFind));
      this.runGold += droppedGold + dropOutcome.salvagedGold;
      useGameStore.getState().addGold(droppedGold);
      if (Object.values(useGameStore.getState().equipped).some((slots) => Object.values(slots).some((gear) => gear?.uniqueId === 'goblin-greed'))) this.heroes.forEach((hero) => { const current = useGameStore.getState().party[hero.heroId]; const healed = Math.round(current.maxHp * .08); useGameStore.getState().updateHero(hero.heroId, { hp: Math.min(current.maxHp, current.hp + healed) }); useGameStore.getState().recordCombat(hero.heroId, 'healing', healed); });
      if (dropOutcome.kept) {
        this.runItems.push(item);
        if (item.rarity === 'rare' || item.rarity === 'legendary' || item.rarity === 'set' || item.rarity === 'unique' || item.primal) {
          useGameStore.getState().addLootToast(item);
          playSound('drop');
        }
        this.createGroundLoot(item.name, item.rarity, item.quality, dropX, y);
        this.addCombatLog('loot', `${item.name} 已进入背包。`);
      } else {
        this.spawnDamageNumber(dropX, y - 28, `♻ 分解 +${dropOutcome.salvagedGold}金`, '#a1a1aa');
      }
    }
  }

  private createGroundLoot(name: string, rarity: string, quality: string | undefined, x: number, y: number): void {
    const color = quality === 'primal' ? 0xef4444 : rarity === 'unique' ? 0xc084fc : rarity === 'set' ? 0x4ade80 : rarity === 'legendary' ? 0xff9d4d : rarity === 'rare' ? 0xfacc15 : rarity === 'magic' ? 0x60a5fa : 0xd4d4d8;
    const beam = rarity === 'unique' || rarity === 'legendary' || rarity === 'set' || quality === 'ancient' || quality === 'primal';
    const graphics = this.add.graphics().setDepth(20).setBlendMode(Phaser.BlendModes.ADD);
    if (beam) {
      const beamHeight = rarity === 'unique' ? 420 : 330;
      graphics.fillStyle(color, 0.1).fillRect(x - 21, y - beamHeight, 42, beamHeight).fillStyle(color, 0.2).fillRect(x - 9, y - beamHeight, 18, beamHeight).fillStyle(0xfff4cc, 0.8).fillRect(x - 2, y - beamHeight, 4, beamHeight);
      graphics.lineStyle(3, color, 0.9).strokeCircle(x, y, 23).lineStyle(1, 0xfff4cc, 0.85).strokeCircle(x, y, 32);
      this.tweens.add({ targets: graphics, alpha: 0.45, duration: 420, yoyo: true, repeat: 3 });
    } else graphics.fillStyle(color, 0.3).fillCircle(x, y, 18).lineStyle(2, color, 0.95).strokeCircle(x, y, 24);
    const title = rarity === 'set' ? '◆ 套装 · ' : rarity === 'legendary' ? '★ 传奇 · ' : rarity === 'rare' ? '稀有 · ' : '';
    const label = this.add.text(x, y + 30, title + name, { color: Phaser.Display.Color.IntegerToColor(color).rgba, fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '12px', fontStyle: 'bold', stroke: '#100b13', strokeThickness: 4, backgroundColor: '#100b13dd', padding: { x: 6, y: 3 } }).setOrigin(0.5).setDepth(35);
    const pickup = (): void => { graphics.destroy(); label.destroy(); };
    graphics.setInteractive(new Phaser.Geom.Rectangle(x - 38, y - 340, 76, 370), Phaser.Geom.Rectangle.Contains).on('pointerdown', pickup);
    this.time.delayedCall(3200, pickup);
  }
  private playHeroCastAction(actor: HeroActor, isSkill: boolean, isUltimate: boolean): void {
    const heroId = actor.heroId;
    const tint = getElementTint(HERO_BY_ID[heroId].element);
    if (isSkill || isUltimate) {
      const heroState = useGameStore.getState().party[heroId];
      const vfxCurve = getHeroVfxGrowth(heroState.level, heroState.stats.setPieces);
      const aura = this.add.graphics().setDepth(25).setBlendMode(Phaser.BlendModes.ADD);
      aura.lineStyle(isUltimate ? 3.5 : 2, tint, vfxCurve.stage === 1 ? 0.55 : 0.88).strokeCircle(actor.x, actor.y + 18, isUltimate ? vfxCurve.auraRadius : Math.round(vfxCurve.auraRadius * 0.65));
      this.tweens.add({ targets: aura, alpha: 0, scale: 1.4, duration: isUltimate ? 480 : 280, onComplete: () => aura.destroy() });
    }
    this.tweens.killTweensOf(actor);
    if (heroId === 'yanxiong') {
      const lunge = isUltimate ? 34 : isSkill ? 24 : 14;
      const jump = isUltimate ? -34 : isSkill ? -10 : 0;
      this.tweens.add({ targets: actor, animOffsetX: lunge, animOffsetY: jump, duration: isUltimate ? 160 : 110, ease: 'Back.easeOut', yoyo: true, onComplete: () => { actor.animOffsetX = 0; actor.animOffsetY = 0; } });
      this.tweens.add({ targets: actor.sprite, angle: isUltimate ? 18 : 12, scaleX: isUltimate ? 2.95 : 2.75, scaleY: isUltimate ? 2.95 : 2.75, duration: 120, yoyo: true, onComplete: () => { actor.sprite.setAngle(0).setScale(2.5); } });
    } else if (heroId === 'laosi') {
      const recoil = isUltimate ? -18 : isSkill ? -12 : -7;
      this.tweens.add({ targets: actor, animOffsetX: recoil, animOffsetY: isUltimate ? -16 : 0, duration: 95, ease: 'Cubic.easeOut', yoyo: true, onComplete: () => { actor.animOffsetX = 0; actor.animOffsetY = 0; } });
      this.tweens.add({ targets: actor.sprite, angle: -9, scaleX: 2.7, scaleY: 2.4, duration: 95, yoyo: true, onComplete: () => { actor.sprite.setAngle(0).setScale(2.5); } });
    } else {
      const lift = isUltimate ? -24 : isSkill ? -14 : -6;
      this.tweens.add({ targets: actor, animOffsetX: isSkill ? 10 : 5, animOffsetY: lift, duration: isUltimate ? 180 : 120, ease: 'Sine.easeOut', yoyo: true, onComplete: () => { actor.animOffsetX = 0; actor.animOffsetY = 0; } });
      this.tweens.add({ targets: actor.sprite, scaleX: isUltimate ? 2.9 : 2.72, scaleY: isUltimate ? 2.9 : 2.72, duration: 130, yoyo: true, onComplete: () => { actor.sprite.setScale(2.5); } });
    }
  }
  private applyHeroDamage(target: HeroActor, incoming: number, color: string): { hpDamage: number; remainingHp: number } {
    const state = useGameStore.getState();
    const runtime = state.party[target.heroId];
    if (state.activeShrine?.type === 'invuln' && state.activeShrine.expiresAt > Date.now()) {
      this.spawnDamageNumber(target.x, target.y - 44, '🛡 无敌免疫', '#fde68a');
      return { hpDamage: 0, remainingHp: runtime.hp };
    }
    const blessings = aggregateBlessings(state.activeBlessings);
    const adjustedIncoming = Math.max(1, Math.round(incoming * blessings.incomingDamageMultiplier * (1 - blessings.damageReductionBonus)));
    const shieldAbsorb = Math.min(runtime.stats.shield, adjustedIncoming);
    const hpDamage = Math.max(0, adjustedIncoming - shieldAbsorb);
    const remainingHp = Math.max(0, runtime.hp - hpDamage);
    state.recordCombat(target.heroId, 'tanked', adjustedIncoming);
    state.updateHero(target.heroId, {
      hp: remainingHp,
      alive: remainingHp > 0,
      ...(shieldAbsorb > 0 ? { stats: { ...runtime.stats, shield: Math.max(0, runtime.stats.shield - shieldAbsorb) } } : {}),
    });
    if (shieldAbsorb > 0) this.spawnDamageNumber(target.x + (Math.random() * 16 - 8), target.y - 54, `护盾 -${shieldAbsorb}`, '#fde68a');
    if (hpDamage > 0) this.spawnDamageNumber(target.x + (Math.random() * 18 - 9), target.y - 40, `-HP ${hpDamage}`, color);
    return { hpDamage, remainingHp };
  }
  private grantHeroBuff(heroId: HeroId, id: string, label: string, color: string, durationMs: number, x: number, y: number): void {
    const runtime = useGameStore.getState().party[heroId];
    const now = Date.now();
    const existing = (runtime.activeBuffs ?? []).filter((buff) => buff.expiresAt > now && buff.id !== id);
    useGameStore.getState().updateHero(heroId, { activeBuffs: [...existing, { id, label, color, expiresAt: now + durationMs }] });
    this.spawnDamageNumber(x, y - 56, `▲ ${label}`, color);
  }
  private spawnQuickSpark(x: number, y: number, tint: number, isCrit: boolean): void {
    const spark = this.add.graphics().setDepth(42).setBlendMode(Phaser.BlendModes.ADD);
    const r = isCrit ? 14 : 8;
    spark.fillStyle(tint, isCrit ? 0.75 : 0.55).fillCircle(x, y, r * 0.55);
    spark.lineStyle(isCrit ? 2.5 : 1.5, isCrit ? 0xfff3aa : tint, 0.9).strokeCircle(x, y, r);
    this.tweens.add({ targets: spark, alpha: 0, duration: isCrit ? 180 : 120, onComplete: () => spark.destroy() });
  }
  private spawnEffect(effectId: string, x: number, y: number, tint: number, scale = 2.2, extra: Record<string, unknown> = {}): void { this.vfx.spawn(effectId, x, y, { tint, scale, seed: Math.floor(Date.now() % 10000), ...extra }); }
  private spawnDamageNumber(x: number, y: number, value: string, color: string): void {
    const isHeroLoss = value.startsWith('-HP');
    const isBuff = value.startsWith('▲') || value.startsWith('护盾') || value.startsWith('⚡') || value.startsWith('💰') || value.startsWith('💎');
    const maxTexts = VFX_QUALITY_BUDGETS[useGameStore.getState().idleConfig.vfxQuality ?? 'medium'].maxDamageTexts;
    if (!isHeroLoss && !isBuff && this.activeDamageTexts >= maxTexts) return;
    this.activeDamageTexts += 1;
    const text = this.add.text(x, y, value, { color, fontFamily: 'Microsoft YaHei, sans-serif', fontSize: isHeroLoss ? '16px' : isBuff ? '13px' : value.startsWith('+') ? '14px' : '15px', fontStyle: 'bold', stroke: '#100a18', strokeThickness: isHeroLoss ? 4 : 3 }).setOrigin(0.5).setDepth(65);
    this.tweens.add({ targets: text, y: y - (isBuff ? 36 : 30), alpha: 0, duration: isBuff ? 950 : 750, ease: 'Cubic.easeOut', onComplete: () => { this.activeDamageTexts = Math.max(0, this.activeDamageTexts - 1); text.destroy(); } });
  }
  private drawMonsterBar(monster: MonsterActor): void { monster.bars.clear(); const width = monster.def.isBoss ? 150 : 84; const ratio = Math.max(0, monster.hp / monster.def.maxHp); monster.bars.fillStyle(0x241c2e, 0.9).fillRect(monster.x - width / 2, monster.y - 26, width, 6); if (monster.def.isBoss && monster.grievousWounds >= .5) { monster.label.setText(monster.def.name + '  重伤 -50%').setColor('#d8b4fe'); } else if (monster.def.isBoss) monster.label.setColor('#ffc857');
    monster.bars.fillStyle(monster.def.isBoss ? 0xffbd5c : monster.def.kind === 'elite' ? 0x71b8ff : 0xe26969, 1).fillRect(monster.x - width / 2, monster.y - 26, width * ratio, 6);
    monster.hpText.setPosition(monster.x, monster.y - 35).setText(`${Math.ceil(monster.hp).toLocaleString()}/${monster.def.maxHp.toLocaleString()}`); }
  private refreshHeroHud(): void { const now = Date.now(); this.heroes.forEach((actor) => { const runtime = useGameStore.getState().party[actor.heroId]; const shield = Math.round(runtime.stats.shield); actor.bars.clear(); actor.bars.fillStyle(0x241c2e, 0.95).fillRect(actor.x - 29, actor.y - 32, 58, 5).fillStyle(0x5fe18d, 1).fillRect(actor.x - 29, actor.y - 32, 58 * Math.max(0, runtime.hp / runtime.maxHp), 5); if (shield > 0) actor.bars.fillStyle(0xfde68a, 0.95).fillRect(actor.x - 29, actor.y - 34, 58 * Math.min(1, shield / Math.max(1, runtime.maxHp)), 2); actor.bars.fillStyle(0x241c2e, 0.95).fillRect(actor.x - 29, actor.y - 25, 58, 4).fillStyle(0xf1c875, 1).fillRect(actor.x - 29, actor.y - 25, 58 * (runtime.ultimateEnergy / 100), 4); actor.hpText.setPosition(actor.x, actor.y - 40).setText(runtime.alive ? `${Math.ceil(runtime.hp)}/${runtime.maxHp}` + (shield > 0 ? ` (+${shield})` : '') : '阵亡恢复中'); if (runtime.activeBuffs?.some((b) => b.expiresAt <= now)) useGameStore.getState().updateHero(actor.heroId, { activeBuffs: runtime.activeBuffs.filter((b) => b.expiresAt > now) }); }); }
  private maybeSpawnTreasureGoblin(stageLevel: number): void {
    const blessings = aggregateBlessings(useGameStore.getState().activeBlessings);
    if (Math.random() > Math.min(0.65, 0.25 * blessings.eventRateMultiplier)) return;
    const base = MONSTERS[0];
    const maxHp = Math.round((260 + stageLevel * 120) * getStreakMultipliers(useGameStore.getState().winStreak).enemyHpMultiplier);
    const x = 960;
    const y = 210 + Math.random() * 190;
    const sprite = this.add.sprite(x, y, 'custom-monster-monster_goblin.png').setScale(2.5).setTint(0xffdf4d).setDepth(30);
    const label = this.add.text(x, y - 46, '💰 宝藏哥布林 · 10s逃跑!', { color: '#fde047', fontSize: '12px', fontFamily: 'Microsoft YaHei, sans-serif', fontStyle: 'bold', stroke: '#2c1900', strokeThickness: 4 }).setOrigin(0.5).setDepth(33);
    const hpText = this.add.text(x, y - 35, '', { color: '#fef08a', fontSize: '10px', fontFamily: 'Consolas, monospace', fontStyle: 'bold', stroke: '#100a14', strokeThickness: 3 }).setOrigin(0.5).setDepth(33);
    const bars = this.add.graphics().setDepth(32);
    const goblin: MonsterActor = { def: { ...base, id: 'treasure-goblin-' + Date.now(), name: '宝藏哥布林', kind: 'elite', maxHp, attack: 1 }, sprite, label, hpText, bars, x, y, hp: maxHp, attackTimer: 99, specialTimer: 99, affixTimer: 99, affixIndex: 0, shieldUntil: 0, regenTimer: 0, grievousWounds: 0, isGoblin: true, escapeTimer: 10, alive: true };
    sprite.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      if (!goblin.alive) return;
      this.focusedMonsterId = goblin.def.id;
      this.spawnDamageNumber(goblin.x, goblin.y - 62, '🎯 集火拦截哥布林！', '#fde047');
    });
    this.monsters.push(goblin);
    this.drawMonsterBar(goblin);
    const alert = this.add.text(WORLD_WIDTH / 2, 114, '💰 宝藏哥布林入侵！点击集火 10 秒内拦截！', { color: '#fef08a', fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '18px', fontStyle: 'bold', stroke: '#422006', strokeThickness: 5, backgroundColor: '#1a1106dd', padding: { x: 12, y: 5 } }).setOrigin(0.5).setDepth(110);
    this.tweens.add({ targets: alert, alpha: 0, y: 92, delay: 2200, duration: 600, onComplete: () => alert.destroy() });
  }
  private maybeSpawnShrine(): void {
    const blessings = aggregateBlessings(useGameStore.getState().activeBlessings);
    if (Math.random() > Math.min(0.85, 0.45 * blessings.eventRateMultiplier)) return;
    const types: ShrineType[] = ['frenzy', 'conduit', 'invuln'];
    const type = types[Math.floor(Math.random() * types.length)];
    const def = SHRINE_DEFS[type];
    const x = 440 + Math.random() * 240;
    const y = 175 + Math.random() * 190;
    const pillar = this.add.graphics();
    pillar.fillStyle(def.tint, 0.16).fillCircle(0, 0, 34).lineStyle(2.5, def.tint, 0.9).strokeCircle(0, 0, 22).fillStyle(def.tint, 0.85).fillRect(-6, -18, 12, 32);
    const title = this.add.text(0, -34, `✦ ${def.name}`, { color: def.color, fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '12px', fontStyle: 'bold', stroke: '#0c0a12', strokeThickness: 4 }).setOrigin(0.5);
    const hint = this.add.text(0, 26, '点击激活', { color: '#fef3c7', fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '10px', backgroundColor: '#100c18cc', padding: { x: 5, y: 2 } }).setOrigin(0.5);
    const container = this.add.container(x, y, [pillar, title, hint]).setDepth(36).setSize(68, 78).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: container, y: y - 6, duration: 750, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const activate = (): void => {
      if (!container.scene) return;
      useGameStore.getState().activateShrine(type);
      this.spawnEffect(type === 'conduit' ? 'lightning/lightning-strike' : 'holy/sunburst', x, y, def.tint, 3.2);
      this.spawnDamageNumber(x, y - 44, `▲ 激活 ${def.name}！`, def.color);
      container.destroy();
      if (this.shrineContainer === container) this.shrineContainer = undefined;
    };
    container.on('pointerdown', activate);
    this.time.delayedCall(4500, () => {
      if (container.scene && this.shrineContainer === container) activate();
    });
    this.shrineContainer = container;
  }
  private updateShrineConduit(dt: number): void {
    const shrine = useGameStore.getState().activeShrine;
    if (!shrine || shrine.type !== 'conduit' || shrine.expiresAt <= Date.now()) return;
    this.conduitTickTimer -= dt;
    if (this.conduitTickTimer > 0) return;
    this.conduitTickTimer = 0.8;
    const avgDmg = Math.round(Object.values(useGameStore.getState().party).reduce((s, h) => s + h.stats.damage, 0) / 5 * 1.35);
    this.monsters.filter((m) => m.alive).forEach((m) => {
      this.spawnEffect('lightning/lightning-strike', m.x, m.y, 0x38bdf8, 2.5);
      this.applyMonsterDamage(m, avgDmg, true, 'lightning', 'laopeng');
    });
  }
  private updateFocusReticle(): void {
    if (!this.focusReticle) this.focusReticle = this.add.graphics().setDepth(34);
    this.focusReticle.clear();
    if (!this.focusedMonsterId) return;
    const target = this.monsters.find((m) => m.alive && m.def.id === this.focusedMonsterId);
    if (!target) { this.focusedMonsterId = undefined; return; }
    const pulse = 24 + Math.sin(this.time.now / 120) * 4;
    this.focusReticle.lineStyle(2.5, 0xfb7185, 0.95).strokeCircle(target.x, target.y, pulse).lineBetween(target.x - pulse - 6, target.y, target.x - pulse + 4, target.y).lineBetween(target.x + pulse - 4, target.y, target.x + pulse + 6, target.y);
  }
  private closestMonster(x: number, y: number): MonsterActor | undefined { const focused = this.focusedMonsterId ? this.monsters.find((m) => m.alive && m.def.id === this.focusedMonsterId) : undefined; if (focused) return focused; return this.monsters.filter((monster) => monster.alive).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; }
  private lowestHealthHero(): HeroActor { return this.heroes.slice().sort((a, b) => { const party = useGameStore.getState().party; return party[a.heroId].hp / party[a.heroId].maxHp - party[b.heroId].hp / party[b.heroId].maxHp; })[0]; }
  private addCombatLog(kind: 'damage' | 'heal' | 'loot' | 'level-up' | 'stage' | 'system', message: string): void { useGameStore.getState().addCombatLog({ kind, message }); }
  private bindUltimateKeys(): void { const keyboard = this.input.keyboard; if (!keyboard) return; keyboard.on('keydown-ONE', () => useGameStore.getState().castUltimate('yanxiong')); keyboard.on('keydown-TWO', () => useGameStore.getState().castUltimate('laopeng')); keyboard.on('keydown-THREE', () => useGameStore.getState().castUltimate('laosi')); keyboard.on('keydown-FOUR', () => useGameStore.getState().castUltimate('xiaoshuo')); keyboard.on('keydown-FIVE', () => useGameStore.getState().castUltimate('wangmengxin')); }
}
