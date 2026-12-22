import Phaser from 'phaser';
import { HEROES, HERO_BY_ID } from '@/data/heroes';
import { createGreaterRift, getStageById } from '@/data/stages';
import { ELITE_AFFIXES, MONSTER_BY_ID, MONSTERS, getElementTint, scaleMonster } from '@/data/monsters';
import { calculateBasicDamage, calculateHealing, calculateIncomingDamage, calculateHolyOverflowSmite, calculateTransformedSkillDamage } from '@/engine/combatMath';
import { rollLootDrop } from '@/engine/loot';
import { getEffectiveSetPieceCount } from '@/engine/stats';
import { playSound } from '@/engine/audio';
import { saveToStorage } from '@/engine/save';
import { SET_BY_ID } from '@/data/sets';
import { customAssetPath, customHeroKey, customMonsterFile, preloadCustomSprite, preloadTinyDungeon } from '@/engine/sprites/spriteAtlas';
import { PixelFxRenderer } from '@/engine/vfx/pixelFx';
import { useGameStore } from '@/store/gameStore';
import type { HeroId, MonsterDef, SkillDef } from '@/types/game';

interface HeroActor { heroId: HeroId; sprite: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text; bars: Phaser.GameObjects.Graphics; x: number; y: number; attackTimer: number; skillTimer: number; skillIndex: number; reviveTimer: number; }
interface MonsterActor { def: MonsterDef; sprite: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text; bars: Phaser.GameObjects.Graphics; x: number; y: number; hp: number; attackTimer: number; alive: boolean; }

const WORLD_WIDTH = 1120;
const WORLD_HEIGHT = 560;
const HERO_POSITIONS: Array<[number, number]> = [[180, 340], [270, 410], [380, 360], [490, 420], [600, 350]];
const elementColors: Record<string, string> = { physical: '#f7e7ce', fire: '#ff8a32', ice: '#8bd7ff', lightning: '#fff38a', holy: '#fff3aa', arcane: '#d5a8ff', shadow: '#b8a4ff', nature: '#8df4aa' };

export class BattleScene extends Phaser.Scene {
  private heroes: HeroActor[] = [];
  private monsters: MonsterActor[] = [];
  private vfx!: PixelFxRenderer;
  private waveIndex = 0;
  private waveTransitioning = false;
  private riftElapsed = 0;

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
    this.bindUltimateKeys();
    useGameStore.getState().registerEngine({ onUltimate: (heroId) => this.castUltimate(heroId), onStageChange: () => this.restartBattle() });
    this.restartBattle();
  }

  public update(_time: number, delta: number): void {
    const state = useGameStore.getState();
    const dt = Math.min(0.08, delta / 1000) * state.gameSpeed;
    if (state.inRift) { this.riftElapsed += dt; state.setRiftTimeLeft(180 - this.riftElapsed); if (this.riftElapsed >= 180) { this.addCombatLog('stage', '秘境时限已到，队伍返回营地。'); state.setRiftMode(false); } }
    this.vfx.update(dt);
    this.updateHeroes(dt);
    this.updateMonsters(dt);
    this.refreshHeroHud();
    if (!this.waveTransitioning && this.monsters.length > 0 && this.monsters.every((monster) => !monster.alive)) this.finishWave();
  }

  public shutdown(): void { this.vfx?.destroy(); useGameStore.getState().registerEngine({}); }

  private drawArena(): void {
    const background = this.add.graphics().setDepth(-100);
    background.fillStyle(0x090d16, 1).fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    background.fillStyle(0x151b2b, 1).fillRoundedRect(32, 82, WORLD_WIDTH - 64, 416, 12);
    background.lineStyle(2, 0x423b52, 0.85).strokeRoundedRect(32, 82, WORLD_WIDTH - 64, 416, 12);
    const initialTheme = useGameStore.getState().inRift ? 'abyss' : getStageById(useGameStore.getState().currentStageId).theme;
    for (let row = 0; row < 13; row += 1) for (let column = 0; column < 35; column += 1) this.add.image(column * 32 + 16, row * 32 + 16, 'custom-floor-' + (initialTheme === 'rift' ? 'abyss' : initialTheme)).setAlpha(0.7).setDepth(-90);
    const banner = this.add.text(56, 32, '五雄暗黑纪元  ·  半自动远征', { color: '#f1c875', fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '20px', fontStyle: 'bold' }).setDepth(20);
    banner.setShadow(2, 2, '#000000', 4, true, true);
    this.add.text(56, 58, '自动推进 · 手动终极 · PixelFX 战斗演出', { color: '#8d98ad', fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '12px' }).setDepth(20);
  }

  private createHeroes(): void {
    this.heroes = HEROES.map((hero, index) => {
      const [x, y] = HERO_POSITIONS[index];
      const sprite = this.add.sprite(x, y, customHeroKey(hero.id)).setScale(2.5).setDepth(30);
      this.anims.create({ key: customHeroKey(hero.id) + '-idle', frames: this.anims.generateFrameNumbers(customHeroKey(hero.id), { start: 0, end: 1 }), frameRate: 2, repeat: -1 });
      this.anims.create({ key: customHeroKey(hero.id) + '-attack', frames: this.anims.generateFrameNumbers(customHeroKey(hero.id), { start: 2, end: 3 }), frameRate: 10, repeat: 0 });
      sprite.play(customHeroKey(hero.id) + '-idle');
      const label = this.add.text(x, y + 34, hero.name, { color: hero.color, fontSize: '13px', fontFamily: 'Microsoft YaHei, sans-serif', fontStyle: 'bold', align: 'center' }).setOrigin(0.5).setDepth(31);
      const bars = this.add.graphics().setDepth(31);
      return { heroId: hero.id, sprite, label, bars, x, y, attackTimer: index * 0.25, skillTimer: 1.2 + index * 0.4, skillIndex: 0, reviveTimer: 0 };
    });
  }

  private restartBattle(): void {
    this.monsters.forEach((monster) => { monster.sprite.destroy(); monster.label.destroy(); monster.bars.destroy(); });
    this.monsters = [];
    this.waveIndex = 0;
    this.waveTransitioning = false;
    if (useGameStore.getState().inRift) this.riftElapsed = 0;
    const theme = this.currentStage().theme; this.children.list.filter((entry): entry is Phaser.GameObjects.Image => entry instanceof Phaser.GameObjects.Image && entry.depth === -90).forEach((tile) => tile.setTexture('custom-floor-' + (theme === 'rift' ? 'abyss' : theme)));
    this.heroes.forEach((actor) => { const runtime = useGameStore.getState().party[actor.heroId]; actor.attackTimer = 0.2; actor.skillTimer = 1; actor.skillIndex = 0; actor.reviveTimer = 0; actor.sprite.setAlpha(1); useGameStore.getState().updateHero(actor.heroId, { hp: runtime.maxHp, mp: runtime.maxMp, alive: true }); });
    this.spawnWave();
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
      const def = scaleMonster(base, stage.level, useGameStore.getState().inRift ? useGameStore.getState().riftFloor : 0);
      if (def.kind === 'rift-guardian' && useGameStore.getState().inRift) { useGameStore.setState({ guardianSpawned: true }); const banner = this.add.text(WORLD_WIDTH / 2, 92, '秘境守卫降临！', { color: '#ffd166', fontFamily: 'Microsoft YaHei, sans-serif', fontSize: '30px', fontStyle: 'bold', stroke: '#391a12', strokeThickness: 7 }).setOrigin(0.5).setDepth(100); this.cameras.main.shake(600, 0.018); this.tweens.add({ targets: banner, alpha: 0, y: 66, delay: 1700, duration: 700, onComplete: () => banner.destroy() }); }
      const x = 820 + index * 74;
      const y = 250 + (index % 3) * 72;
      const file = customMonsterFile(base.id); const sprite = this.add.sprite(x, y, 'custom-monster-' + file).setScale(def.isBoss ? 1.45 : 2.2).setTint(getElementTint(def.element)).setDepth(28);
      const animationKey = 'custom-monster-idle-' + file;
      if (!this.anims.exists(animationKey)) this.anims.create({ key: animationKey, frames: this.anims.generateFrameNumbers('custom-monster-' + file, { start: 0, end: 1 }), frameRate: 2, repeat: -1 });
      sprite.play(animationKey);
      if (def.kind === 'champion' || def.kind === 'elite' || def.isBoss) sprite.setTint(def.isBoss || def.kind === 'elite' ? 0xffd48a : 0x9dcaff);
      const labelColor = def.isBoss ? '#ffc857' : def.kind === 'elite' ? '#ffd166' : def.kind === 'champion' ? '#79b8ff' : '#c6cbd6';
      const affixText = def.eliteAffixes?.map((affix) => ELITE_AFFIXES[affix].name).join('·');
      const label = this.add.text(x, y - 40, def.name + (affixText ? '  ◆' + affixText : ''), { color: labelColor, fontSize: def.isBoss ? '15px' : '11px', fontFamily: 'Microsoft YaHei, sans-serif', fontStyle: 'bold', align: 'center' }).setOrigin(0.5).setDepth(31);
      const bars = this.add.graphics().setDepth(31);
      this.monsters.push({ def: { ...def, id: def.id + '-' + this.waveIndex + '-' + index }, sprite, label, bars, x, y, hp: def.maxHp, attackTimer: 0.8 + index * 0.2, alive: true });
      this.drawMonsterBar(this.monsters[this.monsters.length - 1]);
    }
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
        actor.sprite.setPosition(actor.x, actor.y); actor.label.setPosition(actor.x, actor.y + 34);
      }
      actor.attackTimer -= dt; actor.skillTimer -= dt;
      if (actor.attackTimer <= 0 && target) { actor.attackTimer = 1 / Math.max(0.25, runtime.stats.attackSpeed); this.executeHeroAttack(actor, target); }
      if (state.autoUlt && runtime.ultimateEnergy >= 100) useGameStore.getState().castUltimate(actor.heroId);
    });
  }

  private executeHeroAttack(actor: HeroActor, target: MonsterActor): void {
    const runtime = useGameStore.getState().party[actor.heroId];
    actor.sprite.play(customHeroKey(actor.heroId) + '-attack', true);
    actor.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => actor.sprite.play(customHeroKey(actor.heroId) + '-idle', true));
    const config = HERO_BY_ID[actor.heroId];
    const useSkill = actor.skillTimer <= 0;
    const skill = useSkill ? config.skills[actor.skillIndex % 3] : undefined;
    if (useSkill && skill) { playSound('magic'); actor.skillIndex += 1; actor.skillTimer = skill.cooldown * (1 - runtime.stats.cooldownReduction); this.executeSkill(actor.heroId, skill, target); }
    else { const result = calculateBasicDamage(runtime.stats, target.def, config.element); this.applyMonsterDamage(target, result.amount, result.critical, config.element); this.spawnEffect('impacts/hit-spark', target.x, target.y, getElementTint(config.element)); playSound(result.critical ? 'crit' : 'melee'); }
    useGameStore.getState().updateHero(actor.heroId, { ultimateEnergy: Math.min(100, runtime.ultimateEnergy + (useSkill ? 10 : 6)), mp: Math.max(0, runtime.mp - (skill?.resourceCost ?? 0)) });
  }

  private executeSkill(heroId: HeroId, skill: SkillDef, target: MonsterActor): void {
    const runtime = useGameStore.getState().party[heroId];
    const equipment = Object.values(useGameStore.getState().equipped[heroId]).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
    const pieces = getEffectiveSetPieceCount(equipment, HERO_BY_ID[heroId].setId);
    if (skill.targetMode === 'ally' || skill.targetMode === 'all-allies') {
      const recipients = skill.targetMode === 'ally' ? [this.lowestHealthHero()] : this.heroes;
      recipients.forEach((recipient) => {
        const current = useGameStore.getState().party[recipient.heroId];
        const healing = calculateHealing(runtime.stats, current.hp, current.maxHp, skill.healingMultiplier ?? 1);
        useGameStore.getState().updateHero(recipient.heroId, { hp: Math.min(current.maxHp, current.hp + healing.amount) });
        if (healing.amount > 0) this.spawnDamageNumber(recipient.x, recipient.y - 42, '+' + healing.amount, '#75e39c');
        if (heroId === 'xiaoshuo' && pieces >= 6 && healing.overflow > 0) {
          const victim = this.closestMonster(recipient.x, recipient.y);
          if (victim) { const smite = calculateHolyOverflowSmite(runtime.stats, healing.overflow, victim.def); this.applyMonsterDamage(victim, smite.amount, smite.critical, 'holy'); this.spawnEffect('holy/holy-smite', victim.x, victim.y, 0xfff3aa, 1.1); }
        }
      });
      this.spawnEffect(skill.effectId, this.heroes.find((entry) => entry.heroId === heroId)?.x ?? 300, 360, getElementTint(skill.element));
      return;
    }
    const targets = skill.targetMode === 'all-enemies' ? this.monsters.filter((entry) => entry.alive) : skill.targetMode === 'area-enemy' ? this.monsters.filter((entry) => entry.alive && Math.hypot(entry.x - target.x, entry.y - target.y) <= (skill.radius ?? 90)) : [target];
    targets.forEach((entry) => { const result = calculateTransformedSkillDamage(heroId, equipment, runtime.stats, entry.def, skill); this.applyMonsterDamage(entry, result.amount, result.critical, skill.element); });
    this.spawnEffect(skill.effectId, target.x, target.y, getElementTint(skill.element));
    if (heroId === 'yanxiong' && pieces >= 6) { for (let wave = 0; wave < 3; wave += 1) this.spawnEffect('moves/earth-stomp', target.x + wave * 38 - 38, target.y, 0xd99a58, 0.9); this.spawnEffect('summon/summon-rise', target.x, target.y - 36, 0xd99a58, 0.8); }
    if (heroId === 'laopeng' && pieces >= 6) for (let meteor = 0; meteor < 5; meteor += 1) this.spawnEffect('fire/meteor', 720 + Math.random() * 300, 160 + Math.random() * 260, 0xff8a32, 0.7);
    if (heroId === 'laosi' && pieces >= 6) { this.spawnEffect('shadow/shadow-tendrils', target.x - 30, target.y, 0x9b8afb, 0.8); this.spawnEffect('projectiles/homing-missile', target.x + 20, target.y - 20, 0x64c6b2, 0.8); }
    if (heroId === 'xiaoshuo' && pieces >= 6) this.spawnEffect('holy/holy-smite', target.x, target.y, 0xfff3aa, 1.1);
  }

  private castUltimate(heroId: HeroId): void {
    const config = HERO_BY_ID[heroId]; const skill = config.skills[3]; const runtime = useGameStore.getState().party[heroId];
    const target = this.closestMonster(500, 350); if (!target && skill.targetMode !== 'all-allies') return;
    if (skill.targetMode === 'all-allies') this.heroes.forEach((actor) => { const current = useGameStore.getState().party[actor.heroId]; useGameStore.getState().updateHero(actor.heroId, { hp: current.maxHp, alive: true }); });
    else this.monsters.filter((entry) => entry.alive).forEach((entry) => { const equipment = Object.values(useGameStore.getState().equipped[heroId]).filter((item): item is NonNullable<typeof item> => Boolean(item)); const result = calculateTransformedSkillDamage(heroId, equipment, runtime.stats, entry.def, skill, () => 0.01); this.applyMonsterDamage(entry, result.amount, true, skill.element); });
    this.spawnEffect(skill.effectId, target?.x ?? 460, target?.y ?? 330, getElementTint(skill.element), 1.2);
    this.cameras.main.shake(260, 0.012); this.addCombatLog('damage', config.name + ' 释放「' + skill.name + '」，战场被像素特效撕裂！');
    if (heroId === 'yanxiong') { for (let wave = 0; wave < 3; wave += 1) this.spawnEffect('moves/earth-stomp', 700 + wave * 74, 300 + (wave % 2) * 70, 0xd99a58, 1.1); this.spawnEffect('summon/summon-rise', target?.x ?? 760, target?.y ?? 330, 0xd99a58, 1.15); }
    if (heroId === 'laopeng') for (let meteor = 0; meteor < 8; meteor += 1) this.spawnEffect('fire/meteor', 700 + Math.random() * 340, 140 + Math.random() * 300, 0xff8a32, 0.85);
    if (heroId === 'laosi') { const turret = this.add.image((target?.x ?? 780) - 42, (target?.y ?? 330) - 22, 'custom-summon-turret').setScale(2).setDepth(29); this.tweens.add({ targets: turret, y: turret.y - 10, alpha: 0, duration: 1800, onComplete: () => turret.destroy() }); this.spawnEffect('shadow/shadow-tendrils', target?.x ?? 780, target?.y ?? 330, 0x9b8afb, 1.2); for (let arrow = 0; arrow < 6; arrow += 1) this.spawnEffect('projectiles/homing-missile', 700 + Math.random() * 320, 160 + Math.random() * 270, 0x64c6b2, 0.7); }
    if (heroId === 'xiaoshuo') for (const monster of this.monsters.filter((entry) => entry.alive)) this.spawnEffect('holy/holy-smite', monster.x, monster.y, 0xfff3aa, 0.9);
    if (heroId === 'wangmengxin') { const slime = this.add.image(650, 220, 'custom-summon-slime').setScale(2.3).setDepth(29); this.tweens.add({ targets: slime, y: slime.y - 18, alpha: 0, duration: 2200, onComplete: () => slime.destroy() }); }
    if (heroId === 'wangmengxin') for (const other of HEROES.filter((entry) => entry.id !== heroId)) { this.spawnEffect(other.skills[3].effectId, 400 + Math.random() * 300, 260 + Math.random() * 120, getElementTint(other.element), 0.65); this.addCombatLog('system', '萌新镜像同步释放：' + other.skills[3].name); }
  }

  private updateMonsters(dt: number): void {
    const state = useGameStore.getState();
    this.monsters.forEach((monster) => {
      if (!monster.alive) return;
      const tank = this.heroes[0]; const distance = Math.hypot(monster.x - tank.x, monster.y - tank.y);
      if (distance > 150) { monster.x -= Math.min(monster.def.moveSpeed * dt, distance - 150); monster.sprite.setPosition(monster.x, monster.y); monster.label.setPosition(monster.x, monster.y - 40); }
      monster.attackTimer -= dt;
      if (monster.attackTimer <= 0 && distance <= 190) { monster.attackTimer = 1 / monster.def.attackSpeed; const target = this.heroes[Math.floor(Math.random() * this.heroes.length)]; const runtime = state.party[target.heroId]; if (!runtime.alive) return; const damage = calculateIncomingDamage(monster.def.attack, runtime.stats, monster.def.element); const hp = Math.max(0, runtime.hp - damage); useGameStore.getState().updateHero(target.heroId, { hp, alive: hp > 0 }); this.spawnDamageNumber(target.x, target.y - 40, '-' + damage, '#ff8e8e'); this.spawnEffect('impacts/hit-flash', target.x, target.y, 0xff6d6d); if (hp <= 0) this.addCombatLog('damage', HERO_BY_ID[target.heroId].name + ' 被击倒，稍后会重新加入战斗。'); }
    });
  }

  private applyMonsterDamage(monster: MonsterActor, amount: number, critical: boolean, element: string): void {
    if (!monster.alive) return; monster.hp = Math.max(0, monster.hp - amount); this.drawMonsterBar(monster); this.spawnDamageNumber(monster.x, monster.y - 48, String(amount), critical ? '#ffe66d' : (elementColors[element] ?? '#ffffff')); if (critical) this.spawnEffect('impacts/crit-hit', monster.x, monster.y, 0xffe66d); if (monster.hp <= 0) { monster.alive = false; monster.sprite.setTint(0x4b5268); monster.sprite.setAlpha(0.45); monster.label.setText(monster.def.name + ' · 已击败'); monster.bars.clear(); this.spawnEffect(monster.def.isBoss ? 'explosions/big-explosion' : 'spawn/shatter-death', monster.x, monster.y, getElementTint(monster.def.element)); this.heroes.forEach((actor) => useGameStore.getState().gainXp(actor.heroId, monster.def.isBoss ? 120 : 24)); if (monster.def.isBoss) { this.cameras.main.shake(420, 0.016); this.spawnLoot(monster.x, monster.y); } }
  }

  private finishWave(): void {
    this.waveTransitioning = true; const stage = this.currentStage(); const state = useGameStore.getState(); state.setRiftProgress(Math.round(((this.waveIndex + 1) / stage.waves) * 100));
    this.time.delayedCall(700, () => { if (state.inRift && !state.guardianSpawned && this.waveIndex + 1 >= stage.waves - 1) { this.waveIndex += 1; this.waveTransitioning = false; this.spawnWave(); } else if (this.waveIndex + 1 < stage.waves) { this.waveIndex += 1; this.waveTransitioning = false; this.spawnWave(); } else { this.finishStage(); } });
  }

  private finishStage(): void {
    const stage = this.currentStage(); const state = useGameStore.getState(); state.addGold(stage.rewardGold); state.addSouls(stage.rewardSouls); if (typeof localStorage !== 'undefined') saveToStorage(state.exportSave()); state.setRiftProgress(100); this.addCombatLog('stage', stage.name + ' 清理完成，获得 ' + stage.rewardGold + ' 金币与 ' + stage.rewardSouls + ' 遗忘之魂。');
    if (state.inRift) { state.clearRift(180 - state.riftTimeLeft); state.setRiftMode(true); this.time.delayedCall(1200, () => this.restartBattle()); } else { this.time.delayedCall(1500, () => this.restartBattle()); }
  }

  private spawnLoot(x: number, y: number): void { const state = useGameStore.getState(); const stage = this.currentStage(); let riftLootIndex = 0; const drop = (): void => { const rolled = rollLootDrop(stage.isRift ? 'rift-guardian' : 'boss', stage.level, 25, state.party.yanxiong.stats.primaryAttribute); const setDef = SET_BY_ID[HERO_BY_ID.yanxiong.setId]; const item = stage.isRift ? riftLootIndex++ === 1 ? { ...rolled, rarity: 'set' as const, setId: setDef.id, setName: setDef.name, name: setDef.pieces[riftLootIndex % setDef.pieces.length], beam: 'set' as const } : { ...rolled, rarity: 'legendary' as const, beam: 'legendary' as const } : rolled; state.addItem(item); const color = item.beam === 'primal' ? 0xdc2626 : item.beam === 'set' ? 0x65d98a : 0xff9d4d; const palette = item.beam === 'primal' ? ['#450a0a', '#dc2626', '#fecaca'] : item.beam === 'set' ? ['#064e3b', '#65d98a', '#d1fae5'] : ['#7c2d12', '#ff9d4d', '#ffedd5']; this.spawnEffect('pickups/loot-beam', x + Math.random() * 70 - 35, y, color, 1.15, { palette }); this.addCombatLog('loot', '首领掉落：' + item.name + '，已进入背包。'); }; drop(); if (stage.isRift) { drop(); drop(); playSound('drop'); } }
  private spawnEffect(effectId: string, x: number, y: number, tint: number, scale = 1, extra: Record<string, unknown> = {}): void { this.vfx.spawn(effectId, x, y, { tint, scale, seed: Math.floor(Date.now() % 10000), ...extra }); }
  private spawnDamageNumber(x: number, y: number, value: string, color: string): void { const text = this.add.text(x, y, value, { color, fontFamily: 'Microsoft YaHei, sans-serif', fontSize: value.startsWith('+') ? '14px' : '15px', fontStyle: 'bold', stroke: '#180f22', strokeThickness: 3 }).setOrigin(0.5).setDepth(60); this.tweens.add({ targets: text, y: y - 28, alpha: 0, duration: 760, ease: 'Cubic.easeOut', onComplete: () => text.destroy() }); }
  private drawMonsterBar(monster: MonsterActor): void { monster.bars.clear(); const width = monster.def.isBoss ? 150 : 84; const ratio = Math.max(0, monster.hp / monster.def.maxHp); monster.bars.fillStyle(0x241c2e, 0.9).fillRect(monster.x - width / 2, monster.y - 31, width, 6); monster.bars.fillStyle(monster.def.isBoss ? 0xffbd5c : monster.def.kind === 'elite' ? 0x71b8ff : 0xe26969, 1).fillRect(monster.x - width / 2, monster.y - 31, width * ratio, 6); }
  private refreshHeroHud(): void { this.heroes.forEach((actor) => { const runtime = useGameStore.getState().party[actor.heroId]; actor.bars.clear(); actor.bars.fillStyle(0x241c2e, 0.95).fillRect(actor.x - 27, actor.y - 32, 54, 5).fillStyle(0x5fe18d, 1).fillRect(actor.x - 27, actor.y - 32, 54 * Math.max(0, runtime.hp / runtime.maxHp), 5).fillStyle(0x241c2e, 0.95).fillRect(actor.x - 27, actor.y - 25, 54, 4).fillStyle(0xf1c875, 1).fillRect(actor.x - 27, actor.y - 25, 54 * (runtime.ultimateEnergy / 100), 4); }); }
  private closestMonster(x: number, y: number): MonsterActor | undefined { return this.monsters.filter((monster) => monster.alive).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; }
  private lowestHealthHero(): HeroActor { return this.heroes.slice().sort((a, b) => { const party = useGameStore.getState().party; return party[a.heroId].hp / party[a.heroId].maxHp - party[b.heroId].hp / party[b.heroId].maxHp; })[0]; }
  private addCombatLog(kind: 'damage' | 'heal' | 'loot' | 'level-up' | 'stage' | 'system', message: string): void { useGameStore.getState().addCombatLog({ kind, message }); }
  private bindUltimateKeys(): void { const keyboard = this.input.keyboard; if (!keyboard) return; keyboard.on('keydown-ONE', () => useGameStore.getState().castUltimate('yanxiong')); keyboard.on('keydown-TWO', () => useGameStore.getState().castUltimate('laopeng')); keyboard.on('keydown-THREE', () => useGameStore.getState().castUltimate('laosi')); keyboard.on('keydown-FOUR', () => useGameStore.getState().castUltimate('xiaoshuo')); keyboard.on('keydown-FIVE', () => useGameStore.getState().castUltimate('wangmengxin')); }
}
