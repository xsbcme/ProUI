<template>
  <view class="report">
    <pro-table
      class="grid"
      :columns="columns"
      :data="rows"
      :options="options"
      :enable-striped="true"
      @cell-click="onCellClick"
    />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type {
  ColumnNode,
  ProTableOptions,
  RowData,
} from '@/uni_modules/pro-table'

const columns: ColumnNode[] = [
  { key: 'store', title: '门店', width: 98, fixed: 'left' },
  {
    key: 'sales',
    title: '销售额（元）',
    minWidth: 126,
    sortable: true,
    cellAlign: 'right',
    render: ({ value, drawText }) => drawText('¥' + value),
  },
  {
    key: 'orders',
    title: '订单数',
    minWidth: 92,
    cellAlign: 'right',
    sortable: true,
  },
  {
    key: 'rate',
    title: '完成率',
    minWidth: 96,
    cellAlign: 'center',
    render: ({ value, drawText }) => {
      drawText(value + '%', value >= 100 ? '#08795b' : '#235ac4')
    },
  },
]

const rows = ref([
  { id: 1, store: '滨江店', sales: 28640, orders: 216, rate: 106 },
  { id: 2, store: '湖畔店', sales: 19520, orders: 148, rate: 92 },
  { id: 3, store: '南山店', sales: 32160, orders: 253, rate: 118 },
  { id: 4, store: '云港店', sales: 24800, orders: 183, rate: 97 },
  { id: 5, store: '西街店', sales: 15960, orders: 127, rate: 85 },
])

const options: ProTableOptions = {
  fontSize: 14,
  padding: [12, 12],
  textColor: '#203451',
  headerBgColor: '#e9f1ff',
  stripedBgColor: '#f6f9ff',
  borderColor: '#dfe7f4',
}

function onCellClick({
  row,
  isHeader,
}: {
  row: RowData | null
  isHeader: boolean
}) {
  if (!isHeader && row) {
    uni.showToast({
      title: row.store + ' · ' + row.orders + ' 单',
      icon: 'none',
    })
  }
}
</script>

<style scoped>
.report {
  height: 246px;
  min-width: 0;
}
.grid {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
