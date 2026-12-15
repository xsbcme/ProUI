<template>
  <view class="report">
    <pro-table class="grid" :columns="columns" :data="tasks" :options="options"
      :body-overlay-draw="drawPlan" />
  </view>
</template>

<script setup lang="ts">
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type { ColumnNode, OverlayDrawPayload, ProTableOptions } from '@/uni_modules/pro-table'

const tasks = [
  { task: '场地勘察', start: 1, end: 2, owner: '营运', color: '#116cbb' },
  { task: '设计定稿', start: 2, end: 4, owner: '设计', color: '#137c75' },
  { task: '展台搭建', start: 4, end: 6, owner: '工程', color: '#7052be' },
  { task: '货品入库', start: 5, end: 6, owner: '仓储', color: '#116cbb' },
  { task: '开业预热', start: 5, end: 7, owner: '营销', color: '#b84c23' },
  { task: '开业验收', start: 7, end: 8, owner: '营运', color: '#137c75' },
]
const columns: ColumnNode[] = [
  { key: 'task', title: '新店筹备', fixed: 'left', width: 120, cellAlign: 'center' },
  ...Array.from({ length: 8 }, (_, i) => ({
    key: `d${i + 1}`, title: `第 ${i + 1} 天`, minWidth: 76,
  })),
]
const options: ProTableOptions = {
  fontSize: 15, padding: [14, 10], textColor: '#243957',
  headerBgColor: '#eaf1fb', borderColor: '#dae4ef',
  cellBgColor: (_, __, key) => key === 'd6' || key === 'd7' ? '#f4f7fc' : undefined,
}
function drawPlan(p: OverlayDrawPayload) {
  const { start, end } = p.visibleRowRange
  for (let i = start; i <= end && i < p.getRowCount(); i++) {
    const t = tasks[i]
    const first = p.getColIndexByKey(`d${t.start}`)
    const last = p.getColIndexByKey(`d${t.end}`)
    if (first < 0 || last < first) continue
    const a = p.getCellRect(first, i)
    const b = p.getCellRect(last, i)
    const width = b.x + b.w - a.x - 12
    p.drawRoundRect(a.x + 6, a.y + 8, width, a.h - 16, 5, t.color)
    p.drawText(t.owner, a.x + 6 + width / 2, a.y + a.h / 2, { color: '#ffffff', fontSize: 14 })
  }
}
</script>

<style scoped>
.report { height: 322px; min-width: 0; }
.grid { display: block; width: 100%; height: 100%; }
</style>
