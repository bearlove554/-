import type { StageDef } from '@/types/game';

const SPECIALS: Record<string, Array<[number, string, string[], Partial<StageDef>]>> = {
  forest: [[4, '哥布林藏宝窟', ['goblin-greed'], { specialTag: '金币丰收 · 护腕专属', goldMultiplier: 1.8, dropMultiplier: 1.4, arenaTint: 0x3a2c16 }]],
  crypt: [[3, '诅咒铁匠铺', ['bear-earth-boots', 'perpetual-turret'], { specialTag: '锻造秘藏 · 战熊与机关独特', materialsMultiplier: 1.8, arenaTint: 0x35252d }], [4, '秘法密室', ['tri-element-cube', 'void-crown'], { specialTag: '法术秘藏 · 秘法独特', dropMultiplier: 1.35, arenaTint: 0x242247 }]],
  magma: [[3, '熔核锻炉', ['perpetual-turret', 'lone-wolf-ring'], { specialTag: '熔铸秘藏 · 机关与散件独特', materialsMultiplier: 1.5, dropMultiplier: 1.35, arenaTint: 0x47231c }]],
  abyss: [[3, '虚空裂隙', ['bear-earth-boots', 'tri-element-cube', 'perpetual-turret', 'backlight-chalice', 'rookie-cheatsheet', 'lone-wolf-ring', 'goblin-greed', 'void-crown'], { specialTag: '裂隙深处 · 全职业独特与太古', dropMultiplier: 1.6, primalBonus: .04, arenaTint: 0x302047 }]],
};
const chapter = (chapterId: string, chapterName: string, theme: StageDef['theme'], level: number, pool: string[], bossId: string, rewardGold: number, rewardSouls: number): StageDef[] => {
  const names = theme === 'forest' ? ['林间残火', '苔痕古道', '毒蛛巢穴', '腐叶祭坛', '古树根心'] : theme === 'crypt' ? ['墓门回廊', '哭墙密室', '断王陵寝', '魂灯地窟', '白骨王座'] : theme === 'magma' ? ['灼热矿道', '熔岩桥廊', '火祭熔池', '龙骨熔洞', '熔核天穹'] : ['失落圣阶', '虚空回廊', '堕天祭室', '深渊倒影', '伪圣王庭'];
  return [...names.map((name, index) => { const special = SPECIALS[chapterId]?.find(([stageNumber]) => stageNumber === index + 1); return { id: chapterId + '-' + (index + 1), chapterId, chapterName, stageNumber: index + 1, name: special?.[1] ?? name, theme, level: level + index, waves: 4 + index % 2, monsterPool: pool, eliteChance: 0.08 + index * 0.035, rewardGold: rewardGold + index * 35, rewardSouls: rewardSouls + index, isBossStage: false, ...(special ? { isSpecial: true, exclusiveUniqueIds: special[2], ...special[3] } : {}) }; }), { id: chapterId + '-boss', chapterId, chapterName, stageNumber: 6, name: chapterName + '·章节首领', theme, level: level + 5, waves: 1, monsterPool: pool, bossId, eliteChance: 0.25, rewardGold: rewardGold * 3, rewardSouls: rewardSouls + 8, isBossStage: true }];
};

export const ADVENTURE_CHAPTERS = [
  { id: 'forest', name: '幽暗密林', theme: 'forest' as const, stages: chapter('forest', '幽暗密林', 'forest', 1, ['forest-ghoul', 'forest-spider', 'elite-bone-champion'], 'forest-treant', 110, 2) },
  { id: 'crypt', name: '骸骨地窖', theme: 'crypt' as const, stages: chapter('crypt', '骸骨地窖', 'crypt', 6, ['crypt-skeleton', 'crypt-wraith', 'elite-bone-champion'], 'crypt-lich', 240, 4) },
  { id: 'magma', name: '熔岩炼狱', theme: 'magma' as const, stages: chapter('magma', '熔岩炼狱', 'magma', 11, ['magma-hound', 'magma-cultist', 'elite-magma-overseer'], 'magma-dragon', 420, 7) },
  { id: 'abyss', name: '深渊圣殿', theme: 'abyss' as const, stages: chapter('abyss', '深渊圣殿', 'abyss', 16, ['abyss-angel', 'void-stalker', 'elite-arcane-hunter'], 'abyss-seraph', 680, 11) },
];

export const ADVENTURE_STAGES: StageDef[] = ADVENTURE_CHAPTERS.flatMap((entry) => entry.stages);
export const DEFAULT_STAGE_ID = 'forest-1';

export const createGreaterRift = (floor: number): StageDef => ({ id: 'rift-' + floor, chapterId: 'rift', chapterName: '无尽大秘境', stageNumber: floor, name: '大秘境 ' + floor + ' 层', theme: 'rift', level: 20 + floor, waves: 4 + Math.min(4, Math.floor(floor / 10)), monsterPool: ['abyss-angel', 'void-stalker', 'elite-arcane-hunter'], bossId: 'rift-guardian', eliteChance: Math.min(0.72, 0.2 + floor * 0.006), rewardGold: 750 + floor * 140, rewardSouls: 14 + Math.floor(floor / 2), isBossStage: false, isRift: true });

export const getStageById = (id: string): StageDef => ADVENTURE_STAGES.find((stage) => stage.id === id) ?? ADVENTURE_STAGES[0];
export const getSpecialUniqueDrop = (stage: StageDef, random = Math.random): string | undefined => stage.isSpecial && stage.exclusiveUniqueIds?.length && random() < Math.min(.45, .12 * (stage.dropMultiplier ?? 1)) ? stage.exclusiveUniqueIds[Math.floor(random() * stage.exclusiveUniqueIds.length)] : undefined;
export const getUniqueStageName = (uniqueId: string): string => ADVENTURE_STAGES.find((stage) => stage.exclusiveUniqueIds?.includes(uniqueId))?.name ?? '未发现';
