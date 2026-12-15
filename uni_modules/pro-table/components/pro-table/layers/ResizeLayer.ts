/**
 * layers/ResizeLayer.ts
 * 列/行大小拖拽层（zIndex=65）。
 *
 * 职责：
 *   1. 在表头可调整列（col.resizable=true）的右边缘绘制拖拽手柄指示条。
 *   2. 在行数据中设置了 `__resizable__: true` 的各行底边绘制拖拽手柄指示条。
 *   3. 拖拽过程中绘制虚线指示线（列拖 → 竖线，行拖 → 横线）。
 *
 * 坐标说明：
 *   - 本层的 draw() 由 LayerManager 在逻辑坐标系（translate(-scrollLeft,-scrollTop)）内调用。
 *   - 表头/指示线属于固定/屏幕位置，内部通过 translate(+scroll.left, +scroll.top) 返回屏幕坐标绘制。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import type { RowData } from '../types'

/** 列手柄可见宽度（px） */
const COL_HANDLE_W = 3
/** 列手柄可见高度（相对表头高度的比例） */
const COL_HANDLE_H_RATIO = 0.55
/** 行手柄可见高度（px） */
const ROW_HANDLE_H = 3
/** 行手柄可见宽度（px） */
const ROW_HANDLE_W = 20
/** 手柄颜色 */
const HANDLE_COLOR = 'rgba(24,144,255,0.55)'
/** 拖拽指示线颜色 */
const LINE_COLOR = '#1890ff'

export class ResizeLayer implements ITableLayer {
  readonly name = 'resize'
  readonly zIndex = 65   // 高于 sticky-header(60)，低于 tooltip(70)
  isDirty = true

  /** 'col' = 列拖拽进行中；'row' = 行拖拽进行中；null = 无拖拽 */
  private _dragType: 'col' | 'row' | null = null
  /** 拖拽指示线屏幕坐标（列拖 → X；行拖 → Y） */
  private _dragPos = 0

  markDirty() { this.isDirty = true }

  /**
   * 更新拖拽指示线状态。
   * @param type  拖拽类型，null 表示结束拖拽（隐藏指示线）
   * @param pos   指示线屏幕坐标（列→X，行→Y）
   */
  updateDragState(type: 'col' | 'row' | null, pos = 0): void {
    this._dragType = type
    this._dragPos = pos
    this.isDirty = true
  }

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    const { layout, scroll, viewport, zones, options, virtual, rows } = ctx

    // ── 列 resize 手柄（表头，sticky 固定位置） ──────────────────────────────
    if (options.resizeHandleVisible && layout.leafColumns.some(c => c.resizable)) {
      this._drawColHandles(r, layout, scroll, viewport)
    }

    // ── 行 resize 手柄（各行底边，随滚动，仅绘制可见行） ─────────────────
    if (options.resizeHandleVisible && rows.body.some((r: any) => r?.__resizable__ === true)) {
      this._drawRowHandles(r, layout, scroll, viewport, zones, virtual, rows.body)
    }

    // ── 拖拽指示线 ──────────────────────────────────────────────────────────
    if (this._dragType !== null) {
      r.save()
      r.translate(scroll.left, scroll.top)   // 切回屏幕坐标
      r.setStrokeStyle(LINE_COLOR)
      r.setLineWidth(1.5)
      r.setLineDash([5, 3])
      r.beginPath()
      if (this._dragType === 'col') {
        r.moveTo(this._dragPos + 0.5, 0)
        r.lineTo(this._dragPos + 0.5, viewport.h)
      } else {
        r.moveTo(0, this._dragPos + 0.5)
        r.lineTo(viewport.w, this._dragPos + 0.5)
      }
      r.stroke()
      r.setLineDash([])
      r.restore()
    }
  }

  // ─── 列手柄 ──────────────────────────────────────────────────────────────────

  private _drawColHandles(
    r: IRenderer,
    layout: ILayerDrawContext['layout'],
    scroll: ILayerDrawContext['scroll'],
    viewport: ILayerDrawContext['viewport']
  ): void {
    const { headerHeight, fixedLeftWidth, fixedRightWidth } = layout
    if (headerHeight <= 0) return

    // 切换到屏幕坐标（抵消 LayerManager 的全局 translate）
    r.save()
    r.translate(scroll.left, scroll.top)
    r.beginPath()
    r.rect(0, 0, viewport.w, headerHeight)
    r.clip()

    const handleH = Math.max(4, Math.round(headerHeight * COL_HANDLE_H_RATIO))
    const handleY = Math.round((headerHeight - handleH) / 2)
    const rightStart = Math.min(viewport.w - fixedRightWidth, layout.totalWidth - fixedRightWidth)

    r.setFillStyle(HANDLE_COLOR)

    // 固定左列 — 屏幕坐标直接可用
    let cx = 0
    for (const g of layout.cols.fixedLeft) {
      cx += g.width
      if (g.col.resizable) {
        r.fillRect(cx - Math.floor(COL_HANDLE_W / 2), handleY, COL_HANDLE_W, handleH)
      }
    }

    // 主区列 — logicX 转 screenX = logicX - scroll.left
    let mainCx = fixedLeftWidth
    for (const g of layout.cols.main) {
      mainCx += g.width
      const screenX = mainCx - scroll.left
      if (g.col.resizable && screenX > fixedLeftWidth && screenX < rightStart) {
        r.fillRect(screenX - Math.floor(COL_HANDLE_W / 2), handleY, COL_HANDLE_W, handleH)
      }
    }

    // 固定右列 — 屏幕坐标直接可用
    let rcx = rightStart
    for (const g of layout.cols.fixedRight) {
      rcx += g.width
      if (g.col.resizable) {
        r.fillRect(rcx - Math.floor(COL_HANDLE_W / 2), handleY, COL_HANDLE_W, handleH)
      }
    }

    r.restore()
  }

  // ─── 行手柄 ──────────────────────────────────────────────────────────────────

  private _drawRowHandles(
    r: IRenderer,
    layout: ILayerDrawContext['layout'],
    scroll: ILayerDrawContext['scroll'],
    viewport: ILayerDrawContext['viewport'],
    zones: ILayerDrawContext['zones'],
    virtual: ILayerDrawContext['virtual'],
    bodyRows: RowData[]
  ): void {
    const { headerHeight, fixedLeftWidth, rowOffsets } = layout
    const topH = zones.topH
    // handleX: 左边缘偏右一点，避开固定列分隔线
    const handleX = fixedLeftWidth + 4
    const handleY_offset = Math.floor(ROW_HANDLE_H / 2)

    // 裁剪到表头 + 固定行以下，防止滚动后手柄遮挡表头
    r.save()
    r.beginPath()
    r.rect(0, scroll.top + headerHeight + topH, viewport.w, viewport.h - headerHeight - topH)
    r.clip()

    r.setFillStyle(HANDLE_COLOR)

    // 仅在可见行范围绘制（逻辑坐标系，无需额外 translate）
    const rowStart = virtual.rowStart
    const rowEnd = Math.min(virtual.rowEnd, bodyRows.length - 1)
    for (let i = rowStart; i <= rowEnd; i++) {
      // 只绘制显式标记了 __resizable__: true 的行
      if (bodyRows[i]?.__resizable__ !== true) continue
      // 行底边的逻辑 Y
      const logicY = headerHeight + topH + rowOffsets[i + 1]
      r.fillRect(handleX, logicY - handleY_offset, ROW_HANDLE_W, ROW_HANDLE_H)
    }

    r.restore()
  }
}
