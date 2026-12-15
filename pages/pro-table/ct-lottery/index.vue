<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="双区数字走势图" />
    </template>
    <menu-bar v-model="activeView" :items="menuItems" />
    <view class="view-wrap">
      <trend-view    v-if="activeView === 'trend'" />
      <odd-even-view v-else-if="activeView === 'oddeven'" />
      <zone-view     v-else-if="activeView === 'zone'" />
      <miss-view     v-else-if="activeView === 'miss'" />
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { ref } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import MenuBar   from './MenuBar.vue'
import TrendView    from './TrendView.vue'
import OddEvenView  from './OddEvenView.vue'
import ZoneView     from './ZoneView.vue'
import MissView     from './MissView.vue'

const menuItems = [
  { key: 'trend',   icon: '📈', label: '走势图'   },
  { key: 'oddeven', icon: '🔢', label: '奇偶/大小' },
  { key: 'zone',    icon: '📊', label: '区间/跨度' },
  { key: 'miss',    icon: '🎯', label: '遗漏分析'  },
]

const activeView = ref('trend')
</script>

<style lang="scss" scoped>
.view-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #fff;
  margin: 0 8rpx 8rpx;
  border-radius: 8rpx;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}
</style>
