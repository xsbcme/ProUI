/**
 * layers/BodyLayer.ts
 * 表体绘制层（zIndex=0）：
 * 一次遍历完成行背景（斑马纹/hover/rowBgColor）、单元格内容、行间格线。
 * 仅绘制 main 区（非冻结列），冻结列由 FixedLeftLayer / FixedRightLayer 负责。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import type { ColumnNode, CellRenderParams, ResolvedOptions, RowData, ActionButtonConfig, CircleOptions, IColumnGroup } from '../types'
import { getCellTextPosition, truncateWithEllipsis, wrapTextLines, estimateCharWidth } from '../hooks/useTableLayout'
import { BodySpanMask } from './spanHelper'
import { drawCirclePrimitive } from '../utils'

export interface BodyLayerOptions {
  /** 是否启用斑马纹*/
  enableStriped: boolean
  /** 是否启用行悬停高亮 */
  enableHover: boolean
  /** 当前 hover 行索引，-1 表示无 hover */
  hoveredRowIndex: number
  /** 是否启用列悬停高亮 */
  enableColHover: boolean
  /** 当前 hover 列 key，'' 表示无 hover */
  hoveredColKey: string  /** hover 时指针在单元格内的局部 X 坐标 */
  hoveredLocalX: number
  /** hover 时指针在单元格内的局部 Y 坐标 */
  hoveredLocalY: number
  /** 当前按下的点击区域标识 */
  pressedArea: { colKey: string; rowIndex: number; areaKey: string } | null}

export class BodyLayer implements ITableLayer {
  readonly name = 'body'
  readonly zIndex = 0
  isDirty = true

  /** 列 key → mainCols 中索引的映射表，布局变化时重建，避免每帧 hover 时 O(N) findIndex */
  private _mainColKeyMap: Map<string, number> = new Map()
  private _lastMainCols: IColumnGroup[] | null = null

  /**
   * BodySpanMask 跨帧缓存：当 data/mainCols 引用不变且本帧 rowStart/rowEnd
   * 完全覆盖在上次扫描范围内时，直接复用，避免每帧 O(可见行×所有列) 重建。
   */
  private _spanMaskCache: {
    data: RowData[]
    cols: IColumnGroup[]
    scanStart: number
    scanEnd: number
    mask: BodySpanMask
  } | null = null

  constructor(private _layerOpts: BodyLayerOptions) {}

  markDirty() { this.isDirty = true }

  updateOptions(opts: Partial<BodyLayerOptions>) {
    Object.assign(this._layerOpts, opts)
  }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    const { layout, scroll, viewport, zones, rows, virtual, options } = ctx
    const { headerHeight, fixedLeftWidth, fixedRightWidth, rowOffsets, rowHeights } = layout
    const mainCols = layout.cols.main
    if (mainCols.length === 0) return

    // 列 key → 索引映射表：只在 mainCols 引用变化时重建，避免每帧 findIndex
    if (mainCols !== this._lastMainCols) {
      this._lastMainCols = mainCols
      this._mainColKeyMap = new Map(mainCols.map((g, i) => [g.col.key, i]))
    }

    const mainAreaX = fixedLeftWidth
    const rightStart = Math.min(viewport.w - fixedRightWidth, layout.totalWidth - fixedRightWidth)
    const mainAreaW = rightStart - fixedLeftWidth
    if (mainAreaW <= 0) return

    const mainContentW = layout.mainColOffsets[mainCols.length]
    const mainDrawW = Math.min(mainAreaW, mainContentW)
    const bodyTop = headerHeight + zones.topH
    const bodyH = viewport.h - headerHeight - zones.topH - zones.botH

    r.save()
    r.beginPath()
    r.rect(mainAreaX + scroll.left, bodyTop + scroll.top, mainAreaW + 1, bodyH)
    r.clip()

    r.setFillStyle(options.bodyBgColor)
    r.fillRect(mainAreaX + scroll.left, bodyTop + scroll.top, mainAreaW, bodyH)

    const { rowStart, rowEnd, colStart, colEnd } = virtual
    const data = rows.body
    const baseCellH = layout.cellHeight
    const clickRegistry = ctx.clickAreaRegistry

    // 复用 computeTableLayout 预算的前缀和，避免每帧重新分配数组
    const colOffsets = layout.mainColOffsets

    const hasSpans = layout.hasSpan
    let spanMask: BodySpanMask | null = null
    if (hasSpans) {
      // 跨帧缓存：data/mainCols 引用相同且扫描范围已覆盖当前 rowStart/rowEnd 时复用
      const c = this._spanMaskCache
      const LOOKAHEAD = 32 // 与 BodySpanMask 内部 ROWSPAN_LOOKAHEAD 保持一致
      if (c && c.data === data && c.cols === mainCols &&
          rowStart >= c.scanStart && rowEnd <= c.scanEnd) {
        spanMask = c.mask
      } else {
        spanMask = new BodySpanMask(data, mainCols, rowStart, rowEnd)
        this._spanMaskCache = {
          data, cols: mainCols,
          scanStart: Math.max(0, rowStart - LOOKAHEAD),
          scanEnd: Math.min(data.length - 1, rowEnd + LOOKAHEAD),
          mask: spanMask,
        }
      }
    } else {
      this._spanMaskCache = null
    }

    const getCellDims = (ri: number, ci: number, cs: number, rs: number) => ({
      drawW: colOffsets[ci + cs] - colOffsets[ci],
      drawH: rowOffsets[Math.min(ri + rs, data.length)] - rowOffsets[ri],
    })

    // Pass 1: row backgrounds (stripe, rowBgColor)
    for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
      const rowH = rowHeights[i]
      const rowY = bodyTop + rowOffsets[i]
      if (this._layerOpts.enableStriped && i % 2 === 1) {
        r.setFillStyle(options.stripedBgColor)
        r.fillRect(mainAreaX, rowY, mainContentW, rowH)
      }
      const customBg = options.rowBgColor?.(data[i], i)
      if (customBg) {
        r.setFillStyle(customBg)
        r.fillRect(mainAreaX, rowY, mainContentW, rowH)
      }
      if (ctx.rowSelect?.selectedKeys.has(i)) {
        r.setFillStyle('rgba(24,144,255,0.08)')
        r.fillRect(mainAreaX, rowY, mainContentW, rowH)
      }
    }

    // Pass 1b: normalize merged cell backgrounds (prevent stripe fragments in rowspan cells)
    if (spanMask) {
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        for (let j = colStart; j <= colEnd && j < mainCols.length; j++) {
          if (spanMask.isMasked(i, j)) continue
          const span = spanMask.getSpan(i, j)
          if (span.rowspan <= 1) continue
          const cellX = mainAreaX + colOffsets[j]
          const cellY = bodyTop + rowOffsets[i]
          const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
          r.setFillStyle(options.bodyBgColor)
          r.fillRect(cellX, cellY, drawW, drawH)
          if (this._layerOpts.enableStriped && i % 2 === 1) {
            r.setFillStyle(options.stripedBgColor)
            r.fillRect(cellX, cellY, drawW, drawH)
          }
          const cBg = options.rowBgColor?.(data[i], i)
          if (cBg) {
            r.setFillStyle(cBg)
            r.fillRect(cellX, cellY, drawW, drawH)
          }
        }
      }
    }

    // Pass 2: col hover (under row hover)
    const hovColKey = this._layerOpts.hoveredColKey
    if (this._layerOpts.enableColHover && hovColKey) {
      const hovColIdx = this._mainColKeyMap.get(hovColKey) ?? -1
      if (hovColIdx >= 0) {
        const colX = mainAreaX + colOffsets[hovColIdx]
        const colW = mainCols[hovColIdx].width
        r.setFillStyle(options.hoverColBgColor)
        r.fillRect(colX, bodyTop, colW, layout.bodyHeight)
      }
    }

    // Pass 3: row hover (overrides col hover at intersection)
    const hovIdx = this._layerOpts.hoveredRowIndex
    if (this._layerOpts.enableHover && hovIdx >= rowStart && hovIdx <= rowEnd && hovIdx < data.length) {
      // rowspan 合并格：计算覆盖 hovIdx 的完整 rowspan 范围，确保整个合并区域全量高亮
      let hovY = bodyTop + rowOffsets[hovIdx]
      let hovH = rowHeights[hovIdx]
      if (spanMask) {
        const { topRow, botRow } = spanMask.getHoverRowRange(hovIdx, data.length)
        hovY = bodyTop + rowOffsets[topRow]
        hovH = rowOffsets[Math.min(botRow + 1, data.length)] - rowOffsets[topRow]
      }
      r.setFillStyle(options.hoverRowBgColor)
      r.fillRect(mainAreaX, hovY, mainContentW, hovH)
    }

    // Pass 4: cell backgrounds cellBgColor (span-aware; drawn after hover so animation is never covered)
    for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
      const rowY = bodyTop + rowOffsets[i]
      for (let j = colStart; j <= colEnd && j < mainCols.length; j++) {
        if (spanMask?.isMasked(i, j)) continue
        const { col } = mainCols[j]
        const dynamicBg = options.cellBgColor?.(data[i], i, col.key)
        const bg = dynamicBg ?? col.cellBgColor
        if (!bg) continue
        const span = spanMask?.getSpan(i, j) ?? { colspan: 1, rowspan: 1 }
        const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
        r.setFillStyle(bg)
        r.fillRect(mainAreaX + colOffsets[j], rowY, drawW, drawH)
      }
    }

    // Pass 5: cell content (span-aware)
    const hovLocalX = this._layerOpts.hoveredLocalX
    const hovLocalY = this._layerOpts.hoveredLocalY
    const pressedArea = this._layerOpts.pressedArea
    const treeInfo = ctx.treeInfo
    for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
      const rowY = bodyTop + rowOffsets[i]
      for (let j = colStart; j <= colEnd && j < mainCols.length; j++) {
        if (spanMask?.isMasked(i, j)) continue
        const { col } = mainCols[j]
        const span = spanMask?.getSpan(i, j) ?? { colspan: 1, rowspan: 1 }
        const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
        const cellHovered = i === hovIdx && col.key === hovColKey
        const cellPressedKey = (pressedArea && pressedArea.rowIndex === i && pressedArea.colKey === col.key) ? pressedArea.areaKey : null
        const cellX = mainAreaX + colOffsets[j]
        // 单元格内局部坐标 → 屏幕坐标转换：单元格逻辑坐标 + 局部偏移 - scroll
        const regArea = (key: string, lx: number, ly: number, lw: number, lh: number,
                         onClick: (row: RowData, rowIndex: number) => void) => {
          clickRegistry.register({
            screenX: cellX + lx - scroll.left,
            screenY: rowY + ly - scroll.top,
            width: lw, height: lh,
            key, cellKey: `${col.key}:${i}`,
            onClick, row: data[i], rowIndex: i,
          })
        }
        // 树形缩进 + 展开图标
        let treePad = 0
        if (treeInfo && col.key === treeInfo.treeColumnKey) {
          const row = data[i]
          const level: number = row.__level__ ?? 0
          const hasChildren: boolean = !!row.__hasChildren__
          const expanded: boolean = !!row.__expanded__
          treePad = _drawTreeIndent(r, treeInfo, row, level, hasChildren, expanded, cellX, rowY, drawW, drawH, options, regArea)
        }
        const textW = drawW - treePad
        if (textW > 0) {
          // 有缩进时强制省略号模式，避免文字被无声截断
          const drawCol = treePad > 0 && col.cellOverflow !== 'ellipsis' && col.cellOverflow !== 'wrap'
            ? { ...col, cellOverflow: 'ellipsis' as const }
            : col
          _drawCell(r, drawCol, data[i], cellX + treePad, rowY, textW, drawH, i, options, baseCellH, cellHovered, hovLocalX, hovLocalY, cellPressedKey, regArea)
        }
      }
    }

    // Partial rowspans: spans starting before rowStart that bleed into view
    if (spanMask) {
      for (const ps of spanMask.partialSpans) {
        if (ps.colIdx + ps.colspan > mainCols.length) continue
        const rowY = bodyTop + rowOffsets[rowStart]
        const endRow = Math.min(ps.srcRowIdx + ps.rowspan - 1, rowEnd, data.length - 1)
        const drawH = rowOffsets[endRow + 1] - rowOffsets[rowStart]
        const drawW = colOffsets[ps.colIdx + ps.colspan] - colOffsets[ps.colIdx]
        const cellX = mainAreaX + colOffsets[ps.colIdx]
        // Clear stripe/rowBg fragments inside partial span area
        r.setFillStyle(options.bodyBgColor)
        r.fillRect(cellX, rowY, drawW, drawH)
        if (this._layerOpts.enableStriped && ps.srcRowIdx % 2 === 1) {
          r.setFillStyle(options.stripedBgColor)
          r.fillRect(cellX, rowY, drawW, drawH)
        }
        const psBgRow = options.rowBgColor?.(data[ps.srcRowIdx], ps.srcRowIdx)
        if (psBgRow) {
          r.setFillStyle(psBgRow)
          r.fillRect(cellX, rowY, drawW, drawH)
        }
        const { col } = mainCols[ps.colIdx]
        const psBg = options.cellBgColor?.(data[ps.srcRowIdx], ps.srcRowIdx, col.key) ?? col.cellBgColor
        if (psBg) {
          r.setFillStyle(psBg)
          r.fillRect(cellX, rowY, drawW, drawH)
        }
        _drawCell(r, col, data[ps.srcRowIdx], cellX, rowY, drawW, drawH, ps.srcRowIdx, options, baseCellH)
      }
    }

    // Pass 6: borders
    r.setStrokeStyle(options.borderColor)
    r.setLineWidth(1)
    r.beginPath()
    if (spanMask) {
      // Per-cell: right border + bottom border
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        const rowY = bodyTop + rowOffsets[i]
        for (let j = colStart; j <= colEnd && j < mainCols.length; j++) {
          if (spanMask.isMasked(i, j)) continue
          const span = spanMask.getSpan(i, j)
          const { drawW, drawH } = getCellDims(i, j, span.colspan, span.rowspan)
          const cellX = mainAreaX + colOffsets[j]
          r.moveTo(cellX + drawW + 0.5, rowY)
          r.lineTo(cellX + drawW + 0.5, rowY + drawH)
          r.moveTo(cellX, rowY + drawH + 0.5)
          r.lineTo(cellX + drawW, rowY + drawH + 0.5)
        }
      }
      for (const ps of spanMask.partialSpans) {
        if (ps.colIdx + ps.colspan > mainCols.length) continue
        const rowY = bodyTop + rowOffsets[rowStart]
        const endRow = Math.min(ps.srcRowIdx + ps.rowspan - 1, rowEnd, data.length - 1)
        const drawH = rowOffsets[endRow + 1] - rowOffsets[rowStart]
        const drawW = colOffsets[ps.colIdx + ps.colspan] - colOffsets[ps.colIdx]
        const cellX = mainAreaX + colOffsets[ps.colIdx]
        r.moveTo(cellX + drawW + 0.5, rowY)
        r.lineTo(cellX + drawW + 0.5, rowY + drawH)
        r.moveTo(cellX, rowY + drawH + 0.5)
        r.lineTo(cellX + drawW, rowY + drawH + 0.5)
      }
      // 左外边框（无 fixedLeft 时 main 区左侧即表格最左侧）
      if (fixedLeftWidth === 0) {
        r.moveTo(mainAreaX + 0.5, bodyTop)
        r.lineTo(mainAreaX + 0.5, bodyTop + layout.bodyHeight)
      }
    } else {
      // Fast path: full-height column lines + per-row bottom lines
      for (let i = rowStart; i <= rowEnd && i < data.length; i++) {
        const rowY = bodyTop + rowOffsets[i]
        const rowH = rowHeights[i]
        r.moveTo(mainAreaX + scroll.left, rowY + rowH + 0.5)
        r.lineTo(mainAreaX + scroll.left + mainContentW, rowY + rowH + 0.5)
      }
      let vx = mainAreaX + colOffsets[colStart]
      for (let j = colStart; j <= colEnd && j < mainCols.length; j++) {
        r.moveTo(vx + 0.5, headerHeight + zones.topH)
        r.lineTo(vx + 0.5, headerHeight + zones.topH + layout.bodyHeight)
        vx += mainCols[j].width
      }
      r.moveTo(vx + 0.5, headerHeight + zones.topH)
      r.lineTo(vx + 0.5, headerHeight + zones.topH + layout.bodyHeight)
      // 左外边框（无 fixedLeft 区时，main 区左侧就是表格最左侧）
      if (fixedLeftWidth === 0) {
        r.moveTo(mainAreaX + 0.5, headerHeight + zones.topH)
        r.lineTo(mainAreaX + 0.5, headerHeight + zones.topH + layout.bodyHeight)
      }
    }
    r.stroke()

    r.restore()
  }
}

// ─── 单元格绘制辅助───────────────────────────────────────────────────────────

function _drawCell(
  r: IRenderer,
  col: ColumnNode,
  row: RowData,
  x: number,
  y: number,
  w: number,
  h: number,
  rowIndex: number,
  options: ResolvedOptions,
  baseCellH?: number,
  isHovered?: boolean,
  hoveredLocalX?: number,
  hoveredLocalY?: number,
  pressedAreaKey?: string | null,
  registerArea?: (key: string, lx: number, ly: number, lw: number, lh: number,
                  onClick: (row: RowData, rowIndex: number) => void) => void,
) {
  const { textColor, fontSize, paddingX } = options
  const align = col.cellAlign ?? 'left'
  const value = row[col.key]

  if (typeof col.render === 'function') {
    const params: CellRenderParams = {
      ctx: r,
      x, y, width: w, height: h,
      row, value, rowIndex, align, fontSize, paddingX, textColor,
      isHovered: !!isHovered,
      hoveredLocalX: isHovered ? (hoveredLocalX ?? -1) : -1,
      hoveredLocalY: isHovered ? (hoveredLocalY ?? -1) : -1,
      pressedAreaKey: pressedAreaKey ?? null,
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
      drawButtons(buttons: ActionButtonConfig[]) {
        r.save()
        r.setFontSize(BTN_FONT)
        const measureFn = (t: string) => r.measureText(t)
        const rects = _computeBtnRects(w, h, buttons, measureFn, align)
        // 通过 registerArea 注册到全局 ClickAreaRegistry
        if (registerArea) {
          for (let bi = 0; bi < buttons.length; bi++) {
            const btn = buttons[bi]
            if (btn.onClick) {
              const cb = btn.onClick
              registerArea(btn.key, rects[bi].x, rects[bi].y, rects[bi].w, rects[bi].h, cb)
            }
          }
        }
        _drawBtnsFromRects(r, buttons, rects, x, y, w, h, options,
          isHovered ? (hoveredLocalX ?? -1) : -1,
          isHovered ? (hoveredLocalY ?? -1) : -1,
          pressedAreaKey)
        r.restore()
      },
      registerClickArea(key, lx, ly, lw, lh, onClick) {
        registerArea?.(key, lx, ly, lw, lh, onClick)
      },
    }
    r.save()
    try {
      col.render(params)
    } catch (e) {
      console.error('[pro-table] BodyLayer: col.render error:', e)
    }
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
    r.setTextAlign(align)  // 移到 save() 前：restore() 后缓存可恢复此值，相邻同 align 单元格命中缓存
    r.save()
    r.beginPath()
    r.rect(x + paddingX, y, w - paddingX * 2, h)
    r.clip()
    r.fillText(text, textX, textY)
    r.restore()
  } else if (col.cellOverflow === 'wrap') {
    const lines = wrapTextLines(rawText, w - paddingX * 2, fontSize, col.maxLines ?? 0)
    const lineTextH = Math.ceil(options.fontSize * 1.5)
    const totalTextH = lines.length * lineTextH
    let ty = y + (h - totalTextH) / 2 + lineTextH / 2
    for (const line of lines) {
      const { textX } = getCellTextPosition(x, ty, w, 0, align, paddingX)
      r.setTextAlign(align)
      r.fillText(line, textX, ty)
      ty += lineTextH
    }
  } else {
    // clip mode: prevent text from overflowing into neighbour columns
    r.setTextAlign(align)  // 移到 save() 前：restore() 后缓存可恢复此值，相邻同 align 单元格命中缓存
    r.save()
    r.beginPath()
    r.rect(x + paddingX, y, w - paddingX * 2, h)
    r.clip()
    const { textX, textY } = getCellTextPosition(x, y, w, h, align, paddingX)
    r.fillText(rawText, textX, textY)
    r.restore()
  }
}

// ─── 内置操作按钮绘制 ─────────────────────────────────────────────────────────

const BTN_FONT = 12
const BTN_GAP = 12
const BTN_PAD_X = 10
const BTN_INNER_PAD = 10
const BTN_H = 22
const BTN_RADIUS = 3

interface BtnRect { key: string; x: number; y: number; w: number; h: number }

function _computeBtnRects(
  cellW: number, cellH: number,
  buttons: ActionButtonConfig[],
  measureFn: (t: string) => { width: number },
  align: 'left' | 'center' | 'right' = 'left',
): BtnRect[] {
  // 先计算总宽度
  const items: { key: string; w: number }[] = []
  let totalW = 0
  for (const btn of buttons) {
    const isLink = (btn.type ?? 'link') === 'link'
    const tw = measureFn(btn.label).width
    const w = isLink ? tw : tw + BTN_INNER_PAD * 2
    items.push({ key: btn.key, w })
    totalW += w
  }
  totalW += (items.length - 1) * BTN_GAP

  let cx = BTN_PAD_X
  if (align === 'center') cx = (cellW - totalW) / 2
  else if (align === 'right') cx = cellW - BTN_PAD_X - totalW

  const rects: BtnRect[] = []
  const y = (cellH - BTN_H) / 2
  for (const item of items) {
    rects.push({ key: item.key, x: cx, y, w: item.w, h: BTN_H })
    cx += item.w + BTN_GAP
  }
  return rects
}

/** 根据预计算的 rects 绘制按钮（hover / pressed 样式） */
function _drawBtnsFromRects(
  r: IRenderer,
  buttons: ActionButtonConfig[],
  rects: BtnRect[],
  cellX: number,
  cellY: number,
  cellW: number,
  cellH: number,
  options: ResolvedOptions,
  localX: number,
  localY: number,
  pressedBtnKey?: string | null,
) {
  // 检测 hover 的按钮
  let hoveredKey: string | null = null
  if (localX >= 0 && localY >= 0) {
    for (const rect of rects) {
      if (localX >= rect.x && localX <= rect.x + rect.w &&
          localY >= rect.y && localY <= rect.y + rect.h) {
        hoveredKey = rect.key
        break
      }
    }
  }

  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i]
    const rect = rects[i]
    const isLink = (btn.type ?? 'link') === 'link'
    const baseColor = btn.color ?? '#1890ff'
    const isPressed = pressedBtnKey === btn.key
    const isBtnHovered = hoveredKey === btn.key
    const color = isPressed
      ? _darken(baseColor, 0.25)
      : isBtnHovered
        ? (btn.hoverColor ?? (isLink ? _lighten(baseColor, 0.15) : _darken(baseColor, 0.12)))
        : baseColor

    const bx = cellX + rect.x
    const by = cellY + rect.y

    if (isLink) {
      r.setFillStyle(color)
      r.setFontSize(BTN_FONT)
      r.setTextAlign('left')
      r.setTextBaseline('middle')
      r.fillText(btn.label, bx, by + rect.h / 2)
      if (isBtnHovered || isPressed) {
        const tw = r.measureText(btn.label).width
        // 下划线 Y 需加上 textMiddleYOffset：旧 API (App/低版本小程序) 的 fillText 会额外
        // 向下偏移 fontSize×0.35，路径指令不受此补偿影响，需手动对齐到文字真实底部。
        const textCenterY = by + rect.h / 2 + r.textMiddleYOffset()
        r.setStrokeStyle(color)
        r.setLineWidth(1)
        r.beginPath()
        r.moveTo(bx, textCenterY + BTN_FONT / 2 + 1)
        r.lineTo(bx + tw, textCenterY + BTN_FONT / 2 + 1)
        r.stroke()
      }
    } else {
      r.setFillStyle(color)
      _roundRect(r, bx, by, rect.w, rect.h, BTN_RADIUS)
      r.fill()
      r.setFillStyle(btn.textColor ?? '#fff')
      r.setFontSize(BTN_FONT)
      r.setTextAlign('center')
      r.setTextBaseline('middle')
      r.fillText(btn.label, bx + rect.w / 2, by + rect.h / 2)
    }
  }
}

function _roundRect(r: IRenderer, x: number, y: number, w: number, h: number, rad: number) {
  r.beginPath()
  r.moveTo(x + rad, y)
  r.lineTo(x + w - rad, y)
  r.arc(x + w - rad, y + rad, rad, -Math.PI / 2, 0)
  r.lineTo(x + w, y + h - rad)
  r.arc(x + w - rad, y + h - rad, rad, 0, Math.PI / 2)
  r.lineTo(x + rad, y + h)
  r.arc(x + rad, y + h - rad, rad, Math.PI / 2, Math.PI)
  r.lineTo(x, y + rad)
  r.arc(x + rad, y + rad, rad, Math.PI, Math.PI * 3 / 2)
  r.closePath()
}

function _darken(hex: string, amount: number): string {
  const c = hex.replace('#', '')
  const n = parseInt(c, 16)
  const R = Math.max(0, ((n >> 16) & 0xff) * (1 - amount)) | 0
  const G = Math.max(0, ((n >> 8) & 0xff) * (1 - amount)) | 0
  const B = Math.max(0, (n & 0xff) * (1 - amount)) | 0
  return `#${((R << 16) | (G << 8) | B).toString(16).padStart(6, '0')}`
}

function _lighten(hex: string, amount: number): string {
  const c = hex.replace('#', '')
  const n = parseInt(c, 16)
  const R = Math.min(255, ((n >> 16) & 0xff) + (255 - ((n >> 16) & 0xff)) * amount) | 0
  const G = Math.min(255, ((n >> 8) & 0xff) + (255 - ((n >> 8) & 0xff)) * amount) | 0
  const B = Math.min(255, (n & 0xff) + (255 - (n & 0xff)) * amount) | 0
  return `#${((R << 16) | (G << 8) | B).toString(16).padStart(6, '0')}`
}

// ─── 树形缩进 + 展开/折叠图标绘制 ────────────────────────────────────────────

const TREE_ICON_SIZE = 10  // 展开/折叠图标大小（px）
const TREE_ICON_PAD = 2    // 图标与文字之间的间距

/**
 * 在树形列的单元格前绘制缩进和展开/折叠图标。
 * 返回值为总缩进宽度（包括图标），调用方据此偏移后续内容绘制。
 */
export function _drawTreeIndent(
  r: IRenderer,
  treeInfo: NonNullable<import('./ITableLayer').ILayerDrawContext['treeInfo']>,
  row: RowData,
  level: number,
  hasChildren: boolean,
  expanded: boolean,
  cellX: number, cellY: number,
  cellW: number, cellH: number,
  options: ResolvedOptions,
  regArea?: (key: string, lx: number, ly: number, lw: number, lh: number,
             onClick: (row: RowData, rowIndex: number) => void) => void,
): number {
  const iconSpace = TREE_ICON_SIZE + TREE_ICON_PAD
  // 缩进上限：保证图标始终显示 + 右侧至少留出 "..." 的宽度（不能被完全挤掉）
  const eW = Math.ceil(3 * estimateCharWidth('.', options.fontSize))
  const maxIndent = Math.max(0, cellW - iconSpace - 3 * options.paddingX - eW)
  const indentOffset = Math.min(level * treeInfo.indent, maxIndent)

  if (hasChildren || (row as any).__loading__) {
    const iconX = indentOffset + options.paddingX
    const iconCX = iconX + TREE_ICON_SIZE / 2
    const iconCY = cellH / 2

    if ((row as any).__loading__) {
      // 加载中：绘制圆圈 loading 图标
      const s = TREE_ICON_SIZE / 2 - 1
      r.save()
      r.setStrokeStyle('rgba(24,144,255,0.85)')
      r.setLineWidth(1.5)
      r.beginPath()
      // 绘制四分之三圆弧表示 loading（canvas 不支持动画，用静态弧线占位）
      r.arc(cellX + iconCX, cellY + iconCY, s, -Math.PI / 2, Math.PI)
      r.stroke()
      r.restore()
    } else {
      // 绘制三角图标
      const s = TREE_ICON_SIZE / 2 - 1  // 三角半径
      r.save()
      r.beginPath()
      if (expanded) {
        // 向下三角 ▼
        r.moveTo(cellX + iconCX - s, cellY + iconCY - s * 0.5)
        r.lineTo(cellX + iconCX + s, cellY + iconCY - s * 0.5)
        r.lineTo(cellX + iconCX, cellY + iconCY + s * 0.7)
      } else {
        // 向右三角 ▶
        r.moveTo(cellX + iconCX - s * 0.5, cellY + iconCY - s)
        r.lineTo(cellX + iconCX + s * 0.7, cellY + iconCY)
        r.lineTo(cellX + iconCX - s * 0.5, cellY + iconCY + s)
      }
      r.closePath()
      r.setFillStyle(options.textColor)
      r.fill()
      r.restore()

      // 注册图标点击区域（loading 中不可点击）
      if (regArea) {
        const rk = treeInfo.rowKeyField
        const key = row[rk]
        const toggle = treeInfo.toggleExpand
        regArea('__tree_toggle__', iconX - 2, 0, TREE_ICON_SIZE + 4, cellH,
          () => toggle(key))
      }
    }
    return indentOffset + iconSpace + options.paddingX
  }

  // 叶子节点：仅缩进，无图标，但留出图标空间保持对齐
  return indentOffset + iconSpace + options.paddingX
}

