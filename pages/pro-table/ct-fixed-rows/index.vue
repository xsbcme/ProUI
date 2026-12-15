<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="固定行 & 合并单元格（固定行）">
      <template #right>
        <demo-desc>
          <view class="desc-row">
            <text class="badge purple">fixedTop × 2</text>
            <text class="desc-text">两行顶部固定行：id+name colspan=2；dept 跨两行 rowspan=2</text>
          </view>
          <view class="desc-row">
            <text class="badge green">fixedBottom × 1</text>
            <text class="desc-text">底部固定行：salary+city colspan=2</text>
          </view>
        </demo-desc>
      </template>
    </custom-navbar>
    </template>
    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="data"
        :fixed-rows="fixedRows"
        :enable-striped="true"
        :enable-hover="true"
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
import type { ColumnNode, FixedRowDef } from '@/uni_modules/pro-table'

const clickInfo = ref('')
function onCellClick(payload: any) {
  clickInfo.value = `点击：行${payload.rowIndex}  列${payload.colKey} = ${JSON.stringify(payload.value)}`
}

const columns: ColumnNode[] = [
  { key: 'id',       title: 'ID',   width: 60,  cellAlign: 'center', headerAlign: 'center' },
  { key: 'name',     title: '姓名', width: 100 },
  { key: 'dept',     title: '部门', width: 120 },
  { key: 'position', title: '职位', width: 120 },
  { key: 'salary',   title: '薪资', width: 100, cellAlign: 'right', headerAlign: 'right' },
  { key: 'city',     title: '城市', width: 80 },
  { key: 'status',   title: '状态', width: 80,  cellAlign: 'center' },
]

const data = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  name: `员工${i + 1}`,
  dept: ['技术部', '产品部', '运营部', '销售部', '财务部'][Math.floor(i / 4) % 5],
  position: ['工程师', '产品经理', '运营专员', '销售经理', '财务分析师'][i % 5],
  salary: (8000 + i * 500).toLocaleString(),
  city: ['上海', '北京', '深圳', '杭州', '成都'][i % 5],
  status: ['在职', '离职'][i % 2],
}))

const fixedRows: FixedRowDef[] = [
  {
    position: 'top',
    data: { id: '汇总', name: '上半年', dept: '全部门', position: '', salary: '¥175,000', city: '', status: '' },
    // id+name 横向合并；dept 纵向跨两行
    spans: { id: { colspan: 2 }, dept: { rowspan: 2 } },
  },
  {
    position: 'top',
    data: { id: '汇总', name: '下半年', dept: '', position: '', salary: '¥175,000', city: '', status: '' },
    // id+name 横向合并（第二行也有）
    spans: { id: { colspan: 2 } },
  },
  {
    position: 'bottom',
    data: { id: '合计', name: `共 ${data.length} 人`, dept: '', position: '', salary: '¥350,000', city: '', status: '' },
    // salary+city 横向合并
    spans: { salary: { colspan: 2 } },
  },
]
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


