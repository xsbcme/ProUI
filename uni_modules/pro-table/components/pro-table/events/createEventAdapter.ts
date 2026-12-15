import type { ITableEventAdapter } from './ITableEventAdapter'

// #ifdef H5
import { H5EventAdapter } from './H5EventAdapter'
// #endif
// #ifndef H5
import { MpEventAdapter } from './MpEventAdapter'
// #endif

/**
 * 创建当前平台对应的事件适配器。
 * 调用方无需感知平台，直接使用返回的 ITableEventAdapter 即可。
 */
export function createEventAdapter(): ITableEventAdapter {
  // #ifdef H5
  return new H5EventAdapter()
  // #endif
  // #ifndef H5
  return new MpEventAdapter()
  // #endif
}
