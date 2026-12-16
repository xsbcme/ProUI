# 首发发布资料

## 可直接复制

- 标题：**开源 ProUI：用 Canvas 做一张 uni-app 多端表格**
- 专栏：**ProUI 组件开发与实战**
- 摘要：**手机上的表格既要横向看两周数据，又要固定门店、表头和合计。我把这些需求做成了开源的 uni-app 表格组件 pro-table：从一张门店日报出发，介绍安装、固定列、自定义绘制与行列虚拟化，也说明 Canvas 表格的使用边界。**
- 分类建议：前端。
- 标签候选：uni-app、Vue.js、TypeScript；按发布界面实际可选项和数量选择。
- 正文：[article.md](./article.md)。如果编辑器有独立标题输入框，只把第一个一级标题之后的内容粘贴进正文，避免重复标题。
- 封面：[cover.png](./assets/cover.png)，1200 × 675，自制排版，使用项目已有真实示例截图。以平台裁切预览为准。
- 关联组件：pro-table **1.0.12**。
- 当前状态：**本地稿件就绪，尚未创建线上专栏，也未发布文章。**

## 图片怎么上传

正文中的 `./assets/...` 是本地文件路径，粘贴到掘金后不能直接展示。先在编辑器上传下表图片，再把 Markdown 里的路径替换为上传后返回的图片地址；不要把本机 D 盘路径写进线上文章。

| 顺序 | 本地文件 | 正文位置 |
| --- | --- | --- |
| 封面 | [cover.png](./assets/cover.png) | 发布面板封面 |
| 1 | [frozen-scroll.gif](./assets/frozen-scroll.gif) | 开头：固定区双向滚动 |
| 2 | [sales-dashboard.png](./assets/sales-dashboard.png) | 门店经营日报 |
| 3 | [schedule.png](./assets/schedule.png) | 跨列排期 |
| 4 | [quick-start.png](./assets/quick-start.png) | 最小接入后的实际效果 |

图片使用普通 Markdown，宽度由阅读器控制。避免在文章里使用横排双图和固定像素宽度，手机端更容易阅读。如果 GIF 在编辑器中无法使用，可改用同目录的 [heatmap.png](./assets/heatmap.png)，并保留文中的交互示例链接；同时把图片说明改成静态图描述。

## 这篇怎样发布

1. 在自己的掘金账号中创建专栏，名称与简介取自 [column.json](../../column.json)。
2. 新建文章，填写标题和正文，上传图片并检查替换结果。
3. 选择实际可用的分类与技术标签，填写摘要、设置封面，将文章加入专栏。
4. 在预览里点击安装、文档、示例、GitHub 链接，确认分别去往正确页面。特别确认安装入口仍是 `https://ext.dcloud.net.cn/plugin?id=27742`。
5. 确认开头 GIF 能展示、代码块完整、标题不重复，再发布。原创声明与辅助创作说明按平台当时的实际要求如实填写。
6. 把真实文章 URL、专栏 URL 和发布时间记入元数据，然后再按需给 GitHub README、品牌站或官网增加“相关文章”入口。

## 代码和事实核对依据

正文以本地公开分支 `github-main` 的 `5e0e0615a34a4403239c3409e7078e90b651c0d1` 快照、模块版本 `1.0.12` 为依据；不将本地未提交改动写成新的已发布能力。

- 基础页面：[examples/quick-start.vue](./examples/quick-start.vue)，与正文完整 Vue 代码块一致。
- 进度条页面：[examples/progress-rate.vue](./examples/progress-rate.vue)，把正文中的替换列应用到完整页面。
- 原始基础示例：`uni_modules/pro-table/docs/examples/quick-start.vue`。
- 自定义绘制：`components/pro-table/types.ts` 中 `CellRenderParams`，以及 `renderer/IRenderer.ts`。
- 虚拟化实现：`hooks/useVirtualScroll.ts`；长表例子是 2,000 行，宽表例子是 150 个主区指标列。
- 平台和许可：模块 `package.json` 与 `LICENSE`；只写 H5、微信小程序、Android App-vue。
- 本次未重新跑多端真机。代码检查结果记录在工作区输出的验证报告中，不把代码解析通过表述为真机测试通过。

## 后续两篇可以继续写

- **固定列、多级表头和汇总行：用 pro-table 做一张两周订单热力图**。重点拆解数据结构、分组列与统计边界。
- **Canvas 表格的单元格不只是文字：折线、进度条与跨列任务条**。重点解释 `render`、平台绘图接口和覆盖层的分工。

首篇建立项目认知和接入路径，后续每篇只深入一个问题。新组件沿用相同专栏与模板。
