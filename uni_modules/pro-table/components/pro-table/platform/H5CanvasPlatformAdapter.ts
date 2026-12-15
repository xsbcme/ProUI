import type { ICanvasPlatformAdapter, IQueryCanvasResult } from './ICanvasPlatformAdapter'

/**
 * H5CanvasPlatformAdapter
 *
 * H5 端底层 API 适配：
 *   - queryCanvas  : getElementById + rAF + getBoundingClientRect
 *   - scheduleFrame: requestAnimationFrame
 *   - cancelFrame  : cancelAnimationFrame
 */
export class H5CanvasPlatformAdapter implements ICanvasPlatformAdapter {

  queryCanvas(canvasId: string, _instanceProxy?: any): Promise<IQueryCanvasResult | null> {
    return new Promise((resolve) => {
      // H5 下 <canvas type="2d"> 被 uniapp 渲染为 <uni-canvas id="…"><canvas/></uni-canvas>
      // 取外层 wrapper 测量 CSS 尺寸，取内层 <canvas> 作为原生节点
      const wrapperEl = document.getElementById(canvasId)
      if (!wrapperEl) { resolve(null); return }

      requestAnimationFrame(() => {
        const rect = wrapperEl.getBoundingClientRect()
        if (!rect.width || !rect.height) { resolve(null); return }

        // 兼容无 wrapper 的原生 canvas 和有 uni-canvas wrapper 两种情况
        const nativeCanvas = (
          wrapperEl.tagName.toLowerCase() === 'canvas'
            ? wrapperEl
            : wrapperEl.querySelector('canvas')
        ) as HTMLCanvasElement | null
        if (!nativeCanvas) { resolve(null); return }

        resolve({
          nativeCanvas,
          containerEl: wrapperEl,
          w: rect.width,
          h: rect.height,
          dpr: window.devicePixelRatio || 1,
        })
      })
    })
  }

  scheduleFrame(callback: () => void): number {
    return requestAnimationFrame(callback)
  }

  cancelFrame(handle: number): void {
    cancelAnimationFrame(handle)
  }
}
