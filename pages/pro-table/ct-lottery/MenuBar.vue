<template>
  <scroll-view class="menu-bar" scroll-x scroll-with-animation>
    <view class="menu-inner">
      <view
        v-for="item in items"
        :key="item.key"
        class="menu-item"
        :class="{ 'menu-item--active': modelValue === item.key }"
        @click="$emit('update:modelValue', item.key)"
      >
        <text class="menu-icon">{{ item.icon }}</text>
        <text class="menu-label">{{ item.label }}</text>
      </view>
    </view>
  </scroll-view>
</template>

<script lang="ts" setup>
defineProps<{
  modelValue: string
  items: { key: string; icon: string; label: string }[]
}>()
defineEmits<{ (e: 'update:modelValue', val: string): void }>()
</script>

<style lang="scss" scoped>
.menu-bar {
  width: 100%;
  background: #fff;
  border-bottom: 1px solid #e0e0e0;
  white-space: nowrap;
}
.menu-inner {
  display: inline-flex;
  flex-direction: row;
  padding: 0 4px;
}
.menu-item {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 5px 12px;
  gap: 2px;
  border-bottom: 2px solid transparent;
  transition: all 0.15s;
}
.menu-item--active {
  border-bottom-color: #e53935;
}
.menu-icon {
  font-size: 14px;
  line-height: 1;
}
.menu-label {
  font-size: 11px;
  color: #666;
  white-space: nowrap;
}
.menu-item--active .menu-label {
  color: #e53935;
  font-weight: 600;
}
</style>
