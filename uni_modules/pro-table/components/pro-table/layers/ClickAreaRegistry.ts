/**
 * layers/ClickAreaRegistry.ts
 * 通用可点击区域注册表——跨层统一管理 canvas 上的交互热区。
 *
 * 生命周期：
 *   1. 每帧绘制前 LayerManager.render() 调用 clear() 清空
 *   2. 各层 draw() 期间通过 register() 注册热区（屏幕坐标）
 *   3. 点击事件时调用 hitTest(screenX, screenY) 查询命中
 *
 * 坐标约定：
 *   所有 screenX/Y 均为 canvas 元素左上角为原点的逻辑像素坐标
 *   （已除 DPR，与指针事件坐标一致）。
 *   各层在 register() 前自行将绘制坐标转换为屏幕坐标。
 *
 * 命中优先级：
 *   后注册（高 zIndex 层）的区域优先命中，因为 LayerManager 按 zIndex 升序绘制。
 */
import type { RowData } from '../types'

export interface ClickArea {
  /** 热区左上角屏幕 X */
  screenX: number
  /** 热区左上角屏幕 Y */
  screenY: number
  /** 热区宽度 */
  width: number
  /** 热区高度 */
  height: number
  /** 区域标识（在同一单元格内唯一） */
  key: string
  /** 所属单元格标识：`${colKey}:${rowIndex}` */
  cellKey: string
  /** 点击回调 */
  onClick: (row: RowData, rowIndex: number) => void
  /** 关联的行数据 */
  row: RowData
  /** 关联的行索引 */
  rowIndex: number
}

export class ClickAreaRegistry {
  private _areas: ClickArea[] = []

  /** 清空所有已注册区域（每帧绘制前调用） */
  clear(): void { this._areas.length = 0 }

  /** 注册一个可点击区域 */
  register(area: ClickArea): void { this._areas.push(area) }

  /**
   * 命中检测：返回包含 (screenX, screenY) 的最高优先级区域，未命中返回 null。
   * 反向遍历以保证后注册（高 zIndex）的区域优先。
   */
  hitTest(screenX: number, screenY: number): ClickArea | null {
    for (let i = this._areas.length - 1; i >= 0; i--) {
      const a = this._areas[i]
      if (screenX >= a.screenX && screenX <= a.screenX + a.width &&
          screenY >= a.screenY && screenY <= a.screenY + a.height) {
        return a
      }
    }
    return null
  }
}
