<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="自定义单元格渲染" />
    </template>
    <view class="table-wrap">
      <pro-table :columns="columns" :data="data" @cell-click="onCellClick" />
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
import type { ColumnNode, CellRenderParams } from '@/uni_modules/pro-table'

const clickInfo = ref('')
function onCellClick(payload: any) {
  clickInfo.value = `点击：行${payload.rowIndex}  列${payload.colKey} = ${JSON.stringify(payload.value)}`
}

const columns: ColumnNode[] = [
  { key: 'id', title: 'ID', width: 60, cellAlign: 'center', headerAlign: 'center' },
  { key: 'name', title: '姓名', width: 100 },
  {
    key: 'score', title: '评分', width: 80, cellAlign: 'center',
    render({ drawCircle, value, x, y, width, height }: CellRenderParams) {
      const score = Number(value)
      const color = score >= 90 ? '#52c41a' : score >= 70 ? '#faad14' : '#ff4d4f'
      const r = Math.min(width, height) / 2 - 3
      drawCircle(x + width / 2, y + height / 2, r, color, { text: String(score), textColor: '#fff' })
    },
  },
  {
    key: 'level', title: '等级', width: 80, cellAlign: 'center',
    render({ drawText, value }: CellRenderParams) {
      const map: Record<string, string> = { A: '#52c41a', B: '#1890ff', C: '#faad14', D: '#ff4d4f' }
      drawText(String(value ?? ''), map[String(value)] ?? '#333')
    },
  },
  { key: 'remark', title: '备注', width: 200, cellOverflow: 'ellipsis' },
]

const data = Array.from({ length: 15 }, (_, i) => ({
  id: i + 1,
  name: `员工${i + 1}`,
  score: 60 + Math.floor(Math.random() * 40),
  level: ['A', 'B', 'C', 'D'][i % 4],
  remark: `这是第${i + 1}行的备注信息，内容可能比较长需要省略处理。`,
}))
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


