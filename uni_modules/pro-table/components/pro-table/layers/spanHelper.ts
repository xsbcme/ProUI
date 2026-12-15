/**
 * layers/spanHelper.ts
 * 单元格合并（colspan / rowspan）辅助，供所有层通用。
 *
 * 约束：
 *   - colspan 限定在同一固定区（fixedLeft / main / fixedRight）内，不支持跨区合并。
 *   - body 行 rowspan：支持虚拟滚动，向前扫描最多 ROWSPAN_LOOKAHEAD 行感知跨越上边界的合并格。
 *   - 固定行（fixedTop / fixedBottom）rowspan：同方向固定行之间可合并，不与 body 行合并。
 */
import type { IColumnGroup, RowData } from '../types'

/** 解析后的单元格合并尺寸 */
export interface ResolvedSpan {
  colspan: number
  rowspan: number
}

/** 部分可见的 rowspan（起始行在 renderStart 之前，但延伸到视口内） */
export interface PartialSpanInfo {
  /** 原始行数据索引（从该行读取 data） */
  srcRowIdx: number
  /** 列索引（在传入 cols 数组中的下标） */
  colIdx: number
  colspan: number
  rowspan: number
}

const ROWSPAN_LOOKAHEAD = 32

/**
 * Body 区行列合并掩码。
 *
 * 构造时向前扫描最多 ROWSPAN_LOOKAHEAD 行，确保跨越 renderStart 的 rowspan 也被感知。
 * 超出 renderEnd + ROWSPAN_LOOKAHEAD 的行不扫描，以避免大数据量下的性能问题。
 */
export class BodySpanMask {
  private _masked = new Map<number, Set<number>>()           // rowIdx -> Set<colIdx>
  private _spans  = new Map<number, Map<number, ResolvedSpan>>() // rowIdx -> colIdx -> span
  private _partials: PartialSpanInfo[] = []

  constructor(
    rows: RowData[],
    cols: IColumnGroup[],
    renderStart: number,
    renderEnd: number,
  ) {
    const scanStart = Math.max(0, renderStart - ROWSPAN_LOOKAHEAD)
    const scanEnd   = Math.min(rows.length - 1, renderEnd + ROWSPAN_LOOKAHEAD)

    for (let ri = scanStart; ri <= scanEnd; ri++) {
      let ci = 0
      while (ci < cols.length) {
        if (this._masked.get(ri)?.has(ci)) { ci++; continue }

        const { col } = cols[ci]
        const raw = col.span?.(rows[ri], ri)
        const cs = Math.max(1, Math.min(raw?.colspan ?? 1, cols.length - ci))
        const rs = Math.max(1, raw?.rowspan ?? 1)

        // 记录该格的 span 信息
        let rowMap = this._spans.get(ri)
        if (!rowMap) { rowMap = new Map(); this._spans.set(ri, rowMap) }
        rowMap.set(ci, { colspan: cs, rowspan: rs })

        // 标记被覆盖的格
        for (let dr = 0; dr < rs; dr++) {
          for (let dc = 0; dc < cs; dc++) {
            if (dr === 0 && dc === 0) continue
            this._maskCell(ri + dr, ci + dc)
          }
        }
        ci += cs
      }
    }

    // 找出「部分可见」的 rowspan：起始行 < renderStart 但延伸至 renderStart 以内
    for (const [ri, rowMap] of this._spans) {
      if (ri >= renderStart) continue
      for (const [ci, span] of rowMap) {
        if (ri + span.rowspan - 1 >= renderStart) {
          this._partials.push({
            srcRowIdx: ri,
            colIdx: ci,
            colspan: span.colspan,
            rowspan: span.rowspan,
          })
        }
      }
    }
  }

  private _maskCell(r: number, c: number) {
    let s = this._masked.get(r)
    if (!s) { s = new Set(); this._masked.set(r, s) }
    s.add(c)
  }

  /** 该格是否被其他格的 span 覆盖（不应绘制内容） */
  isMasked(rowIdx: number, colIdx: number): boolean {
    return this._masked.get(rowIdx)?.has(colIdx) ?? false
  }

  /** 获取该格的 span 信息；若该格无 span 或为掩盖格则返回 {1,1} */
  getSpan(rowIdx: number, colIdx: number): ResolvedSpan {
    return this._spans.get(rowIdx)?.get(colIdx) ?? { colspan: 1, rowspan: 1 }
  }

  /**
   * 如果 (rowIdx, colIdx) 被另一格的 span 覆盖，返回源格坐标及其 span 信息；
   * 如果该格本身就是源格（有 span），也返回自身；
   * 否则返回 null（普通 1×1 格）。
   */
  resolveSpanOrigin(rowIdx: number, colIdx: number): { srcRow: number; srcCol: number; colspan: number; rowspan: number } | null {
    // 自身就是 span 源格
    const own = this._spans.get(rowIdx)?.get(colIdx)
    if (own && (own.colspan > 1 || own.rowspan > 1)) {
      return { srcRow: rowIdx, srcCol: colIdx, colspan: own.colspan, rowspan: own.rowspan }
    }
    // 被掩盖：向上、向左搜索来源
    if (!this.isMasked(rowIdx, colIdx)) return null
    for (const [ri, rowMap] of this._spans) {
      for (const [ci, span] of rowMap) {
        if (ri <= rowIdx && rowIdx < ri + span.rowspan && ci <= colIdx && colIdx < ci + span.colspan) {
          return { srcRow: ri, srcCol: ci, colspan: span.colspan, rowspan: span.rowspan }
        }
      }
    }
    return null
  }

  /** 跨越 renderStart 上边界的部分 rowspan，调用方需额外绘制 */
  get partialSpans(): readonly PartialSpanInfo[] { return this._partials }

  /**
   * 计算指定行的 hover 高亮行范围（考虑 rowspan 跨越）。
   *
   * - 若 hovIdx 是某 rowspan 的源格，范围向下延伸到 span 末行。
   * - 若 hovIdx 被某 rowspan 覆盖（masked），范围从 span 源行延伸到末行。
   * - 无 span 时等同于 { topRow: hovIdx, botRow: hovIdx }。
   *
   * 时间复杂度 O(已扫描 span 数量)，每帧调用一次，可接受。
   */
  getHoverRowRange(hovIdx: number, dataLen: number): { topRow: number; botRow: number } {
    let topRow = hovIdx
    let botRow = hovIdx
    for (const [srcRow, rowMap] of this._spans) {
      for (const [, span] of rowMap) {
        if (span.rowspan <= 1) continue
        const endRow = srcRow + span.rowspan - 1
        // 该 span 覆盖了 hovIdx 行
        if (srcRow <= hovIdx && endRow >= hovIdx) {
          if (srcRow < topRow) topRow = srcRow
          if (endRow > botRow) botRow = endRow
        }
      }
    }
    botRow = Math.min(botRow, dataLen - 1)
    return { topRow, botRow }
  }
}

// ─── 辅助：列偏移量前缀和 ─────────────────────────────────────────────────────

/**
 * 计算列宽前缀和数组。
 * `colOffsets[j]` = 前 j 列的宽度之和；`colOffsets[cols.length]` = 总宽。
 */
export function buildColOffsets(cols: IColumnGroup[]): number[] {
  const offsets = [0]
  for (const { width } of cols) offsets.push(offsets[offsets.length - 1] + width)
  return offsets
}

// ─── 固定行（单行）colspan 掩码 ───────────────────────────────────────────────

/**
 * 构建单行的 colspan 掩码，用于 FixedTopLayer / FixedBottomLayer。
 * 固定行没有 rowspan，只有 colspan，且 colspan 限制在同一传入 cols 区内。
 *
 * @param cols  当前区域的列组（fixedLeft / main / fixedRight 之一）
 * @param spans 来自 FixedRowDef.spans 的合并配置（可选）
 */
export function buildRowColspanMask(
  cols: IColumnGroup[],
  spans?: Record<string, { colspan?: number; rowspan?: number }>,
): {
  isMasked(colIdx: number): boolean
  getColspan(colIdx: number): number
} {
  if (!spans) {
    return { isMasked: () => false, getColspan: () => 1 }
  }
  const masked   = new Set<number>()
  const colspans = new Map<number, number>()
  let ci = 0
  while (ci < cols.length) {
    if (masked.has(ci)) { ci++; continue }
    const { col } = cols[ci]
    const cs = Math.max(1, Math.min(spans[col.key]?.colspan ?? 1, cols.length - ci))
    colspans.set(ci, cs)
    for (let dc = 1; dc < cs; dc++) masked.add(ci + dc)
    ci += cs
  }
  return {
    isMasked:    (ci) => masked.has(ci),
    getColspan:  (ci) => colspans.get(ci) ?? 1,
  }
}

// ─── 固定行（多行）colspan + rowspan 掩码 ─────────────────────────────────────

/**
 * 构建固定行区（FixedTopLayer / FixedBottomLayer）的二维合并掩码。
 * 同时支持 colspan（同区横向）和 rowspan（固定行间纵向）。
 *
 * @param fixedRows 同方向的固定行数组（全 top 或全 bottom）
 * @param cols      该区域的列组（fixedLeft / main / fixedRight 之一）
 */
export function buildFixedSpanMask(
  fixedRows: { spans?: Record<string, { colspan?: number; rowspan?: number }> }[],
  cols: IColumnGroup[],
): {
  isMasked(rowIdx: number, colIdx: number): boolean
  getSpan(rowIdx: number, colIdx: number): { colspan: number; rowspan: number }
  hasAnySpan: boolean
} {
  if (cols.length === 0 || fixedRows.length === 0) {
    return { isMasked: () => false, getSpan: () => ({ colspan: 1, rowspan: 1 }), hasAnySpan: false }
  }

  const masked = new Map<number, Set<number>>()
  const spans  = new Map<number, Map<number, { colspan: number; rowspan: number }>>()
  let hasAnySpan = false

  const maskCell = (ri: number, ci: number) => {
    let s = masked.get(ri)
    if (!s) { s = new Set(); masked.set(ri, s) }
    s.add(ci)
  }

  for (let ri = 0; ri < fixedRows.length; ri++) {
    let ci = 0
    while (ci < cols.length) {
      if (masked.get(ri)?.has(ci)) { ci++; continue }
      const colKey  = cols[ci].col.key
      const rawSpan = fixedRows[ri].spans?.[colKey]
      const cs = Math.max(1, Math.min(rawSpan?.colspan ?? 1, cols.length - ci))
      const rs = Math.max(1, Math.min(rawSpan?.rowspan ?? 1, fixedRows.length - ri))

      let rowMap = spans.get(ri)
      if (!rowMap) { rowMap = new Map(); spans.set(ri, rowMap) }
      rowMap.set(ci, { colspan: cs, rowspan: rs })
      if (cs > 1 || rs > 1) hasAnySpan = true

      for (let dr = 0; dr < rs; dr++) {
        for (let dc = 0; dc < cs; dc++) {
          if (dr === 0 && dc === 0) continue
          maskCell(ri + dr, ci + dc)
        }
      }
      ci += cs
    }
  }

  return {
    isMasked: (ri, ci) => masked.get(ri)?.has(ci) ?? false,
    getSpan:  (ri, ci) => spans.get(ri)?.get(ci) ?? { colspan: 1, rowspan: 1 },
    hasAnySpan,
  }
}

// ─── 全局列索引的 Span 解析器（供选区使用）────────────────────────────────────

/**
 * 跨 fixedLeft / main / fixedRight 三区的全局 span 解析器。
 *
 * 选区使用 leafColumns 的全局索引（0 ~ N-1），而 BodySpanMask 以单区列索引为准，
 * 本类将全局索引映射到对应区域的局部索引，再委托给各区的 BodySpanMask。
 */
export class GlobalSpanResolver {
  private _masks: { mask: BodySpanMask; globalStart: number; count: number }[] = []

  constructor(
    rows: RowData[],
    colsFixedLeft: IColumnGroup[],
    colsMain: IColumnGroup[],
    colsFixedRight: IColumnGroup[],
    renderStart: number,
    renderEnd: number,
  ) {
    const regions: { cols: IColumnGroup[]; globalStart: number }[] = [
      { cols: colsFixedLeft,  globalStart: 0 },
      { cols: colsMain,       globalStart: colsFixedLeft.length },
      { cols: colsFixedRight, globalStart: colsFixedLeft.length + colsMain.length },
    ]
    for (const { cols, globalStart } of regions) {
      if (cols.length === 0) continue
      this._masks.push({
        mask: new BodySpanMask(rows, cols, renderStart, renderEnd),
        globalStart,
        count: cols.length,
      })
    }
  }

  /**
   * 将全局列索引 (rowIdx, globalColIdx) 解析到 span 源格。
   * 返回全局坐标的源格 + span 尺寸；若无 span 则返回 null。
   */
  resolveOrigin(rowIdx: number, globalColIdx: number): { srcRow: number; srcCol: number; colspan: number; rowspan: number } | null {
    for (const { mask, globalStart, count } of this._masks) {
      const local = globalColIdx - globalStart
      if (local >= 0 && local < count) {
        const r = mask.resolveSpanOrigin(rowIdx, local)
        if (!r) return null
        return { srcRow: r.srcRow, srcCol: r.srcCol + globalStart, colspan: r.colspan, rowspan: r.rowspan }
      }
    }
    return null
  }

  /**
   * 获取 (rowIdx, globalColIdx) 处的 span 信息（1×1 则 {1,1}）。
   */
  getSpan(rowIdx: number, globalColIdx: number): ResolvedSpan {
    for (const { mask, globalStart, count } of this._masks) {
      const local = globalColIdx - globalStart
      if (local >= 0 && local < count) return mask.getSpan(rowIdx, local)
    }
    return { colspan: 1, rowspan: 1 }
  }

  /**
   * 将选区范围扩展到覆盖所有与之相交的合并单元格。
   * 反复迭代直到范围不再增长。
   */
  expandSelectionRange(startRow: number, endRow: number, startCol: number, endCol: number):
    { startRow: number; endRow: number; startCol: number; endCol: number } {
    let r0 = Math.min(startRow, endRow)
    let r1 = Math.max(startRow, endRow)
    let c0 = Math.min(startCol, endCol)
    let c1 = Math.max(startCol, endCol)
    let changed = true
    while (changed) {
      changed = false
      for (let ri = r0; ri <= r1; ri++) {
        for (let ci = c0; ci <= c1; ci++) {
          const o = this.resolveOrigin(ri, ci)
          if (!o) continue
          const nr0 = o.srcRow
          const nr1 = o.srcRow + o.rowspan - 1
          const nc0 = o.srcCol
          const nc1 = o.srcCol + o.colspan - 1
          if (nr0 < r0) { r0 = nr0; changed = true }
          if (nr1 > r1) { r1 = nr1; changed = true }
          if (nc0 < c0) { c0 = nc0; changed = true }
          if (nc1 > c1) { c1 = nc1; changed = true }
        }
      }
    }
    // 保持原始方向
    if (startRow <= endRow) return { startRow: r0, endRow: r1, startCol: c0, endCol: c1 }
    return { startRow: r1, endRow: r0, startCol: c0, endCol: c1 }
  }
}
