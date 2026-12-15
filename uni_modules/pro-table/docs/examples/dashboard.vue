<template>
  <view class="frame">
    <view class="title">
      <view class="mark">
        <view v-for="n in 6" :key="n" class="tile" />
      </view>
      <text>pro-table</text>
      <text class="label">门店经营日报</text>
      <text class="stack">uni-app / Vue 3</text>
    </view>
    <view class="desk">
      <pro-table
        class="sheet"
        :columns="columns"
        :data="rows"
        :options="options"
        :enable-striped="true"
        :enable-hover="false"
      />
    </view>
  </view>
</template>
<script setup lang="ts">
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type { ColumnNode, ProTableOptions, RowData } from '@/uni_modules/pro-table'
// trend 是归一化后的 14 日示例序列；环比和完成率由业务层提供。
const rows = [
  {
    id: 1,
    store: '滨江店',
    sales: 28640,
    orders: 216,
    rate: 106,
    delta: 16.8,
    trend: [6, 8, 7, 11, 9, 13, 12, 12, 17, 14, 17, 20, 19, 23],
  },
  {
    id: 2,
    store: '湖畔店',
    sales: 19520,
    orders: 148,
    rate: 92,
    delta: 5.2,
    trend: [10, 7, 12, 8, 10, 12, 9, 13, 16, 14, 17, 16, 13, 15],
  },
  {
    id: 3,
    store: '南山店',
    sales: 32160,
    orders: 253,
    rate: 118,
    delta: 22.4,
    trend: [6, 7, 10, 6, 8, 12, 11, 15, 12, 17, 19, 17, 18, 22],
  },
  {
    id: 4,
    store: '云港店',
    sales: 24800,
    orders: 183,
    rate: 97,
    delta: -3.6,
    trend: [17, 19, 16, 21, 17, 14, 17, 13, 11, 12, 9, 12, 8, 13],
  },
  {
    id: 5,
    store: '西街店',
    sales: 15960,
    orders: 127,
    rate: 85,
    delta: -8.1,
    trend: [20, 17, 18, 14, 15, 17, 12, 7, 11, 9, 13, 11, 9, 6],
  },
  {
    id: 6,
    store: '北辰店',
    sales: 27310,
    orders: 202,
    rate: 103,
    delta: 12.3,
    trend: [8, 5, 7, 6, 10, 8, 12, 11, 16, 12, 14, 16, 19, 18],
  },
]
const options: ProTableOptions = {
  fontSize: 16,
  padding: [15, 18],
  bodyBgColor: '#10242e',
  textColor: '#eff8fb',
  headerBgColor: '#1c3643',
  borderColor: '#29424e',
  stripedBgColor: '#132a36',
}
const color = (r: RowData) => (r.delta > 0 ? '#59e6b8' : '#ff997c')
const columns: ColumnNode[] = [
  {
    key: 'store',
    title: '门店',
    width: 146,
    fixed: 'left',
    render({ ctx, x, y, height, row, drawCircle }) {
      const cy = y + height / 2
      drawCircle(x + 29, cy, 13, row.rate >= 100 ? '#234c4b' : '#234369', {
        text: '0' + row.id,
        textColor: row.rate >= 100 ? '#80f4ce' : '#a8cbff',
      })
      ctx.setTextAlign('left')
      ctx.setTextBaseline('middle')
      ctx.setFillStyle('#f5fbff')
      ctx.setFontSize(16)
      ctx.fillText(row.store, x + 56, cy)
    },
  },
  {
    key: 'sales',
    title: '销售额',
    width: 144,
    cellAlign: 'right',
    sortable: true,
    defaultSortOrder: 'desc',
    render({ value, drawText }) {
      drawText('¥ ' + value.toLocaleString('en-US'))
    },
  },
  { key: 'orders', title: '订单数', width: 99, cellAlign: 'right' },
  {
    key: 'trend',
    title: '近 14 日销售趋势',
    width: 206,
    render({ ctx, x, y, width, height, value, row, drawCircle }) {
      const pts: number[][] = value.map((v: number, i: number) => [
        x + 23 + (i * (width - 46)) / 13,
        y + height / 2 + 14 - v,
      ])
      ctx.beginPath()
      pts.forEach(([a, b]: number[], i: number) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)))
      ctx.setStrokeStyle(color(row))
      ctx.setLineWidth(2.4)
      ctx.setLineJoin('round')
      ctx.stroke()
      ctx.lineTo(x + width - 23, y + height - 10)
      ctx.lineTo(x + 23, y + height - 10)
      ctx.closePath()
      ctx.setGlobalAlpha(0.1)
      ctx.setFillStyle(color(row))
      ctx.fill()
      ctx.setGlobalAlpha(1)
      drawCircle(pts[13][0], pts[13][1], 3.2, color(row))
    },
  },
  {
    key: 'delta',
    title: '日环比',
    width: 108,
    cellAlign: 'right',
    render({ row, value, drawText }) {
      drawText((value > 0 ? '+' : '') + value + '%', color(row))
    },
  },
  {
    key: 'rate',
    title: '目标完成率',
    width: 193,
    cellAlign: 'right',
    render({ ctx, x, y, width, height, value, drawText }) {
      const w = width - 96,
        h = y + height / 2 - 4
      ctx.setFillStyle('#2d4756')
      ctx.fillRect(x + 18, h, w, 8)
      ctx.setFillStyle(value >= 100 ? '#59e6b8' : '#72a9ff')
      ctx.fillRect(x + 18, h, w * Math.min(1, value / 100), 8)
      drawText(value + '%')
    },
  },
]
</script>
<style scoped>
.frame {
  width: 100%;
  max-width: 960px;
  height: 466px;
  background: #091a23;
  box-sizing: border-box;
  padding: 0 32px 32px;
  color: white;
}
.title {
  display: flex;
  align-items: center;
  height: 84px;
  gap: 14px;
  line-height: 1;
  font:
    700 33px 'Segoe UI',
    sans-serif;
}
.title .label {
  font:
    500 18px 'Microsoft YaHei',
    sans-serif;
  border-left: 1px solid #396071;
  margin: 7px 0 0 7px;
  padding-left: 20px;
  color: #ccdde8;
}
.title .stack {
  margin-left: auto;
  font: 16px Consolas;
  color: #a4c5cf;
  margin-top: 9px;
}
.mark {
  display: grid;
  grid-template-columns: 11px 21px;
  gap: 3px;
  margin-top: 6px;
  transform: skew(-9deg);
}
.mark .tile {
  height: 8px;
  background: #5ce9ba;
  display: block;
  border-radius: 1px;
}
.mark .tile:nth-child(n + 3) {
  background: #6aaaff;
}
.mark .tile:nth-child(n + 5) {
  background: #397de4;
}
.desk {
  width: 100%;
  height: 350px;
  border-radius: 8px;
  overflow: hidden;
  outline: 1px solid #355365;
}
.sheet {
  display: block;
  width: 100%;
  height: 100%;
}
@media (max-width: 660px) {
  .frame {
    padding: 0 12px 32px;
  }
  .title .stack {
    display: none;
  }
  .title {
    font-size: 25px;
    gap: 8px;
  }
  .title .label {
    margin-left: 2px;
    font-size: 15px;
    padding-left: 10px;
  }
}
</style>
