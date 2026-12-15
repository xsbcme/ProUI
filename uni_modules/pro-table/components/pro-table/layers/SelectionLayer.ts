/**
 * layers/SelectionLayer.ts
 * 选区高亮层（zIndex=65）：在 body 区域以半透明颜色填充选区并描边。
 *
 * 工作在屏幕坐标系：draw() 开始时用 translate(scroll.left, scroll.top) 抵消
 * LayerManager 的全局 translate(-scrollLeft, -scrollTop)，然后以屏幕像素坐标绘制。
 * 固定列的 X 位置与屏幕坐标一致，主区列的屏幕 X = logicX − scroll.left。
 *
 * zIndex=65 高于所有 body 层（FixedLeft=40、FixedRight=45、FixedBottom=50、Shadow=55、
 * StickyHeader=60），确保选区高亮显示在内容之上。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import type { SelectionRange } from '../types'

export class SelectionLayer implements ITableLayer {
  readonly name = 'selection'
  readonly zIndex = 65
  isDirty = true

  private _range: SelectionRange | null = null

  markDirty() { this.isDirty = true }

  setRange(range: SelectionRange | null): void {
    this._range = range
    this.isDirty = true
  }

  getRange(): SelectionRange | null {
    return this._range
  }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    if (!this._range) return

    const { layout, scroll, viewport, zones, rows, options } = ctx
    const { headerHeight, fixedLeftWidth, fixedRightWidth, rowOffsets } = layout
    const fill   = options.selectionFillColor
    const border = options.selectionBorderColor

    const topCount = rows.fixedTop.length
    const botCount = rows.fixedBottom.length
    const dataLen  = rows.body.length
    const cellH    = layout.cellHeight
    const topH     = zones.topH
    const botH     = zones.botH
    const bodyTop    = headerHeight + topH
    const bodyBottom = viewport.h - botH
    const rightStart = Math.min(viewport.w - fixedRightWidth, layout.totalWidth - fixedRightWidth)

    // 统一行虚拟索引：负值=fixedTop，0..dataLen-1=body，>=dataLen=fixedBottom
    const rMin = Math.min(this._range.startRow, this._range.endRow)
    const rMax = Math.max(this._range.startRow, this._range.endRow)
    const cMin = Math.max(0, Math.min(this._range.startColIndex, this._range.endColIndex))
    const cMax = Math.max(0, Math.min(Math.max(this._range.startColIndex, this._range.endColIndex), layout.leafColumns.length - 1))

    // ── 各区有无选区 ───────────────────────────────────────────────────────────
    const hasTopZone  = topCount > 0 && rMin < 0
    const hasBodyZone = dataLen  > 0 && rMin < dataLen && rMax >= 0
    const hasBotZone  = botCount > 0 && rMax >= dataLen
    if (!hasTopZone && !hasBodyZone && !hasBotZone) return

    // ── 列 X 坐标（对所有行区通用）────────────────────────────────────────────
    const nFL = layout.cols.fixedLeft.length
    const nM  = layout.cols.main.length
    const nFR = layout.cols.fixedRight.length
    const flSelected = nFL > 0 && cMin < nFL
    const mSelected  = nM  > 0 && cMin < nFL + nM && cMax >= nFL
    const frSelected = nFR > 0 && cMax >= nFL + nM

    let flX0 = 0, flX1 = 0
    if (flSelected) {
      const lc0 = Math.max(cMin, 0), lc1 = Math.min(cMax, nFL - 1)
      let cx = 0
      for (let i = 0; i < nFL; i++) {
        if (i === lc0) flX0 = cx
        cx += layout.cols.fixedLeft[i].width
        if (i === lc1) flX1 = cx
      }
    }
    let mX0 = fixedLeftWidth, mX1 = fixedLeftWidth
    if (mSelected) {
      const lc0 = Math.max(cMin, nFL) - nFL
      const lc1 = Math.min(cMax, nFL + nM - 1) - nFL
      let logicX = fixedLeftWidth
      for (let i = 0; i < nM; i++) {
        if (i === lc0) mX0 = logicX - scroll.left
        logicX += layout.cols.main[i].width
        if (i === lc1) mX1 = logicX - scroll.left
      }
    }
    let frX0 = rightStart, frX1 = rightStart
    if (frSelected) {
      const lc0 = Math.max(cMin, nFL + nM) - (nFL + nM)
      const lc1 = Math.min(cMax, nFL + nM + nFR - 1) - (nFL + nM)
      let cx = rightStart
      for (let i = 0; i < nFR; i++) {
        if (i === lc0) frX0 = cx
        cx += layout.cols.fixedRight[i].width
        if (i === lc1) frX1 = cx
      }
    }

    // ── 绘制一段行区的选区（已在 screen 坐标系中）────────────────────────────
    const drawBand = (
      zoneY: number, zoneH_: number,
      bandY: number, bandH: number,
      outerT: boolean, outerB: boolean,
    ) => {
      if (flSelected)
        _drawSelRect(r, flX0, bandY, flX1 - flX0, bandH, fill, border, true, !mSelected, outerT, outerB)
      if (mSelected) {
        r.save()
        r.beginPath()
        r.rect(fixedLeftWidth, zoneY, rightStart - fixedLeftWidth, zoneH_)
        r.clip()
        _drawSelRect(r, mX0, bandY, mX1 - mX0, bandH, fill, border, !flSelected, !frSelected, outerT, outerB)
        r.restore()
      }
      if (frSelected)
        _drawSelRect(r, frX0, bandY, frX1 - frX0, bandH, fill, border, !mSelected, true, outerT, outerB)
    }

    r.save()
    r.translate(scroll.left, scroll.top)

    // ── 固定顶行区 ─────────────────────────────────────────────────────────────
    if (hasTopZone) {
      const ftMin = Math.max(rMin, -topCount) + topCount   // 0-based fixed-top index
      const ftMax = Math.min(rMax, -1)        + topCount
      const bandY = headerHeight + ftMin * cellH
      const bandH = (ftMax - ftMin + 1) * cellH
      r.save()
      r.beginPath(); r.rect(0, headerHeight, viewport.w, topH); r.clip()
      drawBand(headerHeight, topH, bandY, bandH, true, !hasBodyZone && !hasBotZone)
      r.restore()
    }

    // ── Body 行区 ──────────────────────────────────────────────────────────────
    if (hasBodyZone) {
      const bodyRMin = Math.max(rMin, 0)
      const bodyRMax = Math.min(rMax, dataLen - 1)
      const bandY = bodyTop + rowOffsets[bodyRMin] - scroll.top
      const bandH = rowOffsets[Math.min(bodyRMax + 1, dataLen)] - rowOffsets[bodyRMin]
      if (!(bandY + bandH <= bodyTop || bandY >= bodyBottom)) {
        r.save()
        r.beginPath(); r.rect(0, bodyTop, viewport.w, bodyBottom - bodyTop); r.clip()
        drawBand(bodyTop, bodyBottom - bodyTop, bandY, bandH, !hasTopZone, !hasBotZone)
        r.restore()
      }
    }

    // ── 固定底行区 ─────────────────────────────────────────────────────────────
    if (hasBotZone) {
      const fbMin = Math.max(rMin, dataLen)           - dataLen  // 0-based fixed-bottom index
      const fbMax = Math.min(rMax, dataLen + botCount - 1) - dataLen
      const bandY = bodyBottom + fbMin * cellH
      const bandH = (fbMax - fbMin + 1) * cellH
      r.save()
      r.beginPath(); r.rect(0, bodyBottom, viewport.w, botH); r.clip()
      drawBand(bodyBottom, botH, bandY, bandH, !hasBodyZone && !hasTopZone, true)
      r.restore()
    }

    r.restore()
  }
}

/**
 * 绘制选区矩形（支持水平三段 + 垂直三段无缝拼接）。
 *
 * - 半透明 fill 覆盖整个矩形。
 * - 2px 描边：
 *   - outerL/outerR：左/右是外边时画竖线，且横线端点内缩 1px；内侧端点不内缩，与相邻段无缝衔接。
 *   - outerT/outerB：上/下是外边时才画横线，且竖线端点内缩 1px；内侧端点延伸到区域边界，与相邻区无缝衔接。
 *
 * @param outerL  左侧是整体选区最左边 → 画左竖线，横线左端内缩 1px
 * @param outerR  右侧是整体选区最右边 → 画右竖线，横线右端内缩 1px
 * @param outerT  上侧是整体选区最上边 → 画顶横线，竖线上端内缩 1px（default true）
 * @param outerB  下侧是整体选区最下边 → 画底横线，竖线下端内缩 1px（default true）
 */
function _drawSelRect(
  r: IRenderer,
  x: number, y: number, w: number, h: number,
  fill: string, border: string,
  outerL: boolean, outerR: boolean,
  outerT = true, outerB = true,
) {
  if (w <= 0 || h <= 0) return
  r.setFillStyle(fill)
  r.fillRect(x, y, w, h)

  r.setStrokeStyle(border)
  r.setLineWidth(2)

  const xl = outerL ? x + 1 : x
  const xr = outerR ? x + w - 1 : x + w
  const yt = outerT ? y + 1 : y          // 内侧上边：延伸到 y，与上方区域底边对齐
  const yb = outerB ? y + h - 1 : y + h  // 内侧下边：延伸到 y+h，与下方区域顶边对齐

  r.beginPath()
  if (outerT) { r.moveTo(xl, yt); r.lineTo(xr, yt) }   // top
  if (outerB) { r.moveTo(xl, yb); r.lineTo(xr, yb) }   // bottom
  if (outerL) { r.moveTo(xl, yt); r.lineTo(xl, yb) }   // left
  if (outerR) { r.moveTo(xr, yt); r.lineTo(xr, yb) }   // right
  r.stroke()
}
