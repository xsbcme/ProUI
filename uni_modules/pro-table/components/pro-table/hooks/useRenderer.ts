/**
 * hooks/useRenderer.ts
 * Canvas 渲染器初始化 & 帧调度（rAF 消抖 + doRender）。
 */
import type { Ref } from 'vue'
import type { TableLayout, ResolvedOptions, FixedRowDef, RowSelectionConfig, RowData, OverlayDrawPayload, SortState } from '../types'
import type { IRenderer } from '../renderer/IRenderer'
import type { ILayerDrawContext } from '../layers/ITableLayer'
import { LayerManager } from '../layers/LayerManager'
import { BodyLayer } from '../layers/BodyLayer'
import { StickyHeaderLayer } from '../layers/StickyHeaderLayer'
import { FixedLeftLayer } from '../layers/FixedLeftLayer'
import { FixedRightLayer } from '../layers/FixedRightLayer'
import { FixedTopLayer } from '../layers/FixedTopLayer'
import { FixedBottomLayer } from '../layers/FixedBottomLayer'
import { ShadowLayer } from '../layers/ShadowLayer'
import { SelectionLayer } from '../layers/SelectionLayer'
import { ResizeLayer } from '../layers/ResizeLayer'
import { TooltipLayer } from '../layers/TooltipLayer'
import { OverlayLayer } from '../layers/OverlayLayer'
import { LoadingLayer } from '../layers/LoadingLayer'
import { EmptyLayer } from '../layers/EmptyLayer'
import { createRenderer } from '../renderer/createRenderer'
import { createCanvasPlatformAdapter } from '../platform/createCanvasPlatformAdapter'
import { computeVisibleRows, computeVisibleCols } from './useVirtualScroll'

export function useRenderer(deps: {
    canvasId: string
    instance: any
    containerW: Ref<number>
    containerH: Ref<number>
    getCanvas2d?: () => boolean
    getLayout: () => TableLayout | null
    getMergedOptions: () => ResolvedOptions
    getScrollLeft: () => number
    getScrollTop: () => number
    getFixedTopRows: () => FixedRowDef[]
    getFixedBottomRows: () => FixedRowDef[]
    getData: () => RowData[] | undefined
    getHoveredRowIndex: () => number
    getHoveredColKey: () => string
    getHoveredLocalX: () => number
    getHoveredLocalY: () => number
    getPressedArea: () => { colKey: string; rowIndex: number; areaKey: string } | null
    getEnableStriped: () => boolean
    getEnableHover: () => boolean
    getEnableColHover: () => boolean
    getRowSelection: () => RowSelectionConfig | undefined
    getSelectedRows: () => ReadonlySet<number>
    getSelectedRange: () => any
    recalcLayout: () => void
    onBindEvents: (containerEl: any, handlers: any) => (() => void) | null
    getBodyOverlayDraw?: () => ((payload: OverlayDrawPayload) => void) | undefined
    getFixedTopOverlayDraw?: () => ((payload: OverlayDrawPayload) => void) | undefined
    getFixedBottomOverlayDraw?: () => ((payload: OverlayDrawPayload) => void) | undefined
    getLoading?: () => boolean
    getSortState?: () => SortState
    getTreeInfo?: () => ILayerDrawContext['treeInfo']
}) {
    let renderer: IRenderer | null = null
    let layerManager: LayerManager | null = null
    let nativeCanvas: any = null
    let unbindEvents: (() => void) | null = null
    let rafId: number | null = null
    let _destroyed = false
    /**
     * true 时下一帧执行局部重绘（hover 专用）：仅重绘 body/fixed/selection 层，不清屏。
     * scheduleRender() 总是将其重置为 false（全量帧优先）；scheduleHoverRender() 将其置 true。
     */
    let _isPartialRender = false
    // #ifdef H5
    let _onWindowResize: (() => void) | null = null
    let _resizeObserver: ResizeObserver | null = null
    // #endif
    // #ifndef H5
    let _mpDpr = 1
    let _mpSizeQueryPending = false
    let _mpSizeQueryAgain = false
    let _mpViewportRevision = 0
    const _mpSizeTimers: ReturnType<typeof setTimeout>[] = []
    /** App 平台 canvas node 不暴露 getContext，需要降级到 uni.createCanvasContext + UniLegacyRenderer */
    let _isLegacy = false
    /**
     * legacy 渲染器（App 平台）的 ctx.draw() 是异步 JSBridge 调用。
     * 用此标志防止上一帧 draw() 尚未完成时就开始下一帧（会导致 clearRect 先于 draw 执行，画面闪白）。
     * _needsRenderAfterDraw：draw() 期间收到了新的 scheduleRender 请求，draw 完成后立即补一帧。
     */
    let _drawBusy = false
    let _needsRenderAfterDraw = false
    // #endif

    const platformAdapter = createCanvasPlatformAdapter()

    function getLayerManager() { return layerManager }

    function scheduleRender() {
        if (_destroyed) return
        _isPartialRender = false  // 数据/布局变化优先全量帧，包括等待旧API提交时。
        // #ifndef H5
        // 上一帧 render+commit 尚未完成时（legacy 异步 ctx.draw()，或帧内部调用），
        // 不启动新帧，改为设标记，等 commit 完成回调后自动补一帧。
        if (_drawBusy) { _needsRenderAfterDraw = true; return }
        // #endif
        if (rafId !== null) return
        rafId = platformAdapter.scheduleFrame(() => { rafId = null; doRender() })
    }

    /**
     * hover 专用渲染调度：仅重绘 body / fixed-left / fixed-right / selection 四层，
     * 跳过清屏和其他静态层（header、shadow、overlay 等），大幅降低 JS 侧绘制调用量。
     * 若当前队列中已有全量帧，则本次调度降级（全量帧覆盖所有变化）。
     */
    function scheduleHoverRender() {
        if (_destroyed) return
        // #ifndef H5
        if (_drawBusy) { _needsRenderAfterDraw = true; return }
        // #endif
        if (rafId !== null) return  // 已有全量帧排队，hover 降级
        _isPartialRender = true
        rafId = platformAdapter.scheduleFrame(() => { rafId = null; doRender() })
    }

    // #ifndef H5
    /** 小程序端：渲染后异步检测容器尺寸是否变化，自动修正 canvas 缓冲区 & 重新渲染 */
    function _checkMpResize() {
        if (_destroyed) return
        if (_mpSizeQueryPending) { _mpSizeQueryAgain = true; return }
        const inst = deps.instance?.proxy ?? deps.instance
        if (!inst) return
        const revision = _mpViewportRevision
        _mpSizeQueryPending = true
        uni.createSelectorQuery().in(inst)
            .select('.canvas-table')
            .boundingClientRect((rect: any) => {
                _mpSizeQueryPending = false
                if (_destroyed) return
                if (_mpSizeQueryAgain) { _mpSizeQueryAgain = false; _queueMpSizeCheck(0) }
                if (revision !== _mpViewportRevision) return
                if (!rect || !rect.width || !rect.height) return
                const newW = rect.width
                const newH = rect.height
                if (Math.abs(newW - deps.containerW.value) < 1 &&
                    Math.abs(newH - deps.containerH.value) < 1) return
                // 尺寸变了：更新容器值 & 重设 canvas 缓冲区
                deps.containerW.value = newW
                deps.containerH.value = newH
                // 旧版 legacy 渲染器（uni.createCanvasContext）的缓冲区由 UniApp 内部管理，
                // 无需也不能通过 .width/.height 修改；仅新 Canvas API 需要手动同步。
                if (nativeCanvas && !_isLegacy) {
                    nativeCanvas.width = newW * _mpDpr
                    nativeCanvas.height = newH * _mpDpr
                }
                // 立即清除旧点击区域，防止命中过时坐标
                layerManager?.clickRegistry.clear()
                deps.recalcLayout()
                scheduleRender()
            })
            .exec()
    }

    function _queueMpSizeCheck(delay: number) {
        const timer = setTimeout(() => {
            const index = _mpSizeTimers.indexOf(timer)
            if (index >= 0) _mpSizeTimers.splice(index, 1)
            _checkMpResize()
        }, delay)
        _mpSizeTimers.push(timer)
    }
    // #endif

    /** 容器变化时显式同步；不在滑动/惯性绘制的每帧跨桥测量。 */
    function refreshViewport(settling = true) {
        if (_destroyed || !renderer) return
        // #ifndef H5
        _mpViewportRevision++
        for (const timer of _mpSizeTimers) clearTimeout(timer)
        _mpSizeTimers.length = 0
        _queueMpSizeCheck(0)
        if (settling) for (const delay of [80, 240, 640]) _queueMpSizeCheck(delay)
        // #endif
        scheduleRender()
    }

    function getLayerOpts() {
        return {
            enableStriped: deps.getEnableStriped(),
            enableHover: deps.getEnableHover(),
            hoveredRowIndex: deps.getHoveredRowIndex(),
            enableColHover: deps.getEnableColHover(),
            hoveredColKey: deps.getHoveredColKey(),
            hoveredLocalX: deps.getHoveredLocalX(),
            hoveredLocalY: deps.getHoveredLocalY(),
            pressedArea: deps.getPressedArea(),
        }
    }

    function doRender() {
        if (_destroyed || !layerManager || !deps.getLayout() || !renderer) return
        // #ifndef H5
        // 拖动的renderNow与数据变化共用提交边界，旧API未完成时不能交叠绘制。
        if (_drawBusy) { _needsRenderAfterDraw = true; return }
        // #endif
        const lo = deps.getLayout()!
        const opts = deps.getMergedOptions()

        // #ifdef H5
        renderer.setTransform(1, 0, 0, 1, 0, 0)
        // #endif
        // #ifndef H5
        // legacy 模式（App 平台 uni.createCanvasContext）：坐标已是逻辑 CSS 像素，
        // hidpi 属性由 UniApp 内部处理，不能再叠加 DPR 缩放，否则内容放大 dpr 倍。
        // 小程序新 Canvas API（nativeCanvas.width = w * dpr 手动设物理缓冲区）：需要 DPR scale。
        renderer.setTransform(_isLegacy ? 1 : _mpDpr, 0, 0, _isLegacy ? 1 : _mpDpr, 0, 0)
        // #endif

        const fixedTop    = deps.getFixedTopRows()
        const fixedBottom = deps.getFixedBottomRows()
        const topH = fixedTop.length * lo.cellHeight
        const botH = fixedBottom.length * lo.cellHeight
        const mainViewW = deps.containerW.value - lo.fixedLeftWidth - lo.fixedRightWidth

        const vRows = computeVisibleRows(deps.getScrollTop(), deps.containerH.value, lo, deps.getData()?.length ?? 0, topH, botH)
        const vCols = computeVisibleCols(deps.getScrollLeft(), mainViewW, lo.mainColOffsets)

        renderer.clearRect(0, 0, deps.containerW.value, deps.containerH.value)
        const drawViewportW = Math.min(deps.containerW.value, lo.totalWidth)
        const drawViewportH = Math.min(deps.containerH.value, lo.totalHeight + topH + botH)

        const context: ILayerDrawContext = {
            layout: lo,
            scroll: { left: deps.getScrollLeft(), top: deps.getScrollTop() },
            viewport: { w: drawViewportW, h: drawViewportH },
            container: { w: deps.containerW.value, h: deps.containerH.value },
            zones: { topH, botH },
            rows: { fixedTop, body: deps.getData() ?? [], fixedBottom },
            virtual: {
                rowStart: vRows?.start ?? 0,
                rowEnd: vRows?.end ?? Math.max(0, (deps.getData()?.length ?? 1) - 1),
                colStart: vCols?.start ?? 0,
                colEnd: vCols?.end ?? Math.max(0, lo.mainColOffsets.length - 2),
            },
            options: opts,
            rowSelect: deps.getRowSelection() ? {
                mode: deps.getRowSelection()!.type ?? 'checkbox',
                selectedKeys: deps.getSelectedRows(),
                total: (deps.getData() ?? []).length,
                columnTitle: deps.getRowSelection()!.columnTitle,
                hideSelectAll: deps.getRowSelection()!.hideSelectAll,
            } : undefined,
            sortState: deps.getSortState?.() ?? undefined,
            clickAreaRegistry: layerManager.clickRegistry,
            treeInfo: deps.getTreeInfo?.(),
        }

        const lo2 = getLayerOpts()
        ;(layerManager.get('body') as BodyLayer | undefined)?.updateOptions(lo2)
        ;(layerManager.get('fixed-left') as FixedLeftLayer | undefined)?.updateOptions(lo2)
        ;(layerManager.get('fixed-right') as FixedRightLayer | undefined)?.updateOptions(lo2)
        ;(layerManager.get('fixed-top') as FixedTopLayer | undefined)?.updateOptions(lo2)
        ;(layerManager.get('fixed-bottom') as FixedBottomLayer | undefined)?.updateOptions(lo2)

        // 同步 overlay 回调（用户可能在运行期动态切换）
        ;(layerManager.get('overlay-body') as OverlayLayer | undefined)?.setCallback(deps.getBodyOverlayDraw?.() ?? null)
        ;(layerManager.get('overlay-fixed-top') as OverlayLayer | undefined)?.setCallback(deps.getFixedTopOverlayDraw?.() ?? null)
        ;(layerManager.get('overlay-fixed-bottom') as OverlayLayer | undefined)?.setCallback(deps.getFixedBottomOverlayDraw?.() ?? null)

        // 同步 loading 状态
        const isLoading = deps.getLoading?.() ?? false
        ;(layerManager.get('loading') as LoadingLayer | undefined)?.setLoading(isLoading, (deps.getData() ?? []).length > 0)

        // 同步空状态（不在加载中且数据为空）
        const isEmpty = !isLoading && (deps.getData() ?? []).length === 0
        ;(layerManager.get('empty') as EmptyLayer | undefined)?.setEmpty(isEmpty)

        // 局部重绘（hover）：仅标脏 body/fixed/selection 层，跳过清屏，减少 Canvas API 调用量
        const isPartial = _isPartialRender
        _isPartialRender = false
        if (isPartial) {
            layerManager.get('body')?.markDirty()
            layerManager.get('fixed-left')?.markDirty()
            layerManager.get('fixed-right')?.markDirty()
            layerManager.get('selection')?.markDirty()
        } else {
            layerManager.markAllDirty()
        }
        // #ifndef H5
        // 通过 onCommit 感知本帧绘制完成，统一串行化帧调度：
        //   legacy（App）  : ctx.draw() 异步，onCommit 在 JSBridge 回调后触发，防止帧重叠白屏。
        //   Canvas2dRenderer（小程序新 API）: commit() 同步 noop，onCommit 立即调用，行为等价。
        _drawBusy = true
        layerManager.render(context, true, isPartial, () => {
            _drawBusy = false
            if (_needsRenderAfterDraw) { _needsRenderAfterDraw = false; scheduleRender() }
        })
        // #endif
        // #ifdef H5
        layerManager.render(context, true, isPartial)
        // #endif
    }

    async function initRenderer() {
        const raw = await platformAdapter.queryCanvas(deps.canvasId, deps.instance?.proxy, deps.getCanvas2d?.())
        if (!raw || _destroyed) return false

        const { containerEl, w, h } = raw
        nativeCanvas = raw.nativeCanvas

        // #ifdef H5
        deps.containerW.value = w
        deps.containerH.value = h
        // #endif
        // #ifndef H5
        _mpDpr = raw.dpr
        // 仅新 Canvas API（小程序 type="2d"）的 node 支持设置物理像素缓冲区；
        // App 平台返回的是桥接代理对象，不支持此操作，跳过。
        if (typeof nativeCanvas.getContext === 'function') {
            nativeCanvas.width = w * _mpDpr
            nativeCanvas.height = h * _mpDpr
        }
        deps.containerW.value = w
        deps.containerH.value = h
        // #endif

        // #ifdef H5
        // willReadFrequently 是浏览器专属选项（优化 getImageData 性能），非 H5 平台不支持，不可传入。
        let h5Context: any = nativeCanvas.getContext('2d', { willReadFrequently: true })
        if (!h5Context) h5Context = nativeCanvas.getContext('2d')
        if (!h5Context) return false
        renderer = createRenderer(h5Context, false)
        // #endif
        // #ifndef H5
        // App 平台：canvas node 代理不暴露 getContext，降级使用旧版 uni.createCanvasContext。
        // 小程序 type="2d"：node.getContext('2d') 正常使用新 Canvas API。
        // willReadFrequently 在微信小程序基础库 3.x+ 同样支持，可消除控制台警告。
        let ctx2d: any
        if (typeof nativeCanvas.getContext === 'function') {
            ctx2d = nativeCanvas.getContext('2d', { willReadFrequently: true })
            if (!ctx2d) ctx2d = nativeCanvas.getContext('2d')
            _isLegacy = false
        } else {
            ctx2d = uni.createCanvasContext(deps.canvasId, deps.instance?.proxy)
            _isLegacy = true
        }
        if (!ctx2d) return false
        renderer = createRenderer(ctx2d, _isLegacy)
        // #endif

        // #ifdef H5
        if (nativeCanvas?.style) {
            nativeCanvas.style.touchAction = 'none'
            nativeCanvas.style.userSelect = 'none'
            nativeCanvas.style.pointerEvents = 'none'
        }
        if (containerEl) {
            const _el = containerEl as any
            _el.style.touchAction = 'none'
            _el.style.userSelect = 'none'
        }
        // #endif

        // #ifdef H5
        if (containerEl) {
            unbindEvents = deps.onBindEvents(containerEl, null) ?? null
        }
        // #endif

        layerManager = new LayerManager(renderer)
        const lo = getLayerOpts()
        layerManager.register(new BodyLayer(lo))
        layerManager.register(new OverlayLayer('body', deps.getBodyOverlayDraw?.()))
        layerManager.register(new FixedTopLayer())
        layerManager.register(new OverlayLayer('fixedTop', deps.getFixedTopOverlayDraw?.()))
        layerManager.register(new StickyHeaderLayer(() => deps.getLayout()?.headerGrid ?? []))
        layerManager.register(new FixedLeftLayer(lo))
        layerManager.register(new FixedRightLayer(lo))
        layerManager.register(new FixedBottomLayer())
        layerManager.register(new OverlayLayer('fixedBottom', deps.getFixedBottomOverlayDraw?.()))
        layerManager.register(new ShadowLayer())
        layerManager.register(new SelectionLayer())
        layerManager.register(new ResizeLayer())
        layerManager.register(new TooltipLayer())
        layerManager.register(new EmptyLayer())
        layerManager.register(new LoadingLayer(scheduleRender))

        deps.recalcLayout()
        scheduleRender()
        refreshViewport(true)
        return true
    }

    function setupResizeObserver(el: HTMLElement | null, onSizeChange: () => void) {
        // #ifdef H5
        _onWindowResize = onSizeChange
        window.addEventListener('resize', _onWindowResize)
        if (el && typeof ResizeObserver !== 'undefined') {
            _resizeObserver = new ResizeObserver(onSizeChange)
            _resizeObserver.observe(el)
        }
        // #endif
    }

    function teardown() {
        _destroyed = true
        // #ifndef H5
        for (const timer of _mpSizeTimers) clearTimeout(timer)
        _mpSizeTimers.length = 0
        // #endif
        unbindEvents?.()
        // #ifdef H5
        if (_onWindowResize) { window.removeEventListener('resize', _onWindowResize); _onWindowResize = null }
        if (_resizeObserver) { _resizeObserver.disconnect(); _resizeObserver = null }
        // #endif
        if (rafId !== null) { platformAdapter.cancelFrame(rafId); rafId = null }
    }

    return { platformAdapter, getLayerManager, scheduleRender, scheduleHoverRender, renderNow: doRender, initRenderer, refreshViewport, setupResizeObserver, teardown }
}
