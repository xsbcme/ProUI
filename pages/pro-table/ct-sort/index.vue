<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="列排序">
        <template #right>
          <demo-desc>
            <view class="desc-row">
              <text class="desc-text">点击表头切换排序：无序 → 升序 → 降序 → 无序；支持 sortable + 自定义 sorter</text>
            </view>
          </demo-desc>
        </template>
      </custom-navbar>
    </template>
    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="data"
        @sort-change="onSortChange"
        @cell-click="onCellClick"
      />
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
import type { ColumnNode, SortState } from '@/uni_modules/pro-table'

const info = ref('')

function onSortChange(state: SortState) {
  const orderText = state.order === 'asc' ? '升序 ▲' : state.order === 'desc' ? '降序 ▼' : '无序'
  info.value = `排序变更：列=${state.key || '无'}  方向=${orderText}`
}

function onCellClick(payload: any) {
  if (!payload.isHeader) {
    info.value = `点击：行${payload.rowIndex}  列${payload.colKey} = ${JSON.stringify(payload.value)}`
  }
}

const columns: ColumnNode[] = [
  { key: 'id', title: 'ID', width: 60, cellAlign: 'center', headerAlign: 'center', sortable: true },
  { key: 'name', title: '姓名', width: 100, sortable: true },
  { key: 'dept', title: '部门', width: 120 },
  { key: 'score', title: '评分', width: 80, cellAlign: 'right', headerAlign: 'right', sortable: true },
  {
    key: 'salary',
    title: '薪资',
    width: 120,
    cellAlign: 'right',
    headerAlign: 'right',
    sortable: true,
    // 自定义排序：按数字大小（原始值是数字）
    sorter: (a, b) => (a.salaryNum as number) - (b.salaryNum as number),
  },
  { key: 'city', title: '城市', width: 80, sortable: true },
  { key: 'joinDate', title: '入职日期', width: 110, cellAlign: 'center', sortable: true },
]

const names = ['张三', '李四', '王五', '赵六', '孙七', '周八', '吴九', '郑十', '钱一', '陈二']
const depts = ['技术部', '产品部', '运营部', '销售部', '财务部']
const cities = ['上海', '北京', '深圳', '杭州', '成都', '广州', '武汉', '南京']

const data = Array.from({ length: 30 }, (_, i) => {
  const salaryNum = 5000 + Math.round(Math.random() * 20000)
  return {
    id: i + 1,
    name: names[i % names.length],
    dept: depts[i % depts.length],
    score: Math.round(Math.random() * 50 + 50),
    salaryNum,
    salary: '¥' + salaryNum.toLocaleString(),
    city: cities[i % cities.length],
    joinDate: `2024-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
  }
})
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
