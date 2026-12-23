import Phaser from 'phaser';
import { clearFrame, composite, createFrame, createFx, type PixelFxFrame, type PixelFxInstance } from '@/vendor/pixelfx/core/index.js';
import { effects } from '@/vendor/pixelfx/fx/index.js';

export interface ActivePixelFx { key: string; instance: PixelFxInstance; frame: PixelFxFrame; canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; output: Uint8ClampedArray; texture: Phaser.Textures.CanvasTexture; image: Phaser.GameObjects.Image; elapsed: number; maxDuration: number; stoppedAt?: number; }

export const PIXEL_FX_MAX_ACTIVE = 24;
export const pixelFxMaxDuration = (instance: Pick<PixelFxInstance, 'meta'>): number => Math.min(1.35, instance.meta.duration ?? 0.9);
export const shouldStopPixelFx = (elapsed: number, maxDuration: number, done: boolean): boolean => done || elapsed >= maxDuration;
export const shouldRemovePixelFx = (elapsed: number, maxDuration: number, done: boolean): boolean => done || elapsed >= maxDuration + 0.35;

export class PixelFxRenderer {
  private readonly scene: Phaser.Scene; private readonly active = new Map<string, ActivePixelFx>(); private sequence = 0;
  public constructor(scene: Phaser.Scene) { this.scene = scene; }
  public spawn(effectId: string, x: number, y: number, options: Record<string, unknown> = {}): string | undefined {
    const module = effects[effectId] ?? effects['impacts/hit-spark'];
    if (!effects[effectId]) console.warn(`[PixelFX] Unknown effect "${effectId}", using impacts/hit-spark fallback.`);
    if (!module) return undefined;
    const size = module.meta?.size ?? [64, 64];
    const origin = module.meta?.origin ?? [Math.floor(size[0] / 2), Math.floor(size[1] / 2)];
    const key = 'pixelfx-' + this.sequence++;
    const canvas = document.createElement('canvas'); canvas.width = size[0]; canvas.height = size[1];
    const context = canvas.getContext('2d'); if (!context) return undefined;
    const frame = createFrame(size[0], size[1], -origin[0], -origin[1]);
    const output = new Uint8ClampedArray(size[0] * size[1] * 4);
    const texture = this.scene.textures.addCanvas(key, canvas); if (!texture) return undefined;
    const image = this.scene.add.image(x, y, texture).setOrigin(0.5).setScale(typeof options.scale === 'number' ? options.scale : 2.6).setDepth(900);
    if (typeof options.tint === 'number') image.setTint(options.tint);
    const instance = createFx(module, { ...options, x: 0, y: 0 });
    this.active.set(key, { key, instance, frame, canvas, context, output, texture, image, elapsed: 0, maxDuration: pixelFxMaxDuration(instance) });
    while (this.active.size > PIXEL_FX_MAX_ACTIVE) { const oldest = this.active.keys().next().value; if (oldest) this.remove(oldest); }
    this.render(this.active.get(key) as ActivePixelFx); return key;
  }
  public update(deltaSeconds: number): void { for (const effect of [...this.active.values()]) { effect.elapsed += deltaSeconds; const doneBeforeUpdate = effect.instance.done(); if (!doneBeforeUpdate && effect.elapsed >= effect.maxDuration && effect.stoppedAt === undefined) { effect.instance.stop(); effect.stoppedAt = effect.elapsed; } effect.instance.update(deltaSeconds); this.render(effect); if (shouldRemovePixelFx(effect.elapsed, effect.maxDuration, effect.instance.done())) this.remove(effect.key); } }
  public clear(): void { [...this.active.keys()].forEach((key) => this.remove(key)); }
  public destroy(): void { this.clear(); }
  private render(effect: ActivePixelFx): void { clearFrame(effect.frame); effect.instance.draw(effect.frame); composite(effect.frame, effect.output, null, 1); const imageData = effect.context.createImageData(effect.frame.w, effect.frame.h); imageData.data.set(effect.output); effect.context.putImageData(imageData, 0, 0); effect.texture.refresh(); }
  private remove(key: string): void { const effect = this.active.get(key); if (!effect) return; effect.image.destroy(); effect.texture.destroy(); effect.canvas.width = 1; effect.canvas.height = 1; this.active.delete(key); }
}
