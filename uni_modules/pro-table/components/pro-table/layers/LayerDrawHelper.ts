/**
 * layers/LayerDrawHelper.ts
 * 基于 layout + renderer 的高层绘制辅助工具。
 *
 * 提供两类能力：
 *   1. 坐标查询（纯计算）： getColIndexByKey / getCellRect / getCellCenter / getCellRadius / getRowHeight
 *   2. 绘制原语（封装 renderer 调用，自动抗平 H5 / 小程序差异）：
 *      基础几何： drawCircle / drawRoundRect / drawPolyline / drawSmoothLine / drawArea
 *      辅助线：   drawHLine / drawVLine
 *      文字：     drawText
 *      单元格便捷： drawCellBg / drawCellCircle / drawCellText / drawCellBadge
 *
 * 通过 `DrawRegion` 适配 body / fixedTop / fixedBottom 三个区域不同的坐标体系。
 * LayerManager 各层和 OverlayLayer 回调均可使用。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ILayerDrawContext, IColumnGroup } from './ITableLayer'
import type { CellRect, CircleOptions, DrawTextOptions, ILayerDrawHelper, ResolvedOptions } from '../types'
import { drawCirclePrimitive, roundRectPath } from '../utils'

export type DrawRegion = 'body' | 'fixedTop' | 'fixedBottom'

// CellRect 和 DrawTextOptions 均从 types.ts 导入，此处仅做再导出供内部其他层使用
export type { CellRect, DrawTextOptions }

/**
 * 构造一个 LayerDrawHelper 实例。
 *
 * @param renderer  平台无关的 2D 渲染器
 * @param context   当帧 ILayerDrawContext 快照
 * @param region    绘制区域
 */
export class LayerDrawHelper implements ILayerDrawHelper {
  private readonly _r: IRenderer
  private readonly _ctx: ILayerDrawContext
  private readonly _region: DrawRegion
  private readonly _cols: IColumnGroup[]
  private readonly _colOffsets: number[]
  private readonly _baseX: number
  private readonly _baseY: number
  private readonly _rowCount: number
  private readonly _options: ResolvedOptions
  /** 列 key → 索引 Map，O(1) 查找，替代 Array.findIndex */
  private readonly _keyToColIdx: Map<string, number>
  /** body 区域当前可见行范围（含 overscan），非 body 区域为全量行 */
  private readonly _visRowStart: number
  private readonly _visRowEnd: number
  /** fixedLeft 列数，用于判断合并索引所属区域 */
  private readonly _fixedLeftCount: number
  /** main 区列数，用于判断合并索引是否进入 fixedRight */
  private readonly _mainColCount: number
  /** 主区当前可见列范围（含 overscan），为 main 内相对索引；固定列不受限 */
  private readonly _visColStart: number
  private readonly _visColEnd: number
  /** 可见行像素上边界（第一可见行顶部，含 overscan），用于原始坐标 draw* 方法裁剪 */
  private readonly _visY1: number
  /** 可见行像素下边界（最后可见行底部，含 overscan），用于原始坐标 draw* 方法裁剪 */
  private readonly _visY2: number
  /** 可见主区列像素左边界，fixedLeft 区域不受此约束 */
  private readonly _visMainX1: number
  /** 可见主区列像素右边界，fixedRight 区域不受此约束 */
  private readonly _visMainX2: number
  /** 主区局部像素左边界（fixedLeft 右边 = main 左边），构造时预算避免 _isInVisibleRange 每次重算 */
  private readonly _mainAreaX1: number
  /** 主区局部像素右边界（main 右边 = fixedRight 左边），构造时预算 */
  private readonly _mainAreaX2: number

  constructor(renderer: IRenderer, context: ILayerDrawContext, region: DrawRegion) {
    this._r = renderer
    this._ctx = context
    this._region = region
    this._options = context.options

    // 直接引用布局预算缓存（列变化时才重建，帧内不重建）——消除 buildColOffsets + new Map 的 O(N) 每帧分配
    this._cols = context.layout.layerCols
    this._colOffsets = context.layout.layerColOffsets
    this._keyToColIdx = context.layout.layerColKeyMap

    // 固定列计数（用于区分 fixedLeft / main / fixedRight 索引区间）
    const { fixedLeft, main } = context.layout.cols

    // 基准 Y 和行数
    const { headerHeight } = context.layout
    const { topH, botH } = context.zones
    switch (region) {
      case 'body':
        this._baseY = headerHeight + topH
        this._rowCount = context.rows.body.length
        break
      case 'fixedTop':
        this._baseY = headerHeight
        this._rowCount = context.rows.fixedTop.length
        break
      case 'fixedBottom':
        this._baseY = context.viewport.h - botH
        this._rowCount = context.rows.fixedBottom.length
        break
    }
    this._baseX = 0

    // 可见行范围：body 取虚拟化窗口，fixedTop/fixedBottom 全量
    if (region === 'body') {
      this._visRowStart = context.virtual.rowStart
      this._visRowEnd = context.virtual.rowEnd
    } else {
      this._visRowStart = 0
      this._visRowEnd = Math.max(0, this._rowCount - 1)
    }

    // 可见列范围：主区取虚拟化窗口（main 内相对索引），固定列恒可见
    this._fixedLeftCount = fixedLeft.length
    this._mainColCount = main.length
    this._visColStart = context.virtual.colStart
    this._visColEnd = context.virtual.colEnd

    // 可见行像素边界（用于原始坐标 draw* 方法的快速裁剪）
    const { rowOffsets, cellHeight } = context.layout
    if (region === 'body') {
      this._visY1 = this._baseY + (rowOffsets[this._visRowStart] ?? this._visRowStart * cellHeight)
      const endIdx = this._visRowEnd + 1
      this._visY2 = this._baseY + (rowOffsets[endIdx] ?? endIdx * cellHeight)
    } else {
      this._visY1 = this._baseY
      this._visY2 = this._baseY + this._rowCount * cellHeight
    }

    // 可见主区列像素边界（fixedLeft/fixedRight 区域不受约束）
    const flCount = this._fixedLeftCount
    this._visMainX1 = this._baseX + (this._colOffsets[flCount + this._visColStart] ?? 0)
    this._visMainX2 = this._baseX + (this._colOffsets[flCount + this._visColEnd + 1] ?? this._colOffsets[flCount + this._mainColCount] ?? 0)

    // 主区局部边界（在 _isInVisibleRange 中判断元素是否完全在主区，预算避免每次重算）
    this._mainAreaX1 = this._baseX + (this._colOffsets[flCount] ?? 0)
    this._mainAreaX2 = this._baseX + (this._colOffsets[flCount + this._mainColCount] ?? 0)
  }

  // ─── 坐标查询 ──────────────────────────────────────────────────────────────

  /** 按 key 查找列在合并 leafColumns 中的索引，O(1)，未找到返回 -1 */
  getColIndexByKey(key: string): number {
    return this._keyToColIdx.get(key) ?? -1
  }

  /**
   * 当前可见行范围（body 区含 overscan，fixedTop/fixedBottom 为全量行）。
   * 可用于在 Overlay 回调中手动限制循环范围，减少 JS 侧的迭代开销。
   */
  get visibleRowRange(): { readonly start: number; readonly end: number } {
    return { start: this._visRowStart, end: this._visRowEnd }
  }

  /**
   * 判断指定行是否在当前可见行范围内（含 overscan 缓冲行）。
   * drawCellBg / drawCellCircle / drawCellText / drawCellBadge 内部自动调用，无需手动判断。
   */
  isRowVisible(rowIndex: number): boolean {
    return rowIndex >= this._visRowStart && rowIndex <= this._visRowEnd
  }

  /**
   * 当前可见列范围：主区为虚拟化窗口（含 overscan），固定列恒返回 true。
   * start/end 为合并叶列数组（fixedLeft → main → fixedRight）的绝对索引。
   */
  get visibleColRange(): { readonly start: number; readonly end: number } {
    return {
      start: this._fixedLeftCount + this._visColStart,
      end: this._fixedLeftCount + this._visColEnd,
    }
  }

  /**
   * 判断指定列（合并叶列绝对索引）是否在当前可见范围内。
   * 固定左列 / 固定右列始终可见；主区列受虚拟化窗口约束。
   * drawCellBg / drawCellCircle / drawCellText / drawCellBadge 内部自动调用，无需手动判断。
   */
  isColVisible(colIndex: number): boolean {
    if (colIndex < 0 || colIndex >= this._cols.length) return false
    if (colIndex < this._fixedLeftCount) return true           // fixedLeft 恒可见
    const mainRel = colIndex - this._fixedLeftCount
    if (mainRel >= this._mainColCount) return true             // fixedRight 恒可见
    return mainRel >= this._visColStart && mainRel <= this._visColEnd
  }

  /** 获取单元格矩形（逻辑坐标） */
  getCellRect(colIndex: number, rowIndex: number): CellRect {
    if (colIndex < 0 || colIndex >= this._cols.length) return { x: 0, y: 0, w: 0, h: 0 }

    const x = this._baseX + this._colOffsets[colIndex]
    const w = this._cols[colIndex].width
    const { h, y: cellY } = this._getRowYH(rowIndex)
    return { x, y: cellY, w, h }
  }

  /** 获取单元格中心点坐标 */
  getCellCenter(colIndex: number, rowIndex: number): { x: number; y: number } {
    const rect = this.getCellRect(colIndex, rowIndex)
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }
  }

  /** 获取单元格内切圆半径 */
  getCellRadius(colIndex: number): number {
    if (colIndex < 0 || colIndex >= this._cols.length) return 0
    const w = this._cols[colIndex].width
    const h = this._region === 'body' ? this._ctx.layout.cellHeight : this._ctx.layout.cellHeight
    return Math.min(w, h) / 2 - 3
  }

  // ─── 绘制原语 ──────────────────────────────────────────────────────────────

  /**
   * 圆形绘制的唯一入口。
   * - opts.text / opts.textColor：居中文字标注
   * - opts.strokeColor / opts.strokeWidth：描边环（适合趋势折线数据点）
   */
  drawCircle(x: number, y: number, r: number, color: string, opts?: CircleOptions): void {
    if (!this._isInVisibleRange(x - r, y - r, r * 2, r * 2)) return
    drawCirclePrimitive(this._r, x, y, r, color, opts, this._options.fontSize)
  }

  /** 绘制折线连线 */
  drawPolyline(points: Array<{ x: number; y: number }>, color: string, lineWidth = 1): void {
    if (points.length < 2) return
    // 行列双向裁剪：将头尾在可见范围外的点剪掉，尾端各保留 1 个边界点以保证连线绝对屏的入口正确
    const pts = this._trimPoints(points, 1)
    if (pts.length < 2) return
    const renderer = this._r
    renderer.save()
    renderer.setStrokeStyle(color)
    renderer.setLineWidth(lineWidth)
    renderer.beginPath()
    renderer.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) {
      renderer.lineTo(pts[i].x, pts[i].y)
    }
    renderer.stroke()
    renderer.restore()
  }

  /** 填充指定单元格的背景色（自动跳过不在可见行列范围内的单元格） */
  drawCellBg(colIndex: number, rowIndex: number, color: string): void {
    if (this._region === 'body' && !this.isRowVisible(rowIndex)) return
    if (!this.isColVisible(colIndex)) return
    const rect = this.getCellRect(colIndex, rowIndex)
    if (rect.w <= 0 || rect.h <= 0) return
    this._r.setFillStyle(color)
    this._r.fillRect(rect.x, rect.y, rect.w, rect.h)
  }

  /** 在指定位置绘制文字（坐标对应 opts.align / opts.baseline 决定的锚点） */
  drawText(text: string, x: number, y: number, opts?: DrawTextOptions): void {
    const fs = opts?.fontSize ?? this._options.fontSize
    // 行列双向可见性检测，与其他 draw* 方法保持一致：
    //   Y 轴：排除可见行像素窗口外的文字；
    //   X 轴：以 text.length × fontSize 作为文字宽度的严格保守上界
    //         （CJK ≈ 1× fontSize/char，ASCII ≈ 0.55×，取 1× 确保无漏判）
    //         复用 _isInVisibleRange，仅对完全位于主区内且超出可见列窗口的文字跳过，
    //         固定列区域恒允许；canvas clip 保障像素级正确性。
    if (!this._isInVisibleRange(x - text.length * fs, y - fs, text.length * fs * 2, fs * 2)) return
    const renderer = this._r
    renderer.setFillStyle(opts?.color ?? this._options.textColor)
    renderer.setFontSize(opts?.fontSize ?? this._options.fontSize)
    renderer.setTextAlign(opts?.align ?? 'center')
    renderer.setTextBaseline(opts?.baseline ?? 'middle')
    renderer.fillText(text, x, y)
  }


  /**
   * 绘制圆角矩形（背景填充 + 可选描边）。
   * 使用 arc 路径模拟，兼容所有平台（不依赖原生 roundRect API）。
   * @param radius 圆角半径，自动 clamp 到 min(w, h) / 2
   */
  drawRoundRect(x: number, y: number, w: number, h: number, radius: number, fillColor: string, strokeColor?: string, lineWidth = 1): void {
    if (!this._isInVisibleRange(x, y, w, h)) return
    const r = this._r
    r.save()
    roundRectPath(r, x, y, w, h, radius)
    if (fillColor) {
      r.setFillStyle(fillColor)
      r.fill()
    }
    if (strokeColor) {
      r.setStrokeStyle(strokeColor)
      r.setLineWidth(lineWidth)
      r.stroke()
    }
    r.restore()
  }

  /**
   * 绘制平滑曲线（Catmull-Rom 样条转 cubic Bezier）。
   * 曲线经过所有控制点，适合趋势图折线的平滑化处理。
   *
   * 算法：对于相邻点 P0…P3，控制点为：
   *   cp1 = P1 + (P2 - P0) / 6
   *   cp2 = P2 - (P3 - P1) / 6
   */
  drawSmoothLine(points: Array<{ x: number; y: number }>, color: string, lineWidth = 1.5): void {
    if (points.length < 2) return
    // 行列双向裁剪：保留可见窗口外 ±1 个控制点，Catmull-Rom 切线计算仓需前后各 1 个点
    // 这将 bezierCurveTo JSBridge 调用量从 O(全量行/列数) 降至 O(可见行/列数)，App 平台帧性能显著提升
    const pts = this._trimPoints(points, 1)
    if (pts.length < 2) return
    const r = this._r
    r.save()
    r.setStrokeStyle(color)
    r.setLineWidth(lineWidth)
    r.setLineCap('round')
    r.setLineJoin('round')
    r.beginPath()
    r.moveTo(pts[0].x, pts[0].y)
    if (pts.length === 2) {
      r.lineTo(pts[1].x, pts[1].y)
    } else {
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(i - 1, 0)]
        const p1 = pts[i]
        const p2 = pts[i + 1]
        const p3 = pts[Math.min(i + 2, pts.length - 1)]
        const cp1x = p1.x + (p2.x - p0.x) / 6
        const cp1y = p1.y + (p2.y - p0.y) / 6
        const cp2x = p2.x - (p3.x - p1.x) / 6
        const cp2y = p2.y - (p3.y - p1.y) / 6
        r.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y)
      }
    }
    r.stroke()
    r.restore()
  }

  /**
   * 绘制折线下方的填充区域（面积图）。
   * 使用直线段路径，若需平滑上边界请叠加 drawSmoothLine。
   * @param baseY 填充基准 Y 坐标（通常为底部边界的 Y 值）
   * @param alpha 透明度，默认 0.2
   */
  drawArea(points: Array<{ x: number; y: number }>, baseY: number, fillColor: string, alpha = 0.2): void {
    if (points.length < 2) return
    // 行列双向裁剪：同 drawPolyline，尾端保留 1 个边界点，可见区外的面积不发送 API
    const pts = this._trimPoints(points, 1)
    if (pts.length < 2) return
    const r = this._r
    r.save()
    r.setGlobalAlpha(alpha)
    r.setFillStyle(fillColor)
    r.beginPath()
    r.moveTo(pts[0].x, baseY)
    r.lineTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) {
      r.lineTo(pts[i].x, pts[i].y)
    }
    r.lineTo(pts[pts.length - 1].x, baseY)
    r.closePath()
    r.fill()
    r.restore()
  }

  // ─── 新增：辅助线 ─────────────────────────────────────────────────────────────

  /**
   * 绘制水平辅助线（可虚线）。
   * @param x1   起点 x
   * @param x2   终点 x
   * @param y    Y 坐标
   * @param dash 虚线间隔（如 [4, 4]），不传则实线
   */
  drawHLine(x1: number, x2: number, y: number, color: string, lineWidth = 1, dash?: number[]): void {
    if (!this._isInVisibleRange(Math.min(x1, x2), y - lineWidth / 2, Math.abs(x2 - x1), lineWidth)) return
    const r = this._r
    r.save()
    r.setStrokeStyle(color)
    r.setLineWidth(lineWidth)
    if (dash?.length) r.setLineDash(dash)
    r.beginPath()
    r.moveTo(x1, y)
    r.lineTo(x2, y)
    r.stroke()
    if (dash?.length) r.setLineDash([])
    r.restore()
  }

  /**
   * 绘制垂直辅助线（可虚线）。
   * @param x    X 坐标
   * @param y1   起点 y
   * @param y2   终点 y
   * @param dash 虚线间隔（如 [4, 4]），不传则实线
   */
  drawVLine(x: number, y1: number, y2: number, color: string, lineWidth = 1, dash?: number[]): void {
    if (!this._isInVisibleRange(x - lineWidth / 2, Math.min(y1, y2), lineWidth, Math.abs(y2 - y1))) return
    const r = this._r
    r.save()
    r.setStrokeStyle(color)
    r.setLineWidth(lineWidth)
    if (dash?.length) r.setLineDash(dash)
    r.beginPath()
    r.moveTo(x, y1)
    r.lineTo(x, y2)
    r.stroke()
    if (dash?.length) r.setLineDash([])
    r.restore()
  }

  // ─── 单元格便捷系列 ───────────────────────────────────────────────────

  /**
   * 在单元格中心绘制填充圆（自动取内切圆半径）。
   * 等同于 drawCircle(getCellCenter(...), getCellRadius(...), ...)，省去坐标计算。
   */
  drawCellCircle(colIndex: number, rowIndex: number, color: string, opts?: CircleOptions): void {
    if (this._region === 'body' && !this.isRowVisible(rowIndex)) return
    if (!this.isColVisible(colIndex)) return
    const center = this.getCellCenter(colIndex, rowIndex)
    const r = this.getCellRadius(colIndex)
    this.drawCircle(center.x, center.y, r, color, opts)
  }

  /**
   * 在单元格中心绘制文字（自动 center/middle 对齐）。
   * opts.align 默认 'center'，opts.baseline 默认 'middle'。
   */
  drawCellText(colIndex: number, rowIndex: number, text: string, opts?: DrawTextOptions): void {
    if (this._region === 'body' && !this.isRowVisible(rowIndex)) return
    if (!this.isColVisible(colIndex)) return
    const { x, y, w, h } = this.getCellRect(colIndex, rowIndex)
    this.drawText(text, x + w / 2, y + h / 2, opts)
  }

  /**
   * 在单元格中绘制带背景的文字徽章（pill 样式，自动计算文字宽度）。
   * 适合标注数字、状态等短文本；圆角自动取 badgeHeight / 2（椭圆胶囊形）。
   */
  drawCellBadge(colIndex: number, rowIndex: number, text: string, bgColor: string, textColor = '#ffffff'): void {
    if (this._region === 'body' && !this.isRowVisible(rowIndex)) return
    if (!this.isColVisible(colIndex)) return
    const rect = this.getCellRect(colIndex, rowIndex)
    const fontSize = this._options.fontSize
    const paddingX = 6
    const paddingY = 2
    this._r.setFontSize(fontSize)   // 确保 measureText 使用正确字号
    const textW = this._r.measureText(text).width
    const bw = textW + paddingX * 2
    const bh = fontSize + paddingY * 2
    const bx = rect.x + (rect.w - bw) / 2
    const by = rect.y + (rect.h - bh) / 2
    this.drawRoundRect(bx, by, bw, bh, bh / 2, bgColor)
    this.drawText(text, rect.x + rect.w / 2, rect.y + rect.h / 2, {
      color: textColor,
      fontSize,
      align: 'center',
      baseline: 'middle',
    })
  }

  /**
   * 获取指定行的行高（px）。
   * body 区域支持可变行高（wrap 模式）；fixedTop / fixedBottom 固定等高。
   */
  getRowHeight(rowIndex: number): number {
    if (this._region === 'body') {
      const { rowHeights } = this._ctx.layout
      const safeIdx = Math.max(0, Math.min(rowIndex, this._rowCount - 1))
      return rowHeights[safeIdx] ?? this._ctx.layout.cellHeight
    }
    return this._ctx.layout.cellHeight
  }

  /** 获取当前绘制区域的行数（body / fixedTop / fixedBottom 各自独立） */
  getRowCount(): number {
    return this._rowCount
  }

  /** 获取当前绘制区域的列数（fixedLeft + main + fixedRight 合并后的叶列总数） */
  getColCount(): number {
    return this._cols.length
  }

  /**
   * 获取指定列的 X 坐标范围（与行无关）。
   * 适合绘制跨行的列分隔线、全列高亮等。
   */
  getColBounds(colIndex: number): { x: number; w: number } {
    if (colIndex < 0 || colIndex >= this._cols.length) return { x: 0, w: 0 }
    return {
      x: this._baseX + this._colOffsets[colIndex],
      w: this._cols[colIndex].width,
    }
  }

  /**
   * 获取指定行的 Y 坐标范围（与列无关）。
   * 适合绘制跨列的行分隔线、全行背景等。
   */
  getRowBounds(rowIndex: number): { y: number; h: number } {
    return this._getRowYH(rowIndex)
  }

  /** 绘制任意方向直线（含斜线） */
  drawLine(x1: number, y1: number, x2: number, y2: number, color: string, lineWidth = 1): void {
    if (!this._isInVisibleRange(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1) || lineWidth, Math.abs(y2 - y1) || lineWidth)) return
    const r = this._r
    r.save()
    r.setStrokeStyle(color)
    r.setLineWidth(lineWidth)
    r.beginPath()
    r.moveTo(x1, y1)
    r.lineTo(x2, y2)
    r.stroke()
    r.restore()
  }

  /** 绘制任意填充矩形（支持 alpha 透明度，自动 save/restore） */
  drawRect(x: number, y: number, w: number, h: number, color: string, alpha = 1): void {
    if (w <= 0 || h <= 0) return
    if (!this._isInVisibleRange(x, y, w, h)) return
    const r = this._r
    r.save()
    if (alpha < 1) r.setGlobalAlpha(alpha)
    r.setFillStyle(color)
    r.fillRect(x, y, w, h)
    r.restore()
  }

  /** 测量文字像素宽度（用于 Overlay 自定义布局计算，如动态宽度标签） */
  measureText(text: string, fontSize?: number): number {
    this._r.setFontSize(fontSize ?? this._options.fontSize)
    return this._r.measureText(text).width
  }

  /**
   * 填充指定列在当前区域内的全部行背景（一次 fillRect，性能优于逐行 drawCellBg）。
   * 适合趋势表按列热力着色（如高频数字列高亮）。
   */
  drawColBg(colIndex: number, color: string, alpha = 1): void {
    if (!this.isColVisible(colIndex)) return
    const { x, w } = this.getColBounds(colIndex)
    if (w <= 0) return
    const totalH = this._getRegionHeight()
    if (totalH <= 0) return
    const r = this._r
    r.save()
    if (alpha < 1) r.setGlobalAlpha(alpha)
    r.setFillStyle(color)
    r.fillRect(x, this._baseY, w, totalH)
    r.restore()
  }

  /**
   * 填充指定行跨所有列的整行背景（一次 fillRect，性能优于逐列 drawCellBg）。
   * 适合整行状态高亮（如当前关注行、历史最大值行）。
   */
  drawRowBg(rowIndex: number, color: string, alpha = 1): void {
    if (this._region === 'body' && !this.isRowVisible(rowIndex)) return
    const { y, h } = this.getRowBounds(rowIndex)
    if (h <= 0) return
    const totalW = this._colOffsets[this._cols.length] ?? 0
    if (totalW <= 0) return
    const r = this._r
    r.save()
    if (alpha < 1) r.setGlobalAlpha(alpha)
    r.setFillStyle(color)
    r.fillRect(this._baseX, y, totalW, h)
    r.restore()
  }

  // ─── 内部辅助 ──────────────────────────────────────────────────────────────

  /**
   * 判断原始像素坐标矩形是否与可见区域（行 + 主区列）有交叉。
   * 用于 drawRect / drawCircle / drawText / drawRoundRect / drawLine 等原始方法的裁剪。
   * - Y 轴：与可见行像素范围比较
   * - X 轴：仅对完全位于主区内（且不重叠 fixedLeft/Right）的矩形裁剪；
   *         跨固定列区域的元素（如全宽线、fold 线）不裁剪 X，保持正确渲染。
   */
  private _isInVisibleRange(x: number, y: number, w: number, h: number): boolean {
    // 行方向：矩形必须与可见行像素区间有重叠
    if (y + h <= this._visY1 || y >= this._visY2) return false
    // 列方向：仅对完全位于主区的元素裁剪（fixedLeft/Right 始终允许）
    // 使用预算的 _mainAreaX1/_mainAreaX2，避免每次数组查找 + 算术
    if (x >= this._mainAreaX1 && x + w <= this._mainAreaX2) {
      // 元素完全在主区内，检查列虚拟化窗口
      if (x + w <= this._visMainX1 || x >= this._visMainX2) return false
    }
    return true
  }

  /**
   * 按主方向裁剪点集到可见视口范围（同时覆盖行虚拟化 Y 轴与列虚拟化 X 轴）。
   *
   * **行方向（Y 单调递增）**：对应按行排列的垂直趋势点，按可见行像素窗口
   * `[_visY1, _visY2]` 两端裁剪，保留 `buffer` 个边界点供 Catmull-Rom 切线计算。
   *
   * **列方向（X 单调递增，且整体在主区内）**：对应按列排列的横向趋势点，
   * 按可见主区列像素窗口 `[_visMainX1, _visMainX2]` 两端裁剪，同样保留 `buffer` 缓冲点。
   * 跨越固定列区域的折线不做 X 裁剪（固定列恒可见，裁剪会导致连线断裂）。
   *
   * **双向皆非单调**：直接返回原数组引用，不裁剪，保证任意场景下的正确性。
   *
   * 效果：drawSmoothLine / drawPolyline / drawArea 的 JSBridge Canvas 命令量从
   * O(total_rows / total_cols) 降至 O(visible_rows / visible_cols)，App 平台帧性能显著提升。
   *
   * @param points  原始点集
   * @param buffer  可见窗口外额外保留的点数（Catmull-Rom 切线计算需 1，折线同）
   */
  private _trimPoints(
    points: Array<{ x: number; y: number }>,
    buffer: number,
  ): Array<{ x: number; y: number }> {
    const n = points.length
    if (n < 2) return points

    const first = points[0]
    const last  = points[n - 1]

    // ── Y 单调（行方向垂直趋势线）──────────────────────────────────────────────
    if (first.y < last.y) {
      let lo = 0
      while (lo < n - 1 && points[lo + 1].y < this._visY1) lo++
      let hi = n - 1
      while (hi > 0 && points[hi - 1].y > this._visY2) hi--
      if (lo === 0 && hi === n - 1) return points
      return points.slice(Math.max(0, lo - buffer), Math.min(n - 1, hi + buffer) + 1)
    }

    // ── X 单调（列方向横向趋势线）──────────────────────────────────────────────
    // 仅对完全位于主区内的折线做 X 裁剪：
    //   - 若起点或终点在固定列区域内，说明折线跨越固定列，跳过裁剪（固定列恒可见）
    if (first.x < last.x &&
        first.x >= this._mainAreaX1 && last.x <= this._mainAreaX2) {
      let lo = 0
      while (lo < n - 1 && points[lo + 1].x < this._visMainX1) lo++
      let hi = n - 1
      while (hi > 0 && points[hi - 1].x > this._visMainX2) hi--
      if (lo === 0 && hi === n - 1) return points
      return points.slice(Math.max(0, lo - buffer), Math.min(n - 1, hi + buffer) + 1)
    }

    // 非单调 / 跨固定列：不裁剪，保持原样
    return points
  }

  private _getRegionHeight(): number {
    if (this._region === 'body') {
      const { rowOffsets } = this._ctx.layout
      return rowOffsets[this._rowCount] ?? (this._rowCount * this._ctx.layout.cellHeight)
    }
    return this._rowCount * this._ctx.layout.cellHeight
  }

  private _getRowYH(rowIndex: number): { y: number; h: number } {
    if (this._region === 'body') {
      const { rowOffsets, rowHeights } = this._ctx.layout
      const safeIdx = Math.max(0, Math.min(rowIndex, this._rowCount - 1))
      return {
        y: this._baseY + (rowOffsets[safeIdx] ?? 0),
        h: rowHeights[safeIdx] ?? this._ctx.layout.cellHeight,
      }
    }
    // fixedTop / fixedBottom：等高行
    const cellH = this._ctx.layout.cellHeight
    return {
      y: this._baseY + rowIndex * cellH,
      h: cellH,
    }
  }
}

