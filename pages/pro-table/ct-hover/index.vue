<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="悬停高亮">
      <template #right>
        <demo-desc>
          <view class="desc-row">
            <text class="badge blue">enableHover</text>
            <text class="desc-text">整行高亮，默认开启；通过 options.hoverRowBgColor 自定义颜色</text>
          </view>
          <view class="desc-row">
            <text class="badge purple">enableColHover</text>
            <text class="desc-text">整列高亮，默认关闭；通过 options.hoverColBgColor 自定义颜色</text>
          </view>
          <view class="desc-row">
            <text class="badge orange">交叉</text>
            <text class="desc-text">行/列同时开启时，交叉单元格以行颜色优先覆盖列颜色</text>
          </view>
          <view class="desc-row">
            <text class="badge green">选区</text>
            <text class="desc-text">单击选单格，拖动选范围；支持固定左/右列；可展示 selection-change 事件</text>
          </view>
        </demo-desc>
      </template>
    </custom-navbar>
    </template>

    <!-- 工具栏：独立切换行/列 hover + 选区 -->
    <view class="toolbar">
      <text class="toolbar-label">功能开关</text>
      <view :class="['btn', enableHover && 'btn--on']" @tap="enableHover = !enableHover">
        行 hover
      </view>
      <view :class="['btn', enableColHover && 'btn--on']" @tap="enableColHover = !enableColHover">
        列 hover
      </view>
      <view :class="['btn', enableSelection && 'btn--on']" @tap="enableSelection = !enableSelection">
        选区
      </view>
    </view>

    <view class="table-wrap">
      <pro-table
        :columns="columns"
        :data="data"
        :enable-hover="enableHover"
        :enable-col-hover="enableColHover"
        :enable-selection="enableSelection"
        :options="tableOptions"
        @selection-change="onSelectionChange"
      />
    </view>

    <view class="status-bar">
      <text class="status-text">
        行 hover: {{ enableHover ? '开启' : '关闭' }} ·
        列 hover: {{ enableColHover ? '开启' : '关闭' }} ·
        选区: {{ enableSelection ? '开启' : '关闭' }}
        {{ selectionInfo ? '  |  ' + selectionInfo : '' }}
      </text>
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { ref } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import DemoDesc from '@/components/demo-desc.vue'
import type { ColumnNode, ProTableOptions } from '@/uni_modules/pro-table'

const enableHover    = ref(true)
const enableColHover = ref(false)
const enableSelection = ref(false)
const selectionInfo  = ref('')

function onSelectionChange(payload: { range: any }) {
  const r = payload.range
  if (!r) { selectionInfo.value = ''; return }
  const r0 = Math.min(r.startRow, r.endRow) + 1
  const r1 = Math.max(r.startRow, r.endRow) + 1
  const c0 = Math.min(r.startColIndex, r.endColIndex) + 1
  const c1 = Math.max(r.startColIndex, r.endColIndex) + 1
  selectionInfo.value = r0 === r1 && c0 === c1
    ? `选中第 ${r0} 行 第 ${c0} 列`
    : `选区 第${r0}-${r1}行 第${c0}-${c1}列`
}

// 用不同色区分行/列，方便观察交叉覆盖效果
const tableOptions: ProTableOptions = {
  hoverRowBgColor: '#e6f4ff',   // 蓝 - 行
  hoverColBgColor: '#f6ffed',   // 绿 - 列
}

const columns: ColumnNode[] = [
  { key: 'id',       title: 'ID',   width: 60,  fixed: 'left', cellAlign: 'center', headerAlign: 'center' },
  { key: 'name',     title: '姓名', width: 100 },
  { key: 'dept',     title: '部门', width: 110 },
  { key: 'position', title: '职位', width: 130 },
  { key: 'salary',   title: '薪资', width: 100, cellAlign: 'right', headerAlign: 'right' },
  { key: 'city',     title: '城市', width: 80 },
  { key: 'score',    title: '评分', width: 70,  cellAlign: 'center', headerAlign: 'center' },
  { key: 'status',   title: '状态', width: 80,  fixed: 'right', cellAlign: 'center' },
]

const data = Array.from({ length: 15 }, (_, i) => ({
  id:       i + 1,
  name:     `员工${i + 1}`,
  dept:     ['技术部', '产品部', '运营部', '销售部', '财务部'][i % 5],
  position: ['工程师', '产品经理', '运营专员', '销售经理', '财务分析师'][i % 5],
  salary:   (8000 + i * 500).toLocaleString(),
  city:     ['上海', '北京', '深圳', '杭州', '成都'][i % 5],
  score:    70 + (i * 3) % 30,
  status:   ['在职', '离职'][i % 2],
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

.toolbar {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  gap: 8px;
  background: #fff;
  border-bottom: 1px solid #eee;
}

.toolbar-label {
  font-size: 12px;
  color: #999;
  margin-right: 4px;
}

.btn {
  padding: 4px 14px;
  border-radius: 12px;
  font-size: 12px;
  background: #f0f0f0;
  color: #555;
}

.btn--on {
  background: #1890ff;
  color: #fff;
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
}

.status-text {
  font-size: 12px;
  color: #666;
}
</style>


