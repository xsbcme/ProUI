import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import { ClickAreaRegistry } from './ClickAreaRegistry'

/**
 * LayerManager — 绘制层调度器。
 *
 * 职责：
 *   1. 维护已注册层的有序列表（按 zIndex 升序）。
 *   2. 每帧调用 render()：清屏 → 进入逻辑坐标系 → 按序调用各层 draw() → 退出 → commit。
 *
 * 坐标约定（render 内部）：
 *   clearRect(0, 0, viewportW, viewportH)     // 屏幕坐标清屏（translate 前）
 *   save()
 *   translate(-scrollLeft, -scrollTop)        // 进入逻辑坐标系
 *     layer.draw(renderer, context)           // 各层用逻辑坐标绘制
 *   restore()                                 // 退出逻辑坐标系
 *   commit()                                  // 提交（旧 API 异步，新 API noop）
 *
 * 固定层（sticky-header / fixed-left / fixed-bottom 等）内部自行做反向 translate
 * 抵消全局偏移，使其在视口中保持固定位置（详见 ITableLayer 注释）。
 *
 * 重要前提：调用 render() 时 renderer 的变换矩阵必须处于初始化状态
 *   （仅含 DPR 缩放，无额外 translate）。视口模式下由组件在调用前重置。
 */
export class LayerManager {
  private _layers: ITableLayer[] = []
  private readonly _renderer: IRenderer

  /** 可点击区域注册表，每帧 render() 前自动清空 */
  readonly clickRegistry = new ClickAreaRegistry()

  constructor(renderer: IRenderer) {
    this._renderer = renderer
  }

  // ─── 层管理 ──────────────────────────────────────────────────────────────────

  /**
   * 注册层；同名层覆盖，注册后保持 zIndex 升序。
   */
  register(layer: ITableLayer): void {
    const idx = this._layers.findIndex(l => l.name === layer.name)
    if (idx >= 0) {
      this._layers[idx] = layer
    } else {
      this._layers.push(layer)
    }
    // 保持 zIndex 升序（注册数量少，线性排序成本可忽略）
    this._layers.sort((a, b) => a.zIndex - b.zIndex)
  }

  /** 移除指定名称的层。 */
  remove(name: string): void {
    this._layers = this._layers.filter(l => l.name !== name)
  }

  /** 获取指定名称的层（用于外部标记脏或修改参数）。 */
  get(name: string): ITableLayer | undefined {
    return this._layers.find(l => l.name === name)
  }

  /** 将所有已注册层标记为脏，下次 render() 时全量重绘。 */
  markAllDirty(): void {
    for (const layer of this._layers) layer.markDirty()
  }

  // ─── 渲染 ────────────────────────────────────────────────────────────────────

  /**
   * 执行一帧渲染。
   *
   * @param context    当帧上下文快照（由组件调用方构建，包含 scrollLeft/Top、虚拟化范围等）
   * @param onlyDirty  为 true 时跳过 isDirty=false 的层（增量重绘优化）；默认 false 全量重绘
   * @param skipClear  为 true 时跳过 clearRect 和 clickRegistry 清空（hover 局部重绘专用）
   * @param onCommit   渲染提交完成后的回调（旧版 API 的 ctx.draw() 是异步的，通过此回调感知完成时机）
   */
  render(context: ILayerDrawContext, onlyDirty = false, skipClear = false, onCommit?: () => void): void {
    const r = this._renderer
    const { scroll, viewport } = context

    // 0. 清空点击区域注册表（各层 draw() 中重新注册）；局部重绘时保留旧区域以维持点击命中
    if (!skipClear) this.clickRegistry.clear()

    // 1. 清屏（屏幕坐标，在 translate 前执行）；局部重绘时跳过，由各层覆盖绘制即可
    if (!skipClear) r.clearRect(0, 0, viewport.w, viewport.h)

    // 2. 进入逻辑坐标系（表格左上角为原点）
    r.save()
    r.translate(-scroll.left, -scroll.top)

    // 3. 按 zIndex 升序依次绘制各层
    for (const layer of this._layers) {
      if (onlyDirty && !layer.isDirty) continue
      try {
        layer.draw(r, context)
      } catch (e) {
        console.error(`[pro-table] LayerManager: layer "${layer.name}" draw error:`, e)
      }
      layer.isDirty = false
    }

    // 4. 退出逻辑坐标系
    r.restore()

    // 5. 提交：新 API 同步 noop；旧 API 异步 draw()
    r.commit(onCommit)
  }
}
