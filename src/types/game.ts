export const HERO_IDS = [
  'yanxiong',
  'laopeng',
  'laosi',
  'xiaoshuo',
  'wangmengxin',
] as const;

export type HeroId = (typeof HERO_IDS)[number];
export type ElementType = 'physical' | 'fire' | 'ice' | 'lightning' | 'holy' | 'arcane' | 'shadow' | 'nature';
export type PrimaryAttribute = 'strength' | 'dexterity' | 'intelligence';
export type HeroRole = 'tank' | 'mage' | 'ranger' | 'support' | 'summoner';
export type SkillTargetMode = 'single-enemy' | 'area-enemy' | 'all-enemies' | 'ally' | 'all-allies' | 'self';

export interface BaseStats {
  strength: number;
  dexterity: number;
  intelligence: number;
  vitality: number;
}

export interface StatGrowth {
  strength: number;
  dexterity: number;
  intelligence: number;
  vitality: number;
}

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  element: ElementType;
  targetMode: SkillTargetMode;
  coefficient: number;
  cooldown: number;
  resourceCost: number;
  effectId: string;
  radius?: number;
  healingMultiplier?: number;
  shieldMultiplier?: number;
  isUltimate?: boolean;
  setProc?: string;
}

export interface SetBonus {
  pieces: 2 | 4 | 6;
  description: string;
  damageMultiplier?: number;
  damageReduction?: number;
  attackSpeedMultiplier?: number;
  cooldownReduction?: number;
  skillTransform?: string;
}

export type SetId = 'earthshaker-bear' | 'starfall-arcana' | 'phantom-volley' | 'dawn-judgment' | 'rookie-ascension';

export interface SetDefinition {
  id: SetId;
  name: string;
  heroId: HeroId;
  color: string;
  bonuses: SetBonus[];
  legendaryPower: string;
}

export interface HeroConfig {
  id: HeroId;
  name: string;
  title: string;
  role: HeroRole;
  primaryAttribute: PrimaryAttribute;
  element: ElementType;
  color: string;
  spriteIndex: number;
  baseStats: BaseStats;
  growth: StatGrowth;
  skills: [SkillDef, SkillDef, SkillDef, SkillDef];
  setId: SetId;
}

export interface CombatStats {
  level: number;
  primaryAttribute: PrimaryAttribute;
  damage: number;
  maxHp: number;
  maxMp: number;
  armor: number;
  allResist: number;
  attackSpeed: number;
  moveSpeed: number;
  critChance: number;
  critDamage: number;
  cooldownReduction: number;
  lifeOnHit: number;
  damageReduction: number;
  elementalBonus: Partial<Record<ElementType, number>>;
  setDamageMultiplier: number;
  setAttackSpeedMultiplier: number;
}

export interface HeroRuntime {
  id: HeroId;
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  ultimateEnergy: number;
  alive: boolean;
  dps: number;
  stats: CombatStats;
}

export type MonsterKind = 'normal' | 'champion' | 'elite' | 'boss' | 'rift-guardian';
export type EliteAffix = 'molten' | 'frozen' | 'arcane' | 'vampiric' | 'fast' | 'shielding';

export interface MonsterDef {
  id: string;
  name: string;
  kind: MonsterKind;
  element: ElementType;
  spriteIndex: number;
  level: number;
  maxHp: number;
  attack: number;
  armor: number;
  allResist: number;
  attackSpeed: number;
  moveSpeed: number;
  eliteAffixes?: EliteAffix[];
  isBoss?: boolean;
  description: string;
}

export interface StageDef {
  id: string;
  chapterId: string;
  chapterName: string;
  stageNumber: number;
  name: string;
  theme: 'forest' | 'crypt' | 'magma' | 'abyss' | 'rift';
  level: number;
  waves: number;
  monsterPool: string[];
  bossId?: string;
  eliteChance: number;
  rewardGold: number;
  rewardSouls: number;
  isBossStage?: boolean;
  isRift?: boolean;
}

export type EquipSlot =
  | 'head'
  | 'shoulders'
  | 'chest'
  | 'gloves'
  | 'bracers'
  | 'belt'
  | 'pants'
  | 'boots'
  | 'amulet'
  | 'ring1'
  | 'ring2'
  | 'weapon';

export type ItemRarity = 'common' | 'magic' | 'rare' | 'legendary' | 'set' | 'ancient' | 'primal';
export type AffixKind = 'primary' | 'secondary';

export interface Affix {
  id: string;
  name: string;
  kind: AffixKind;
  value: number;
  unit: string;
  description: string;
}

export interface EquipmentItem {
  id: string;
  name: string;
  rarity: ItemRarity;
  slot: EquipSlot;
  level: number;
  icon: string;
  affixes: Affix[];
  setId?: SetId;
  setName?: string;
  legendaryPower?: string;
  ancient?: boolean;
  primal?: boolean;
}

export interface CombatLogEntry {
  id: string;
  at: number;
  kind: 'damage' | 'heal' | 'loot' | 'level-up' | 'stage' | 'system';
  message: string;
  heroId?: HeroId;
  amount?: number;
}

export type GamePanel = 'heroes' | 'inventory' | 'mystic' | 'sets';
export type GameSpeed = 1 | 2;

export interface SaveData {
  version: number;
  savedAt: number;
  party: Record<HeroId, HeroRuntime>;
  bag: EquipmentItem[];
  equipped: Record<HeroId, Partial<Record<EquipSlot, EquipmentItem>>>;
  currentChapter: string;
  currentStageId: string;
  riftFloor: number;
  gold: number;
  forgottenSouls: number;
}
