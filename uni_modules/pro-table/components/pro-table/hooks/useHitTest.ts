/**
 * hooks/useHitTest.ts
 * 命中检测：屏幕坐标 → 行索引 / 列索引 / 列 key / resize 手柄。
 */
import type { TableLayout, FixedRowDef, RowData } from '../types'
import { rowIndexFromY } from './useTableLayout'

const RESIZE_COL_HIT = 6
const RESIZE_ROW_HIT = 5

export function useHitTest(
    getLayout: () => TableLayout | null,
    getScrollLeft: () => number,
    getScrollTop: () => number,
    getContainerW: () => number,
    getContainerH: () => number,
    getFixedTopRows: () => FixedRowDef[],
    getFixedBottomRows: () => FixedRowDef[],
    getData: () => RowData[] | undefined,
) {
    /**
     * 命中检测：固定行（top / bottom）。
     * 返回 { position, rowIndex, row } 或 null。
     */
    function hitTestFixedRow(pt: { x: number; y: number }): { position: 'top' | 'bottom'; rowIndex: number; row: RowData } | null {
        const lo = getLayout()
        if (!lo) return null
        const cellH = lo.cellHeight
        const fixedTop = getFixedTopRows()
        const fixedBottom = getFixedBottomRows()

        // fixedTop 区域：headerHeight ~ headerHeight + topH
        if (fixedTop.length > 0) {
            const topStart = lo.headerHeight
            const topEnd = topStart + fixedTop.length * cellH
            if (pt.y >= topStart && pt.y < topEnd) {
                const ri = Math.floor((pt.y - topStart) / cellH)
                if (ri >= 0 && ri < fixedTop.length) {
                    return { position: 'top', rowIndex: ri, row: fixedTop[ri].data }
                }
            }
        }

        // fixedBottom 区域：containerH - botH ~ containerH
        if (fixedBottom.length > 0) {
            const botH = fixedBottom.length * cellH
            const botStart = getContainerH() - botH
            if (pt.y >= botStart && pt.y < botStart + botH) {
                const ri = Math.floor((pt.y - botStart) / cellH)
                if (ri >= 0 && ri < fixedBottom.length) {
                    return { position: 'bottom', rowIndex: ri, row: fixedBottom[ri].data }
                }
            }
        }

        return null
    }

    function hitTestBodyRow(pt: { x: number; y: number }): number {
        const lo = getLayout()
        if (!lo) return -1
        if (pt.y < lo.headerHeight) return -1
        const topH = getFixedTopRows().length * lo.cellHeight
        if (pt.y < lo.headerHeight + topH) return -1
        return rowIndexFromY(pt.y + getScrollTop() - topH, lo)
    }

    /**
     * 选区拖拽专用：在固定顶行区域内返回 0，在固定底行区域内返回末行索引，
     * 其余逻辑与 hitTestBodyRow 一致。
     */
    function hitTestBodyRowClamped(pt: { x: number; y: number }): number {
        const rowIdx = hitTestBodyRow(pt)
        if (rowIdx >= 0) return rowIdx
        const lo = getLayout()
        const data = getData()
        if (!lo || !data?.length) return -1
        const topH = getFixedTopRows().length * lo.cellHeight
        const botH = getFixedBottomRows().length * lo.cellHeight
        const bodyStart = lo.headerHeight + topH
        const bodyEnd = getContainerH() - botH
        if (pt.y >= lo.headerHeight && pt.y < bodyStart) return 0
        if (pt.y >= bodyEnd) return data.length - 1
        return -1
    }

    function hitTestLeafColIndex(pt: { x: number; y: number }): number {
        const lo = getLayout()
        if (!lo) return -1
        const { fixedLeftWidth, fixedRightWidth } = lo
        const rightStart = Math.min(getContainerW() - fixedRightWidth, lo.totalWidth - fixedRightWidth)
        const sx = pt.x

        if (fixedLeftWidth > 0 && sx < fixedLeftWidth) {
            let cx = 0
            for (let i = 0; i < lo.cols.fixedLeft.length; i++) {
                cx += lo.cols.fixedLeft[i].width
                if (sx < cx) return i
            }
            return -1
        }

        if (fixedRightWidth > 0 && sx >= rightStart) {
            const frBase = lo.cols.fixedLeft.length + lo.cols.main.length
            let cx = rightStart
            for (let i = 0; i < lo.cols.fixedRight.length; i++) {
                cx += lo.cols.fixedRight[i].width
                if (sx < cx) return frBase + i
            }
            return -1
        }

        const logicX = sx + getScrollLeft()
        const mainLogicX = logicX - fixedLeftWidth
        const flLen = lo.cols.fixedLeft.length
        const mainOffsets = lo.mainColOffsets
        const mainLen = lo.cols.main.length
        // 二分查找：找到 mainOffsets[i] <= mainLogicX < mainOffsets[i+1] 的列
        if (mainLogicX < 0 || mainLogicX >= mainOffsets[mainLen]) return -1
        let lo2 = 0, hi = mainLen - 1
        while (lo2 < hi) {
            const mid = (lo2 + hi) >> 1
            if (mainOffsets[mid + 1] <= mainLogicX) lo2 = mid + 1
            else hi = mid
        }
        return flLen + lo2
    }

    function hitTestColKey(pt: { x: number; y: number }): string {
        const lo = getLayout()
        if (!lo) return ''
        const { fixedLeftWidth, fixedRightWidth } = lo
        const rightStart = Math.min(getContainerW() - fixedRightWidth, lo.totalWidth - fixedRightWidth)
        const sx = pt.x
        if (fixedLeftWidth > 0 && sx < fixedLeftWidth) {
            let cx = 0
            for (const g of lo.cols.fixedLeft) { cx += g.width; if (sx < cx) return g.col.key }
            return ''
        }
        if (fixedRightWidth > 0 && sx >= rightStart) {
            let cx = rightStart
            for (const g of lo.cols.fixedRight) { cx += g.width; if (sx < cx) return g.col.key }
            return ''
        }
        const logicX = sx + getScrollLeft()
        const mainLogicX = logicX - fixedLeftWidth
        const mainCols = lo.cols.main
        const mainOffsets = lo.mainColOffsets
        const mainLen = mainCols.length
        // 二分查找：找到 mainOffsets[i] <= mainLogicX < mainOffsets[i+1] 的列
        if (mainLogicX < 0 || mainLogicX >= mainOffsets[mainLen]) return ''
        let lo2 = 0, hi = mainLen - 1
        while (lo2 < hi) {
            const mid = (lo2 + hi) >> 1
            if (mainOffsets[mid + 1] <= mainLogicX) lo2 = mid + 1
            else hi = mid
        }
        return mainCols[lo2].col.key
    }

    function hitTestColResizeHandle(pt: { x: number; y: number }): string | null {
        const lo = getLayout()
        if (!lo) return null
        if (pt.y < 0 || pt.y >= lo.headerHeight) return null

        let cx = 0
        for (const g of lo.cols.fixedLeft) {
            cx += g.width
            if (g.col.resizable && Math.abs(pt.x - cx) <= RESIZE_COL_HIT) return g.col.key
        }

        const rightStart = Math.min(getContainerW() - lo.fixedRightWidth, lo.totalWidth - lo.fixedRightWidth)
        let mainCx = lo.fixedLeftWidth
        for (const g of lo.cols.main) {
            mainCx += g.width
            const screenX = mainCx - getScrollLeft()
            if (g.col.resizable && screenX > lo.fixedLeftWidth && screenX <= rightStart + RESIZE_COL_HIT) {
                if (Math.abs(pt.x - screenX) <= RESIZE_COL_HIT) return g.col.key
            }
        }

        let rcx = rightStart
        for (const g of lo.cols.fixedRight) {
            rcx += g.width
            if (g.col.resizable && Math.abs(pt.x - rcx) <= RESIZE_COL_HIT) return g.col.key
        }

        return null
    }

    function hitTestRowResizeHandle(pt: { x: number; y: number }): number {
        const lo = getLayout()
        if (!lo) return -1
        const topH = getFixedTopRows().length * lo.cellHeight
        const data = getData() ?? []
        for (let i = 0; i < data.length; i++) {
            if (data[i]?.__resizable__ !== true) continue
            const screenY = lo.headerHeight + topH + lo.rowOffsets[i + 1] - getScrollTop()
            if (Math.abs(pt.y - screenY) <= RESIZE_ROW_HIT) return i
        }
        return -1
    }

    /**
     * 固定行拖拽专用：将指针 Y 坐标夹紧到指定固定区域的行索引范围内。
     * 当指针移出固定区域时返回最近的边界行索引，确保拖拽不中断。
     */
    function hitTestFixedRowClamped(position: 'top' | 'bottom', pt: { x: number; y: number }): number {
        const lo = getLayout()
        if (!lo) return 0
        const cellH = lo.cellHeight
        if (position === 'top') {
            const n = getFixedTopRows().length
            if (n === 0) return 0
            const zoneStart = lo.headerHeight
            const idx = Math.floor((pt.y - zoneStart) / cellH)
            return Math.max(0, Math.min(n - 1, idx))
        } else {
            const n = getFixedBottomRows().length
            if (n === 0) return 0
            const botH = n * cellH
            const zoneStart = getContainerH() - botH
            const idx = Math.floor((pt.y - zoneStart) / cellH)
            return Math.max(0, Math.min(n - 1, idx))
        }
    }

    /**
     * 统一行虚拟索引命中检测：
     *   负值 (-topCount .. -1)       → 固定顶行
     *   0 .. dataLen-1              → body 行
     *   dataLen .. dataLen+botCount-1 → 固定底行
     * 表头区域或超出边界时返回 null。
     */
    function hitTestUnifiedRow(pt: { x: number; y: number }): number | null {
        const lo = getLayout()
        if (!lo) return null
        const data = getData()
        const dataLen = data?.length ?? 0
        const fixedTop    = getFixedTopRows()
        const fixedBottom = getFixedBottomRows()
        const topCount = fixedTop.length
        const botCount = fixedBottom.length
        const cellH = lo.cellHeight
        const topH  = topCount * cellH
        const botH  = botCount * cellH
        const bodyStart = lo.headerHeight + topH
        const bodyEnd   = getContainerH() - botH

        if (pt.y < lo.headerHeight) return null  // 表头区域

        if (topCount > 0 && pt.y < bodyStart) {
            const ri = Math.floor((pt.y - lo.headerHeight) / cellH)
            return Math.max(0, Math.min(ri, topCount - 1)) - topCount
        }

        if (pt.y >= bodyStart && pt.y < bodyEnd) {
            const ri = rowIndexFromY(pt.y + getScrollTop() - topH, lo)
            // rowIndexFromY 返回 -1 表示指针在 body 区域但超出了最后一行（空白）
            return ri >= 0 ? ri : (dataLen > 0 ? dataLen - 1 : 0)
        }

        if (botCount > 0 && pt.y >= bodyEnd) {
            const ri = Math.floor((pt.y - bodyEnd) / cellH)
            return dataLen + Math.max(0, Math.min(ri, botCount - 1))
        }

        return null
    }

    /**
     * 选区拖拽专用：将指针映射到统一行虚拟索引并夹紧到有效范围。
     * 永远不会返回 null，始终返回最近的合法索引。
     */
    function hitTestUnifiedRowClamped(pt: { x: number; y: number }): number {
        const lo = getLayout()
        const data = getData()
        if (!lo || !data?.length) return 0
        const dataLen  = data.length
        const topCount = getFixedTopRows().length
        const botCount = getFixedBottomRows().length
        const minIdx = topCount > 0 ? -topCount : 0
        const maxIdx = botCount > 0 ? dataLen + botCount - 1 : dataLen - 1

        const raw = hitTestUnifiedRow(pt)
        if (raw === null) {
            // 表头区域 → 向上夹紧；超出底部 → 向下夹紧
            return pt.y < lo.headerHeight ? minIdx : maxIdx
        }
        return Math.max(minIdx, Math.min(maxIdx, raw))
    }

    return {
        hitTestBodyRow,
        hitTestBodyRowClamped,
        hitTestFixedRow,
        hitTestFixedRowClamped,
        hitTestUnifiedRow,
        hitTestUnifiedRowClamped,
        hitTestLeafColIndex,
        hitTestColKey,
        hitTestColResizeHandle,
        hitTestRowResizeHandle,
    }
}
