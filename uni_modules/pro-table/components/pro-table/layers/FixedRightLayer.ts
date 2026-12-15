/**
 * layers/FixedRightLayer.ts
 * 右冻结列层（zIndex=45）
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import { _drawFixedCell } from './fixedCellHelper'
import { BodySpanMask, buildColOffsets } from './spanHelper'

export interface FixedRightLayerOptions {
  enableStriped: boolean
  enableHover: boolean
  hoveredRowIndex: number
  enableColHover: boolean
  hoveredColKey: string
}

export class FixedRightLayer implements ITableLayer {
  readonly name = 'fixed-right'
  readonly zIndex = 45
  isDirty = true

  constructor(private _lo: FixedRightLayerOptions) {}

  markDirty() { this.isDirty = true }
  updateOptions(opts: Partial<FixedRightLayerOptions>) { Object.assign(this._lo, opts) }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    const { layout, scroll, viewport, zones, rows, virtual, options } = ctx
    const { headerHeight, fixedRightWidth, rowOffsets, rowHeights } = layout
    const fixedRight = layout.cols.fixedRight
    if (fixedRight.length === 0 || fixedRightWidth <= 0) return

    const bodyH = viewport.h - headerHeight - zones.topH - zones.botH
    const rightStart = Math.min(viewport.w - fixedRightWidth, layout.totalWidth - fixedRightWidth)

    r.save()
    r.translate(scroll.left, 0)
    r.beginPath()
    r.rect(rightStart, headerHeight + zones.topH + scroll.top, fixedRightWidth + 1, bodyH)
    r.clip()

    r.setFillStyle(options.bodyBgColor)
    r.fillRect(rightStart, headerHeight + zones.topH + scroll.top, fixedRightWidth, bodyH)

    const { rowStart, rowEnd } = virtual
    const data = rows.body

    const colOffsets = buildColOffsets(fixedRight)
    const hasSpans = fixedRight.some(g => typeof g.col.span === 'function')
    const spanMask = hasSpans ? new BodySpanMask(data, fixedRight, rowStart, rowEnd) : null

    const getCellDims = (ri: number, ci: number, cs: number, rs: number) => ({
      drawW: colOffsets[ci + cs] - colOffsets[ci],
      drawH: rowOffsets[Math.min(ri + rs, data.length)] - rowOffsets[ri],
    })

    // Pass 1: row backgrounds
    for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
      const rowH = rowHeights[i]
      const rowY = headerHeight + zones.topH + rowOffsets[i]
      if (this._lo.enableStriped && i % 2 === 1) {
        r.setFillStyle(options.stripedBgColor)
        r.fillRect(rightStart, rowY, fixedRightWidth, rowH)
      }
      const customBg = options.rowBgColor?.(data[i], i)
      if (customBg) {
        r.setFillStyle(customBg)
        r.fillRect(rightStart, rowY, fixedRightWidth, rowH)
      }
      if (ctx.rowSelect?.selectedKeys.has(i)) {
        r.setFillStyle('rgba(24,144,255,0.08)')
        r.fillRect(rightStart, rowY, fixedRightWidth, rowH)
      }
    }

    // Pass 1b: normalize merged cell backgrounds
    if (spanMask) {
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        for (let j = 0; j < fixedRight.length; j++) {
          if (spanMask.isMasked(i, j)) continue
          const span = spanMask.getSpan(i, j)
          if (span.rowspan <= 1) continue
          const cellY = headerHeight + zones.topH + rowOffsets[i]
          const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
          r.setFillStyle(options.bodyBgColor)
          r.fillRect(rightStart + colOffsets[j], cellY, drawW, drawH)
          if (this._lo.enableStriped && i % 2 === 1) {
            r.setFillStyle(options.stripedBgColor)
            r.fillRect(rightStart + colOffsets[j], cellY, drawW, drawH)
          }
          const cBg = options.rowBgColor?.(data[i], i)
          if (cBg) {
            r.setFillStyle(cBg)
            r.fillRect(rightStart + colOffsets[j], cellY, drawW, drawH)
          }
        }
      }
    }

    // col hover (under row hover)
    if (this._lo.enableColHover && this._lo.hoveredColKey) {
      const hovColIdx = fixedRight.findIndex(g => g.col.key === this._lo.hoveredColKey)
      if (hovColIdx >= 0) {
        r.setFillStyle(options.hoverColBgColor)
        r.fillRect(rightStart + colOffsets[hovColIdx], headerHeight + zones.topH, fixedRight[hovColIdx].width, layout.bodyHeight)
      }
    }

    // row hover (overrides col hover at intersection)
    if (this._lo.enableHover && this._lo.hoveredRowIndex >= 0) {
      const hovIdx = this._lo.hoveredRowIndex
      if (hovIdx >= rowStart && hovIdx <= rowEnd && hovIdx < data.length) {
        let hovY = headerHeight + zones.topH + rowOffsets[hovIdx]
        let hovH = rowHeights[hovIdx]
        if (spanMask) {
          const { topRow, botRow } = spanMask.getHoverRowRange(hovIdx, data.length)
          hovY = headerHeight + zones.topH + rowOffsets[topRow]
          hovH = rowOffsets[Math.min(botRow + 1, data.length)] - rowOffsets[topRow]
        }
        r.setFillStyle(options.hoverRowBgColor)
        r.fillRect(rightStart, hovY, fixedRightWidth, hovH)
      }
    }

    // cell backgrounds cellBgColor (span-aware; drawn after hover so animation is never covered)
    if (options.cellBgColor) {
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        const rowY = headerHeight + zones.topH + rowOffsets[i]
        for (let j = 0; j < fixedRight.length; j++) {
          if (spanMask?.isMasked(i, j)) continue
          const { col } = fixedRight[j]
          const dynamicBg = options.cellBgColor(data[i], i, col.key)
          const bg = dynamicBg ?? col.cellBgColor
          if (!bg) continue
          const span = spanMask?.getSpan(i, j) ?? { colspan: 1, rowspan: 1 }
          const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
          r.setFillStyle(bg)
          r.fillRect(rightStart + colOffsets[j], rowY, drawW, drawH)
        }
      }
    }

    // Pass 3: cell content (span-aware)
    for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
      const rowY = headerHeight + zones.topH + rowOffsets[i]
      for (let j = 0; j < fixedRight.length; j++) {
        if (spanMask?.isMasked(i, j)) continue
        const { col } = fixedRight[j]
        const span = spanMask?.getSpan(i, j) ?? { colspan: 1, rowspan: 1 }
        const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
        _drawFixedCell(r, col, data[i], rightStart + colOffsets[j], rowY, drawW, drawH, i, options, undefined, layout.cellHeight)
      }
    }

    // Partial rowspans
    if (spanMask) {
      for (const ps of spanMask.partialSpans) {
        if (ps.colIdx + ps.colspan > fixedRight.length) continue
        const rowY = headerHeight + zones.topH + rowOffsets[rowStart]
        const endRow = Math.min(ps.srcRowIdx + ps.rowspan - 1, rowEnd, data.length - 1)
        const drawW = colOffsets[ps.colIdx + ps.colspan] - colOffsets[ps.colIdx]
        const drawH = rowOffsets[endRow + 1] - rowOffsets[rowStart]
        // Clear stripe/rowBg fragments inside partial span area
        r.setFillStyle(options.bodyBgColor)
        r.fillRect(rightStart + colOffsets[ps.colIdx], rowY, drawW, drawH)
        if (this._lo.enableStriped && ps.srcRowIdx % 2 === 1) {
          r.setFillStyle(options.stripedBgColor)
          r.fillRect(rightStart + colOffsets[ps.colIdx], rowY, drawW, drawH)
        }
        const psBgRow = options.rowBgColor?.(data[ps.srcRowIdx], ps.srcRowIdx)
        if (psBgRow) {
          r.setFillStyle(psBgRow)
          r.fillRect(rightStart + colOffsets[ps.colIdx], rowY, drawW, drawH)
        }
        const { col } = fixedRight[ps.colIdx]
        const psCellBg = options.cellBgColor?.(data[ps.srcRowIdx], ps.srcRowIdx, col.key) ?? col.cellBgColor
        if (psCellBg) {
          r.setFillStyle(psCellBg)
          r.fillRect(rightStart + colOffsets[ps.colIdx], rowY, drawW, drawH)
        }
        _drawFixedCell(r, col, data[ps.srcRowIdx],
          rightStart + colOffsets[ps.colIdx], rowY, drawW, drawH,
          ps.srcRowIdx, options, undefined, layout.cellHeight)
      }
    }

    // Pass 3: borders
    r.setStrokeStyle(options.borderColor)
    r.setLineWidth(1)
    r.beginPath()
    if (spanMask) {
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        const rowY = headerHeight + zones.topH + rowOffsets[i]
        for (let j = 0; j < fixedRight.length; j++) {
          if (spanMask.isMasked(i, j)) continue
          const span = spanMask.getSpan(i, j)
          const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
          const cellX = rightStart + colOffsets[j]
          r.moveTo(cellX + drawW + 0.5, rowY)
          r.lineTo(cellX + drawW + 0.5, rowY + drawH)
          r.moveTo(cellX, rowY + drawH + 0.5)
          r.lineTo(cellX + drawW, rowY + drawH + 0.5)
        }
      }
    } else {
      const maxScrollX = Math.max(0, layout.totalWidth - viewport.w)
      if (scroll.left >= maxScrollX - 1) {
        r.moveTo(rightStart + 0.5, headerHeight + zones.topH)
        r.lineTo(rightStart + 0.5, headerHeight + zones.topH + layout.bodyHeight)
      }
      let colX = rightStart
      for (let gi = 0; gi < fixedRight.length - 1; gi++) {
        colX += fixedRight[gi].width
        r.moveTo(colX + 0.5, headerHeight + zones.topH)
        r.lineTo(colX + 0.5, headerHeight + zones.topH + layout.bodyHeight)
      }
      r.moveTo(rightStart + fixedRightWidth + 0.5, headerHeight + zones.topH)
      r.lineTo(rightStart + fixedRightWidth + 0.5, headerHeight + zones.topH + layout.bodyHeight)
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        const rowY = headerHeight + zones.topH + rowOffsets[i] + rowHeights[i]
        r.moveTo(rightStart, rowY + 0.5)
        r.lineTo(rightStart + fixedRightWidth, rowY + 0.5)
      }
    }
    r.stroke()

    // Repair: redraw bottom border of fixed-top rows (overwritten by bg fill)
    if (zones.topH > 0) {
      r.setStrokeStyle(options.borderColor)
      r.setLineWidth(1)
      r.beginPath()
      r.moveTo(rightStart, headerHeight + zones.topH + scroll.top + 0.5)
      r.lineTo(rightStart + fixedRightWidth, headerHeight + zones.topH + scroll.top + 0.5)
      r.stroke()
    }

    r.restore()
  }
}