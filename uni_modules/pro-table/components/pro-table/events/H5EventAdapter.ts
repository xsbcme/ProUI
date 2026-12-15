import type { ITableEventAdapter, IRawEvent, IPointerPoint, IEventHandlers } from './ITableEventAdapter'

/**
 * H5EventAdapter
 * H5 端事件适配器：监听 mousedown / mousemove / mouseup / touchstart /
 * touchmove / touchend / touchcancel / wheel，用 getBoundingClientRect 将
 * 客户端坐标转换为相对于 canvas 元素左上角的逻辑坐标。
 */
export class H5EventAdapter implements ITableEventAdapter {

  // ─── 坐标转换 ────────────────────────────────────────────────────────────────

  private _toPoints(
    list: Touch[] | MouseEvent[],
    rect: DOMRect
  ): IPointerPoint[] {
    return (list as any[]).map((t) => {
      const clientX: number = t.clientX ?? 0
      const clientY: number = t.clientY ?? 0
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
        clientX,
        clientY,
      }
    })
  }

  private _fromNative(e: TouchEvent | MouseEvent, el: HTMLElement): IRawEvent {
    const rect = el.getBoundingClientRect()
    if ('touches' in e) {
      return {
        touches: this._toPoints(Array.from(e.touches), rect),
        changedTouches: this._toPoints(Array.from(e.changedTouches), rect),
        nativeEvent: e,
        isTouch: true,
        preventDefault: () => e.preventDefault(),
        stopPropagation: () => e.stopPropagation(),
      }
    }
    // MouseEvent：touches / changedTouches 均用单元素数组
    const pt = this._toPoints([e as any], rect)
    return {
      touches: pt,
      changedTouches: pt,
      nativeEvent: e,
      isTouch: false,
      preventDefault: () => e.preventDefault(),
      stopPropagation: () => e.stopPropagation(),
    }
  }

  // ─── ITableEventAdapter ──────────────────────────────────────────────────────

  normalizeEvent(e: TouchEvent | MouseEvent, canvasId: string): IRawEvent | null {
    const el = document.getElementById(canvasId)
    if (!el) return null
    return this._fromNative(e, el)
  }

  bindEvents(canvasEl: HTMLElement, handlers: IEventHandlers): () => void {
    const { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onWheel, onHoverMove, onHoverLeave } = handlers

    const wrap =
      (fn: (e: IRawEvent) => void) =>
      (e: TouchEvent | MouseEvent) => fn(this._fromNative(e, canvasEl))

    // 鼠标拖拽：mousedown 在 canvas，move/up 挂到 window 以支持拖出边界后继续响应
    const onWinMM = (e: MouseEvent) => onPointerMove(this._fromNative(e, canvasEl))
    const onWinMU = (e: MouseEvent) => {
      onPointerUp(this._fromNative(e, canvasEl))
      window.removeEventListener('mousemove', onWinMM)
      window.removeEventListener('mouseup', onWinMU)
    }
    const onMD = (e: MouseEvent) => {
      onPointerDown(this._fromNative(e, canvasEl))
      window.addEventListener('mousemove', onWinMM)
      window.addEventListener('mouseup', onWinMU)
    }

    // touchstart 必须阻止默认行为，否则移动端浏览器会触发双击缩放、focus 缩放等
    const onTS = (e: TouchEvent) => { e.preventDefault(); onPointerDown(this._fromNative(e, canvasEl)) }
    const onTM = wrap(onPointerMove)
    const onTE = wrap(onPointerUp)
    const onTC = wrap(onPointerCancel)

    const onWheelHandler = onWheel
      ? (e: WheelEvent) => { e.preventDefault(); onWheel(e.deltaX, e.deltaY) }
      : undefined

    // 永久绑定在 canvas 上：桌面端鼠标 hover 高亮（无需按键）
    const onCanvasMM = onHoverMove
      ? (e: MouseEvent) => onHoverMove(this._fromNative(e, canvasEl))
      : undefined
    const onCanvasML = onHoverLeave ?? undefined

    canvasEl.addEventListener('mousedown', onMD as EventListener)
    canvasEl.addEventListener('touchstart', onTS as EventListener, { passive: false })
    canvasEl.addEventListener('touchmove', onTM as EventListener, { passive: false })
    canvasEl.addEventListener('touchend', onTE as EventListener)
    canvasEl.addEventListener('touchcancel', onTC as EventListener)
    if (onWheelHandler) {
      canvasEl.addEventListener('wheel', onWheelHandler as EventListener, { passive: false })
    }
    if (onCanvasMM) canvasEl.addEventListener('mousemove', onCanvasMM as EventListener)
    if (onCanvasML) canvasEl.addEventListener('mouseleave', onCanvasML)

    return () => {
      canvasEl.removeEventListener('mousedown', onMD as EventListener)
      canvasEl.removeEventListener('touchstart', onTS as EventListener)
      canvasEl.removeEventListener('touchmove', onTM as EventListener)
      canvasEl.removeEventListener('touchend', onTE as EventListener)
      canvasEl.removeEventListener('touchcancel', onTC as EventListener)
      if (onWheelHandler) {
        canvasEl.removeEventListener('wheel', onWheelHandler as EventListener)
      }
      if (onCanvasMM) canvasEl.removeEventListener('mousemove', onCanvasMM as EventListener)
      if (onCanvasML) canvasEl.removeEventListener('mouseleave', onCanvasML)
      // 清理拖拽残留的 window 监听
      window.removeEventListener('mousemove', onWinMM)
      window.removeEventListener('mouseup', onWinMU)
    }
  }
}