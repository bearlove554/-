import type { StageDef } from '@/types/game';

const chapter = (chapterId: string, chapterName: string, theme: StageDef['theme'], level: number, pool: string[], bossId: string, rewardGold: number, rewardSouls: number): StageDef[] => {
  const names = theme === 'forest' ? ['林间残火', '苔痕古道', '毒蛛巢穴', '腐叶祭坛', '古树根心'] : theme === 'crypt' ? ['墓门回廊', '哭墙密室', '断王陵寝', '魂灯地窟', '白骨王座'] : theme === 'magma' ? ['灼热矿道', '熔岩桥廊', '火祭熔池', '龙骨熔洞', '熔核天穹'] : ['失落圣阶', '虚空回廊', '堕天祭室', '深渊倒影', '伪圣王庭'];
  return [...names.map((name, index) => ({ id: chapterId + '-' + (index + 1), chapterId, chapterName, stageNumber: index + 1, name, theme, level: level + index, waves: 4 + index % 2, monsterPool: pool, eliteChance: 0.08 + index * 0.035, rewardGold: rewardGold + index * 35, rewardSouls: rewardSouls + index, isBossStage: false })), { id: chapterId + '-boss', chapterId, chapterName, stageNumber: 6, name: chapterName + '·章节首领', theme, level: level + 5, waves: 1, monsterPool: pool, bossId, eliteChance: 0.25, rewardGold: rewardGold * 3, rewardSouls: rewardSouls + 8, isBossStage: true }];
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
