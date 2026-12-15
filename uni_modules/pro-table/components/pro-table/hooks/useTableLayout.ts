/**
 * hooks/useTableLayout.ts
 * 表格布局计算：列分组、行高预计算、rowOffsets 前缀和。
 * 纯函数，无响应式副作用。
 */
import type { ColumnNode, HeaderCellMeta, TableLayout, IColumnGroup, ResolvedOptions, RowData } from '../types'
// ─── 表头树工具────────────────────────────────────────────────────────────────

function getDepth(nodes: ColumnNode[]): number {
  let max = 1
  for (const n of nodes) {
    if (n.children?.length) max = Math.max(max, 1 + getDepth(n.children))
  }
  return max
}

/**
 * 将列树展开为HeaderCellMeta[] 网格（每个单元含 row/col/rowSpan/colSpan）。
 * 父列的fixed 属性向下继承。
 */
export function buildHeaderMeta(nodes: ColumnNode[]): {
  headerGrid: HeaderCellMeta[]
  leafColumns: ColumnNode[]
  headerRows: number
} {
  const headerRows = getDepth(nodes)
  const leafColumns: ColumnNode[] = []
  const headerGrid: HeaderCellMeta[] = []
  let colIndex = 0

  function dfs(node: ColumnNode, row: number, inheritedFixed?: 'left' | 'right'): number {
    const fixed = node.fixed ?? inheritedFixed
    const resolved = { ...node, fixed }
    if (!node.children?.length) {
      leafColumns.push(resolved)
      headerGrid.push({
        title: node.title,
        row,
        col: colIndex,
        rowSpan: headerRows - row,
        colSpan: 1,
        align: node.headerAlign ?? 'center',
        fixed,
        colNode: resolved,
      })
      colIndex++
      return 1
    }
    const startCol = colIndex
    let colSpan = 0
    for (const child of node.children) colSpan += dfs(child, row + 1, fixed)
    headerGrid.push({
      title: node.title,
      row,
      col: startCol,
      rowSpan: 1,
      colSpan,
      align: node.headerAlign ?? 'center',
      fixed,
      colNode: resolved,
    })
    return colSpan
  }

  for (const n of nodes) dfs(n, 0)
  return { headerGrid, leafColumns, headerRows }
}

// ─── 文字溢出辅助 ──────────────────────────────────────────────────────────────

/** 估算单字符渲染宽度（CJK≈fontSize，ASCII≈fontSize*0.55）*/
export function estimateCharWidth(ch: string, fontSize: number): number {
  const code = ch.charCodeAt(0)
  if (
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0xff00 && code <= 0xffef) ||
    (code >= 0x3000 && code <= 0x303f)
  )
    return fontSize
  return fontSize * 0.55
}

/** 截断文字并添加省略号，使渲染宽度不超过maxWidth */
export function truncateWithEllipsis(text: string, maxWidth: number, fontSize: number): string {
  const ELLIPSIS = '...'
  const eW = ELLIPSIS.length * estimateCharWidth('.', fontSize)
  let w = 0
  let result = ''
  for (const ch of text) {
    const cw = estimateCharWidth(ch, fontSize)
    if (w + cw + eW > maxWidth) return result + ELLIPSIS
    result += ch
    w += cw
  }
  return result
}

/** 按字符折行，返回各行文字数组；maxLines=0 表示不限行数。超出 maxLines 时末行添加省略号。 */
export function wrapTextLines(text: string, maxWidth: number, fontSize: number, maxLines = 0): string[] {
  if (!text) return ['']
  if (maxWidth <= 0) return [text]  // 列宽为 0 时不折行，防止每字符一行
  const lines: string[] = []
  let line = ''
  let lineW = 0
  for (const ch of text) {
    const cw = estimateCharWidth(ch, fontSize)
    if (lineW + cw > maxWidth && line.length > 0) {
      lines.push(line)
      if (maxLines > 0 && lines.length >= maxLines) {
        // 超出限制：末行加省略号后返回
        lines[lines.length - 1] = truncateWithEllipsis(lines[lines.length - 1] + ch, maxWidth, fontSize)
        return lines
      }
      line = ch
      lineW = cw
    } else {
      line += ch
      lineW += cw
    }
  }
  if (line.length > 0) lines.push(line)
  return lines.length > 0 ? lines : ['']
}

// ─── 行高预计算────────────────────────────────────────────────────────────────

function computeRowHeights(
  cols: ColumnNode[],
  data: RowData[],
  cellHeight: number,
  fontSize: number,
  paddingX: number,
  paddingY: number,
  getColWidth: (col: ColumnNode) => number,
  rowHeightOverrides: Record<number, number> = {}
): { rowHeights: number[]; rowOffsets: number[] } {
  const lineTextH = Math.ceil(fontSize * 1.5) // 单行文字高度（含行间距，不含 padding）
  const wrapCols = cols.filter(c => c.cellOverflow === 'wrap')
  const rowHeights: number[] = new Array(data.length).fill(cellHeight)
  if (wrapCols.length > 0) {
    // 只在布局输入变化时计算；不能仅按数组引用/列宽缓存，原位编辑和字号变化也会改变行高。
    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      let maxH = cellHeight
      for (const col of wrapCols) {
        const val = row[col.key]
        if (val == null) continue
        const nLines = wrapTextLines(
          String(val),
          getColWidth(col) - paddingX * 2,
          fontSize,
          col.maxLines ?? 0
        ).length
        // 行高 = 上下 padding + nLines × 单行文字高度（padding 只计一次）
        const h = paddingY * 2 + nLines * lineTextH
        if (h > maxH) maxH = h
      }
      rowHeights[i] = maxH
    }
  }
  // 应用用户拖拽行高覆盖（优先级高于内容自适应高度）
  for (const [key, h] of Object.entries(rowHeightOverrides)) {
    const i = Number(key)
    if (i >= 0 && i < rowHeights.length && h > 0) rowHeights[i] = h
  }
  const rowOffsets: number[] = new Array(data.length + 1)
  rowOffsets[0] = 0
  for (let i = 0; i < data.length; i++) rowOffsets[i + 1] = rowOffsets[i] + rowHeights[i]
  return { rowHeights, rowOffsets }
}

// ─── 主函数────────────────────────────────────────────────────────────────────

/**
 * 计算完整表格布局。
 * @param columns          完整列配置（含选择列等注入列）
 * @param data             表体数据
 * @param opts             已合并默认值的选项
 * @param colWidthOverrides  列宽覆盖映射（resize 拖动后记录）
 * @param containerWidth    容器可见宽度（CSS px）；>0 时未设宽度的列平分剩余空间
 * @param rowHeightOverrides 行高覆盖映射（resize 拖动后记录）
 */
export function computeTableLayout(
  columns: ColumnNode[],
  data: RowData[],
  opts: ResolvedOptions,
  cellHeight: number,
  headerRowHeight: number,
  colWidthOverrides: Record<string, number> = {},
  containerWidth = 0,
  rowHeightOverrides: Record<number, number> = {}
): TableLayout {
  const { headerGrid, leafColumns, headerRows } = buildHeaderMeta(columns)

  // 应用列宽覆盖（不修改 props.columns 引用）
  // colWidthOverrides 仅写入Map，不 mutate 列对象，避免重复调用，flex 判断失效
  const effectiveW = new Map<string, number>()
  for (const col of leafColumns) {
    if (colWidthOverrides[col.key] != null) effectiveW.set(col.key, colWidthOverrides[col.key])
  }

  // 未指定宽度（col.width == null 且无 override）的列为 flex 列，自动分配宽度。
  //   - 优先填充剩余空间（每列等分），stretch 效果
  //   - 若剩余空间不足，保证每列至少 col.minWidth（默认80px），内容可见，超出产生横向滚动条
  const flexCols = leafColumns.filter(c => c.width == null && !effectiveW.has(c.key))
  if (flexCols.length > 0) {
    const fixedSum = leafColumns.reduce((s, c) => s + (effectiveW.get(c.key) ?? c.width ?? 0), 0)
    const remaining = containerWidth > 0 ? containerWidth - fixedSum : 0
    let available = remaining
    let pending = [...flexCols]
    // 先固定达到最小/最大约束的列，剩余空间再均分，避免可容纳时仍溢出。
    // 保留CSS px的小数精度，不累计floor导致的右侧空隙。
    while (pending.length) {
      const shared = available / pending.length
      const belowMin = pending.filter(col => shared < (col.minWidth ?? 80))
      const constrained = belowMin.length ? belowMin : pending.filter(col => shared > (col.maxWidth ?? Infinity))
      if (!constrained.length) {
        for (const col of pending) effectiveW.set(col.key, shared)
        break
      }
      for (const col of constrained) {
        const width = Math.max(col.minWidth ?? 80, Math.min(col.maxWidth ?? Infinity, shared))
        effectiveW.set(col.key, width)
        available -= width
      }
      pending = pending.filter(col => !effectiveW.has(col.key))
    }
  }

  // 取有效列宽（override > flex计算 > col.width > fallback 80）
  const getW = (col: ColumnNode) => effectiveW.get(col.key) ?? col.width ?? 80

  const colWidths = leafColumns.map(getW)
  const totalWidth = colWidths.reduce((a, b) => a + b, 0)
  const headerHeight = headerRows * headerRowHeight
  const { rowHeights, rowOffsets } = computeRowHeights(
    leafColumns,
    data,
    cellHeight,
    opts.fontSize,
    opts.paddingX,
    opts.paddingY,
    getW,
    rowHeightOverrides
  )
  const bodyHeight = rowOffsets[data.length]
  const totalHeight = headerHeight + bodyHeight

  // 列分组
  const fixedLeftCols = leafColumns.filter(c => c.fixed === 'left')
  const fixedRightCols = leafColumns.filter(c => c.fixed === 'right')
  const mainCols = leafColumns.filter(c => !c.fixed)

  const fixedLeftWidth = fixedLeftCols.reduce((s, c) => s + getW(c), 0)
  const fixedRightWidth = fixedRightCols.reduce((s, c) => s + getW(c), 0)

  const toGroup = (cols: ColumnNode[]): IColumnGroup[] =>
    cols.map(col => ({ col, width: getW(col) }))

  const cols: TableLayout['cols'] = {
    fixedLeft: toGroup(fixedLeftCols),
    main: toGroup(mainCols),
    fixedRight: toGroup(fixedRightCols),
  }

  const fixedLeftMaxLeafRow = headerGrid
    .filter(c => c.fixed === 'left' && c.row + c.rowSpan === headerRows)
    .reduce((max, c) => Math.max(max, c.row), 0)
  const fixedRightMaxLeafRow = headerGrid
    .filter(c => c.fixed === 'right' && c.row + c.rowSpan === headerRows)
    .reduce((max, c) => Math.max(max, c.row), 0)
  const fixedLeftShadowY = fixedLeftMaxLeafRow * headerRowHeight
  const fixedRightShadowY = fixedRightMaxLeafRow * headerRowHeight

  // 主区列宽前缀和，供 computeVisibleCols 二分查找复用，避免每帧重建
  const mainColOffsets = new Array<number>(mainCols.length + 1)
  mainColOffsets[0] = 0
  for (let j = 0; j < mainCols.length; j++) mainColOffsets[j + 1] = mainColOffsets[j] + getW(mainCols[j])

  // 全量叶列宽度前缀和（fixedLeft → main → fixedRight），供 StickyHeaderLayer 直接复用，避免每帧重建
  const leafColOffsets = new Array<number>(leafColumns.length + 1)
  leafColOffsets[0] = 0
  for (let j = 0; j < leafColumns.length; j++) leafColOffsets[j + 1] = leafColOffsets[j] + colWidths[j]

  // 主区是否存在任意 span 函数（布尔缓存，避免各层每帧 Array.some）
  const hasSpan = mainCols.some(c => typeof c.span === 'function')

  // LayerDrawHelper 复用缓存：按 fixed 分组后的列数组、列偏移和 key→索引 Map。
  // 每次布局重算时只建一次，帧内 LayerDrawHelper 构造直接引用，消除每帧 O(N) 分配。
  const layerCols: IColumnGroup[] = [...cols.fixedLeft, ...cols.main, ...cols.fixedRight]
  const layerColOffsets = new Array<number>(layerCols.length + 1)
  layerColOffsets[0] = 0
  for (let j = 0; j < layerCols.length; j++) layerColOffsets[j + 1] = layerColOffsets[j] + layerCols[j].width
  const layerColKeyMap = new Map<string, number>(layerCols.map((g, i) => [g.col.key, i]))

  return {
    headerHeight,
    bodyHeight,
    totalWidth,
    totalHeight,
    headerRows,
    headerRowHeight,
    cellHeight,
    fixedLeftWidth,
    fixedRightWidth,
    fixedLeftShadowY,
    fixedRightShadowY,
    leafColumns,
    colWidths,
    rowHeights,
    rowOffsets,
    cols,
    headerGrid,
    mainColOffsets,
    leafColOffsets,
    hasSpan,
    layerCols,
    layerColOffsets,
    layerColKeyMap,
  }
}

// ─── 坐标辅助 ─────────────────────────────────────────────────────────────────

/**
 * 从逻辑 Y 坐标通过 rowOffsets 二分查找行索引。
 * y 已包含headerHeight 偏移（即 canvas 逻辑坐标）。
 * 未命中（在表头区或超出范围）时返回-1。
 */
export function rowIndexFromY(y: number, layout: TableLayout): number {
  const bodyY = y - layout.headerHeight
  if (bodyY < 0 || layout.rowHeights.length === 0) return -1
  const n = layout.rowHeights.length
  let lo = 0
  let hi = n - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (layout.rowOffsets[mid] <= bodyY) lo = mid
    else hi = mid - 1
  }
  return bodyY < layout.rowOffsets[lo + 1] ? lo : -1
}

/**
 * 从逻辑 X 坐标查找列索引（含leafColumns 中）。
 * 未命中时返回 -1。
 */
export function colIndexFromX(x: number, layout: TableLayout): number {
  let cumX = 0
  for (let j = 0; j < layout.colWidths.length; j++) {
    cumX += layout.colWidths[j]
    if (x < cumX) return j
  }
  return -1
}

/**
 * 获取单元格文字绘制坐标。
 */
export function getCellTextPosition(
  x: number,
  y: number,
  w: number,
  h: number,
  align: 'left' | 'center' | 'right',
  paddingX: number
): { textX: number; textY: number } {
  let textX: number
  if (align === 'left') textX = x + paddingX
  else if (align === 'right') textX = x + w - paddingX
  else textX = x + w / 2
  return { textX, textY: y + h / 2 }
}
