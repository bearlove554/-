export interface RiftProgression { unlockedTier: number; nextTier: number; }
export const getRiftProgression = (currentTier: number, unlockedTier: number, clearSeconds: number): RiftProgression => { const nextTier = Math.min(1000, currentTier + (clearSeconds <= 120 ? 3 : 1)); return { unlockedTier: Math.max(unlockedTier, nextTier), nextTier }; };
