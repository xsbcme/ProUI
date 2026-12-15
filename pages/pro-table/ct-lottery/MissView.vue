<template>
  <pro-table
    :columns="frontColumns"
    :data="frontData"
    :options="tableOptions"
    :body-overlay-draw="onBodyOverlay"
  />
  <pro-table
    :columns="backColumns"
    :data="backData"
    :options="backTableOptions"
    :body-overlay-draw="onBackBodyOverlay"
  />
</template>

<!--
  遗漏分析视图
  行 = 号码（1-35 前区、1-12 后区），列 = 统计指标
  列结构：号码 | 当前遗漏 | 最大遗漏 | 平均间隔 | 出现次数 | 遗漏柱状图
  柱状图：当前遗漏 / 最大遗漏 的比例，颜色随遗漏程度变化
-->

<script lang="ts" setup>
import { reactive } from 'vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type { ColumnNode, CellRenderParams, ProTableOptions, OverlayDrawPayload } from '@/uni_modules/pro-table'
import { frontMissStats, backMissStats, HISTORY_COUNT } from './lottery-types'

const RED  = '#e53935'
const BLUE = '#1565c0'

const tableOptions: ProTableOptions = { fontSize: 11, padding: [5, 2], rowHeight: 34, stripedBgColor: 'rgba(0,0,0,0.025)' }
const backTableOptions: ProTableOptions = { ...tableOptions, stripedBgColor: 'rgba(21,101,192,0.04)' }

// 徽章：当前遗漏 / 最大遗漏
function makeBadgeRender(alertThreshold: number, color: string) {
  return ({ ctx, value, x, y, width, height }: CellRenderParams) => {
    const v = Number(value)
    if (!v && v !== 0) return
    const hot = v >= alertThreshold
    const bgColor = hot ? color : '#999'
    // 圆角矩形背景
    const px = x + 6, py = y + 5, pw = width - 12, ph = height - 10, r = 4
    ctx.save()
    ctx.setGlobalAlpha(hot ? 0.2 : 0.12)
    ctx.setFillStyle(bgColor)
    ctx.beginPath()
    ctx.moveTo(px + r, py)
    ctx.lineTo(px + pw - r, py)
    ctx.arc(px + pw - r, py + r, r, -Math.PI / 2, 0)
    ctx.lineTo(px + pw, py + ph - r)
    ctx.arc(px + pw - r, py + ph - r, r, 0, Math.PI / 2)
    ctx.lineTo(px + r, py + ph)
    ctx.arc(px + r, py + ph - r, r, Math.PI / 2, Math.PI)
    ctx.lineTo(px, py + r)
    ctx.arc(px + r, py + r, r, Math.PI, -Math.PI / 2)
    ctx.closePath()
    ctx.fill()
    // 数值文字
    ctx.setGlobalAlpha(1)
    ctx.setFillStyle(hot ? color : '#666')
    ctx.setFontSize(hot ? 12 : 11)
    ctx.setTextAlign('center')
    ctx.setTextBaseline('middle')
    ctx.fillText(String(v), x + width / 2, y + height / 2)
    ctx.restore()
  }
}

// 号码圆球列
function makeNumRender(color: string) {
  return ({ value, drawCircle, x, y, width, height }: CellRenderParams) => {
    drawCircle(x + width / 2, y + height / 2, Math.min(width, height) / 2 - 2,
      color, { text: String(value), textColor: '#fff' })
  }
}

function buildColumns(ballColor: string, alertMiss: number): ColumnNode[] {
  return [
    { key: 'num',         title: '号码',   width: 56,  headerAlign: 'center', cellAlign: 'center', render: makeNumRender(ballColor) },
    { key: 'current',     title: '当前遗漏', width: 70, headerAlign: 'center', cellAlign: 'center',
      render: makeBadgeRender(alertMiss, ballColor) },
    { key: 'maxMiss',     title: '最大遗漏', width: 70, headerAlign: 'center', cellAlign: 'center',
      render: makeBadgeRender(alertMiss, '#f57c00') },
    { key: 'avgInterval', title: '平均间隔', width: 70, headerAlign: 'center', cellAlign: 'center',
      render: ({ value, drawText }: CellRenderParams) => { if (value != null) drawText(String(value), '#555') } },
    { key: 'count',       title: '出现次数', width: 70, headerAlign: 'center', cellAlign: 'center',
      render: ({ value, drawText }: CellRenderParams) => { if (value != null) drawText(String(value), '#333') } },
    { key: 'bar', title: '遗漏度（当前/历史最大）', headerAlign: 'center',
      children: [
        { key: 'barCurrent', title: '当前', width: 120, headerAlign: 'center', cellAlign: 'center', render: () => {} },
        { key: 'barMax',     title: '历史最大', width: 120, headerAlign: 'center', cellAlign: 'center', render: () => {} },
      ],
    },
  ]
}

const frontColumns = buildColumns(RED, 10)
const backColumns  = buildColumns(BLUE, 5)

const frontData = reactive(frontMissStats.map(s => ({ ...s, barCurrent: s.current, barMax: s.maxMiss })))
const backData  = reactive(backMissStats.map(s => ({ ...s, barCurrent: s.current, barMax: s.maxMiss })))

// ─── Overlay：遗漏横向进度条 ─────────────────────────────────────────────────

function drawMissBar(
  payload: OverlayDrawPayload,
  data: typeof frontData,
  key: string,
  valueKey: 'current' | 'maxMiss',
  maxVal: number,
  color: string,
) {
  const { getColIndexByKey, getCellRect, drawRect, drawText } = payload
  const colIdx = getColIndexByKey(key)
  if (colIdx < 0) return
  for (let rowIdx = 0; rowIdx < data.length; rowIdx++) {
    const val = data[rowIdx][valueKey]
    const { x, y, w, h } = getCellRect(colIdx, rowIdx)
    const ratio = Math.min(val / maxVal, 1)
    const pad = 4
    const barH = 10
    const barY = y + (h - barH) / 2
    // 背景轨道
    drawRect(x + pad, barY, w - pad * 2, barH, '#eee', 1)
    // 进度
    if (ratio > 0) {
      const g = Math.round(200 - ratio * 150)
      drawRect(x + pad, barY, (w - pad * 2) * ratio, barH, `rgb(220,${g},30)`, 0.85)
    }
    // 数值
    drawText(String(val), x + w - pad - 2, y + h / 2, { align: 'right', baseline: 'middle', color: '#555', fontSize: 10 })
  }
}

const frontMaxMiss = Math.max(...frontMissStats.map(s => s.maxMiss), 1)
const backMaxMiss  = Math.max(...backMissStats.map(s => s.maxMiss), 1)

function onBodyOverlay(payload: OverlayDrawPayload) {
  drawMissBar(payload, frontData, 'barCurrent', 'current', frontMaxMiss, RED)
  drawMissBar(payload, frontData, 'barMax',     'maxMiss', frontMaxMiss, '#f57c00')
}

function onBackBodyOverlay(payload: OverlayDrawPayload) {
  drawMissBar(payload, backData, 'barCurrent', 'current', backMaxMiss, BLUE)
  drawMissBar(payload, backData, 'barMax',     'maxMiss', backMaxMiss, '#f57c00')
}
</script>
