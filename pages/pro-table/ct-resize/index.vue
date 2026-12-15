<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="列/行大小拖拽">
      <template #right>
        <demo-desc>
          <view class="desc-row">
            <text class="desc-text">列宽调整：在列配置中设置 <text class="code">resizable: true</text>，拖动表头右侧蓝色手柄即可调整列宽，支持 minWidth / maxWidth 限制。</text>
          </view>
          <view class="desc-row">
            <text class="desc-text">行高调整：在行数据中设置 <text class="code">__resizable__: true</text>，拖动该行底部蓝色手柄即可调整单行行高，支持 __minHeight__ / __maxHeight__ 限制。</text>
          </view>
        </demo-desc>
      </template>
    </custom-navbar>
    </template>
    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="data"
        @col-resize="onColResize"
        @row-resize="onRowResize"
      />
    </view>
    <view v-if="resizeInfo" class="resize-info">
      <text>{{ resizeInfo }}</text>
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

const resizeInfo = ref('')

function onColResize(payload: { key: string; width: number }) {
  resizeInfo.value = `列[${payload.key}] 宽度调整为 ${Math.round(payload.width)}px`
}

function onRowResize(payload: { rowIndex: number; height: number }) {
  resizeInfo.value = `第${payload.rowIndex + 1} 行高度调整为 ${Math.round(payload.height)}px`
}

const columns: ColumnNode[] = [
  { key: 'id',       title: 'ID',   width: 60,  cellAlign: 'center', headerAlign: 'center', resizable: true, minWidth: 40, maxWidth: 120 },
  { key: 'name',     title: '姓名', width: 100, resizable: true, minWidth: 60 },
  { key: 'dept',     title: '部门', width: 120, resizable: true, minWidth: 80 },
  { key: 'position', title: '职位', width: 130, resizable: true, minWidth: 80 },
  { key: 'salary',   title: '薪资', width: 100, cellAlign: 'right', headerAlign: 'right', resizable: true, minWidth: 70 },
  { key: 'city',     title: '城市', width: 80,  cellAlign: 'center', resizable: true, minWidth: 50 },
  { key: 'status',   title: '状态', width: 80,  cellAlign: 'center', resizable: false },
]

const data = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  name: `员工${i + 1}`,
  dept: ['技术部', '产品部', '运营部', '销售部', '财务部'][i % 5],
  position: ['高级工程师', '产品经理', '运营专员', '销售总监', '财务分析师'][i % 5],
  salary: (8000 + i * 500).toLocaleString(),
  city: ['上海', '北京', '深圳', '杭州', '成都'][i % 5],
  status: ['在职', '离职'][i % 2],
  // 奇数行允许拖拽行高（演示按行 opt-in 控制）
  __resizable__: i % 2 === 0,
  __minHeight__: 30,
  __maxHeight__: 200,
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

.resize-info {
  padding: 8px 16px;
  background: #fff;
  border-top: 1px solid #eee;
  font-size: 12px;
  color: #666;
}

.code {
  font-family: monospace;
  background: #f0f0f0;
  padding: 0 4px;
  border-radius: 2px;
  font-size: 11px;
}
</style>


