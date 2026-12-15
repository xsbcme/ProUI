# pro-table · uni-app 高性能 Canvas 表格

**Vue 3 · TypeScript · H5 / 微信小程序 / App-vue（Android）**　[版本记录](https://proui.xsbcme.cn/changelog/) · [扫码体验](#在线体验)

[GitHub 源码](https://github.com/xsbcme/ProUI/tree/main/uni_modules/pro-table) · [反馈问题](https://github.com/xsbcme/ProUI/issues) · [MIT 许可证](https://github.com/xsbcme/ProUI/blob/main/uni_modules/pro-table/LICENSE)

一张门店日报，既要按销售额排序，也要让人看出最近两周的走势。`pro-table` 把表头、单元格、固定区和交互反馈画在同一张 Canvas 上。你可以直接传入 `columns` 和 `data`，再给需要突出显示的列加上折线、进度条或操作按钮。

<p align="center">
  <img src="https://proui.xsbcme.cn/static/pro-table/sales-dashboard.png" alt="深色门店经营日报：按销售额降序排列，包含 14 日趋势折线、日环比与目标完成率进度条" width="960" style="max-width:100%;height:auto" />
</p>

[查看这张日报的完整 Vue 源码](https://proui.xsbcme.cn/examples/dashboard/#source) · 图中数据为演示数据。深色配色、折线与进度条都由示例配置实现，不需要额外的图表库。

**第一次使用**　[快速开始](#快速开始) · [宽表与固定区](#宽表与固定区) · [自定义绘制](#自定义绘制) · [树表与选择](#树表与选择) · [跨列排期](#跨列排期)

**接入业务**　[分页与加载](#分页与加载) · [布局与性能](#布局与性能) · [多端适配](#多端适配) · [常见问题](#常见问题) · [示例索引](#示例索引)

**查接口**　[Props](#props) · [Events](#events) · [实例方法](#ref-方法) · [列定义](#columnnode) · [样式选项](#protableoptions) · [覆盖层绘制](#overlaydrawpayload)

## 从场景选功能

| 你想做什么 | 先看这几个配置 | 适合的例子 |
| --- | --- | --- |
| 在手机上对照十几列数字 | `fixed`、`children`、`fixedRows` | 锁住门店与合计，横向查看每天的订单 |
| 在每行里画出一段趋势 | `render`、`drawText`、`ctx` | 迷你折线、进度条、状态点 |
| 给跨天任务标出工期 | `bodyOverlayDraw`、`getCellRect` | 排班、甘特图、区间高亮 |
| 从大区下钻到门店 | `treeProps`、`toggleExpand` | 分级报表、异步加载子节点 |
| 批量操作或框选一片数据 | `rowSelection`、`enableSelection` | 勾选门店、选中多行多列 |
| 浏览很长或很宽的表格 | 自动行列虚拟化、`pagination`、`load-more` | 库存明细、指标矩阵、分批加载 |

如果每个单元格都需要常驻输入框、可聚焦的原生控件或浏览器原生文字选择，优先考虑 DOM 表格。Canvas 更适合**读数、对比和绘图**。需要编辑时，可以点击单元格打开表格外的表单，再将结果写回行数据。

## 快速开始

### 安装与引入

1. 在电脑上用 HBuilderX 打开目标 **uni-app Vue 3** 项目。进入 [DCloud 插件市场的 pro-table 页面](https://ext.dcloud.net.cn/plugin?id=27742)，点击 **下载插件并导入HBuilderX**，在 HBuilderX 中选择该项目并确认导入。已有项目只需要插件，不要选「使用 HBuilderX 导入示例项目」。
2. 确认项目中有 `uni_modules/pro-table/`，其中包含 `index.ts` 和 `components/pro-table/pro-table.vue`。如果手动安装，请复制完整模块；HBuilderX 工程放在项目根目录的 `uni_modules/` 下，CLI 工程放在 `src/uni_modules/` 下。
3. 在已有的 uni-app Vue 3 页面中复制下面的代码。示例显式导入组件，不依赖自动注册。模块入口用于导入类型，`.vue` 文件才是组件本身。
4. 给父容器设置可测量的宽高。示例每行 `41px`，一行表头加五行数据正好 `246px`。小程序中也给组件宿主设置了 `display: block` 和 `height: 100%`。

### 第一张门店报表

<p align="center">
  <img src="https://proui.xsbcme.cn/static/pro-table/quick-start.png" alt="基础表格按销售额降序排列，南山店居首，绿色数字表示完成率达到 100%" width="662" style="max-width:100%;height:auto" />
</p>

**试一下：** 连点两次「销售额（元）」切到降序。第一行应是南山店；点击这一行会提示「南山店 · 253 单」。第三次点击表头，恢复输入顺序。窄屏上横向滚动，左侧门店名保持可见。

```vue
<template>
  <view class="report">
    <pro-table class="grid" :columns="columns" :data="rows" :options="options"
      :enable-striped="true" @cell-click="onCellClick" />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type { ColumnNode, ProTableOptions, RowData } from '@/uni_modules/pro-table'

const columns: ColumnNode[] = [
  { key: 'store', title: '门店', fixed: 'left', width: 98 },
  { key: 'sales', title: '销售额（元）', minWidth: 126, sortable: true,
    cellAlign: 'right', render: ({ value, drawText }) => drawText(`¥${value}`) },
  { key: 'orders', title: '订单数', minWidth: 92, cellAlign: 'right', sortable: true },
  { key: 'rate', title: '完成率', minWidth: 96, cellAlign: 'center',
    render: ({ value, drawText }) => drawText(`${value}%`, value >= 100 ? '#08795b' : '#235ac4') },
]
const rows = ref([
  { id: 1, store: '滨江店', sales: 28640, orders: 216, rate: 106 },
  { id: 2, store: '湖畔店', sales: 19520, orders: 148, rate: 92 },
  { id: 3, store: '南山店', sales: 32160, orders: 253, rate: 118 },
  { id: 4, store: '云港店', sales: 24800, orders: 183, rate: 97 },
  { id: 5, store: '西街店', sales: 15960, orders: 127, rate: 85 },
])
const options: ProTableOptions = {
  fontSize: 14, padding: [12, 12], textColor: '#203451',
  headerBgColor: '#e9f1ff', stripedBgColor: '#f6f9ff', borderColor: '#dfe7f4',
}
function onCellClick({ row, isHeader }: { row: RowData | null; isHeader: boolean }) {
  if (!isHeader && row) uni.showToast({ title: `${row.store} · ${row.orders} 单`, icon: 'none' })
}
</script>

<style scoped>
.report { height: 246px; min-width: 0; }
.grid { display: block; width: 100%; height: 100%; }
</style>
```

[单独打开基础示例](https://proui.xsbcme.cn/examples/quick-start/#source)

这里有两个刻意的选择：

- **保留数字，绘制时再格式化。** `sales` 保存 `32160`，`render` 才补上 `¥`。这样默认排序比较的是数字，而不是带货币符号的字符串。
- **固定列给宽度，其余列给最小宽度。** 这张表最少需要 `98 + 126 + 92 + 96 = 412px`。在 `360px` 容器里可横滚 `52px`，不会为了挤进屏幕而把数字截短。空间充足时，未设 `width` 的列按约束分配余量。

## 宽表与固定区

把五行日报扩展成两周明细：48 个柜台、14 天订单，左边是门店，右边是两周总数，底部是当天所有柜台的合计。先横向翻到第二周，再向下看其他柜台，观察四周哪些内容保持不动。

<p align="center">
  <img src="https://proui.xsbcme.cn/static/pro-table/frozen-scroll.gif" alt="双向滚动演示：横向翻周时两侧固定列不动，纵向浏览时顶部多级表头和底部合计行不动" width="746" style="max-width:100%;height:auto" />
</p>

[完整热力图示例](https://proui.xsbcme.cn/examples/heatmap/#source) · [查看静态图](https://proui.xsbcme.cn/static/pro-table/heatmap.png)

### 分组表头与热力色阶

`children` 负责表头层级，叶子列的 `key` 对应数据字段。以下节选把 14 个字段 `d0` 至 `d13` 拆成两周。固定列放两侧，同一组内的子列尽量保持相同的固定方向。

```ts
const days = ['一', '二', '三', '四', '五', '六', '日']
const columns: ColumnNode[] = [
  { key: 'store', title: '门店 / 柜台', fixed: 'left', width: 128 },
  ...['第一周', '第二周'].map((title, week) => ({
    key: `week${week}`, title,
    children: days.map((day, i): ColumnNode => ({
      key: `d${week * 7 + i}`, title: `周${day}`, width: 74,
      cellAlign: 'center',
    })),
  })),
  { key: 'total', title: '两周合计', fixed: 'right', width: 100 },
]
const options: ProTableOptions = {
  cellBgColor(row, _index, key) {
    if (!/^d\d+$/.test(key)) return
    return row[key] >= 65 ? '#96cafa' : row[key] >= 45 ? '#c6ebf5' : '#eff9fa'
  },
}
```

`fixed: 'left'` 或 `'right'` 可以写在父列上，子列会继承。分组列也要有唯一的 `key`。如果开启行勾选，左侧还会多出一列，默认宽 `40px`。给中间可滚动区域留出至少一列的阅读空间。

### 固定汇总行

组件只负责把行固定在指定位置，不替你定义「合计」的统计范围。下面基于快速开始的 `rows` 计算全部门店的汇总，在 `<pro-table>` 上加 `:fixed-rows="fixedRows"` 即可。完成率不能直接相加，示例用 `cellRender` 覆盖该列，避免出现 `undefined%`。

```ts
import { computed } from 'vue'
import type { FixedRowDef } from '@/uni_modules/pro-table'

const fixedRows = computed<FixedRowDef[]>(() => [{
  position: 'bottom',
  data: {
    store: '全部合计',
    sales: rows.value.reduce((n, r) => n + r.sales, 0),
    orders: rows.value.reduce((n, r) => n + r.orders, 0),
  },
  cellRender: { rate: ({ drawText }) => drawText('—') },
}])
```

核对结果：上面五家门店共 **121,080 元、927 单**。如果接口只返回一页，应标为「本页小计」，或单独使用接口返回的全局汇总。固定行不计入普通数据行数。处理点击时，用 `fixedRow` 排除汇总行，避免把它当门店打开。

### 合并单元格与长文本

- **合并重复分组**：在左上方起始格返回 `rowspan` 或 `colspan`。例如已按区域连续排列、每个区域恰好两行时，可用 `span: (_, i) => i % 2 === 0 ? { rowspan: 2 } : undefined`。排序、过滤或分页会改变相邻关系，动态分组应按实际显示顺序重新计算。
- **固定区域独立**：横向合并不能跨过左右固定区边界；固定行用 `spans`，不能与表体纵向合并。超长合并块要验证滚动效果，当前虚拟窗口向前回查最多 32 行。
- **省略与换行**：简短备注用 `cellOverflow: 'ellipsis', tooltip: true`；需要直接阅读的内容用 `cellOverflow: 'wrap', maxLines: 2`。自动行高基于原始字段值估算，若 `render` 画出的文本长得多，建议先在数据层准备展示字段。

## 自定义绘制

| 绘制范围 | 入口 | 推荐用法 |
| --- | --- | --- |
| 一个单元格 | `ColumnNode.render` | 格式化数字、进度条、迷你趋势线、操作按钮 |
| 一个表头 | `ColumnNode.renderHeader` | 分组配色、角标、标题与排序箭头 |
| 一个固定行的指定列 | `FixedRowDef.cellRender` | 覆盖列的默认画法，单独显示小计 |
| 跨多个单元格 | `bodyOverlayDraw` | 排期条、轨迹、跨列注释。固定行另有两个覆盖层入口 |

### 在数字旁画进度条

用下面的对象替换基础示例的 `rate` 列。为文字预留右侧空间，进度条最多画满一格，但保留 `118%` 这样的真实数值。`ctx` 是组件的跨端绘图接口，设置填充色应调用 `setFillStyle()`。

```ts
const progressColumn: ColumnNode = {
  key: 'rate', title: '目标完成率', minWidth: 160, cellAlign: 'right',
  render({ ctx, x, y, width, height, value, drawText }) {
    const rate = Number(value)
    if (!Number.isFinite(rate)) return drawText('—')
    const track = Math.max(0, width - 86)
    const top = y + height / 2 - 4
    const fraction = Math.max(0, Math.min(1, rate / 100))
    ctx.setFillStyle('#e1eaf4')
    ctx.fillRect(x + 12, top, track, 8)
    ctx.setFillStyle(rate >= 100 ? '#088467' : '#3175d5')
    ctx.fillRect(x + 12, top, track * fraction, 8)
    drawText(`${rate}%`)
  },
}
```

开头那张门店日报里的折线也在 `render` 中绘制。将一行的 14 个趋势点映射到当前单元格内，用 `moveTo`、`lineTo` 和 `stroke` 连线，再用 `drawCircle` 标出最后一个点。[查看折线及配色源码](https://proui.xsbcme.cn/examples/dashboard/#source)

### 自定义表头与行内操作

`renderHeader` 会接管标题和箭头。若列仍需排序，同时设置 `sortable: true` 并调用 `drawSortArrow()`。按钮通过 `drawButtons()` 绘制和注册点击区域，不需要给每行创建一个 Vue 按钮。

```ts
const amount: ColumnNode = {
  key: 'sales', title: '销售额', width: 136, sortable: true,
  renderHeader({ title, fillBackground, drawText, drawSortArrow }) {
    fillBackground('#e6f0ff')
    drawText(title, '#154585')
    drawSortArrow()
  },
}
const action: ColumnNode = {
  key: 'action', title: '操作', width: 100, cellAlign: 'center',
  render({ drawButtons }) {
    drawButtons([{
      key: 'detail', label: '明细', type: 'button', color: '#235ac4',
      onClick: row => uni.showToast({ title: String(row.store), icon: 'none' }),
    }])
  },
}
```

> **按钮放在普通表体列。** v1.0.12 的固定列和固定行不处理 `drawButtons`、`registerClickArea`。必须固定操作列时，可用 `drawText('明细', '#235ac4')` 绘制文字，再在 `cell-click` 中判断 `colKey === 'action'`。普通按钮命中后仍会派发 `cell-click`，不要在两个回调里重复跳转。

## 树表与选择

<p align="center">
  <img src="https://proui.xsbcme.cn/static/pro-table/tree-select.png" alt="大区树表：展开华东区和华南区，勾选滨江店与南山店，华北区保持折叠" width="550" style="max-width:100%;height:auto" />
</p>

[查看树形勾选完整示例](https://proui.xsbcme.cn/examples/tree/#source)

### 行选择和框选有什么区别

| 需求 | 配置 | 读取结果 |
| --- | --- | --- |
| 勾选若干行 | `:row-selection="{ type: 'checkbox' }"` | `row-select-change` 返回 `indices` 和 `rows` |
| 一次选择一行 | `:row-selection="{ type: 'radio' }"` | 再次点击已选行的单选框可取消 |
| 框出一片数据 | `:enable-selection="true"` | `selection-change` 跟踪范围，`selection-end` 读取最终 `range` |

桌面端可直接拖动框选，按 `Esc` 清空选区。触摸端先长按约 `400ms` 再拖动；直接滑动仍以滚动为主。`clearSelection()` 清的是单元格选区；`deselectAll()` 清的是行勾选。

### 保留业务主键，别保存行号

图中被勾选的滨江店和南山店分别位于第 `1`、`5` 个下标，业务 `id` 却是 `1` 和 `3`。折叠华东区后，南山店的显示位置还会改变。**`selectedRowKeys` 名称里虽然有 Keys，值仍是当前页从 0 开始的行索引。**

```vue
<pro-table class="grid" :columns="columns" :data="rows"
  :row-selection="{ type: 'checkbox', columnWidth: 40 }"
  v-model:selectedRowKeys="selected"
  @row-select-change="onSelected" />
```

```ts
const selected = ref<number[]>([])
const selectedIds = ref<Array<number | string>>([])
function onSelected({ rows }: { rows: RowData[] }) {
  selectedIds.value = rows.map(row => row.id)
}
```

翻页、排序或折叠树节点时，若选择只对当前视图有效，请同时清空 `selected` 和 `selectedIds`。若需要跨页保留，请在外层按业务 ID 维护集合，再按新页面的实际顺序映射回索引。不要提交旧的行号，也不要用现有分页索引反查未排序的原数组。

### 树形与懒加载

```ts
import type { TreeConfig } from '@/uni_modules/pro-table'

const treeRows = [{ id: 'east', store: '华东区', hasChildren: true }]
const treeProps: TreeConfig = {
  rowKey: 'id', treeColumnKey: 'store', indent: 16, lazy: true,
  async loadChildren(row) {
    if (row.id !== 'east') return []
    return [
      { id: 1, store: '滨江店', sales: 28640 },
      { id: 2, store: '湖畔店', sales: 19520 },
    ]
  },
  onLoadError: () => uni.showToast({ title: '加载失败，请重试', icon: 'none' }),
}
```

将 `:tree-props="treeProps"` 和 `:data="treeRows"` 传给表格，列中需包含 `store`。已有完整数据时直接给节点填 `children`，移除 `lazy` 与 `loadChildren` 即可。

- `toggleExpand('east')` 传业务主键。每个节点的主键要全树唯一，字符串 `'1'` 与数字 `1` 不相同。
- 树形模式下保留父子关系，不执行普通列排序。懒加载在首次展开时请求，成功后复用结果，失败时收起节点并调用 `onLoadError`。
- 组件会向节点写入 `__level__`、`__expanded__` 等字段，懒加载还会写入子节点。若原始数据只读或要原样提交，请给表格单独准备可写的树数据。

## 跨列排期

开店筹备中，「设计定稿」从第 2 天持续到第 4 天。如果给三格分别涂色，格线会把工期切断。用覆盖层读取起止格矩形，只画一次圆角条，列宽变化后它仍能对齐。

<p align="center">
  <img src="https://proui.xsbcme.cn/static/pro-table/schedule.png" alt="八天新店筹备排期，六条彩色工期条分别标出营运、设计、工程、仓储和营销团队的工作时间" width="800" style="max-width:100%;height:auto" />
</p>

[完整排期页源码](https://proui.xsbcme.cn/examples/schedule/#source) · 把 `drawPlan` 传给 `:body-overlay-draw`。左侧任务名称固定，日期列的 `key` 从 `d1` 到 `d8`。

```ts
import type { OverlayDrawPayload } from '@/uni_modules/pro-table'

const tasks = [
  { task: '场地勘察', start: 1, end: 2, owner: '营运', color: '#116cbb' },
  { task: '设计定稿', start: 2, end: 4, owner: '设计', color: '#137c75' },
]
function drawPlan(p: OverlayDrawPayload) {
  const { start, end } = p.visibleRowRange
  for (let i = start; i <= end && i < p.getRowCount(); i++) {
    const t = tasks[i]
    const first = p.getColIndexByKey(`d${t.start}`)
    const last = p.getColIndexByKey(`d${t.end}`)
    if (first < 0 || last < first) continue
    const a = p.getCellRect(first, i)
    const b = p.getCellRect(last, i)
    const width = b.x + b.w - a.x - 12
    p.drawRoundRect(a.x + 6, a.y + 8, width, a.h - 16, 5, t.color)
    p.drawText(t.owner, a.x + 6 + width / 2, a.y + a.h / 2, { color: '#ffffff', fontSize: 14 })
  }
}
```

`getCellRect` 的参数顺序是 **列索引、行索引**。`b.x + b.w` 是最后一格的右边缘，扣掉首格左边缘和两端各 `6px` 的留白，就是工期条宽度。无需手动扣除滚动偏移或乘以设备像素比。

此例没有排序和分页，`tasks[i]` 与表体行一一对应。若业务会重排数据，应先在外部得到与当前视图一致的数组，再交给表格与覆盖层共同使用。覆盖层会裁剪到中间滚动区域；需要绘制在固定列里的内容，请用对应列的 `render`。

## 分页与加载

先确定谁掌握完整数据。**一个视图只保留一处切片逻辑。**

| 数据来自哪里 | 传给 `data` 的内容 | 是否传 `pagination` | 页面负责什么 |
| --- | --- | --- | --- |
| 全部数据已在本地 | 全量数组 | 传 | 绘制翻页控件，监听 `page-change` |
| 接口按页返回 | 当前页数组 | 不传 | 管理页码、总数和全局排序，换页时替换数组 |
| 接口按游标追加 | 已加载的连续数组 | 不传 | 响应 `load-more`，去重、重试并判断结束 |

### 本地分页

下面的片段沿用快速开始的 `columns`、`rows` 和样式。五行数据每页两条，共三页。点击「下一页」时，组件先完成本地切片，`page-change` 再通知外部更新页码显示。

```vue
<view class="report">
  <pro-table ref="table" class="grid" :columns="columns" :data="rows"
    :pagination="pager" @page-change="onPageChange" />
</view>
<view>
  <button size="mini" :disabled="page === 1" @tap="table?.prevPage()">上一页</button>
  <text>{{ page }} / {{ pageCount }}</text>
  <button size="mini" :disabled="page >= pageCount" @tap="table?.nextPage()">下一页</button>
</view>
```

```ts
import { computed } from 'vue'
import type { PaginationConfig } from '@/uni_modules/pro-table'

const table = ref<{ prevPage(): void; nextPage(): void } | null>(null)
const page = ref(1)
const size = ref(2)
const pageCount = computed(() => Math.max(1, Math.ceil(rows.value.length / size.value)))
const pager = computed<PaginationConfig>(() => ({
  current: page.value, pageSize: size.value, total: rows.value.length,
}))
function onPageChange(e: { page: number; pageSize: number }) {
  page.value = e.page
  size.value = e.pageSize
}
```

普通数据先排序再切片。页码从 `1` 开始；`scrollToRow(0)` 指当前页第一行。建议从第一页初始化，若要恢复上次页码，等 `ready` 和数据就绪后再调用 `goTo(page)`。更改每页条数用 `setPageSize(size)`，会回到第一页。

### 服务端分页与触底加载

假设后端每页返回 20 条。第二页只传这 20 条，同时又配置 `pagination.current = 2`，组件会再取 `slice(20, 40)`，结果就是空表。此时应移除 `pagination`。如果排序也由后端负责，普通 `sortable` 会先在本地排序；希望完全由服务端控制时，用外部排序控件发起请求。

`load-more` 是加载提示，不会自动请求接口。表体距底部约 `50px` 时可能触发；非空内容不足一屏时也可能触发。首批数据应主动请求，不能等待空表触底。下面的 `fetchNext` 由业务实现，返回下一批数据和是否还有下一页。

```ts
function createLoader<T>(
  fetchNext: () => Promise<{ items: T[]; hasMore: boolean }>,
  append: (items: T[]) => void,
) {
  let busy = false
  let hasMore = true
  return async function loadNext() {
    if (busy || !hasMore) return
    busy = true
    try {
      const result = await fetchNext()
      append(result.items)
      hasMore = result.hasMore && result.items.length > 0
    } catch {
      uni.showToast({ title: '加载失败，请重试', icon: 'none' })
    } finally {
      busy = false
    }
  }
}
```

将返回的函数绑定到 `@load-more`，并为短列表和失败场景保留一个外部「加载更多 / 重试」按钮。切换查询条件时创建新的加载器，并忽略旧查询迟到的结果。首屏请求可用 `:loading` 展示遮罩；只追加尾页时可用外部提示，以免打断阅读。

## 布局与性能

### 一次滚动会发生什么

1. **数据或布局输入变化时**，组件展开列树，计算列宽和行高，并缓存行、列的累计偏移量。固定行和列有独立绘制区域。
2. **滚动时**，组件用当前偏移量和可用视口计算可见范围。对长表和宽表，把累计偏移量做二分查找，缩小表体绘制循环，不为每个单元格创建视图节点。
3. **绘制时**，表体、覆盖层、表头、固定区、阴影和选区等按层次绘到同一张画布。普通重绘请求会合并；旧版 Canvas 等上一次异步提交结束后再补绘。

| v1.0.12 内部行为 | 启用条件 | 预绘缓冲 |
| --- | --- | --- |
| 行虚拟化 | 有效表体视口，当前表体超过 30 行 | 上下各 3 行 |
| 列虚拟化 | 有效主区视口，非固定叶列超过 10 列 | 左右各 2 列 |

这些是当前实现的内部常量，不是需要传入的 Props，也不是最大容量。上面的热力图包含 48 行和 14 个非固定列，已经同时覆盖两个方向。想用更大的数据集试滚动，可在 ProUI 示例工程中打开 `ct-virtual`（2,000 行）或 `ct-virtual-col`（200 行、150 个指标列）。这些数字是示例规模，不代表帧率承诺。

### 性能排查顺序

| 现象 | 先排查 | 调整方式 |
| --- | --- | --- |
| 数据切换时卡顿 | 当前页行数、深度监听、`wrap` 文本长度 | 先缩小单页规模，再测是否需要限制 `maxLines` 或改成省略号 |
| 滑动时掉帧 | `render`、`span`、背景色回调是否重复做统计 | 将汇总、格式化和颜色分档移到数据变化时计算，回调只读取结果 |
| 叠加图形越多越慢 | 覆盖层是否每帧遍历全部数据 | 遍历 `visibleRowRange`，并按需要判断 `isColVisible()`；两端索引均包含在内 |
| 窄屏几乎看不到主区 | 固定列过宽，或忘了计入选择列 | 减少固定列；给关键列明确宽度，次要列允许横滚 |
| 颜色变了却没刷新 | 回调闭包引用的外部状态发生变化 | 数据与尺寸未变时使用 `scheduleRender()`，不要反复修改 `key` |

**虚拟化节省的是滚动时的绘制工作。** 排序、树形展平、深度监听与自动换行依然有各自的数据处理成本。尤其是 `wrap`，布局变化时需要重新估算当前表体中这些列的文本行数。若只偶尔需要看长内容，`ellipsis + tooltip` 通常更适合。

### 更新数据还是手动重绘

- 通过 `ref` 管理普通响应式数组时，`rows.value[0].sales += 100` 可以触发布局更新。批量更新建议一次替换数组；若使用 `shallowRef` 保存普通数组，必须替换引用或主动通知。
- 数据和布局都没变，只是自定义绘制依赖的高亮值变了，调用 `table.value?.scheduleRender()`。
- 确实需要手动重算列宽或行高时，先 `recalcLayout()`，再 `scheduleRender()`。前者会限制滚动位置，但不会主动查询原生节点尺寸，也不会单独安排完整绘制。

## 多端适配

| 平台 | 绘制与交互 | 接入要点 |
| --- | --- | --- |
| H5 | Canvas 2D、鼠标与触摸、滚轮、尺寸观察 | 父容器需有可测量尺寸；键盘 `Esc` 可清空框选 |
| 微信小程序 | 默认 Canvas 2D；可选择旧版 Canvas | 触摸直接绑定 Canvas，组件通过 `disable-scroll` 管理禁滚。横竖屏、边缘手势仍应真机检查 |
| App-vue（Android） | 旧版 `uni.createCanvasContext`，由包装层转发触摸 | 自定义绘制优先使用组件绘图接口，不要假定底层有浏览器 DOM 或 `getContext` |

以上按当前模块的 `package.json` 与源码说明。未列出的平台（包括 App iOS、nvue、uni-app x）不在当前模块声明的支持范围内。本文配图来自 H5 示例，不代表其他平台的实机截图。

### 什么时候使用 canvas2d 和 ready

微信小程序默认使用 Canvas 2D。需要兼容旧绘制接口时，在挂载前指定 `:canvas2d="false"`。这是调用方的选择，组件不会自动识别开发者工具并切换。不要把它当成运行中的主题开关。

`ready` 表示节点与绘制器初始化成功，**不代表接口数据已返回，也不保证第一帧已经提交**。示例用两个条件等待表格和数据都就绪，只恢复一次，避免下次刷新时把用户拉回旧位置。将 `ref="table"` 与 `@ready="onReady"` 加到快速开始的表格上。

```ts
import { nextTick, watch } from 'vue'
import type { SortState } from '@/uni_modules/pro-table'

type TableHandle = {
  setSortState(state: SortState): void
  scrollTo(x: number | undefined, y: number | undefined): void
}
const table = ref<TableHandle | null>(null)
const ready = ref(false)
const onReady = () => { ready.value = true }
const saved = { left: 0, top: 160, sort: { key: 'sales', order: 'desc' } as SortState }
let restored = false
watch([ready, () => rows.value.length], async ([ok, count]) => {
  if (!ok || !count || restored || !table.value) return
  restored = true
  table.value.setSortState(saved.sort)
  await nextTick()
  table.value?.scrollTo(saved.left, saved.top)
}, { flush: 'post' })
```

`scrollTo` 接收逻辑像素，超出可滚动范围的部分会被限制。五行基础示例刚好填满视口，所以纵向恢复值会归零；增加几行再试。若需要恢复的是某一条业务记录，先按 ID 找出它在新视图中的下标，再使用 `scrollToRow()`，不要依赖旧像素位置。

## 常见问题

| 问题 | 处理方式 |
| --- | --- |
| 只有空白，`ready` 也没触发 | 检查表格宿主和父级实际宽高。放在隐藏的弹窗或标签页时，等容器可见且有尺寸再挂载。只写 `height: 100%` 不能替代父级高度 |
| 表格有数据却没有斑马纹 | `stripedBgColor` 只配置颜色，同时传 `:enable-striped="true"`。再检查行、列或单元格背景是否覆盖它 |
| 为什么整列都没有默认文字 | 声明 `render` 就接管了该格的内容。需要文字时显式调用 `drawText`，不要返回 HTML 或 VNode |
| 为什么表头能点但没有排序箭头 | 自定义表头时要调用 `drawSortArrow()`；还需确保是可排序的叶子列。树形模式不执行列排序 |
| 选中行在排序后变了 | 选中状态存的是当前页下标。保存 `row-select-change.rows` 中的业务 ID，然后重新映射，或在重排时清空 |
| 如何开启拖动调宽和调高 | 列设 `resizable: true`，行设 `__resizable__: true`。`options.resizeHandleVisible` 只控制手柄提示，默认 `false` |
| 微信小程序横屏后触摸不准 | 核对表格宿主与容器的逻辑尺寸，不要把屏幕物理像素直接当 CSS 宽度。先排除遮挡画布的透明层，再用真机测试左右边缘 |
| 覆盖层画到了错误的行 | 核对排序、翻页、树展开后的显示顺序。查列用 `getColIndexByKey()`，不要假定勾选列或固定列永远不存在 |

## 示例索引

以下五个文件是独立的 Vue 页面。复制到已安装 `pro-table` 的 uni-app 项目页面目录，在 `pages.json` 中登记页面路径即可。它们仅供学习，不需要导入到组件的运行代码中。

| 示例源码 | 可以直接尝试的操作 |
| --- | --- |
| [基础门店报表](https://proui.xsbcme.cn/examples/quick-start/#source) | 点击销售额排序，点击门店查看订单数 |
| [深色经营日报](https://proui.xsbcme.cn/examples/dashboard/#source) | 修改趋势序列、涨跌色与完成率，观察折线与进度条 |
| [两周订单热力图](https://proui.xsbcme.cn/examples/heatmap/#source) | 缩窄视口，分别横滚和纵滚，观察两侧及底部的固定区 |
| [大区树表](https://proui.xsbcme.cn/examples/tree/#source) | 展开大区，勾选门店，查看回调中的业务 ID |
| [新店筹备排期](https://proui.xsbcme.cn/examples/schedule/#source) | 修改任务的 `start` 和 `end`，观察工期条跨越日期列 |

完整 ProUI 工程还包含 27 个专题示例。下面是 `pages/pro-table/` 下的目录名，每个目录以 `index.vue` 为入口。仅导入组件的项目不需要这些页面。

| 主题 | 示例目录 |
| --- | --- |
| 基础与外观 | `ct-basic`、`ct-style`、`ct-showcase`、`ct-hover`、`ct-tooltip` |
| 长表与宽表 | `ct-virtual`、`ct-virtual-col`、`ct-fixed-col`、`ct-fixed-rows`、`ct-span` |
| 单元格绘制 | `ct-custom`、`ct-actions`、`ct-overflow`、`ct-wrap-render` |
| 选择与调整 | `ct-rowselect`、`ct-rowselect-radio`、`ct-selection`、`ct-resize` |
| 数据与状态 | `ct-tree`、`ct-sort`、`ct-pagination`、`ct-loading`、`ct-loadmore`、`ct-dynamic`、`ct-api` |
| 轨迹与覆盖层 | `ct-trend`、`ct-lottery` |

## 在线体验

使用微信扫描下方小程序码，进入 ProUI 示例工程。请在设备上试用横向拖动、长按框选和横竖屏切换。

<p align="center">
  <img src="https://proui.xsbcme.cn/static/wxqrcode.png" alt="ProUI 示例小程序体验码，使用微信扫码" width="180" style="max-width:100%;height:auto" />
</p>

---

## 接口参考

[组件参数](#props) · [事件](#events) · [实例方法](#ref-方法) · [核心类型](#核心类型说明) · [按需导入类型](#建议的类型导入方式)

以下名称按 TypeScript 接口书写。模板中通常使用短横线形式，例如 `fixedRows` 写作 `:fixed-rows`。布尔值为假时请绑定表达式，如 `:enable-hover="false"`，不要传字符串 `"false"`。

## 组件参数

### Props

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| columns | `ColumnNode[]` | 必填 | 列定义，支持多级表头、固定列、排序、tooltip、自定义 render、单元格合并 |
| data | `T[]` | `[]` | 表体数据 |
| canvas2d | `boolean` | `true` | 小程序初始化时默认使用 Canvas 2D。传入 `:canvas2d="false"` 可使用旧版 Canvas |
| options | `ProTableOptions` | `undefined` | 视觉和交互选项 |
| fixedRows | `FixedRowDef[]` | `undefined` | 固定行定义，同时支持顶部和底部固定行 |
| enableStriped | `boolean` | `false` | 是否启用斑马纹 |
| enableHover | `boolean` | `true` | 是否启用行 hover |
| enableColHover | `boolean` | `false` | 是否启用列 hover |
| enableSelection | `boolean` | `false` | 是否启用单元格框选 |
| rowSelection | `RowSelectionConfig` | `undefined` | 行选择配置，启用后会自动注入选择列 |
| selectedRowKeys | `number[]` | `undefined` | 受控行选择值。注意这里实际是“当前页行索引数组”，不是业务 rowKey |
| bodyOverlayDraw | `(payload: OverlayDrawPayload) => void` | `undefined` | 表体覆盖层自定义绘制 |
| fixedTopOverlayDraw | `(payload: OverlayDrawPayload) => void` | `undefined` | 顶部固定行覆盖层自定义绘制 |
| fixedBottomOverlayDraw | `(payload: OverlayDrawPayload) => void` | `undefined` | 底部固定行覆盖层自定义绘制 |
| loading | `boolean` | `false` | 加载态，开启后显示 loading layer 并阻止滚动交互 |
| treeProps | `TreeConfig` | `undefined` | 树形表格配置 |
| pagination | `PaginationConfig` | `undefined` | 分页配置。组件只负责分页逻辑和事件，不内置分页器 UI |

### Props 详细说明

#### columns

- 作用：描述整张表的列结构，是最核心的输入参数
- 影响范围：表头结构、列宽、固定列、排序、tooltip、自定义单元格绘制、单元格合并都由它决定
- 使用建议：`key` 必须稳定且唯一，避免在运行时频繁修改列对象结构

#### data

- 作用：表格主体行数据
- 数据要求：每一项都是一个对象，字段名通常与列 `key` 对应
- 额外能力：除业务字段外，还可以内联 `__resizable__`、`__minHeight__`、`__maxHeight__` 等控制字段
- 更新建议：优先替换数组引用，而不是原地深改对象

#### canvas2d

- 微信小程序默认值为 `true`。传入 `false` 时，查询尺寸后使用旧版绘图接口，不要求返回 Canvas 2D 原生节点。
- 这是初始化参数。H5 使用 Canvas 2D，App-vue 使用自身的适配器。参见[多端适配](#多端适配)。

#### options

- 作用：统一控制视觉样式和部分交互细节
- 典型用途：边框颜色、背景色、hover 色、字体大小、内边距、选区颜色、拖拽手柄显示
- 适用场景：想整体换风格时优先改这里，而不是在每列里单独覆盖

#### fixedRows

- 作用：定义固定在表头下方或底部的特殊行
- 典型用途：汇总行、合计行、说明行、固定提示行
- 数据结构：每一项都要显式声明 `position: 'top' | 'bottom'`
- 能力范围：支持按列覆写渲染，也支持固定行内部单元格合并

#### enableStriped

- 作用：开启后按奇偶行绘制斑马纹背景
- 注意：只是视觉层面的辅助识别，不影响数据和事件

#### enableHover

- 作用：是否高亮当前悬浮行
- 平台差异：H5 主要响应鼠标悬浮，小程序依赖触摸交互流程

#### enableColHover

- 作用：是否高亮当前悬浮列
- 适用场景：强调列阅读对齐，例如财务表、对比表

#### enableSelection

- 作用：开启后可拖拽选择单元格区域
- 注意：这是“单元格框选”，和 `rowSelection` 的“行勾选”是两套独立能力

#### rowSelection

- 作用：开启行级单选或多选能力
- 具体行为：组件会自动在最左侧插入一列选择列
- 注意：当前实现返回的是“当前页索引”，不是业务主键

#### selectedRowKeys

- 作用：行选择的受控值
- 实际含义：这里的数组成员不是 rowKey，而是当前分页结果中的行下标
- 适用场景：父组件完全接管行选择状态时使用

#### bodyOverlayDraw / fixedTopOverlayDraw / fixedBottomOverlayDraw

- 作用：在既有表格绘制完成后，再追加一层自定义图形
- 适用场景：趋势线、热点标记、角标、辅助线、状态点、业务注释
- 区别：三个回调分别作用于表体、顶部固定行、底部固定行区域

#### loading

- 作用：显示加载层，并阻止常规交互
- 适用场景：接口请求中、局部数据切换中、懒加载等待中

#### treeProps

- 作用：开启树形表格能力
- 适用场景：目录树、组织架构、层级账目、主从明细
- 能力范围：支持默认展开、指定展开、懒加载、缩进列配置

#### pagination

- 作用：开启组件内部的数据切片逻辑
- 注意：它不渲染分页器，只保存分页状态并对当前数据做 slice
- 适用场景：你自己在页面外部渲染分页栏，再通过 ref 方法或响应式配置联动

### Events

| 事件名 | 回调参数 | 说明 |
| --- | --- | --- |
| ready | 无 | Canvas 节点与绘制器初始化成功后触发，可在此时恢复滚动位置或排序。该事件不保证首帧已绘制完成 |
| cell-click | `{ row, rowIndex, colKey, value, isHeader, fixedRow?, localX?, localY? }` | 点击单元格或表头时触发。点击表头排序列时，会先切换排序再触发该事件 |
| selection-change | `{ range: SelectionRange \| null }` | 选区拖拽过程中持续触发 |
| selection-end | `{ range: SelectionRange \| null }` | 选区拖拽结束时触发 |
| row-select-change | `{ indices: number[]; rows: T[] }` | 行选择变化。`indices` 为当前分页切片内的索引 |
| update:selectedRowKeys | `number[]` | 配合 `v-model:selectedRowKeys` 使用 |
| col-resize | `{ key: string; width: number }` | 列宽拖拽结束时触发 |
| row-resize | `{ rowIndex: number; height: number }` | 行高拖拽结束时触发 |
| sort-change | `SortState` | 排序变化 |
| load-more | 无 | 滚动到底部附近或内容不足填满容器时触发 |
| page-change | `{ page: number; pageSize: number }` | 调用分页方法或切换页大小时触发 |

### 事件参数详细说明

#### ready

无参数。节点和绘制器初始化成功后触发；初始化失败时不会触发。后续数据变化不会重新派发。若网络请求晚于 `ready` 完成，请将数据是否就绪作为另一个条件。

#### load-more

无参数。滚动进入底部阈值，或非空数据未填满视口时触发。组件有重复触发保护，但不管理请求状态与失败重试。参见[分页与加载](#分页与加载)。

#### cell-click

```ts
type CellClick<T> = {
  row: T | null
  rowIndex: number
  colKey: string
  value: any
  isHeader: boolean
  fixedRow?: 'top' | 'bottom'
  localX?: number
  localY?: number
}
```

| 字段 | 含义 |
| --- | --- |
| row | 被点击的行数据。点击表头时为 `null` |
| rowIndex | 行索引。表头点击时为 `-1`，普通行是当前页下标，固定行是所在固定区内的下标 |
| colKey | 被点击列的 key |
| value | 当前单元格的值，等价于 `row?.[colKey]` |
| isHeader | 是否点击的是表头 |
| fixedRow | 如果点击的是固定行单元格，这里会标记 `'top'` 或 `'bottom'` |
| localX | 指针在当前单元格内部的相对 X 坐标，可用于判断点到了单元格内部哪个子区域 |
| localY | 指针在当前单元格内部的相对 Y 坐标 |

适用场景：

- 统一处理普通单元格点击
- 区分表头点击和表体点击
- 在 `cell-click` 回调中根据 `localX/localY` 区分单元格内的不同位置

#### selection-change / selection-end

```ts
type SelectionEvent = {
  range: SelectionRange | null
}
```

| 字段 | 含义 |
| --- | --- |
| range | 当前选区。为 `null` 代表没有有效选区 |

区别：

- `selection-change` 在拖拽过程中持续触发，适合实时展示状态
- `selection-end` 在选区操作结束时触发，可能返回 `null`，复制或汇总前先检查范围

#### row-select-change

```ts
type RowSelectEvent<T> = {
  indices: number[]
  rows: T[]
}
```

| 字段 | 含义 |
| --- | --- |
| indices | 当前页中被选中的行索引数组 |
| rows | 与 `indices` 对应的行数据数组 |

用户勾选时还会触发 `update:selectedRowKeys`，参数是升序排列的当前页索引数组，可结合 `v-model:selectedRowKeys` 使用。这里不是全量数据索引，也不是业务 ID。

> `selectRows()`、`deselectRows()`、`selectAll()` 和 `deselectAll()` 是实例操作，直接更新内部集合并重绘，不会代替用户派发上面两个事件。受控模式下，建议直接更新父组件的索引数组。

#### col-resize

```ts
type ColumnResizeEvent = {
  key: string
  width: number
}
```

| 字段 | 含义 |
| --- | --- |
| key | 被调整宽度的列 key |
| width | 调整结束后的列宽 |

#### row-resize

```ts
type RowResizeEvent = {
  rowIndex: number
  height: number
}
```

| 字段 | 含义 |
| --- | --- |
| rowIndex | 被调整高度的 body 行索引 |
| height | 调整结束后的最终行高 |

#### sort-change

排序回调返回 `SortState`：

- `key`：当前参与排序的列 key
- `order`：当前排序方向，可能是 `'asc'`、`'desc'` 或 `null`

#### page-change

```ts
type PageChangeEvent = {
  page: number
  pageSize: number
}
```

| 字段 | 含义 |
| --- | --- |
| page | 切换后的页码，从 1 开始 |
| pageSize | 切换后的每页条数 |

## Ref 方法

组件通过 `defineExpose` 暴露以下实例方法。`ProTableInstance` 是这里为便于查阅而写的类型示意，不是包导出的类型。实际页面可只声明会调用的方法，参见[滚动与排序恢复示例](#多端适配)。

```ts
interface ProTableInstance {
  scheduleRender(): void
  recalcLayout(): void
  scrollToRow(rowIndex: number): void
  scrollToColumn(colKey: string): void
  scrollTo(x: number | undefined, y: number | undefined): void

  selectRows(indices: number[]): void
  deselectRows(indices: number[]): void
  selectAll(): void
  deselectAll(): void
  getSelectedRowIndices(): number[]

  getSelection(): SelectionRange | null
  clearSelection(): void

  getSortState(): SortState
  setSortState(state: SortState): void

  getScrollLeft(): number
  getScrollTop(): number

  toggleExpand(rowKey: string | number): void
  expandAll(): void
  collapseAll(): void
  getExpandedKeys(): Array<string | number>

  goTo(page: number): void
  prevPage(): void
  nextPage(): void
  setPageSize(size: number): void
  getCurrentPage(): number
  getPageCount(): number
  getTotal(): number
}
```

### 方法说明

| 方法 | 参数 | 返回值 | 说明 |
| --- | --- | --- | --- |
| scheduleRender | 无 | `void` | 手动请求下一帧重绘 |
| recalcLayout | 无 | `void` | 重新计算布局，并自动夹紧滚动位置 |
| scrollToRow | `rowIndex: number` | `void` | 滚动到指定 body 行，使该行进入可视区 |
| scrollToColumn | `colKey: string` | `void` | 滚动到指定主区列。固定列不会参与横向滚动 |
| scrollTo | `x: number \| undefined, y: number \| undefined` | `void` | 直接设置横纵滚动位置 |
| selectRows | `indices: number[]` | `void` | 追加选中指定索引 |
| deselectRows | `indices: number[]` | `void` | 取消指定索引 |
| selectAll | 无 | `void` | 全选当前页数据 |
| deselectAll | 无 | `void` | 清空选择 |
| getSelectedRowIndices | 无 | `number[]` | 获取当前已选中的当前页索引 |
| getSelection | 无 | `SelectionRange \| null` | 获取当前单元格选区 |
| clearSelection | 无 | `void` | 清空选区 |
| getSortState | 无 | `SortState` | 获取当前排序状态 |
| setSortState | `state: SortState` | `void` | 直接设置排序状态并重绘 |
| getScrollLeft | 无 | `number` | 获取当前横向滚动位置 |
| getScrollTop | 无 | `number` | 获取当前纵向滚动位置 |
| toggleExpand | `rowKey: string \| number` | `void` | 切换树节点展开状态 |
| expandAll | 无 | `void` | 展开全部树节点 |
| collapseAll | 无 | `void` | 折叠全部树节点 |
| getExpandedKeys | 无 | `Array<string \| number>` | 获取当前已展开 rowKey 集合 |
| goTo | `page: number` | `void` | 翻到指定页 |
| prevPage | 无 | `void` | 上一页 |
| nextPage | 无 | `void` | 下一页 |
| setPageSize | `size: number` | `void` | 设置每页条数，并重置到第 1 页 |
| getCurrentPage | 无 | `number` | 获取当前页码 |
| getPageCount | 无 | `number` | 获取总页数 |
| getTotal | 无 | `number` | 获取总条数 |

### 方法参数与行为说明

#### scheduleRender()

- 含义：请求组件在下一帧重新绘制
- 什么时候用：外部数据没有变，但你知道自定义覆盖层或内部显示状态需要刷新时
- 注意：它只负责重绘，不负责重新计算布局

#### recalcLayout()

- 含义：重新计算列宽、行高、总宽高、固定区宽度等布局信息
- 什么时候用：需要根据当前已知的容器尺寸和数据手动更新布局时；普通响应式变化会自动处理
- 补充：内部会顺带把滚动位置限制到合法范围，避免空白区域

#### scrollToRow(rowIndex)

- 参数含义：`rowIndex` 是 body 区数据索引，从 `0` 开始
- 行为：若目标行已在可视区内，不会多余滚动；若越界则直接忽略
- 注意：这里不支持传固定行索引，也不是业务主键

#### scrollToColumn(colKey)

- 参数含义：`colKey` 是你在 `columns` 中定义的列 key
- 行为：只会滚动主区列；如果目标列本身是固定列，不会产生横向滚动效果
- 适用场景：表单校验后快速跳到某一列、联动定位某列

#### scrollTo(x, y)

- 参数含义：`x` 是横向滚动值，`y` 是纵向滚动值，单位都是像素
- 行为：任一参数传 `undefined` 表示该方向保持不变
- 补充：内部会自动夹紧到合法滚动范围

#### selectRows(indices)

- 参数含义：`indices` 是当前页内需要追加选中的行索引数组
- 行为：是“追加选中”，不会先清空已有选择

#### deselectRows(indices)

- 参数含义：`indices` 是当前页内需要取消选择的行索引数组
- 行为：只移除指定项，不影响其它已选行

#### selectAll()

- 含义：选中当前分页切片中的全部行
- 注意：不是全量数据全选

#### deselectAll()

- 含义：清空当前组件维护的行选中状态

#### getSelectedRowIndices()

- 返回值含义：返回当前页中已选行索引，结果会按从小到大排序

#### getSelection()

- 返回值含义：返回当前单元格框选范围
- 结果解释：若返回 `null`，表示当前没有有效选区

#### clearSelection()

- 含义：清空当前单元格选区，不影响行选择状态

#### getSortState() / setSortState(state)

- `getSortState()`：获取当前排序列和排序方向
- `setSortState(state)`：直接改排序状态并重绘
- `state.key`：排序列 key
- `state.order`：`'asc'`、`'desc'` 或 `null`
- 注意：直接设置状态不会派发 `sort-change`。使用 `{ key: '', order: null }` 可清除排序

#### getScrollLeft() / getScrollTop()

- 返回值含义：当前实际滚动位置，单位是像素

#### toggleExpand(rowKey)

- 参数含义：`rowKey` 是树节点业务主键，对应 `treeProps.rowKey` 指定的字段值
- 行为：已展开则折叠，未展开则展开
- 懒加载场景：首次展开时可能触发 `loadChildren`

#### expandAll() / collapseAll()

- 含义：一次性展开或折叠全部树节点
- 注意：只对树形模式有效

#### getExpandedKeys()

- 返回值含义：返回当前所有已展开节点的 rowKey 数组

#### goTo(page)

- 参数含义：目标页码，从 `1` 开始
- 行为：内部会自动限制在合法页码范围内

#### prevPage() / nextPage()

- 含义：翻到上一页或下一页
- 行为：到达边界时不会继续超出

#### setPageSize(size)

- 参数含义：新的每页条数
- 行为：更新后会把当前页重置到第 `1` 页

#### getCurrentPage() / getPageCount() / getTotal()

- `getCurrentPage()`：当前页码
- `getPageCount()`：按 `total / pageSize` 计算出的总页数
- `getTotal()`：当前总条数，优先取 `pagination.total`

## 核心类型说明

类型定义位于 `components/pro-table/types.ts`。下方为接口说明，不需要复制到业务项目中；请从[组件入口导入公开类型](#建议的类型导入方式)。

### RowMeta / RowData

```ts
interface RowMeta {
  __checkable__?: boolean
  __resizable__?: boolean
  __minHeight__?: number
  __maxHeight__?: number
  __level__?: number
  __expanded__?: boolean
  __hasChildren__?: boolean
  __isLeaf__?: boolean
  __loading__?: boolean
}

type RowData = RowMeta & Record<string, any>
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `__checkable__` | `boolean` | 类型中定义为“是否允许勾选”。但当前源码未在行选择逻辑中消费该字段，如需禁选需自行扩展 |
| `__resizable__` | `boolean` | 设为 `true` 后可拖动行底边调高，视觉提示由 `resizeHandleVisible` 控制 |
| `__minHeight__` | `number` | 行高拖拽最小值，默认 `20` |
| `__maxHeight__` | `number` | 行高拖拽最大值，默认 `4000` |
| `__level__` | `number` | 树形模式下自动注入的层级 |
| `__expanded__` | `boolean` | 树形模式下自动注入的展开状态 |
| `__hasChildren__` | `boolean` | 树形模式下自动注入，表示是否有子节点 |
| `__isLeaf__` | `boolean` | 树形模式下自动注入，表示是否叶子节点 |
| `__loading__` | `boolean` | 懒加载树形节点时的加载中状态 |

### CellSpan

```ts
interface CellSpan {
  colspan?: number
  rowspan?: number
}
```

用于描述单元格合并：

- `colspan` 表示向右合并几列
- `rowspan` 表示向下合并几行
- 列合并不能跨固定区，`fixedLeft`、主区、`fixedRight` 各自独立

### ColumnNode

```ts
interface ColumnNode {
  key: string
  title: string
  width?: number
  minWidth?: number
  maxWidth?: number
  resizable?: boolean
  headerAlign?: 'left' | 'center' | 'right'
  cellAlign?: 'left' | 'center' | 'right'
  fixed?: 'left' | 'right'
  cellBgColor?: string
  render?: (params: CellRenderParams) => void
  renderHeader?: (params: HeaderCellRenderParams) => void
  children?: ColumnNode[]
  sortable?: boolean
  sorter?: (a: RowData, b: RowData) => number
  defaultSortOrder?: 'asc' | 'desc' | null
  cellOverflow?: 'clip' | 'ellipsis' | 'wrap'
  maxLines?: number
  tooltip?: boolean
  span?: (row: RowData, rowIndex: number) => CellSpan | null | undefined
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| key | `string` | 列唯一标识，必须唯一 |
| title | `string` | 表头标题 |
| width | `number` | 指定列宽，单位为逻辑像素。不设时自动分配剩余宽度 |
| minWidth | `number` | 自动分配时最小宽度默认 `80`，手动拖拽下限默认 `30` |
| maxWidth | `number` | 自动分配时默认无上限，手动拖拽上限默认 `4000` |
| resizable | `boolean` | 是否允许拖拽调整列宽 |
| headerAlign | `TextAlign` | 表头文字对齐 |
| cellAlign | `TextAlign` | 单元格文字对齐 |
| fixed | `'left' \| 'right'` | 固定列方向。父列设置后子列会继承 |
| cellBgColor | `string` | 当前列的单元格背景色 |
| render | `(params: CellRenderParams) => void` | 自定义单元格绘制函数。有该函数时默认文本不再绘制 |
| renderHeader | `(params: HeaderCellRenderParams) => void` | 自定义表头单元格绘制函数。有该函数时默认标题文字和排序箭头均不绘制，完全由回调接管；对父级分组列和叶子列均有效 |
| children | `ColumnNode[]` | 多级表头子列 |
| sortable | `boolean` | 是否支持排序 |
| sorter | `(a, b) => number` | 自定义排序函数 |
| defaultSortOrder | `'asc' \| 'desc' \| null` | 初始排序状态 |
| cellOverflow | `'clip' \| 'ellipsis' \| 'wrap'` | 文本溢出处理方式 |
| maxLines | `number` | 折行时最大行数，`0` 表示不限 |
| tooltip | `boolean` | H5 悬浮或小程序点击时显示完整内容 |
| span | `(row, rowIndex) => CellSpan` | body 单元格动态合并配置 |

### CellRenderBase

`CellRenderParams` 和 `HeaderCellRenderParams` 共同继承的公共基础接口，包含坐标、样式和绘制相关的公共字段。

```ts
interface CellRenderBase {
  ctx: IRenderer
  x: number
  y: number
  width: number
  height: number
  align: TextAlign
  fontSize: number
  paddingX: number
  textColor: string
  drawText(text: string | number, color?: string): void
  drawCircle(cx: number, cy: number, r: number, color: string, opts?: CircleOptions): void
}
```

| 字段 | 含义 |
| --- | --- |
| ctx | 平台无关绘图接口实例 |
| x / y | 单元格左上角画布绝对坐标 |
| width / height | 单元格宽高（跨列/跨行时为合计值） |
| align | 单元格对齐方式 |
| fontSize | 当前字号 |
| paddingX | 水平内边距 |
| textColor | 主题文字颜色 |
| drawText | 按 align / paddingX 规则绘制文字。body 单元格遵循 `cellOverflow`（wrap/ellipsis/clip）分支；表头单元格单行绘制 |
| drawCircle | 在指定坐标绘制填充圆，与 `ILayerDrawHelper.drawCircle` 签名一致 |

### CellRenderParams

自定义列 `render` 和固定行 `cellRender` 会收到以下参数（继承 `CellRenderBase`）：

```ts
interface CellRenderParams extends CellRenderBase {
  row: RowData
  value: any
  rowIndex: number
  isHovered: boolean
  hoveredLocalX: number
  hoveredLocalY: number
  pressedAreaKey: string | null
  drawButtons(buttons: ActionButtonConfig[]): void
  registerClickArea(
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    onClick: (row: RowData, rowIndex: number) => void,
  ): void
}
```

几个常用能力：

- `drawText`：按列对齐和内边距绘制文本，遵循 `cellOverflow` 配置
- `drawCircle(cx, cy, r, color, opts?)`：在指定坐标绘制圆形；cx/cy 为画布绝对坐标，居中绘制时可用 `x + width/2`、`y + height/2`
- `drawButtons`：在普通表体列中绘制操作按钮并注册点击区域；固定行、固定列不适用
- `registerClickArea`：在普通表体列中注册局部点击区域。传入相对单元格左上角的偏移，不要再加 `x`、`y`

字段含义补充：

| 字段 | 含义 |
| --- | --- |
| ctx | 当前渲染器实例，可直接调用绘图 API |
| x / y | 单元格左上角坐标 |
| width / height | 单元格宽高 |
| row | 当前行数据对象 |
| value | 当前列在该行上的值 |
| rowIndex | 当前行索引 |
| align | 当前列最终文本对齐方式 |
| fontSize | 当前实际字号 |
| paddingX | 当前单元格水平内边距 |
| textColor | 当前默认文字颜色 |
| isHovered | 当前单元格所在行是否处于 hover 状态 |
| hoveredLocalX / hoveredLocalY | 指针位于单元格内部的相对坐标，未 hover 时通常为 `-1` |
| pressedAreaKey | 当前被按下的内部点击区域 key，没有则为 `null` |

### HeaderCellRenderParams

自定义表头 `renderHeader` 会收到以下参数（继承 `CellRenderBase`）：

```ts
interface HeaderCellRenderParams extends CellRenderBase {
  title: string
  column: ColumnNode
  isLeaf: boolean
  drawSortArrow(): void
  fillBackground(color: string, alpha?: number): void
  drawRect(x: number, y: number, w: number, h: number, color: string, alpha?: number): void
  drawRoundRect(x: number, y: number, w: number, h: number, radius: number, fillColor: string, strokeColor?: string, lineWidth?: number): void
}
```

| 字段 / 方法 | 含义 |
| --- | --- |
| title | 列的原始 `title` 值 |
| column | 当前列的 `ColumnNode` 配置对象 |
| isLeaf | 是否为叶子列（无 `children`） |
| drawText | 按 `align` / `paddingX` 规则绘制文字（继承自 `CellRenderBase`） |
| drawCircle | 在指定坐标绘制填充圆（继承自 `CellRenderBase`） |
| drawSortArrow | 绘制排序方向指示箭头。有此调用时才显示，否则不自动绘制 |
| fillBackground | 用指定颜色填充整个表头单元格背景（无需手动传坐标） |
| drawRect | 在任意坐标绘制填充矩形（支持透明度） |
| drawRoundRect | 绘制圆角矩形（填充 + 可选描边） |

> 所有绘制方法底层复用组件内部绘制原语，自动抹平 H5 / 小程序差异，无需直接操作 `ctx`。

### ActionButtonConfig

```ts
interface ActionButtonConfig {
  key: string
  label: string
  type?: 'button' | 'link'
  color?: string
  textColor?: string
  hoverColor?: string
  onClick?: (row: RowData, rowIndex: number) => void
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| key | `string` | 按钮唯一标识 |
| label | `string` | 按钮文案 |
| type | `'button' \| 'link'` | 展现样式，默认 `link` |
| color | `string` | 主色，默认 `#1890ff` |
| textColor | `string` | 按钮文字色，仅 `button` 模式下有效 |
| hoverColor | `string` | hover 时颜色 |
| onClick | `(row, rowIndex) => void` | 点击回调 |

### FixedRowDef

```ts
interface FixedRowDef {
  position: 'top' | 'bottom'
  data: RowData
  cellRender?: Record<string, (params: CellRenderParams) => void>
  spans?: Record<string, CellSpan>
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| position | `'top' \| 'bottom'` | 固定行位置 |
| data | `RowData` | 固定行数据 |
| cellRender | `Record<string, (params) => void>` | 指定列 key 的固定行自定义绘制，优先级高于列级 `render` |
| spans | `Record<string, CellSpan>` | 固定行单元格合并配置 |

### ProTableOptions

```ts
interface ProTableOptions {
  borderColor?: string
  headerBgColor?: string
  bodyBgColor?: string
  hoverRowBgColor?: string
  hoverColBgColor?: string
  stripedBgColor?: string
  textColor?: string
  fontSize?: number
  padding?: number | [number, number]
  rowBgColor?: (row: RowData, rowIndex: number) => string | undefined
  cellBgColor?: (row: RowData, rowIndex: number, colKey: string) => string | undefined
  selectionFillColor?: string
  selectionBorderColor?: string
  resizeHandleVisible?: boolean
}
```

实际默认值如下：

```ts
const defaults: ProTableOptions = {
  borderColor: '#e8e8e8',
  headerBgColor: '#fafafa',
  bodyBgColor: '#ffffff',
  hoverRowBgColor: '#f5f5f5',
  hoverColBgColor: '#f0f7ff',
  stripedBgColor: '#fafafa',
  textColor: '#333333',
  fontSize: 13,
  padding: [8, 8],
  selectionFillColor: 'rgba(24,144,255,0.12)',
  selectionBorderColor: '#1890ff',
  resizeHandleVisible: false,
}
```

说明：

- `padding` 支持 `number` 或 `[paddingY, paddingX]`
- 行高会按 `ceil(fontSize * 1.2) + paddingY * 2` 自动推导
- `rowBgColor` 是行级背景色回调
- 主区的 `options.cellBgColor` 优先于列级 `cellBgColor`，二者都可覆盖行背景
- `resizeHandleVisible` 当前实际默认值是 `false`

字段含义补充：

| 字段 | 含义 |
| --- | --- |
| borderColor | 单元格网格线颜色 |
| headerBgColor | 表头背景色 |
| bodyBgColor | 表体默认背景色 |
| hoverRowBgColor | 行 hover 时覆盖的背景色 |
| hoverColBgColor | 列 hover 时覆盖的背景色 |
| stripedBgColor | 斑马纹行背景色 |
| textColor | 默认文字颜色 |
| fontSize | 默认字号，会参与行高计算 |
| padding | 单元格内边距，控制内容与边框的距离 |
| rowBgColor | 按行动态返回背景色的回调 |
| cellBgColor | 按单元格动态返回背景色的回调 |
| selectionFillColor | 选区内部填充色 |
| selectionBorderColor | 选区边框颜色 |
| resizeHandleVisible | 是否绘制列宽/行高拖拽手柄指示条 |

### RowSelectionConfig

```ts
interface RowSelectionConfig {
  type?: 'checkbox' | 'radio'
  columnTitle?: string
  columnWidth?: number | string
  fixed?: boolean
  hideSelectAll?: boolean
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| type | `'checkbox' \| 'radio'` | 选择模式，默认 `checkbox` |
| columnTitle | `string` | 选择列表头标题。设置非空标题后不再绘制默认全选框 |
| columnWidth | `number \| string` | 选择列宽，默认 `40`。传字符串时会用 `parseInt` 解析 |
| fixed | `boolean` | 是否固定到左侧，默认 `true` |
| hideSelectAll | `boolean` | 隐藏表头全选框，仅 checkbox 模式且未设置 `columnTitle` 时有效 |

注意事项：

- `selectedRowKeys` 与 `row-select-change.indices` 使用的是当前分页切片内的索引，不是业务主键
- `selectAll()` 也只作用于当前页数据

### SelectionRange

```ts
interface SelectionRange {
  startRow: number
  endRow: number
  startColIndex: number
  endColIndex: number
}
```

`SelectionRange` 中的行索引是统一虚拟行索引：

- 负值：固定顶部行
- `0` 至当前表体行数减一：表体行
- 从当前表体行数开始：固定底部行

列索引按左固定区、主区、右固定区的显示顺序计算，启用行选择后还包含选择列。建议按这个顺序定义列，避免固定列与主区列交错。

字段含义补充：

| 字段 | 含义 |
| --- | --- |
| startRow | 选区起始行 |
| endRow | 选区结束行 |
| startColIndex | 选区起始列索引 |
| endColIndex | 选区结束列索引 |

说明：起止值不要求一定是左上到右下，消费时建议自己做一次 `min/max` 归一化。

### SortState

```ts
type SortOrder = 'asc' | 'desc' | null

interface SortState {
  key: string
  order: SortOrder
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| key | `string` | 当前排序列 key |
| order | `'asc' \| 'desc' \| null` | 排序方向 |

### TreeConfig

```ts
interface TreeConfig {
  childrenKey?: string
  indent?: number
  defaultExpandAll?: boolean
  defaultExpandedKeys?: Array<string | number>
  rowKey?: string
  treeColumnKey?: string
  lazy?: boolean
  loadChildren?: (row: RowData) => Promise<RowData[]>
  hasChildrenField?: string
  onLoadError?: (error: unknown, row: RowData) => void
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| childrenKey | `string` | 子节点字段名，默认 `children` |
| indent | `number` | 每级缩进像素，默认 `8` |
| defaultExpandAll | `boolean` | 初始是否展开全部 |
| defaultExpandedKeys | `Array<string \| number>` | 初始展开的 rowKey 列表 |
| rowKey | `string` | 行唯一键字段，默认 `id` |
| treeColumnKey | `string` | 显示树形缩进和展开图标的列 key，默认第一列叶子列 |
| lazy | `boolean` | 是否启用懒加载树 |
| loadChildren | `(row) => Promise<RowData[]>` | 懒加载时首次展开节点所调用的异步方法 |
| hasChildrenField | `string` | 标识可展开节点的字段名，默认 `hasChildren` |
| onLoadError | `(error: unknown, row: RowData) => void` | 懒加载 `loadChildren` 抛出异常时的回调；展开状态自动恢复为收起，可在此提示用户或上报错误 |

行为说明：

- 懒加载模式下，首次展开某个节点时会调用 `loadChildren`
- 加载过程中会给该行注入 `__loading__ = true`
- `toggleExpand(rowKey)` 传的是 rowKey 值，不是行索引

### PaginationConfig

```ts
interface PaginationConfig {
  current: number
  pageSize: number
  total: number
  pageSizeOptions?: number[]
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| current | `number` | 当前页码，从 1 开始 |
| pageSize | `number` | 每页条数 |
| total | `number` | 用于计算总页数，建议与本地数据长度一致。仅传服务端总数不会关闭本地切片 |
| pageSizeOptions | `number[]` | 每页条数备选值，仅作为配置数据保存，组件本身不渲染分页器 |

行为说明：

- 不传 `pagination` 时，组件直接使用全量数据
- 传入 `pagination` 时，组件对当前数据执行切片
- 组件提供分页方法和 `page-change` 事件，但不提供内置分页栏 UI

### OverlayDrawPayload

`bodyOverlayDraw`、`fixedTopOverlayDraw`、`fixedBottomOverlayDraw` 会收到以下 payload，继承 `ILayerDrawHelper` 全部方法并额外提供底层渲染器：

```ts
interface OverlayDrawPayload extends ILayerDrawHelper {
  renderer: IRenderer
}

interface ILayerDrawHelper {
  // ─── 坐标查询 ────────────────────────────────────────────
  getColIndexByKey(key: string): number
  getCellRect(colIndex: number, rowIndex: number): { x: number; y: number; w: number; h: number }
  getCellCenter(colIndex: number, rowIndex: number): { x: number; y: number }
  getCellRadius(colIndex: number): number
  getRowHeight(rowIndex: number): number
  getRowCount(): number
  getColCount(): number
  getColBounds(colIndex: number): { x: number; w: number }
  getRowBounds(rowIndex: number): { y: number; h: number }
  visibleRowRange: Readonly<{ start: number; end: number }>
  visibleColRange: Readonly<{ start: number; end: number }>
  isRowVisible(rowIndex: number): boolean
  isColVisible(colIndex: number): boolean

  // ─── 基础几何 ────────────────────────────────────────────
  drawCircle(x: number, y: number, r: number, color: string, opts?: CircleOptions): void
  drawRoundRect(x: number, y: number, w: number, h: number, radius: number, fillColor: string, strokeColor?: string, lineWidth?: number): void
  drawPolyline(points: Array<{ x: number; y: number }>, color: string, lineWidth?: number): void
  drawSmoothLine(points: Array<{ x: number; y: number }>, color: string, lineWidth?: number): void
  drawArea(points: Array<{ x: number; y: number }>, baseY: number, fillColor: string, alpha?: number): void
  drawRect(x: number, y: number, w: number, h: number, color: string, alpha?: number): void

  // ─── 辅助线 ──────────────────────────────────────────────
  drawHLine(x1: number, x2: number, y: number, color: string, lineWidth?: number, dash?: number[]): void
  drawVLine(x: number, y1: number, y2: number, color: string, lineWidth?: number, dash?: number[]): void
  drawLine(x1: number, y1: number, x2: number, y2: number, color: string, lineWidth?: number): void

  // ─── 文字 ────────────────────────────────────────────────
  drawText(text: string, x: number, y: number, opts?: DrawTextOptions): void
  measureText(text: string, fontSize?: number): number

  // ─── 单元格便捷系列 ───────────────────────────────────────
  drawCellBg(colIndex: number, rowIndex: number, color: string): void
  drawCellCircle(colIndex: number, rowIndex: number, color: string, opts?: CircleOptions): void
  drawCellText(colIndex: number, rowIndex: number, text: string, opts?: DrawTextOptions): void
  drawCellBadge(colIndex: number, rowIndex: number, text: string, bgColor: string, textColor?: string): void
  drawColBg(colIndex: number, color: string, alpha?: number): void
  drawRowBg(rowIndex: number, color: string, alpha?: number): void
}
```

用这些方法可以画趋势线、角标、热力区块和[跨列排期](#跨列排期)。覆盖层只显示在非固定列范围内。`isColVisible()` 对固定列返回 `true` 不代表覆盖层能穿过固定区的裁剪边界。

**绘制参数**

| 类型 | 字段 | 用途 |
| --- | --- | --- |
| `CircleOptions` | `text`、`textColor`、`strokeColor`、`strokeWidth` | 圆心文字、文字颜色与描边 |
| `DrawTextOptions` | `color`、`fontSize`、`align`、`baseline` | 文字颜色、字号、水平对齐和垂直基线 |
| `CellRect` | `x`、`y`、`w`、`h`（均为必填数字） | `getCellRect` 返回的逻辑像素矩形 |

**坐标查询**：

| 方法 | 含义 |
| --- | --- |
| getColIndexByKey | 根据列 key 找到叶子列索引，O(1)，未找到返回 `-1` |
| getCellRect | 获取单元格逻辑矩形（不含滚动偏移） |
| getCellCenter | 获取单元格中心点坐标 |
| getCellRadius | 按列宽与基础行高计算圆形徽标半径。变高行可用 `getCellRect` 自行计算 |
| getRowHeight | 获取指定行行高，body 区支持可变行高 |
| getRowCount | 当前区域行数 |
| getColCount | 当前区域列数（fixedLeft + main + fixedRight 合计） |
| getColBounds | 指定列的 `{ x, w }`，适合绘制跨行列分隔线 |
| getRowBounds | 指定行的 `{ y, h }`，适合绘制跨列行背景 |
| visibleRowRange | 当前可见行范围 `{ start, end }`（body 含 overscan）。`draw*` 系列已内置跳过逻辑，仅在需要跳过 JS 侧自定义计算时手动读取 |
| visibleColRange | 当前可见主区列范围 `{ start, end }`（绝对索引）。fixedLeft/Right 列不受此约束 |
| isRowVisible | 判断行索引是否在可见范围内，`draw*` 系列已内置，通常不需手动调用 |
| isColVisible | 判断列索引是否在可见范围内，fixedLeft/Right 恒返回 `true` |

**绘制原语**：

| 方法 | 含义 |
| --- | --- |
| drawCircle | 在指定坐标绘制填充圆；`opts.text` 居中文字，`opts.strokeColor` 描边环 |
| drawRoundRect | 绘制圆角矩形（填充 + 可选描边），兼容全平台 |
| drawPolyline | 按点集绘制折线（直线段） |
| drawSmoothLine | Catmull-Rom 平滑曲线，适合趋势折线图 |
| drawArea | 折线下方填充面积图，配合 `drawSmoothLine` 使用 |
| drawRect | 绘制任意填充矩形（支持 alpha 透明度） |
| drawHLine / drawVLine | 水平 / 垂直辅助线，可设虚线 |
| drawLine | 任意方向直线（含斜线） |
| drawText | 在任意坐标绘制文字，支持颜色、字号、对齐、基线 |
| measureText | 估算文字像素宽度，用于动态布局计算 |

**单元格便捷系列**：

> 以下方法内置行列可见性判断，不在虚拟化可见窗口内的单元格会自动跳过 Canvas API 调用，无需外部过滤。

| 方法 | 含义 |
| --- | --- |
| drawCellBg | 填充指定单元格背景色 |
| drawCellCircle | 在单元格中心绘制填充圆（自动取内切圆半径） |
| drawCellText | 在单元格中心绘制文字（自动居中对齐） |
| drawCellBadge | 在单元格中绘制 pill 样式徽章（自动计算文字宽度） |
| drawColBg | 填充指定列在当前区域内的所有行背景（单次 fillRect） |
| drawRowBg | 填充指定行跨所有列的背景（单次 fillRect） |

## 建议的类型导入方式

```ts
import type {
  RowData,
  ColumnNode,
  ProTableOptions,
  FixedRowDef,
  RowSelectionConfig,
  SelectionRange,
  SortState,
  TreeConfig,
  PaginationConfig,
  CellRenderBase,
  CellRenderParams,
  HeaderCellRenderParams,
  ActionButtonConfig,
  OverlayDrawPayload,
  CellRect,
  CircleOptions,
  DrawTextOptions,
} from '@/uni_modules/pro-table'
```

## 赞赏项目

如果这个组件帮你解决了报表开发中的问题，欢迎分享实际用例或反馈可复现的问题。也可以通过下方微信收款码自愿赞赏作者。

<p align="center">
  <img src="https://proui.xsbcme.cn/static/wxpay.png" alt="作者的微信赞赏收款码，非小程序体验码" width="168" style="max-width:100%;height:auto" />
</p>

<p align="center">
  <img src="https://proui.xsbcme.cn/static/logo.png" alt="ProUI 高性能跨端组件库" width="96" style="max-width:100%;height:auto" />
</p>

[返回快速开始](#快速开始) · [查看示例](#示例索引) · [API 速查](#组件参数) · [版本记录](https://proui.xsbcme.cn/changelog/)
