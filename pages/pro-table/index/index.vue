<template>
  <view class="page-root">
    <view class="status-bar-fill" :style="{ height: statusBarH + 'px' }" />
    <scroll-view class="page" scroll-y>

    <!-- ── 头部 ── -->
    <view class="header">
      <view class="nav-bar">
        <view
          class="nav-back"
          hover-class="nav-back--press"
          hover-stay-time="80"
          @tap="goBack"
        >
          <text class="nav-back-icon">‹</text>
          <text class="nav-back-text">返回</text>
        </view>
      </view>
      <view class="header-brand">
        <image class="header-logo" src="/static/logo.png" mode="aspectFit" />
        <view class="header-title-wrap">
          <text class="header-title">pro-table</text>
          <view class="header-badge"><text class="badge-text">Canvas</text></view>
        </view>
      </view>
      <text class="header-desc">基于单画布分层架构的高性能 uni-app 表格组件</text>
      <view class="header-stats">
        <view class="stat-item">
          <text class="stat-num">{{ demoCount }}</text>
          <text class="stat-label">示例</text>
        </view>
        <view class="stat-sep" />
        <view class="stat-item">
          <text class="stat-num">多平台</text>
          <text class="stat-label">H5 / App / 小程序</text>
        </view>
        <view class="stat-sep" />
        <view class="stat-item">
          <text class="stat-num">单画布</text>
          <text class="stat-label">分层渲染</text>
        </view>
      </view>
    </view>

    <!-- ── 宫格卡片 ── -->
    <view class="body">
      <view v-for="section in groupedList" :key="section.title" class="section">
        <view class="sec-hd">
          <view class="sec-line" />
          <text class="sec-text">{{ section.title }}</text>
          <view class="sec-line" />
        </view>
        <view class="card-grid">
          <view v-for="(row, ri) in section.rows" :key="ri" class="card-row">
            <view
              v-for="item in row"
              :key="item.path"
              class="card-cell"
            >
              <view
                class="card"
                hover-class="card--press"
                hover-stay-time="80"
                @tap="navigate(item.path!)"
              >
                <text class="card-icon">{{ item.icon }}</text>
                <text class="card-name">{{ item.label }}</text>
                <text class="card-desc">{{ item.desc }}</text>
              </view>
            </view>
            <view v-for="pi in (3 - row.length)" :key="'ph' + pi" class="card-cell" />
          </view>
        </view>
      </view>
    </view>

  </scroll-view>
  </view>
</template>

<script lang="ts" setup>
const statusBarH = (() => { try { return uni.getSystemInfoSync().statusBarHeight ?? 0 } catch { return 0 } })()

interface DemoItem {
  section?: string
  path?: string
  icon?: string
  label?: string
  desc?: string
}

interface SectionGroup {
  title: string
  rows: DemoItem[][]
}

const demoList: DemoItem[] = [
  // ─── 基础功能 ─────────────────────────────────────────────────────
  { section: '基础功能' },
  { path: '/pages/pro-table/ct-basic/index',     icon: '📋', label: '基础表格',     desc: '列宽配置、对齐方式、cell-click 事件' },
  { path: '/pages/pro-table/ct-hover/index',     icon: '🖱️', label: '悬停高亮',     desc: '行/列悬停高亮，enableHover / enableColHover' },
  { path: '/pages/pro-table/ct-selection/index', icon: '🔲', label: '单元格选区',   desc: '点击选格，拖拽选范围，selection-change 事件' },
  { path: '/pages/pro-table/ct-style/index',     icon: '🖌️', label: '自定义样式',   desc: '斑马纹、行/列背景着色、多主题切换' },

  // ─── 表头 & 结构 ──────────────────────────────────────────────────
  { section: '表头 & 结构' },
  { path: '/pages/pro-table/ct-fixed-col/index',  icon: '📌', label: '多级表头 + 固定列', desc: '左右固定列、多级列分组（children）' },
  { path: '/pages/pro-table/ct-fixed-rows/index', icon: '🔒', label: '固定行',           desc: '顶/底固定行，行间 colspan / rowspan' },
  { path: '/pages/pro-table/ct-span/index',       icon: '⊞', label: 'Body 行合并',      desc: 'rowspan 跨行 + colspan 跨列，含虚拟滚动感知' },

  // ─── 大数据 & 性能 ────────────────────────────────────────────────
  { section: '大数据 & 性能' },
  { path: '/pages/pro-table/ct-virtual/index',     icon: '⚡', label: '行虚拟滚动', desc: '2000 行，仅渲染可见行，纵向流畅滚动' },
  { path: '/pages/pro-table/ct-virtual-col/index', icon: '↔️', label: '列虚拟滚动', desc: '150 列 + 200 行，行列双向虚拟滚动' },
  { path: '/pages/pro-table/ct-loading/index',     icon: '⏳', label: '加载状态',   desc: 'loading 动画层，初始/刷新双场景' },

  // ─── 单元格渲染 ───────────────────────────────────────────────────
  { section: '单元格渲染' },
  { path: '/pages/pro-table/ct-custom/index',       icon: '🎨', label: '自定义渲染',         desc: 'render 回调：彩色圆圈、等级文字着色' },
  { path: '/pages/pro-table/ct-overflow/index',     icon: '📝', label: '文字溢出控制',       desc: 'clip 截断 / ellipsis 省略号 / wrap 换行' },
  { path: '/pages/pro-table/ct-wrap-render/index',  icon: '🖍️', label: '多行文字着色', desc: 'render 回调结合 cellOverflow 按条件给文字染色，支持折行/省略' },
  { path: '/pages/pro-table/ct-tooltip/index',      icon: '💬', label: 'Tooltip 提示',       desc: '超长内容悬停/点击弹出，滚动自动隐藏' },

  // ─── 选择 & 排序 ──────────────────────────────────────────────────
  { section: '选择 & 排序' },
  { path: '/pages/pro-table/ct-rowselect/index',       icon: '☑️', label: '多选 Checkbox', desc: '表头全选/半选，v-model:selectedRowKeys' },
  { path: '/pages/pro-table/ct-rowselect-radio/index', icon: '🔘', label: '单选 Radio',    desc: '互斥单选，点击已选行可取消' },
  { path: '/pages/pro-table/ct-sort/index',            icon: '🔃', label: '列排序',         desc: '点击表头升/降序，支持自定义 sorter' },
  { path: '/pages/pro-table/ct-actions/index',         icon: '🖱️', label: '操作列按钮',     desc: 'render 绘制按钮，精准点击命中检测' },

  // ─── 高级交互 ────────────────────────────────────────────────────
  { section: '高级交互' },
  { path: '/pages/pro-table/ct-resize/index',   icon: '↔️', label: '列 / 行拖拽调整', desc: '拖动表头手柄调列宽，拖动行底边调行高' },
  { path: '/pages/pro-table/ct-loadmore/index', icon: '⬇️', label: '上拉加载更多',     desc: '滚至底部触发 load-more，模拟分页追加' },
  { path: '/pages/pro-table/ct-trend/index',    icon: '📈', label: '走势图 Overlay',  desc: 'body / fixed overlay 回调绘制折线、热力图' },
  { path: '/pages/pro-table/ct-tree/index',     icon: '🌳', label: '树形数据',         desc: '展开/折叠，层级缩进，lazy 异步加载' },

  // ─── 数据 & API ──────────────────────────────────────────────────
  { section: '数据 & API' },
  { path: '/pages/pro-table/ct-pagination/index', icon: '📑', label: '表格分页',         desc: '客户端/服务端分页，内置分页控件' },
  { path: '/pages/pro-table/ct-dynamic/index',    icon: '🔄', label: '动态数据',         desc: '运行时增删改数据、列变化、固定行切换' },
  { path: '/pages/pro-table/ct-api/index',        icon: '🔧', label: '组件 API',         desc: 'scrollToRow/Column、getSelection 等全部方法' },
  { path: '/pages/pro-table/ct-showcase/index',   icon: '🏆', label: '全功能综合展示',   desc: '200 行虚拟滚动·多级表头·固定·选区·Overlay' },

  // ─── 行业案例 ─────────────────────────────────────────────────────
  { section: '行业案例' },
  { path: '/pages/pro-table/ct-lottery/index', icon: '📊', label: '双区数字走势图', desc: '双区号码走势·频次热力·平滑折线·遗漏分析·圆点 Overlay' },
]

const demoCount = demoList.filter(item => item.path).length

function navigate(path: string) {
  uni.navigateTo({ url: path })
}

function goBack() {
  // 优先返回上一页；如果当前页是被直接打开的（无历史），则重定向到首页
  const pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack({ delta: 1 })
  } else {
    uni.reLaunch({ url: '/pages/index/index' })
  }
}

const groupedList = (() => {
  const result: SectionGroup[] = []
  let current: SectionGroup | null = null
  for (const item of demoList) {
    if (item.section) {
      current = { title: item.section, rows: [] }
      result.push(current)
    } else if (current) {
      const last = current.rows[current.rows.length - 1]
      if (!last || last.length === 3) {
        current.rows.push([item])
      } else {
        last.push(item)
      }
    }
  }
  return result
})()
</script>

<style lang="scss" scoped>
.page-root {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.status-bar-fill {
  background: #1677ff;
  flex-shrink: 0;
}

.page {
  flex: 1;
  min-height: 0;
  background: #f0f2f5;
}

// ── 头部 ──
.header {
  background: linear-gradient(180deg, #1677ff, #0958d9);
  padding: 48rpx 36rpx 56rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

// 返回栏
.nav-bar {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 8rpx;
}
.nav-back {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6rpx;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 28rpx;
  padding: 8rpx 20rpx 8rpx 14rpx;

  &--press {
    opacity: 0.7;
    transform: scale(0.96);
  }
}
.nav-back-icon {
  font-size: 36rpx;
  color: #fff;
  line-height: 1;
  font-weight: 600;
  margin-top: -4rpx;
}
.nav-back-text {
  font-size: 24rpx;
  color: #fff;
  letter-spacing: 1px;
}
.header-brand {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 18rpx;
}
.header-logo {
  width: 64rpx;
  height: 64rpx;
  border-radius: 14rpx;
  background: rgba(255, 255, 255, 0.18);
  padding: 6rpx;
  box-sizing: border-box;
}
.header-title-wrap {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 14rpx;
}
.header-title {
  font-size: 46rpx;
  font-weight: 700;
  color: #fff;
  letter-spacing: 1px;
}
.header-badge {
  background: rgba(255, 255, 255, 0.22);
  border-radius: 20rpx;
  padding: 4rpx 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.badge-text {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.9);
  letter-spacing: 1px;
}
.header-desc {
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.82);
  line-height: 1.6;
}
.header-stats {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 8rpx;
  background: rgba(255, 255, 255, 0.12);
  border-radius: 16rpx;
  padding: 20rpx 0;
}
.stat-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}
.stat-num {
  font-size: 28rpx;
  font-weight: 700;
  color: #fff;
}
.stat-label {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.65);
}
.stat-sep {
  width: 1rpx;
  height: 40rpx;
  background: rgba(255, 255, 255, 0.2);
}

// ── 内容 ──
.body {
  padding: 0 18rpx 48rpx;
}
.section {
  margin-bottom: 4rpx;
}
.sec-hd {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 36rpx 4rpx 16rpx;
}
.sec-line {
  flex: 1;
  height: 1rpx;
  background: #d9d9d9;
  margin: 0 12rpx;
}
.sec-text {
  font-size: 24rpx;
  color: #8c8c8c;
  white-space: nowrap;
  letter-spacing: 1px;
}

.card-row {
  display: flex;
  flex-direction: row;
  margin-bottom: 12rpx;
}
.card-cell {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  padding: 0 5rpx;

  &:first-child { padding-left: 0; }
  &:last-child  { padding-right: 0; }
}
.card {
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  background: #fff;
  border-radius: 20rpx;
  padding: 28rpx 10rpx 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 2rpx 16rpx rgba(0, 0, 0, 0.06);

  &--press {
    opacity: 0.85;
    transform: scale(0.96);
  }
}
.card-icon {
  font-size: 52rpx;
  line-height: 1;
  margin-bottom: 14rpx;
}
.card-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #1a1a1a;
  text-align: center;
  margin-bottom: 10rpx;
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.card-desc {
  font-size: 20rpx;
  color: #8c8c8c;
  text-align: center;
  line-height: 1.6;
  max-width: 100%;
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
</style>
