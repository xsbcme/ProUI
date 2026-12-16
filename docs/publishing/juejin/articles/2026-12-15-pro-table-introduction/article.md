# 开源 ProUI：用 Canvas 做一张 uni-app 多端表格

做移动端报表时，最让我头疼的往往不是把数据列出来，而是**怎么在一块小屏幕里，把一张宽表读明白**。

比如一张门店日报：左边要看门店名，中间要对比两周的数据，右边还要保留合计。用户向下滑，希望日期表头一直在；向右滑，又不能忘记这行是哪家门店。最好还能直接看到近期趋势，而不是在表格和图表页面之间反复跳转。

我把这类需求整理成了一个组件：**pro-table**。它也是我开源的 uni-app 组件库 **ProUI** 中，目前比较完整的一个组件。

这篇先从实际效果讲起，再接入一张能排序、能固定列的门店报表，最后说说为什么选择 Canvas，以及它有哪些使用边界。

![ProUI pro-table：固定列、分组表头与底部汇总行的双向滚动演示](./assets/frozen-scroll.gif)

*上图是订单热力图：向右查看第二周、向下浏览其他门店时，两侧固定列、顶部表头与底部合计仍保留在对应区域。图片中的数据均为演示数据。*

想先上手体验，可以打开 [ProUI 在线示例](https://proui.xsbcme.cn/examples/)。H5 示例使用本地演示数据，不需要登录或连接业务后端。

## 先说明 ProUI 和 pro-table 的关系

**ProUI 是组件库项目，pro-table 是其中的表格组件。** 后续组件会放在同一个项目下，分别维护各自的用法和示例；这篇介绍的具体功能属于 pro-table，不代表库里已经有一整套成熟组件。

目前这张表格使用 **Vue 3 + TypeScript**，面向 **H5、微信小程序和 Android App-vue**。当前版本不适用于 uni-app x 或 nvue 页面，iOS App 和其他小程序平台暂不作为本文支持范围。

项目已经采用 **MIT 许可证**开源，支持使用、修改和商用；分发源码或其重要部分时，需要保留版权和许可声明。

## 一张表格，能放下哪些业务场景？

### 1. 门店经营日报：数字旁边直接看趋势

![门店经营日报：销售额、近 14 日趋势、日环比和目标完成率](./assets/sales-dashboard.png)

日报里除了销售额和订单数，还能直接画出近 14 日趋势和目标完成率。

这张图里的折线、进度条、状态圆点都在表格的 Canvas 上绘制，没有额外嵌入图表组件。对读报表的人来说，沿着同一行就能看到“卖了多少、最近怎么样、有没有达标”。

[打开日报示例和完整源码](https://proui.xsbcme.cn/examples/dashboard/#source)

### 2. 两周订单热力图：保留上下文，再看更多数据

开头的动图对应另一类需求：**列很多，但阅读时必须知道自己在看谁、看哪一天。**

这个例子把日期按两周分组，门店固定在左侧，两周合计固定在右侧，底部再放当天的汇总。数字仍然保留，同时用背景颜色表达数量变化。

多级表头、固定列、固定汇总行和背景色不是单独的演示点，它们需要一起工作，才是一张实际可读的报表。

[打开热力图示例和完整源码](https://proui.xsbcme.cn/examples/heatmap/#source)

### 3. 排期与树表：同一个绘制基础，换一种数据表达

![新店筹备排期：任务条跨越多个日期列](./assets/schedule.png)

排期示例利用覆盖层把一个任务画到多个日期列上。这里展示的是跨列绘制能力，可以用来表达任务区间；业务上的依赖关系、冲突检测和排程规则仍由项目自己处理。

另一种场景是从大区展开到门店。组件支持树形数据、展开收起与行选择，可以用来组织分级报表。

[查看跨列排期](https://proui.xsbcme.cn/examples/schedule/) · [查看树形选择](https://proui.xsbcme.cn/examples/tree/)

## 在 uni-app 中接入第一张报表

### 第一步：从 DCloud 插件市场安装

在 HBuilderX 中打开你的 **uni-app Vue 3 项目**，进入下面的组件页：

**[DCloud 插件市场 · 安装 pro-table](https://ext.dcloud.net.cn/plugin?id=27742)**

选择「下载插件并导入HBuilderX」，导入到目标项目。已有项目接入组件时，选择插件导入即可。

导入后确认模块目录存在：

- HBuilderX 工程：`uni_modules/pro-table/`。
- CLI 工程：`src/uni_modules/pro-table/`。

组件安装以插件市场为入口；GitHub 提供源码、版本记录和问题反馈，官网提供详细文档和在线示例。

### 第二步：放入一个 Vue 页面

下面是可以直接放进页面的完整例子。组件使用显式导入，父容器也给出了实际高度。

```vue
<template>
  <view class="report">
    <pro-table
      class="grid"
      :columns="columns"
      :data="rows"
      :options="options"
      :enable-striped="true"
      @cell-click="onCellClick"
    />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type {
  ColumnNode,
  ProTableOptions,
  RowData,
} from '@/uni_modules/pro-table'

const columns: ColumnNode[] = [
  { key: 'store', title: '门店', width: 98, fixed: 'left' },
  {
    key: 'sales',
    title: '销售额（元）',
    minWidth: 126,
    sortable: true,
    cellAlign: 'right',
    render: ({ value, drawText }) => drawText('¥' + value),
  },
  {
    key: 'orders',
    title: '订单数',
    minWidth: 92,
    cellAlign: 'right',
    sortable: true,
  },
  {
    key: 'rate',
    title: '完成率',
    minWidth: 96,
    cellAlign: 'center',
    render: ({ value, drawText }) => {
      drawText(value + '%', value >= 100 ? '#08795b' : '#235ac4')
    },
  },
]

const rows = ref([
  { id: 1, store: '滨江店', sales: 28640, orders: 216, rate: 106 },
  { id: 2, store: '湖畔店', sales: 19520, orders: 148, rate: 92 },
  { id: 3, store: '南山店', sales: 32160, orders: 253, rate: 118 },
  { id: 4, store: '云港店', sales: 24800, orders: 183, rate: 97 },
  { id: 5, store: '西街店', sales: 15960, orders: 127, rate: 85 },
])

const options: ProTableOptions = {
  fontSize: 14,
  padding: [12, 12],
  textColor: '#203451',
  headerBgColor: '#e9f1ff',
  stripedBgColor: '#f6f9ff',
  borderColor: '#dfe7f4',
}

function onCellClick({
  row,
  isHeader,
}: {
  row: RowData | null
  isHeader: boolean
}) {
  if (!isHeader && row) {
    uni.showToast({
      title: row.store + ' · ' + row.orders + ' 单',
      icon: 'none',
    })
  }
}
</script>

<style scoped>
.report {
  height: 246px;
  min-width: 0;
}
.grid {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
```

运行后，连续点击两次「销售额（元）」可以切到降序，第一行应是南山店；点击该行，会出现「南山店 · 253 单」的提示。

![快速开始示例：销售额降序排列，完成率按条件着色](./assets/quick-start.png)

这段代码里有三个接入细节：

1. **数据里保留数字。** `sales` 存储 `32160`，`render` 才补上货币符号，排序时比较的仍是数值。
2. **固定列明确宽度。** 门店列设为 `98px`，其他列使用 `minWidth`。这张表最小需要 `412px`，在较窄的容器里保留横向滚动。
3. **容器必须有高度。** Canvas 需要测量绘制区域。页面空白时，先检查父容器是否有实际尺寸，再检查组件是否填满容器。

## 想把完成率画成进度条，需要再接一个图表库吗？

这个场景可以直接使用列的 `render`。

回调提供当前单元格的位置、尺寸、值，以及平台绘图接口。下面把上例中 `rate` 列的整个定义替换掉，就能在百分比左边绘制一条进度条：

```ts
{
  key: 'rate',
  title: '完成率',
  minWidth: 160,
  cellAlign: 'right',
  render({ ctx, x, y, width, height, value, drawText }) {
    const percent = Number(value) || 0
    const trackWidth = Math.max(0, width - 88)
    const top = y + height / 2 - 4

    ctx.setFillStyle('#dbe7f1')
    ctx.fillRect(x + 12, top, trackWidth, 8)

    ctx.setFillStyle(percent >= 100 ? '#08795b' : '#397de4')
    ctx.fillRect(
      x + 12,
      top,
      trackWidth * Math.max(0, Math.min(1, percent / 100)),
      8,
    )

    drawText(percent + '%')
  },
}
```

百分比超过 100 时，进度条填满，文字仍显示实际值。这只是展示策略，是否允许超额、超额怎么着色，仍由业务配置决定。

这里的 `ctx` 是组件封装的绘图接口 **IRenderer**，不是浏览器原生 `CanvasRenderingContext2D`。所以写法是 `ctx.setFillStyle(...)`，而不是直接给 `ctx.fillStyle` 赋值。

跨端组件的一个关键点，就是把这些差异放在组件内部处理，业务代码尽量围绕同一套接口表达。

## 为什么用 Canvas？性能又该怎么看？

做这个组件时，我希望把密集读数、固定区域和单元格里的图形放在同一个绘制体系里。Canvas 适合这种表达方式，但仅仅把表格画进 Canvas，并不会自动获得流畅体验。

pro-table 在实现上做了几件事：

- **行列两个方向的虚拟化。** 大表滚动时，根据视口计算可见行列及缓冲区，缩小主体绘制的迭代范围。固定区单独处理。
- **通过偏移信息定位。** 行列尺寸形成累计偏移，计算可见范围和命中位置时使用二分查找，减少高频交互中的逐项遍历。
- **布局与绘制分工。** 列宽、行高和固定区几何信息由布局部分维护，绘制层按当前布局与滚动位置工作。
- **平台适配。** 使用绘图接口和平台适配层处理不同 Canvas API、尺寸测量和触摸事件。

在线示例中可以分别查看 [2,000 行的长表](https://proui.xsbcme.cn/examples/ct-virtual/) 和 [150 个主区指标列的宽表](https://proui.xsbcme.cn/examples/ct-virtual-col/)。

**这两个数字是示例数据规模，不是性能上限，也不是跨设备的帧率承诺。** 数据量大时，数据处理、布局计算、文字测量和自定义绘制仍有成本。尤其是自定义 `render`，尽量只负责绘制，把请求、排序和复杂统计放在绘制回调之外。

如果要判断是否适合自己的项目，建议用实际列宽、真实数据结构和目标设备打开示例验证。

## 哪些需求适合它，哪些要换一种方案？

如果主要是手机报表、指标矩阵、宽表对比，或者希望把趋势线、色块、任务区间直接放进表格，pro-table 值得一试。

但 Canvas 单元格不是 DOM 节点。浏览器原生文字选择、屏幕阅读器语义，以及每格都常驻一个输入框这类体验，需要另外设计。如果页面核心就是大量原生表单控件，应该先评估 DOM 表格。

偶尔修改某条记录，可以在点击单元格后打开表格外的表单，再把结果更新到行数据中。

另外，排序、分页和汇总也都有业务边界：表格可以负责展示和交互，但“按全量还是当前页统计”“服务端如何分页”仍需要项目明确约定。

## 文档、安装和后续更新放在哪里？

目前 ProUI 官网已经整理了组件文档、API、常见问题和可运行的在线示例。文章负责把一个场景讲明白，完整接口会继续放在官网维护。

| 想做什么 | 入口 |
| --- | --- |
| 安装 pro-table 到 uni-app 项目 | [DCloud 插件市场](https://ext.dcloud.net.cn/plugin?id=27742) |
| 查属性、事件、实例方法和使用细节 | [pro-table 详细文档](https://proui.xsbcme.cn/components/pro-table/) |
| 直接操作表格、对照完整源码 | [在线示例中心](https://proui.xsbcme.cn/examples/) |
| 阅读源码、反馈问题 | [GitHub · ProUI](https://github.com/xsbcme/ProUI) |

后续我会在「**ProUI 组件开发与实战**」这个系列里，继续分享宽表布局、树形数据、自定义绘制，以及新组件的接入和实现。

如果你准备把它用进项目，可以先拿一张自己的报表试试。遇到问题时，在 [GitHub Issues](https://github.com/xsbcme/ProUI/issues) 带上组件版本、运行平台和最小复现步骤，会更方便定位。
