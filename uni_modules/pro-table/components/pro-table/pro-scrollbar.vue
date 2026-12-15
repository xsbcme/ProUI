<!--
  pro-table/pro-scrollbar.vue
  滚动条容器组件：通过 slot 包裹实际内容（canvas 等），并在其上叠加
  纵向（右侧）和横向（底部）自定义滚动条。

  Props:
    scrollX      当前水平滚动量（px）
    scrollY      当前垂直滚动量（px）
    maxScrollX   水平最大可滚动量（由父组件预计算）
    maxScrollY   垂直最大可滚动量（由父组件预计算）
    hThumbRatio  水平 thumb 比例 0-1（由父组件预计算）
    vThumbRatio  垂直 thumb 比例 0-1（由父组件预计算）
    barSize      滚动条粗细（宽/高），px，默认 6

  Emits:
    scroll-x(left: number)   用户拖动/点击横向滚动条后触发
    scroll-y(top: number)    用户拖动/点击纵向滚动条后触发
-->
<template>
  <!-- #ifdef APP-PLUS -->
  <!-- App保留包装层输入；微信在Canvas自身处理，轨道事件不会重复交给表体。 -->
  <view ref="wrapRef" class="csb-wrap"
    @touchstart="emit('canvas-touchstart',$event)"
    @touchmove.stop.prevent="emit('canvas-touchmove',$event)"
    @touchend="emit('canvas-touchend',$event)"
    @touchcancel="emit('canvas-touchcancel',$event)">
  <!-- #endif -->
  <!-- #ifndef APP-PLUS -->
  <view ref="wrapRef" class="csb-wrap">
  <!-- #endif -->
    <slot />

    <!-- 纵向滚动条（右侧） -->
    <!-- .prevent 已移至 JS 函数内：App WebView 的 passive touch 事件 cancelable=false，
         直接使用模板 .prevent 会触发 "Ignored attempt to cancel" 控制台警告。
         JS 侧判断 e.cancelable !== false 再调用，H5 行为不变，App/小程序消除警告。-->
    <view v-if="props.maxScrollY > 0" class="csb-v-track" :style="vTrackStyle" @touchstart.stop="onVTrackStart"
      @mousedown.stop.prevent="onVTrackStart">
      <view class="csb-thumb csb-thumb--v" :style="vThumbStyle" @touchstart.stop="onVThumbStart"
        @touchmove.stop="onVThumbMove" @touchend.stop="onEndVDrag" @touchcancel.stop="onEndVDrag"
        @mousedown.stop.prevent="onVThumbStart" />
    </view>

    <!-- 横向滚动条（底部） -->
    <view v-if="props.maxScrollX > 0" class="csb-h-track" :style="hTrackStyle" @touchstart.stop="onHTrackStart"
      @mousedown.stop.prevent="onHTrackStart">
      <view class="csb-thumb csb-thumb--h" :style="hThumbStyle" @touchstart.stop="onHThumbStart"
        @touchmove.stop="onHThumbMove" @touchend.stop="onEndHDrag" @touchcancel.stop="onEndHDrag"
        @mousedown.stop.prevent="onHThumbStart" />
    </view>
  </view>
</template>

<script lang="ts" setup>
import { computed, ref, onUnmounted } from 'vue'

// 保留Canvas祖先的原生宿主，尺寸由调用方显式传入；不拦截微信表体事件。

const props = withDefaults(
  defineProps<{
    scrollX?: number
    scrollY?: number
    /** 滚动条粗细（宽/高），px */
    barSize?: number
    /** 水平最大可滚动量（由父组件预计算） */
    maxScrollX?: number
    /** 垂直最大可滚动量（由父组件预计算） */
    maxScrollY?: number
    /** 水平 thumb 占轨道宽比例 0-1（由父组件预计算） */
    hThumbRatio?: number
    /** 垂直 thumb 占轨道高比例 0-1（由父组件预计算） */
    vThumbRatio?: number
    /**
     * 轨道宽度兜底值（CSS px）。H5 由 ResizeObserver 自测；
     * 小程序无 ResizeObserver，由父组件传入容器宽度作为 fallback。
     */
    trackW?: number
    /**
     * 轨道高度兜底值（CSS px）。H5 由 ResizeObserver 自测；
     * 小程序无 ResizeObserver，由父组件传入容器高度作为 fallback。
     */
    trackH?: number
  }>(),
  {
    scrollX: 0,
    scrollY: 0,
    barSize: 6,
    maxScrollX: 0,
    maxScrollY: 0,
    hThumbRatio: 1,
    vThumbRatio: 1,
    trackW: 0,
    trackH: 0,
  }
)

const emit = defineEmits<{
  (e: 'canvas-touchstart', event: any): void
  (e: 'canvas-touchmove', event: any): void
  (e: 'canvas-touchend', event: any): void
  (e: 'canvas-touchcancel', event: any): void
  (e: 'scroll-x', left: number): void
  (e: 'scroll-y', top: number): void
}>()

const MIN_THUMB = 30

// ─── 容器自身尺寸（由 ResizeObserver 实时更新，H5；fallback 到 props） ─────────
// uniapp H5 中 <view> ref 是组件实例，需用 .$el 取原生 Element
const wrapRef = ref<any>(null)

// 轨道有效尺寸由父组件通过 trackW/trackH props 传入（两端统一，不依赖 ResizeObserver）
const effectiveW = computed(() => props.trackW)
const effectiveH = computed(() => props.trackH)

// ─── 纵向尺寸 ────────────────────────────────────────────────────────────────────
const vTrackH = computed(() =>
  Math.max(0, effectiveH.value - (props.maxScrollX > 0 ? props.barSize : 0))
)
const vThumbH = computed(() =>
  Math.max(MIN_THUMB, vTrackH.value * props.vThumbRatio)
)
const vThumbTop = computed(() => {
  if (props.maxScrollY <= 0) return 0
  return (props.scrollY / props.maxScrollY) * (vTrackH.value - vThumbH.value)
})

// ─── 横向尺寸 ────────────────────────────────────────────────────────────────────
const hTrackW = computed(() =>
  Math.max(0, effectiveW.value - (props.maxScrollY > 0 ? props.barSize : 0))
)
const hThumbW = computed(() =>
  Math.max(MIN_THUMB, hTrackW.value * props.hThumbRatio)
)
const hThumbLeft = computed(() => {
  if (props.maxScrollX <= 0) return 0
  return (props.scrollX / props.maxScrollX) * (hTrackW.value - hThumbW.value)
})

// ─── 动态 style ─────────────────────────────────────────────────────────────────
const vTrackStyle = computed(() => ({
  top: '0px',
  right: '0px',
  height: vTrackH.value + 'px',
  width: props.barSize + 'px',
}))
const vThumbStyle = computed(() => ({
  height: vThumbH.value + 'px',
  transform: 'translateY(' + vThumbTop.value + 'px)',
}))
const hTrackStyle = computed(() => ({
  width: hTrackW.value + 'px',
  height: props.barSize + 'px',
  left: '0px',
}))
const hThumbStyle = computed(() => ({
  width: hThumbW.value + 'px',
  transform: 'translateX(' + hThumbLeft.value + 'px)',
}))

// ─── 拖动状态 ────────────────────────────────────────────────────────────────────
const vDragging = ref(false)
const vDragStartY = ref(0)
const vDragStartScroll = ref(0)

const hDragging = ref(false)
const hDragStartX = ref(0)
const hDragStartScroll = ref(0)

// ─── 平台抹平：统一提取指针坐标 ──────────────────────────────────────────────────
/**
 * 从 TouchEvent 或 MouseEvent 中提取全局坐标（clientX/Y）。
 * 小程序 touch 点的 clientX/clientY 即为视口坐标，与 H5 保持一致。
 */
function getClient(e: any): { x: number; y: number } {
  const t = e.touches?.[0] ?? e.changedTouches?.[0]
  if (t) return { x: t.clientX ?? t.x ?? 0, y: t.clientY ?? t.y ?? 0 }
  return { x: e.clientX ?? 0, y: e.clientY ?? 0 }
}

/**
 * 从事件中提取相对于 currentTarget 元素左上角的坐标。
 * H5：优先用 getBoundingClientRect 精确计算，不可用时降级到 offsetX/Y；小程序：直接使用 touch.x/y。
 */
function getRelative(e: any): { relX: number; relY: number } {
  // #ifdef H5
  const el = e.currentTarget as HTMLElement | null
  if (el && typeof el.getBoundingClientRect === 'function') {
    const { x: cx, y: cy } = getClient(e)
    const rect = el.getBoundingClientRect()
    return { relX: cx - rect.left, relY: cy - rect.top }
  }
  // 降级：MouseEvent 的 offsetX/offsetY（相对于目标元素）
  if (e.offsetX !== undefined) return { relX: e.offsetX as number, relY: e.offsetY as number }
  // #endif
  const t = e.touches?.[0]
  return { relX: t?.x ?? 0, relY: t?.y ?? 0 }
}

/**
 * 防止 passive touch 事件警告：仅在事件可取消时调用 preventDefault()。
 * 现代 WebView 对 touch 事件默认使用 passive 监听器（cancelable=false），
 * 无条件调用会产生 "Ignored attempt to cancel" 控制台警告。
 * H5 的 touch 事件始终 cancelable=true，行为不变。
 */
function _tryPreventDefault(e: any) {
  if (e && e.cancelable !== false) e.preventDefault?.()
}

// ─── 纵向事件 ────────────────────────────────────────────────────────────────────
function onVThumbStart(e: any) {
  _tryPreventDefault(e)
  vDragging.value = true
  vDragStartY.value = getClient(e).y
  vDragStartScroll.value = props.scrollY
  // #ifdef H5
  window.addEventListener('mousemove', _onVWinMove)
  window.addEventListener('mouseup', _onVWinUp)
  // #endif
}
function onVThumbMove(e: any) {
  if (!vDragging.value) return
  _tryPreventDefault(e)
  const delta = getClient(e).y - vDragStartY.value
  const avail = vTrackH.value - vThumbH.value
  if (avail <= 0) return
  emit('scroll-y', Math.max(0, Math.min(props.maxScrollY, vDragStartScroll.value + delta * props.maxScrollY / avail)))
}
function onEndVDrag() {
  vDragging.value = false
  // #ifdef H5
  window.removeEventListener('mousemove', _onVWinMove)
  window.removeEventListener('mouseup', _onVWinUp)
  // #endif
}
function onVTrackStart(e: any) {
  _tryPreventDefault(e)
  const { relY } = getRelative(e)
  const avail = vTrackH.value - vThumbH.value
  const fraction = Math.max(0, Math.min(1, (relY - vThumbH.value / 2) / avail))
  emit('scroll-y', fraction * props.maxScrollY)
}
// #ifdef H5
function _onVWinMove(e: MouseEvent) { onVThumbMove(e) }
function _onVWinUp() { onEndVDrag() }
// #endif

// ─── 横向事件 ────────────────────────────────────────────────────────────────────
function onHThumbStart(e: any) {
  _tryPreventDefault(e)
  hDragging.value = true
  hDragStartX.value = getClient(e).x
  hDragStartScroll.value = props.scrollX
  // #ifdef H5
  window.addEventListener('mousemove', _onHWinMove)
  window.addEventListener('mouseup', _onHWinUp)
  // #endif
}
function onHThumbMove(e: any) {
  if (!hDragging.value) return
  _tryPreventDefault(e)
  const delta = getClient(e).x - hDragStartX.value
  const avail = hTrackW.value - hThumbW.value
  if (avail <= 0) return
  emit('scroll-x', Math.max(0, Math.min(props.maxScrollX, hDragStartScroll.value + delta * props.maxScrollX / avail)))
}
function onEndHDrag() {
  hDragging.value = false
  // #ifdef H5
  window.removeEventListener('mousemove', _onHWinMove)
  window.removeEventListener('mouseup', _onHWinUp)
  // #endif
}
function onHTrackStart(e: any) {
  _tryPreventDefault(e)
  const { relX } = getRelative(e)
  const avail = hTrackW.value - hThumbW.value
  const fraction = Math.max(0, Math.min(1, (relX - hThumbW.value / 2) / avail))
  emit('scroll-x', fraction * props.maxScrollX)
}
// #ifdef H5
function _onHWinMove(e: MouseEvent) { onHThumbMove(e) }
function _onHWinUp() { onEndHDrag() }
// #endif

// H5：组件卸载时清理可能残留的 window 拖拽监听，防止内存泄漏
onUnmounted(() => {
  // #ifdef H5
  window.removeEventListener('mousemove', _onVWinMove)
  window.removeEventListener('mouseup', _onVWinUp)
  window.removeEventListener('mousemove', _onHWinMove)
  window.removeEventListener('mouseup', _onHWinUp)
  // #endif
})
</script>

<style lang="scss" scoped>
.csb-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  touch-action: none;
}

// 纵向轨道：绝对定位在右侧
.csb-v-track {
  position: absolute;
  right: 0;
  top: 0;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.04);
  z-index: 22;
}

// 横向轨道：绝对定位在底部
.csb-h-track {
  position: absolute;
  bottom: 0;
  left: 0;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.04);
  z-index: 22;
}

.csb-thumb {
  position: absolute;
  background: rgba(0, 0, 0, 0.28);
  border-radius: 3px;

  &--v {
    left: 1px;
    right: 1px;
    top: 0;
    min-height: 30px;
  }

  &--h {
    top: 1px;
    bottom: 1px;
    left: 0;
    min-width: 30px;
  }
}
</style>
