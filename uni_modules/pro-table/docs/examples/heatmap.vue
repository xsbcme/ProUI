<template>
  <view class="report">
    <pro-table
      class="grid"
      :columns="columns"
      :data="rows"
      :options="options"
      :fixed-rows="summary"
      :enable-hover="false"
    />
  </view>
</template>
<script setup lang="ts">
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type {
  ColumnNode,
  ProTableOptions,
  FixedRowDef,
  RowData,
} from '@/uni_modules/pro-table'
const stores = [
  '滨江店',
  '湖畔店',
  '南山店',
  '云港店',
  '西街店',
  '北辰店',
  '江湾店',
  '海棠店',
  '东湖店',
  '枫桥店',
  '星河店',
  '青山店',
]
// 生成可复现的演示数据，实际接入时替换为接口返回值。
const rows = Array.from({ length: 48 }, (_, i) => {
  const row: RowData = { store: stores[i % 12] + (Math.floor(i / 12) + 1) + '号柜', total: 0 }
  for (let d = 0; d < 14; d++) {
    const n =
      12 +
      Math.round(
        32 + 18 * Math.sin(d * 0.89 + i * 0.66) + 12 * Math.cos(d * 0.62 - i * 0.87),
      ) +
      ((i * 7 + d * 13) % 17)
    row[`d${d}`] = n
    row.total += n
  }
  return row
})
const days = ['一', '二', '三', '四', '五', '六', '日']
const columns: ColumnNode[] = [
  { key: 'store', title: '门店 / 柜台', fixed: 'left', width: 128, cellAlign: 'center' },
  ...['第一周 · 订单数', '第二周 · 订单数'].map((title, k) => ({
    key: 'week' + k,
    title,
    children: days.map((day, i): ColumnNode => ({
      key: `d${7 * k + i}`,
      title: `周${day}`,
      width: 74,
      cellAlign: 'center',
      render({ drawText, value, row }) {
        drawText(value, row.sum ? '#154585' : value >= 65 ? '#ffffff' : '#113e5b')
      },
    })),
  })),
  {
    key: 'total',
    title: '两周合计',
    fixed: 'right',
    width: 100,
    cellAlign: 'center',
    render: ({ drawText, value }) => drawText(value, '#183665'),
  },
]
// 两周合计按全部数据求和，不随可视区变化。
const sum: RowData = { store: '全部合计', sum: true }
for (const k of Object.keys(rows[0]).filter((k) => k !== 'store'))
  sum[k] = rows.reduce((s, r) => s + r[k], 0)
const summary: FixedRowDef[] = [{ position: 'bottom', data: sum }]
const options: ProTableOptions = {
  fontSize: 14,
  padding: [12, 8],
  textColor: '#16335c',
  headerBgColor: '#e8effa',
  borderColor: '#dbe4f1',
  rowBgColor: (row) => (row.sum ? '#e8effa' : undefined),
  cellBgColor(row, _, key) {
    if (!key.startsWith('d')) return
    const n = row[key]
    if (n >= 75) return '#1656ac'
    if (n >= 65) return '#2372c1'
    if (n >= 55) return '#79c5e6'
    if (n >= 45) return '#ace2ef'
    if (n >= 35) return '#d6f2f6'
    return '#eff9fa'
  },
}
</script>
<style scoped>
.report {
  height: 369px;
  min-width: 0;
}
.grid {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
