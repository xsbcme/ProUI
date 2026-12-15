/**
 * layers/FixedBottomLayer.ts
 * 底部固定行层（zIndex=50）：纵向滚动时始终固定在可视区底部。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import { _drawFixedCell } from './fixedCellHelper'
import { buildFixedSpanMask, buildColOffsets } from './spanHelper'
import type { FixedRowLayerOptions } from './FixedTopLayer'
import { SELECT_COL_KEY } from './rowSelectHelper'

export class FixedBottomLayer implements ITableLayer {
  readonly name = 'fixed-bottom'
  readonly zIndex = 50
  isDirty = true

  constructor(private _lo: FixedRowLayerOptions = { enableColHover: false, hoveredColKey: '' }) {}

  markDirty() { this.isDirty = true }
  updateOptions(opts: Partial<FixedRowLayerOptions>) { Object.assign(this._lo, opts) }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    const { layout, scroll, viewport, zones, rows, options } = ctx
    const { fixedLeftWidth, fixedRightWidth } = layout
    const fixedBottom = rows.fixedBottom
    if (fixedBottom.length === 0 || zones.botH <= 0) return

    const drawW    = viewport.w
    const botAreaY = viewport.h - zones.botH
    const cellH    = layout.cellHeight
    const rsStart  = Math.min(viewport.w - fixedRightWidth, layout.totalWidth - fixedRightWidth)

    // 2D span masks: colspan + rowspan across all fixedBottom rows
    const flMask = buildFixedSpanMask(fixedBottom, layout.cols.fixedLeft)
    const mMask  = buildFixedSpanMask(fixedBottom, layout.cols.main)
    const frMask = buildFixedSpanMask(fixedBottom, layout.cols.fixedRight)
    const flOff  = buildColOffsets(layout.cols.fixedLeft)
    const mOff   = buildColOffsets(layout.cols.main)
    const frOff  = buildColOffsets(layout.cols.fixedRight)

    r.save()
    r.translate(scroll.left, scroll.top)
    r.beginPath()
    r.rect(0, botAreaY, viewport.w + 1, zones.botH + 1)
    r.clip()

    r.setFillStyle(options.bodyBgColor)
    r.fillRect(0, botAreaY, drawW, zones.botH)

    // Per-row custom background (rowBgColor)
    if (options.rowBgColor) {
      for (let ri = 0; ri < fixedBottom.length; ri++) {
        const bg = options.rowBgColor(fixedBottom[ri].data, ri)
        if (bg) {
          r.setFillStyle(bg)
          r.fillRect(0, botAreaY + ri * cellH, drawW, cellH)
        }
      }
    }

    // col hover (highlight hovered column in fixed-bottom rows)
    if (this._lo.enableColHover && this._lo.hoveredColKey) {
      const hk = this._lo.hoveredColKey
      r.setFillStyle(options.hoverColBgColor)
      const hovFlIdx = layout.cols.fixedLeft.findIndex(g => g.col.key === hk)
      if (hovFlIdx >= 0) {
        r.fillRect(flOff[hovFlIdx], botAreaY, layout.cols.fixedLeft[hovFlIdx].width, zones.botH)
      }
      const hovMIdx = layout.cols.main.findIndex(g => g.col.key === hk)
      if (hovMIdx >= 0) {
        const screenX = fixedLeftWidth + mOff[hovMIdx] - scroll.left
        r.save()
        r.beginPath()
        r.rect(fixedLeftWidth, botAreaY, rsStart - fixedLeftWidth, zones.botH)
        r.clip()
        r.fillRect(screenX, botAreaY, layout.cols.main[hovMIdx].width, zones.botH)
        r.restore()
      }
      const hovFrIdx = layout.cols.fixedRight.findIndex(g => g.col.key === hk)
      if (hovFrIdx >= 0) {
        r.fillRect(rsStart + frOff[hovFrIdx], botAreaY, layout.cols.fixedRight[hovFrIdx].width, zones.botH)
      }
    }

    // ── Cell content: main columns (scroll-shifted) ─────────────────────────
    // 仅绘制 main 列；fixedLeft / fixedRight 稍后在屏幕坐标系下绘制，
    // 避免 translate(-scroll.left) 产生固定列幽灵文字。
    r.save()
    r.translate(-scroll.left, 0)
    for (let ri = 0; ri < fixedBottom.length; ri++) {
      const def  = fixedBottom[ri]
      const rowY = botAreaY + ri * cellH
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
      r.fillRect(0, botAreaY, fixedLeftWidth, zones.botH)
      if (options.rowBgColor) {
        for (let ri = 0; ri < fixedBottom.length; ri++) {
          const bg = options.rowBgColor(fixedBottom[ri].data, ri)
          if (bg) { r.setFillStyle(bg); r.fillRect(0, botAreaY + ri * cellH, fixedLeftWidth, cellH) }
        }
      }
      for (let ri = 0; ri < fixedBottom.length; ri++) {
        const def  = fixedBottom[ri]
        const rowY = botAreaY + ri * cellH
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
      r.fillRect(rsStart, botAreaY, fixedRightWidth, zones.botH)
      if (options.rowBgColor) {
        for (let ri = 0; ri < fixedBottom.length; ri++) {
          const bg = options.rowBgColor(fixedBottom[ri].data, ri)
          if (bg) { r.setFillStyle(bg); r.fillRect(rsStart, botAreaY + ri * cellH, fixedRightWidth, cellH) }
        }
      }
      for (let ri = 0; ri < fixedBottom.length; ri++) {
        const def  = fixedBottom[ri]
        const rowY = botAreaY + ri * cellH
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
      for (let ri = 0; ri < fixedBottom.length; ri++) {
        const rowY = botAreaY + ri * cellH
        for (let ci = 0; ci < layout.cols.fixedLeft.length; ci++) {
          if (flMask.isMasked(ri, ci)) continue
          const { colspan: cs, rowspan: rs } = flMask.getSpan(ri, ci)
          if (!(scroll.left > 0 && ci + cs >= layout.cols.fixedLeft.length)) {
            r.moveTo(flOff[ci + cs] + 0.5, rowY)
            r.lineTo(flOff[ci + cs] + 0.5, rowY + rs * cellH)
          }
          // 跳过最后一行的底边：StickyHeaderLayer 外框(z=60)负责该条线
          if (ri + rs < fixedBottom.length) {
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
    r.rect(mainAreaX, botAreaY, mainAreaW + 1, zones.botH + 1)
    r.clip()
    r.beginPath()
    for (let ri = 0; ri < fixedBottom.length; ri++) {
      const rowY = botAreaY + ri * cellH
      for (let ci = 0; ci < layout.cols.main.length; ci++) {
        if (mMask.isMasked(ri, ci)) continue
        const { colspan: cs, rowspan: rs } = mMask.getSpan(ri, ci)
        const x0 = mainAreaX + mOff[ci] - scroll.left
        const x1 = mainAreaX + mOff[ci + cs] - scroll.left
        r.moveTo(x1 + 0.5, rowY)
        r.lineTo(x1 + 0.5, rowY + rs * cellH)
        // 跳过最后一行的底边：StickyHeaderLayer 外框(z=60)负责该条线
        if (ri + rs < fixedBottom.length) {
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
        r.moveTo(rsStart + 0.5, botAreaY)
        r.lineTo(rsStart + 0.5, botAreaY + zones.botH)
      }
      for (let ri = 0; ri < fixedBottom.length; ri++) {
        const rowY = botAreaY + ri * cellH
        for (let ci = 0; ci < layout.cols.fixedRight.length; ci++) {
          if (frMask.isMasked(ri, ci)) continue
          const { colspan: cs, rowspan: rs } = frMask.getSpan(ri, ci)
          r.moveTo(rsStart + frOff[ci + cs] + 0.5, rowY)
          r.lineTo(rsStart + frOff[ci + cs] + 0.5, rowY + rs * cellH)
          // 跳过最后一行的底边：StickyHeaderLayer 外框(z=60)负责该条线
          if (ri + rs < fixedBottom.length) {
            r.moveTo(rsStart + frOff[ci], rowY + rs * cellH + 0.5)
            r.lineTo(rsStart + frOff[ci + cs], rowY + rs * cellH + 0.5)
          }
        }
      }
      r.stroke()
    }

    // Left outer border + top separator (skip top line when bottom shadow is showing)
    r.beginPath()
    r.moveTo(0.5, botAreaY)
    r.lineTo(0.5, botAreaY + zones.botH)
    const bodyViewH = viewport.h - layout.headerHeight - zones.topH - zones.botH
    const maxScrollTop = Math.max(0, layout.bodyHeight - bodyViewH)
    if (scroll.top >= maxScrollTop - 1) {
      r.moveTo(0, botAreaY + 0.5)
      r.lineTo(drawW, botAreaY + 0.5)
    }
    r.stroke()

    r.restore()
  }
}
