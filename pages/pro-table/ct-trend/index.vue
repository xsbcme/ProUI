<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="走势图 Overlay" />
    </template>
    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="bodyData"
        :fixed-rows="fixedRows"
        :options="tableOptions"
        :body-overlay-draw="onBodyOverlay"
        :fixed-top-overlay-draw="onFixedTopOverlay"
        :fixed-bottom-overlay-draw="onFixedBottomOverlay"
        @cell-click="onCellClick"
      />
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { reactive } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type {
  ColumnNode,
  CellRenderParams,
  FixedRowDef,
  ProTableOptions,
  OverlayDrawPayload,
} from '@/uni_modules/pro-table'

// ─── 自定义单元格渲染：数字圆圈 ──────────────────────────────────────────────

/** 预选行：已选则画蓝色圆圈，未选则空白；历史行绘制文字 */
function renderNumCell({ row, value, drawCircle, drawText, x, y, width, height }: CellRenderParams) {
  if (row.isPreselect) {
    if (value == null || value < 0) return
    const r = Math.min(width, height) / 2 - 3
    drawCircle(x + width / 2, y + height / 2, r, '#1677ff', { text: String(value) })
  } else {
    if (value == null || value === '' || value === undefined) return
    drawText(String(value))
  }
}

// ─── 列定义 ──────────────────────────────────────────────────────────────────

const columns: ColumnNode[] = [
  { key: 'issue', title: '期号', width: 100, headerAlign: 'center', cellAlign: 'center', fixed: 'left' },
  {
    key: 'openNums', title: '开奖号码', headerAlign: 'center',
    children: [
      { key: 'hundreds', title: '百', width: 60, headerAlign: 'center', cellAlign: 'center', render: renderNumCell },
      { key: 'tens', title: '十', width: 60, headerAlign: 'center', cellAlign: 'center', render: renderNumCell },
      { key: 'units', title: '个', width: 60, headerAlign: 'center', cellAlign: 'center', render: renderNumCell },
    ],
  },
  {
    key: 'sum', title: '和值', width: 60, headerAlign: 'center', cellAlign: 'center',
    render: ({ row, value, drawText }: CellRenderParams) => {
      if (row.isPreselect && value < 0) return
      drawText(String(value))
    },
  },
  {
    key: 'sumTrend', title: '和值分布', headerAlign: 'center',
    children: Array.from({ length: 28 }, (_, i) => ({
      key: `sum_${i}`, title: String(i), width: 28,
      headerAlign: 'center' as const, cellAlign: 'center' as const,
      render: () => {},
    })),
  },
  {
    key: 'baiTrend', title: '百位走势', headerAlign: 'center',
    children: Array.from({ length: 10 }, (_, i) => ({
      key: `bai_${i}`, title: String(i), width: 28,
      headerAlign: 'center' as const, cellAlign: 'center' as const,
      render: () => {},
    })),
  },
  {
    key: 'shiTrend', title: '十位走势', headerAlign: 'center',
    children: Array.from({ length: 10 }, (_, i) => ({
      key: `shi_${i}`, title: String(i), width: 28,
      headerAlign: 'center' as const, cellAlign: 'center' as const,
      render: () => {},
    })),
  },
  {
    key: 'geTrend', title: '个位走势', headerAlign: 'center',
    children: Array.from({ length: 10 }, (_, i) => ({
      key: `ge_${i}`, title: String(i), width: 28,
      headerAlign: 'center' as const, cellAlign: 'center' as const,
      render: () => {},
    })),
  },
  { key: 'issue', title: '期号', width: 100, headerAlign: 'center', cellAlign: 'center', fixed: 'right' },
]

// ─── 数据 ────────────────────────────────────────────────────────────────────

interface TrendRow {
  issue: string
  hundreds: number
  tens: number
  units: number
  sum: number
  isPreselect?: boolean
  [key: string]: any
}

const PRESELECT_COUNT = 3

const preselectRows = reactive<TrendRow[]>(
  Array.from({ length: PRESELECT_COUNT }, (_, i) => ({
    issue: `预选${i + 1}`,
    hundreds: -1, tens: -1, units: -1, sum: -1,
    isPreselect: true,
  }))
)

const historyData: TrendRow[] = [
  { issue: '2026001', hundreds: 5, tens: 3, units: 1, sum: 9 },
  { issue: '2026002', hundreds: 0, tens: 7, units: 4, sum: 11 },
  { issue: '2026003', hundreds: 8, tens: 1, units: 2, sum: 11 },
  { issue: '2026004', hundreds: 2, tens: 9, units: 0, sum: 11 },
  { issue: '2026005', hundreds: 6, tens: 4, units: 5, sum: 15 },
  { issue: '2026006', hundreds: 1, tens: 1, units: 9, sum: 11 },
  { issue: '2026007', hundreds: 7, tens: 2, units: 3, sum: 12 },
  { issue: '2026008', hundreds: 3, tens: 8, units: 6, sum: 17 },
  { issue: '2026009', hundreds: 4, tens: 0, units: 8, sum: 12 },
  { issue: '2026010', hundreds: 1, tens: 5, units: 7, sum: 13 },
  { issue: '2026011', hundreds: 0, tens: 2, units: 8, sum: 10 },
]

const bodyData = reactive<TrendRow[]>([...historyData])

// 填充走势分布字段
bodyData.forEach((row: TrendRow) => {
  for (let s = 0; s <= 27; s++) row[`sum_${s}`] = row.sum === s ? 1 : 0
  for (let d = 0; d <= 9; d++) {
    row[`bai_${d}`] = row.hundreds === d ? 1 : 0
    row[`shi_${d}`] = row.tens === d ? 1 : 0
    row[`ge_${d}`] = row.units === d ? 1 : 0
  }
})

// ─── 固定行 ──────────────────────────────────────────────────────────────────

/** 顶部统计行 */
const statsRow = reactive<Record<string, any>>({ issue: '出现次数', hundreds: '', tens: '', units: '', sum: '' })
for (let s = 0; s <= 27; s++) {
  statsRow[`sum_${s}`] = bodyData.filter((r: TrendRow) => r.sum === s).length
}

const fixedRows = reactive<FixedRowDef[]>([
  {
    position: 'top',
    data: statsRow,
    spans: { hundreds: { colspan: 4 } },
    cellRender: {
      // 统计行的走势列不渲染默认内容（由 overlay 绘制）
      ...Object.fromEntries(
        Array.from({ length: 28 }, (_, i) => [`sum_${i}`, () => {}])
      ),
    },
  },
  ...preselectRows.map((row) => ({
    position: 'bottom' as const,
    data: row,
  })),
])

// ─── 表格选项 ─────────────────────────────────────────────────────────────────

const tableOptions: ProTableOptions = {
  rowBgColor: (row: Record<string, any>) => row.isPreselect ? '#fffbe6' : undefined,
}

// ─── 走势连线通用绘制 ───────────────────────────────────────────────────────

function drawTrendLine(
  payload: OverlayDrawPayload,
  rows: TrendRow[],
  prefix: string,
  field: keyof TrendRow,
  color: string,
) {
  const { getColIndexByKey, getCellCenter, getCellRadius, drawCircle, drawPolyline } = payload
  const pts: Array<{ x: number; y: number; r: number; val: number }> = []
  for (let i = 0; i < rows.length; i++) {
    const val = rows[i][field] as number
    if (val == null || val < 0) continue
    const colIdx = getColIndexByKey(`${prefix}_${val}`)
    if (colIdx < 0) continue
    const { x, y } = getCellCenter(colIdx, i)
    pts.push({ x, y, r: getCellRadius(colIdx), val })
  }
  if (pts.length === 0) return
  drawPolyline(pts, color)
  for (const p of pts) drawCircle(p.x, p.y, p.r, color, { text: String(p.val) })
}

// ─── Body Overlay：走势连线 + 圆圈 ────────────────────────────────────────────

function onBodyOverlay(payload: OverlayDrawPayload) {
  drawTrendLine(payload, bodyData, 'sum', 'sum', '#ff4d4f')
  drawTrendLine(payload, bodyData, 'bai', 'hundreds', '#ff4d4f')
  drawTrendLine(payload, bodyData, 'shi', 'tens', '#ff4d4f')
  drawTrendLine(payload, bodyData, 'ge', 'units', '#ff4d4f')
}

// ─── FixedTop Overlay：热力着色统计 ──────────────────────────────────────────

function onFixedTopOverlay(payload: OverlayDrawPayload) {
  const { getColIndexByKey, getCellCenter, drawCellBg, drawText } = payload

  const maxCount = Math.max(...Array.from({ length: 28 }, (_, s) => (statsRow[`sum_${s}`] as number) || 0))
  if (maxCount === 0) return

  for (let s = 0; s <= 27; s++) {
    const count = statsRow[`sum_${s}`] as number
    if (count === 0) continue
    const colIdx = getColIndexByKey(`sum_${s}`)
    if (colIdx < 0) continue

    // 热力背景
    const alpha = (count / maxCount) * 0.65
    drawCellBg(colIdx, 0, `rgba(255, 77, 79, ${alpha.toFixed(2)})`)

    // 次数文字
    const { x, y } = getCellCenter(colIdx, 0)
    drawText(String(count), x, y, {
      color: count >= maxCount * 0.7 ? '#ffffff' : '#d32f2f',
      fontSize: 9,
    })
  }
}

// ─── FixedBottom Overlay：预选行蓝色圆圈 + 连线 ─────────────────────────────

function onFixedBottomOverlay(payload: OverlayDrawPayload) {
  drawTrendLine(payload, preselectRows, 'sum', 'sum', '#1677ff')
  drawTrendLine(payload, preselectRows, 'bai', 'hundreds', '#1677ff')
  drawTrendLine(payload, preselectRows, 'shi', 'tens', '#1677ff')
  drawTrendLine(payload, preselectRows, 'ge', 'units', '#1677ff')
}

// ─── 单元格点击 ───────────────────────────────────────────────────────────────

function syncPreselectSum(row: TrendRow) {
  const { hundreds, tens, units } = row
  if (hundreds >= 0 && tens >= 0 && units >= 0) {
    const s = hundreds + tens + units
    row.sum = s
    for (let i = 0; i <= 27; i++) row[`sum_${i}`] = i === s ? 1 : 0
  } else {
    row.sum = -1
    for (let i = 0; i <= 27; i++) row[`sum_${i}`] = 0
  }
}

function onCellClick(payload: any) {
  if (payload.isHeader) {
    uni.showToast({ title: `列：${payload.colKey}`, icon: 'none', duration: 1500 })
    return
  }
  const row = payload.row as TrendRow | null
  if (!row) return

  if (row.isPreselect && ['hundreds', 'tens', 'units'].includes(payload.colKey)) {
    setTimeout(() => {
      uni.showActionSheet({
        itemList: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
        success: (res: { tapIndex: number }) => {
          row[payload.colKey] = res.tapIndex
          syncPreselectSum(row)
        },
        fail: () => {},
      })
    }, 150)
  } else {
    const title = `${payload.colKey}：${payload.value ?? '-'}`
    uni.showToast({ title, icon: 'none', duration: 1500 })
  }
}
</script>

<style lang="scss" scoped>
.table-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #fff;
  margin: 8px;
  border-radius: 4px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}
</style>
