/**
 * layers/FixedTopLayer.ts
 * 顶部固定行层（zIndex=20）：纵向滚动时始终固定在表头下方。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import { _drawFixedCell } from './fixedCellHelper'
import { buildFixedSpanMask, buildColOffsets } from './spanHelper'
import { SELECT_COL_KEY } from './rowSelectHelper'

export interface FixedRowLayerOptions {
  enableColHover: boolean
  hoveredColKey: string
}

export class FixedTopLayer implements ITableLayer {
  readonly name = 'fixed-top'
  readonly zIndex = 20
  isDirty = true

  constructor(private _lo: FixedRowLayerOptions = { enableColHover: false, hoveredColKey: '' }) {}

  markDirty() { this.isDirty = true }
  updateOptions(opts: Partial<FixedRowLayerOptions>) { Object.assign(this._lo, opts) }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    const { layout, scroll, viewport, zones, rows, options } = ctx
    const { headerHeight, fixedLeftWidth, fixedRightWidth } = layout
    const fixedTop = rows.fixedTop
    if (fixedTop.length === 0 || zones.topH <= 0) return

    const topY    = headerHeight
    const drawW   = Math.min(viewport.w, layout.totalWidth)
    const cellH   = layout.cellHeight
    const rsStart = Math.min(viewport.w - fixedRightWidth, layout.totalWidth - fixedRightWidth)

    // 2D span masks: colspan + rowspan across all fixedTop rows
    const flMask = buildFixedSpanMask(fixedTop, layout.cols.fixedLeft)
    const mMask  = buildFixedSpanMask(fixedTop, layout.cols.main)
    const frMask = buildFixedSpanMask(fixedTop, layout.cols.fixedRight)
    const flOff  = buildColOffsets(layout.cols.fixedLeft)
    const mOff   = buildColOffsets(layout.cols.main)
    const frOff  = buildColOffsets(layout.cols.fixedRight)

    r.save()
    r.translate(scroll.left, scroll.top)
    r.beginPath()
    r.rect(0, topY, viewport.w + 1, zones.topH + 1)
    r.clip()

    r.setFillStyle(options.bodyBgColor)
    r.fillRect(0, topY, drawW, zones.topH)
    // col hover (highlight hovered column in fixed-top rows)
    if (this._lo.enableColHover && this._lo.hoveredColKey) {
      const hk = this._lo.hoveredColKey
      r.setFillStyle(options.hoverColBgColor)
      const hovFlIdx = layout.cols.fixedLeft.findIndex(g => g.col.key === hk)
      if (hovFlIdx >= 0) {
        r.fillRect(flOff[hovFlIdx], topY, layout.cols.fixedLeft[hovFlIdx].width, zones.topH)
      }
      const hovMIdx = layout.cols.main.findIndex(g => g.col.key === hk)
      if (hovMIdx >= 0) {
        const screenX = fixedLeftWidth + mOff[hovMIdx] - scroll.left
        r.save()
        r.beginPath()
        r.rect(fixedLeftWidth, topY, rsStart - fixedLeftWidth, zones.topH)
        r.clip()
        r.fillRect(screenX, topY, layout.cols.main[hovMIdx].width, zones.topH)
        r.restore()
      }
      const hovFrIdx = layout.cols.fixedRight.findIndex(g => g.col.key === hk)
      if (hovFrIdx >= 0) {
        r.fillRect(rsStart + frOff[hovFrIdx], topY, layout.cols.fixedRight[hovFrIdx].width, zones.topH)
      }
    }
    // ── Cell content: main columns (scroll-shifted) ─────────────────────────
    // 仅绘制 main 列；fixedLeft / fixedRight 稍后在屏幕坐标系下绘制，
    // 避免 translate(-scroll.left) 产生固定列幽灵文字。
    r.save()
    r.translate(-scroll.left, 0)
    for (let ri = 0; ri < fixedTop.length; ri++) {
      const def  = fixedTop[ri]
      const rowY = topY + ri * cellH
      for (let ci = 0; ci < layout.cols.main.length; ci++) {
        if (mMask.isMasked(ri, ci)) continue
        if (layout.cols.main[ci].col.key === SELECT_COL_KEY) continue
        const { colspan: cs, rowspan: rs } = mMask.getSpan(ri, ci)
        _drawFixedCell(r, layout.cols.main[ci].col, def.data,
          fixedLeftWidth + mOff[ci], rowY, mOff[ci + cs] - mOff[ci], rs * cellH,
          ri, options, def.cellRender, cellH)
      }
    }
    r.restore()

    // ── fixedLeft at screen position ─────────────────────────────────────────
    if (fixedLeftWidth > 0) {
      r.setFillStyle(options.bodyBgColor)
      r.fillRect(0, topY, fixedLeftWidth, zones.topH)
      for (let ri = 0; ri < fixedTop.length; ri++) {
        const def  = fixedTop[ri]
        const rowY = topY + ri * cellH
        for (let ci = 0; ci < layout.cols.fixedLeft.length; ci++) {
          if (flMask.isMasked(ri, ci)) continue
          if (layout.cols.fixedLeft[ci].col.key === SELECT_COL_KEY) continue
          const { colspan: cs, rowspan: rs } = flMask.getSpan(ri, ci)
          _drawFixedCell(r, layout.cols.fixedLeft[ci].col, def.data,
            flOff[ci], rowY, flOff[ci + cs] - flOff[ci], rs * cellH,
            ri, options, def.cellRender, cellH)
        }
      }
    }

    // Redraw fixedRight at screen position (overrides scroll-shifted drawing above)
    if (fixedRightWidth > 0) {
      r.setFillStyle(options.bodyBgColor)
      r.fillRect(rsStart, topY, fixedRightWidth, zones.topH)
      for (let ri = 0; ri < fixedTop.length; ri++) {
        const def  = fixedTop[ri]
        const rowY = topY + ri * cellH
        for (let ci = 0; ci < layout.cols.fixedRight.length; ci++) {
          if (frMask.isMasked(ri, ci)) continue
          if (layout.cols.fixedRight[ci].col.key === SELECT_COL_KEY) continue
          const { colspan: cs, rowspan: rs } = frMask.getSpan(ri, ci)
          _drawFixedCell(r, layout.cols.fixedRight[ci].col, def.data,
            rsStart + frOff[ci], rowY, frOff[ci + cs] - frOff[ci], rs * cellH,
            ri, options, def.cellRender, cellH)
        }
      }
    }

    // ── Borders: per-cell right + bottom ─────────────────────────────────────
    r.setStrokeStyle(options.borderColor)
    r.setLineWidth(1)

    if (fixedLeftWidth > 0) {
      r.beginPath()
      for (let ri = 0; ri < fixedTop.length; ri++) {
        const rowY = topY + ri * cellH
        for (let ci = 0; ci < layout.cols.fixedLeft.length; ci++) {
          if (flMask.isMasked(ri, ci)) continue
          const { colspan: cs, rowspan: rs } = flMask.getSpan(ri, ci)
          if (!(scroll.left > 0 && ci + cs >= layout.cols.fixedLeft.length)) {
            r.moveTo(flOff[ci + cs] + 0.5, rowY)
            r.lineTo(flOff[ci + cs] + 0.5, rowY + rs * cellH)
          }
          // skip bottom border at zone boundary when horizontal shadow is showing
          if (!(scroll.top > 0 && ri + rs >= fixedTop.length)) {
            r.moveTo(flOff[ci], rowY + rs * cellH + 0.5)
            r.lineTo(flOff[ci + cs], rowY + rs * cellH + 0.5)
          }
        }
      }
      r.stroke()
    }

    const mainAreaX = fixedLeftWidth
    const mainAreaW = rsStart - mainAreaX
    r.save()
    r.beginPath()
    r.rect(mainAreaX, topY, mainAreaW + 1, zones.topH + 1)
    r.clip()
    r.beginPath()
    for (let ri = 0; ri < fixedTop.length; ri++) {
      const rowY = topY + ri * cellH
      for (let ci = 0; ci < layout.cols.main.length; ci++) {
        if (mMask.isMasked(ri, ci)) continue
        const { colspan: cs, rowspan: rs } = mMask.getSpan(ri, ci)
        const x0 = mainAreaX + mOff[ci] - scroll.left
        const x1 = mainAreaX + mOff[ci + cs] - scroll.left
        r.moveTo(x1 + 0.5, rowY)
        r.lineTo(x1 + 0.5, rowY + rs * cellH)
        if (!(scroll.top > 0 && ri + rs >= fixedTop.length)) {
          r.moveTo(x0, rowY + rs * cellH + 0.5)
          r.lineTo(x1, rowY + rs * cellH + 0.5)
        }
      }
    }
    r.stroke()
    r.restore()

    if (fixedRightWidth > 0) {
      r.beginPath()
      // Left outer border of fixedRight section (skip when floating)
      const maxScrollX = Math.max(0, layout.totalWidth - viewport.w)
      if (scroll.left >= maxScrollX - 1) {
        r.moveTo(rsStart + 0.5, topY)
        r.lineTo(rsStart + 0.5, topY + zones.topH)
      }
      for (let ri = 0; ri < fixedTop.length; ri++) {
        const rowY = topY + ri * cellH
        for (let ci = 0; ci < layout.cols.fixedRight.length; ci++) {
          if (frMask.isMasked(ri, ci)) continue
          const { colspan: cs, rowspan: rs } = frMask.getSpan(ri, ci)
          r.moveTo(rsStart + frOff[ci + cs] + 0.5, rowY)
          r.lineTo(rsStart + frOff[ci + cs] + 0.5, rowY + rs * cellH)
          if (!(scroll.top > 0 && ri + rs >= fixedTop.length)) {
            r.moveTo(rsStart + frOff[ci], rowY + rs * cellH + 0.5)
            r.lineTo(rsStart + frOff[ci + cs], rowY + rs * cellH + 0.5)
          }
        }
      }
      r.stroke()
    }

    // Left outer border
    r.beginPath()
    r.moveTo(0.5, topY)
    r.lineTo(0.5, topY + zones.topH)
    r.stroke()

    r.restore()
  }
}