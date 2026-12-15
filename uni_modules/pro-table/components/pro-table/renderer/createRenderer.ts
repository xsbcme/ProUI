import type { IRenderer } from './IRenderer'
import { Canvas2dRenderer } from './Canvas2dRenderer'
import { UniLegacyRenderer } from './UniLegacyRenderer'

/**
 * createRenderer — 渲染器工厂。
 *
 * @param ctx     canvas 上下文
 * @param legacy  是否使用旧 API，默认 false
 */
export function createRenderer(
  ctx: any,
  legacy: boolean,
): IRenderer {
  if (legacy) return new UniLegacyRenderer(ctx)
  return new Canvas2dRenderer(ctx as CanvasRenderingContext2D)
}
