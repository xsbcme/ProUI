<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="合并单元格（colspan / rowspan）">
      <template #right>
        <demo-desc>
          <view class="desc-row">
            <text class="badge blue">rowspan</text>
            <text class="desc-text">部门列每 5 行合并，滚动后验证虚拟滚动跨行感知（LOOKAHEAD）</text>
          </view>
          <view class="desc-row">
            <text class="badge orange">colspan</text>
            <text class="desc-text">每部门末尾合计行：姓名列横向跨越两列，同时展示行背景着色</text>
          </view>
        </demo-desc>
      </template>
    </custom-navbar>
    </template>
    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="data"
        :options="tableOptions"
        :enable-striped="false"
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
import type { ColumnNode, ProTableOptions, CellRenderParams } from '@/uni_modules/pro-table'

const clickInfo = ref('')
function onCellClick(payload: any) {
  clickInfo.value = `点击：行${payload.rowIndex}  列${payload.colKey} = ${JSON.stringify(payload.value)}`
}

// ── 数据（5 部门 × 6 行 = 30 行；每组末行为合计行）──────────────────────────

const DEPTS  = ['技术部', '产品部', '运营部', '销售部', '财务部']
const ROLES  = ['工程师', '产品经理', '运营专员', '销售经理', '财务专员']
const BADGES = ['A', 'B', 'C', 'D', 'B']

const data: Record<string, any>[] = []

DEPTS.forEach((dept, di) => {
  let sumQ1 = 0, sumQ2 = 0, sumQ3 = 0
  for (let pi = 0; pi < 5; pi++) {
    const q1 = 5000 + di * 1000 + pi * 800
    const q2 = 4800 + di * 900  + pi * 700
    const q3 = 5200 + di * 1100 + pi * 600
    sumQ1 += q1; sumQ2 += q2; sumQ3 += q3
    data.push({
      id:    data.length + 1,
      name:  `${dept.slice(0, 1)}员工${pi + 1}`,
      dept,
      role:  ROLES[(di + pi) % 5],
      q1:    q1.toLocaleString(),
      q2:    q2.toLocaleString(),
      q3:    q3.toLocaleString(),
      total: (q1 + q2 + q3).toLocaleString(),
      badge: BADGES[pi],
      type:  'detail',
    })
  }
  // 合计行（subtotal）
  data.push({
    id:    '',
    name:  `── ${dept} 合计 ──`,
    dept,
    role:  `共 5 人`,
    q1:    sumQ1.toLocaleString(),
    q2:    sumQ2.toLocaleString(),
    q3:    sumQ3.toLocaleString(),
    total: (sumQ1 + sumQ2 + sumQ3).toLocaleString(),
    badge: '',
    type:  'subtotal',
  })
})

// ── 列配置────────────────────────────────────────────────────────────────────

const columns: ColumnNode[] = [
  {
    key: 'id', title: '#', width: 50,
    fixed: 'left', cellAlign: 'center', headerAlign: 'center',
  },
  {
    key: 'name', title: '姓名', width: 130,
    // colspan：合计行横向跨两列（覆盖「部门」列）
    span: (row: Record<string, any>) => row.type === 'subtotal' ? { colspan: 2 } : null,
    render({ ctx, x, y, width, height, row, value, fontSize, paddingX, textColor }: CellRenderParams) {
      ctx.setFontSize(fontSize)
      if ((row as any).type === 'subtotal') {
        ctx.setFillStyle('#d46b08')
        ctx.setTextAlign('center')
        ctx.fillText(String(value ?? ''), x + width / 2, y + height / 2)
      } else {
        ctx.setFillStyle(textColor)
        ctx.setTextAlign('left')
        ctx.fillText(String(value ?? ''), x + paddingX, y + height / 2)
      }
    },
  },
  {
    key: 'dept', title: '部门', width: 90,
    cellAlign: 'center',
    // rowspan：同部门员工行合并（每 6 行组的前 5 行）
    span: (row: Record<string, any>, rowIndex: number) => {
      if (row.type === 'detail' && rowIndex % 6 === 0) return { rowspan: 5 }
      return null
    },
    // render 仅在 rowspan 根格（每组首行）被调用，居中显示部门名
    render({ ctx, x, y, width, height, value, fontSize, textColor }: CellRenderParams) {
      ctx.setFillStyle(textColor)
      ctx.setFontSize(fontSize)
      ctx.setTextAlign('center')
      ctx.fillText(String(value ?? ''), x + width / 2, y + height / 2)
    },
  },
  { key: 'role',  title: '职位',   width: 110, cellOverflow: 'ellipsis' },
  { key: 'q1',   title: 'Q1 绩效', width: 90,  cellAlign: 'right', headerAlign: 'right' },
  { key: 'q2',   title: 'Q2 绩效', width: 90,  cellAlign: 'right', headerAlign: 'right' },
  { key: 'q3',   title: 'Q3 绩效', width: 90,  cellAlign: 'right', headerAlign: 'right' },
  {
    key: 'total', title: '年度合计', width: 105,
    cellAlign: 'right', headerAlign: 'right',
    render({ ctx, x, y, width, height, value, row, fontSize, paddingX }: CellRenderParams) {
      ctx.setFontSize(fontSize)
      ctx.setTextAlign('right')
      ctx.setFillStyle((row as any).type === 'subtotal' ? '#096dd9' : '#333')
      ctx.fillText(String(value ?? ''), x + width - paddingX, y + height / 2)
    },
  },
  {
    key: 'badge', title: '评级', width: 65,
    fixed: 'right', cellAlign: 'center',
    render({ drawCircle, value, row, x, y, width, height }: CellRenderParams) {
      if ((row as any).type === 'subtotal') return
      const colors: Record<string, string> = { A: '#52c41a', B: '#1890ff', C: '#faad14', D: '#ff4d4f' }
      const r = Math.min(width, height) / 2 - 3
      drawCircle(x + width / 2, y + height / 2, r, colors[String(value)] ?? '#999', { text: String(value), textColor: '#fff' })
    },
  },
]

const tableOptions: ProTableOptions = {
  // 合计行背景略微区分
  rowBgColor: (row) => row.type === 'subtotal' ? '#fffbe6' : undefined,
}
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



