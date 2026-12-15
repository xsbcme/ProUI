/**
 * ITableEventAdapter — 与平台无关的事件接口。
 *
 * 实现类：
 *   H5EventAdapter  — H5（mouse + touch + wheel）
 *   MpEventAdapter  — 小程序（touch.x/y 直接使用）
 */

/** 标准化指针坐标，坐标原点为 canvas 元素左上角。 */
export interface IPointerPoint {
  /** 相对于 canvas 元素左上角的 X 坐标（逻辑像素） */
  x: number
  /** 相对于 canvas 元素左上角的 Y 坐标（逻辑像素） */
  y: number
  /** 相对于视口的 X 坐标（用于列 resize 等需要全局坐标的场景） */
  clientX: number
  /** 相对于视口的 Y 坐标 */
  clientY: number
}

/** 平台无关的原始事件封装。 */
export interface IRawEvent {
  /** 当前所有接触点（touchmove / mousemove 使用） */
  touches: IPointerPoint[]
  /** 本次事件变化的接触点（touchend / touchcancel 使用） */
  changedTouches: IPointerPoint[]
  /** 原始平台事件，需要时透传（如调用 preventDefault） */
  nativeEvent?: any
  /** true = 触摸事件；false = 鼠标事件。用于区分 hover 清除时机。 */
  isTouch: boolean
  preventDefault(): void
  stopPropagation(): void
}

/** 事件处理器集合，由组件实现并传给 bindEvents。 */
export interface IEventHandlers {
  onPointerDown(e: IRawEvent): void
  onPointerMove(e: IRawEvent): void
  onPointerUp(e: IRawEvent): void
  onPointerCancel(e: IRawEvent): void
  /** H5 鼠标滚轮；小程序不触发，可不实现。 */
  onWheel?(deltaX: number, deltaY: number): void
  /** H5 专属：无按键时的 mousemove，用于桌面端 hover 高亮跟随鼠标。 */
  onHoverMove?(e: IRawEvent): void
  /** H5 专属：鼠标离开 canvas 区域时清除 hover 高亮。 */
  onHoverLeave?(): void
}

/**
 * 平台事件适配器接口。
 * normalizeEvent：将平台原生事件转换为 IRawEvent（坐标归一化到 canvas 左上角）。
 * bindEvents：向 canvas 宿主元素动态绑定监听；返回 unbind 函数供 onUnmounted 调用。
 */
export interface ITableEventAdapter {
  /**
   * 将平台原生 touch/mouse 事件归一化。
   * @param e         平台原始事件对象
   * @param canvasId  canvas 元素 id（用于计算相对坐标）
   * @returns         标准化事件；元素未找到时返回 null
   */
  normalizeEvent(e: any, canvasId: string): IRawEvent | null

  /**
   * 向指定元素动态绑定事件监听。
   * 小程序端不支持动态绑定，此方法为接口占位，实现为 noop，返回空 unbind 函数。
   * @returns unbind 函数，组件 onUnmounted 时调用以移除监听
   */
  bindEvents(canvasEl: HTMLElement | any, handlers: IEventHandlers): () => void
}
