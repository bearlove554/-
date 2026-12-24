import Phaser from 'phaser';
import { clearFrame, composite, createFrame, createFx, type PixelFxFrame, type PixelFxInstance } from '@/vendor/pixelfx/core/index.js';
import { effects } from '@/vendor/pixelfx/fx/index.js';
import type { VfxQuality } from '@/types/game';

interface PooledSurface {
  key: string;
  sizeKey: string;
  w: number;
  h: number;
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  imageData: ImageData;
  texture: Phaser.Textures.CanvasTexture;
  image: Phaser.GameObjects.Image;
}

export interface ActivePixelFx {
  key: string;
  surface: PooledSurface;
  instance: PixelFxInstance;
  frame: PixelFxFrame;
  elapsed: number;
  renderAccum: number;
  maxDuration: number;
  stoppedAt?: number;
}

export interface VfxQualityBudget {
  maxActive: number;
  fps: number;
  debounceMs: number;
  maxDamageTexts: number;
  allowBasicHitFx: boolean;
}

export const VFX_QUALITY_BUDGETS: Record<VfxQuality, VfxQualityBudget> = {
  low: { maxActive: 6, fps: 15, debounceMs: 120, maxDamageTexts: 12, allowBasicHitFx: false },
  medium: { maxActive: 10, fps: 20, debounceMs: 80, maxDamageTexts: 20, allowBasicHitFx: false },
  high: { maxActive: 16, fps: 24, debounceMs: 45, maxDamageTexts: 32, allowBasicHitFx: true },
};

export const PIXEL_FX_MAX_ACTIVE = 10;
export const pixelFxMaxDuration = (instance: Pick<PixelFxInstance, 'meta'>): number => Math.min(1.15, instance.meta.duration ?? 0.85);
export const shouldStopPixelFx = (elapsed: number, maxDuration: number, done: boolean): boolean => done || elapsed >= maxDuration;
export const shouldRemovePixelFx = (elapsed: number, maxDuration: number, done: boolean): boolean => done || elapsed >= maxDuration + 0.35;

export class PixelFxRenderer {
  private readonly scene: Phaser.Scene;
  private readonly active = new Map<string, ActivePixelFx>();
  private readonly pool = new Map<string, PooledSurface[]>();
  private readonly lastSpawnAt = new Map<string, number>();
  private quality: VfxQuality = 'medium';
  private sequence = 0;

  public constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public setQuality(quality: VfxQuality): void {
    this.quality = quality;
    const cap = VFX_QUALITY_BUDGETS[quality].maxActive;
    while (this.active.size > cap) {
      const oldest = this.active.keys().next().value;
      if (oldest) this.release(oldest);
    }
  }

  public spawn(effectId: string, x: number, y: number, options: Record<string, unknown> = {}): string | undefined {
    const budget = VFX_QUALITY_BUDGETS[this.quality];
    const now = performance.now();
    const prevAt = this.lastSpawnAt.get(effectId) ?? 0;
    if (now - prevAt < budget.debounceMs) return undefined;
    this.lastSpawnAt.set(effectId, now);

    const module = effects[effectId] ?? effects['impacts/hit-spark'];
    if (!effects[effectId]) console.warn(`[PixelFX] Unknown effect "${effectId}", using impacts/hit-spark fallback.`);
    if (!module) return undefined;

    const size = module.meta?.size ?? [64, 64];
    const origin = module.meta?.origin ?? [Math.floor(size[0] / 2), Math.floor(size[1] / 2)];

    while (this.active.size >= budget.maxActive) {
      const oldest = this.active.keys().next().value;
      if (oldest) this.release(oldest);
      else break;
    }

    const surface = this.acquireSurface(size[0], size[1]);
    if (!surface) return undefined;

    surface.image
      .setPosition(x, y)
      .setScale(typeof options.scale === 'number' ? options.scale : 2.2)
      .setVisible(true);
    if (typeof options.tint === 'number') surface.image.setTint(options.tint);
    else surface.image.clearTint();

    const frame = createFrame(size[0], size[1], -origin[0], -origin[1]);
    const instance = createFx(module, { ...options, x: 0, y: 0 });
    const activeFx: ActivePixelFx = {
      key: surface.key,
      surface,
      instance,
      frame,
      elapsed: 0,
      renderAccum: 0,
      maxDuration: pixelFxMaxDuration(instance),
    };
    this.active.set(surface.key, activeFx);
    this.render(activeFx);
    return surface.key;
  }

  public update(deltaSeconds: number): void {
    if (this.active.size === 0) return;
    const renderInterval = 1 / VFX_QUALITY_BUDGETS[this.quality].fps;
    for (const effect of [...this.active.values()]) {
      effect.elapsed += deltaSeconds;
      effect.renderAccum += deltaSeconds;
      const doneBeforeUpdate = effect.instance.done();
      if (!doneBeforeUpdate && effect.elapsed >= effect.maxDuration && effect.stoppedAt === undefined) {
        effect.instance.stop();
        effect.stoppedAt = effect.elapsed;
      }
      effect.instance.update(deltaSeconds);
      if (shouldRemovePixelFx(effect.elapsed, effect.maxDuration, effect.instance.done())) {
        this.release(effect.key);
        continue;
      }
      if (effect.renderAccum >= renderInterval) {
        effect.renderAccum %= renderInterval;
        this.render(effect);
      }
    }
  }

  public clear(): void {
    [...this.active.keys()].forEach((key) => this.release(key));
  }

  public destroy(): void {
    this.clear();
    for (const list of this.pool.values()) {
      for (const surface of list) {
        surface.image.destroy();
        surface.texture.destroy();
        surface.canvas.width = 1;
        surface.canvas.height = 1;
      }
    }
    this.pool.clear();
  }

  private acquireSurface(w: number, h: number): PooledSurface | undefined {
    const sizeKey = `${w}x${h}`;
    const bucket = this.pool.get(sizeKey);
    if (bucket && bucket.length > 0) {
      return bucket.pop();
    }
    const key = 'pixelfx-' + this.sequence++;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    const imageData = context.createImageData(w, h);
    const texture = this.scene.textures.addCanvas(key, canvas);
    if (!texture) return undefined;
    const image = this.scene.add.image(0, 0, texture).setOrigin(0.5).setDepth(900).setVisible(false);
    return { key, sizeKey, w, h, canvas, context, imageData, texture, image };
  }

  private render(effect: ActivePixelFx): void {
    clearFrame(effect.frame);
    effect.instance.draw(effect.frame);
    // Write directly into the reused ImageData buffer — zero per-frame allocations!
    composite(effect.frame, effect.surface.imageData.data, null, 1);
    effect.surface.context.putImageData(effect.surface.imageData, 0, 0);
    effect.surface.texture.refresh();
  }

  private release(key: string): void {
    const effect = this.active.get(key);
    if (!effect) return;
    effect.surface.image.setVisible(false);
    this.active.delete(key);
    const bucket = this.pool.get(effect.surface.sizeKey) ?? [];
    if (bucket.length < 12) {
      bucket.push(effect.surface);
      this.pool.set(effect.surface.sizeKey, bucket);
    } else {
      effect.surface.image.destroy();
      effect.surface.texture.destroy();
      effect.surface.canvas.width = 1;
      effect.surface.canvas.height = 1;
    }
  }
}
