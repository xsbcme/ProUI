/**
 * hooks/useTooltip.ts
 * Tooltip 显示/隐藏逻辑（配合 TooltipLayer canvas 层）。
 *
 * 触发条件（满足任一即展示）：
 *   1. ColumnNode.tooltip = true
 *   2. 树形列因缩进导致文字被截断（通过 getTreeInfo / getMergedOptions 检测）
 */
import type { TableLayout, FixedRowDef, RowData, ResolvedOptions } from '../types'
import type { TooltipLayer } from '../layers/TooltipLayer'
import type { LayerManager } from '../layers/LayerManager'
import { truncateWithEllipsis } from './useTableLayout'

// 与 BodyLayer._drawTreeIndent 保持一致
const _TREE_ICON_SIZE = 10
const _TREE_ICON_PAD  = 2
const _TREE_ICON_SPACE = _TREE_ICON_SIZE + _TREE_ICON_PAD  // 12

export function useTooltip(
    getLayout: () => TableLayout | null,
    getScrollTop: () => number,
    getFixedTopRows: () => FixedRowDef[],
    getData: () => RowData[] | undefined,
    getLayerManager: () => LayerManager | null,
    scheduleRender: () => void,
    getTreeInfo?: () => { treeColumnKey: string; indent: number } | undefined,
    getMergedOptions?: () => ResolvedOptions,
) {
    let _tooltipTimer: ReturnType<typeof setTimeout> | null = null
    let _tooltipCell: { row: number; col: number } | null = null

    /**
     * 判断指定单元格是否应弹出 tooltip。
     * 条件 1：col.tooltip = true（原逻辑）
     * 条件 2：树形列因缩进导致文字被截断
     */
    function _shouldShow(rowIdx: number, colIdx: number): boolean {
        const lo = getLayout()
        if (!lo) return false
        const col = lo.leafColumns[colIdx]
        if (!col) return false
        if (col.tooltip) return true

        // 树形列截断检测
        const ti = getTreeInfo?.()
        if (!ti || col.key !== ti.treeColumnKey) return false
        const opts = getMergedOptions?.()
        if (!opts) return false

        const row = getData()?.[rowIdx]
        if (!row) return false
        const text = String(row[col.key] ?? '')
        if (!text) return false

        const level: number = (row as any).__level__ ?? 0
        const { fontSize, paddingX } = opts
        const colWidth = lo.colWidths[colIdx]
        // 与 _drawTreeIndent 一致：indentOffset 被 maxIndent 上限约束
        const maxIndent = Math.max(0, colWidth - _TREE_ICON_SPACE - paddingX)
        const indentOffset = Math.min(level * ti.indent, maxIndent)
        const treePad = indentOffset + _TREE_ICON_SPACE + paddingX
        // 与 _drawCell 一致：文字可用宽度
        const availableTextW = colWidth - treePad - 2 * paddingX
        if (availableTextW <= 0) return true

        const truncated = truncateWithEllipsis(text, availableTextW, fontSize)
        return truncated !== text
    }

    function hide() {
        if (_tooltipTimer !== null) { clearTimeout(_tooltipTimer); _tooltipTimer = null }
        _tooltipCell = null
        const tl = getLayerManager()?.get('tooltip') as TooltipLayer | undefined
        if (tl) { tl.hide(); scheduleRender() }
    }

    function showAt(screenX: number, rowIdx: number, colIdx: number) {
        const lo = getLayout()
        if (!lo) return
        const col = lo.leafColumns[colIdx]
        if (!col) return
        const row = getData()?.[rowIdx]
        if (!row) return
        const text = String(row[col.key] ?? '')
        if (!text) return

        const fixedTopH = getFixedTopRows().length * lo.cellHeight
        const cellTopY  = lo.headerHeight + fixedTopH + lo.rowOffsets[rowIdx] - getScrollTop()
        const anchorY   = cellTopY + lo.rowHeights[rowIdx] / 2

        const tl = getLayerManager()?.get('tooltip') as TooltipLayer | undefined
        if (tl) { tl.show(text, screenX, anchorY); scheduleRender() }
    }

    function tryShow(screenX: number, rowIdx: number, colIdx: number) {
        if (!_shouldShow(rowIdx, colIdx)) return
        if (_tooltipCell?.row === rowIdx && _tooltipCell?.col === colIdx) return
        _tooltipCell = { row: rowIdx, col: colIdx }
        if (_tooltipTimer !== null) { clearTimeout(_tooltipTimer); _tooltipTimer = null }
        const tl = getLayerManager()?.get('tooltip') as TooltipLayer | undefined
        if (tl) { tl.hide(); scheduleRender() }
        showAt(screenX, rowIdx, colIdx)
    }

    function scheduleShow(screenX: number, rowIdx: number, colIdx: number, delay: number) {
        if (!_shouldShow(rowIdx, colIdx)) return false

        if (_tooltipCell?.row === rowIdx && _tooltipCell?.col === colIdx) return true
        const tl = getLayerManager()?.get('tooltip') as TooltipLayer | undefined
        if (tl) { tl.hide() }
        _tooltipCell = { row: rowIdx, col: colIdx }
        if (_tooltipTimer !== null) { clearTimeout(_tooltipTimer); _tooltipTimer = null }
        _tooltipTimer = setTimeout(() => {
            _tooltipTimer = null
            showAt(screenX, rowIdx, colIdx)
        }, delay)
        return true
    }

    function scheduleAutoHide(delay: number) {
        if (_tooltipTimer !== null) { clearTimeout(_tooltipTimer); _tooltipTimer = null }
        _tooltipTimer = setTimeout(hide, delay)
    }

    return { hide, showAt, tryShow, scheduleShow, scheduleAutoHide, shouldShow: _shouldShow }
}
