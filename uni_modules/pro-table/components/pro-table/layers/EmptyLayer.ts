/**
 * layers/EmptyLayer.ts
 * 空数据提示层（zIndex=75，低于 LoadingLayer=80，高于 Tooltip=70）。
 *
 * 当表体数据为空且不处于加载中时，在 body 区域居中绘制空状态图标与文字。
 * 绘制坐标还原到屏幕坐标（与 LoadingLayer 保持一致）。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'

export class EmptyLayer implements ITableLayer {
  readonly name = 'empty'
  readonly zIndex = 75
  isDirty = true

  private _empty = false

  markDirty() { this.isDirty = true }

  setEmpty(empty: boolean) {
    if (this._empty === empty) return
    this._empty = empty
    this.isDirty = true
  }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    if (!this._empty) return

    const { scroll, container, layout, zones } = ctx

    // body 区域（逻辑坐标，排除表头和固定行）
    const bodyTop = layout.headerHeight + zones.topH
    const bodyH   = container.h - bodyTop - zones.botH
    // 宽度严格等于表格列宽之和，不超出表头范围
    const bodyW   = layout.totalWidth
    if (bodyH <= 0) return

    r.save()

    // 背景仅覆盖表格列宽范围（逻辑坐标）
    r.setFillStyle(ctx.options.bodyBgColor)
    r.fillRect(0, bodyTop, bodyW, bodyH)

    // 图标/文字：居中于「可视区与表格宽度的交集」
    //   totalWidth >= containerW 时 → 居中于可视区中心
    //   totalWidth <  containerW 时 → 居中于表格内容中心（scrollLeft 此时必为 0）
    const visibleRight = Math.min(scroll.left + container.w, layout.totalWidth)
    const cx = (scroll.left + visibleRight) / 2
    const cy = bodyTop + bodyH / 2

    // 圆形图标背景
    const iconR = 22
    r.setFillStyle('rgba(0,0,0,0.04)')
    r.beginPath()
    r.arc(cx, cy - 18, iconR, 0, Math.PI * 2)
    r.fill()

    // 空盒子外框
    const bx = cx - 14
    const by = cy - 32
    const bw = 28
    const bh = 22
    r.setStrokeStyle('rgba(0,0,0,0.2)')
    r.setLineWidth(1.5)
    r.setLineDash([])
    r.beginPath()
    r.rect(bx, by, bw, bh)
    r.stroke()

    // 内部横线装饰
    r.setStrokeStyle('rgba(0,0,0,0.12)')
    r.setLineWidth(1)
    r.beginPath()
    r.moveTo(bx + 4, by + 7)
    r.lineTo(bx + bw - 4, by + 7)
    r.stroke()
    r.beginPath()
    r.moveTo(bx + 4, by + 13)
    r.lineTo(bx + bw - 10, by + 13)
    r.stroke()

    // 文字
    r.setFillStyle('#c0c4cc')
    r.setFontSize(13)
    r.setTextAlign('center')
    r.setTextBaseline('top')
    r.fillText('暂无数据', cx, cy + 8)

    r.restore()
  }
}
