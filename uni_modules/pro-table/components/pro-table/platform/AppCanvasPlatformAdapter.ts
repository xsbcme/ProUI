import type { ICanvasPlatformAdapter, IQueryCanvasResult } from './ICanvasPlatformAdapter'
import { nextTick } from 'vue'

/**
 * AppCanvasPlatformAdapter
 *
 * App-vue (Android / iOS WebView) 端底层 API 适配：
 *
 * 与小程序 MpCanvasPlatformAdapter 的差异：
 *   1. canvas 节点不暴露 getContext，使用 uni.createCanvasContext (legacy) 绘制，
 *      queryCanvas 无需查 node，只查 size + rect。
 *   2. touch 事件的 touch.x / touch.y 在 App 端不存在，坐标只有视口坐标
 *      clientX / clientY，需要减去 canvas 元素的视口偏移才能得到 canvas 内坐标。
 *      本类在 queryCanvas 时缓存 canvas 的视口位置，供事件适配器调用。
 */
export class AppCanvasPlatformAdapter implements ICanvasPlatformAdapter {
  private static _counter = 0
  private static _active = new Set<number>()
  private static _timeouts = new Map<number, ReturnType<typeof setTimeout>>()
  /** 用 requestAnimationFrame 调度的帧：handle → rafId，供 cancelFrame 取消 */
  private static _rafHandles = new Map<number, number>()
  private static _lastFrameTime = 0
  private static readonly _FRAME_MS = 16

  /** canvas 元素左上角相对于视口的坐标，由 queryCanvas 写入 */
  private _canvasLeft = 0
  private _canvasTop = 0

  queryCanvas(canvasId: string, instanceProxy?: any): Promise<IQueryCanvasResult | null> {
    const pixelRatio = uni.getSystemInfoSync().pixelRatio || 1
    /**
     * App 布局异步，onMounted + nextTick 后 canvas 排版可能未完成。
     * 最多重试 MAX_RETRY 次，每次间隔 RETRY_DELAY ms。
     */
    const MAX_RETRY = 8
    const RETRY_DELAY = 80

    const doQuery = (attemptsLeft: number): Promise<IQueryCanvasResult | null> =>
      new Promise((resolve) => {
        uni.createSelectorQuery()
          .in(instanceProxy)
          .select(`#${canvasId}`)
          // rect: true 同时获取 left/top，用于 touch 坐标换算
          .fields({ size: true, rect: true }, (res: any) => {
            if (!res || !res.width || !res.height) {
              if (attemptsLeft > 0) {
                setTimeout(() => resolve(doQuery(attemptsLeft - 1)), RETRY_DELAY)
              } else {
                resolve(null)
              }
              return
            }
            this._canvasLeft = res.left ?? 0
            this._canvasTop  = res.top  ?? 0
            resolve({
              // App 使用 uni.createCanvasContext (legacy)，不需要 node.getContext。
              // 返回空对象占位，useRenderer 检测到 typeof .getContext !== 'function' 后
              // 自动选择 legacy 渲染器。
              nativeCanvas: {} as any,
              containerEl: null,
              w: res.width,
              h: res.height,
              dpr: pixelRatio,
            })
          })
          .exec()
      })

    return doQuery(MAX_RETRY)
  }

  /**
   * 返回 canvas 元素的视口偏移（left / top），供事件适配器将
   * touch.clientX/Y 换算为 canvas 内相对坐标。
   * queryCanvas 成功后即可调用；初始值为 (0, 0)。
   */
  getCanvasOffset(): { left: number; top: number } {
    return { left: this._canvasLeft, top: this._canvasTop }
  }

  /**
   * 当 canvas 容器尺寸变化时（例如横竖屏切换），外部可调用此方法更新缓存偏移。
   */
  updateCanvasOffset(left: number, top: number): void {
    this._canvasLeft = left
    this._canvasTop  = top
  }

  scheduleFrame(callback: () => void): number {
    const handle = ++AppCanvasPlatformAdapter._counter
    AppCanvasPlatformAdapter._active.add(handle)

    const fire = () => {
      if (!AppCanvasPlatformAdapter._active.has(handle)) return
      AppCanvasPlatformAdapter._active.delete(handle)
      AppCanvasPlatformAdapter._timeouts.delete(handle)
      AppCanvasPlatformAdapter._rafHandles.delete(handle)
      AppCanvasPlatformAdapter._lastFrameTime = Date.now()
      callback()
    }

    // App 运行在 WebView，requestAnimationFrame 完整可用，优先 vsync 对齐。
    if (typeof requestAnimationFrame === 'function') {
      const rHandle = requestAnimationFrame(fire)
      AppCanvasPlatformAdapter._rafHandles.set(handle, rHandle)
      return handle
    }

    const elapsed = Date.now() - AppCanvasPlatformAdapter._lastFrameTime
    const delay   = AppCanvasPlatformAdapter._FRAME_MS - elapsed
    if (delay > 0) {
      const tid = setTimeout(fire, delay)
      AppCanvasPlatformAdapter._timeouts.set(handle, tid)
    } else {
      nextTick(fire)
    }
    return handle
  }

  cancelFrame(handle: number): void {
    const rHandle = AppCanvasPlatformAdapter._rafHandles.get(handle)
    if (rHandle !== undefined) {
      cancelAnimationFrame(rHandle)
      AppCanvasPlatformAdapter._rafHandles.delete(handle)
    }
    const tid = AppCanvasPlatformAdapter._timeouts.get(handle)
    if (tid !== undefined) {
      clearTimeout(tid)
      AppCanvasPlatformAdapter._timeouts.delete(handle)
    }
    AppCanvasPlatformAdapter._active.delete(handle)
  }
}