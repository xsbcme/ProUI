<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="组件 API">
        <template #right>
          <demo-desc>
            <view class="desc-row">
              <text class="badge blue">滚动</text>
              <text class="desc-text">scrollToRow / scrollToColumn / scrollTo / getScrollLeft / getScrollTop</text>
            </view>
            <view class="desc-row">
              <text class="badge purple">选区</text>
              <text class="desc-text">getSelection() 读取当前选区范围；clearSelection() 清除</text>
            </view>
            <view class="desc-row">
              <text class="badge green">行选择</text>
              <text class="desc-text">selectAll / deselectAll / selectRows / deselectRows / getSelectedRowIndices</text>
            </view>
            <view class="desc-row">
              <text class="badge orange">其他</text>
              <text class="desc-text">scheduleRender 触发重绘；recalcLayout 重算布局</text>
            </view>
          </demo-desc>
        </template>
      </custom-navbar>
    </template>

    <scroll-view class="toolbar" scroll-x>
      <view class="btn-row">
        <!-- 滚动控制 -->
        <text class="group-label">滚动</text>
        <view class="btn" @tap="doScrollToRow(0)"><text class="btn-text">第1行</text></view>
        <view class="btn" @tap="doScrollToRow(49)"><text class="btn-text">第50行</text></view>
        <view class="btn" @tap="doScrollToRow(99)"><text class="btn-text">第100行</text></view>
        <view class="btn" @tap="doScrollToCol('salary')"><text class="btn-text">薪资列</text></view>
        <view class="btn" @tap="doScrollToCol('status')"><text class="btn-text">状态列</text></view>
        <view class="btn" @tap="doScrollTo(0, 0)"><text class="btn-text">回到顶部</text></view>
        <view class="btn" @tap="doGetScrollPos"><text class="btn-text">读取位置</text></view>

        <view class="sep" />

        <!-- 单元格选区 -->
        <text class="group-label">选区</text>
        <view class="btn" @tap="doGetSelection"><text class="btn-text">读取选区</text></view>
        <view class="btn" @tap="doClearSelection"><text class="btn-text">清除选区</text></view>

        <view class="sep" />

        <!-- 行选择 -->
        <text class="group-label">行选择</text>
        <view class="btn" @tap="doSelectAll"><text class="btn-text">全选</text></view>
        <view class="btn" @tap="doDeselectAll"><text class="btn-text">取消全选</text></view>
        <view class="btn" @tap="doSelectFirst5"><text class="btn-text">选前5行</text></view>
        <view class="btn" @tap="doDeselectFirst5"><text class="btn-text">取消前5行</text></view>
        <view class="btn" @tap="doGetSelected"><text class="btn-text">读取选中行</text></view>

        <view class="sep" />

        <!-- 其他 -->
        <text class="group-label">其他</text>
        <view class="btn" @tap="doScheduleRender"><text class="btn-text">scheduleRender</text></view>
        <view class="btn" @tap="doRecalcLayout"><text class="btn-text">recalcLayout</text></view>
      </view>
    </scroll-view>

    <!-- 结果输出 -->
    <view class="result-bar">
      <text class="result-label">结果：</text>
      <text class="result-text">{{ resultText }}</text>
    </view>

    <view class="table-wrap">
      <pro-table
        ref="tableRef"
        :columns="columns"
        :data="data"
        :options="tableOptions"
        :enable-selection="true"
        :enable-hover="true"
        :enable-striped="true"
        :row-selection="{ type: 'checkbox' }"
        @selection-change="onSelectionChange"
        @row-select-change="onRowSelectChange"
      />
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

const tableRef = ref<InstanceType<typeof ProTable> | null>(null)

// ─── 列定义 ───────────────────────────────────────────────────────────────────

const columns: ColumnNode[] = [
  { key: 'id',       title: 'ID',     width: 60,  cellAlign: 'center', headerAlign: 'center', fixed: 'left' },
  { key: 'name',     title: '姓名',   width: 100 },
  { key: 'dept',     title: '部门',   width: 100 },
  { key: 'position', title: '职位',   width: 120, cellOverflow: 'ellipsis', tooltip: true },
  { key: 'salary',   title: '薪资',   width: 110, cellAlign: 'right',  headerAlign: 'right' },
  { key: 'bonus',    title: '奖金',   width: 90,  cellAlign: 'right',  headerAlign: 'right' },
  { key: 'city',     title: '城市',   width: 80,  cellAlign: 'center' },
  { key: 'joinDate', title: '入职日期', width: 110, cellAlign: 'center' },
  { key: 'status',   title: '状态',   width: 70,  cellAlign: 'center', fixed: 'right' },
]

const tableOptions: ProTableOptions = {
  hoverRowBgColor: '#e6f4ff',
}

// ─── 数据 ─────────────────────────────────────────────────────────────────────

const DEPTS     = ['技术部', '产品部', '运营部', '销售部', '财务部', '人事部']
const POSITIONS = ['高级工程师', '产品经理', '运营总监', '销售经理', '财务分析师', 'HR经理']
const CITIES    = ['上海', '北京', '深圳', '杭州', '成都', '广州', '武汉', '南京']
const STATUSES  = ['在职', '在职', '在职', '离职', '试用']

const data = ref(
  Array.from({ length: 100 }, (_, i) => ({
    id:       i + 1,
    name:     `员工${i + 1}`,
    dept:     DEPTS[i % DEPTS.length],
    position: POSITIONS[i % POSITIONS.length],
    salary:   (8000 + (i % 20) * 600).toLocaleString(),
    bonus:    (1000 + (i % 10) * 300).toLocaleString(),
    city:     CITIES[i % CITIES.length],
    joinDate: `${2020 + (i % 5)}-${String((i % 12) + 1).padStart(2, '0')}-01`,
    status:   STATUSES[i % STATUSES.length],
  }))
)

// ─── 结果显示 ─────────────────────────────────────────────────────────────────

const resultText = ref('—')

function showResult(v: string) {
  resultText.value = v
}

// ─── 滚动控制 API ──────────────────────────────────────────────────────────────

function doScrollToRow(idx: number) {
  tableRef.value?.scrollToRow(idx)
  showResult(`scrollToRow(${idx}) → 已滚动到第 ${idx + 1} 行`)
}

function doScrollToCol(key: string) {
  tableRef.value?.scrollToColumn(key)
  showResult(`scrollToColumn('${key}') → 已滚动到 [${key}] 列`)
}

function doScrollTo(x: number, y: number) {
  tableRef.value?.scrollTo(x, y)
  showResult(`scrollTo(${x}, ${y}) → 已滚动到 (${x}, ${y})`)
}

function doGetScrollPos() {
  const x = tableRef.value?.getScrollLeft() ?? 0
  const y = tableRef.value?.getScrollTop()  ?? 0
  showResult(`getScrollLeft()=${Math.round(x)}  getScrollTop()=${Math.round(y)}`)
}

// ─── 选区 API ─────────────────────────────────────────────────────────────────

function doGetSelection() {
  const r = tableRef.value?.getSelection()
  if (!r) { showResult('getSelection() → null（当前无选区，请先框选单元格）'); return }
  const r0 = Math.min(r.startRow, r.endRow) + 1
  const r1 = Math.max(r.startRow, r.endRow) + 1
  const c0 = Math.min(r.startColIndex, r.endColIndex) + 1
  const c1 = Math.max(r.startColIndex, r.endColIndex) + 1
  showResult(`getSelection() → R${r0}~${r1} × C${c0}~${c1}（${r1 - r0 + 1}行 ${c1 - c0 + 1}列）`)
}

function doClearSelection() {
  tableRef.value?.clearSelection()
  showResult('clearSelection() → 选区已清除')
}

// ─── 行选择 API ────────────────────────────────────────────────────────────────

function doSelectAll() {
  tableRef.value?.selectAll()
  showResult('selectAll() → 已全选所有行')
}

function doDeselectAll() {
  tableRef.value?.deselectAll()
  showResult('deselectAll() → 已取消全选')
}

function doSelectFirst5() {
  tableRef.value?.selectRows([0, 1, 2, 3, 4])
  showResult('selectRows([0,1,2,3,4]) → 已选中前 5 行')
}

function doDeselectFirst5() {
  tableRef.value?.deselectRows([0, 1, 2, 3, 4])
  showResult('deselectRows([0,1,2,3,4]) → 已取消前 5 行选中')
}

function doGetSelected() {
  const indices = tableRef.value?.getSelectedRowIndices() ?? []
  if (indices.length === 0) { showResult('getSelectedRowIndices() → []（无选中行）'); return }
  const display = indices.length <= 10
    ? indices.map(i => i + 1).join(', ')
    : indices.slice(0, 10).map(i => i + 1).join(', ') + `… 共 ${indices.length} 行`
  showResult(`getSelectedRowIndices() → [${display}]`)
}

// ─── 其他 API ─────────────────────────────────────────────────────────────────

function doScheduleRender() {
  tableRef.value?.scheduleRender()
  showResult('scheduleRender() → 已触发重绘（本帧无数据变化，外观不变）')
}

function doRecalcLayout() {
  tableRef.value?.recalcLayout()
  showResult('recalcLayout() → 已重算布局（列宽/行高/固定区域）')
}

// ─── 事件回调 ─────────────────────────────────────────────────────────────────

function onSelectionChange(payload: { range: any }) {
  const r = payload.range
  if (!r) return
  const r0 = Math.min(r.startRow, r.endRow) + 1
  const r1 = Math.max(r.startRow, r.endRow) + 1
  const c0 = Math.min(r.startColIndex, r.endColIndex) + 1
  const c1 = Math.max(r.startColIndex, r.endColIndex) + 1
  showResult(`[selection-change] R${r0}~${r1} × C${c0}~${c1}`)
}

function onRowSelectChange(payload: { indices: number[] }) {
  showResult(`[row-select-change] 已选 ${payload.indices.length} 行`)
}
</script>

<style lang="scss" scoped>
.toolbar {
  white-space: nowrap;
  padding: 6px 8px;
  background: #fff;
  border-bottom: 1px solid #eee;
}

.btn-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.group-label {
  font-size: 11px;
  color: #999;
  padding: 0 4px;
  flex-shrink: 0;
}

.sep {
  width: 1px;
  height: 20px;
  background: #e0e0e0;
  flex-shrink: 0;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 12px;
  height: 28px;
  border-radius: 14px;
  background: #f0f0f0;
  flex-shrink: 0;
}

.btn-text {
  font-size: 12px;
  color: #333;
  white-space: nowrap;
}

.result-bar {
  display: flex;
  align-items: center;
  padding: 6px 12px;
  background: #f6ffed;
  border-bottom: 1px solid #d9f7be;
  min-height: 32px;
}

.result-label {
  font-size: 11px;
  color: #52c41a;
  font-weight: 600;
  margin-right: 6px;
  flex-shrink: 0;
}

.result-text {
  font-size: 12px;
  color: #333;
  word-break: break-all;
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

.desc-row {
  display: flex;
  align-items: flex-start;
  margin-bottom: 4px;
}

.badge {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 11px;
  color: #fff;
  margin-right: 6px;
  flex-shrink: 0;
}

.blue   { background: #1890ff; }
.purple { background: #722ed1; }
.green  { background: #52c41a; }
.orange { background: #fa8c16; }

.desc-text {
  font-size: 12px;
  color: #444;
  line-height: 1.5;
}
</style>
