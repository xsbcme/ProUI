<!--
  custom-navbar.vue
  自定义导航栏，配合 navigationStyle: "custom" 使用。
  自动读取状态栏高度，支持返回按钮。

  安全区规则：
  - 横向安全区（safeLeft/safeRight）：navbar 在 safe-page__body 外侧，需独立避让；
    嵌套在 safe-page 内时复用注入值（避免重复调用系统 API），单独使用时自行读取。
    横屏时刘海转移到左/右侧，safeLeft/safeRight 会是非零值，导航栏内容随之缩进。
  - statusBarH：横屏时通常为 0（iOS 横屏隐藏状态栏），竖屏时为状态栏实际高度。

  微信小程序胶囊适配：
  - 通过 getMenuButtonBoundingClientRect() 动态计算 bar 高度，保证胶囊按钮垂直居中
  - 标准公式：barHeight = capsule.height + (capsule.top - statusBarH) * 2
  - 右侧 spacer 宽度 = 屏幕宽 - 胶囊左边，内容不会被胶囊遮挡

  布局：[back 44px] [center flex:1 (title + #right) / subtitle] [spacer dynamic]
  subtitle prop：有内容时显示在标题下方，充分利用胶囊带来的额外 bar 高度
-->
<template>
  <view class="cnb" :style="cnbStyle">
    <view class="cnb__bar" :style="barStyle">
      <view v-if="showBack" class="cnb__back" @tap="goBack">
        <text class="cnb__back-icon">‹</text>
      </view>
      <view class="cnb__center">
        <view class="cnb__title-row">
          <text class="cnb__title">{{ title }}</text>
          <slot name="right" />
        </view>
        <text v-if="subtitle" class="cnb__subtitle">{{ subtitle }}</text>
      </view>
      <view v-if="showBack" class="cnb__spacer" :style="spacerStyle" />
    </view>
  </view>
</template>

<script lang="ts" setup>
import { ref, computed, onMounted } from 'vue'

withDefaults(defineProps<{
  title: string
  showBack?: boolean
  /** 副标题，显示在标题下方；横屏/小程序胶囊使 bar 较高时可充分利用额外空间 */
  subtitle?: string
}>(), { showBack: true })

// Vue 3 中 slot 内容的父链是书写 slot 的页面组件（如 ct-basic），
// 而非渲染该 slot 的 safe-page，inject 无法穿透，因此直接同步读取系统 API
const statusBarH = ref(0)
const safeLeft   = ref(0)
const safeRight  = ref(0)
try {
  const sys = uni.getSystemInfoSync()
  statusBarH.value = sys.statusBarHeight ?? 0
  const ins = (sys as any).safeAreaInsets ?? {}
  safeLeft.value   = ins.left  ?? 0
  safeRight.value  = ins.right ?? 0
} catch {}

// 微信胶囊计算出的 bar 高度（默认 44，非微信或读取失败时保持）
const barHeight  = ref(44)
// 右侧 spacer 宽度（默认 44 与 back 等宽，微信端会更新为胶囊保留区宽度）
const rightWidth = ref(44)

onMounted(() => {
  // #ifdef MP-WEIXIN
  try {
    // 独立读取 statusBarH：注入值由父组件 onMounted 赋值，子组件 onMounted 先执行，
    // 此时注入 ref 可能还是 0，需直接读系统值保证胶囊计算准确
    const sys = uni.getSystemInfoSync()
    const sbh = sys.statusBarHeight ?? 0
    const menuBtn = uni.getMenuButtonBoundingClientRect()
    // 标准公式：胶囊上下各留 spacing = capsule.top - statusBarH
    const spacing = Math.max(0, menuBtn.top - sbh)
    barHeight.value  = menuBtn.height + spacing * 2
    // 右侧保留宽 = 屏幕宽 - 胶囊左边 + 少量间距，spacer 宽度与此对齐
    rightWidth.value = sys.windowWidth - menuBtn.left + 4
  } catch {}
  // #endif
})

function goBack() {
  uni.navigateBack()
}

// 用 computed 集中计算样式，通过 ?? 0 防止 undefined 进入小程序 data 字段
const cnbStyle = computed(() => ({
  paddingTop: (statusBarH.value ?? 0) > 0 ? `${statusBarH.value}px` : '',
}))
const barStyle = computed(() => ({
  height:       `${barHeight.value}px`,
  paddingLeft:  `${(safeLeft.value ?? 0) + 8}px`,
  paddingRight: `${(safeRight.value ?? 0) + 8}px`,
}))
const spacerStyle = computed(() => ({
  width: `${rightWidth.value}px`,
}))
</script>

<style lang="scss" scoped>
.cnb {
  background: #fff;
  border-bottom: 1rpx solid #eee;
  flex-shrink: 0;

  &__bar {
    // height 由 barStyle 动态注入（默认 44px，微信端由胶囊计算）
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: relative;
    box-sizing: border-box;
  }

  &__back {
    width: 44px;
    height: 100%;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__back-icon {
    font-size: 28px;
    color: #333;
    line-height: 1;
  }

  // 标题 + right slot + subtitle 联合居中区域
  &__center {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  &__title-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }

  &__title {
    font-size: 16px;
    font-weight: 600;
    color: #222;
    white-space: nowrap;
  }

  &__subtitle {
    font-size: 12px;
    color: #888;
    white-space: nowrap;
    margin-top: 2px;
  }

  // 宽度由 spacerStyle 动态注入，平衡左侧 back 区域保证 center 视觉居中；
  // 微信端会扩展至胶囊保留宽度，避免内容与胶囊重叠
  &__spacer {
    width: 44px;
    height: 100%;
    flex-shrink: 0;
  }
}
</style>
