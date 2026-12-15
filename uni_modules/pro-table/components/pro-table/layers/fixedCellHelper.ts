/**
 * layers/fixedCellHelper.ts
 * 固定列单元格绘制辅助，供 FixedLeftLayer / FixedRightLayer / FixedTopLayer / FixedBottomLayer 共用。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ColumnNode, CellRenderParams, ResolvedOptions, RowData, ActionButtonConfig, CircleOptions } from '../types'
import { getCellTextPosition, truncateWithEllipsis, wrapTextLines } from '../hooks/useTableLayout'
import { drawCirclePrimitive } from '../utils'

export function _drawFixedCell(
  r: IRenderer,
  col: ColumnNode,
  row: RowData,
  x: number,
  y: number,
  w: number,
  h: number,
  rowIndex: number,
  options: ResolvedOptions,
  cellRender?: Record<string, (params: CellRenderParams) => void>,
  baseCellH?: number,
  isHovered?: boolean,
) {
  const { textColor, fontSize, paddingX } = options
  const align = col.cellAlign ?? 'left'
  const value = row[col.key]

  // cellRender（来自 FixedRowDef）优先于列自身的 render
  const renderFn = cellRender?.[col.key] ?? col.render
  if (typeof renderFn === 'function') {
    const params: CellRenderParams = {
      ctx: r,
      x, y, width: w, height: h,
      row, value, rowIndex, align, fontSize, paddingX, textColor,
      isHovered: !!isHovered,
      hoveredLocalX: -1,
      hoveredLocalY: -1,
      pressedAreaKey: null,
      drawCircle(cx, cy, radius, color, opts) {
        drawCirclePrimitive(r, cx, cy, radius, color, opts, fontSize)
      },
      drawText(text, color) {
        const fillColor = color ?? textColor
        r.setFillStyle(fillColor)
        r.setFontSize(fontSize)
        r.setTextBaseline('middle')
        if (col.cellOverflow === 'ellipsis') {
          const t = truncateWithEllipsis(String(text), w - paddingX * 2, fontSize)
          const { textX, textY } = getCellTextPosition(x, y, w, h, align, paddingX)
          r.setTextAlign(align)
          r.save()
          r.beginPath()
          r.rect(x + paddingX, y, w - paddingX * 2, h)
          r.clip()
          r.fillText(t, textX, textY)
          r.restore()
        } else if (col.cellOverflow === 'wrap') {
          const lines = wrapTextLines(String(text), w - paddingX * 2, fontSize, col.maxLines ?? 0)
          const lineTextH = Math.ceil(fontSize * 1.5)
          const totalTextH = lines.length * lineTextH
          let ty = y + (h - totalTextH) / 2 + lineTextH / 2
          for (const line of lines) {
            const { textX } = getCellTextPosition(x, ty, w, 0, align, paddingX)
            r.setTextAlign(align)
            r.fillText(line, textX, ty)
            ty += lineTextH
          }
        } else {
          r.setTextAlign(align)
          r.save()
          r.beginPath()
          r.rect(x + paddingX, y, w - paddingX * 2, h)
          r.clip()
          const { textX, textY } = getCellTextPosition(x, y, w, h, align, paddingX)
          r.fillText(String(text), textX, textY)
          r.restore()
        }
      },
      drawButtons(_buttons: ActionButtonConfig[]) {
        // 固定列暂不支持按钮交互（仅渲染占位），后续可通过传入 registerArea 回调启用
      },
      registerClickArea(_key, _x, _y, _w, _h, _onClick) {
        // 固定列暂不注册点击区域，后续可通过传入 registerArea 回调启用
      },
    }
    r.save()
    try { renderFn(params) } catch (e) { console.error('[pro-table] fixedCellHelper: render error:', e) }
    r.restore()
    return
  }

  const rawText = value != null ? String(value) : ''
  r.setFontSize(fontSize)
  r.setTextBaseline('middle')
  r.setFillStyle(textColor)

  if (col.cellOverflow === 'ellipsis') {
    const text = truncateWithEllipsis(rawText, w - paddingX * 2, fontSize)
    const { textX, textY } = getCellTextPosition(x, y, w, h, align, paddingX)
    r.save()
    r.beginPath()
    r.rect(x + paddingX, y, w - paddingX * 2, h)
    r.clip()
    r.setTextAlign(align)
    r.fillText(text, textX, textY)
    r.restore()
  } else if (col.cellOverflow === 'wrap') {
    const lines = wrapTextLines(rawText, w - paddingX * 2, fontSize, col.maxLines ?? 0)
    const lineTextH = Math.ceil(options.fontSize * 1.5)
    const totalTextH = lines.length * lineTextH
    let ty = y + (h - totalTextH) / 2 + lineTextH / 2
    for (const line of lines) {
      const { textX } = getCellTextPosition(x, ty, w, 0, align, paddingX)
      r.setTextAlign(align); r.fillText(line, textX, ty); ty += lineTextH
    }
  } else {
    // clip mode: prevent text from overflowing into neighbour columns
    r.save()
    r.beginPath()
    r.rect(x + paddingX, y, w - paddingX * 2, h)
    r.clip()
    const { textX, textY } = getCellTextPosition(x, y, w, h, align, paddingX)
    r.setTextAlign(align)
    r.fillText(rawText, textX, textY)
    r.restore()
  }
}
