<!--
  safe-page.vue
  安全区页面容器，横屏时自动避让刘海/灵动岛/底部指示条。
  #navbar 插槽：放导航栏（全宽，导航栏自身处理左侧避让）
  默认插槽：主体内容区，自动加 safe-area padding
-->
<template>
  <view class="safe-page" :style="pageStyle">
    <slot name="navbar" />
    <view class="safe-page__body" :style="bodyStyle">
      <slot />
    </view>
  </view>
</template>

<script lang="ts" setup>
import { ref, computed, provide } from 'vue'

const props = withDefaults(defineProps<{
  /** 页面背景色（含非安全区刘海/底部条区域），默认透明跟随系统 */
  bgColor?: string
}>(), { bgColor: 'transparent' })

const safeLeft = ref(0)
const safeRight = ref(0)
const safeBottom = ref(0)
const statusBarH = ref(0)

// getSystemInfoSync 是同步 API，在 setup 阶段直接调用，
// 确保 provide 给子组件时值已就绪（子组件 onMounted 先于父组件执行）
try {
  const sys = uni.getSystemInfoSync()
  statusBarH.value = sys.statusBarHeight ?? 0
  const ins = (sys as any).safeAreaInsets ?? {}
  safeLeft.value = ins.left ?? 0
  safeRight.value = ins.right ?? 0
  safeBottom.value = ins.bottom ?? 0
} catch { }

// 提供安全区信息，供内部子组件（如 custom-navbar）直接注入，避免重复读取
provide('safeArea', { safeLeft, safeRight, safeBottom, statusBarH })

const pageStyle = computed(() => ({
  backgroundColor: props.bgColor !== 'transparent' ? props.bgColor : '',
}))

// 内联样式覆盖 CSS 变量方案，在不支持 env() 的小程序环境中作为主要保障
const bodyStyle = computed(() => ({
  paddingLeft: safeLeft.value > 0 ? safeLeft.value + 'px' : '',
  paddingRight: safeRight.value > 0 ? safeRight.value + 'px' : '',
  paddingBottom: safeBottom.value > 0 ? safeBottom.value + 'px' : '',
}))
</script>

<style lang="scss" scoped>
.safe-page {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.safe-page__body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  // 横屏安全区避让
  padding-left: constant(safe-area-inset-left);
  padding-left: env(safe-area-inset-left);
  padding-right: constant(safe-area-inset-right);
  padding-right: env(safe-area-inset-right);
  padding-bottom: constant(safe-area-inset-bottom);
  padding-bottom: env(safe-area-inset-bottom);
}
</style>
