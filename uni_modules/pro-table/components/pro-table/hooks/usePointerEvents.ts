/**
 * hooks/usePointerEvents.ts
 * 指针/触摸事件分发与模式仲裁（scroll / select / col-resize / row-resize）。
 * 支持触摸/鼠标拖拽惯性滚动。
 */
import type { IRawEvent } from '../events/ITableEventAdapter'
import type { TableLayout, RowSelectionConfig, RowData } from '../types'
import { SELECT_COL_KEY } from '../layers/rowSelectHelper'

export type PtrMode = 'idle' | 'pending' | 'select' | 'scroll' | 'col-resize' | 'row-resize'

// ─── 惯性参数 ────────────────────────────────────────────────────────────────
const INERTIA_FRICTION    = 0.94   // 每帧速度衰减系数
const INERTIA_MIN_V       = 0.5    // 低于此速度停止动画
const VELOCITY_SAMPLE_MS  = 80     // 仅取最后 N ms 的样本计算速度

export function usePointerEvents(deps: {
    getLayout: () => TableLayout | null
    getScrollLeft: () => number
    getScrollTop: () => number
    getMaxScrollX: () => number
    getMaxScrollY: () => number
    setScrollLeft: (v: number) => void
    setScrollTop: (v: number) => void
    containerW: { value: number }
    hoveredRowIndex: { value: number }
    hoveredColKey: { value: string }
    hoveredLocalX: { value: number }
    hoveredLocalY: { value: number }
    enableHover: () => boolean
    enableColHover: () => boolean
    enableSelection: () => boolean
    getRowSelection: () => RowSelectionConfig | undefined
    hitTestBodyRow: (pt: { x: number; y: number }) => number
    /** 选区拖拽专用：将指针映射到统一虚拟行索引并夹紧到全行范围 */
    hitTestUnifiedRowClamped: (pt: { x: number; y: number }) => number
    hitTestLeafColIndex: (pt: { x: number; y: number }) => number
    hitTestColKey: (pt: { x: number; y: number }) => string
    hitTestColResizeHandle: (pt: { x: number; y: number }) => string | null
    hitTestRowResizeHandle: (pt: { x: number; y: number }) => number
    startColResize: (key: string, x: number) => void
    startRowResize: (idx: number, y: number) => void
    moveColResize: (x: number) => void
    moveRowResize: (y: number) => void
    endColResize: () => void
    endRowResize: () => void
    cancelResize: () => void
    setCursor: (c: string) => void
    // selection
    selectionEnabled: () => boolean
    getSelAnchor: () => { row: number; colIdx: number } | null
    setSelAnchor: (a: { row: number; colIdx: number } | null) => void
    applySelection: (row: number, col: number) => void
    clearSelection: () => void
    isInSelection: (row: number, col: number) => boolean
    stopAutoScroll: () => void
    updateAutoScroll: (pt: { x: number; y: number }) => void
    // row select
    toggleRowSelect: (idx: number) => void
    toggleSelectAll: () => void
    // tooltip
    hideTooltip: () => void
    tryShowTooltip: (x: number, row: number, col: number) => void
    scheduleShowTooltip: (x: number, row: number, col: number, delay: number) => boolean
    scheduleAutoHideTooltip: (delay: number) => void
    /** 由 useTooltip 提供，统一判断某单元格是否需要展示 tooltip（含树形截断检测） */
    shouldShowTooltip: (row: number, col: number) => boolean
    /** 返回当前按下的点击区域 key，用于跳过特定点击的 tooltip */
    getPressedAreaKey?: () => string | null
    scheduleRender: () => void
    /** hover 专用局部渲染（可选）：仅重绘 body/fixed/selection，减少每帧 Canvas API 调用量 */
    scheduleHoverRender?: () => void
    renderNow: () => void
    scheduleFrame: (cb: () => void) => number
    cancelFrame: (id: number) => void
    hitTestFixedRow: (pt: { x: number; y: number }) => { position: 'top' | 'bottom'; rowIndex: number; row: RowData } | null
    emitCellClick: (payload: { row: RowData | null; rowIndex: number; colKey: string; value: any; isHeader: boolean; fixedRow?: 'top' | 'bottom'; screenX?: number; screenY?: number }) => void
    emitSelectionEnd: (range: import('../types').SelectionRange | null) => void
    getSelectedRange: () => import('../types').SelectionRange | null
    getData: () => RowData[] | undefined
    getLoading?: () => boolean
}) {
    let ptrMode: PtrMode = 'idle'
    let ptrStartX = 0
    let ptrStartY = 0
    let ptrLastX = 0
    let ptrLastY = 0
    let ptrDown = false
    let _selLongPressTimer: ReturnType<typeof setTimeout> | null = null

    // ─── 惯性滚动状态 ────────────────────────────────────────────────────────
    interface VelocitySample { dx: number; dy: number; t: number }
    const _velSamples: VelocitySample[] = []
    let _inertiaRAF: number | null = null
    let _inertiaVx = 0
    let _inertiaVy = 0

    function _recordVelocity(dx: number, dy: number) {
        const now = Date.now()
        _velSamples.push({ dx, dy, t: now })
        // 只保留最近 VELOCITY_SAMPLE_MS 时间段内的样本
        while (_velSamples.length > 0 && now - _velSamples[0].t > VELOCITY_SAMPLE_MS) _velSamples.shift()
    }

    function _computeVelocity(): { vx: number; vy: number } {
        if (_velSamples.length < 2) return { vx: 0, vy: 0 }
        const first = _velSamples[0], last = _velSamples[_velSamples.length - 1]
        const dt = last.t - first.t
        if (dt <= 0) return { vx: 0, vy: 0 }
        let sx = 0, sy = 0
        for (const s of _velSamples) { sx += s.dx; sy += s.dy }
        // 像素/ms → 像素/帧（假设 ~16ms/帧）
        return { vx: (sx / dt) * 16, vy: (sy / dt) * 16 }
    }

    function _cancelInertia() {
        if (_inertiaRAF !== null) { deps.cancelFrame(_inertiaRAF); _inertiaRAF = null }
        _inertiaVx = 0; _inertiaVy = 0
        _velSamples.length = 0
    }

    function _startInertia() {
        const { vx, vy } = _computeVelocity()
        _velSamples.length = 0
        if (Math.abs(vx) < INERTIA_MIN_V && Math.abs(vy) < INERTIA_MIN_V) return
        _inertiaVx = -vx; _inertiaVy = -vy  // 取反：手指方向 → 滚动方向
        _tickInertia()
    }

    function _tickInertia() {
        _inertiaRAF = null
        if (Math.abs(_inertiaVx) < INERTIA_MIN_V && Math.abs(_inertiaVy) < INERTIA_MIN_V) {
            _inertiaVx = 0; _inertiaVy = 0
            deps.scheduleRender()
            return
        }
        deps.setScrollLeft(Math.max(0, Math.min(deps.getMaxScrollX(), deps.getScrollLeft() + _inertiaVx)))
        deps.setScrollTop(Math.max(0, Math.min(deps.getMaxScrollY(), deps.getScrollTop() + _inertiaVy)))
        _inertiaVx *= INERTIA_FRICTION
        _inertiaVy *= INERTIA_FRICTION
        // 在当前 rAF 帧直接渲染，避免 scheduleRender 产生的 1 帧延迟导致卡顿
        deps.renderNow()
        _inertiaRAF = deps.scheduleFrame(_tickInertia)
    }

    function getPtrMode(): PtrMode { return ptrMode }

    function handlePointerDown(e: IRawEvent) {
        if (deps.getLoading?.()) return
        _cancelInertia()
        deps.hideTooltip()
        const pt = e.touches[0]
        if (!pt) return
        ptrStartX = pt.x; ptrStartY = pt.y
        ptrLastX = pt.x;  ptrLastY = pt.y
        ptrDown = true

        // ── resize 优先 ──────────────────────────────────────────────────────
        const resizeColKey = deps.hitTestColResizeHandle(pt)
        if (resizeColKey) {
            ptrMode = 'col-resize'
            deps.startColResize(resizeColKey, pt.x)
            deps.setCursor('col-resize')
            return
        }
        const resizeRowIdx = deps.hitTestRowResizeHandle(pt)
        if (resizeRowIdx >= 0) {
            ptrMode = 'row-resize'
            deps.startRowResize(resizeRowIdx, pt.y)
            deps.setCursor('row-resize')
            return
        }

        if (deps.enableHover()) {
            const rowIdx = deps.hitTestBodyRow(pt)
            if (rowIdx !== deps.hoveredRowIndex.value) {
                deps.hoveredRowIndex.value = rowIdx
                // 触摸端不在 pointerDown 时急渲 hover——touchstart 与 touchend 之间 microtask 会刷新，
                // 若此处 scheduleRender，会产生一帧「hover 高亮但未选中」的中间态，视觉上"乱跳"。
                // 鼠标端保留立即渲染 hover，touch 端等 pointerUp 统一渲染最终态。
                if (!e.isTouch) deps.scheduleRender()
            }
        }
        if (deps.enableColHover() && e.isTouch) {
            const colKey = deps.hitTestColKey(pt)
            // 同理：touch 下不急渲列 hover，避免中间态
            if (colKey !== deps.hoveredColKey.value) { deps.hoveredColKey.value = colKey }
        }

        if (deps.enableSelection()) {
            const colIdx = deps.hitTestLeafColIndex(pt)
            const colKey = deps.hitTestColKey(pt)

            // 固定行优先检测：用统一虚拟行索引建立锚点，可跨区拖拽
            const fixedHit = deps.hitTestFixedRow(pt)
            if (fixedHit && colIdx >= 0 && !(deps.getRowSelection() && colKey === SELECT_COL_KEY)) {
                // 将固定行映射到统一虚拟索引
                const lo = deps.getLayout()!
                const data = deps.getData()
                const dataLen = data?.length ?? 0
                let unifiedRow: number
                if (fixedHit.position === 'top') {
                    // 固定顶行 i → virtual = i - topCount
                    // 通过 pt.y 反推 topCount 不可靠，从 hitTestUnifiedRowClamped 直接取
                    unifiedRow = deps.hitTestUnifiedRowClamped(pt)
                } else {
                    unifiedRow = deps.hitTestUnifiedRowClamped(pt)
                }
                deps.setSelAnchor({ row: unifiedRow, colIdx })
                if (!e.isTouch) {
                    ptrMode = 'select'; deps.applySelection(unifiedRow, colIdx)
                } else {
                    ptrMode = 'pending'
                    _selLongPressTimer = setTimeout(() => {
                        _selLongPressTimer = null
                        if (ptrMode === 'pending') {
                            ptrMode = 'select'
                            deps.applySelection(deps.getSelAnchor()!.row, deps.getSelAnchor()!.colIdx)
                            deps.scheduleRender()
                        }
                    }, 400)
                }
            } else {
                // body 行选区：用统一虚拟索引（负就是固定顶行）
                const rowIdx = deps.hitTestUnifiedRowClamped(pt)
                // 表头区域检测：headerHeight 以上为表头，点击表头不应建立选区
                const _lo2 = deps.getLayout()
                const isHeaderArea = _lo2 != null && pt.y < _lo2.headerHeight
                // 选择列（checkbox/radio）不参与单元格选区，交由 pointerUp 处理行选
                if (deps.getRowSelection() && colKey === SELECT_COL_KEY) {
                    ptrMode = 'scroll'
                } else if (!isHeaderArea && colIdx >= 0) {
                    deps.setSelAnchor({ row: rowIdx, colIdx })
                    if (!e.isTouch) {
                        if (deps.isInSelection(rowIdx, colIdx) && _isSingleCell()) {
                            deps.setSelAnchor(null); ptrMode = 'scroll'; deps.clearSelection()
                        } else {
                            ptrMode = 'select'; deps.applySelection(rowIdx, colIdx)
                        }
                    } else {
                        ptrMode = 'pending'
                        _selLongPressTimer = setTimeout(() => {
                            _selLongPressTimer = null
                            if (ptrMode === 'pending') {
                                ptrMode = 'select'
                                deps.applySelection(deps.getSelAnchor()!.row, deps.getSelAnchor()!.colIdx)
                                deps.scheduleRender()
                            }
                        }, 400)
                    }
                } else {
                    // 表头区域 / body 空白区域：清除已有选区，切换为滚动模式
                    deps.setSelAnchor(null); ptrMode = 'scroll'
                    if (deps.getSelectedRange()) deps.clearSelection()
                }
            }
        } else {
            ptrMode = 'scroll'
        }
    }

    function _isSingleCell(): boolean {
        const range = deps.getSelectedRange()
        if (!range) return true
        return range.startRow === range.endRow && range.startColIndex === range.endColIndex
    }

    function handlePointerMove(e: IRawEvent) {
        if (!ptrDown) return
        const pt = e.touches[0]
        if (!pt) return

        const dx = pt.x - ptrLastX
        const dy = pt.y - ptrLastY
        ptrLastX = pt.x; ptrLastY = pt.y

        if (!deps.getLayout()) return

        if (ptrMode === 'col-resize') { deps.moveColResize(pt.x); return }
        if (ptrMode === 'row-resize') { deps.moveRowResize(pt.y); return }

        if (ptrMode === 'pending') {
            if (Math.abs(pt.x - ptrStartX) > 8 || Math.abs(pt.y - ptrStartY) > 8) {
                if (_selLongPressTimer !== null) { clearTimeout(_selLongPressTimer); _selLongPressTimer = null }
                ptrMode = 'scroll'; deps.setSelAnchor(null)
            }
        }

        if (ptrMode === 'scroll') {
            _recordVelocity(dx, dy)
            deps.setScrollLeft(Math.max(0, Math.min(deps.getMaxScrollX(), deps.getScrollLeft() - dx)))
            deps.setScrollTop(Math.max(0, Math.min(deps.getMaxScrollY(), deps.getScrollTop() - dy)))
            deps.hideTooltip()
            if (deps.enableHover() && e.isTouch) deps.hoveredRowIndex.value = deps.hitTestBodyRow(pt)
            if (deps.enableColHover() && e.isTouch) deps.hoveredColKey.value = deps.hitTestColKey(pt)
        } else if (ptrMode === 'select' && deps.getSelAnchor()) {
            const rowIdx = deps.hitTestUnifiedRowClamped(pt)
            const colIdx = deps.hitTestLeafColIndex(pt)
            if (colIdx >= 0) deps.applySelection(rowIdx, colIdx)
            deps.updateAutoScroll(pt)
        }
        deps.scheduleRender()
    }

    function handlePointerUp(e: IRawEvent) {
        if (!ptrDown) return
        ptrDown = false

        if (ptrMode === 'col-resize') {
            ptrMode = 'idle'; deps.endColResize(); deps.setCursor('default'); return
        }
        if (ptrMode === 'row-resize') {
            ptrMode = 'idle'; deps.endRowResize(); deps.setCursor('default'); return
        }

        if (_selLongPressTimer !== null) { clearTimeout(_selLongPressTimer); _selLongPressTimer = null }
        deps.stopAutoScroll()

        const pt = e.changedTouches[0] ?? e.touches[0]
        const dx = Math.abs((pt?.x ?? ptrStartX) - ptrStartX)
        const dy = Math.abs((pt?.y ?? ptrStartY) - ptrStartY)

        const anchor = deps.getSelAnchor()
        if (ptrMode === 'pending' && deps.enableSelection() && anchor) {
            if (e.isTouch) {
                // 触摸端：pending = 未触发长按 = 普通点击。
                // 若当前存在选区，快速点击即为取消选区（与"长按建立选区"形成对称操作）。
                // 若无选区，只清锚点，不额外动作。
                deps.setSelAnchor(null)
                if (deps.getSelectedRange()) deps.clearSelection()
            } else {
                // 鼠标端：轻点即可切换单格选区（toggle：已选则取消，未选则选中）
                const { row, colIdx } = anchor
                const inSel = deps.isInSelection(row, colIdx)
                if (inSel) {
                    deps.setSelAnchor(null); deps.clearSelection()
                } else {
                    deps.applySelection(row, colIdx)
                }
            }
        }

        // 拖拽结束时启动惯性滚动。小程序端 scheduleFrame 基于 nextTick，
        // 帧率不受控，惯性体验差且可能影响稳定性，故仅在 H5 启用。
        // #ifdef H5
        if (ptrMode === 'scroll') _startInertia()
        // #endif

        // 选区完成时通知外部（select 模式拖拽结束 / pending 模式轻点单格）
        if (ptrMode === 'select' || (ptrMode === 'pending' && deps.enableSelection() && anchor)) {
            deps.emitSelectionEnd(deps.getSelectedRange())
        }

        ptrMode = 'idle'

        if (dx < 5 && dy < 5 && deps.getLayout() && pt) {
            const lo = deps.getLayout()!
            // 触摸端用按下坐标（ptrStart）判断点击意图，而不是抬起坐标（pt）。
            // 手指离开时位置会自然漂移 1~4px，若起始点靠近表头边界，抬起点可能
            // 落入表头区域，错误触发全选（toggleSelectAll）而非行选（toggleRowSelect）。
            const clickX = e.isTouch ? ptrStartX : pt.x
            const clickY = e.isTouch ? ptrStartY : pt.y
            const isHeader = clickY < lo.headerHeight
            const colIdx = deps.hitTestLeafColIndex({ x: clickX, y: clickY })
            const colKey = colIdx >= 0 ? (lo.leafColumns[colIdx]?.key ?? '') : ''

            // 计算单元格内局部坐标
            const _computeLocalXY = (rowIndex: number, isHdr: boolean) => {
                // 列 X 坐标
                let cellX = 0
                for (let i = 0; i < colIdx && i < lo.colWidths.length; i++) cellX += lo.colWidths[i]
                // 判断该列属于哪个区域来计算屏幕 X
                let screenCellX = cellX - deps.getScrollLeft()
                const fixedLeftCount = lo.cols.fixedLeft.length
                const fixedRightStart = lo.leafColumns.length - lo.cols.fixedRight.length
                if (colIdx < fixedLeftCount) {
                    screenCellX = cellX // 固定左列不滚动
                } else if (colIdx >= fixedRightStart) {
                    const rightStart = Math.min(deps.containerW.value - lo.fixedRightWidth, lo.totalWidth - lo.fixedRightWidth)
                    let rx = 0
                    for (let i = fixedRightStart; i < colIdx; i++) rx += lo.colWidths[i]
                    screenCellX = rightStart + rx
                }
                // 行 Y 坐标
                let screenCellY = 0
                if (isHdr) {
                    screenCellY = 0
                } else if (rowIndex >= 0 && rowIndex < lo.rowOffsets.length - 1) {
                    screenCellY = lo.headerHeight + lo.rowOffsets[rowIndex] - deps.getScrollTop()
                }
                return { localX: clickX - screenCellX, localY: clickY - screenCellY }
            }

            if (!isHeader) {
                // 先检测固定行
                const fixedHit = deps.hitTestFixedRow({ x: clickX, y: clickY })
                if (fixedHit && colKey) {
                    const local = _computeLocalXY(-1, false)
                    deps.emitCellClick({ row: fixedHit.row, rowIndex: fixedHit.rowIndex, colKey, value: fixedHit.row?.[colKey], isHeader: false, fixedRow: fixedHit.position, screenX: clickX, screenY: clickY, ...local })
                } else {
                    const rowIndex = deps.hitTestBodyRow({ x: clickX, y: clickY })
                    if (rowIndex >= 0 && colKey) {
                        if (deps.getRowSelection() && colKey === SELECT_COL_KEY) {
                            deps.toggleRowSelect(rowIndex)
                        } else {
                            const local = _computeLocalXY(rowIndex, false)
                            deps.emitCellClick({ row: deps.getData()?.[rowIndex] ?? null, rowIndex, colKey, value: deps.getData()?.[rowIndex]?.[colKey], isHeader: false, screenX: clickX, screenY: clickY, ...local })
                        }
                    }
                }
            } else if (colKey) {
                if (deps.getRowSelection()?.type !== 'radio' && colKey === SELECT_COL_KEY
                    && !deps.getRowSelection()?.columnTitle && !deps.getRowSelection()?.hideSelectAll) {
                    deps.toggleSelectAll()
                } else if (colKey !== SELECT_COL_KEY) {
                    deps.emitCellClick({ row: null, rowIndex: -1, colKey, value: undefined, isHeader: true, screenX: clickX, screenY: clickY })
                }
            }
        }

        if (e.isTouch && dx < 5 && dy < 5 && pt) {
            // 点击了树形展开/折叠图标，不弹 tooltip
            if (deps.getPressedAreaKey?.() === '__tree_toggle__') {
                // do nothing — tooltip was already hidden in handlePointerDown
            } else {
                const tRow = deps.hitTestBodyRow(pt)
                const tCol = deps.hitTestLeafColIndex(pt)
                if (tRow >= 0 && deps.shouldShowTooltip(tRow, tCol)) {
                    deps.tryShowTooltip(pt.x, tRow, tCol)
                    deps.scheduleAutoHideTooltip(3000)
                } else {
                    deps.hideTooltip()
                }
            }
        }

        if (e.isTouch && (deps.hoveredRowIndex.value !== -1 || deps.hoveredColKey.value !== '')) {
            deps.hoveredRowIndex.value = -1; deps.hoveredColKey.value = ''
            deps.scheduleRender()
        }
    }

    function destroy() {
        _cancelInertia()
        if (_selLongPressTimer !== null) { clearTimeout(_selLongPressTimer); _selLongPressTimer = null }
        ptrDown = false
        ptrMode = 'idle'
    }

    function handlePointerCancel(_e: IRawEvent) {
        ptrDown = false
        _cancelInertia()
        if (ptrMode === 'col-resize' || ptrMode === 'row-resize') {
            deps.cancelResize(); deps.setCursor('default')
        }
        ptrMode = 'idle'
        if (_selLongPressTimer !== null) { clearTimeout(_selLongPressTimer); _selLongPressTimer = null }
        deps.stopAutoScroll()
        deps.hideTooltip()
        deps.setSelAnchor(null)
        if (deps.hoveredRowIndex.value !== -1 || deps.hoveredColKey.value !== '') {
            deps.hoveredRowIndex.value = -1; deps.hoveredColKey.value = ''
            deps.scheduleRender()
        }
    }

    function handleHoverMove(e: IRawEvent) {
        const pt = e.touches[0]
        if (!pt || ptrDown) return

        // #ifdef H5
        const rCol = deps.hitTestColResizeHandle(pt)
        if (rCol) {
            deps.setCursor('col-resize')
        } else if (deps.hitTestRowResizeHandle(pt) >= 0) {
            deps.setCursor('row-resize')
        } else {
            deps.setCursor('')
        }
        // #endif

        let needRender = false
        if (deps.enableHover()) {
            const rowIdx = deps.hitTestBodyRow(pt)
            if (rowIdx !== deps.hoveredRowIndex.value) { deps.hoveredRowIndex.value = rowIdx; needRender = true }
        }
        if (deps.enableColHover()) {
            const colKey = deps.hitTestColKey(pt)
            if (colKey !== deps.hoveredColKey.value) { deps.hoveredColKey.value = colKey; needRender = true }
        }

        // 计算 hover 单元格内局部坐标（用于按钮级 hover 检测）
        const lo = deps.getLayout()
        if (lo && deps.hoveredRowIndex.value >= 0 && deps.hoveredColKey.value) {
            const colIdx = deps.hitTestLeafColIndex(pt)
            if (colIdx >= 0) {
                let cellX = 0
                for (let i = 0; i < colIdx && i < lo.colWidths.length; i++) cellX += lo.colWidths[i]
                let screenCellX = cellX - deps.getScrollLeft()
                const fixedLeftCount = lo.cols.fixedLeft.length
                const fixedRightStart = lo.leafColumns.length - lo.cols.fixedRight.length
                if (colIdx < fixedLeftCount) {
                    screenCellX = cellX
                } else if (colIdx >= fixedRightStart) {
                    const rightStart = Math.min(deps.containerW.value - lo.fixedRightWidth, lo.totalWidth - lo.fixedRightWidth)
                    let rx = 0; for (let i = fixedRightStart; i < colIdx; i++) rx += lo.colWidths[i]
                    screenCellX = rightStart + rx
                }
                const rowIdx = deps.hoveredRowIndex.value
                const screenCellY = lo.headerHeight + lo.rowOffsets[rowIdx] - deps.getScrollTop()
                const newLX = pt.x - screenCellX
                const newLY = pt.y - screenCellY
                if (newLX !== deps.hoveredLocalX.value || newLY !== deps.hoveredLocalY.value) {
                    deps.hoveredLocalX.value = newLX
                    deps.hoveredLocalY.value = newLY
                    needRender = true
                }
            }
        } else if (deps.hoveredLocalX.value !== -1 || deps.hoveredLocalY.value !== -1) {
            deps.hoveredLocalX.value = -1
            deps.hoveredLocalY.value = -1
            needRender = true
        }

        const hRowIdx = deps.hoveredRowIndex.value >= 0 ? deps.hoveredRowIndex.value : deps.hitTestBodyRow(pt)
        const hColIdx = deps.hitTestLeafColIndex(pt)
        if (hRowIdx >= 0 && deps.shouldShowTooltip(hRowIdx, hColIdx)) {
            deps.scheduleShowTooltip(pt.x, hRowIdx, hColIdx, 400)
        } else {
            deps.hideTooltip()
        }

        if (needRender) (deps.scheduleHoverRender ?? deps.scheduleRender)()
    }

    function handleHoverLeave() {
        deps.hideTooltip()
        deps.setCursor('')
        if (deps.hoveredRowIndex.value === -1 && deps.hoveredColKey.value === '') return
        deps.hoveredRowIndex.value = -1; deps.hoveredColKey.value = ''
        deps.hoveredLocalX.value = -1; deps.hoveredLocalY.value = -1
        ;(deps.scheduleHoverRender ?? deps.scheduleRender)()
    }

    function handleWheel(deltaX: number, deltaY: number) {
        if (deps.getLoading?.()) return
        deps.setScrollLeft(Math.max(0, Math.min(deps.getMaxScrollX(), deps.getScrollLeft() + deltaX)))
        deps.setScrollTop(Math.max(0, Math.min(deps.getMaxScrollY(), deps.getScrollTop() + deltaY)))
        deps.hideTooltip()
        deps.scheduleRender()
    }

    return { getPtrMode, handlePointerDown, handlePointerMove, handlePointerUp, handlePointerCancel, handleHoverMove, handleHoverLeave, handleWheel, destroy }
}
