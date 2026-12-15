<!--
  pro-table/pro-table.vue
  表格主组件（单画布架构）。

  单一 canvas DOM + LayerManager 分层绘制（基础表体 + 固定表头 + 固定列 + 阴影 + 固定行）。

  Props:
    columns   列配置（ColumnNode[]）
    data      表体数据行
    options   ProTableOptions
    fixedRows 固定行（顶部/底部）

  Emits:
    cell-click      单元格点击事件
    selection-change  选区变化
    row-select-change 行选择变化
    col-resize / row-resize 列宽/行高拖拽完成
-->
<template>
    <view ref="rootRef" class="canvas-table">
        <!-- #ifdef H5 -->
        <pro-scrollbar style="display:block;width:100%;height:100%;min-width:0;min-height:0" :scroll-x="scrollLeft" :scroll-y="scrollTop" :max-scroll-x="maxScrollX"
            :max-scroll-y="maxScrollY" :h-thumb-ratio="hThumbRatio" :v-thumb-ratio="vThumbRatio"
            :track-w="scrollbarTrackW" :track-h="scrollbarTrackH"
            @scroll-x="onScrollX" @scroll-y="onScrollY">
            <canvas :id="canvasId" type="2d" class="ct-canvas" />
        </pro-scrollbar>
        <!-- #endif -->
        <!-- #ifndef H5 -->
        <!-- 微信手势绑定真实Canvas；App保留包装层转发，避免跨组件函数prop承担原生事件。 -->
        <!-- canvas-id 供 uni.createCanvasContext (legacy API) 查找；id 供 createSelectorQuery 查找 -->
        <pro-scrollbar style="display:block;width:100%;height:100%;min-width:0;min-height:0" :scroll-x="scrollLeft" :scroll-y="scrollTop" :max-scroll-x="maxScrollX"
            :max-scroll-y="maxScrollY" :h-thumb-ratio="hThumbRatio" :v-thumb-ratio="vThumbRatio"
            :track-w="scrollbarTrackW" :track-h="scrollbarTrackH"
            @canvas-touchstart="onMpPointerDown"
            @canvas-touchmove="onMpPointerMove"
            @canvas-touchend="onMpPointerUp"
            @canvas-touchcancel="onMpPointerCancel"
            @scroll-x="onScrollX" @scroll-y="onScrollY">
            <!-- #ifdef APP-PLUS -->
            <canvas v-if="canvas2d" :id="canvasId" :canvas-id="canvasId" type="2d" :style="canvasViewportStyle" :disable-scroll="true" class="ct-canvas" />
            <canvas v-else :id="canvasId" :canvas-id="canvasId" :style="canvasViewportStyle" :disable-scroll="true" class="ct-canvas" />
            <!-- #endif -->
            <!-- #ifndef APP-PLUS -->
            <!-- 原生Canvas使用普通绑定；禁滚由disable-scroll负责，避免生成catch/capture事件。 -->
            <canvas v-if="canvas2d" :id="canvasId" :canvas-id="canvasId" type="2d" :style="canvasViewportStyle" :disable-scroll="true" class="ct-canvas"
                @touchstart="onMpPointerDown" @touchmove="onMpPointerMove" @touchend="onMpPointerUp" @touchcancel="onMpPointerCancel" />
            <canvas v-else :id="canvasId" :canvas-id="canvasId" :style="canvasViewportStyle" :disable-scroll="true" class="ct-canvas"
                @touchstart="onMpPointerDown" @touchmove="onMpPointerMove" @touchend="onMpPointerUp" @touchcancel="onMpPointerCancel" />
            <!-- #endif -->
        </pro-scrollbar>
        <!-- #endif -->
    </view>
</template>

<script lang="ts" setup generic="T extends RowData">
import {
    ref,
    computed,
    watch,
    onMounted,
    onUnmounted,
    nextTick,
    getCurrentInstance,
} from 'vue'
import ProScrollbar from './pro-scrollbar.vue'
// #ifndef H5
import { onShow, onResize } from '@dcloudio/uni-app'
// #endif
import { createEventAdapter } from './events/createEventAdapter'
import type { ColumnNode, ProTableOptions, FixedRowDef, SelectionRange, RowSelectionConfig, RowData, OverlayDrawPayload, SortState, TreeConfig, PaginationConfig } from './types'
import { useTableOptions } from './hooks/useTableOptions'
import { useLayoutManager } from './hooks/useLayoutManager'
import { useRowSelection } from './hooks/useRowSelection'
import { useHitTest } from './hooks/useHitTest'
import { useTooltip } from './hooks/useTooltip'
import { useCellSelection } from './hooks/useCellSelection'
import { useColRowResize } from './hooks/useColRowResize'
import { usePointerEvents } from './hooks/usePointerEvents'
import { useRenderer } from './hooks/useRenderer'
import { useSort } from './hooks/useSort'
import { useTreeData } from './hooks/useTreeData'
import { usePagination } from './hooks/usePagination'
import { useActionButtons } from './hooks/useActionButtons'

const instance = getCurrentInstance()

// 保留原生组件宿主：Canvas显示、命中和工具栏使用明确且分离的边界。
// 父级在宿主上显式传入尺寸，不依赖移除宿主来贯通百分比高度。

// ─── canvas ID ──────────────────────────────────────────────────────────────
const canvasId = `ct_${Math.random().toString(36).slice(2, 8)}`

// ─── Props / Emits ───────────────────────────────────────────────────────────
const props = withDefaults(
    defineProps<{
        canvas2d?: boolean
        columns: ColumnNode[]
        data?: T[]
        options?: ProTableOptions
        fixedRows?: FixedRowDef[]
        enableStriped?: boolean
        enableHover?: boolean
        enableColHover?: boolean
        enableSelection?: boolean
        rowSelection?: RowSelectionConfig
        selectedRowKeys?: number[]
        bodyOverlayDraw?: (payload: OverlayDrawPayload) => void
        fixedTopOverlayDraw?: (payload: OverlayDrawPayload) => void
        fixedBottomOverlayDraw?: (payload: OverlayDrawPayload) => void
        loading?: boolean
        treeProps?: TreeConfig
        pagination?: PaginationConfig
    }>(),
    {
        canvas2d: true,
        data: () => [],
        options: undefined,
        fixedRows: undefined,
        enableStriped: false,
        enableHover: true,
        enableColHover: false,
        enableSelection: false,
        rowSelection: undefined,
        selectedRowKeys: undefined,
        bodyOverlayDraw: undefined,
        fixedTopOverlayDraw: undefined,
        fixedBottomOverlayDraw: undefined,
        loading: false,
        treeProps: undefined,
        pagination: undefined,
    }
)

const emit = defineEmits<{
    /** 原生节点与绘制器初始化完成后触发，供外部恢复滚动/排序。 */
    (e: 'ready'): void
    (e: 'cell-click', payload: { row: T | null; rowIndex: number; colKey: string; value: any; isHeader: boolean; fixedRow?: 'top' | 'bottom'; localX?: number; localY?: number }): void
    (e: 'selection-change', payload: { range: SelectionRange | null }): void
    (e: 'selection-end', payload: { range: SelectionRange | null }): void
    (e: 'row-select-change', payload: { indices: number[]; rows: T[] }): void
    (e: 'update:selectedRowKeys', keys: number[]): void
    (e: 'col-resize', payload: { key: string; width: number }): void
    (e: 'row-resize', payload: { rowIndex: number; height: number }): void
    (e: 'sort-change', payload: SortState): void
    (e: 'load-more'): void
    (e: 'page-change', payload: { page: number; pageSize: number }): void
}>()

// ─── 根元素引用 & 容器尺寸 ────────────────────────────────────────────────────
const rootRef = ref<any>(null)
const containerW = ref(0)
const containerH = ref(0)
// 显示/原生命中区域使用CSS像素；DPR仅用于绘制缓冲区。横屏后同步真实节点尺寸。
const canvasViewportStyle = computed(() => ({
    width: containerW.value > 0 ? containerW.value + 'px' : '100%',
    height: containerH.value > 0 ? containerH.value + 'px' : '100%',
}))

// ─── 滚动状态 ────────────────────────────────────────────────────────────────
const scrollLeft = ref(0)
const scrollTop  = ref(0)

// ─── Hover 状态 ──────────────────────────────────────────────────────────────
const hoveredRowIndex = ref(-1)
const hoveredColKey   = ref('')
const hoveredLocalX   = ref(-1)
const hoveredLocalY   = ref(-1)

// ─── 选项合并 ────────────────────────────────────────────────────────────────
const { mergedOptions } = useTableOptions(() => props.options)

// ─── 树形数据 ────────────────────────────────────────────────────────────────
const treeData = useTreeData<T>(
    () => props.data ?? [],
    () => props.treeProps,
    () => {
        // 获取第一个叶子列 key（作为默认树形缩进列）
        const cols = props.columns
        const find = (list: ColumnNode[]): string => {
            for (const c of list) {
                if (c.children?.length) { const k = find(c.children); if (k) return k }
                else return c.key
            }
            return ''
        }
        return find(cols)
    },
    () => { recalcLayout(); scheduleRender() },
)

// ─── 排序 ────────────────────────────────────────────────────────────────────
const { sortState, sortedData, toggleSort } = useSort<T>(
    () => props.columns,
    () => treeData.flatData.value,
    (s) => emit('sort-change', s),
    () => scheduleRender(),
    () => treeData.isTreeMode.value,
)

// ─── 分页 ─────────────────────────────────────────────────────────────────────
const pagination = usePagination<T>(
    () => sortedData.value,
    () => props.pagination,
    (page, ps) => {
        emit('page-change', { page, pageSize: ps })
        // 翻页后回到顶部
        scrollTop.value = 0
        recalcLayout()
        scheduleRender()
    },
)

// ─── 行选择（internalColumns 需在 useLayoutManager 之前声明） ────────────────
const { selectedRows, internalColumns, toggleRowSelect, toggleSelectAll } = useRowSelection(
    () => props.columns,
    () => pagination.pagedData.value,
    () => props.rowSelection,
    () => props.selectedRowKeys,
    {
        'row-select-change': (p: any) => emit('row-select-change', p),
        'update:selectedRowKeys': (k: any) => emit('update:selectedRowKeys', k),
    } as any,
    () => scheduleRender(),
)

// ─── 布局管理 ────────────────────────────────────────────────────────────────
const {
    layout, colWidthOverrides, rowHeightOverrides,
    fixedTopRows, fixedBottomRows, recalcLayout,
} = useLayoutManager(
    () => internalColumns.value,
    () => pagination.pagedData.value,
    () => mergedOptions.value,
    () => containerW.value,
    () => props.fixedRows,
    () => scheduleRender(),
)

// ─── 滚动边界 & 滚动条比例 ────────────────────────────────────────────────────
const maxScrollX = computed(() => Math.max(0, (layout.value?.totalWidth ?? 0) - containerW.value))
const maxScrollY = computed(() => {
    const lo = layout.value
    if (!lo) return 0
    const topH = (fixedTopRows.value as FixedRowDef[]).length * lo.cellHeight
    const botH = (fixedBottomRows.value as FixedRowDef[]).length * lo.cellHeight
    return Math.max(0, lo.totalHeight + topH + botH - containerH.value)
})

// Prop-driven layout changes must obey the same scroll bounds as public recalcLayout.
// Keep a valid reading position on refresh; clamp only when rows/columns/viewports shrink.
watch([maxScrollX, maxScrollY], ([maxX, maxY]) => {
    const nextX = Math.max(0, Math.min(maxX, scrollLeft.value))
    const nextY = Math.max(0, Math.min(maxY, scrollTop.value))
    if (nextX !== scrollLeft.value || nextY !== scrollTop.value) {
        scrollLeft.value = nextX
        scrollTop.value = nextY
        scheduleRender()
    }
}, { flush: 'post' })

// ─── 上拉加载更多 ─────────────────────────────────────────────────────────────
let _loadMoreFired = false
watch(scrollTop, (val: number) => {
    if (maxScrollY.value <= 0) return
    const threshold = 50
    if (val >= maxScrollY.value - threshold) {
        if (!_loadMoreFired) { _loadMoreFired = true; emit('load-more') }
    } else {
        _loadMoreFired = false
    }
})
// 内容不足以填满视口时（无滚动条），数据变化后也应触发 load-more
watch(
    [maxScrollY, () => pagination.pagedData.value.length],
    ([msY]: [number, number]) => {
        if (msY <= 0 && pagination.pagedData.value.length > 0) {
            if (!_loadMoreFired) { _loadMoreFired = true; emit('load-more') }
        } else if (msY > 0) {
            // 内容超过视口后，重置标记以允许滚动触发
            _loadMoreFired = false
        }
    },
    { flush: 'post' }
)

const hThumbRatio = computed(() => {
    const lo = layout.value
    if (!lo || !containerW.value) return 1
    const fw = lo.fixedLeftWidth + lo.fixedRightWidth
    return Math.min(1, Math.max(0, containerW.value - fw) / Math.max(1, lo.totalWidth - fw))
})
const vThumbRatio = computed(() => {
    const lo = layout.value
    if (!lo || !containerH.value) return 1
    const topH = (fixedTopRows.value as FixedRowDef[]).length * lo.cellHeight
    const botH = (fixedBottomRows.value as FixedRowDef[]).length * lo.cellHeight
    return Math.min(1, containerH.value / ((lo.totalHeight + topH + botH) || 1))
})

// 滚动条轨道尺寸：内容小于视口时紧贴内容边缘，否则使用视口尺寸
const scrollbarTrackW = computed(() => {
    const lo = layout.value
    if (!lo) return containerW.value
    return Math.min(containerW.value, lo.totalWidth)
})
const scrollbarTrackH = computed(() => {
    const lo = layout.value
    if (!lo) return containerH.value
    const topH = (fixedTopRows.value as FixedRowDef[]).length * lo.cellHeight
    const botH = (fixedBottomRows.value as FixedRowDef[]).length * lo.cellHeight
    return Math.min(containerH.value, lo.totalHeight + topH + botH)
})

function setScrollLeft(v: number) { scrollLeft.value = v }
function setScrollTop(v: number)  { scrollTop.value = v }

// ─── 命中检测 ────────────────────────────────────────────────────────────────
const hitTest = useHitTest(
    () => layout.value,
    () => scrollLeft.value,
    () => scrollTop.value,
    () => containerW.value,
    () => containerH.value,
    () => fixedTopRows.value as FixedRowDef[],
    () => fixedBottomRows.value as FixedRowDef[],
    () => sortedData.value,
)

// ─── 渲染器 ──────────────────────────────────────────────────────────────────────
// 提前声明以便下方各 hook 调用 scheduleRender() 和 getLayerManager()
const rendererHook = useRenderer({
    canvasId,
    instance,
    containerW,
    containerH,
    getCanvas2d:        () => props.canvas2d,
    getLayout:          () => layout.value,
    getMergedOptions:   () => mergedOptions.value,
    getScrollLeft:      () => scrollLeft.value,
    getScrollTop:       () => scrollTop.value,
    getFixedTopRows:    () => fixedTopRows.value as FixedRowDef[],
    getFixedBottomRows: () => fixedBottomRows.value as FixedRowDef[],
    getData:            () => pagination.pagedData.value,
    getHoveredRowIndex: () => hoveredRowIndex.value,
    getHoveredColKey:   () => hoveredColKey.value,
    getHoveredLocalX:   () => hoveredLocalX.value,
    getHoveredLocalY:   () => hoveredLocalY.value,
    getPressedArea:     () => pressedArea.value,
    getEnableStriped:   () => props.enableStriped,
    getEnableHover:     () => props.enableHover,
    getEnableColHover:  () => props.enableColHover,
    getRowSelection:    () => props.rowSelection,
    getSelectedRows:    () => selectedRows.value as ReadonlySet<number>,
    getSelectedRange:   () => cellSel.selectedRange.value,
    recalcLayout,
    onBindEvents: (containerEl: any, _: any) =>
        createEventAdapter().bindEvents(containerEl, {
            onPointerDown:  handlePointerDown,
            onPointerMove:  handlePointerMove,
            onPointerUp:    handlePointerUp,
            onPointerCancel: handlePointerCancel,
            onWheel:        handleWheel,
            onHoverMove:    handleHoverMove,
            onHoverLeave:   handleHoverLeave,
        }),
    getBodyOverlayDraw:        () => props.bodyOverlayDraw,
    getFixedTopOverlayDraw:    () => props.fixedTopOverlayDraw,
    getFixedBottomOverlayDraw: () => props.fixedBottomOverlayDraw,
    getLoading:                () => props.loading,
    getSortState:              () => treeData.isTreeMode.value ? { key: '', order: null as any } : sortState.value,
    getTreeInfo:               () => treeData.isTreeMode.value ? {
        treeColumnKey: treeData.treeColumnKey.value,
        indent: treeData.indent.value,
        rowKeyField: treeData.rowKeyField.value,
        toggleExpand: treeData.toggleExpand,
    } : undefined,
})

const { platformAdapter, scheduleRender, scheduleHoverRender, renderNow, getLayerManager, initRenderer, refreshViewport, setupResizeObserver, teardown } = rendererHook

// #ifndef H5
onShow(() => refreshViewport(true))
onResize(() => refreshViewport(true))
watch([() => props.columns, () => props.data, () => props.options], () => refreshViewport(), { flush: 'post' })
// #endif

// ─── Tooltip ─────────────────────────────────────────────────────────────────
const tooltip = useTooltip(
    () => layout.value,
    () => scrollTop.value,
    () => fixedTopRows.value as FixedRowDef[],
    () => pagination.pagedData.value,
    () => getLayerManager(),
    scheduleRender,
    // 树形截断 tooltip 支持
    () => treeData.isTreeMode.value ? {
        treeColumnKey: treeData.treeColumnKey.value,
        indent: treeData.indent.value,
    } : undefined,
    () => mergedOptions.value,
)

// ─── 单元格选区 ───────────────────────────────────────────────────────────────
const cellSel = useCellSelection(
    () => containerW.value,
    () => containerH.value,
    () => scrollLeft.value,
    () => scrollTop.value,
    () => maxScrollX.value,
    () => maxScrollY.value,
    setScrollLeft,
    setScrollTop,
    hitTest.hitTestBodyRow,
    hitTest.hitTestUnifiedRowClamped,  // 自动滚动时夹紧到全行范围（包含固定行）
    hitTest.hitTestLeafColIndex,
    () => getLayerManager(),
    platformAdapter,
    scheduleRender,
    (range) => emit('selection-change', { range }),
    () => ptrEvents.getPtrMode(),
    () => layout.value,
    () => sortedData.value,
)

// ─── 列/行 resize ─────────────────────────────────────────────────────────────
const resize = useColRowResize(
    () => layout.value,
    () => sortedData.value,
    () => colWidthOverrides.value,
    (v) => { colWidthOverrides.value = v },
    () => rowHeightOverrides.value,
    (v) => { rowHeightOverrides.value = v },
    recalcLayout,
    () => getLayerManager(),
    scheduleRender,
    (p) => emit('col-resize', p),
    (p) => emit('row-resize', p),
)

// ─── 操作按钮 / 点击区域 ──────────────────────────────────────────────────────
const { pressedArea, handleCellClick: handleActionClick, destroy: destroyActionButtons } = useActionButtons(
    () => getLayerManager(),
    () => scheduleRender(),
)

// ─── 指针事件 ────────────────────────────────────────────────────────────────
const ptrEvents = usePointerEvents({
    getLayout:      () => layout.value,
    getScrollLeft:  () => scrollLeft.value,
    getScrollTop:   () => scrollTop.value,
    getMaxScrollX:  () => maxScrollX.value,
    getMaxScrollY:  () => maxScrollY.value,
    setScrollLeft,
    setScrollTop,
    containerW,
    hoveredRowIndex,
    hoveredColKey,
    hoveredLocalX,
    hoveredLocalY,
    enableHover:     () => props.enableHover,
    enableColHover:  () => props.enableColHover,
    enableSelection: () => props.enableSelection,
    getRowSelection: () => props.rowSelection,
    hitTestBodyRow:          hitTest.hitTestBodyRow,
    hitTestBodyRowClamped:   hitTest.hitTestBodyRowClamped,
    hitTestFixedRow:         hitTest.hitTestFixedRow,
    hitTestUnifiedRowClamped: hitTest.hitTestUnifiedRowClamped,
    hitTestLeafColIndex:     hitTest.hitTestLeafColIndex,
    hitTestColKey:           hitTest.hitTestColKey,
    hitTestColResizeHandle:  hitTest.hitTestColResizeHandle,
    hitTestRowResizeHandle:  hitTest.hitTestRowResizeHandle,
    startColResize: resize.startColResize,
    startRowResize: resize.startRowResize,
    moveColResize:  resize.moveColResize,
    moveRowResize:  resize.moveRowResize,
    endColResize:   resize.endColResize,
    endRowResize:   resize.endRowResize,
    cancelResize:   resize.cancelResize,
    setCursor(cursor: string) {
        // #ifdef H5
        const el = (rootRef.value?.$el ?? rootRef.value) as HTMLElement | null
        if (el) el.style.cursor = cursor
        // #endif
    },
    selectionEnabled: () => props.enableSelection,
    getSelAnchor:   cellSel.getAnchor,
    setSelAnchor:   cellSel.setAnchor,
    applySelection: cellSel.applySelection,
    clearSelection: cellSel.clearSelection,
    isInSelection:  cellSel.isInSelection,
    stopAutoScroll:   cellSel.stopAutoScroll,
    updateAutoScroll: cellSel.updateAutoScroll,
    toggleRowSelect,
    toggleSelectAll,
    hideTooltip:             tooltip.hide,
    tryShowTooltip:          tooltip.tryShow,
    scheduleShowTooltip:     tooltip.scheduleShow,
    scheduleAutoHideTooltip: tooltip.scheduleAutoHide,
    shouldShowTooltip:       tooltip.shouldShow,
    getPressedAreaKey:       () => pressedArea.value?.areaKey ?? null,
    scheduleRender,
    scheduleHoverRender,
    renderNow,
    scheduleFrame: (cb: () => void) => platformAdapter.scheduleFrame(cb),
    cancelFrame: (id: number) => platformAdapter.cancelFrame(id),
    emitCellClick: (p: any) => {
        if (p.isHeader && p.colKey) toggleSort(p.colKey)
        handleActionClick(p)
        emit('cell-click', p)
    },
    emitSelectionEnd: (range: any) => emit('selection-end', { range }),
    getSelectedRange: () => cellSel.selectedRange.value,
    getData: () => pagination.pagedData.value,
    getLoading: () => props.loading,
} as any)

const { handlePointerDown, handlePointerMove, handlePointerUp, handlePointerCancel, handleHoverMove, handleHoverLeave, handleWheel } = ptrEvents

// ─── 滚动条事件 ───────────────────────────────────────────────────────────────
function onScrollX(left: number) {
    if (props.loading) return
    scrollLeft.value = Math.max(0, Math.min(maxScrollX.value, left))
    tooltip.hide()
    scheduleRender()
}
function onScrollY(top: number) {
    if (props.loading) return
    scrollTop.value = Math.max(0, Math.min(maxScrollY.value, top))
    tooltip.hide()
    scheduleRender()
}

// ─── 小程序 touch 事件适配 ───────────────────────────────────────────────────
// #ifndef H5
const _mpAdapter = createEventAdapter()
function onMpPointerDown(e: any) { const r = _mpAdapter.normalizeEvent(e, canvasId); if (r) handlePointerDown(r) }
function onMpPointerMove(e: any) { const r = _mpAdapter.normalizeEvent(e, canvasId); if (r) handlePointerMove(r) }
function onMpPointerUp(e: any)   { const r = _mpAdapter.normalizeEvent(e, canvasId); if (r) handlePointerUp(r) }
function onMpPointerCancel(e: any) { const r = _mpAdapter.normalizeEvent(e, canvasId); if (r) handlePointerCancel(r) }
// #endif

// ─── 生命周期 ─────────────────────────────────────────────────────────────────

// #ifdef H5
// ESC 键取消选区（仅 H5 桌面端有键盘）
// 必须在 setup 顶层定义并注册 onUnmounted，避免在 async onMounted 的 await 之后
// 注册生命周期钩子导致 "no active component instance" 警告。
const _handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && cellSel.selectedRange.value) {
        cellSel.clearSelection()
    }
}
onUnmounted(() => document.removeEventListener('keydown', _handleKeyDown))
// #endif

onMounted(async () => {
    recalcLayout()
    await nextTick()
    if (!await initRenderer()) return

    // #ifdef APP-PLUS
    // initRenderer 内部已通过 queryCanvas 查询并缓存了 canvas 的视口偏移（left/top）。
    // 将偏移注入事件适配器，使 touch.clientX/Y → canvas 内坐标换算正确。
    {
        const offset = (platformAdapter as any).getCanvasOffset?.() ?? { left: 0, top: 0 }
        ;(_mpAdapter as any).setCanvasOffset?.(offset.left, offset.top)
    }
    // #endif

    // #ifdef H5
    const handleSizeChange = () => {
        const el = (rootRef.value?.$el ?? rootRef.value) as HTMLElement | null
        if (!el) return
        const rect = el.getBoundingClientRect()
        if (!rect.width || !rect.height) return
        containerW.value = rect.width
        containerH.value = rect.height
        recalcLayout()
        scheduleRender()
    }
    setupResizeObserver(
        (rootRef.value?.$el ?? rootRef.value) as HTMLElement | null,
        handleSizeChange,
    )
    document.addEventListener('keydown', _handleKeyDown)
    // #endif

    emit('ready')
})

onUnmounted(() => {
    tooltip.hide()
    cellSel.stopAutoScroll()
    ptrEvents.destroy()
    destroyActionButtons()
    teardown()
})

// ─── 显示属性变化自动触发重绘 ─────────────────────────────────────────────────
watch(
    [() => props.enableStriped, () => props.enableHover, () => props.enableColHover,
     () => props.bodyOverlayDraw, () => props.fixedTopOverlayDraw, () => props.fixedBottomOverlayDraw,
     () => props.loading, sortState],
    () => scheduleRender(),
)
watch(
    () => props.enableSelection,
    (v) => { if (!v) cellSel.clearSelection(); scheduleRender() },
)

// ─── 对外 API ────────────────────────────────────────────────────────────────

/** 滚动到指定行（使行可见） */
function scrollToRow(rowIndex: number) {
    const lo = layout.value
    if (!lo || rowIndex < 0 || rowIndex >= lo.rowOffsets.length - 1) return
    const topH = (fixedTopRows.value as FixedRowDef[]).length * lo.cellHeight
    const botH = (fixedBottomRows.value as FixedRowDef[]).length * lo.cellHeight
    const bodyViewH = containerH.value - lo.headerHeight - topH - botH
    const rowTop = lo.rowOffsets[rowIndex]
    const rowBot = lo.rowOffsets[rowIndex + 1]
    if (rowTop < scrollTop.value) {
        scrollTop.value = rowTop
    } else if (rowBot > scrollTop.value + bodyViewH) {
        scrollTop.value = rowBot - bodyViewH
    }
    scrollTop.value = Math.max(0, Math.min(maxScrollY.value, scrollTop.value))
    scheduleRender()
}

/** 滚动到指定列（使列可见，仅主区非固定列） */
function scrollToColumn(colKey: string) {
    const lo = layout.value
    if (!lo) return
    const idx = lo.cols.main.findIndex(g => g.col.key === colKey)
    if (idx < 0) return
    const colLeft = lo.mainColOffsets[idx]
    const colRight = lo.mainColOffsets[idx + 1]
    const mainViewW = containerW.value - lo.fixedLeftWidth - lo.fixedRightWidth
    if (colLeft < scrollLeft.value) {
        scrollLeft.value = colLeft
    } else if (colRight > scrollLeft.value + mainViewW) {
        scrollLeft.value = colRight - mainViewW
    }
    scrollLeft.value = Math.max(0, Math.min(maxScrollX.value, scrollLeft.value))
    scheduleRender()
}

/** 选中指定行（索引数组） */
function selectRows(indices: number[]) {
    const newSet = new Set(selectedRows.value as Set<number>)
    for (const i of indices) newSet.add(i)
    selectedRows.value = newSet as any
    scheduleRender()
}

/** 取消选中指定行 */
function deselectRows(indices: number[]) {
    const newSet = new Set(selectedRows.value as Set<number>)
    for (const i of indices) newSet.delete(i)
    selectedRows.value = newSet as any
    scheduleRender()
}

/** 全选所有行 */
function selectAll() {
    const data = pagination.pagedData.value ?? []
    const newSet = new Set<number>()
    for (let i = 0; i < data.length; i++) newSet.add(i)
    selectedRows.value = newSet as any
    scheduleRender()
}

/** 取消全部选中 */
function deselectAll() {
    selectedRows.value = new Set() as any
    scheduleRender()
}

/** 获取当前选中行索引 */
function getSelectedRowIndices(): number[] {
    return [...(selectedRows.value as Set<number>)].sort((a, b) => a - b)
}

// recalcLayout 对外版本：重算布局后夹紧滚动位置，防止行数减少时出现空白
function recalcLayoutPublic() {
    recalcLayout()
    scrollLeft.value = Math.max(0, Math.min(maxScrollX.value, scrollLeft.value))
    scrollTop.value  = Math.max(0, Math.min(maxScrollY.value, scrollTop.value))
}

defineExpose({
    scheduleRender,
    recalcLayout: recalcLayoutPublic,
    scrollToRow,
    scrollToColumn,
    selectRows,
    deselectRows,
    selectAll,
    deselectAll,
    getSelectedRowIndices,
    // 排序
    getSortState: () => sortState.value,
    setSortState: (s: SortState) => { sortState.value = s; scheduleRender() },
    // 滚动位置
    getScrollLeft: () => scrollLeft.value,
    getScrollTop:  () => scrollTop.value,
    scrollTo(x: number | undefined, y: number | undefined) {
        if (x !== undefined) scrollLeft.value = Math.max(0, Math.min(maxScrollX.value, x))
        if (y !== undefined) scrollTop.value  = Math.max(0, Math.min(maxScrollY.value, y))
        scheduleRender()
    },
    // 单元格选区
    getSelection: () => cellSel.selectedRange.value,
    clearSelection: () => cellSel.clearSelection(),
    // 树形
    toggleExpand: treeData.toggleExpand,
    expandAll: treeData.expandAll,
    collapseAll: treeData.collapseAll,
    getExpandedKeys: () => [...treeData.expandedKeys.value],
    // 分页
    goTo: pagination.goTo,
    prevPage: pagination.prevPage,
    nextPage: pagination.nextPage,
    setPageSize: pagination.setPageSize,
    getCurrentPage: () => pagination.currentPage.value,
    getPageCount: () => pagination.pageCount.value,
    getTotal: () => pagination.total.value,
})
</script>

<style lang="scss" scoped>
.canvas-table {
    display: block;
    position: relative;
    min-width: 0;
    min-height: 0;
    width: 100%;
    height: 100%;
}

.ct-canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    user-select: none;
}
</style>
