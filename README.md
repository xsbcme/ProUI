<p align="center">
  <a href="https://proui.xsbcme.cn/"><img src="./.github/assets/proui.png" width="100%" alt="ProUI · 面向 uni-app 的高性能跨端组件库，基于 Vue 3 和 TypeScript" /></a>
</p>

<p align="center">
  <a href="https://proui.xsbcme.cn/"><strong>官网</strong></a>　·　
  <a href="https://proui.xsbcme.cn/examples/"><strong>在线示例</strong></a>　·　
  <a href="https://proui.xsbcme.cn/components/pro-table/"><strong>表格文档</strong></a>　·　
  <a href="https://proui.xsbcme.cn/changelog/">更新日志</a>　·　
  <a href="./LICENSE">MIT 许可</a>
</p>

**ProUI** 是面向 uni-app 的跨端组件库。这个仓库同时提供组件源码和可运行的 Vue 3 示例工程。首个组件 **`pro-table`** 专注于在小屏幕上查看长表、对比多列数据，以及直接在单元格里绘制趋势图。

## 横向看两周，纵向看门店

点击动图打开订单热力图，向左滑到第二周。门店名留在左侧，合计留在右侧，向下滚动时仍能看到日期和底部总数。深蓝色代表订单较多的日子。

<p align="center">
  <a href="https://proui.xsbcme.cn/examples/heatmap/"><img src="./uni_modules/pro-table/docs/images/frozen-scroll.gif" width="746" alt="订单热力图滚动演示：日期分组、门店列、两周合计列和底部汇总行保持可见" /></a>
</p>

<p align="center">
  <a href="https://proui.xsbcme.cn/examples/heatmap/"><strong>打开交互版 →</strong></a>　·　
  <a href="./uni_modules/pro-table/docs/examples/heatmap.vue">查看 Vue 源码</a>　·　
  <a href="https://proui.xsbcme.cn/examples/ct-showcase/">体验综合示例</a>
</p>

`pro-table` 把表头、表体、固定区和交互反馈分层绘制到同一张 Canvas 上。行列虚拟滚动让绘制范围跟着视口移动。你可以先传入 `columns` 和 `data`，再为需要强调的列添加绘制逻辑。

## 同一个组件，三种报表

### 经营日报 · 把两周走势放进一行

<p align="center">
  <a href="https://proui.xsbcme.cn/examples/dashboard/"><img src="./uni_modules/pro-table/docs/images/sales-dashboard.png" width="900" alt="门店经营日报：销售额、14 日折线、环比与目标完成率" /></a>
</p>

按销售额排序后，沿着同一行就能读出门店的近期趋势和目标完成率。折线与进度条通过列的 `render` 绘制，无需额外的图表库。 [运行日报](https://proui.xsbcme.cn/examples/dashboard/) · [查看源码](./uni_modules/pro-table/docs/examples/dashboard.vue)

<table>
  <tr>
    <th width="50%">新店排期 · 一条任务跨多天</th>
    <th width="50%">区域汇总 · 从大区展开到门店</th>
  </tr>
  <tr>
    <td align="center"><a href="https://proui.xsbcme.cn/examples/schedule/"><img src="./uni_modules/pro-table/docs/images/schedule.png" width="100%" alt="新店筹备的跨列任务条" /></a></td>
    <td align="center"><a href="https://proui.xsbcme.cn/examples/tree/"><img src="./uni_modules/pro-table/docs/images/tree-select.png" width="100%" alt="展开大区节点并勾选门店" /></a></td>
  </tr>
  <tr>
    <td align="center"><a href="https://proui.xsbcme.cn/examples/schedule/">体验跨列绘制</a> · <a href="./uni_modules/pro-table/docs/examples/schedule.vue">源码</a></td>
    <td align="center"><a href="https://proui.xsbcme.cn/examples/tree/">体验树形选择</a> · <a href="./uni_modules/pro-table/docs/examples/tree.vue">源码</a></td>
  </tr>
</table>

## 在自己的项目里安装 pro-table

1. 在 HBuilderX 中打开目标 **uni-app Vue 3** 项目。
2. 前往 **[DCloud 插件市场 · 安装 pro-table](https://ext.dcloud.net.cn/plugin?id=27742)**，点击「下载插件并导入HBuilderX」，选择你的项目。接入已有项目时，不要选择「使用 HBuilderX 导入示例项目」。
3. 确认项目中已有 `uni_modules/pro-table/`，将下面的代码放入一个 Vue 页面。CLI 工程的模块目录位于 `src/uni_modules/`。

```vue
<template>
  <view class="report">
    <pro-table class="grid" :columns="columns" :data="rows" />
  </view>
</template>

<script setup lang="ts">
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type { ColumnNode } from '@/uni_modules/pro-table'

const columns: ColumnNode[] = [
  { key: 'store', title: '门店', width: 100, fixed: 'left' },
  { key: 'sales', title: '销售额（元）', minWidth: 136, sortable: true, cellAlign: 'right' },
  { key: 'orders', title: '订单数', minWidth: 100, cellAlign: 'right' },
]
const rows = [
  { id: 1, store: '滨江店', sales: 28640, orders: 216 },
  { id: 2, store: '湖畔店', sales: 19520, orders: 148 },
  { id: 3, store: '南山店', sales: 32160, orders: 253 },
]
</script>

<style scoped>
.report { height: 220px; min-width: 0; }
.grid { display: block; width: 100%; height: 100%; }
</style>
```

**试一试：** 连点两次「销售额（元）」，南山店应排在第一行。如果看不到表格，先检查父容器是否有实际高度，再检查组件是否填满容器。

[完整入门示例](https://proui.xsbcme.cn/examples/quick-start/) · [带金额格式与点击反馈的源码](./uni_modules/pro-table/docs/examples/quick-start.vue) · [参数、事件和实例方法](./uni_modules/pro-table/readme.md#接口参考)

## 按需求找示例

[在线示例中心](https://proui.xsbcme.cn/examples/) 收录 **32 个示例**：27 个工程内的功能演示，以及 5 个可独立阅读的业务示例。下表中的行列数是示例数据规模，不是性能上限。

| 想解决的问题 | 直接运行 | 对照源码 |
| --- | --- | --- |
| 长表和宽表怎样滚动？ | [2,000 行](https://proui.xsbcme.cn/examples/ct-virtual/) · [150 个指标](https://proui.xsbcme.cn/examples/ct-virtual-col/) | [行虚拟滚动](./pages/pro-table/ct-virtual/index.vue) · [列虚拟滚动](./pages/pro-table/ct-virtual-col/index.vue) |
| 分组表头如何与固定列配合？ | [多级表头](https://proui.xsbcme.cn/examples/ct-fixed-col/) · [合并单元格](https://proui.xsbcme.cn/examples/ct-span/) | [固定列](./pages/pro-table/ct-fixed-col/index.vue) · [合并规则](./pages/pro-table/ct-span/index.vue) |
| 怎样选择和调整一片数据？ | [框选](https://proui.xsbcme.cn/examples/ct-selection/) · [拖动行高列宽](https://proui.xsbcme.cn/examples/ct-resize/) | [选区](./pages/pro-table/ct-selection/index.vue) · [尺寸调整](./pages/pro-table/ct-resize/index.vue) |
| 怎样分批获取数据？ | [分页](https://proui.xsbcme.cn/examples/ct-pagination/) · [上拉加载](https://proui.xsbcme.cn/examples/ct-loadmore/) | [分页配置](./pages/pro-table/ct-pagination/index.vue) · [追加数据](./pages/pro-table/ct-loadmore/index.vue) |

> **选型提示**：Canvas 适合密集读数、对比和绘图。如果每个单元格都要常驻输入框或支持原生文字选择，优先考虑 DOM 表格。偶尔编辑时，可以在点击单元格后打开外部表单，再将结果写回行数据。

## 在本地运行 ProUI

示例工程使用本地演示数据，不需要启动后端，也不需要在仓库根目录执行 `npm install`。

1. 下载或克隆本仓库，用 HBuilderX 打开含 `manifest.json` 和 `pages.json` 的根目录。仓库已包含组件，不必重复安装。
2. 选择「运行 → 运行到浏览器」，从首页进入 **pro-table**，选择一个示例。
3. 调试微信小程序或 Android App-vue 时，先在 `manifest.json` 中配置自己的应用标识，再运行到对应平台。涉及触摸和横竖屏切换的改动请在真机复测。

当前面向 **H5、微信小程序和 Android App-vue**，使用 Vue 3，不适用于 uni-app x 或 nvue 页面。

<details>
<summary><strong>在微信中扫码体验</strong></summary>

<p align="center">
  <img src="./static/wxqrcode.png" alt="ProUI 微信小程序体验码" width="180" /><br />
  用微信扫一扫，试试横向拖动、长按框选和横竖屏切换。
</p>
</details>

## 从源码开始贡献

| 入口 | 适合从这里开始的工作 |
| --- | --- |
| [示例导航](./pages/pro-table/index/index.vue) · [页面注册](./pages.json) | 增加功能演示、复现平台差异 |
| [业务示例](./uni_modules/pro-table/docs/examples/) | 对照经营日报、热力图、排期和树表的完整页面 |
| [组件入口](./uni_modules/pro-table/components/pro-table/pro-table.vue) · [类型定义](./uni_modules/pro-table/components/pro-table/types.ts) | 查找属性、事件和实例方法 |
| [虚拟滚动](./uni_modules/pro-table/components/pro-table/hooks/useVirtualScroll.ts) · [绘制层](./uni_modules/pro-table/components/pro-table/layers/) · [平台适配](./uni_modules/pro-table/components/pro-table/platform/) | 跟踪可见范围、绘制顺序与平台差异 |

反馈问题时，请附上 **组件版本、运行平台、最小复现步骤** 和预期结果。提交修复时，先修改 `uni_modules/pro-table/` 中的组件源码，再在对应示例里验证；对外接口有变化时，同步更新[组件文档](./uni_modules/pro-table/readme.md)和[版本记录](./uni_modules/pro-table/changelog.md)。

<details>
<summary>支持 ProUI</summary>

分享你的使用场景、补充一个能复现问题的示例，或改进一段文档，都能帮助项目。也可以自愿赞赏作者。

<p align="center"><img src="./static/wxpay.png" width="160" alt="作者微信赞赏码，非小程序体验码" /></p>
</details>

## 文章与内容维护

ProUI 的中文文章、专栏规划、配图与可复用模板集中在 [掘金内容目录](./docs/publishing/juejin/README.md) 维护。已发布文章以该目录记录的真实地址为准。

## 开源协议

ProUI 采用 [MIT 许可证](./LICENSE)。你可以使用、修改、分发和商用本项目。分发本软件的副本或实质性部分时，请保留原版权声明和许可声明。
