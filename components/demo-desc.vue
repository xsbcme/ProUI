<!--
  demo-desc.vue
  Demo 页说明弹窗组件。

  用法：
    <demo-desc>
      <view class="desc-row">
        <text class="badge blue">标签</text>
        <text class="desc-text">说明文字</text>
      </view>
    </demo-desc>

  - 渲染一个悬浮 ? 按钮（绝对定位在父容器右上角），不占用布局空间
  - 点击按钮 → 全屏遮罩 + 说明卡片；点遮罩或 ✕ 关闭
  - 父容器需设置 position: relative（通常 .page 已满足）
  - badge / desc-row / desc-text 样式由组件内部提供（:deep 透传到 slot）
-->
<template>
  <!-- ? 触发按钮，放置在 custom-navbar 的 #right 插槽内 -->
  <view class="dd-btn" @tap="show = true">
    <text class="dd-btn-text">?</text>
  </view>

  <!-- 全屏遮罩 -->
  <view v-if="show" class="dd-mask" @tap="show = false" />

  <!-- 说明卡片 -->
  <view v-if="show" class="dd-card" :style="cardStyle">
    <view class="dd-card-header">
      <text class="dd-card-title">说明</text>
      <view class="dd-card-close" @tap="show = false">
        <text class="dd-close-icon">✕</text>
      </view>
    </view>
    <view class="dd-card-body">
      <slot />
    </view>
  </view>
</template>

<script lang="ts" setup>
import { ref, computed, onMounted } from 'vue'
const show = ref(false)

// 横屏刘海屏：卡片左右边距需避让安全区，取 max(16, safeAreaInset + 8)
const safeLeft  = ref(16)
const safeRight = ref(16)
onMounted(() => {
  try {
    const ins = (uni.getSystemInfoSync() as any).safeAreaInsets ?? {}
    safeLeft.value  = Math.max(16, (ins.left  ?? 0) + 8)
    safeRight.value = Math.max(16, (ins.right ?? 0) + 8)
  } catch {}
})
const cardStyle = computed(() => ({
  left:  safeLeft.value  + 'px',
  right: safeRight.value + 'px',
}))
</script>

<style lang="scss" scoped>
/* ── 触发按钮 ─────────────────────────────────────────────────────────── */
.dd-btn {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgba(24, 144, 255, 0.12);
  border: 1px solid rgba(24, 144, 255, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
}

.dd-btn-text {
  font-size: 12px;
  font-weight: 700;
  color: #1677ff;
  line-height: 1;
}

/* ── 遮罩 ────────────────────────────────────────────────────────────── */
.dd-mask {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(0, 0, 0, 0.35);
}

/* ── 说明卡片 ─────────────────────────────────────────────────────────── */
.dd-card {
  position: fixed;
  /* left / right 由 :style 动态设置，避让安全区 */
  top: 50%;
  transform: translateY(-50%);
  z-index: 201;
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
}

.dd-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px 10px;
  border-bottom: 1px solid #f0f0f0;
}

.dd-card-title {
  font-size: 15px;
  font-weight: 600;
  color: #222;
}

.dd-card-close {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #f5f5f5;
}

.dd-close-icon {
  font-size: 13px;
  color: #666;
  line-height: 1;
}

.dd-card-body {
  padding: 12px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* ── slot 内容样式（透传到父组件插槽内容） ─────────────────────────────── */
:deep(.desc-row) {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

:deep(.desc-text) {
  font-size: 13px;
  color: #444;
  line-height: 1.6;
  flex: 1;
}

:deep(.badge) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
  margin-top: 2px;

  &.blue {
    background: #e6f4ff;
    color: #0958d9;
    border: 1px solid #91caff;
  }
  &.green {
    background: #f6ffed;
    color: #389e0d;
    border: 1px solid #b7eb8f;
  }
  &.orange {
    background: #fff7e6;
    color: #d46b08;
    border: 1px solid #ffd591;
  }
  &.purple {
    background: #f9f0ff;
    color: #531dab;
    border: 1px solid #d3adf7;
  }
}
</style>
