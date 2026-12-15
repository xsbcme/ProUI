/**
 * layers/ShadowLayer.ts
 * 阴影层（zIndex=55）：固定列边缘和固定区域（表头 + 顶部/底部固定行）的投影提示。
 *
 * 绘制顺序（绘制最晚，覆盖所有内容层）：
 *   - 左/右固定列竖向阴影：从 fixedLeftShadowY / fixedRightShadowY 起到底部
 *   - 顶部横向阴影：从 headerHeight + zones.topH 向下渐隐（已纵向滚动时显示）
 *   - 底部横向阴影：从 viewport.h - zones.botH 向上渐隐（有底部固定行且未滚动到底时显示）
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'

const SHADOW_W = 8

export class ShadowLayer implements ITableLayer {
  readonly name = 'shadow'
  readonly zIndex = 55
  isDirty = true

  markDirty() { this.isDirty = true }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    const { layout, scroll, viewport, zones } = ctx
    const { headerHeight, headerRowHeight, fixedLeftWidth, fixedRightWidth, fixedLeftShadowY, fixedRightShadowY } = layout

    // 阴影都是固定位置——还原到屏幕坐标
    r.save()
    r.translate(scroll.left, scroll.top)

    // 左冻结列右侧阴影（已滚动时才显示）
    if (fixedLeftWidth > 0 && scroll.left > 0) {
      const gx = fixedLeftWidth
      const grad = _makeLinearGradient(r, gx, gx + SHADOW_W, false)
      if (grad) {
        r.setFillStyle(grad)
        r.fillRect(gx, fixedLeftShadowY, SHADOW_W, viewport.h - fixedLeftShadowY)
      } else {
        r.setGlobalAlpha(0.15)
        r.setFillStyle('#000000')
        r.fillRect(gx, fixedLeftShadowY, SHADOW_W, viewport.h - fixedLeftShadowY)
        r.setGlobalAlpha(1)
      }
    }

    // 右冻结列左侧阴影（右侧还有内容未滚动到时才显示）
    if (fixedRightWidth > 0) {
      const maxScrollLeft = Math.max(0, layout.totalWidth - viewport.w)
      if (scroll.left < maxScrollLeft - 1) {
        const rightStart = Math.min(viewport.w - fixedRightWidth, layout.totalWidth - fixedRightWidth)
        const gx = rightStart - SHADOW_W
        const grad = _makeLinearGradient(r, gx + SHADOW_W, gx, false)
        if (grad) {
          r.setFillStyle(grad)
          r.fillRect(gx, fixedRightShadowY, SHADOW_W, viewport.h - fixedRightShadowY)
        } else {
          r.setGlobalAlpha(0.15)
          r.setFillStyle('#000000')
          r.fillRect(gx, fixedRightShadowY, SHADOW_W, viewport.h - fixedRightShadowY)
          r.setGlobalAlpha(1)
        }
      }
    }

    // 表头+顶部固定行底部阴影（已纵向滚动时才显示）
    if (scroll.top > 0) {
      const gy = headerHeight + zones.topH
      const grad = _makeLinearGradient(r, gy, gy + SHADOW_W, true)
      if (grad) {
        r.setFillStyle(grad)
        r.fillRect(0, gy, viewport.w, SHADOW_W)
      } else {
        r.setGlobalAlpha(0.1)
        r.setFillStyle('#000000')
        r.fillRect(0, gy, viewport.w, SHADOW_W)
        r.setGlobalAlpha(1)
      }
    }

    // 底部固定行顶部阴影（有底部固定行，且 body 尚未滚动到底时显示）
    if (zones.botH > 0) {
      const bodyViewH = viewport.h - headerHeight - zones.topH - zones.botH
      const maxScrollTop = Math.max(0, layout.bodyHeight - bodyViewH)
      if (scroll.top < maxScrollTop - 1) {
        const gy = viewport.h - zones.botH
        // 渐变：从 gy（不透明，固定行上边）向上淡出到 gy-SHADOW_W（透明）
        const grad = _makeLinearGradient(r, gy, gy - SHADOW_W, true)
        if (grad) {
          r.setFillStyle(grad)
          r.fillRect(0, gy - SHADOW_W, viewport.w, SHADOW_W)
        } else {
          r.setGlobalAlpha(0.1)
          r.setFillStyle('#000000')
          r.fillRect(0, gy - SHADOW_W, viewport.w, SHADOW_W)
          r.setGlobalAlpha(1)
        }
      }
    }

    r.restore()
  }
}

/** 创建线性渐变（仅 Canvas2dRenderer / type="2d" 下可用）。旧 API 返回 null 以触发降级。 */
function _makeLinearGradient(
  r: IRenderer,
  from: number,
  to: number,
  vertical: boolean
): string | null {
  // IRenderer 接口没有 createLinearGradient，只有 Canvas2dRenderer 内部的 _ctx 才有。
  // 通过 (r as any)._ctx 尝试访问；若不可用则返回 null 触发半透明降级方案。
  const raw = (r as any)._ctx
  if (!raw?.createLinearGradient) return null
  try {
    const g = vertical
      ? raw.createLinearGradient(0, from, 0, to)
      : raw.createLinearGradient(from, 0, to, 0)
    g.addColorStop(0, 'rgba(0,0,0,0.15)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    return g
  } catch {
    return null
  }
}
