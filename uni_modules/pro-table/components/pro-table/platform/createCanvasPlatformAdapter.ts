import type { ICanvasPlatformAdapter } from './ICanvasPlatformAdapter'
// #ifdef H5
import { H5CanvasPlatformAdapter } from './H5CanvasPlatformAdapter'
// #endif
// #ifdef APP-PLUS
import { AppCanvasPlatformAdapter } from './AppCanvasPlatformAdapter'
// #endif
// #ifndef H5||APP-PLUS
import { MpCanvasPlatformAdapter } from './MpCanvasPlatformAdapter'
// #endif

/**
 * 工厂函数：根据编译目标返回对应平台的适配器实例。
 * 调用方只依赖 ICanvasPlatformAdapter 接口，不感知平台细节。
 *
 * H5      → H5CanvasPlatformAdapter  (getElementById / ResizeObserver / rAF)
 * APP-PLUS → AppCanvasPlatformAdapter (uni.createCanvasContext / rect 查询 / nextTick)
 * MP      → MpCanvasPlatformAdapter  (createSelectorQuery node / nextTick)
 */
export function createCanvasPlatformAdapter(): ICanvasPlatformAdapter {
  // #ifdef H5
  return new H5CanvasPlatformAdapter()
  // #endif
  // #ifdef APP-PLUS
  return new AppCanvasPlatformAdapter()
  // #endif
  // #ifndef H5||APP-PLUS
  return new MpCanvasPlatformAdapter()
  // #endif
}

export type { ICanvasPlatformAdapter }
