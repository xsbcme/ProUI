<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="多级表头 + 固定列" />
    </template>
    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="data"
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
import type { ColumnNode } from '@/uni_modules/pro-table'

const clickInfo = ref('')
function onCellClick(payload: any) {
  clickInfo.value = `点击：行${payload.rowIndex}  列${payload.colKey} = ${JSON.stringify(payload.value)}`
}

const columns: ColumnNode[] = [
  { key: 'id', title: 'ID', width: 60, fixed: 'left', cellAlign: 'center', headerAlign: 'center' },
  { key: 'name', title: '姓名', width: 100, fixed: 'left' },
  {
    key: 'info', title: '基本信息',
    children: [
      { key: 'dept', title: '部门', minWidth: 120, fixed: 'left' },
      { key: 'position', title: '职位', width: 120 },
      { key: 'city', title: '城市', width: 80 },
      { key: 'level', title: '级别', width: 70, cellAlign: 'center' },
      { key: 'joinDate', title: '入职日期', width: 110 },
    ],
  },
  {
    key: 'finance', title: '薪资信息',
    children: [
      { key: 'salary', title: '薪资', width: 100, cellAlign: 'right' },
      { key: 'bonus', title: '奖金', width: 100, cellAlign: 'right' },
      { key: 'total', title: '合计', width: 100, cellAlign: 'right' },
    ],
  },
  {
    key: 'attendance', title: '考勤信息',
    children: [
      { key: 'attnDays',  title: '出勤天数', width: 90, cellAlign: 'center' },
      { key: 'leaveDays', title: '请假天数', width: 90, cellAlign: 'center' },
      { key: 'overtime',  title: '加班(h)',  width: 85, cellAlign: 'right' },
    ],
  },
  {
    key: 'perf', title: '绩效评分',
    children: [
      { key: 'perfQ1', title: 'Q1', width: 65, cellAlign: 'right' },
      { key: 'perfQ2', title: 'Q2', width: 65, cellAlign: 'right' },
      { key: 'perfQ3', title: 'Q3', width: 65, cellAlign: 'right' },
      { key: 'perfQ4', title: 'Q4', width: 65, cellAlign: 'right' },
    ],
  },
  { key: 'status', title: '状态', width: 80, fixed: 'right', cellAlign: 'center' },
]

const YEARS = ['2022', '2023', '2024']
const MONTHS = ['01','02','03','04','05','06','07','08','09','10','11','12']

const data = Array.from({ length: 40 }, (_, i) => {
  const salary = 8000 + i * 300
  const bonus = 1000 + i * 100
  const y = YEARS[i % 3]
  const m = MONTHS[(i * 7) % 12]
  const d = String(1 + (i * 11) % 28).padStart(2, '0')
  const attnDays = 20 + (i % 3)
  const leaveDays = (i % 4)
  const overtime = ((i * 3) % 20)
  return {
    id: i + 1,
    name: `员工${i + 1}`,
    dept: ['技术部', '产品部', '运营部', '销售部', '财务部'][i % 5],
    position: ['工程师', '产品经理', '运营专员', '销售经理', '财务分析师'][i % 5],
    city: ['上海', '北京', '深圳', '杭州', '成都'][i % 5],
    level: ['P4', 'P5', 'P6', 'P7', 'P8'][i % 5],
    joinDate: `${y}-${m}-${d}`,
    salary: salary.toLocaleString(),
    bonus: bonus.toLocaleString(),
    total: (salary + bonus).toLocaleString(),
    attnDays,
    leaveDays,
    overtime,
    perfQ1: (80 + (i * 7) % 20).toFixed(1),
    perfQ2: (78 + (i * 5) % 22).toFixed(1),
    perfQ3: (82 + (i * 9) % 18).toFixed(1),
    perfQ4: (85 + (i * 3) % 15).toFixed(1),
    status: ['在职', '离职'][i % 2],
  }
})
</script>

<style lang="scss" scoped>
.page {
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


