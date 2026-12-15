<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="操作列按钮">
        <template #right>
          <demo-desc>
            <view class="desc-row">
              <text class="desc-text">render + drawButtons：自动绘制 / hover 高亮 / 点击反馈 / 命中回调；基于 ClickAreaRegistry 注册点击区域</text>
            </view>
          </demo-desc>
        </template>
      </custom-navbar>
    </template>
    <view class="table-wrap">
      <pro-table :columns="columns" :data="data" />
    </view>
    <view v-if="info" class="click-info">
      <text>{{ info }}</text>
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { ref } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import DemoDesc from '@/components/demo-desc.vue'
import type { ColumnNode, ActionButtonConfig } from '@/uni_modules/pro-table'

const info = ref('')

const actionBtns: ActionButtonConfig[] = [
  { key: 'view',   label: '查看', color: '#1890ff', onClick: (row) => info.value = `查看：${row.name}（ID=${row.id}）` },
  { key: 'edit',   label: '编辑', color: '#52c41a', onClick: (row) => info.value = `编辑：${row.name}（ID=${row.id}）` },
  { key: 'delete', label: '删除', color: '#ff4d4f', onClick: (row) => info.value = `删除：${row.name}（ID=${row.id}）` },
]

const columns: ColumnNode[] = [
  { key: 'id', title: 'ID', width: 60, cellAlign: 'center', headerAlign: 'center' },
  { key: 'name', title: '姓名', width: 100 },
  { key: 'dept', title: '部门', width: 120 },
  { key: 'salary', title: '薪资', width: 100, cellAlign: 'right', headerAlign: 'right' },
  {
    key: 'actions',
    title: '操作',
    width: 170,
    headerAlign: 'center',
    cellAlign: 'center',
    render: ({ drawButtons }) => drawButtons(actionBtns),
  },
]

const data = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  name: `员工${i + 1}`,
  dept: ['技术部', '产品部', '运营部', '销售部', '财务部'][i % 5],
  salary: '¥' + (8000 + i * 500).toLocaleString(),
}))
</script>

<style lang="scss" scoped>
.desc-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.desc-text {
  font-size: 12px;
  color: #444;
}

.table-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #fff;
  margin: 8px;
  border-radius: 4px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.click-info {
  padding: 8px 16px;
  background: #fff;
  border-top: 1px solid #eee;
  font-size: 12px;
  color: #666;
}
</style>
