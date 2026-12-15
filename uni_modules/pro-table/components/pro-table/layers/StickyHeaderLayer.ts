/**
 * layers/StickyHeaderLayer.ts
 * 固定表头层（zIndex=30）：始终显示在可视区顶部，横向随 scrollLeft 滚动更新内容。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import type { HeaderCellMeta, SortState, CircleOptions } from '../types'
import { getCellTextPosition } from '../hooks/useTableLayout'
import { SELECT_COL_KEY, drawCheckbox } from './rowSelectHelper'
import { drawCirclePrimitive, roundRectPath } from '../utils'

/** 绘制排序三角指示器（↑↓） */
function drawSortArrows(
  r: IRenderer,
  cx: number,
  cy: number,
  sortState: SortState | undefined,
  colKey: string,
  activeColor: string,
  inactiveColor: string,
) {
  const isActive = sortState?.key === colKey
  const order = isActive ? sortState!.order : null
  const arrowH = 4    // 每个三角形高度
  const arrowW = 6    // 每个三角形宽度
  const gap = 2       // 上下三角形间距

  r.save()

  // 上三角 ▲
  const upY = cy - gap / 2 - arrowH
  r.setFillStyle(order === 'asc' ? activeColor : inactiveColor)
  r.beginPath()
  r.moveTo(cx, upY)
  r.lineTo(cx + arrowW / 2, upY + arrowH)
  r.lineTo(cx - arrowW / 2, upY + arrowH)
  r.closePath()
  r.fill()

  // 下三角 ▼
  const downY = cy + gap / 2
  r.setFillStyle(order === 'desc' ? activeColor : inactiveColor)
  r.beginPath()
  r.moveTo(cx - arrowW / 2, downY)
  r.lineTo(cx + arrowW / 2, downY)
  r.lineTo(cx, downY + arrowH)
  r.closePath()
  r.fill()

  r.restore()
}

export class StickyHeaderLayer implements ITableLayer {
  readonly name = 'sticky-header'
  readonly zIndex = 60   // 必须高于 FixedLeft(40)、FixedRight(45)、FixedBottom(50)、Shadow(55)，
                         // 确保外框底/左/右边线最后绘制，不被固定列背景 fillRect 覆盖
  isDirty = true

  /**
   * @param _getHeaderGrid 每帧获取完整 headerGrid（含冻结列）的函数
   */
  constructor(private _getHeaderGrid: () => HeaderCellMeta[]) {}

  markDirty() { this.isDirty = true }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    const { layout, scroll, viewport, options } = ctx
    const {
      headerHeight, headerRowHeight, fixedLeftWidth, fixedRightWidth,
      fixedLeftShadowY, fixedRightShadowY,
      colWidths, leafColumns,
    } = layout

    if (headerHeight <= 0) return

    const headerGrid = this._getHeaderGrid()
    const headerRows = headerRowHeight > 0 ? Math.round(headerHeight / headerRowHeight) : 1
    const { headerBgColor, borderColor, textColor, fontSize, paddingX } = options
    const sortState = ctx.sortState
    const SORT_ARROW_COLOR = '#1890ff'
    const SORT_INACTIVE_COLOR = '#c0c0c0'

    // ── 复用 computeTableLayout 预建的全量叶列前缀和，避免每帧重新分配数组 ──
    const colOffsets = layout.leafColOffsets

    // 固定左列：叶列索引 → 在固定左区内的屏幕 X
    const fixedLeftScreenX = new Map<number, number>()
    let _flX = 0
    for (const g of layout.cols.fixedLeft) {
      const idx = leafColumns.indexOf(g.col)
      if (idx >= 0) fixedLeftScreenX.set(idx, _flX)
      _flX += g.width
    }
    // 固定左列数量：固定左列叶子始终占据 leafColumns[0..fixedLeftCount-1]
    // 用数量比较判断右边界，避免依赖 indexOf 对象引用（Vue Proxy 可能不一致）
    const fixedLeftCount = layout.cols.fixedLeft.length

    // 固定右列：叶列索引 → 在固定右区内的屏幕 X（相对 rightStart）
    const fixedRightScreenX = new Map<number, number>()
    let _frX = 0
    for (const g of layout.cols.fixedRight) {
      const idx = leafColumns.indexOf(g.col)
      if (idx >= 0) fixedRightScreenX.set(idx, _frX)
      _frX += g.width
    }

    // 固定表头：还原到屏幕坐标（抵消 LayerManager 的全局 translate）
    r.save()
    r.translate(scroll.left, scroll.top)
    r.beginPath()
    r.rect(0, 0, viewport.w + 1, headerHeight + 1)
    r.clip()

    // 表头背景：仅绘制到内容右边界，视口宽于内容时不多填
    const drawW = Math.min(viewport.w, layout.totalWidth)
    r.setFillStyle(headerBgColor)
    r.fillRect(0, 0, drawW, headerHeight)

    // 视口宽于内容时，main 区域右边界应跟随内容（同 BodyLayer/FixedRightLayer）
    const rightStart = Math.min(viewport.w - fixedRightWidth, layout.totalWidth - fixedRightWidth)
    const mainAreaW = rightStart - fixedLeftWidth

    // ── main 区表头单元格（横向随 scrollLeft 滚动）──
    // 还原回逻辑坐标来绘制 main 区（这些单元格需要跟随滚动）
    r.save()
    r.translate(-scroll.left, 0)
    r.beginPath()
    r.rect(scroll.left, 0, mainAreaW + fixedLeftWidth + fixedRightWidth, headerHeight)
    r.clip()

    r.setFontSize(fontSize)
    r.setFillStyle(textColor)
    r.setTextBaseline('middle')

    // 列虚拟化：virtual.colStart/colEnd 是主区索引，转换为全局叶列索引进行范围过滤
    const globalColStart = fixedLeftCount + ctx.virtual.colStart
    const globalColEnd   = fixedLeftCount + ctx.virtual.colEnd

    for (const cell of headerGrid) {
      if (cell.fixed) continue // 冻结列由下面固定区域单独绘制
      // 列虚拟化：跳过完全在可见范围外的单元格（含 colSpan 跨列格，只要有任意部分可见即绘制）
      if (cell.col + cell.colSpan <= globalColStart) continue
      if (cell.col > globalColEnd) continue
      const cx = colOffsets[cell.col]
      const cw = colOffsets[cell.col + cell.colSpan] - colOffsets[cell.col]
      const ch = headerRowHeight * cell.rowSpan
      const cy = cell.row * headerRowHeight
      const colDef = leafColumns[cell.col]
      const isSortable = colDef?.sortable && cell.colSpan === 1 && cell.row + cell.rowSpan === headerRows
      const sortArrowSpace = isSortable ? 14 : 0

      if (cell.colNode?.renderHeader) {
        r.save()
        try {
          cell.colNode.renderHeader({
            ctx: r,
            x: cx, y: cy, width: cw, height: ch,
            title: cell.title,
            column: cell.colNode,
            isLeaf: !cell.colNode.children?.length,
            align: cell.align,
            fontSize, paddingX, textColor,
            drawText(text, color) {
              r.setFillStyle(color ?? textColor)
              r.setFontSize(fontSize)
              r.setTextAlign(cell.align)
              r.setTextBaseline('middle')
              const { textX: tx, textY: ty } = getCellTextPosition(cx, cy, cw, ch, cell.align, paddingX)
              r.fillText(String(text), tx, ty)
            },
            drawSortArrow() {
              if (!isSortable) return
              const arrowX = cx + cw - paddingX - 4
              drawSortArrows(r, arrowX, cy + ch / 2, sortState, colDef!.key, SORT_ARROW_COLOR, SORT_INACTIVE_COLOR)
            },
            fillBackground(color, alpha = 1) {
              r.save()
              if (alpha < 1) r.setGlobalAlpha(alpha)
              r.setFillStyle(color)
              r.fillRect(cx, cy, cw, ch)
              r.restore()
            },
            drawRect(rx, ry, rw, rh, color, alpha = 1) {
              r.save()
              if (alpha < 1) r.setGlobalAlpha(alpha)
              r.setFillStyle(color)
              r.fillRect(rx, ry, rw, rh)
              r.restore()
            },
            drawCircle(circleX, circleY, radius, color, opts) {
              drawCirclePrimitive(r, circleX, circleY, radius, color, opts, fontSize)
            },
            drawRoundRect(rx, ry, rw, rh, radius, fillColor, strokeColor, lineWidth = 1) {
              r.save()
              roundRectPath(r, rx, ry, rw, rh, radius)
              if (fillColor) { r.setFillStyle(fillColor); r.fill() }
              if (strokeColor) { r.setStrokeStyle(strokeColor); r.setLineWidth(lineWidth); r.stroke() }
              r.restore()
            },
          })
        } catch (e) { console.error('[pro-table] StickyHeaderLayer: renderHeader error:', e) }
        r.restore()
        r.setFontSize(fontSize)
        r.setFillStyle(textColor)
        r.setTextBaseline('middle')
        continue
      }

      const { textX, textY } = getCellTextPosition(cx, cy, cw - sortArrowSpace, ch, cell.align, paddingX)
      r.setTextAlign(cell.align)
      if (cell.xOffset) {
        r.fillText(cell.title, textX - cell.xOffset, textY)
      } else {
        r.fillText(cell.title, textX, textY)
      }
      if (isSortable) {
        const arrowX = cx + cw - paddingX - 4
        drawSortArrows(r, arrowX, cy + ch / 2, sortState, colDef!.key, SORT_ARROW_COLOR, SORT_INACTIVE_COLOR)
      }
    }

    // ── main 区 per-cell 边框（右边缘竖线 + 父级底边横线）──
    r.setStrokeStyle(borderColor)
    r.setLineWidth(1)
    r.beginPath()
    for (const cell of headerGrid) {
      if (cell.fixed) continue
      // 列虚拟化：跳过范围外的单元格
      if (cell.col + cell.colSpan <= globalColStart) continue
      if (cell.col > globalColEnd) continue
      const cx = colOffsets[cell.col]
      const cw = colOffsets[cell.col + cell.colSpan] - colOffsets[cell.col]
      const cy = cell.row * headerRowHeight
      const ch = cell.rowSpan * headerRowHeight
      // 右边缘竖线
      r.moveTo(cx + cw + 0.5, cy)
      r.lineTo(cx + cw + 0.5, cy + ch)
      // 底边横线（仅非末行单元格，末行底部由全局分隔线覆盖）
      if (cell.row + cell.rowSpan < headerRows) {
        r.moveTo(cx, cy + ch - 0.5)
        r.lineTo(cx + cw, cy + ch - 0.5)
      }
    }
    r.stroke()

    r.restore()

    // ── 冻结左列表头（固定位置）──
    if (fixedLeftWidth > 0) {
      r.save()
      r.beginPath()
      r.rect(0, 0, fixedLeftWidth + 1, headerHeight)
      r.clip()
      // 按单元格逐个填充背景，避免覆盖 dept 上方属于非固定分组表头的空白区域
      r.setFillStyle(headerBgColor)
      for (const cell of headerGrid) {
        if (cell.fixed !== 'left') continue
        const bx = fixedLeftScreenX.get(cell.col) ?? 0
        const bw = colOffsets[cell.col + cell.colSpan] - colOffsets[cell.col]
        r.fillRect(bx, cell.row * headerRowHeight, bw, cell.rowSpan * headerRowHeight)
      }
      r.setFontSize(fontSize)
      r.setFillStyle(textColor)
      r.setTextBaseline('middle')
      for (const cell of headerGrid) {
        if (cell.fixed !== 'left') continue
        const lx = fixedLeftScreenX.get(cell.col) ?? 0
        const cw = colOffsets[cell.col + cell.colSpan] - colOffsets[cell.col]
        const ch = headerRowHeight * cell.rowSpan
        const cy = cell.row * headerRowHeight

        // __select__ 列：根据配置决定表头内容
        if (layout.leafColumns[cell.col]?.key === SELECT_COL_KEY && ctx.rowSelect) {
          const rs = ctx.rowSelect
          if (rs.columnTitle) {
            // 自定义标题：当作普通文本渲染
            const { textX, textY } = getCellTextPosition(lx, cy, cw, ch, 'center', paddingX)
            r.setTextAlign('center')
            r.fillText(rs.columnTitle, textX, textY)
          } else if (rs.mode === 'checkbox' && !rs.hideSelectAll) {
            // checkbox 模式且未隐藏全选框：绘制全选 checkbox
            const { selectedKeys, total } = rs
            const allSelected  = total > 0 && selectedKeys.size === total
            const someSelected = selectedKeys.size > 0 && !allSelected
            r.save()
            drawCheckbox(r, lx + cw / 2, cy + ch / 2, allSelected, someSelected)
            r.restore()
            r.setFontSize(fontSize)
            r.setFillStyle(textColor)
            r.setTextBaseline('middle')
          }
          // radio / hideSelectAll / 无内容：跳过，留空
          continue
        }

        const colDef2 = leafColumns[cell.col]
        const isSortable2 = colDef2?.sortable && cell.colSpan === 1 && cell.row + cell.rowSpan === headerRows
        const sortArrowSpace2 = isSortable2 ? 14 : 0

        if (cell.colNode?.renderHeader) {
          r.save()
          try {
            cell.colNode.renderHeader({
              ctx: r,
              x: lx, y: cy, width: cw, height: ch,
              title: cell.title,
              column: cell.colNode,
              isLeaf: !cell.colNode.children?.length,
              align: cell.align,
              fontSize, paddingX, textColor,
              drawText(text, color) {
                r.setFillStyle(color ?? textColor)
                r.setFontSize(fontSize)
                r.setTextAlign(cell.align)
                r.setTextBaseline('middle')
                const { textX: tx, textY: ty } = getCellTextPosition(lx, cy, cw, ch, cell.align, paddingX)
                r.fillText(String(text), tx, ty)
              },
              drawSortArrow() {
                if (!isSortable2) return
                const arrowX2 = lx + cw - paddingX - 4
                drawSortArrows(r, arrowX2, cy + ch / 2, sortState, colDef2!.key, SORT_ARROW_COLOR, SORT_INACTIVE_COLOR)
              },
              fillBackground(color, alpha = 1) {
                r.save()
                if (alpha < 1) r.setGlobalAlpha(alpha)
                r.setFillStyle(color)
                r.fillRect(lx, cy, cw, ch)
                r.restore()
              },
              drawRect(rx, ry, rw, rh, color, alpha = 1) {
                r.save()
                if (alpha < 1) r.setGlobalAlpha(alpha)
                r.setFillStyle(color)
                r.fillRect(rx, ry, rw, rh)
                r.restore()
              },
              drawCircle(circleX, circleY, radius, color, opts) {
                drawCirclePrimitive(r, circleX, circleY, radius, color, opts, fontSize)
              },
              drawRoundRect(rx, ry, rw, rh, radius, fillColor, strokeColor, lineWidth = 1) {
                r.save()
                roundRectPath(r, rx, ry, rw, rh, radius)
                if (fillColor) { r.setFillStyle(fillColor); r.fill() }
                if (strokeColor) { r.setStrokeStyle(strokeColor); r.setLineWidth(lineWidth); r.stroke() }
                r.restore()
              },
            })
          } catch (e) { console.error('[pro-table] StickyHeaderLayer: renderHeader error:', e) }
          r.restore()
          r.setFontSize(fontSize)
          r.setFillStyle(textColor)
          r.setTextBaseline('middle')
          continue
        }

        const { textX, textY } = getCellTextPosition(lx, cy, cw - sortArrowSpace2, ch, cell.align, paddingX)
        r.setTextAlign(cell.align)
        r.fillText(cell.title, textX, textY)
        if (isSortable2) {
          const arrowX2 = lx + cw - paddingX - 4
          drawSortArrows(r, arrowX2, cy + ch / 2, sortState, colDef2!.key, SORT_ARROW_COLOR, SORT_INACTIVE_COLOR)
        }
      }

      // 冻结左列 per-cell 边框（右边缘竖线 + 父级底边横线）
      r.setStrokeStyle(borderColor)
      r.setLineWidth(1)
      r.beginPath()
      for (const cell of headerGrid) {
        if (cell.fixed !== 'left') continue
        const lx = fixedLeftScreenX.get(cell.col) ?? 0
        const cw = colOffsets[cell.col + cell.colSpan] - colOffsets[cell.col]
        const cy = cell.row * headerRowHeight
        const ch = cell.rowSpan * headerRowHeight
        // 右边缘竖线：浮动时最右侧分隔线由阴影替代，不重复绘制；其余内部竖线始终绘制
        // cell.col + cell.colSpan >= fixedLeftCount 等价于该单元格右边界到达 fixedLeftWidth
        const isRightBoundary = cell.col + cell.colSpan >= fixedLeftCount
        if (!(scroll.left > 0 && isRightBoundary)) {
          r.moveTo(lx + cw + 0.5, cy)
          r.lineTo(lx + cw + 0.5, cy + ch)
        }
        // 顶部横线：当父级分组不是固定列时，固定列区域内的顶边不会被父级底边覆盖，需单独补画
        if (cell.row > 0) {
          r.moveTo(lx, cy - 0.5)
          r.lineTo(lx + cw, cy - 0.5)
        }
        // 底边横线（仅非末行单元格）
        if (cell.row + cell.rowSpan < headerRows) {
          r.moveTo(lx, cy + ch - 0.5)
          r.lineTo(lx + cw, cy + ch - 0.5)
        }
      }
      r.stroke()

      r.restore()
    }

    // ── 冻结右列表头（固定位置）──
    if (fixedRightWidth > 0) {
      r.save()
      r.beginPath()
      r.rect(rightStart, 0, fixedRightWidth, headerHeight)
      r.clip()
      // 按单元格逐个填充背景，避免覆盖非固定父级分组表头领域
      r.setFillStyle(headerBgColor)
      for (const cell of headerGrid) {
        if (cell.fixed !== 'right') continue
        const rx2 = fixedRightScreenX.get(cell.col) ?? 0
        const bw = colOffsets[cell.col + cell.colSpan] - colOffsets[cell.col]
        r.fillRect(rightStart + rx2, cell.row * headerRowHeight, bw, cell.rowSpan * headerRowHeight)
      }
      r.setFontSize(fontSize)
      r.setFillStyle(textColor)
      r.setTextBaseline('middle')
      for (const cell of headerGrid) {
        if (cell.fixed !== 'right') continue
        const lx = fixedRightScreenX.get(cell.col) ?? 0
        const cw = colOffsets[cell.col + cell.colSpan] - colOffsets[cell.col]
        const ch = headerRowHeight * cell.rowSpan
        const cy = cell.row * headerRowHeight
        const cellX = rightStart + lx
        const colDef3 = leafColumns[cell.col]
        const isSortable3 = colDef3?.sortable && cell.colSpan === 1 && cell.row + cell.rowSpan === headerRows
        const sortArrowSpace3 = isSortable3 ? 14 : 0

        if (cell.colNode?.renderHeader) {
          r.save()
          try {
            cell.colNode.renderHeader({
              ctx: r,
              x: cellX, y: cy, width: cw, height: ch,
              title: cell.title,
              column: cell.colNode,
              isLeaf: !cell.colNode.children?.length,
              align: cell.align,
              fontSize, paddingX, textColor,
              drawText(text, color) {
                r.setFillStyle(color ?? textColor)
                r.setFontSize(fontSize)
                r.setTextAlign(cell.align)
                r.setTextBaseline('middle')
                const { textX: tx, textY: ty } = getCellTextPosition(cellX, cy, cw, ch, cell.align, paddingX)
                r.fillText(String(text), tx, ty)
              },
              drawSortArrow() {
                if (!isSortable3) return
                const arrowX3 = cellX + cw - paddingX - 4
                drawSortArrows(r, arrowX3, cy + ch / 2, sortState, colDef3!.key, SORT_ARROW_COLOR, SORT_INACTIVE_COLOR)
              },
              fillBackground(color, alpha = 1) {
                r.save()
                if (alpha < 1) r.setGlobalAlpha(alpha)
                r.setFillStyle(color)
                r.fillRect(cellX, cy, cw, ch)
                r.restore()
              },
              drawRect(rx, ry, rw, rh, color, alpha = 1) {
                r.save()
                if (alpha < 1) r.setGlobalAlpha(alpha)
                r.setFillStyle(color)
                r.fillRect(rx, ry, rw, rh)
                r.restore()
              },
              drawCircle(circleX, circleY, radius, color, opts) {
                drawCirclePrimitive(r, circleX, circleY, radius, color, opts, fontSize)
              },
              drawRoundRect(rx, ry, rw, rh, radius, fillColor, strokeColor, lineWidth = 1) {
                r.save()
                roundRectPath(r, rx, ry, rw, rh, radius)
                if (fillColor) { r.setFillStyle(fillColor); r.fill() }
                if (strokeColor) { r.setStrokeStyle(strokeColor); r.setLineWidth(lineWidth); r.stroke() }
                r.restore()
              },
            })
          } catch (e) { console.error('[pro-table] StickyHeaderLayer: renderHeader error:', e) }
          r.restore()
          r.setFontSize(fontSize)
          r.setFillStyle(textColor)
          r.setTextBaseline('middle')
          continue
        }

        const { textX, textY } = getCellTextPosition(cellX, cy, cw - sortArrowSpace3, ch, cell.align, paddingX)
        r.setTextAlign(cell.align)
        r.fillText(cell.title, textX, textY)
        if (isSortable3) {
          const arrowX3 = cellX + cw - paddingX - 4
          drawSortArrows(r, arrowX3, cy + ch / 2, sortState, colDef3!.key, SORT_ARROW_COLOR, SORT_INACTIVE_COLOR)
        }
      }

      // 冻结右列 per-cell 边框（右边缘竖线 + 父级底边横线）
      r.setStrokeStyle(borderColor)
      r.setLineWidth(1)
      r.beginPath()
      for (const cell of headerGrid) {
        if (cell.fixed !== 'right') continue
        const lx = fixedRightScreenX.get(cell.col) ?? 0
        const cw = colOffsets[cell.col + cell.colSpan] - colOffsets[cell.col]
        const cy = cell.row * headerRowHeight
        const ch = cell.rowSpan * headerRowHeight
        const cellX = rightStart + lx
        // 右边缘竖线
        r.moveTo(cellX + cw + 0.5, cy)
        r.lineTo(cellX + cw + 0.5, cy + ch)
        // 顶部横线：当父级分组不是固定列时，需补画
        if (cell.row > 0) {
          r.moveTo(cellX, cy - 0.5)
          r.lineTo(cellX + cw, cy - 0.5)
        }
        // 底边横线（仅非末行单元格）
        if (cell.row + cell.rowSpan < headerRows) {
          r.moveTo(cellX, cy + ch - 0.5)
          r.lineTo(cellX + cw, cy + ch - 0.5)
        }
      }
      // 左边缘（主区域与冻结右列的分隔线）
      // 仅在滚动到最右时绘制，与 FixedRightLayer 行为一致；
      // 其他情况由阴影层提供视觉分隔，保持左边界对齐。
      const _maxScrollLeft = Math.max(0, layout.totalWidth - viewport.w)
      if (scroll.left >= _maxScrollLeft - 1) {
        r.moveTo(rightStart + 0.5, 0)
        r.lineTo(rightStart + 0.5, headerHeight)
      }
      r.stroke()

      r.restore()
    }

    // ── 表头底部分隔线（在当前 clip 内画，仅表头区） ──
    r.setStrokeStyle(borderColor)
    r.setLineWidth(1)
    r.beginPath()
    // 顶边
    r.moveTo(0, 0.5)
    r.lineTo(drawW, 0.5)
    // 底边（表头与正文分隔线）
    r.moveTo(0, headerHeight - 0.5)
    r.lineTo(drawW, headerHeight - 0.5)
    // 左边（表头范围）
    r.moveTo(0.5, 0)
    r.lineTo(0.5, headerHeight)
    // 右边（表头范围）
    r.moveTo(drawW + 0.5, 0)
    r.lineTo(drawW + 0.5, headerHeight)
    r.stroke()

    r.restore()

    // ── 全表外边框线（超出表头 clip 范围，单独绘制）──
    r.save()
    r.translate(scroll.left, scroll.top)
    r.setStrokeStyle(borderColor)
    r.setLineWidth(1)
    r.beginPath()
    // 左边（全高）
    r.moveTo(0.5, 0)
    r.lineTo(0.5, viewport.h)
    // 右边（全高）
    r.moveTo(drawW + 0.5, 0)
    r.lineTo(drawW + 0.5, viewport.h)
    // 底边（全宽）
    r.moveTo(0, viewport.h - 0.5)
    r.lineTo(drawW, viewport.h - 0.5)
    r.stroke()
    r.restore()

    // ── 固定列阴影（表头区内联绘制，确保在所有表头内容之上）──
    // ShadowLayer(z=55) < StickyHeaderLayer(z=60)，表头内容会覆盖阴影层。
    // 在此补绘 header 范围内的固定列阴影条，保持与 body 区视觉一致。
    const SHADOW_W = 8
    r.save()
    r.translate(scroll.left, scroll.top)
    if (fixedLeftWidth > 0 && scroll.left > 0) {
      const gx = fixedLeftWidth
      const sy = fixedLeftShadowY
      const sh = headerHeight - sy
      if (sh > 0) {
        const raw = (r as any)._ctx
        if (raw?.createLinearGradient) {
          try {
            const grad = raw.createLinearGradient(gx, 0, gx + SHADOW_W, 0)
            grad.addColorStop(0, 'rgba(0,0,0,0.15)')
            grad.addColorStop(1, 'rgba(0,0,0,0)')
            r.setFillStyle(grad)
            r.fillRect(gx, sy, SHADOW_W, sh)
          } catch { _drawFallbackShadow(r, gx, sy, SHADOW_W, sh) }
        } else {
          _drawFallbackShadow(r, gx, sy, SHADOW_W, sh)
        }
      }
    }
    if (fixedRightWidth > 0) {
      const maxScrollLeft = Math.max(0, layout.totalWidth - viewport.w)
      if (scroll.left < maxScrollLeft - 1) {
        const rightStart = Math.min(viewport.w - fixedRightWidth, layout.totalWidth - fixedRightWidth)
        const gx = rightStart - SHADOW_W
        const sy = fixedRightShadowY
        const sh = headerHeight - sy
        if (sh > 0) {
          const raw = (r as any)._ctx
          if (raw?.createLinearGradient) {
            try {
              const grad = raw.createLinearGradient(gx + SHADOW_W, 0, gx, 0)
              grad.addColorStop(0, 'rgba(0,0,0,0.15)')
              grad.addColorStop(1, 'rgba(0,0,0,0)')
              r.setFillStyle(grad)
              r.fillRect(gx, sy, SHADOW_W, sh)
            } catch { _drawFallbackShadow(r, gx, sy, SHADOW_W, sh) }
          } else {
            _drawFallbackShadow(r, gx, sy, SHADOW_W, sh)
          }
        }
      }
    }
    r.restore()
  }
}

function _drawFallbackShadow(r: IRenderer, x: number, y: number, w: number, h: number) {
  r.setGlobalAlpha(0.15)
  r.setFillStyle('#000000')
  r.fillRect(x, y, w, h)
  r.setGlobalAlpha(1)
}
