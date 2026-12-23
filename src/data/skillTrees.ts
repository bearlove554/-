import { HERO_BY_ID } from '@/data/heroes';
import { HERO_IDS, type HeroId, type SkillDef } from '@/types/game';

export interface SkillModifiers {
  damage: number; health: number; crit: number; cooldown: number; healing: number;
  radius: number; thorns: number; frostShatter: number; fireEcho: number;
  turretCap: number; multiCrit: number; shieldAura: number; smiteNova: number;
  slimeCap: number; mimic: number;
}
export interface SkillTreeNode {
  id: string; name: string; description: string; tier: 1 | 2 | 3 | 4; level: number;
  cost: number; requires: string[]; excludes?: string; skillIndex?: number;
  modifiers: Partial<SkillModifiers>;
}
type Rune = [string, string, Partial<SkillModifiers>];
const RUNES: Record<HeroId, Rune[]> = {
  yanxiong: [['熊灵之力', '全伤害提高15%。', { damage: .15 }], ['厚土之躯', '生命提高25%。', { health: .25 }], ['嘲讽荆棘', '受击反震造成60%攻击力伤害，嘲讽聚怪。', { thorns: .6 }], ['裂地扩散', '裂地范围扩大60，伤害提高20%。', { radius: 60, damage: .2 }], ['战熊狂热', '暴击率提高10%。', { crit: .1 }], ['坚岩呼吸', '生命提高35%。', { health: .35 }], ['大地回响', '全伤害提高30%，范围扩大40。', { damage: .3, radius: 40 }], ['不灭熊魂', '生命提高50%，冷却缩减10%。', { health: .5, cooldown: .1 }]],
  laopeng: [['秘法研习', '全伤害提高15%。', { damage: .15 }], ['魔能循环', '冷却缩减10%。', { cooldown: .1 }], ['冰霜碎裂', '冰系命中额外造成70%攻击力的范围碎冰。', { frostShatter: .7 }], ['陨火回声', '火系命中追加60%攻击力的陨火回声。', { fireEcho: .6 }], ['元素集中', '暴击率提高12%。', { crit: .12 }], ['法术扩散', '技能范围扩大80。', { radius: 80 }], ['禁咒精通', '全伤害提高35%。', { damage: .35 }], ['时间秘典', '冷却缩减20%。', { cooldown: .2 }]],
  laosi: [['鹰眼', '暴击率提高8%。', { crit: .08 }], ['疾射', '全伤害提高15%。', { damage: .15 }], ['机关大师', '箭塔上限增加2。', { turretCap: 2 }], ['多重猎杀', '多重箭暴击率额外提高30%。', { multiCrit: .3 }], ['穿透箭雨', '全伤害提高25%。', { damage: .25 }], ['迅捷装填', '冷却缩减15%。', { cooldown: .15 }], ['暗影统御', '全伤害提高35%，箭塔上限增加1。', { damage: .35, turretCap: 1 }], ['死亡标记', '暴击率提高20%。', { crit: .2 }]],
  xiaoshuo: [['晨光祷言', '治疗量提高30%。', { healing: .3 }], ['惩戒之力', '全伤害提高20%。', { damage: .2 }], ['圣盾光环', '护盾持续时全队额外暴击率提高10%。', { shieldAura: .1 }], ['惩击新星', '每次治疗后爆发80%攻击力圣光新星。', { smiteNova: .8 }], ['仁爱之心', '治疗量提高50%。', { healing: .5 }], ['圣光扩散', '范围扩大70，伤害提高15%。', { radius: 70, damage: .15 }], ['永恒黎明', '生命提高30%，治疗量提高50%。', { health: .3, healing: .5 }], ['审判降临', '全伤害提高40%，冷却缩减10%。', { damage: .4, cooldown: .1 }]],
  wangmengxin: [['成长潜能', '全伤害提高15%。', { damage: .15 }], ['史莱姆护体', '生命提高30%。', { health: .3 }], ['史莱姆军团', '史莱姆上限增加2。', { slimeCap: 2 }], ['模仿导师', '释放模仿技能时追加一次导师攻击，造成120%攻击力伤害。', { mimic: 1.2 }], ['奇术扩散', '范围扩大70。', { radius: 70 }], ['新星爆发', '暴击率提高15%。', { crit: .15 }], ['军团统领', '全伤害提高30%，史莱姆上限增加1。', { damage: .3, slimeCap: 1 }], ['学霸降临', '导师攻击强化100%，冷却缩减15%。', { mimic: 1, cooldown: .15 }]],
};

export const SKILL_TREES = Object.fromEntries(HERO_IDS.map((heroId) => {
  const nodes: SkillTreeNode[] = [];
  const levels = [1, 3, 6, 10];
  for (let tierIndex = 0; tierIndex < 4; tierIndex += 1) {
    const tier = (tierIndex + 1) as SkillTreeNode['tier'];
    const unlock = `${heroId}-skill-${tierIndex}`;
    nodes.push({ id: unlock, name: HERO_BY_ID[heroId].skills[tierIndex].name, description: tierIndex === 0 ? '初始核心技能，自动掌握，不消耗技能点。' : `解锁${tierIndex === 3 ? '终极' : '主动'}技能。`, tier, level: levels[tierIndex], cost: tierIndex === 0 ? 0 : 1, requires: tierIndex === 0 ? [] : [`${heroId}-skill-${tierIndex - 1}`], skillIndex: tierIndex, modifiers: {} });
    for (let branch = 0; branch < 2; branch += 1) {
      const [name, description, modifiers] = RUNES[heroId][tierIndex * 2 + branch];
      nodes.push({ id: `${heroId}-rune-${tierIndex}-${branch}`, name, description, modifiers, tier, level: levels[tierIndex], cost: 1, requires: [unlock], excludes: `${heroId}-rune-${tierIndex}-${1 - branch}` });
    }
  }
  return [heroId, nodes];
})) as Record<HeroId, SkillTreeNode[]>;

export const respecSkillTree = (heroId: HeroId): string[] => [`${heroId}-skill-0`];
export const createSkillTrees = (): Record<HeroId, string[]> => Object.fromEntries(HERO_IDS.map((heroId) => [heroId, respecSkillTree(heroId)])) as Record<HeroId, string[]>;
export const availableSkillPoints = (heroId: HeroId, level: number, allocated: string[]): number => Math.max(0, Math.floor(level) - SKILL_TREES[heroId].filter((node) => allocated.includes(node.id)).reduce((sum, node) => sum + node.cost, 0));
export const canAllocateNode = (heroId: HeroId, level: number, allocated: string[], nodeId: string): boolean => {
  const node = SKILL_TREES[heroId].find((entry) => entry.id === nodeId);
  return Boolean(node && !allocated.includes(nodeId) && level >= node.level && availableSkillPoints(heroId, level, allocated) >= node.cost && node.requires.every((required) => allocated.includes(required)) && (!node.excludes || !allocated.includes(node.excludes)));
};
export const sanitizeSkillTree = (heroId: HeroId, level: number, input: unknown): string[] => {
  const allocated = respecSkillTree(heroId);
  if (!Array.isArray(input)) return allocated;
  for (const node of SKILL_TREES[heroId]) if (input.includes(node.id) && canAllocateNode(heroId, level, allocated, node.id)) allocated.push(node.id);
  return allocated;
};
export const autoAllocateSkills = (heroId: HeroId, level: number): string[] => {
  const allocated = respecSkillTree(heroId);
  const ordered = [...SKILL_TREES[heroId].filter((node) => node.skillIndex !== undefined), ...SKILL_TREES[heroId].filter((node) => node.id.endsWith('-0') && node.skillIndex === undefined)];
  for (const node of ordered) if (canAllocateNode(heroId, level, allocated, node.id)) allocated.push(node.id);
  return allocated;
};
export const isSkillUnlocked = (heroId: HeroId, allocated: string[], skillIndex: number): boolean => skillIndex === 0 || allocated.includes(`${heroId}-skill-${skillIndex}`);
export const getSkillModifiers = (heroId: HeroId, allocated: string[]): SkillModifiers => {
  const result: SkillModifiers = { damage: 0, health: 0, crit: 0, cooldown: 0, healing: 0, radius: 0, thorns: 0, frostShatter: 0, fireEcho: 0, turretCap: 0, multiCrit: 0, shieldAura: 0, smiteNova: 0, slimeCap: 0, mimic: 0 };
  for (const node of SKILL_TREES[heroId]) if (allocated.includes(node.id)) for (const key of Object.keys(node.modifiers) as (keyof SkillModifiers)[]) result[key] += node.modifiers[key] ?? 0;
  return result;
};
export const modifyTreeSkill = (heroId: HeroId, allocated: string[], skill: SkillDef): SkillDef => {
  const modifiers = getSkillModifiers(heroId, allocated);
  return { ...skill, radius: (skill.radius ?? 90) + modifiers.radius, healingMultiplier: skill.healingMultiplier === undefined ? undefined : skill.healingMultiplier * (1 + modifiers.healing) };
};
