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
import type {
  ColumnNode,
  CellRenderParams,
  FixedRowDef,
  ProTableOptions,
  OverlayDrawPayload,
} from '@/uni_modules/pro-table'
import { rawHistory } from './lottery-types'
import { drawFreqHeat, drawTrendZone, drawSumTrend } from './lottery-overlay'

// ─── 颜色 ─────────────────────────────────────────────────────────────────────

const RED      = '#e53935'
const RED_LINE = '#ef9a9a'   // 前区列内连线（浅红）
const BLUE     = '#1565c0'
const BLUE_LINE = '#90caf9'  // 后区列内连线（浅蓝）
const SUM_FRONT = '#9c27b0'  // 前区和值色
const SUM_BACK  = '#0288d1'  // 后区和值色

const FRONT_MAX = 35
const BACK_MAX  = 12

// ─── 表格选项 ─────────────────────────────────────────────────────────────────

const tableOptions: ProTableOptions = {
  fontSize: 11,
  padding: [5, 2],
  stripedBgColor: 'rgba(0,0,0,0.025)',
}

// ─── 单元格渲染 ───────────────────────────────────────────────────────────────

function makeBallRender(color: string) {
  return ({ value, drawCircle, x, y, width, height }: CellRenderParams) => {
    if (!value || value <= 0) return
    const r = Math.min(width, height) / 2 - 2
    drawCircle(x + width / 2, y + height / 2, r, color, { text: String(value), textColor: '#fff' })
  }
}

function makeSumRender(color: string) {
  return ({ value, drawText }: CellRenderParams) => {
    if (value == null) return
    drawText(String(value), color)
  }
}

// ─── 列定义 ───────────────────────────────────────────────────────────────────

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

// ─── 数据 ─────────────────────────────────────────────────────────────────────

const tableData = reactive(rawHistory.map(r => {
  const row = { ...r }
  for (let n = 1; n <= FRONT_MAX; n++)
    row[`ft_${n}`] = (r.f1 === n || r.f2 === n || r.f3 === n || r.f4 === n || r.f5 === n) ? n : 0
  for (let n = 1; n <= BACK_MAX; n++)
    row[`bt_${n}`] = (r.b1 === n || r.b2 === n) ? n : 0
  return row
}))

// ─── 频次统计 ─────────────────────────────────────────────────────────────────

const frontFreq: Record<string, number> = {}
for (let n = 1; n <= FRONT_MAX; n++)
  frontFreq[`ft_${n}`] = rawHistory.filter(r =>
    r.f1 === n || r.f2 === n || r.f3 === n || r.f4 === n || r.f5 === n
  ).length

const backFreq: Record<string, number> = {}
for (let n = 1; n <= BACK_MAX; n++)
  backFreq[`bt_${n}`] = rawHistory.filter(r => r.b1 === n || r.b2 === n).length

// ─── 固定顶行（频次统计行） ───────────────────────────────────────────────────

const statsRow = reactive<Record<string, any>>({
  issue: '频次',
  f1: '', f2: '', f3: '', f4: '', f5: '', fSum: '',
  b1: '', b2: '', bSum: '',
  ...frontFreq,
  ...backFreq,
})

const fixedRows = reactive<FixedRowDef[]>([
  {
    position: 'top',
    data: statsRow,
    cellRender: {
      ...Object.fromEntries(Array.from({ length: FRONT_MAX }, (_, i) => [`ft_${i + 1}`, () => {}])),
      ...Object.fromEntries(Array.from({ length: BACK_MAX  }, (_, i) => [`bt_${i + 1}`, () => {}])),
    },
  },
])

// ─── Overlay ──────────────────────────────────────────────────────────────────

// 和值范围（从实际数据取，充分利用列宽）
const frontSumMin = Math.min(...rawHistory.map(r => r.fSum))
const frontSumMax = Math.max(...rawHistory.map(r => r.fSum))
const backSumMin  = Math.min(...rawHistory.map(r => r.bSum))
const backSumMax  = Math.max(...rawHistory.map(r => r.bSum))

function onBodyOverlay(payload: OverlayDrawPayload) {
  drawTrendZone(payload, tableData, ['f1', 'f2', 'f3', 'f4', 'f5'], 'ft_', FRONT_MAX, RED)
  drawTrendZone(payload, tableData, ['b1', 'b2'], 'bt_', BACK_MAX, BLUE, 8)
  drawSumTrend(payload, tableData, 'fSum', SUM_FRONT, frontSumMin, frontSumMax)
  drawSumTrend(payload, tableData, 'bSum', SUM_BACK,  backSumMin,  backSumMax)
}

function onTopOverlay(payload: OverlayDrawPayload) {
  drawFreqHeat(payload, frontFreq, 'ft_', FRONT_MAX)
  drawFreqHeat(payload, backFreq, 'bt_', BACK_MAX)
}
</script>
