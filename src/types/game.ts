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
export type AutoSkillStrategy = 'balanced' | 'burst' | 'support';

export interface PetAura {
  magicFind: number;
  goldFind: number;
  critDamage: number;
  comboChance: number;
  extraHitChance: number;
  triumphHeal: number;
  healReduction: number;
}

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
  id?: string;
  description: string;
  damageMultiplier?: number;
  damageReduction?: number;
  attackSpeedMultiplier?: number;
  cooldownReduction?: number;
  skillTransform?: string;
  effectId?: string;
}

export type SetId = 'earthshaker-bear' | 'starfall-arcana' | 'phantom-volley' | 'dawn-judgment' | 'rookie-ascension';

export interface SetDefinition {
  id: SetId;
  name: string;
  heroId: HeroId;
  color: string;
  bonuses: SetBonus[];
  legendaryPower: string;
  pieces: string[];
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
  setPieces: number;
  activeSetBonuses: SetBonus[];
  shield: number;
  paragonLevel: number;
  ultimateDamageMultiplier?: number;
  extraHits: number;
  extraHitChance: number;
  comboChance: number;
  healReduction: number;
  triumphHeal: number;
  aggroBonus: number;
  magicFind: number;
  goldFind: number;
}

export interface ActiveBuff {
  id: string;
  label: string;
  color: string;
  expiresAt: number;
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
  activeBuffs?: ActiveBuff[];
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
  regenPerSecond?: number;
  mutantPetId?: string;
  isMutantPet?: boolean;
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
  isSpecial?: boolean;
  specialTag?: string;
  exclusiveUniqueIds?: string[];
  goldMultiplier?: number;
  materialsMultiplier?: number;
  dropMultiplier?: number;
  primalBonus?: number;
  arenaTint?: number;
}

export type EquipSlot =
  | 'helm'
  | 'shoulders'
  | 'chest'
  | 'gloves'
  | 'belt'
  | 'pants'
  | 'boots'
  | 'weapon'
  | 'offhand'
  | 'amulet'
  | 'ring1'
  | 'ring2';

export type ItemRarity = 'common' | 'magic' | 'rare' | 'legendary' | 'set' | 'unique';
export type ItemQuality = 'normal' | 'ancient' | 'primal';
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
  quality?: ItemQuality;
  slot: EquipSlot;
  level: number;
  icon: string;
  affixes: Affix[];
  setId?: SetId;
  setName?: string;
  legendaryPower?: string;
  powerId?: string;
  uniqueId?: string;
  enchantedAffixIndex?: number;
  enhanceLevel?: number;
  locked?: boolean;
  gem?: { type: 'ruby' | 'emerald' | 'amethyst' | 'diamond'; tier: number };
  ancient?: boolean;
  primal?: boolean;
  beam?: 'none' | 'legendary' | 'set' | 'primal' | 'unique';
}

export interface CombatLogEntry {
  id: string;
  at: number;
  kind: 'damage' | 'heal' | 'loot' | 'level-up' | 'stage' | 'system';
  message: string;
  heroId?: HeroId;
  amount?: number;
}

export interface LootToast {
  id: string;
  item: EquipmentItem;
  at: number;
}

export type GamePanel = 'heroes' | 'inventory' | 'mystic' | 'merchant' | 'pets' | 'sets' | 'codex' | 'skills';
export type GameSpeed = 1 | 2 | 3;
export type AutoSalvageFilter = 'off' | 'common' | 'magic' | 'rare';
export type VfxQuality = 'low' | 'medium' | 'high';

export interface IdleConfig {
  autoSalvage: AutoSalvageFilter;
  autoEquipOnClear: boolean;
  autoRetreatOnDefeat: boolean;
  fastSettlement: boolean;
  autoSkillOnLevelUp: boolean;
  vfxQuality: VfxQuality;
}

export interface IdleSessionStats {
  startedAt: number;
  kills: number;
  stagesCleared: number;
  goldEarned: number;
  xpEarned: number;
  autoSalvagedCount: number;
  legendaryDrops: number;
  setDrops: number;
  uniqueDrops: number;
  primalDrops: number;
}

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
  materials?: SalvageMaterials;
  paragon?: ParagonData;
  audio?: { muted: boolean; volume: number };
  riftBestTime?: number;
  ownedPowerIds?: string[];
  skillTrees?: Record<HeroId, string[]>;
  strategies?: Partial<Record<HeroId, AutoSkillStrategy>>;
  ownedPetIds?: string[];
  activePetIds?: string[];
  claimedMilestones?: string[];
  cubeExtractedIds?: string[];
  cubeActive?: CubeActive;
  idleConfig?: IdleConfig;
  tormentLevel?: number;
  gems?: Record<string, number>;
  codexIds?: string[];
  bountiesCompleted?: number;
}

export type CubeSlot = 'weapon' | 'armor' | 'jewelry';
export interface CubeActive {
  weapon?: string;
  armor?: string;
  jewelry?: string;
}

export interface ParagonData { level: number; allocations: { primary: number; crit: number; attackSpeed: number; allResist: number }; }

export interface SalvageMaterials {
  reusableParts: number;
  arcaneDust: number;
  forgottenSouls: number;
}
