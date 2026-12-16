# ProUI 掘金内容

这里维护 ProUI 的掘金文章、发布资料和配图。组件说明继续在 `uni_modules/<组件>/readme.md` 维护，官网继续读取组件文档。本目录记录文章在某个版本下的叙述和素材，不参与 uni-app 编译。

## 专栏怎么建

建议单独创建「**ProUI 组件开发与实战**」，不要把专栏命名为 pro-table。ProUI 是持续扩展的组件库，后续新组件可沿用专栏、文章结构和视觉风格。掘金里对应“专栏”；每篇文章的分类、技术标签另选。

[专栏名称和简介](./column.json) 可直接复制到创建界面，[专栏配图](./column-cover-480x270.png) 作为视觉素材。上传配图为 480 × 270，原始 1200 × 675 大图保留在 column-cover.png，方便后续复用。

规划三个内容方向即可，无需为了每个组件创建一个新专栏：

| 内容方向 | 文章回答的问题 | 示例选题 |
| --- | --- | --- |
| 组件接入 | 我的项目怎么用？ | 用 pro-table 做一张可排序的门店报表 |
| 场景实战 | 一个业务问题怎么完成？ | 宽表滚动时，怎样保留门店、日期与合计 |
| 实现与维护 | 为什么这样设计，跨端差异怎么处理？ | 行列虚拟化与 Canvas 平台适配 |

组件名放进标题与目录，不把专栏拆碎。纯版本修复先写组件 changelog；有新的场景或可解释的技术变化时，再写独立文章。

## 当前文章

| 日期 | 组件 / 版本 | 文章 | 本地状态 |
| --- | --- | --- | --- |
| 2026-12-15 | pro-table / 1.0.12 | [开源 ProUI：用 Canvas 做一张 uni-app 多端表格](./articles/2026-12-15-pro-table-introduction/article.md) | 稿件就绪，未发布 |

[首发发布资料](./articles/2026-12-15-pro-table-introduction/publish.md) 包含标题、摘要、标签建议、封面与图片上传顺序。[完整文章包](./articles/2026-12-15-pro-table-introduction/) 包含正文、封面、演示图片和与正文一致的 Vue 页面。

## 文件怎么放

```text
docs/publishing/juejin/
├── README.md
├── column.json
├── column-cover.png
├── templates/
│   ├── component-article.md
│   └── component-metadata.json
└── articles/
    └── 2026-12-15-pro-table-introduction/
        ├── article.md
        ├── metadata.json
        ├── publish.md
        ├── assets/
        └── examples/
```

- 文章目录：`YYYY-MM-DD-组件名-主题`，日期使用计划首次发布日期，实际发布时间单独记录。
- 正文：`article.md`，使用普通 Markdown 图片和标准代码块，避免依赖 HTML 尺寸、折叠区或多列表格布局。
- 配图：`assets/` 保存当前文章的快照。原始组件配图继续在模块 `docs/images/` 维护，后续组件改图不会改写旧文章叙述。
- 元数据：`metadata.json` 记录标题、摘要、组件版本、源码 commit 和图片来源。未创建的专栏、未发布的文章 URL 保留 `null`。
- 示例：`examples/` 保存与正文一致的 Vue 文件，完整业务示例链接到官网。

## 后续发布一个新组件

1. 先在组件模块完成源码、文档、示例和版本记录，确认公开版本。文章使用正式模块版本，避免项目私有后缀。
2. 复制 [文章模板](./templates/component-article.md) 和 [元数据模板](./templates/component-metadata.json)，建立新的文章目录。
3. 从一个具体场景切入，提供一份能直接运行的页面，明确平台、版本和使用边界。截图使用示例数据；性能数字注明测试条件，没有测量就不写帧率或对比结论。
4. 将安装入口替换为该组件自己的 DCloud 插件页。未上架的组件明确标注，不能复用 pro-table 的插件 ID 27742。文档与示例链接仍指向官网。
5. 在掘金上传封面、正文图片，再将本地图片地址替换成平台返回的地址。预览手机宽度，检查图片、代码和链接，然后发布到同一专栏。
6. 将真实专栏地址填入 `column.json`；将文章 URL 和发布时间填入文章元数据，并更新本页状态。正式上线的文章链接可再加入官网或项目 README。

## 安装与链接约定

- 安装：组件自己的 DCloud 插件市场页面。
- 官网内部阅读、示例跳转：仍使用 ProUI 自己的对应页面。
- 源码、Issue、Release：使用 ProUI GitHub。
- 不为文章另建站点，不将草稿当成已上线文章展示；本目录不改变官网构建与发布流程。
