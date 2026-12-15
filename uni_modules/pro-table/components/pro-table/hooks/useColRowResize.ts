/**
 * hooks/useColRowResize.ts
 * 列宽 / 行高拖拽状态管理。
 */
import type { TableLayout, RowData } from '../types'
import type { ResizeLayer } from '../layers/ResizeLayer'
import type { LayerManager } from '../layers/LayerManager'

export function useColRowResize(
    getLayout: () => TableLayout | null,
    getData: () => RowData[] | undefined,
    getColWidthOverrides: () => Record<string, number>,
    setColWidthOverrides: (v: Record<string, number>) => void,
    getRowHeightOverrides: () => Record<number, number>,
    setRowHeightOverrides: (v: Record<number, number>) => void,
    recalcLayout: () => void,
    getLayerManager: () => LayerManager | null,
    scheduleRender: () => void,
    emitColResize: (payload: { key: string; width: number }) => void,
    emitRowResize: (payload: { rowIndex: number; height: number }) => void,
) {
    let _resizingColKey = ''
    let _resizingRowIndex = -1
    let _resizeStartSize = 0
    let _resizeStartX = 0
    let _resizeStartY = 0

    function startColResize(colKey: string, startX: number) {
        const lo = getLayout()!
        const colGroup = [...lo.cols.fixedLeft, ...lo.cols.main, ...lo.cols.fixedRight]
            .find(g => g.col.key === colKey)
        _resizingColKey = colKey
        _resizeStartSize = colGroup?.width ?? 80
        _resizeStartX = startX
        const rl = getLayerManager()?.get('resize') as ResizeLayer | undefined
        if (rl) { rl.updateDragState('col', startX); scheduleRender() }
    }

    function startRowResize(rowIdx: number, startY: number) {
        const lo = getLayout()!
        _resizingRowIndex = rowIdx
        _resizeStartSize = lo.rowHeights[rowIdx] ?? lo.cellHeight
        _resizeStartY = startY
        const rl = getLayerManager()?.get('resize') as ResizeLayer | undefined
        if (rl) { rl.updateDragState('row', startY); scheduleRender() }
    }

    function moveColResize(currentX: number) {
        const lo = getLayout()
        if (!lo) return
        const totalDx = currentX - _resizeStartX
        const colGroup = [...lo.cols.fixedLeft, ...lo.cols.main, ...lo.cols.fixedRight]
            .find(g => g.col.key === _resizingColKey)
        const colDef = colGroup?.col
        const minW = colDef?.minWidth ?? 30
        const maxW = colDef?.maxWidth ?? 4000
        const newWidth = Math.max(minW, Math.min(maxW, _resizeStartSize + totalDx))
        setColWidthOverrides({ ...getColWidthOverrides(), [_resizingColKey]: newWidth })
        recalcLayout()
        const rl = getLayerManager()?.get('resize') as ResizeLayer | undefined
        if (rl) rl.updateDragState('col', currentX)
        scheduleRender()
    }

    function moveRowResize(currentY: number) {
        const totalDy = currentY - _resizeStartY
        const rowData = getData()?.[_resizingRowIndex]
        const minH = rowData?.__minHeight__ ?? 20
        const maxH = rowData?.__maxHeight__ ?? 4000
        const newHeight = Math.max(minH, Math.min(maxH, _resizeStartSize + totalDy))
        setRowHeightOverrides({ ...getRowHeightOverrides(), [_resizingRowIndex]: newHeight })
        recalcLayout()
        const rl = getLayerManager()?.get('resize') as ResizeLayer | undefined
        if (rl) rl.updateDragState('row', currentY)
        scheduleRender()
    }

    function endColResize() {
        const rl = getLayerManager()?.get('resize') as ResizeLayer | undefined
        if (rl) { rl.updateDragState(null); scheduleRender() }
        const lo = getLayout()
        if (lo) {
            const g = [...lo.cols.fixedLeft, ...lo.cols.main, ...lo.cols.fixedRight]
                .find(g => g.col.key === _resizingColKey)
            emitColResize({ key: _resizingColKey, width: g?.width ?? _resizeStartSize })
        }
        _resizingColKey = ''
    }

    function endRowResize() {
        const rl = getLayerManager()?.get('resize') as ResizeLayer | undefined
        if (rl) { rl.updateDragState(null); scheduleRender() }
        const lo = getLayout()
        if (lo) {
            emitRowResize({ rowIndex: _resizingRowIndex, height: lo.rowHeights[_resizingRowIndex] ?? _resizeStartSize })
        }
        _resizingRowIndex = -1
    }

    function cancelResize() {
        const rl = getLayerManager()?.get('resize') as ResizeLayer | undefined
        if (rl) { rl.updateDragState(null); scheduleRender() }
        _resizingColKey = ''
        _resizingRowIndex = -1
    }

    return { startColResize, startRowResize, moveColResize, moveRowResize, endColResize, endRowResize, cancelResize }
}
