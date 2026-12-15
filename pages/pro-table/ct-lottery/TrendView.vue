<template>
  <pro-table
    :columns="columns"
    :data="tableData"
    :fixed-rows="fixedRows"
    :options="tableOptions"
    :body-overlay-draw="onBodyOverlay"
    :fixed-top-overlay-draw="onTopOverlay"
  />
</template>

<script lang="ts" setup>
import { reactive } from 'vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type { ColumnNode, CellRenderParams, FixedRowDef, ProTableOptions, OverlayDrawPayload } from '@/uni_modules/pro-table'
import { rawHistory, FRONT_MAX, BACK_MAX } from './lottery-types'
import { drawFreqHeat, drawTrendZone, drawSumTrend } from './lottery-overlay'

const RED       = '#e53935'
const RED_LINE  = '#ef9a9a'
const BLUE      = '#1565c0'
const BLUE_LINE = '#90caf9'
const SUM_FRONT = '#9c27b0'
const SUM_BACK  = '#0288d1'

const tableOptions: ProTableOptions = { fontSize: 11, padding: [5, 2], stripedBgColor: 'rgba(0,0,0,0.025)' }

function makeBallRender(color: string) {
  return ({ value, drawCircle, x, y, width, height }: CellRenderParams) => {
    if (!value || value <= 0) return
    drawCircle(x + width / 2, y + height / 2, Math.min(width, height) / 2 - 2, color, { text: String(value), textColor: '#fff' })
  }
}

const columns: ColumnNode[] = [
  { key: 'issue', title: '期号', width: 90, headerAlign: 'center', cellAlign: 'center', fixed: 'left' },
  {
    key: 'frontNums', title: '前区 红球', headerAlign: 'center',
    children: [
      { key: 'f1', title: '①', width: 44, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(RED) },
      { key: 'f2', title: '②', width: 44, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(RED) },
      { key: 'f3', title: '③', width: 44, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(RED) },
      { key: 'f4', title: '④', width: 44, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(RED) },
      { key: 'f5', title: '⑤', width: 44, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(RED) },
    ],
  },
  { key: 'fSum', title: '和值', width: 60, headerAlign: 'center', cellAlign: 'center', render: () => {} },
  {
    key: 'frontTrend', title: `前区走势 1-${FRONT_MAX}`, headerAlign: 'center',
    children: Array.from({ length: FRONT_MAX }, (_, i) => ({
      key: `ft_${i + 1}`, title: String(i + 1), width: 26,
      headerAlign: 'center' as const, cellAlign: 'center' as const, render: () => {},
    })),
  },
  {
    key: 'backNums', title: '后区 蓝球', headerAlign: 'center',
    children: [
      { key: 'b1', title: '①', width: 44, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(BLUE) },
      { key: 'b2', title: '②', width: 44, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(BLUE) },
    ],
  },
  { key: 'bSum', title: '和值', width: 60, headerAlign: 'center', cellAlign: 'center', render: () => {} },
  {
    key: 'backTrend', title: `后区走势 1-${BACK_MAX}`, headerAlign: 'center',
    children: Array.from({ length: BACK_MAX }, (_, i) => ({
      key: `bt_${i + 1}`, title: String(i + 1), width: 32,
      headerAlign: 'center' as const, cellAlign: 'center' as const, render: () => {},
    })),
  },
]

const tableData = reactive(rawHistory.map(r => {
  const row = { ...r }
  for (let n = 1; n <= FRONT_MAX; n++)
    row[`ft_${n}`] = (r.f1 === n || r.f2 === n || r.f3 === n || r.f4 === n || r.f5 === n) ? n : 0
  for (let n = 1; n <= BACK_MAX; n++)
    row[`bt_${n}`] = (r.b1 === n || r.b2 === n) ? n : 0
  return row
}))

const frontFreq: Record<string, number> = {}
for (let n = 1; n <= FRONT_MAX; n++)
  frontFreq[`ft_${n}`] = rawHistory.filter(r =>
    r.f1 === n || r.f2 === n || r.f3 === n || r.f4 === n || r.f5 === n
  ).length

const backFreq: Record<string, number> = {}
for (let n = 1; n <= BACK_MAX; n++)
  backFreq[`bt_${n}`] = rawHistory.filter(r => r.b1 === n || r.b2 === n).length

const statsRow = reactive<Record<string, any>>({
  issue: '频次', f1: '', f2: '', f3: '', f4: '', f5: '', fSum: '', b1: '', b2: '', bSum: '',
  ...frontFreq, ...backFreq,
})

const fixedRows = reactive<FixedRowDef[]>([{
  position: 'top', data: statsRow,
  cellRender: {
    ...Object.fromEntries(Array.from({ length: FRONT_MAX }, (_, i) => [`ft_${i + 1}`, () => {}])),
    ...Object.fromEntries(Array.from({ length: BACK_MAX  }, (_, i) => [`bt_${i + 1}`, () => {}])),
  },
}])

const frontSumMin = Math.min(...rawHistory.map(r => r.fSum))
const frontSumMax = Math.max(...rawHistory.map(r => r.fSum))
const backSumMin  = Math.min(...rawHistory.map(r => r.bSum))
const backSumMax  = Math.max(...rawHistory.map(r => r.bSum))

function onBodyOverlay(payload: OverlayDrawPayload) {
  drawTrendZone(payload, tableData, ['f1', 'f2', 'f3', 'f4', 'f5'], 'ft_', FRONT_MAX, RED)
  drawTrendZone(payload, tableData, ['b1', 'b2'], 'bt_', BACK_MAX, BLUE, 8)
  drawSumTrend(payload, tableData, 'fSum', SUM_FRONT, frontSumMin, frontSumMax)
  drawSumTrend(payload, tableData, 'bSum', SUM_BACK, backSumMin, backSumMax)
}

function onTopOverlay(payload: OverlayDrawPayload) {
  drawFreqHeat(payload, frontFreq, 'ft_', FRONT_MAX)
  drawFreqHeat(payload, backFreq, 'bt_', BACK_MAX)
}
</script>
