/**
 * layers/OverlayLayer.ts
 * 自定义覆盖绘制层。
 *
 * 支持三个区域（body / fixedTop / fixedBottom），各自独立：
 *   - body overlay (zIndex=10)：绘制在 BodyLayer 之上，clip 到 body 滚动区域
 *   - fixedTop overlay (zIndex=25)：绘制在 FixedTopLayer 之上，clip 到顶部固定行区域
 *   - fixedBottom overlay (zIndex=52)：绘制在 FixedBottomLayer 之上，clip 到底部固定行区域
 *
 * 用户通过提供回调函数接收 OverlayDrawPayload（由 LayerDrawHelper 封装），
 * 可使用 getColIndexByKey / getCellCenter / drawCircle / drawPolyline 等高层 API。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import type { DrawRegion } from './LayerDrawHelper'
import type { OverlayDrawPayload } from '../types'
import { LayerDrawHelper } from './LayerDrawHelper'

export class OverlayLayer implements ITableLayer {
  readonly name: string
  readonly zIndex: number
  isDirty = true

  private readonly _region: DrawRegion
  private _callback: ((payload: OverlayDrawPayload) => void) | null = null

  /**
   * @param region   绘制区域
   * @param callback 用户回调
   */
  constructor(region: DrawRegion, callback?: (payload: OverlayDrawPayload) => void) {
    this._region = region
    this._callback = callback ?? null

    switch (region) {
      case 'body':
        this.name = 'overlay-body'
        this.zIndex = 10
        break
      case 'fixedTop':
        this.name = 'overlay-fixed-top'
        this.zIndex = 25
        break
      case 'fixedBottom':
        this.name = 'overlay-fixed-bottom'
        this.zIndex = 52
        break
    }
  }

  markDirty() { this.isDirty = true }

  setCallback(cb: ((payload: OverlayDrawPayload) => void) | null) {
    this._callback = cb
    this.isDirty = true
  }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    if (!this._callback) return

    const helper = new LayerDrawHelper(r, ctx, this._region)
    const { layout, scroll, viewport, zones } = ctx
    const { fixedLeftWidth, fixedRightWidth } = layout
    const rsStart = Math.min(viewport.w - fixedRightWidth, layout.totalWidth - fixedRightWidth)
    const mainAreaX = fixedLeftWidth
    const mainAreaW = rsStart - mainAreaX

    r.save()

    // 根据区域设置 clip 和坐标变换，clip 限制在 main 区域（排除 fixedLeft / fixedRight）
    switch (this._region) {
      case 'body': {
        const bodyTop = layout.headerHeight + zones.topH
        const bodyH = viewport.h - layout.headerHeight - zones.topH - zones.botH
        // body 在逻辑坐标系中绘制（LayerManager 已应用 translate(-scrollLeft, -scrollTop)）
        r.beginPath()
        r.rect(mainAreaX + scroll.left, bodyTop + scroll.top, mainAreaW, bodyH)
        r.clip()
        break
      }
      case 'fixedTop': {
        // fixedTop 固定在表头下方，需抵消全局滚动偏移
        r.translate(scroll.left, scroll.top)
        r.beginPath()
        r.rect(mainAreaX, layout.headerHeight, mainAreaW, zones.topH)
        r.clip()
        r.translate(-scroll.left, 0)
        break
      }
      case 'fixedBottom': {
        // fixedBottom 固定在视口底部
        r.translate(scroll.left, scroll.top)
        r.beginPath()
        r.rect(mainAreaX, viewport.h - zones.botH, mainAreaW, zones.botH)
        r.clip()
        r.translate(-scroll.left, 0)
        break
      }
    }

    const payload: OverlayDrawPayload = {
      renderer: r,
      getColIndexByKey: (key) => helper.getColIndexByKey(key),
      getCellRect: (colIndex, rowIndex) => helper.getCellRect(colIndex, rowIndex),
      getCellCenter: (colIndex, rowIndex) => helper.getCellCenter(colIndex, rowIndex),
      getCellRadius: (colIndex) => helper.getCellRadius(colIndex),
      getRowHeight: (rowIndex) => helper.getRowHeight(rowIndex),
      getRowCount: () => helper.getRowCount(),
      getColBounds: (colIndex) => helper.getColBounds(colIndex),
      getRowBounds: (rowIndex) => helper.getRowBounds(rowIndex),
      getColCount: () => helper.getColCount(),
      drawCircle: (x, y, rd, color, opts) => helper.drawCircle(x, y, rd, color, opts),
      drawRoundRect: (x, y, w, h, radius, fillColor, strokeColor, lineWidth) => helper.drawRoundRect(x, y, w, h, radius, fillColor, strokeColor, lineWidth),
      drawRect: (x, y, w, h, color, alpha) => helper.drawRect(x, y, w, h, color, alpha),
      drawPolyline: (points, color, lineWidth) => helper.drawPolyline(points, color, lineWidth),
      drawSmoothLine: (points, color, lineWidth) => helper.drawSmoothLine(points, color, lineWidth),
      drawArea: (points, baseY, fillColor, alpha) => helper.drawArea(points, baseY, fillColor, alpha),
      drawHLine: (x1, x2, y, color, lineWidth, dash) => helper.drawHLine(x1, x2, y, color, lineWidth, dash),
      drawVLine: (x, y1, y2, color, lineWidth, dash) => helper.drawVLine(x, y1, y2, color, lineWidth, dash),
      drawLine: (x1, y1, x2, y2, color, lineWidth) => helper.drawLine(x1, y1, x2, y2, color, lineWidth),
      drawCellBg: (colIndex, rowIndex, color) => helper.drawCellBg(colIndex, rowIndex, color),
      drawText: (text, x, y, opts) => helper.drawText(text, x, y, opts),
      measureText: (text, fontSize) => helper.measureText(text, fontSize),
      drawCellCircle: (colIndex, rowIndex, color, opts) => helper.drawCellCircle(colIndex, rowIndex, color, opts),
      drawCellText: (colIndex, rowIndex, text, opts) => helper.drawCellText(colIndex, rowIndex, text, opts),
      drawCellBadge: (colIndex, rowIndex, text, bgColor, textColor) => helper.drawCellBadge(colIndex, rowIndex, text, bgColor, textColor),
      drawColBg: (colIndex, color, alpha) => helper.drawColBg(colIndex, color, alpha),
      drawRowBg: (rowIndex, color, alpha) => helper.drawRowBg(rowIndex, color, alpha),
      get visibleRowRange() { return helper.visibleRowRange },
      get visibleColRange() { return helper.visibleColRange },
      isRowVisible: (rowIndex) => helper.isRowVisible(rowIndex),
      isColVisible: (colIndex) => helper.isColVisible(colIndex),
    }

    try {
      this._callback(payload)
    } catch (e) {
      console.error('[pro-table] OverlayLayer: callback error:', e)
    }

    r.restore()
  }
}
