<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="自定义样式" />
    </template>
    <view class="toolbar">
      <text class="toolbar-label">主题</text>
      <view
        v-for="t in themes"
        :key="t.key"
        :class="['theme-btn', active === t.key && 'theme-btn--on']"
        @tap="active = t.key"
      >{{ t.label }}</view>
    </view>
    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="data"
        :options="currentTheme.options"
        :enable-striped="currentTheme.striped"
        :enable-hover="true"
      />
    </view>
    <view class="legend">
      <view class="legend-row">
        <view class="dot" style="background:#f6ffed;border:1px solid #b7eb8f" />
        <text class="legend-text">rowBgColor: 薪资 ≥15000</text>
      </view>
      <view class="legend-row">
        <view class="dot" style="background:#fff7e6;border:1px solid #ffd591" />
        <text class="legend-text">rowBgColor: 薪资 ≥10000</text>
      </view>
      <view class="legend-row">
        <view class="dot" style="background:#e6f4ff;border:1px solid #91caff" />
        <text class="legend-text">cellBgColor: 状态列固定背景</text>
      </view>
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { ref, computed } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type { ColumnNode, ProTableOptions } from '@/uni_modules/pro-table'

const rowBgColor = (row: Record<string, any>) => {
  const salary = Number(String(row.salary).replace(/,/g, ''))
  if (salary >= 15000) return '#f6ffed'
  if (salary >= 10000) return '#fff7e6'
  return undefined
}

interface ThemeConfig {
  key: string
  label: string
  striped: boolean
  options: ProTableOptions
}

const themes: ThemeConfig[] = [
  {
    key: 'default',
    label: '默认',
    striped: false,
    options: { rowBgColor },
  },
  {
    key: 'striped',
    label: '斑马纹',
    striped: true,
    options: { rowBgColor },
  },
  {
    key: 'compact',
    label: '紧凑',
    striped: false,
    options: { rowBgColor, padding: [4, 8], fontSize: 11 },
  },
  {
    key: 'dark',
    label: '深色',
    striped: false,
    options: {
      headerBgColor: '#1d1d1d',
      bodyBgColor: '#2d2d2d',
      borderColor: '#444',
      textColor: '#e0e0e0',
      hoverRowBgColor: '#3a3a3a',
    },
  },
]

const active = ref('default')
const currentTheme = computed(() => themes.find(t => t.key === active.value) ?? themes[0])

// 深色主题下隐藏cellBgColor 避免浅色背景与深色主题冲突
const columns = computed<ColumnNode[]>(() => [
  { key: 'id', title: 'ID', width: 50, cellAlign: 'center', headerAlign: 'center' },
  { key: 'name', title: '姓名', width: 90 },
  { key: 'dept', title: '部门', width: 100 },
  { key: 'salary', title: '薪资', width: 110, cellAlign: 'right', headerAlign: 'right' },
  {
    key: 'status',
    title: '状态',
    width: 80,
    cellAlign: 'center',
    cellBgColor: active.value !== 'dark' ? '#e6f4ff' : undefined,
  },
])

const data = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  name: `员工${i + 1}`,
  dept: ['技术部', '产品部', '运营部', '销售部', '财务部'][i % 5],
  salary: (6000 + i * 800).toLocaleString(),
  status: ['在职', '离职', '试用'][i % 3],
}))
</script>

<style lang="scss" scoped>
.page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f5f5f5;
}

.toolbar {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  gap: 8px;
  background: #fff;
  border-bottom: 1px solid #eee;
}

.toolbar-label {
  font-size: 12px;
  color: #999;
  margin-right: 4px;
}

.theme-btn {
  padding: 4px 14px;
  border-radius: 12px;
  font-size: 12px;
  background: #f0f0f0;
  color: #555;
}

.theme-btn--on {
  background: #1890ff;
  color: #fff;
}

.table-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #fff;
  margin: 8px;
  border-radius: 4px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  padding: 8px 16px;
  gap: 12px;
  background: #fff;
  border-top: 1px solid #eee;
}

.legend-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.dot {
  width: 14px;
  height: 14px;
  border-radius: 2px;
  flex-shrink: 0;
}

.legend-text {
  font-size: 11px;
  color: #666;
}
</style>


