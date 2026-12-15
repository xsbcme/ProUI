/**
 * hooks/useCellSelection.ts
 * 单元格选区状态：框选范围、锚点、自动滚动。
 * 支持合并单元格感知：选区自动扩展以覆盖与之相交的完整合并格。
 */
import { ref } from 'vue'
import type { SelectionRange, TableLayout, RowData } from '../types'
import type { SelectionLayer } from '../layers/SelectionLayer'
import type { LayerManager } from '../layers/LayerManager'
import type { ICanvasPlatformAdapter } from '../platform/ICanvasPlatformAdapter'
import { GlobalSpanResolver } from '../layers/spanHelper'

const SEL_EDGE_ZONE  = 40
const SEL_EDGE_SPEED = 12

export function useCellSelection(
    getContainerW: () => number,
    getContainerH: () => number,
    getScrollLeft: () => number,
    getScrollTop: () => number,
    getMaxScrollX: () => number,
    getMaxScrollY: () => number,
    setScrollLeft: (v: number) => void,
    setScrollTop: (v: number) => void,
    hitTestBodyRow: (pt: { x: number; y: number }) => number,
    hitTestUnifiedRowClamped: (pt: { x: number; y: number }) => number,
    hitTestLeafColIndex: (pt: { x: number; y: number }) => number,
    getLayerManager: () => LayerManager | null,
    platformAdapter: ICanvasPlatformAdapter,
    scheduleRender: () => void,
    onSelectionChange: (range: SelectionRange | null) => void,
    getPtrMode: () => string,
    getLayout: () => TableLayout | null,
    getData: () => RowData[] | undefined,
) {
    const selectedRange = ref<SelectionRange | null>(null)
    let selAnchor: { row: number; colIdx: number } | null = null
    let _autoScrollRAF: number | null = null
    let _autoScrollPt: { x: number; y: number } | null = null
    let _cachedResolver: GlobalSpanResolver | null = null
    let _cachedResolverLayout: TableLayout | null = null
    let _cachedResolverData: RowData[] | undefined = undefined

    function _getResolver(): GlobalSpanResolver | null {
        const lo = getLayout()
        const data = getData()
        if (!lo || !data || data.length === 0) return null
        if (_cachedResolver && _cachedResolverLayout === lo && _cachedResolverData === data) return _cachedResolver
        _cachedResolverLayout = lo
        _cachedResolverData = data
        _cachedResolver = new GlobalSpanResolver(data, lo.cols.fixedLeft, lo.cols.main, lo.cols.fixedRight, 0, data.length - 1)
        return _cachedResolver
    }

    function getAnchor() { return selAnchor }
    function setAnchor(a: typeof selAnchor) { selAnchor = a }

    function applySelection(toRow: number, toCol: number) {
        const anchor = selAnchor!
        let newRange: SelectionRange = {
            startRow: anchor.row, endRow: toRow,
            startColIndex: anchor.colIdx, endColIndex: toCol,
        }

        // 合并单元格感知扩展选区，仅对纯 body 行范围有效（unified 索引均 >= 0 且 < dataLen）
        const data = getData()
        const dataLen = data?.length ?? 0
        const isBodyOnly = anchor.row >= 0 && toRow >= 0 && anchor.row < dataLen && toRow < dataLen
        if (isBodyOnly) {
            const resolver = _getResolver()
            if (resolver) {
                const expanded = resolver.expandSelectionRange(
                    newRange.startRow, newRange.endRow, newRange.startColIndex, newRange.endColIndex,
                )
                newRange = {
                    startRow: expanded.startRow, endRow: expanded.endRow,
                    startColIndex: expanded.startCol, endColIndex: expanded.endCol,
                }
            }
        }

        if (
            selectedRange.value?.startRow      === newRange.startRow &&
            selectedRange.value?.endRow        === newRange.endRow &&
            selectedRange.value?.startColIndex === newRange.startColIndex &&
            selectedRange.value?.endColIndex   === newRange.endColIndex
        ) return
        selectedRange.value = newRange
        ;(getLayerManager()?.get('selection') as SelectionLayer | undefined)?.setRange(newRange)
        scheduleRender()
        onSelectionChange(newRange)
    }

    function clearSelection() {
        if (!selectedRange.value) return
        selectedRange.value = null
        selAnchor = null
        ;(getLayerManager()?.get('selection') as SelectionLayer | undefined)?.setRange(null)
        scheduleRender()
        onSelectionChange(null)
    }

    function isInSelection(rowIdx: number, colIdx: number): boolean {
        const r = selectedRange.value
        if (!r) return false
        return rowIdx >= Math.min(r.startRow, r.endRow) && rowIdx <= Math.max(r.startRow, r.endRow)
            && colIdx >= Math.min(r.startColIndex, r.endColIndex) && colIdx <= Math.max(r.startColIndex, r.endColIndex)
    }

    function computeEdgeVelocity(pt: { x: number; y: number }): { dx: number; dy: number } {
        const W = getContainerW(), H = getContainerH()
        let dx = 0, dy = 0
        if (pt.x < SEL_EDGE_ZONE)
            dx = -Math.round(SEL_EDGE_SPEED * (1 - pt.x / SEL_EDGE_ZONE))
        else if (pt.x > W - SEL_EDGE_ZONE)
            dx = Math.round(SEL_EDGE_SPEED * (1 - (W - pt.x) / SEL_EDGE_ZONE))
        if (pt.y < SEL_EDGE_ZONE)
            dy = -Math.round(SEL_EDGE_SPEED * (1 - pt.y / SEL_EDGE_ZONE))
        else if (pt.y > H - SEL_EDGE_ZONE)
            dy = Math.round(SEL_EDGE_SPEED * (1 - (H - pt.y) / SEL_EDGE_ZONE))
        return { dx, dy }
    }

    function stopAutoScroll() {
        if (_autoScrollRAF !== null) { platformAdapter.cancelFrame(_autoScrollRAF); _autoScrollRAF = null }
        _autoScrollPt = null
    }

    function tickAutoScroll() {
        _autoScrollRAF = null
        if (getPtrMode() !== 'select' || !selAnchor || !_autoScrollPt) return
        const vel = computeEdgeVelocity(_autoScrollPt)
        if (vel.dx === 0 && vel.dy === 0) { _autoScrollPt = null; return }
        setScrollLeft(Math.max(0, Math.min(getMaxScrollX(), getScrollLeft() + vel.dx)))
        setScrollTop(Math.max(0, Math.min(getMaxScrollY(), getScrollTop() + vel.dy)))
        const rowIdx = hitTestUnifiedRowClamped(_autoScrollPt)
        const colIdx = hitTestLeafColIndex(_autoScrollPt)
        if (colIdx >= 0) applySelection(rowIdx, colIdx)
        scheduleRender()
        _autoScrollRAF = platformAdapter.scheduleFrame(tickAutoScroll)
    }

    function updateAutoScroll(pt: { x: number; y: number }) {
        _autoScrollPt = { x: pt.x, y: pt.y }
        const vel = computeEdgeVelocity(pt)
        if (vel.dx !== 0 || vel.dy !== 0) {
            if (_autoScrollRAF === null)
                _autoScrollRAF = platformAdapter.scheduleFrame(tickAutoScroll)
        } else {
            stopAutoScroll()
            _autoScrollPt = { x: pt.x, y: pt.y }
        }
    }

    return {
        selectedRange,
        getAnchor,
        setAnchor,
        applySelection,
        clearSelection,
        isInSelection,
        stopAutoScroll,
        updateAutoScroll,
    }
}
