export interface VfxGrowthProfile {
  stage: 1 | 2 | 3 | 4;
  label: string;
  badgeColor: string;
  basicScale: number;
  skillScale: number;
  ultimateScale: number;
  extraCount: number; // e.g. meteor / missile / shockwave count scaling
  shakeDurationMs: number;
  shakeIntensity: number;
  auraRadius: number;
  nextHint: string;
}

/**
 * Progressive visual power curve so Lv.1 heroes start with crisp, modest apprentice VFX
 * and visually evolve into screen-shaking Diablo-3 spectacles as they level up & equip sets.
 */
export const getHeroVfxGrowth = (level: number, setPieces = 0): VfxGrowthProfile => {
  const lv = Math.max(1, Math.floor(level || 1));
  if (lv >= 50 || setPieces >= 6) {
    return {
      stage: 4,
      label: '👑 传说降临',
      badgeColor: '#f59e0b',
      basicScale: 2.05,
      skillScale: 3.1,
      ultimateScale: 3.55,
      extraCount: 8,
      shakeDurationMs: 280,
      shakeIntensity: 0.014,
      auraRadius: 36,
      nextHint: '已达终极毁天灭地视觉形态！',
    };
  }
  if (lv >= 25 || setPieces >= 4) {
    return {
      stage: 3,
      label: '🔥 宗师觉醒',
      badgeColor: '#fb7185',
      basicScale: 1.6,
      skillScale: 2.25,
      ultimateScale: 2.75,
      extraCount: 5,
      shakeDurationMs: 200,
      shakeIntensity: 0.009,
      auraRadius: 28,
      nextHint: 'Lv.50 或 6件套解锁「传说降临」毁天灭地特效',
    };
  }
  if (lv >= 10 || setPieces >= 2) {
    return {
      stage: 2,
      label: '⚡ 小有所成',
      badgeColor: '#38bdf8',
      basicScale: 1.25,
      skillScale: 1.65,
      ultimateScale: 2.1,
      extraCount: 3,
      shakeDurationMs: 130,
      shakeIntensity: 0.005,
      auraRadius: 21,
      nextHint: 'Lv.25 或 4件套解锁「宗师觉醒」华丽进阶特效',
    };
  }
  return {
    stage: 1,
    label: '🌱 初出茅庐',
    badgeColor: '#86efac',
    basicScale: 0.9,
    skillScale: 1.15,
    ultimateScale: 1.55,
    extraCount: 2,
    shakeDurationMs: 80,
    shakeIntensity: 0.0025,
    auraRadius: 15,
    nextHint: 'Lv.10 或 2件套解锁「小有所成」进阶特效',
  };
};
