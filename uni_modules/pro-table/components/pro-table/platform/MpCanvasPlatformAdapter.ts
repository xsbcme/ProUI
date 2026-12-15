import type { ICanvasPlatformAdapter, IQueryCanvasResult } from './ICanvasPlatformAdapter'
import { nextTick } from 'vue'

/**
 * MpCanvasPlatformAdapter
 *
 * 小程序端底层 API 适配：
 *   - queryCanvas  : uni.createSelectorQuery().in(instanceProxy) 查询节点
 *   - scheduleFrame: nextTick 模拟帧调度（小程序无 rAF）
 *   - cancelFrame  : 通过 active set 标记取消
 */
export class MpCanvasPlatformAdapter implements ICanvasPlatformAdapter {
  private static _counter = 0
  private static _active = new Set<number>()
  /** 用 setTimeout 调度的帧：handle → timeoutId，供 cancelFrame 取消计时器 */
  private static _timeouts = new Map<number, ReturnType<typeof setTimeout>>()
  /** 用 requestAnimationFrame 调度的帧：handle → rafId，供 cancelFrame 取消 */
  private static _rafHandles = new Map<number, number>()
  /** 上一帧实际触发时刻（ms），降级路径用于限制帧率 */
  private static _lastFrameTime = 0
  /** 目标帧间隔（~60fps），降级路径使用 */
  private static readonly _FRAME_MS = 16

  queryCanvas(canvasId: string, instanceProxy?: any, canvas2d = true): Promise<IQueryCanvasResult | null> {
    const pixelRatio = uni.getSystemInfoSync().pixelRatio || 1
    /**
     * App 平台（及部分小程序）布局异步完成，onMounted + nextTick 后 canvas
     * 可能尚未完成排版，导致 res.width/height 为 0 或 res.node 为 null。
     * 最多重试 MAX_RETRY 次，每次间隔 RETRY_DELAY ms，确保拿到有效节点和尺寸。
     */
    const MAX_RETRY = 8
    const RETRY_DELAY = 80

    const doQuery = (attemptsLeft: number): Promise<IQueryCanvasResult | null> =>
      new Promise((resolve) => {
        uni.createSelectorQuery()
          .in(instanceProxy)
          .select(`#${canvasId}`)
          .fields({ node: canvas2d, size: true }, (res: any) => {
            // Legacy Canvas has no node: renderer uses uni.createCanvasContext.
            const nativeCanvas = canvas2d ? res?.node : {}
            if (!nativeCanvas || !res.width || !res.height) {
              if (attemptsLeft > 0) {
                setTimeout(() => resolve(doQuery(attemptsLeft - 1)), RETRY_DELAY)
              } else {
                resolve(null)
              }
              return
            }
            resolve({
              nativeCanvas,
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

  scheduleFrame(callback: () => void): number {
    const handle = ++MpCanvasPlatformAdapter._counter
    MpCanvasPlatformAdapter._active.add(handle)

    const fire = () => {
      if (!MpCanvasPlatformAdapter._active.has(handle)) return
      MpCanvasPlatformAdapter._active.delete(handle)
      MpCanvasPlatformAdapter._timeouts.delete(handle)
      MpCanvasPlatformAdapter._rafHandles.delete(handle)
      MpCanvasPlatformAdapter._lastFrameTime = Date.now()
      callback()
    }

    // 优先使用 requestAnimationFrame（WeChat 2.7.3+ 支持），与显示刷新同步，
    // 消除 nextTick 时序随机性导致的撕裂感和卡顿，行为对齐 H5 的 rAF 路径。
    if (typeof requestAnimationFrame === 'function') {
      const rHandle = requestAnimationFrame(fire)
      MpCanvasPlatformAdapter._rafHandles.set(handle, rHandle)
      return handle
    }

    // 降级：距上次帧不足 _FRAME_MS 时用 setTimeout 限频，否则 nextTick 尽快执行。
    // 防止 nextTick 无限同步循环（LoadingLayer 动画 / 自动滚动等场景）。
    const elapsed = Date.now() - MpCanvasPlatformAdapter._lastFrameTime
    const delay = MpCanvasPlatformAdapter._FRAME_MS - elapsed
    if (delay > 0) {
      const tid = setTimeout(fire, delay)
      MpCanvasPlatformAdapter._timeouts.set(handle, tid)
    } else {
      nextTick(fire)
    }
    return handle
  }

  cancelFrame(handle: number): void {
    const rHandle = MpCanvasPlatformAdapter._rafHandles.get(handle)
    if (rHandle !== undefined) {
      cancelAnimationFrame(rHandle)
      MpCanvasPlatformAdapter._rafHandles.delete(handle)
    }
    const tid = MpCanvasPlatformAdapter._timeouts.get(handle)
    if (tid !== undefined) {
      clearTimeout(tid)
      MpCanvasPlatformAdapter._timeouts.delete(handle)
    }
    MpCanvasPlatformAdapter._active.delete(handle)
  }
}