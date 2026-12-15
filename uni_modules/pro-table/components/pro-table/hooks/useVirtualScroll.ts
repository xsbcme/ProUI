import type { TableLayout } from '../types'

/**
 * useVirtualScroll（v2）— 纯函数版虚拟滚动范围计算。
 *
 * 与 v1 的区别：
 *   v1 维护 visRowStart / visRowEnd 等响应式 ref，
 *      跨帧比对范围变化来决定是否触发重绘（视口模式下因每帧必绘而失效）。
 *   v2 改为无副作用的纯函数，每帧由 LayerManager.render() 调用方
 *      直接计算并注入 ILayerDrawContext，不再持有状态。
 *
 * 虚拟滚动的唯一作用：缩小各层 draw() 内部的行/列迭代范围，降低绘制工作量。
 * "是否重绘"由 scroll 事件触发，与虚拟范围计算无关。
 */

const ROW_OVERSCAN = 3
const COL_OVERSCAN = 2

/**
 * 虚拟滚动激活的最小行/列数。
 * 低于此值时跳过二分查找直接全量绘制，避免极小数据集的无效计算。
 * 这是内部性能常量，不对外暴露。
 */
const ROW_VIRTUAL_THRESHOLD = 30
const COL_VIRTUAL_THRESHOLD = 10

/** computeVisibleRows / computeVisibleCols 的返回范围 */
export interface VisibleRange {
  start: number
  end: number
}

/**
 * 计算当前可见行范围（含 ROW_OVERSCAN 缓冲行）。
 *
 * @param scrollTop          scroll-view 纵向滚动量
 * @param viewportH          可视区总高度（含表头、固定行）
 * @param layout             表格布局（rowOffsets / headerHeight）
 * @param dataLen            表体数据总行数
 * @param fixedTopHeight    顶部固定行占用的高度（默认 0）
 * @param fixedBottomHeight 底部固定行占用的高度（默认 0）
 * @returns 可见行范围；行数低于内部阈值时返回 null（调用方应渲染 [0, dataLen-1]）
 */
export function computeVisibleRows(
  scrollTop: number,
  viewportH: number,
  layout: TableLayout,
  dataLen: number,
  fixedTopHeight = 0,
  fixedBottomHeight = 0
): VisibleRange | null {
  if (viewportH <= 0 || dataLen <= ROW_VIRTUAL_THRESHOLD) return null

  const { headerHeight, rowOffsets } = layout
  const bodyViewH = viewportH - fixedTopHeight - fixedBottomHeight - headerHeight
  if (bodyViewH <= 0) return null

  // scrollTop 是 scroll-view 的滚动量（以表头顶部为原点），
  // rowOffsets 是 body 坐标（不含表头），需减 headerHeight 转换到同一坐标系。
  const bodyScrollTop = Math.max(0, scrollTop - headerHeight)

  // 二分查找：最后一个 rowOffsets[i] <= bodyScrollTop（可见起始行）
  let lo = 0
  let hi = dataLen - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (rowOffsets[mid] <= bodyScrollTop) lo = mid; else hi = mid - 1
  }
  const rawStart = lo

  // 二分查找：最后一个 rowOffsets[i] < bodyScrollTop + bodyViewH（可见结束行）
  lo = rawStart
  hi = dataLen - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (rowOffsets[mid] < bodyScrollTop + bodyViewH) lo = mid; else hi = mid - 1
  }
  const rawEnd = lo

  return {
    start: Math.max(0, rawStart - ROW_OVERSCAN),
    end: Math.min(dataLen - 1, rawEnd + ROW_OVERSCAN),
  }
}

/**
 * 计算主区（非固定列）当前可见列范围（含 COL_OVERSCAN 缓冲列）。
 *
 * @param scrollLeft      横向滚动量
 * @param mainViewW       主区可视宽度（viewportW - fixedLeftWidth - fixedRightWidth）
 * @param mainColOffsets  主区列宽前缀和（来自 TableLayout.mainColOffsets），长度 = colCount + 1
 * @returns 可见列范围；列数低于内部阈值时返回 null（调用方应渲染 [0, colCount-1]）
 */
export function computeVisibleCols(
  scrollLeft: number,
  mainViewW: number,
  mainColOffsets: number[]
): VisibleRange | null {
  const colCount = mainColOffsets.length - 1
  if (mainViewW <= 0 || colCount <= COL_VIRTUAL_THRESHOLD) return null

  // 二分查找 rawStart：第一个偏移右边缘超过 scrollLeft 的列（即第一个可见列）
  let lo = 0, hi = colCount
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (mainColOffsets[mid + 1] <= scrollLeft) lo = mid + 1
    else hi = mid
  }
  const rawStart = Math.min(lo, colCount - 1)

  // 二分查找 rawEnd：最后一个左边缘小于等于视口右边界的列
  lo = rawStart; hi = colCount - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (mainColOffsets[mid] <= scrollLeft + mainViewW) lo = mid
    else hi = mid - 1
  }
  const rawEnd = lo

  return {
    start: Math.max(0, rawStart - COL_OVERSCAN),
    end: Math.min(colCount - 1, rawEnd + COL_OVERSCAN),
  }
}
