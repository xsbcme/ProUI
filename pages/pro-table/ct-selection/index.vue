<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="选区">
      <template #right>
        <demo-desc>
          <view class="desc-row">
            <text class="badge blue">单击</text>
            <text class="desc-text">单击 body 单元格：选中该格（显示高亮边框）</text>
          </view>
          <view class="desc-row">
            <text class="badge purple">拖动</text>
            <text class="desc-text">按住拖动鼠标，从起点到终点形成矩形选区范围</text>
          </view>
          <view class="desc-row">
            <text class="badge orange">固定列</text>
            <text class="desc-text">固定左列 / 主区 / 固定右列各自高亮；跨区选区在三段均显示</text>
          </view>
        </demo-desc>
      </template>
    </custom-navbar>
    </template>

    <view class="toolbar">
      <text class="toolbar-label">颜色主题</text>
      <view
        v-for="t in themes"
        :key="t.key"
        :class="['btn', themeKey === t.key && 'btn--on']"
        @tap="themeKey = t.key"
      >{{ t.label }}</view>
    </view>

    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="data"
        :enable-hover="false"
        :enable-selection="true"
        :options="currentTheme.options"
        @selection-change="onSelectionChange"
        @cell-click="onCellClick"
      />
    </view>

    <view class="info-bar">
      <text class="info-text">{{ infoText }}</text>
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { ref, computed } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import DemoDesc from '@/components/demo-desc.vue'
import type { ColumnNode, ProTableOptions } from '@/uni_modules/pro-table'

const infoText = ref('单击或拖动选择单元格')

function onSelectionChange(payload: { range: any }) {
  const r = payload.range
  if (!r) { infoText.value = '单击或拖动选择单元格'; return }
  const r0 = Math.min(r.startRow, r.endRow) + 1
  const r1 = Math.max(r.startRow, r.endRow) + 1
  const c0 = Math.min(r.startColIndex, r.endColIndex) + 1
  const c1 = Math.max(r.startColIndex, r.endColIndex) + 1
  if (r0 === r1 && c0 === c1) {
    infoText.value = `已选中  第${r0} 行 第${c0} 列`
  } else {
    infoText.value = `已选中  第${r0}-${r1} 行 ×  第${c0}-${c1} 列（共${(r1-r0+1)*(c1-c0+1)} 格）`
  }
}

function onCellClick(payload: any) {
  // cell-click 仍可用，选区与click 互不干扰
  infoText.value = `点击：行${payload.rowIndex + 1}  列${payload.colKey}：${JSON.stringify(payload.value)}`
}

// ── 颜色主题 ──────────────────────────────────────────────────────────────────

interface Theme { key: string; label: string; options: ProTableOptions }
const themes: Theme[] = [
  {
    key: 'blue',  label: '蓝色',
    options: { selectionFillColor: 'rgba(24,144,255,0.13)', selectionBorderColor: '#1890ff' },
  },
  {
    key: 'green', label: '绿色',
    options: { selectionFillColor: 'rgba(82,196,26,0.15)',  selectionBorderColor: '#52c41a' },
  },
  {
    key: 'orange', label: '橙色',
    options: { selectionFillColor: 'rgba(250,173,20,0.18)', selectionBorderColor: '#faad14' },
  },
  {
    key: 'purple', label: '紫色',
    options: { selectionFillColor: 'rgba(114,46,209,0.12)', selectionBorderColor: '#722ed1' },
  },
]
const themeKey = ref('blue')
const currentTheme = computed(() => themes.find(t => t.key === themeKey.value) ?? themes[0])

// ── 列配置────────────────────────────────────────────────────────────────────

const columns: ColumnNode[] = [
  { key: 'id',       title: 'ID',   width: 55,  fixed: 'left', cellAlign: 'center', headerAlign: 'center' },
  { key: 'name',     title: '姓名', width: 90,  fixed: 'left' },
  { key: 'dept',     title: '部门', width: 100 },
  { key: 'position', title: '职位', width: 120 },
  { key: 'level',    title: '级别', width: 70,  cellAlign: 'center' },
  { key: 'q1',       title: 'Q1',   width: 80,  cellAlign: 'right', headerAlign: 'right' },
  { key: 'q2',       title: 'Q2',   width: 80,  cellAlign: 'right', headerAlign: 'right' },
  { key: 'q3',       title: 'Q3',   width: 80,  cellAlign: 'right', headerAlign: 'right' },
  { key: 'q4',       title: 'Q4',   width: 80,  cellAlign: 'right', headerAlign: 'right' },
  { key: 'total',    title: '年合计', width: 95, cellAlign: 'right', headerAlign: 'right' },
  { key: 'status',   title: '状态', width: 75,  fixed: 'right', cellAlign: 'center' },
]

const data = Array.from({ length: 20 }, (_, i) => {
  const q1 = 5000 + i * 400
  const q2 = 4800 + i * 350
  const q3 = 5200 + i * 420
  const q4 = 5100 + i * 380
  return {
    id:       i + 1,
    name:     `员工${i + 1}`,
    dept:     ['技术部', '产品部', '运营部', '销售部', '财务部'][i % 5],
    position: ['工程师', '产品经理', '运营专员', '销售经理', '财务分析师'][i % 5],
    level:    ['P4', 'P5', 'P6', 'P7', 'P8'][i % 5],
    q1:       q1.toLocaleString(),
    q2:       q2.toLocaleString(),
    q3:       q3.toLocaleString(),
    q4:       q4.toLocaleString(),
    total:    (q1 + q2 + q3 + q4).toLocaleString(),
    status:   ['在职', '离职', '试用'][i % 3],
  }
})
</script>

<style lang="scss" scoped>
.page {
  position: relative;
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

.btn {
  padding: 4px 14px;
  border-radius: 12px;
  font-size: 12px;
  background: #f0f0f0;
  color: #555;
}

.btn--on {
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

.info-bar {
  padding: 8px 16px;
  background: #fff;
  border-top: 1px solid #eee;
  min-height: 36px;
  display: flex;
  align-items: center;
}

.info-text {
  font-size: 12px;
  color: #555;
}
</style>


