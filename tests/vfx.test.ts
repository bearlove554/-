import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { HEROES } from '@/data/heroes';
import { SET_DEFINITIONS } from '@/data/sets';
import { effects } from '@/vendor/pixelfx/fx/index.js';
import { clearFrame, composite, createFrame, createFx } from '@/vendor/pixelfx/core/index.js';
import { shouldRemovePixelFx, shouldStopPixelFx } from '@/engine/vfx/pixelFx';

describe('PixelFX 注册与可见性', () => {
  it('每位英雄的主动技能与终极技能都使用已注册特效', () => {
    HEROES.forEach((hero) => hero.skills.forEach((skill) => expect(effects[skill.effectId], hero.name + ' / ' + skill.name).toBeDefined()));
    SET_DEFINITIONS.forEach((set) => set.bonuses.forEach((bonus) => expect(effects[bonus.effectId ?? ''], set.name + ' / ' + bonus.id).toBeDefined()));
    const battleScene = readFileSync(new URL('../src/game/BattleScene.ts', import.meta.url), 'utf8');
    const battleEffectIds = [...battleScene.matchAll(/spawnEffect\('([^']+)'/g)].map((match) => match[1]);
    battleEffectIds.forEach((effectId) => expect(effects[effectId], 'BattleScene / ' + effectId).toBeDefined());
  });

  it('绘制样例特效后 composite 输出非零 alpha 像素', () => {
    const module = effects['moves/earth-stomp'];
    const size = module.meta?.size ?? [64, 64];
    const origin = module.meta?.origin ?? [Math.floor(size[0] / 2), Math.floor(size[1] / 2)];
    const frame = createFrame(size[0], size[1], -origin[0], -origin[1]);
    const instance = createFx(module, { x: 0, y: 0, scale: 2.6, seed: 7 });
    instance.update(0.25);
    clearFrame(frame); instance.draw(frame);
    const output = new Uint8ClampedArray(size[0] * size[1] * 4);
    composite(frame, output, null, 1);
    expect(output.some((value, index) => index % 4 === 3 && value > 0)).toBe(true);
  });

  it('循环特效在两秒内停止并清理，不会留下黑洞', () => {
    const module = effects['shadow/void-orb'];
    const maxDuration = Math.min(1.35, module.meta?.duration ?? 0.9);
    expect(module.meta?.loop).toBe(true);
    expect(shouldStopPixelFx(maxDuration, maxDuration, false)).toBe(true);
    expect(shouldRemovePixelFx(maxDuration + 0.35, maxDuration, false)).toBe(true);
    expect(shouldRemovePixelFx(2, maxDuration, false)).toBe(true);
  });
});
