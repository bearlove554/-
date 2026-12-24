export const MASSACRE_WINDOW_MS = 8500;

export interface MassacreTier {
  tier: number;
  label: string;
  xpBonus: number;
  goldBonus: number;
  color: string;
}

export const getMassacreTier = (count: number): MassacreTier => {
  if (count >= 100) return { tier: 4, label: '神明震颤', xpBonus: 1.0, goldBonus: 0.5, color: '#c084fc' };
  if (count >= 50) return { tier: 3, label: '暗黑屠戮', xpBonus: 0.65, goldBonus: 0.35, color: '#f43f5e' };
  if (count >= 25) return { tier: 2, label: '势不可挡', xpBonus: 0.35, goldBonus: 0.2, color: '#fb923c' };
  if (count >= 10) return { tier: 1, label: '杀戮开启', xpBonus: 0.15, goldBonus: 0.1, color: '#fbbf24' };
  return { tier: 0, label: '连杀蓄力', xpBonus: 0, goldBonus: 0, color: '#fde68a' };
};
