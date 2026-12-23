import type { EliteAffix, ElementType, MonsterDef } from '@/types/game';

export const ELITE_AFFIXES: Record<EliteAffix, { name: string; description: string; color: string }> = {
  molten: { name: '熔火', description: '死亡时留下爆炸火圈。', color: '#f97316' },
  frozen: { name: '冰冻', description: '定期释放冰冻脉冲。', color: '#7dd3fc' },
  arcane: { name: '秘法', description: '召唤旋转秘法射线。', color: '#c084fc' },
  vampiric: { name: '吸血', description: '造成伤害时恢复生命。', color: '#ef4444' },
  fast: { name: '急速', description: '移动和攻击速度提高。', color: '#fde047' },
  shielding: { name: '护盾', description: '获得周期性吸收伤害护盾。', color: '#60a5fa' },
};

const monster = (def: MonsterDef): MonsterDef => def;

export const MONSTERS: MonsterDef[] = [
  monster({ id: 'forest-ghoul', name: '腐叶食尸鬼', kind: 'normal', element: 'nature', spriteIndex: 85, level: 1, maxHp: 320, attack: 22, armor: 18, allResist: 12, attackSpeed: 0.8, moveSpeed: 38, description: '从密林腐叶中爬出的饥饿亡骸。' }),
  monster({ id: 'forest-spider', name: '幽影毒蛛', kind: 'normal', element: 'shadow', spriteIndex: 86, level: 2, maxHp: 250, attack: 28, armor: 12, allResist: 16, attackSpeed: 1.1, moveSpeed: 54, description: '在树根间吐出暗影毒丝。' }),
  monster({ id: 'crypt-skeleton', name: '骸骨卫士', kind: 'normal', element: 'physical', spriteIndex: 89, level: 6, maxHp: 520, attack: 39, armor: 42, allResist: 20, attackSpeed: 0.75, moveSpeed: 32, description: '守护地窖入口的旧王军士。' }),
  monster({ id: 'crypt-wraith', name: '哀嚎幽魂', kind: 'normal', element: 'shadow', spriteIndex: 90, level: 7, maxHp: 390, attack: 55, armor: 20, allResist: 34, attackSpeed: 0.95, moveSpeed: 44, description: '被诅咒束缚在墓室里的魂灵。' }),
  monster({ id: 'magma-hound', name: '熔岩猎犬', kind: 'normal', element: 'fire', spriteIndex: 93, level: 11, maxHp: 760, attack: 72, armor: 48, allResist: 35, attackSpeed: 0.95, moveSpeed: 62, description: '踏过岩浆仍能疾奔的地狱猎犬。' }),
  monster({ id: 'magma-cultist', name: '熔火祭司', kind: 'normal', element: 'fire', spriteIndex: 94, level: 12, maxHp: 620, attack: 88, armor: 28, allResist: 48, attackSpeed: 0.8, moveSpeed: 30, description: '向火山深处献祭灵魂的狂信者。' }),
  monster({ id: 'abyss-angel', name: '深渊堕天使', kind: 'normal', element: 'arcane', spriteIndex: 97, level: 16, maxHp: 980, attack: 124, armor: 60, allResist: 58, attackSpeed: 0.8, moveSpeed: 34, description: '在圣殿裂隙中倒悬的堕落天使。' }),
  monster({ id: 'void-stalker', name: '虚空追猎者', kind: 'normal', element: 'shadow', spriteIndex: 98, level: 17, maxHp: 820, attack: 148, armor: 44, allResist: 62, attackSpeed: 1.2, moveSpeed: 68, description: '从深渊边缘探出利爪的猎手。' }),
  monster({ id: 'elite-bone-champion', name: '骸骨冠军', kind: 'champion', element: 'physical', spriteIndex: 101, level: 7, maxHp: 2200, attack: 92, armor: 96, allResist: 42, attackSpeed: 0.9, moveSpeed: 38, eliteAffixes: ['shielding', 'fast'], description: '蓝光环绕的精英骸骨，拥有多重词缀。' }),
  monster({ id: 'elite-magma-overseer', name: '熔火督军', kind: 'elite', element: 'fire', spriteIndex: 102, level: 12, maxHp: 3600, attack: 160, armor: 118, allResist: 64, attackSpeed: 0.85, moveSpeed: 42, eliteAffixes: ['molten', 'vampiric'], regenPerSecond: 0.008, description: '金色光环中的熔岩统领。' }),
  monster({ id: 'elite-arcane-hunter', name: '秘法猎杀者', kind: 'elite', element: 'arcane', spriteIndex: 103, level: 17, maxHp: 5200, attack: 230, armor: 80, allResist: 94, attackSpeed: 1.1, moveSpeed: 58, eliteAffixes: ['arcane', 'frozen'], description: '将秘法射线与冰冻脉冲组合的猎手。' }),
  monster({ id: 'forest-treant', name: '古树魔像', kind: 'boss', element: 'nature', spriteIndex: 105, level: 5, maxHp: 8500, attack: 180, armor: 160, allResist: 70, attackSpeed: 0.65, moveSpeed: 26, eliteAffixes: ['molten'], isBoss: true, regenPerSecond: 0.012, description: '将整片幽暗密林化为根须迷宫的古老魔像。' }),
  monster({ id: 'crypt-lich', name: '白骨巫妖', kind: 'boss', element: 'shadow', spriteIndex: 106, level: 10, maxHp: 18000, attack: 330, armor: 210, allResist: 110, attackSpeed: 0.75, moveSpeed: 30, eliteAffixes: ['frozen', 'arcane'], isBoss: true, description: '以万千亡魂铸成王冠的地窖巫妖。' }),
  monster({ id: 'magma-dragon', name: '熔核巨龙', kind: 'boss', element: 'fire', spriteIndex: 109, level: 15, maxHp: 34000, attack: 520, armor: 310, allResist: 150, attackSpeed: 0.65, moveSpeed: 28, eliteAffixes: ['molten', 'fast'], isBoss: true, description: '盘踞火山心脏、吐息融化石城的巨龙。' }),
  monster({ id: 'abyss-seraph', name: '深渊圣裁者', kind: 'boss', element: 'holy', spriteIndex: 110, level: 20, maxHp: 62000, attack: 820, armor: 420, allResist: 220, attackSpeed: 0.7, moveSpeed: 32, eliteAffixes: ['arcane', 'shielding', 'vampiric'], isBoss: true, description: '以伪圣光统治深渊圣殿的最终审判者。' }),
  monster({ id: 'rift-guardian', name: '无尽裂隙守护者', kind: 'rift-guardian', element: 'arcane', spriteIndex: 123, level: 1, maxHp: 12000, attack: 260, armor: 220, allResist: 100, attackSpeed: 0.8, moveSpeed: 34, eliteAffixes: ['fast', 'shielding'], isBoss: true, description: '随大秘境层数无限成长的裂隙守护者。' }),
];

export const MONSTER_BY_ID: Record<string, MonsterDef> = Object.fromEntries(MONSTERS.map((entry) => [entry.id, entry]));

export const scaleMonster = (base: MonsterDef, level: number, riftFloor = 0): MonsterDef => {
  const levelFactor = Math.pow(1.12, Math.max(0, level - 1));
  const riftFactor = riftFloor > 0 ? Math.pow(1.075, riftFloor) : 1;
  const tierFactor = base.isBoss ? 14 : base.kind === 'elite' || base.kind === 'champion' ? 7 : 4;
  const factor = levelFactor * riftFactor;
  const damageFactor = base.isBoss ? 2.7 : base.kind === 'elite' || base.kind === 'champion' ? 2.2 : 1.7;
  return { ...base, level, maxHp: Math.round(base.maxHp * tierFactor * factor), attack: Math.round(base.attack * damageFactor * factor), armor: Math.round(base.armor * (1 + (factor - 1) * 0.65)), allResist: Math.round(base.allResist * (1 + (factor - 1) * 0.55)), attackSpeed: Math.min(2.2, base.attackSpeed * (1 + Math.min(0.45, riftFloor * 0.006))) };
};

export const getElementTint = (element: ElementType): number => ({ physical: 0xf4e8cf, fire: 0xff7a32, ice: 0x7dd3fc, lightning: 0xfef08a, holy: 0xfff7b2, arcane: 0xc084fc, shadow: 0x9b8afb, nature: 0x86efac }[element]);
