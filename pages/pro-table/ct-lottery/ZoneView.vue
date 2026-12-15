<template>
  <pro-table
    :columns="columns"
    :data="tableData"
    :options="tableOptions"
    :body-overlay-draw="onBodyOverlay"
  />
</template>

<!--
  区间 + 跨度分析视图
  前区：三段分布（1-12 / 13-24 / 25-35），每段个数 + 色块热力
  跨度列：drawSumTrend 风格横向点位映射
  AC值：横向点位映射折线
  后区：后区跨度趋势
-->

<script lang="ts" setup>
import { reactive } from 'vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type { ColumnNode, CellRenderParams, ProTableOptions, OverlayDrawPayload } from '@/uni_modules/pro-table'
import { rawHistory, rowStatsList } from './lottery-types'
import { drawSumTrend } from './lottery-overlay'

const RED  = '#e53935'
const BLUE = '#1565c0'
const Z1_COLOR = '#ef5350'   // 一区（1-12）
const Z2_COLOR = '#fb8c00'   // 二区（13-24）
const Z3_COLOR = '#1e88e5'   // 三区（25-35）
const SPAN_COLOR = '#7b1fa2' // 跨度

const tableOptions: ProTableOptions = { fontSize: 11, padding: [5, 2], stripedBgColor: 'rgba(0,0,0,0.025)', rowHeight: 34 }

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
      { key: 'f1', title: '①', width: 40, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(RED) },
      { key: 'f2', title: '②', width: 40, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(RED) },
      { key: 'f3', title: '③', width: 40, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(RED) },
      { key: 'f4', title: '④', width: 40, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(RED) },
      { key: 'f5', title: '⑤', width: 40, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(RED) },
    ],
  },
  {
    key: 'frontZones', title: '前区区间（1-12 / 13-24 / 25-35）', headerAlign: 'center',
    children: [
      { key: 'fZ1', title: '一区', width: 50, headerAlign: 'center', cellAlign: 'center', render: () => {} },
      { key: 'fZ2', title: '二区', width: 50, headerAlign: 'center', cellAlign: 'center', render: () => {} },
      { key: 'fZ3', title: '三区', width: 50, headerAlign: 'center', cellAlign: 'center', render: () => {} },
      { key: 'fSpan', title: '跨度', width: 60, headerAlign: 'center', cellAlign: 'center', render: () => {} },
      { key: 'fAC2', title: 'AC值', width: 60, headerAlign: 'center', cellAlign: 'center', render: () => {} },
    ],
  },
  {
    key: 'backNums', title: '后区 蓝球', headerAlign: 'center',
    children: [
      { key: 'b1', title: '①', width: 40, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(BLUE) },
      { key: 'b2', title: '②', width: 40, headerAlign: 'center', cellAlign: 'center', render: makeBallRender(BLUE) },
    ],
  },
  {
    key: 'backAnalysis', title: '后区分析', headerAlign: 'center',
    children: [
      { key: 'bOddCombo',  title: '奇偶型',   width: 60, headerAlign: 'center', cellAlign: 'center', render: () => {} },
      { key: 'bSizeCombo', title: '大小型',   width: 60, headerAlign: 'center', cellAlign: 'center', render: () => {} },
      { key: 'bSumZone',   title: '和值区间', width: 60, headerAlign: 'center', cellAlign: 'center', render: () => {} },
      { key: 'bSum',       title: '和值趋势', width: 70, headerAlign: 'center', cellAlign: 'center', render: () => {} },
      { key: 'bSpan',      title: '跨度趋势', width: 60, headerAlign: 'center', cellAlign: 'center', render: () => {} },
    ],
  },
]

const tableData = reactive(rawHistory.map((r, i) => {
  const s = rowStatsList[i]
  return {
    ...r,
    fZ1: s.fZ1, fZ2: s.fZ2, fZ3: s.fZ3, fSpan: s.fSpan, fAC2: s.fAC,
    bSpan: s.bSpan, bOddCombo: s.bOddCombo, bSizeCombo: s.bSizeCombo, bSumZone: s.bSumZone,
  }
}))

// ─── Overlay：区间色块 + 跨度折线 ─────────────────────────────────────────────

/** 在某列内按个数绘制对应区颜色的数字徽章 */
function drawZoneCount(payload: OverlayDrawPayload, key: string, counts: number[], color: string) {
  const { getColIndexByKey, getCellRect, drawRoundRect, drawText } = payload
  const colIdx = getColIndexByKey(key)
  if (colIdx < 0) return
  for (let rowIdx = 0; rowIdx < tableData.length; rowIdx++) {
    const cnt = counts[rowIdx]
    const { x, y, w, h } = getCellRect(colIdx, rowIdx)
    const alpha = cnt === 0 ? 0.12 : 0.18 + cnt * 0.2
    drawRoundRect(x + 6, y + 5, w - 12, h - 10, 4, color + Math.round(alpha * 255).toString(16).padStart(2, '0'))
    drawText(String(cnt), x + w / 2, y + h / 2, { align: 'center', baseline: 'middle', color: cnt > 0 ? color : '#ccc', fontSize: 13 })
  }
}

/** 组合类型标签：円角色块 + 文字 */
function drawComboTag(
  payload: OverlayDrawPayload,
  key: string,
  values: number[],
  labels: string[],
  colors: string[],
) {
  const { getColIndexByKey, getCellRect, drawRoundRect, drawText } = payload
  const colIdx = getColIndexByKey(key)
  if (colIdx < 0) return
  for (let rowIdx = 0; rowIdx < tableData.length; rowIdx++) {
    const v = values[rowIdx]
    const color = colors[v]
    const { x, y, w, h } = getCellRect(colIdx, rowIdx)
    const alphaBg = Math.round(0.18 * 255).toString(16).padStart(2, '0')
    drawRoundRect(x + 5, y + 5, w - 10, h - 10, 4, color + alphaBg)
    drawText(labels[v], x + w / 2, y + h / 2, { align: 'center', baseline: 'middle', color, fontSize: 11 })
  }
}

function onBodyOverlay(payload: OverlayDrawPayload) {
  drawZoneCount(payload, 'fZ1', rowStatsList.map(s => s.fZ1), Z1_COLOR)
  drawZoneCount(payload, 'fZ2', rowStatsList.map(s => s.fZ2), Z2_COLOR)
  drawZoneCount(payload, 'fZ3', rowStatsList.map(s => s.fZ3), Z3_COLOR)

  // 跨度 + AC值：横向点位趋势
  const fSpanMin = Math.min(...rowStatsList.map(s => s.fSpan))
  const fSpanMax = Math.max(...rowStatsList.map(s => s.fSpan))
  const fACMin   = Math.min(...rowStatsList.map(s => s.fAC))
  const fACMax   = Math.max(...rowStatsList.map(s => s.fAC))
  const bSpanMin = Math.min(...rowStatsList.map(s => s.bSpan))
  const bSpanMax = Math.max(...rowStatsList.map(s => s.bSpan))

  drawSumTrend(payload, tableData as any, 'fSpan', SPAN_COLOR, fSpanMin, fSpanMax)
  drawSumTrend(payload, tableData as any, 'fAC2',  '#00838f',  fACMin,   fACMax)
  drawSumTrend(payload, tableData as any, 'bSpan', BLUE,       bSpanMin, bSpanMax)

  // 后区组合标签
  drawComboTag(payload, 'bOddCombo',
    rowStatsList.map(s => s.bOddCombo),
    ['奇奇', '奇偶', '偶偶'],
    ['#e53935', '#fb8c00', '#5c6bc0'],
  )
  drawComboTag(payload, 'bSizeCombo',
    rowStatsList.map(s => s.bSizeCombo),
    ['双小', '大小', '双大'],
    ['#388e3c', '#fb8c00', '#e53935'],
  )
  drawComboTag(payload, 'bSumZone',
    rowStatsList.map(s => s.bSumZone),
    ['和小', '和中', '和大'],
    ['#388e3c', '#fb8c00', '#e53935'],
  )

  // 后区和值趋势
  const bSumMin = Math.min(...rawHistory.map(r => r.bSum))
  const bSumMax = Math.max(...rawHistory.map(r => r.bSum))
  drawSumTrend(payload, tableData as any, 'bSum', '#0288d1', bSumMin, bSumMax)
}
</script>
