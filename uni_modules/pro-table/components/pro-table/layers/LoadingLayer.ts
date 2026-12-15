/**
 * layers/LoadingLayer.ts
 * Canvas 绘制的 Loading 遮罩层（zIndex=80，覆盖所有内容层）。
 *
 * 两种视觉模式（自动判断）：
 *   - 初始加载（无数据）：不透明背景 + 旋转圆弧 + 文字
 *   - 数据刷新（有数据）：半透明遮罩 + 旋转圆弧 + 文字
 *
 * 加载动画通过每帧递增旋转角度实现，持续调用 scheduleRender 驱动动画循环。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'

export class LoadingLayer implements ITableLayer {
  readonly name = 'loading'
  readonly zIndex = 80
  isDirty = true

  private _loading = false
  private _hasData = true
  private _angle = 0
  private _scheduleRender: () => void

  constructor(scheduleRender: () => void) {
    this._scheduleRender = scheduleRender
  }

  markDirty() { this.isDirty = true }

  get isLoading() { return this._loading }

  setLoading(loading: boolean, hasData: boolean) {
    if (this._loading === loading && this._hasData === hasData) return
    this._loading = loading
    this._hasData = hasData
    this.isDirty = true
    if (loading) this._scheduleRender()
  }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    if (!this._loading) return

    const { scroll, container } = ctx

    // Undo scroll translation → draw in screen coordinates
    r.save()
    r.translate(scroll.left, scroll.top)

    const x = 0
    const y = 0
    const w = container.w
    const h = container.h
    if (h <= 0) { r.restore(); return }

    // Background mask
    if (this._hasData) {
      r.setFillStyle('rgba(255,255,255,0.55)')
    } else {
      r.setFillStyle(ctx.options.bodyBgColor)
    }
    r.fillRect(x, y, w, h)

    // Spinner: rotating arc
    const cx = x + w / 2
    const cy = y + h / 2
    const radius = 14
    this._angle = (this._angle + 8) % 360
    const startAngle = (this._angle * Math.PI) / 180
    const sweepAngle = Math.PI * 1.5 // 270°

    r.setStrokeStyle('#1677ff')
    r.setLineWidth(2.5)
    r.beginPath()
    r.arc(cx, cy, radius, startAngle, startAngle + sweepAngle)
    r.stroke()

    // Text below spinner
    r.setFillStyle('#999')
    r.setFontSize(12)
    r.setTextAlign('center')
    r.setTextBaseline('top')
    r.fillText('加载中…', cx, cy + radius + 10)

    r.restore()

    // Continue animation loop
    this._scheduleRender()
  }
}
