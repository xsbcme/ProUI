/**
 * platform/ICanvasPlatformAdapter.ts
 *
 * 与平台无关的底层 Canvas API 适配器接口。
 * 只抽象平台差异，不包含业务逻辑（buffer 初始化、DPR scale、renderer 创建等由调用方完成）。
 *
 * 实现类：
 *   H5CanvasPlatformAdapter  — H5（getElementById / ResizeObserver / rAF）
 *   MpCanvasPlatformAdapter  — 小程序（uni.createSelectorQuery / nextTick；无 ResizeObserver）
 *
 * 抹平以下平台差异：
 *   1. Canvas 节点查询
 *   2. 容器 CSS 尺寸监听（不支持的平台实现为 noop）
 *   3. 帧调度（requestAnimationFrame vs nextTick）
 */

/**
 * 平台无关的原生 canvas 节点最小接口。
 * H5：HTMLCanvasElement；小程序：来自 uni.createSelectorQuery 的 canvasNode。
 */
export interface INativeCanvas {
  width: number
  height: number
  getContext(type: '2d'): any
}

/** queryCanvas 成功时的返回值 */
export interface IQueryCanvasResult {
  /** 原生 canvas 节点，供调用方设置 buffer 尺寸（width/height）并获取 ctx */
  nativeCanvas: INativeCanvas
  /** 可供 observeElementSize 监听的容器元素（H5 为 uni-canvas wrapper；小程序为 null） */
  containerEl: any
  /** 初始 CSS 像素宽度 */
  w: number
  /** 初始 CSS 像素高度 */
  h: number
  /** 设备像素比（devicePixelRatio）。H5 来自 window.devicePixelRatio；MP 来自 systemInfo.pixelRatio */
  dpr: number
}

export interface ICanvasPlatformAdapter {
  /**
   * 查询 canvas 节点，返回原始节点、容器元素及初始 CSS 尺寸/DPR。
   * 不初始化 buffer，不创建 renderer —— 调用方自行完成这些步骤。
   * @param canvasId      canvas 元素 id
   * @param instanceProxy 组件实例 proxy（小程序 createSelectorQuery().in() 需要）
   * @returns 查询结果；节点不存在或尺寸为 0 时返回 null
   */
  queryCanvas(canvasId: string, instanceProxy?: any, canvas2d?: boolean): Promise<IQueryCanvasResult | null>

  /**
   * 调度下一帧渲染回调。
   * H5：requestAnimationFrame；小程序：nextTick 模拟。
   * @returns 调度 handle，可传给 cancelFrame 取消
   */
  scheduleFrame(callback: () => void): number

  /**
   * 取消已调度的帧。
   * 不支持取消的平台实现为 noop。
   */
  cancelFrame(handle: number): void
}
