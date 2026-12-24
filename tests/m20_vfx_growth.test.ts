import { describe, expect, it } from 'vitest';
import { getHeroVfxGrowth } from '@/engine/vfx/vfxGrowth';

describe('M20 Progressive VFX Growth Curve', () => {
  it('keeps Lv.1 heroes compact and restrained without screen-filling explosions', () => {
    const lv1 = getHeroVfxGrowth(1, 0);
    expect(lv1.stage).toBe(1);
    expect(lv1.skillScale).toBeLessThan(1.3);
    expect(lv1.basicScale).toBeLessThan(1.0);
    expect(lv1.shakeIntensity).toBeLessThan(0.004);
  });

  it('scales VFX size, projectile count, and shake smoothly across Lv.1 -> 10 -> 25 -> 50', () => {
    const s1 = getHeroVfxGrowth(1, 0);
    const s2 = getHeroVfxGrowth(10, 0);
    const s3 = getHeroVfxGrowth(25, 0);
    const s4 = getHeroVfxGrowth(50, 0);

    expect(s2.stage).toBe(2);
    expect(s3.stage).toBe(3);
    expect(s4.stage).toBe(4);

    expect(s1.skillScale).toBeLessThan(s2.skillScale);
    expect(s2.skillScale).toBeLessThan(s3.skillScale);
    expect(s3.skillScale).toBeLessThan(s4.skillScale);

    expect(s1.extraCount).toBeLessThan(s2.extraCount);
    expect(s2.extraCount).toBeLessThan(s3.extraCount);
    expect(s3.extraCount).toBeLessThan(s4.extraCount);
  });

  it('allows set piece breakthroughs (2/4/6-piece) to unlock higher visual stages early', () => {
    expect(getHeroVfxGrowth(5, 2).stage).toBe(2);
    expect(getHeroVfxGrowth(15, 4).stage).toBe(3);
    expect(getHeroVfxGrowth(20, 6).stage).toBe(4);
  });
});
