<template>
  <view class="report">
    <pro-table
      class="grid"
      :columns="columns"
      :data="stores"
      :options="options"
      :tree-props="tree"
      :row-selection="{ type: 'checkbox' }"
      v-model:selectedRowKeys="selected"
      @row-select-change="onSelection"
      @cell-click="clearOnTreeClick"
    />
  </view>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import type { ColumnNode, ProTableOptions, RowData, TreeConfig } from '@/uni_modules/pro-table'
const stores = [
  {
    id: 'E',
    store: '华东区',
    sales: 48160,
    orders: 364,
    children: [
      { id: 1, store: '滨江店', sales: 28640, orders: 216 },
      { id: 2, store: '湖畔店', sales: 19520, orders: 148 },
    ],
  },
  {
    id: 'S',
    store: '华南区',
    sales: 56960,
    orders: 436,
    children: [
      { id: 3, store: '南山店', sales: 32160, orders: 253 },
      { id: 4, store: '云港店', sales: 24800, orders: 183 },
    ],
  },
  {
    id: 'N',
    store: '华北区',
    sales: 43270,
    orders: 329,
    children: [
      { id: 5, store: '西街店', sales: 15960, orders: 127 },
      { id: 6, store: '北辰店', sales: 27310, orders: 202 },
    ],
  },
]
const tree: TreeConfig = {
  rowKey: 'id',
  treeColumnKey: 'store',
  indent: 20,
  defaultExpandedKeys: ['E', 'S'],
}
const selected = ref<number[]>([])
const columns: ColumnNode[] = [
  { key: 'store', title: '大区 / 门店', minWidth: 130 },
  {
    key: 'sales',
    title: '销售额',
    cellAlign: 'right',
    minWidth: 92,
    render: ({ value, drawText }) => drawText(`¥${value}`),
  },
  { key: 'orders', title: '订单数', cellAlign: 'right', minWidth: 80 },
]
const options: ProTableOptions = {
  fontSize: 14,
  padding: [11, 12],
  textColor: '#203451',
  headerBgColor: '#e8effa',
  borderColor: '#dce5f2',
  rowBgColor: (row) => (row.__hasChildren__ ? '#f1f6fc' : undefined),
}
// 示例采用保守策略：点树列时清除勾选，避免折叠后原索引指向另一家门店。
function clearOnTreeClick({ colKey, isHeader }: { colKey: string; isHeader: boolean }) {
  if (colKey === 'store' && !isHeader) selected.value = []
}
// 勾选状态用当前页下标；提交时从 rows 取业务主键。
function onSelection({ rows }: { rows: RowData[] }) {
  console.log(
    'selected',
    rows.map((r) => r.id),
  )
}
</script>
<style scoped>
.report {
  height: 312px;
  min-width: 0;
}
.grid {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
