<template>
  <pro-table
    :columns="columns"
    :data="tableData"
    :options="tableOptions"
    :body-overlay-draw="onBodyOverlay"
  />
</template>

<!--
  奇偶/大小分析视图
  列结构：期号(fixed) | 前区号码①-⑤ | 前奇偶比 | 前大小比 | 后区号码①② | 后奇偶比 | 后大小比

  Overlay：
  - 奇偶比/大小比列内：用水平分割色块展示比值（左=奇/大，右=偶/小）
  - 两色模式：奇=橙红 #e53935，偶=蓝灰 #5c6bc0；大=橙 #ef6c00，小=绿 #388e3c
-->

<script lang="ts" setup>
import { reactive } from 'vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type { ColumnNode, CellRenderParams, ProTableOptions, OverlayDrawPayload } from '@/uni_modules/pro-table'
import { rawHistory, rowStatsList, FRONT_BIG, BACK_BIG } from './lottery-types'

const RED  = '#e53935'
const BLUE = '#1565c0'
const ODD_COLOR  = '#e53935'   // 奇数
const EVEN_COLOR = '#5c6bc0'   // 偶数
const BIG_COLOR  = '#ef6c00'   // 大
const SMALL_COLOR = '#388e3c'  // 小

const tableOptions: ProTableOptions = { fontSize: 11, padding: [5, 2], stripedBgColor: 'rgba(0,0,0,0.025)', rowHeight: 34 }

function makeBallRender(color: string) {
  return ({ value, drawCircle, x, y, width, height }: CellRenderParams) => {
    if (!value || value <= 0) return
    drawCircle(x + width / 2, y + height / 2, Math.min(width, height) / 2 - 2, color, { text: String(value), textColor: '#fff' })
  }
}

/** 奇偶比/大小比列的 render 函数工厂 */
function makeRatioRender(totalKey: number) {
  return () => {} // 内容由 Overlay 绘制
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
    key: 'frontAnalysis', title: '前区分析', headerAlign: 'center',
    children: [
      { key: 'fOddEven', title: '奇偶比', width: 68, headerAlign: 'center', cellAlign: 'center', render: makeRatioRender(5) },
      { key: 'fBigSmall', title: '大小比', width: 68, headerAlign: 'center', cellAlign: 'center', render: makeRatioRender(5) },
      { key: 'fAC', title: 'AC值', width: 50, headerAlign: 'center', cellAlign: 'center' },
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
      { key: 'bOddEven', title: '奇偶比', width: 68, headerAlign: 'center', cellAlign: 'center', render: makeRatioRender(2) },
      { key: 'bBigSmall', title: '大小比', width: 68, headerAlign: 'center', cellAlign: 'center', render: makeRatioRender(2) },
    ],
  },
]

const tableData = reactive(rawHistory.map((r, i) => {
  const s = rowStatsList[i]
  return {
    ...r,
    fOddEven:  `${s.fOdd}:${s.fEven}`,
    fBigSmall: `${s.fBig}:${s.fSmall}`,
    fAC:       s.fAC,
    bOddEven:  `${s.bOdd}:${s.bEven}`,
    bBigSmall: `${s.bBig}:${s.bSmall}`,
  }
}))

// ─── Overlay：分割色块 ────────────────────────────────────────────────────────

function drawRatioBar(
  payload: OverlayDrawPayload,
  key: string,
  leftCount: number[],  // 每行左侧（奇/大）数量
  total: number,
  leftColor: string,
  rightColor: string,
) {
  const { getColIndexByKey, getCellRect, drawRect, drawText } = payload
  const colIdx = getColIndexByKey(key)
  if (colIdx < 0) return
  for (let rowIdx = 0; rowIdx < tableData.length; rowIdx++) {
    const left = leftCount[rowIdx]
    const right = total - left
    const { x, y, w, h } = getCellRect(colIdx, rowIdx)
    const pad = 2
    const barW = w - pad * 2
    const leftW = Math.round((left / total) * barW)
    const rightW = barW - leftW
    if (leftW > 0)  drawRect(x + pad, y + pad, leftW, h - pad * 2, leftColor, 0.75)
    if (rightW > 0) drawRect(x + pad + leftW, y + pad, rightW, h - pad * 2, rightColor, 0.75)
    // 比值文字
    const label = `${left}:${right}`
    drawText(label, x + w / 2, y + h / 2, { align: 'center', baseline: 'middle', color: '#fff', fontSize: 11 })
  }
}

function onBodyOverlay(payload: OverlayDrawPayload) {
  drawRatioBar(payload, 'fOddEven',  rowStatsList.map(s => s.fOdd),  5, ODD_COLOR,   EVEN_COLOR)
  drawRatioBar(payload, 'fBigSmall', rowStatsList.map(s => s.fBig),  5, BIG_COLOR,   SMALL_COLOR)
  drawRatioBar(payload, 'bOddEven',  rowStatsList.map(s => s.bOdd),  2, ODD_COLOR,   EVEN_COLOR)
  drawRatioBar(payload, 'bBigSmall', rowStatsList.map(s => s.bBig),  2, BIG_COLOR,   SMALL_COLOR)
}
</script>
