<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="多选 checkbox">
      <template #right>
        <demo-desc>
          <view class="desc-row">
            <text class="badge blue">点击行</text>
            <text class="desc-text">勾选 / 取消该行，已选行背景高亮</text>
          </view>
          <view class="desc-row">
            <text class="badge purple">点击表头</text>
            <text class="desc-text">全选 / 取消全选；部分选中时显示半选（横线）状态</text>
          </view>
          <view class="desc-row">
            <text class="badge orange">row-select-change</text>
            <text class="desc-text">选择变更时触发，携带已选行索引 indices 与行数据 rows</text>
          </view>
        </demo-desc>
      </template>
    </custom-navbar>
    </template>

    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="data"
        :row-selection="rowSelection"
        v-model:selectedRowKeys="selectedRowKeys"
        :enable-hover="true"
        @row-select-change="onSelectionChange"
      />
    </view>

    <view class="status-bar">
      <text class="status-text">{{ statusText }}</text>
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { ref, computed } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import DemoDesc from '@/components/demo-desc.vue'
import type { ColumnNode, RowSelectionConfig } from '@/uni_modules/pro-table'

const rowSelection: RowSelectionConfig = { type: 'checkbox' }
const selectedRowKeys = ref<number[]>([])

const statusText = computed(() => {
  const keys = selectedRowKeys.value
  if (keys.length === 0) return '未选择任何行（点击行或表头全选框）'
  const preview = keys.slice(0, 5).map((i: number) => data[i]?.name ?? `第${i + 1}`).join('；')
  return `已选${keys.length} 行：${preview}${keys.length > 5 ? ' ...' : ''}`
})

function onSelectionChange(_payload: { indices: number[]; rows: Record<string, any>[] }) {}

// ── 列配置 ────────────────────────────────────────────────────────────────────
const columns: ColumnNode[] = [
  { key: 'id',     title: 'ID',   width: 56,  cellAlign: 'center', headerAlign: 'center' },
  { key: 'name',   title: '姓名', width: 90 },
  { key: 'dept',   title: '部门', width: 100 },
  { key: 'role',   title: '职位', width: 120 },
  { key: 'city',   title: '城市', width: 80 },
  { key: 'salary', title: '薪资', width: 100, cellAlign: 'right', headerAlign: 'right' },
  { key: 'score',  title: '评分', width: 72,  cellAlign: 'center', headerAlign: 'center' },
  { key: 'status', title: '状态', width: 72,  cellAlign: 'center', fixed: 'right' },
]

// ── 测试数据 ──────────────────────────────────────────────────────────────────
const depts   = ['研发部', '产品部', '设计部', '市场部', '运营部', '财务部']
const roles   = ['工程师', '高级工程师', '架构师', '产品经理', '总监', '财务分析师']
const cities  = ['北京', '上海', '广州', '深圳', '杭州', '成都', '西安', '武汉']
const names   = ['张伟','李娜','王芳','刘洋','陈静','杨军','赵磊','黄丽',
                 '周浩','吴敏','徐超','孙燕','马强','胡莉','郭明','林涛',
                 '何勇','谢涛','罗雪','梁波']
const statuses = ['在职', '在职', '在职', '休假', '离职']

const data = Array.from({ length: 20 }, (_, i) => ({
  id:     i + 1,
  name:   names[i % names.length],
  dept:   depts[i % depts.length],
  role:   roles[i % roles.length],
  city:   cities[i % cities.length],
  salary: `¥${(8000 + i * 600).toLocaleString()}`,
  score:  60 + ((i * 7 + 3) % 40),
  status: statuses[i % statuses.length],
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
.status-bar {
  padding: 8px 16px;
  background: #fff;
  border-top: 1px solid #eee;
  flex-shrink: 0;
}
.status-text {
  font-size: 12px;
  color: #666;
}
</style>


