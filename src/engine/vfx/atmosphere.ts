import type { HeroId, HeroRuntime } from '@/types/game';

export type AmbientTheme = 'forest' | 'crypt' | 'magma' | 'abyss' | 'rift';

export interface AmbientPreset {
  label: string;
  color: number;
  accent: number;
  driftX: number;
  driftY: number;
  flicker: number;
}

export const AMBIENT_PRESETS: Record<AmbientTheme, AmbientPreset> = {
  forest: { label: '萤火虫', color: 0xc8f56a, accent: 0xffd76a, driftX: 5, driftY: -3, flicker: 0.22 },
  crypt: { label: '幽蓝鬼火', color: 0x7de8e7, accent: 0xbdeeff, driftX: 1, driftY: -13, flicker: 0.14 },
  magma: { label: '熔岩火星', color: 0xff7138, accent: 0xffc04f, driftX: 3, driftY: -16, flicker: 0.38 },
  abyss: { label: '虚空星尘', color: 0xb77bff, accent: 0xffd785, driftX: 9, driftY: -5, flicker: 0.18 },
  rift: { label: '虚空星尘', color: 0xb77bff, accent: 0xffd785, driftX: 11, driftY: -7, flicker: 0.24 },
};

export const isPartyWiped = (party: Record<HeroId, HeroRuntime>): boolean =>
  (Object.keys(party) as HeroId[]).length === 5 && Object.values(party).every((hero) => !hero.alive || hero.hp <= 0);

export const getRetreatStageId = (currentStageId: string): string => {
  const match = /^(.*)-(\d+|boss)$/.exec(currentStageId);
  if (!match) return currentStageId;
  const stageNumber = match[2] === 'boss' ? 6 : Number(match[2]);
  return stageNumber <= 1 ? currentStageId : match[1] + '-' + (stageNumber - 1);
};
