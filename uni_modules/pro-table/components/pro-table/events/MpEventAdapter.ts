import type { ITableEventAdapter, IRawEvent, IPointerPoint, IEventHandlers } from './ITableEventAdapter'

/**
 * MpEventAdapter
 * 小程序 / App-vue 端事件适配器。
 *
 * 平台坐标差异：
 *   - 小程序：touch 对象有 x/y，已是相对于事件绑定元素的坐标，直接使用。
 *   - App-vue：touch 对象只有 clientX/Y（视口坐标），需减去 canvas 视口偏移。
 *     偏移量由外部在 initRenderer 后通过 setCanvasOffset() 注入。
 *
 * 其他注意：
 *   - App-vue 中 e.touches 是原生 TouchList（无 .map），需先转为数组。
 *   - touchend 时 e.touches 为空，用 e.changedTouches 兜底。
 */
export class MpEventAdapter implements ITableEventAdapter {

  /** canvas 元素视口偏移，由 AppCanvasPlatformAdapter.getCanvasOffset() 写入 */
  private _canvasLeft = 0
  private _canvasTop  = 0

  /**
   * 注入 canvas 元素的视口偏移（App-vue 专用）。
   * 在 initRenderer 成功后、首次触摸前调用。
   */
  setCanvasOffset(left: number, top: number): void {
    this._canvasLeft = left
    this._canvasTop  = top
  }

  /** 将 TouchList 或普通数组统一转为 Array */
  private static _toArray(list: any): any[] {
    if (!list) return []
    if (Array.isArray(list)) return list
    const arr: any[] = []
    for (let i = 0; i < (list.length ?? 0); i++) arr.push(list[i])
    return arr
  }

  normalizeEvent(e: any, _canvasId: string): IRawEvent | null {
    const rawTouches = MpEventAdapter._toArray(e.touches)
    const rawChanged = MpEventAdapter._toArray(e.changedTouches)

    // 通过首个 touch 点是否有 x 属性来区分平台：
    //   小程序：touch.x / touch.y 存在（运行时归一化为元素内坐标）
    //   App-vue：touch.x / touch.y 不存在，只有 clientX / clientY（视口坐标）
    const firstT = rawTouches[0] ?? rawChanged[0]
    const isMp   = firstT != null && firstT.x !== undefined

    const canvasLeft = this._canvasLeft
    const canvasTop  = this._canvasTop

    const mapTouch = (t: any): IPointerPoint => {
      if (isMp) {
        return {
          x:       t.x ?? 0,
          y:       t.y ?? 0,
          clientX: t.clientX ?? t.x ?? 0,
          clientY: t.clientY ?? t.y ?? 0,
        }
      }
      // App-vue：clientX/Y 减去 canvas 视口偏移 → canvas 内坐标
      const cx = t.clientX ?? 0
      const cy = t.clientY ?? 0
      return { x: cx - canvasLeft, y: cy - canvasTop, clientX: cx, clientY: cy }
    }

    const mappedTouches = rawTouches.map(mapTouch)
    const mappedChanged = rawChanged.length > 0 ? rawChanged.map(mapTouch) : mappedTouches

    return {
      touches:         mappedTouches,
      changedTouches:  mappedChanged,
      nativeEvent:     e,
      isTouch:         true,
      preventDefault:  () => {},
      stopPropagation: () => {},
    }
  }

  /**
   * App / 小程序不支持 JS 侧动态绑定，返回空 unbind 函数。
   * 微信事件直接绑定Canvas；App由pro-scrollbar包装层转发，
   * 处理函数内调用 normalizeEvent 转换后交给业务 handler。
   */
  bindEvents(_canvasEl: any, _handlers: IEventHandlers): () => void {
    return () => {}
  }
}
