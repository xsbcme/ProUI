import type { IRenderer } from '../renderer/IRenderer'
import type { TableLayout, ProTableOptions, IColumnGroup, ResolvedOptions, FixedRowDef, RowData, SortState } from '../types'
import type { ClickAreaRegistry } from './ClickAreaRegistry'

export type { IColumnGroup }

/**
 * ILayerDrawContext —每帧渲染时传入各层的上下文快照。
 *
 * 由组件调用方在每次LayerManager.render() 前构建，
 * 包含当前帧所需的全部布局、滚动、数据及虚拟化信息。
 * 各层只读取此结构，不持有组件状态引用。
 */
export interface ILayerDrawContext {
  /** 表格底层布局（行高、偏移前缀和、headerHeight 等计算结果） */
  layout: TableLayout

  /** 滚动偏移（逻辑像素）*/
  scroll: { left: number; top: number }

  /** 可视区总尺寸（逻辑像素，canvas 物理绘制区域，取 min(container, content)） */
  viewport: { w: number; h: number }

  /** 容器实际尺寸（逻辑像素），可能大于 viewport（内容比容器窄时） */
  container: { w: number; h: number }

  /**
   * 冻结行区域高度，供各层计算 clip 矩形和绘制偏移。
   * 表头高、冻结列宽直接从 layout.headerHeight / fixedLeftWidth / fixedRightWidth 读取。
   *
   * 布局示意图：
   *
   *   ┌──────────────────────────────┐ ─┐
   *   │  表头（layout.headerHeight）│   │ layout.headerHeight
   *   ├──────────────────────────────┤ ─┘
   *   │  fixedTop（zones.topH）     │ ─┐ zones.topH
   *   ├───────────┬──────────────────┤ ─┘
   *   │fixedLeft  │  body（滚动）   │
   *   │fixedLeftW │                 │
   *   ├───────────┴──────────────────┤ ─┐
   *   │ fixedBottom（zones.botH）   │ ─┘ zones.botH
   *   └──────────────────────────────┘
   *   ↑─fixedLeftWidth─┘     ↑fixedRightWidth┘
   *
   * body 区高度 = viewport.h - layout.headerHeight - topH - botH
   * body 区宽度 = viewport.w - layout.fixedLeftWidth - layout.fixedRightWidth
   */  zones: {
    /** 顶部冻结数据行总高度（不含表头）；无冻结行时为 0 */
    topH: number
    /** 底部冻结数据行总高度；无冻结行时为 0 */
    botH: number
  }

  /**
   * 行数据分组：
   *   fixedTop    —顶部固定行（对应 props.fixedTopRows），始终可见，不参与纵向虚拟滚动。
   *   body         —主体数据行，虚拟滚动仅作用于此分组。
   *   fixedBottom —底部固定行（对应 props.fixedBottomRows），始终可见。
   */
  rows: {
    fixedTop: FixedRowDef[]
    body: RowData[]
    fixedBottom: FixedRowDef[]
  }

  /**
   * 虚拟化渲染范围（含overscan 缓冲行列）。
   * 以rows.body（纵向）及layout.cols.main（横向）参与虚拟化；
   * 冻结行/列始终全量绘制，不受此约束。
   * 虚拟滚动未激活时：rowStart=0, rowEnd=rows.body.length-1,
   *                    colStart=0, colEnd=layout.cols.main.length-1。
   */
  virtual: {
    rowStart: number
    rowEnd: number
    colStart: number
    colEnd: number
  }

  /** 组件选项（已合并默认值） */
  options: ResolvedOptions

  /**
   * 行选择状态（不启用时为 undefined）。
   * 各层读取此字段渲染选择控件及行高亮，StickyHeaderLayer 同时用于绘制全选控件。
   */
  rowSelect?: {
    /** 控件类型：checkbox 多选 / radio 单选 */
    mode: 'checkbox' | 'radio'
    /** 已选行索引集合（只读快照） */
    selectedKeys: ReadonlySet<number>
    /** body 行总数，用于全选状态判断 */
    total: number
    /** 自定义表头标题；设置后不渲染默认全选框 */
    columnTitle?: string
    /** 隐藏全选框（mode='checkbox' 时有效，columnTitle 未设置时生效） */
    hideSelectAll?: boolean
  }

  /** 当前排序状态，无排序时为 undefined */
  sortState?: SortState

  /** 可点击区域注册表（每帧清空，各层 draw() 期间注册） */
  clickAreaRegistry: ClickAreaRegistry

  /** 树形数据信息（非树形模式时为 undefined） */
  treeInfo?: {
    /** 展开图标所在列的 colKey */
    treeColumnKey: string
    /** 每级缩进量（px） */
    indent: number
    /** 行唯一标识字段名 */
    rowKeyField: string
    /** 切换展开/折叠回调 */
    toggleExpand: (rowKey: string | number) => void
  }
}

/**
 * ITableLayer —单个绘制层接口。
 *
 * 每个层负责特定区域的绘制（如表体、固定列、表头等）。
 * LayerManager 按zIndex 升序依次调用 draw()，后绘制的层自然覆盖先绘制的层。
 *
 * 调用约定：
 *   - LayerManager 在调用draw() 前已执行全局 translate(-scrollLeft, -scrollTop)。
 *     层内使用表格逻辑坐标（原点= 表格左上角）绘制，无需手动减去滚动量。
 *   - 需要固定位置"的层（固定列、表头、固定行）在内部做反向translate 抵消全局偏移。
 *       renderer.save()
 *       renderer.translate(scrollLeft, scrollTop)  // 还原到屏幕坐标
 *       renderer.clip()                            // 限制绘制区域
 *       // ...绘制固定内容（使用屏幕坐标）
 *       renderer.restore()
 */
export interface ITableLayer {
  /** 层唯一名称，用于注册、查找/调试 */
  readonly name: string
  /** 绘制顺序：值越小越先绘制（越靠下），后绘制的层覆盖先绘制的层。*/
  readonly zIndex: number
  /**
   * 脏标记：
   * true：本层需要参与下次render()。
   * false：本层内容未变化，onlyDirty=true 时跳过。
   * render() 结束后由 LayerManager 自动重置为false。
   */
  isDirty: boolean
  /**
   * 执行本层绘制。
   * 调用时全局 scroll translate 已由 LayerManager 应用。
   * 层内坐标为表格逻辑坐标（原点= 表格左上角，不含滚动偏移）。
   */
  draw(renderer: IRenderer, context: ILayerDrawContext): void
  /** 将isDirty 置为 true，触发下次render() 重绘本层。*/
  markDirty(): void
}
