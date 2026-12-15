<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="大数据虚拟滚动">
      <template #right>
        <demo-desc>
          <view class="desc-row">
            <text class="desc-text">行方向虚拟滚动：共 2000 行，仅渲染可见行（阈值 30 行，缓冲 3 行）</text>
          </view>
        </demo-desc>
      </template>
    </custom-navbar>
    </template>
    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="data"
        :enable-striped="true"
        @cell-click="onCellClick"
      />
    </view>
    <view v-if="clickInfo" class="click-info">
      <text>{{ clickInfo }}</text>
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { ref } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import DemoDesc from '@/components/demo-desc.vue'
import type { ColumnNode } from '@/uni_modules/pro-table'

const clickInfo = ref('')
function onCellClick(payload: any) {
  clickInfo.value = `点击：行${payload.rowIndex}  列${payload.colKey} = ${JSON.stringify(payload.value)}`
}

const columns: ColumnNode[] = [
  { key: 'id', title: 'ID', width: 60, cellAlign: 'center', headerAlign: 'center' },
  { key: 'name', title: '姓名', width: 100 },
  { key: 'dept', title: '部门', width: 120 },
  { key: 'position', title: '职位', width: 120 },
  { key: 'salary', title: '薪资', width: 100, cellAlign: 'right', headerAlign: 'right' },
  { key: 'city', title: '城市', width: 80 },
  { key: 'status', title: '状态', width: 80, cellAlign: 'center' },
]

const data = Array.from({ length: 2000 }, (_, i) => ({
  id: i + 1,
  name: `员工${i + 1}`,
  dept: ['技术部', '产品部', '运营部', '销售部', '财务部'][i % 5],
  position: ['工程师', '产品经理', '运营专员', '销售经理', '财务分析师'][i % 5],
  salary: (8000 + (i % 50) * 200).toLocaleString(),
  city: ['上海', '北京', '深圳', '杭州', '成都'][i % 5],
  status: ['在职', '离职'][i % 2],
}))
</script>

<style lang="scss" scoped>
.page {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f5f5f5;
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


