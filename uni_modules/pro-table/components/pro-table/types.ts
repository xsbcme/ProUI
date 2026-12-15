/**
 * pro-table/types.ts
 * 组件独立类型定义，不依赖任何外部组件。
 */
import type { IRenderer } from './renderer/IRenderer'

// ─── 基础类型 ──────────────────────────────────────────────────────────────────

/**
 * 行数据里可内联的平台控制属性，安全地和业务字段共存于同一行对象里。
 * 命名规范：双下划线前缀 + 英文驼峰 + 双下划线后缀。
 *
 * 支持的内联属性：
 *
 * | 属性              | 类型    | 默认  | 说明                                           |
 * |------------------|---------|--------|------------------------------------------------|
 * | __checkable__    | boolean | true   | false 时该行的 checkbox/radio 显示禁用态且无法被勾选 |
 * | __resizable__    | boolean | false  | true 时该行底边显示行高拖拽手柄可交互（默认不可拖） |
 * | __minHeight__    | number  | 20     | 该行行高拖拽的最小高度（px）                     |
 * | __maxHeight__    | number  | 不限   | 该行行高拖拽的最大高度（px）                     |
 *
 * @example
 * const data = [
 *   { id: 1, name: '张三' },
 *   { id: 2, name: '系统用户', __checkable__: false },
 *   { id: 3, name: '超长内容行', __minHeight__: 60, __maxHeight__: 200 },
 * ]
 */
export interface RowMeta {
  __checkable__?:  boolean
  __resizable__?:  boolean
  __minHeight__?:  number
  __maxHeight__?:  number
  /** 树形展平后注入的层级深度（0 = 顶层），由 useTreeData 自动填充 */
  __level__?:      number
  /** 该行是否处于展开状态（仅有子节点时有意义），由 useTreeData 自动填充 */
  __expanded__?:   boolean
  /** 该行是否拥有子节点，由 useTreeData 自动填充 */
  __hasChildren__?: boolean
  /** 是否为叶子节点，由 useTreeData 自动填充 */
  __isLeaf__?:     boolean
  /** 异步加载子节点中（lazy 模式），由 useTreeData 自动填充 */
  __loading__?:    boolean
}

/**
 * 表体行数据的基础约束类型。
 * 已内联 RowMeta 中定义的 __xxx__ 私有属性，业务字段通过 `Record<string, any>` 索引兼容。
 * 可通过泛型参数传入具体类型以获得完整类型推导。
 */
export type RowData = RowMeta & Record<string, any>

export type TextAlign = 'left' | 'center' | 'right'

/**
 * 单元格合并配置。
 * - colspan：合并同一固定区（fixedLeft / main / fixedRight）内的后续列，不支持跨区合并
 * - rowspan（body 行）：合并后续行，支持虚拟滚动
 * - rowspan（固定行）：在同方向多行固定行（fixedTop / fixedBottom）之间纵向合并
 */
export interface CellSpan {
  colspan?: number
  rowspan?: number
}

// ─── 列配置 ────────────────────────────────────────────────────────────────────

/**
 * 单元格与表头渲染回调的公共基础字段，由 {@link CellRenderParams} 和
 * {@link HeaderCellRenderParams} 共同继承。
 *
 * 包含所有与"当前单元格坐标 + 主题样式 + 文字绘制"相关的字段，
 * 不含业务数据（row / value）也不含交互状态（isHovered 等）。
 */
export interface CellRenderBase {
  /** 平台无关绘图接口 */
  ctx: IRenderer
  /** 单元格左上角 X（画布绝对坐标） */
  x: number
  /** 单元格左上角 Y */
  y: number
  /** 单元格宽度（跨列时为合计宽度） */
  width: number
  /** 单元格高度（跨行时为合计高度） */
  height: number
  /** 单元格对齐方式（表头取 headerAlign，body 取 cellAlign，默认 'left'） */
  align: TextAlign
  fontSize: number
  paddingX: number
  /** 主题文字颜色 */
  textColor: string
  /**
   * 用 paddingX / align 规则绘制文字。
   * - body 单元格：遵循 `cellOverflow`（wrap / ellipsis / clip）分支
   * - 表头单元格：单行绘制，居中对齐
   */
  drawText(text: string | number, color?: string): void
  /**
   * 在指定坐标绘制填充圆（可选居中文字/描边），与 {@link ILayerDrawHelper.drawCircle} 签名一致。
   * @param cx    圆心 x（画布绝对坐标）
   * @param cy    圆心 y
   * @param r     半径
   * @param color 填充色
   * @param opts  可选样式，见 {@link CircleOptions}
   */
  drawCircle(cx: number, cy: number, r: number, color: string, opts?: CircleOptions): void
}

/**
 * 自定义表头单元格渲染时传入的参数（继承 {@link CellRenderBase}）。
 * 有 renderHeader 时，默认文字和排序箭头均不绘制，完全由回调接管。
 */
export interface HeaderCellRenderParams extends CellRenderBase {
  /** 列的 title 字段原始值 */
  title: string
  /** 对应的列配置节点 */
  column: ColumnNode
  /** 是否为叶子列（无 children） */
  isLeaf: boolean
  /**
   * 绘制排序方向指示箭头（仅叶子列且 sortable 时有意义）。
   * 不调用时不会自动绘制，需要保留排序指示时手动调用。
   */
  drawSortArrow(): void
  /**
   * 用指定颜色填充整个表头单元格背景（自动使用单元格 x/y/width/height）。
   * 等同于 `drawRect(x, y, width, height, color, alpha)`，无需手动传入坐标。
   */
  fillBackground(color: string, alpha?: number): void
  /** 在指定坐标绘制任意填充矩形（支持 alpha 透明度），与 ILayerDrawHelper.drawRect 语义相同 */
  drawRect(x: number, y: number, w: number, h: number, color: string, alpha?: number): void
  /** 绘制圆角矩形（填充 + 可选描边），与 ILayerDrawHelper.drawRoundRect 语义相同 */
  drawRoundRect(x: number, y: number, w: number, h: number, radius: number, fillColor: string, strokeColor?: string, lineWidth?: number): void
}

/**
 * 自定义列单元格渲染时传入的参数（继承 {@link CellRenderBase}）。
 * ctx 为平台无关的 IRenderer 实例，可调用所有标准绘图方法。
 */
export interface CellRenderParams extends CellRenderBase {
  row: RowData
  value: any
  rowIndex: number
  /** 当前行是否处于 hover 状态 */
  isHovered: boolean
  /** hover 时指针在单元格内的 X 坐标，非 hover 时为 -1 */
  hoveredLocalX: number
  /** hover 时指针在单元格内的 Y 坐标，非 hover 时为 -1 */
  hoveredLocalY: number
  /** 当前被按下的点击区域 key（同一单元格内），null 表示无 */
  pressedAreaKey: string | null
  /** 在单元格中绘制操作按钮（自动处理 hover/press 样式），命中后自动触发 onClick */
  drawButtons(buttons: ActionButtonConfig[]): void
  /**
   * 注册可点击区域（坐标为单元格内局部坐标）。
   * 点击命中后自动调用 onClick(row, rowIndex)。
   * 配合 pressedAreaKey 可实现自定义点击反馈。
   */
  registerClickArea(key: string, x: number, y: number, w: number, h: number, onClick: (row: RowData, rowIndex: number) => void): void
}

/** 树形列配置 */
export interface ColumnNode {
  key: string
  title: string
  width?: number
  minWidth?: number
  maxWidth?: number
  /** 是否允许拖动调整列宽，默认 false */
  resizable?: boolean
  headerAlign?: TextAlign
  cellAlign?: TextAlign
  /** 冻结方向；父列设置后子列自动继承 */
  fixed?: 'left' | 'right'
  /** 列单元格背景色（覆盖 options.bodyBgColor） */
  cellBgColor?: string
  /** 自定义单元格渲染；有此函数时不再绘制默认文字 */
  render?: (params: CellRenderParams) => void
  /**
   * 自定义表头单元格渲染；有此函数时该单元格的默认文字和排序箭头均不绘制，完全由回调接管。
   * 对父级分组列和叶子列均有效。
   */
  renderHeader?: (params: HeaderCellRenderParams) => void
  children?: ColumnNode[]
  /** 是否支持排序，默认 false */
  sortable?: boolean
  /** 自定义排序函数（默认按字符串/数字 locale 排序） */
  sorter?: (a: RowData, b: RowData) => number
  /** 初始排序方向，null 表示不排序 */
  defaultSortOrder?: 'asc' | 'desc' | null
  /** 文字溢出处理：'clip'（默认）| 'ellipsis' | 'wrap' */
  cellOverflow?: 'clip' | 'ellipsis' | 'wrap'
  /** 折行最大行数（cellOverflow='wrap' 时有效），0 = 不限 */
  maxLines?: number
  /** 悬停（H5）或点击（MP）时显示完整内容的 tooltip */
  tooltip?: boolean
  /**
   * 动态单元格合并（body 行）。
   * - colspan：合并同一固定区内的后续列（fixedLeft / main / fixedRight 各自独立）
   * - rowspan：合并后续 body 行的同列单元格，支持虚拟滚动
   * - 返回 null / undefined 等同于 { colspan: 1, rowspan: 1 }
   */
  span?: (row: RowData, rowIndex: number) => CellSpan | null | undefined
}

// ─── 操作按钮 ──────────────────────────────────────────────────────────────────

/** 操作按钮配置（在 render 函数中通过 drawButtons() 使用） */
export interface ActionButtonConfig {
  /** 唯一标识 */
  key: string
  /** 按钮文字 */
  label: string
  /** 样式：button = 填充背景，link = 链接文字（默认 link） */
  type?: 'button' | 'link'
  /** 主色（button 的背景色 / link 的文字色），默认 '#1890ff' */
  color?: string
  /** 文字颜色（仅 button 类型），默认 '#fff' */
  textColor?: string
  /** hover 时的颜色 */
  hoverColor?: string
  /** 点击回调 */
  onClick?: (row: RowData, rowIndex: number) => void
}

// ─── 排序状态 ──────────────────────────────────────────────────────────────────

export type SortOrder = 'asc' | 'desc' | null

export interface SortState {
  key: string
  order: SortOrder
}

// ─── 表头元信息 ────────────────────────────────────────────────────────────────

/** 表头单元格元信息（由 buildHeaderMeta 内部生成） */
export interface HeaderCellMeta {
  title: string
  row: number
  col: number
  rowSpan: number
  colSpan: number
  align: TextAlign
  fixed?: 'left' | 'right'
  /** 绘制父级表头时的左侧扩展量（用于标题居中补偿） */
  xOffset?: number
  /** 对应的原始列配置节点（叶子列和父级分组列均有值） */
  colNode?: ColumnNode
}

// ─── 固定行合并配置 ────────────────────────────────────────────

/**
 * 固定行单元格合并配置，附加在行数据的 `_spans` 字段上。
 * @example { issue: '期号', _spans: { issue: { colspan: 2 } } }
 */
export interface FixedCellSpan { colspan?: number; rowspan?: number }
export type FixedRowSpans = Record<string, FixedCellSpan>

// ─── 固定行（Fixed Rows）─────────────────────────────────────────────

/**
 * 固定行定义。
 * 推荐用 `fixedRows` prop 代替 `fixedTopRows` / `fixedBottomRows`，
 * 将固定行集中声明，避免多 prop 分散管理。
 *
 * @example
 * const fixedRows: FixedRowDef[] = [
 *   { position: 'top',    data: { id: '汇总', salary: '¥350,000' } },
 *   { position: 'bottom', data: { id: '合计', salary: '¥280,000' } },
 * ]
 */
export interface FixedRowDef {
  /** 'top' = 固定在表头下方；'bottom' = 固定在可视区底部 */
  position: 'top' | 'bottom'
  data: RowData
  /**
   * 各列的自定义渲染，key 为列的 key。
   * 优先级高于 ColumnNode.render，仅对本行生效。
   *
   * @example
   * cellRender: {
   *   salary: ({ ctx, x, y, width, height, value, fontSize, paddingX }) => {
   *     ctx.setFillStyle('#e53e3e')
   *     ctx.setTextAlign('right')
   *     ctx.fillText(String(value), x + width - paddingX, y + height / 2)
   *   }
   * }
   */
  cellRender?: Record<string, (params: CellRenderParams) => void>
  /**
   * 固定行列合并配置，key 为列的 key。
   * - colspan：限定在同一固定区（fixedLeft / main / fixedRight）内
   * - rowspan：在同方向多行固定行中纵向合并（fixedTop 行之间 / fixedBottom 行之间）
   */
  spans?: Record<string, CellSpan>
}

// ─── 列分组 ────────────────────────────────────────────────────────────────────

/**
 * 列分组中单列的配置与有效宽度（含 resize 覆盖后的值）。
 * 由 useTableLayout 按 ColumnNode.fixed 属性预分组，与布局同生命周期。
 */
export interface IColumnGroup {
  col: ColumnNode
  width: number
}

// ─── 表格布局（计算结果） ──────────────────────────────────────────────────────

/**
 * 表格布局计算结果，由 useTableLayout 生成，每次列/数据变化时重新计算。
 * 各层和事件处理均从此结构读取尺寸信息，不重复计算。
 */
export interface TableLayout {
  headerHeight: number
  bodyHeight: number
  totalWidth: number
  totalHeight: number
  headerRows: number
  headerRowHeight: number
  /** 单元格基准行高（body 非折行行高，固定行使用此值） */
  cellHeight: number
  /** 固定左列总宽（含跨界列） */
  fixedLeftWidth: number
  fixedRightWidth: number
  /** 左固定列阴影起始 Y（固定左列中最靠上的表头格的 row * headerRowHeight） */
  fixedLeftShadowY: number
  /** 右固定列阴影起始 Y（固定右列中最靠上的表头格的 row * headerRowHeight） */
  fixedRightShadowY: number
  leafColumns: ColumnNode[]
  colWidths: number[]
  /** 各行高度数组（wrap 模式下各行可能不同；非 wrap 模式全部等于 cellHeight） */
  rowHeights: number[]
  /** rowHeights 前缀和，rowOffsets[i] = 前 i 行高度之和，长度 = data.length + 1 */
  rowOffsets: number[]
  /**
   * 叶列按 fixed 属性预分组，含各列有效宽度；与布局同生命周期，不随帧变化。
   * 各层直接读取，无需自行过滤 leafColumns。
   */
  cols: {
    fixedLeft: IColumnGroup[]
    main: IColumnGroup[]
    fixedRight: IColumnGroup[]
  }
  /** 表头格元信息缓存，由 buildHeaderMeta 构建，避免每帧重复计算 */
  headerGrid: HeaderCellMeta[]
  /** 主区（非固定列）列宽前缀和，长度 = mainCols.length + 1，供虚拟滚动二分查找复用 */
  mainColOffsets: number[]
  /** 全量叶列宽度前缀和（fixedLeft → main → fixedRight），长度 = leafColumns.length + 1，供 StickyHeaderLayer 等直接复用 */
  leafColOffsets: number[]
  /** 主区是否存在任意 span 函数（每帧 some 改为布尔缓存） */
  hasSpan: boolean
  /**
   * LayerDrawHelper 使用的列数组（fixedLeft → main → fixedRight 分组重排）。
   * 与 leafColumns 的区别：按 fixed 属性分组，固定列排在前/后；列变化时重建一次，帧内复用。
   */
  layerCols: IColumnGroup[]
  /** layerCols 的列宽前缀和，长度 = layerCols.length + 1；帧内复用，避免 LayerDrawHelper 每次构造时重建 */
  layerColOffsets: number[]
  /** key → layerCols 索引 Map，O(1) 查找；帧内复用，避免 LayerDrawHelper 每次构造时重建 */
  layerColKeyMap: Map<string, number>
}

// ─── 选区 ──────────────────────────────────────────────────────────────────────

/**
 * 选区范围，行/列索引均为闭区间。
 * - row   索引：指向 data[]（body 行）。
 * - colIndex 索引：指向 layout.leafColumns（固定左 → 主区 → 固定右 顺序）。
 */
export interface SelectionRange {
  /**
   * 统一行虚拟索引：
   *   负值 (-topCount .. -1)  → 固定顶行（-topCount = 第一固定顶行，-1 = 最后一固定顶行）
   *   0 .. dataLen-1          → body 行
   *   dataLen .. dataLen+botCount-1 → 固定底行
   */
  startRow: number
  endRow: number
  /** 起始列在 leafColumns 中的索引 */
  startColIndex: number
  /** 终止列在 leafColumns 中的索引 */
  endColIndex: number
}

// ─── 树形数据 ──────────────────────────────────────────────────────────────────

/**
 * 树形数据配置。传入 pro-table 的 `treeProps` prop 即可启用树形模式。
 */
export interface TreeConfig {
  /** 子节点数组的字段名，默认 'children' */
  childrenKey?: string
  /** 每级缩进量（px），默认 8 */
  indent?: number
  /** 默认是否全部展开，默认 false */
  defaultExpandAll?: boolean
  /** 默认展开的行 key 列表（使用 rowKey 字段值标识） */
  defaultExpandedKeys?: Array<string | number>
  /** 行唯一标识字段名，默认 'id'。用于标识展开状态 */
  rowKey?: string
  /** 展开图标列的 colKey，默认使用第一个叶子列 */
  treeColumnKey?: string
  /** 是否启用懒加载模式，启用后仅在首次展开时调用 loadChildren 获取子节点 */
  lazy?: boolean
  /**
   * 异步加载子节点函数。
   * 仅在 lazy=true 时有效。首次展开某行时调用，返回该行的子节点数据。
   * 行数据中需通过 hasChildren 字段（或该行 children 为空数组）标记该行可展开。
   */
  loadChildren?: (row: RowData) => Promise<RowData[]>
  /** 标识行是否有子节点的字段名，默认 'hasChildren'。lazy 模式下用于判断叶子/非叶子 */
  hasChildrenField?: string
  /**
   * 子节点加载失败回调。lazy 模式下 loadChildren 抛出异常时调用。
   * 展开状态会自动恢复为收起，可在此回调中提示用户。
   */
  onLoadError?: (error: unknown, row: RowData) => void
}

// ─── 分页配置 ──────────────────────────────────────────────────────────────────

/** 表格分页配置 */
export interface PaginationConfig {
  /** 当前页码（从 1 开始） */
  current: number
  /** 每页条数 */
  pageSize: number
  /** 数据总条数 */
  total: number
  /** 可选的每页条数选项，如 [10, 20, 50, 100] */
  pageSizeOptions?: number[]
}

// ─── 组件选项 ──────────────────────────────────────────────────────────────────

export interface ProTableOptions {
  borderColor?: string
  headerBgColor?: string
  bodyBgColor?: string
  hoverRowBgColor?: string
  hoverColBgColor?: string
  stripedBgColor?: string
  textColor?: string
  fontSize?: number
  /**
   * 单元格内边距，CSS shorthand 风格：
   * - `number`：上下左右相同
   * - `[paddingY, paddingX]`：分别设置垂直 / 水平内边距
   *
   * 默认 `[8, 8]`。行高由 paddingY 和 fontSize 自动推导：`ceil(fontSize × 1.2) + paddingY × 2`。
   */
  padding?: number | [number, number]
  /**
   * 自定义行背景色回调，返回色值则覆盖该行背景；返回 undefined 使用默认背景。
   */
  rowBgColor?: (row: RowData, rowIndex: number) => string | undefined
  /**
   * 自定义单元格背景色回调，返回色值则填充单元格背景；返回 undefined 不填充。
   * 优先级高于 rowBgColor / cellBgColor（列级），低于 hover 高亮。
   */
  cellBgColor?: (row: RowData, rowIndex: number, colKey: string) => string | undefined
  /** 选区填充色（默认 'rgba(24,144,255,0.12)'） */
  selectionFillColor?: string
  /** 选区边框色（默认 '#1890ff'） */
  selectionBorderColor?: string

  /**
   * 是否显示列/行戻拽手柄指示条（默认 true）。
   * 设为 false 时仅保留指针 cursor 反馈，不绘制蓝色手柄色块。
   */
  resizeHandleVisible?: boolean
}

// ─── 行选择 ───────────────────────────────────────────────────────────────────

/**
 * 行单选 / 多选配置（类 Ant Design rowSelection 风格）。
 * 传入 pro-table 的 `rowSelection` prop；通过 `v-model:selectedRowKeys` 读写已选行。
 */
export interface RowSelectionConfig {
  /**
   * 选择类型：
   * - `'checkbox'`（默认）多选，表头显示全选框
   * - `'radio'` 单选，无全选框
   */
  type?: 'checkbox' | 'radio'
  /** 选择列标题。设置后表头显示该文字，不再显示默认的全选 checkbox。 */
  columnTitle?: string
  /** 选择列宽度（px），默认 40 */
  columnWidth?: number | string
  /**
   * 把选择框列固定在左侧。
   * 默认 `true`；设为 `false` 时列不冻结，随主区横向滚动。
   */
  fixed?: boolean
  /** 隐藏表头全选勾选框（type='checkbox' 且未设置 columnTitle 时有效） */
  hideSelectAll?: boolean
}

/**
 * 内部解析后的选项，所有字段均已确定，供各层和布局函数使用。
 * 由 pro-table.vue 的 mergedOptions 计算属性生成。
 */
export interface ResolvedOptions {
  borderColor: string
  headerBgColor: string
  bodyBgColor: string
  hoverRowBgColor: string
  hoverColBgColor: string
  stripedBgColor: string
  textColor: string
  fontSize: number
  /** 水平内边距（由 padding 解析而来） */
  paddingX: number
  /** 垂直内边距（由 padding 解析而来） */
  paddingY: number
  rowBgColor?: (row: RowData, rowIndex: number) => string | undefined
  cellBgColor?: (row: RowData, rowIndex: number, colKey: string) => string | undefined
  /** 选区填充色 */
  selectionFillColor: string
  /** 选区边框色 */
  selectionBorderColor: string

  /** 是否显示戻拽手柄色块 */
  resizeHandleVisible: boolean
}

// ─── Overlay 绘制 ─────────────────────────────────────────────────────────────

/**
 * 单元格矩形区域（逻辑坐标）。
 * 由 {@link OverlayDrawPayload.getCellRect} 返回，可用于在 Overlay 回调中自行计算绘制位置。
 */
export interface CellRect {
  x: number
  y: number
  w: number
  h: number
}

export interface DrawTextOptions {
  color?: string
  fontSize?: number
  align?: 'left' | 'center' | 'right'
  baseline?: 'top' | 'middle' | 'bottom'
}

/**
 * drawCircle 的可选样式参数。
 * 合并了"文字标注"与"描边环"两类需求，使 drawCircle 成为圆形绘制的唯一入口。
 */
export interface CircleOptions {
  /** 居中显示的文字（如数字标注） */
  text?: string
  /** 文字颜色，默认 '#ffffff' */
  textColor?: string
  /** 描边颜色（适合折线数据点外环），不传则无描边 */
  strokeColor?: string
  /** 描边宽度，默认 1.5 */
  strokeWidth?: number
}

/**
 * LayerDrawHelper 的公开接口约束，同时作为 {@link OverlayDrawPayload} 的基础接口。
 *
 * 提供两类 API：
 *   1. **坐标查询**（纯计算，无副作用）：
 *      `getColIndexByKey` / `getCellRect` / `getCellCenter` / `getCellRadius` /
 *      `getRowHeight` / `getRowCount` / `getColCount` / `getColBounds` / `getRowBounds`
 *   2. **绘制原语**（封装渲染器调用，自动抹平 H5 / 小程序差异）：
 *      - 基础几何：`drawCircle` / `drawRoundRect` / `drawRect` / `drawPolyline` / `drawSmoothLine` / `drawArea`
 *      - 辅助线：`drawHLine` / `drawVLine` / `drawLine`
 *      - 文字：`drawText` / `measureText`
 *      - 单元格便捷系列：`drawCellBg` / `drawCellCircle` / `drawCellText` / `drawCellBadge` / `drawColBg` / `drawRowBg`
 *
 * 定义在 types.ts 中，避免 OverlayDrawPayload 引入 LayerDrawHelper 类导致循环依赖。
 * LayerDrawHelper 类通过 `implements ILayerDrawHelper` 保证与此接口实时同步。
 */
export interface ILayerDrawHelper {

  // ─── 坐标查询 ────────────────────────────────────────────────────────────────

  /** 按列 key 查找其在合并叶列（fixedLeft → main → fixedRight）中的索引，O(1)，未找到返回 -1 */
  getColIndexByKey(key: string): number
  /**
   * 当前可见行范围（body 区含 overscan 缓冲行；fixedTop / fixedBottom 为全量行范围）。
   * drawCell* / drawRowBg 内部已自动跳过不可见行，通常无需手动读取此属性。
   * 高级用法：在 Overlay 回调中提前收窄行循环范围，跳过不可见行的 JS 侧计算。
   */
  visibleRowRange: Readonly<{ start: number; end: number }>
  /**
   * 当前可见列范围（主区含 overscan；fixedLeft / fixedRight 始终可见，不反映在此属性中）。
   * start / end 为合并叶列数组（fixedLeft → main → fixedRight）的绝对索引。
   * drawCell* / drawColBg 内部已自动跳过不可见列，通常无需手动读取此属性。
   */
  visibleColRange: Readonly<{ start: number; end: number }>
  /**
   * 判断指定行是否在可见范围内（含 overscan 缓冲行）。
   * drawCell* / drawRowBg 内部已自动调用，无需手动判断。
   */
  isRowVisible(rowIndex: number): boolean
  /**
   * 判断指定列（合并叶列绝对索引）是否在可见范围内。
   * fixedLeft / fixedRight 列始终返回 true；主区列受虚拟化窗口约束。
   * drawCell* / drawColBg 内部已自动调用，无需手动判断。
   */
  isColVisible(colIndex: number): boolean
  /**
   * 获取单元格的逻辑矩形区域（不含 scroll 偏移）。
   * 可用于在 Overlay 中自行计算绘制起点，以实现更精细的布局控制。
   */
  getCellRect(colIndex: number, rowIndex: number): CellRect
  /** 获取单元格中心点坐标 */
  getCellCenter(colIndex: number, rowIndex: number): { x: number; y: number }
  /** 获取单元格内切圆半径（min(cellW, cellH) / 2 - 3），适合绘制紧贴边缘的圆形徽标 */
  getCellRadius(colIndex: number): number
  /**
   * 获取指定行的行高（px）。
   * body 区域支持可变行高（wrap 模式）；fixedTop / fixedBottom 固定等高。
   */
  getRowHeight(rowIndex: number): number
  /** 获取当前绘制区域的行数（body / fixedTop / fixedBottom 各自独立） */
  getRowCount(): number
  /** 获取当前绘制区域的列数（fixedLeft + main + fixedRight 合并后的叶列总数） */
  getColCount(): number
  /**
   * 获取指定列的 X 坐标范围（与行无关）。
   * 适合绘制跨行的列分隔线、全列高亮等，避免通过 getCellRect 反查。
   * @returns `{ x: 列左边界, w: 列宽 }`
   */
  getColBounds(colIndex: number): { x: number; w: number }
  /**
   * 获取指定行的 Y 坐标范围（与列无关）。
   * 适合绘制跨列的行分隔线、全行背景等，避免通过 getCellRect 反查。
   * @returns `{ y: 行顶边界, h: 行高 }`
   */
  getRowBounds(rowIndex: number): { y: number; h: number }

  // ─── 基础几何 ────────────────────────────────────────────────────────────────

  /**
   * 在指定坐标绘制填充圆，统一圆形绘制入口。
   * - 通过 `opts.text` / `opts.textColor` 实现居中文字标注
   * - 通过 `opts.strokeColor` / `opts.strokeWidth` 实现描边环（适合折线数据点标记）
   * @param x     圆心 x
   * @param y     圆心 y
   * @param r     半径
   * @param color 填充色
   * @param opts  可选样式，见 {@link CircleOptions}
   */
  drawCircle(x: number, y: number, r: number, color: string, opts?: CircleOptions): void
  /**
   * 绘制圆角矩形（背景填充 + 可选描边）。
   * 使用 arc 路径模拟，兼容所有平台（不依赖原生 roundRect API）。
   * @param x           左上角 x
   * @param y           左上角 y
   * @param w           宽度
   * @param h           高度
   * @param radius      圆角半径（自动 clamp 到 min(w,h)/2）
   * @param fillColor   填充色（传空字符串跳过填充）
   * @param strokeColor 描边色（可选，不传则无描边）
   * @param lineWidth   描边宽度，默认 1
   */
  drawRoundRect(x: number, y: number, w: number, h: number, radius: number, fillColor: string, strokeColor?: string, lineWidth?: number): void
  /**
   * 绘制折线（直线段连接各点）。
   * @param points    折线顶点数组
   * @param color     线条颜色
   * @param lineWidth 线宽，默认 1
   */
  drawPolyline(points: Array<{ x: number; y: number }>, color: string, lineWidth?: number): void
  /**
   * 绘制平滑曲线（Catmull-Rom 样条，经过所有控制点）。
   * 适合趋势折线图，比直线折线视觉更自然。
   * @param points    控制点数组（至少 2 个）
   * @param color     线条颜色
   * @param lineWidth 线宽，默认 1.5
   */
  drawSmoothLine(points: Array<{ x: number; y: number }>, color: string, lineWidth?: number): void
  /**
   * 绘制折线下方的填充区域（面积图）。
   * 使用直线段路径，若需平滑边界请在上方叠加 `drawSmoothLine`。
   * @param points    折线顶点数组（至少 2 个）
   * @param baseY     填充基准 Y 坐标（通常为底部行底边）
   * @param fillColor 填充色
   * @param alpha     透明度，默认 0.2
   */
  drawArea(points: Array<{ x: number; y: number }>, baseY: number, fillColor: string, alpha?: number): void
  /**
   * 绘制任意填充矩形（支持 alpha 透明度）。
   * 适合绘制自定义高亮区域、分组背景等 `drawCellBg` / `drawColBg` 无法覆盖的任意矩形。
   * @param color 填充色
   * @param alpha 透明度，默认 1（不透明）
   */
  drawRect(x: number, y: number, w: number, h: number, color: string, alpha?: number): void

  // ─── 辅助线 ──────────────────────────────────────────────────────────────────

  /**
   * 绘制水平辅助线（可虚线）。
   * @param x1        起点 x
   * @param x2        终点 x
   * @param y         Y 坐标
   * @param color     线条颜色
   * @param lineWidth 线宽，默认 1
   * @param dash      虚线间隔数组（如 [4, 4]），不传则实线
   */
  drawHLine(x1: number, x2: number, y: number, color: string, lineWidth?: number, dash?: number[]): void
  /**
   * 绘制垂直辅助线（可虚线）。
   * @param x         X 坐标
   * @param y1        起点 y
   * @param y2        终点 y
   * @param color     线条颜色
   * @param lineWidth 线宽，默认 1
   * @param dash      虚线间隔数组（如 [4, 4]），不传则实线
   */
  drawVLine(x: number, y1: number, y2: number, color: string, lineWidth?: number, dash?: number[]): void
  /**
   * 绘制任意方向直线（含斜线）。
   * 适合折线图跨列对角连线、箭头杆等 drawHLine / drawVLine 无法覆盖的场景。
   * @param x1        起点 x
   * @param y1        起点 y
   * @param x2        终点 x
   * @param y2        终点 y
   * @param color     线条颜色
   * @param lineWidth 线宽，默认 1
   */
  drawLine(x1: number, y1: number, x2: number, y2: number, color: string, lineWidth?: number): void

  // ─── 文字 ────────────────────────────────────────────────────────────────────

  /** 在指定坐标绘制文字（坐标对应文字的对齐点，由 opts.align / opts.baseline 控制）。 */
  drawText(text: string, x: number, y: number, opts?: DrawTextOptions): void
  /**
   * 估算文字像素宽度，用于 Overlay 中自定义文字布局计算（如动态宽度标签）。
   * @param text     待测量的文字
   * @param fontSize 字号（px），默认使用 options.fontSize
   * @returns 文字宽度（px）
   */
  measureText(text: string, fontSize?: number): number

  // ─── 单元格便捷系列 ───────────────────────────────────────────────────────────

  /** 填充指定单元格的背景色 */
  drawCellBg(colIndex: number, rowIndex: number, color: string): void
  /**
   * 在单元格中心绘制填充圆（自动取内切圆半径），可选居中文字和描边。
   * 等同于 `drawCircle(getCellCenter(...), getCellRadius(...), ...)` 的便捷形式。
   * @param opts 同 {@link CircleOptions}
   */
  drawCellCircle(colIndex: number, rowIndex: number, color: string, opts?: CircleOptions): void
  /**
   * 在单元格中心绘制文字（自动居中对齐）。
   * @param opts 文字样式（color / fontSize / align / baseline），align 默认 'center'，baseline 默认 'middle'
   */
  drawCellText(colIndex: number, rowIndex: number, text: string, opts?: DrawTextOptions): void
  /**
   * 在单元格中绘制带背景色的文字徽章（pill 样式，自动计算文字宽度）。
   * @param bgColor   徽章背景色
   * @param textColor 文字颜色，默认 '#ffffff'
   */
  drawCellBadge(colIndex: number, rowIndex: number, text: string, bgColor: string, textColor?: string): void
  /**
   * 填充指定列在当前区域内的所有行背景（单次 fillRect，性能优于逐行 drawCellBg）。
   * 适合趋势表中按列热力着色（如高频数字列高亮）。
   * @param alpha 透明度，默认 1
   */
  drawColBg(colIndex: number, color: string, alpha?: number): void
  /**
   * 填充指定行跨所有列的背景（单次 fillRect，性能优于逐列 drawCellBg）。
   * 适合整行状态高亮（如当前关注行、历史最大值行）。
   * @param alpha 透明度，默认 1
   */
  drawRowBg(rowIndex: number, color: string, alpha?: number): void
}

/**
 * Overlay 绘制回调传入的 payload。
 * 继承 {@link ILayerDrawHelper} 的全部坐标查询与绘制方法，额外提供底层渲染器 `renderer`。
 */
export interface OverlayDrawPayload extends ILayerDrawHelper {
  /** 底层渲染器（高级用户可直接使用，注意手动 save/restore） */
  renderer: IRenderer
}