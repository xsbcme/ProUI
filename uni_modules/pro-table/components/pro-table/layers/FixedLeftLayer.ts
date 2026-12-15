/**
 * layers/FixedLeftLayer.ts
 * 左冻结列层（zIndex=40）：水平滚动时内容位置固定。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import type { RowData } from '../types'
import { _drawFixedCell } from './fixedCellHelper'
import { _drawTreeIndent } from './BodyLayer'
import { BodySpanMask, buildColOffsets } from './spanHelper'

export interface FixedLeftLayerOptions {
  enableStriped: boolean
  enableHover: boolean
  hoveredRowIndex: number
  enableColHover: boolean
  hoveredColKey: string
}

export class FixedLeftLayer implements ITableLayer {
  readonly name = 'fixed-left'
  readonly zIndex = 40
  isDirty = true

  constructor(private _lo: FixedLeftLayerOptions) {}

  markDirty() { this.isDirty = true }
  updateOptions(opts: Partial<FixedLeftLayerOptions>) { Object.assign(this._lo, opts) }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    const { layout, scroll, viewport, zones, rows, virtual, options } = ctx
    const { headerHeight, fixedLeftWidth, rowOffsets, rowHeights } = layout
    const fixedLeft = layout.cols.fixedLeft
    if (fixedLeft.length === 0 || fixedLeftWidth <= 0) return

    const bodyTop = headerHeight + zones.topH
    const bodyH = viewport.h - headerHeight - zones.topH - zones.botH

    r.save()
    r.translate(scroll.left, 0)
    r.beginPath()
    r.rect(0, headerHeight + zones.topH + scroll.top, fixedLeftWidth + 1, bodyH)
    r.clip()

    r.setFillStyle(options.bodyBgColor)
    r.fillRect(0, bodyTop + scroll.top, fixedLeftWidth, bodyH)

    const { rowStart, rowEnd } = virtual
    const data = rows.body

    const colOffsets = buildColOffsets(fixedLeft)
    const hasSpans = fixedLeft.some(g => typeof g.col.span === 'function')
    const spanMask = hasSpans ? new BodySpanMask(data, fixedLeft, rowStart, rowEnd) : null

    const getCellDims = (ri: number, ci: number, cs: number, rs: number) => ({
      drawW: colOffsets[ci + cs] - colOffsets[ci],
      drawH: rowOffsets[Math.min(ri + rs, data.length)] - rowOffsets[ri],
    })

    // Pass 1: row backgrounds
    for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
      const rowH = rowHeights[i]
      const rowY = bodyTop + rowOffsets[i]
      if (this._lo.enableStriped && i % 2 === 1) {
        r.setFillStyle(options.stripedBgColor)
        r.fillRect(0, rowY, fixedLeftWidth, rowH)
      }
      const customBg = options.rowBgColor?.(data[i], i)
      if (customBg) {
        r.setFillStyle(customBg)
        r.fillRect(0, rowY, fixedLeftWidth, rowH)
      }
      if (ctx.rowSelect?.selectedKeys.has(i)) {
        r.setFillStyle('rgba(24,144,255,0.08)')
        r.fillRect(0, rowY, fixedLeftWidth, rowH)
      }
    }

    // Pass 1b: normalize merged cell backgrounds
    if (spanMask) {
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        for (let j = 0; j < fixedLeft.length; j++) {
          if (spanMask.isMasked(i, j)) continue
          const span = spanMask.getSpan(i, j)
          if (span.rowspan <= 1) continue
          const cellY = bodyTop + rowOffsets[i]
          const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
          r.setFillStyle(options.bodyBgColor)
          r.fillRect(colOffsets[j], cellY, drawW, drawH)
          if (this._lo.enableStriped && i % 2 === 1) {
            r.setFillStyle(options.stripedBgColor)
            r.fillRect(colOffsets[j], cellY, drawW, drawH)
          }
          const cBg = options.rowBgColor?.(data[i], i)
          if (cBg) {
            r.setFillStyle(cBg)
            r.fillRect(colOffsets[j], cellY, drawW, drawH)
          }
        }
      }
    }

    // col hover (under row hover)
    if (this._lo.enableColHover && this._lo.hoveredColKey) {
      const hovColIdx = fixedLeft.findIndex(g => g.col.key === this._lo.hoveredColKey)
      if (hovColIdx >= 0) {
        r.setFillStyle(options.hoverColBgColor)
        r.fillRect(colOffsets[hovColIdx], bodyTop, fixedLeft[hovColIdx].width, layout.bodyHeight)
      }
    }

    // row hover (overrides col hover at intersection)
    if (this._lo.enableHover && this._lo.hoveredRowIndex >= 0) {
      const hovIdx = this._lo.hoveredRowIndex
      if (hovIdx >= rowStart && hovIdx <= rowEnd && hovIdx < data.length) {
        let hovY = bodyTop + rowOffsets[hovIdx]
        let hovH = rowHeights[hovIdx]
        if (spanMask) {
          const { topRow, botRow } = spanMask.getHoverRowRange(hovIdx, data.length)
          hovY = bodyTop + rowOffsets[topRow]
          hovH = rowOffsets[Math.min(botRow + 1, data.length)] - rowOffsets[topRow]
        }
        r.setFillStyle(options.hoverRowBgColor)
        r.fillRect(0, hovY, fixedLeftWidth, hovH)
      }
    }

    // cell backgrounds cellBgColor (span-aware; drawn after hover so animation is never covered)
    if (options.cellBgColor) {
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        const rowY = bodyTop + rowOffsets[i]
        for (let j = 0; j < fixedLeft.length; j++) {
          if (spanMask?.isMasked(i, j)) continue
          const { col } = fixedLeft[j]
          const dynamicBg = options.cellBgColor(data[i], i, col.key)
          const bg = dynamicBg ?? col.cellBgColor
          if (!bg) continue
          const span = spanMask?.getSpan(i, j) ?? { colspan: 1, rowspan: 1 }
          const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
          r.setFillStyle(bg)
          r.fillRect(colOffsets[j], rowY, drawW, drawH)
        }
      }
    }

    // Pass 3: cell content (span-aware)
    const treeInfo = ctx.treeInfo
    for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
      const rowY = bodyTop + rowOffsets[i]
      for (let j = 0; j < fixedLeft.length; j++) {
        if (spanMask?.isMasked(i, j)) continue
        const { col } = fixedLeft[j]
        const span = spanMask?.getSpan(i, j) ?? { colspan: 1, rowspan: 1 }
        const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
        // 树形缩进 + 展开图标
        let treePad = 0
        const cellX = colOffsets[j]
        if (treeInfo && col.key === treeInfo.treeColumnKey) {
          const row = data[i]
          const level: number = row.__level__ ?? 0
          const hasChildren: boolean = !!row.__hasChildren__
          const expanded: boolean = !!row.__expanded__
          // FixedLeftLayer 的坐标已 translate(scrollLeft, 0)，屏幕坐标转换不同
          const regArea = (key: string, lx: number, ly: number, lw: number, lh: number,
                           onClick: (row: RowData, rowIndex: number) => void) => {
            ctx.clickAreaRegistry.register({
              screenX: cellX + lx,         // FixedLeft 不随 scrollLeft 滚动
              screenY: rowY + ly - ctx.scroll.top,
              width: lw, height: lh,
              key, cellKey: `${col.key}:${i}`,
              onClick, row: data[i], rowIndex: i,
            })
          }
          treePad = _drawTreeIndent(r, treeInfo, row, level, hasChildren, expanded, cellX, rowY, drawW, drawH, options, regArea)
        }
        const textW = drawW - treePad
        if (textW > 0) {
          // 有缩进时强制省略号模式，避免文字被无声截断
          const drawCol = treePad > 0 && col.cellOverflow !== 'ellipsis' && col.cellOverflow !== 'wrap'
            ? { ...col, cellOverflow: 'ellipsis' as const }
            : col
          _drawFixedCell(r, drawCol, data[i], cellX + treePad, rowY, textW, drawH, i, options, undefined, layout.cellHeight)
        }
      }
    }

    // Partial rowspans
    if (spanMask) {
      for (const ps of spanMask.partialSpans) {
        if (ps.colIdx + ps.colspan > fixedLeft.length) continue
        const rowY = bodyTop + rowOffsets[rowStart]
        const endRow = Math.min(ps.srcRowIdx + ps.rowspan - 1, rowEnd, data.length - 1)
        const drawW = colOffsets[ps.colIdx + ps.colspan] - colOffsets[ps.colIdx]
        const drawH = rowOffsets[endRow + 1] - rowOffsets[rowStart]
        // Clear stripe/rowBg fragments inside partial span area
        r.setFillStyle(options.bodyBgColor)
        r.fillRect(colOffsets[ps.colIdx], rowY, drawW, drawH)
        if (this._lo.enableStriped && ps.srcRowIdx % 2 === 1) {
          r.setFillStyle(options.stripedBgColor)
          r.fillRect(colOffsets[ps.colIdx], rowY, drawW, drawH)
        }
        const psBgRow = options.rowBgColor?.(data[ps.srcRowIdx], ps.srcRowIdx)
        if (psBgRow) {
          r.setFillStyle(psBgRow)
          r.fillRect(colOffsets[ps.colIdx], rowY, drawW, drawH)
        }
        const { col } = fixedLeft[ps.colIdx]
        const psCellBg = options.cellBgColor?.(data[ps.srcRowIdx], ps.srcRowIdx, col.key) ?? col.cellBgColor
        if (psCellBg) {
          r.setFillStyle(psCellBg)
          r.fillRect(colOffsets[ps.colIdx], rowY, drawW, drawH)
        }
        _drawFixedCell(r, col, data[ps.srcRowIdx],
          colOffsets[ps.colIdx], rowY, drawW, drawH,
          ps.srcRowIdx, options, undefined, layout.cellHeight)
      }
    }

    // Pass 3: borders
    r.setStrokeStyle(options.borderColor)
    r.setLineWidth(1)
    r.beginPath()
    if (spanMask) {
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        const rowY = bodyTop + rowOffsets[i]
        for (let j = 0; j < fixedLeft.length; j++) {
          if (spanMask.isMasked(i, j)) continue
          const span = spanMask.getSpan(i, j)
          const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
          if (!(scroll.left > 0 && j + span.colspan >= fixedLeft.length)) {
            r.moveTo(colOffsets[j] + drawW + 0.5, rowY)
            r.lineTo(colOffsets[j] + drawW + 0.5, rowY + drawH)
          }
          r.moveTo(colOffsets[j], rowY + drawH + 0.5)
          r.lineTo(colOffsets[j] + drawW, rowY + drawH + 0.5)
        }
      }
      // 左外边框
      r.moveTo(0.5, bodyTop)
      r.lineTo(0.5, bodyTop + layout.bodyHeight)
    } else {
      // 左外边框
      r.moveTo(0.5, bodyTop)
      r.lineTo(0.5, bodyTop + layout.bodyHeight)
      let colX = 0
      for (let fi = 0; fi < fixedLeft.length; fi++) {
        colX += fixedLeft[fi].width
        if (scroll.left > 0 && fi === fixedLeft.length - 1) continue
        r.moveTo(colX + 0.5, headerHeight + zones.topH)
        r.lineTo(colX + 0.5, headerHeight + zones.topH + layout.bodyHeight)
      }
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        const rowY = headerHeight + zones.topH + rowOffsets[i] + rowHeights[i]
        r.moveTo(0, rowY + 0.5)
        r.lineTo(fixedLeftWidth, rowY + 0.5)
      }
    }
    r.stroke()

    // Repair: redraw bottom border of fixed-top rows (overwritten by bg fill)
    if (zones.topH > 0) {
      r.setStrokeStyle(options.borderColor)
      r.setLineWidth(1)
      r.beginPath()
      r.moveTo(0, bodyTop + scroll.top + 0.5)
      r.lineTo(fixedLeftWidth, bodyTop + scroll.top + 0.5)
      r.stroke()
    }

    r.restore()
  }
}