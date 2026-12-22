declare module '@/vendor/pixelfx/core/index.js' {
  export interface PixelFxFrame {
    w: number;
    h: number;
    ox: number;
    oy: number;
    color: Uint32Array;
    light: Uint32Array;
  }

  export interface PixelFxMeta {
    id?: string;
    name?: string;
    duration?: number;
    loop?: boolean;
    size?: [number, number];
    origin?: [number, number];
    options?: Record<string, unknown>;
  }

  export interface PixelFxModule {
    meta?: PixelFxMeta;
    create?: (opts: Record<string, unknown>) => unknown;
    update?: (dt: number, opts: Record<string, unknown>) => void;
    draw?: (p: unknown, t: number, opts: Record<string, unknown>) => void;
  }

  export interface PixelFxInstance {
    meta: PixelFxMeta;
    options: Record<string, unknown>;
    readonly t: number;
    update(dt: number): void;
    draw(frame: PixelFxFrame, layer?: 'front' | 'back'): void;
    stop(): void;
    done(): boolean;
  }

  export function createFrame(w: number, h: number, ox?: number, oy?: number): PixelFxFrame;
  export function clearFrame(f: PixelFxFrame): PixelFxFrame;
  export function createFx(mod: PixelFxModule, opts?: Record<string, unknown>): PixelFxInstance;
  export function composite(
    f: PixelFxFrame,
    out: Uint8ClampedArray,
    bg?: number | Uint32Array | null,
    lightK?: number
  ): Uint8ClampedArray;
}

declare module '@/vendor/pixelfx/fx/index.js' {
  import type { PixelFxModule } from '@/vendor/pixelfx/core/index.js';
  export const effects: Record<string, PixelFxModule>;
  export const categories: unknown[];
}
