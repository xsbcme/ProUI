<template>
  <view class="page-root">
    <view class="status-bar-fill" :style="{ height: statusBarH + 'px' }" />
    <scroll-view class="page" scroll-y>

    <!-- ── 头部 ── -->
    <view class="header">
      <view class="header-brand">
        <image class="header-logo" src="/static/logo.png" mode="aspectFit" />
        <view class="header-title-wrap">
          <text class="header-title">ProUI</text>
          <view class="header-badge"><text class="badge-text">Components</text></view>
        </view>
      </view>
      <text class="header-desc">面向 uni-app 和 Vue 3 的高性能跨端组件库。打开 pro-table，体验大数据表格、固定列与自定义绘制。</text>
      <view class="header-author">
        <text class="author-icon">✍</text>
        <text class="author-name">xsbcme</text>
        <view class="author-divider" />
        <text class="author-email">proui.xsbcme.cn</text>
      </view>
      <view class="header-stats">
        <view class="stat-item">
          <text class="stat-num">{{ components.length }}</text>
          <text class="stat-label">已发布组件</text>
        </view>
        <view class="stat-sep" />
        <view class="stat-item">
          <text class="stat-num">{{ demoTotal }}</text>
          <text class="stat-label">示例</text>
        </view>
        <view class="stat-sep" />
        <view class="stat-item">
          <text class="stat-num">多平台</text>
          <text class="stat-label">H5 / App / 小程序</text>
        </view>
      </view>
    </view>

    <!-- ── 组件入口列表 ── -->
    <view class="body">
      <view class="sec-hd">
        <view class="sec-line" />
        <text class="sec-text">组件列表</text>
        <view class="sec-line" />
      </view>

      <view
        v-for="comp in components"
        :key="comp.name"
        class="comp-card"
        hover-class="comp-card--press"
        hover-stay-time="80"
        @tap="navigate(comp.path)"
      >
        <view class="comp-card-icon">
          <text class="comp-card-icon-text">{{ comp.icon }}</text>
        </view>
        <view class="comp-card-body">
          <view class="comp-card-title">
            <text class="comp-card-name">{{ comp.name }}</text>
            <view class="comp-card-tag"><text class="comp-card-tag-text">{{ comp.tag }}</text></view>
          </view>
          <text class="comp-card-desc">{{ comp.desc }}</text>
          <view class="comp-card-meta">
            <text class="comp-card-meta-text">{{ comp.demoCount }} 个示例</text>
            <text class="comp-card-meta-dot">·</text>
            <text class="comp-card-meta-text">v{{ comp.version }}</text>
          </view>
        </view>
        <text class="comp-card-arrow">›</text>
      </view>

      <view class="coming-soon">
        <text class="coming-soon-text">🚧 更多组件正在开发中…</text>
      </view>
    </view>

    <!-- ── 底部版权 ── -->
    <view class="footer">
      <text class="footer-text">xsbcme · proui.xsbcme.cn</text>
      <text class="footer-copy">ProUI © 2026</text>
    </view>

  </scroll-view>
  </view>
</template>

<script lang="ts" setup>
import { version as tableVersion } from '@/uni_modules/pro-table/package.json'

const statusBarH = (() => { try { return uni.getSystemInfoSync().statusBarHeight ?? 0 } catch { return 0 } })()

interface ComponentEntry {
  name: string
  tag: string
  icon: string
  desc: string
  path: string
  version: string
  demoCount: number
}

// 已发布组件入口；后续新增组件追加到此即可
const components: ComponentEntry[] = [
  {
    name: 'pro-table',
    tag: 'Canvas',
    icon: '⊞',
    desc: '基于单画布分层架构的高性能表格组件，支持虚拟滚动、固定列、合并单元格、树形数据等',
    path: '/pages/pro-table/index/index',
    version: tableVersion,
    demoCount: 27,
  },
]

const demoTotal = components.reduce((total, component) => total + component.demoCount, 0)

function navigate(path: string) {
  uni.navigateTo({ url: path })
}
</script>

<style lang="scss" scoped>
.page-root {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.status-bar-fill {
  // 高度通过 JS API 内联样式注入，CSS 变量在小程序中不可靠
  background: #1677ff;  // 与下方 header 渐变的起始色相同，完美接缝
  flex-shrink: 0;
}

.page {
  flex: 1;
  min-height: 0;
  background: #f0f2f5;
}

// ── 头部 ──
.header {
  // 180deg 纵向渐变：顶边任意 x 位置均为 #1677ff，与 status-bar-fill 完美接缝
  background: linear-gradient(180deg, #1677ff, #0958d9);
  padding: 48rpx 36rpx 56rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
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
.header-author {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10rpx;
  margin-top: 4rpx;
}
.author-icon {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.7);
}
.author-name {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.9);
  font-weight: 600;
}
.author-divider {
  width: 1rpx;
  height: 22rpx;
  background: rgba(255, 255, 255, 0.3);
}
.author-email {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.7);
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
  padding: 0 24rpx 48rpx;
}

.sec-hd {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 36rpx 4rpx 20rpx;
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

// ── 组件入口卡片 ──
.comp-card {
  background: #fff;
  border-radius: 20rpx;
  padding: 28rpx 24rpx;
  margin-bottom: 20rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
  box-shadow: 0 2rpx 16rpx rgba(0, 0, 0, 0.06);

  &--press {
    opacity: 0.85;
    transform: scale(0.985);
  }
}
.comp-card-icon {
  width: 96rpx;
  height: 96rpx;
  border-radius: 20rpx;
  background: linear-gradient(135deg, #e6f4ff, #bae0ff);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 24rpx;
  flex-shrink: 0;
}
.comp-card-icon-text {
  font-size: 52rpx;
  color: #1677ff;
  line-height: 1;
}
.comp-card-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.comp-card-title {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12rpx;
}
.comp-card-name {
  font-size: 32rpx;
  font-weight: 700;
  color: #1a1a1a;
  letter-spacing: 0.5px;
}
.comp-card-tag {
  background: #e6f4ff;
  border-radius: 8rpx;
  padding: 2rpx 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.comp-card-tag-text {
  font-size: 20rpx;
  color: #1677ff;
  letter-spacing: 0.5px;
}
.comp-card-desc {
  font-size: 22rpx;
  color: #595959;
  line-height: 1.55;
  max-width: 100%;
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.comp-card-meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8rpx;
  margin-top: 4rpx;
}
.comp-card-meta-text {
  font-size: 20rpx;
  color: #bfbfbf;
}
.comp-card-meta-dot {
  font-size: 20rpx;
  color: #d9d9d9;
}
.comp-card-arrow {
  font-size: 44rpx;
  color: #d9d9d9;
  margin-left: 16rpx;
  line-height: 1;
}

.coming-soon {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48rpx 0 16rpx;
}
.coming-soon-text {
  font-size: 22rpx;
  color: #bfbfbf;
}

// ── 底部 ──
.footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  padding: 32rpx 0 64rpx;
}
.footer-text {
  font-size: 22rpx;
  color: #bfbfbf;
}
.footer-copy {
  font-size: 20rpx;
  color: #d9d9d9;
}
</style>
