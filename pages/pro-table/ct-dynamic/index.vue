<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="动态数据">
        <template #right>
          <demo-desc>
            <view class="desc-row">
              <text class="desc-text">测试运行时增删改数据、列变化、固定行变化等场景</text>
            </view>
          </demo-desc>
        </template>
      </custom-navbar>
    </template>

    <!-- 操作按钮 -->
    <scroll-view class="toolbar" scroll-x>
      <view class="btn-row">
        <view class="btn" @tap="appendRows(5)"><text class="btn-text">追加 5 行</text></view>
        <view class="btn" @tap="appendRows(50)"><text class="btn-text">追加 50 行</text></view>
        <view class="btn" @tap="prependRows(3)"><text class="btn-text">头部插入 3 行</text></view>
        <view class="btn btn--warn" @tap="removeFirstRows(3)"><text class="btn-text">删除前 3 行</text></view>
        <view class="btn btn--warn" @tap="removeLastRows(3)"><text class="btn-text">删除后 3 行</text></view>
        <view class="btn btn--warn" @tap="clearData"><text class="btn-text">清空数据</text></view>
        <view class="btn btn--accent" @tap="replaceAll"><text class="btn-text">整体替换</text></view>
        <view class="btn btn--accent" @tap="updateRandom"><text class="btn-text">随机修改 10 格</text></view>
        <view class="btn" @tap="toggleExtraCols"><text class="btn-text">{{ showExtra ? '减少列' : '增加列' }}</text></view>
        <view class="btn" @tap="toggleFixedRows"><text class="btn-text">{{ hasFixedRows ? '移除固定行' : '添加固定行' }}</text></view>
        <view class="btn" @tap="toggleStriped"><text class="btn-text">{{ striped ? '关斑马纹' : '开斑马纹' }}</text></view>
        <view :class="['btn', contentAuto ? 'btn--active' : 'btn--accent']" @tap="toggleContentAuto"><text class="btn-text">{{ contentAuto ? '停止内容随机' : '内容随机' }}</text></view>
        <view :class="['btn', opsAuto ? 'btn--active' : 'btn--accent']" @tap="toggleOpsAuto"><text class="btn-text">{{ opsAuto ? '停止操作随机' : '操作随机' }}</text></view>
      </view>
    </scroll-view>

    <!-- 状态栏 -->
    <view class="status-bar">
      <text class="status-text">行数：{{ data.length }}　列数：{{ columns.length }}　固定行：{{ fixedRows.length }}</text>
    </view>

    <!-- 表格 -->
    <view class="table-wrap">
      <pro-table
        ref="tableRef"
        :columns="columns"
        :data="data"
        :options="tableOptions"
        :fixed-rows="fixedRows"
        :enable-striped="striped"
        :enable-hover="true"
        @cell-click="onCellClick"
      />
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { ref, reactive, computed, onUnmounted } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import DemoDesc from '@/components/demo-desc.vue'
import type { ColumnNode, FixedRowDef, ProTableOptions } from '@/uni_modules/pro-table'

const tableRef = ref<InstanceType<typeof ProTable> | null>(null)

// ─── 状态 ────────────────────────────────────────────────────────────────────

const showExtra = ref(false)
const hasFixedRows = ref(false)
const striped = ref(false)
const contentAuto = ref(false)
const opsAuto = ref(false)
let contentTimer: ReturnType<typeof setInterval> | null = null
let opsTimer: ReturnType<typeof setInterval> | null = null
let nextId = 1

// ─── 列定义 ──────────────────────────────────────────────────────────────────

const baseCols: ColumnNode[] = [
  { key: 'id', title: 'ID', width: 60, cellAlign: 'center', headerAlign: 'center', fixed: 'left' },
  { key: 'name', title: '姓名', width: 100 },
  { key: 'dept', title: '部门', width: 100 },
  { key: 'position', title: '职位', width: 110 },
  { key: 'salary', title: '薪资', width: 90, cellAlign: 'right', headerAlign: 'right' },
  { key: 'city', title: '城市', width: 80, cellAlign: 'center' },
  { key: 'status', title: '状态', width: 70, cellAlign: 'center', fixed: 'right' },
]

const extraCols: ColumnNode[] = [
  { key: 'email', title: '邮箱', width: 160 },
  { key: 'phone', title: '电话', width: 120 },
  { key: 'joinDate', title: '入职日期', width: 110, cellAlign: 'center' },
  { key: 'score', title: '绩效', width: 70, cellAlign: 'center' },
]

const columns = computed<ColumnNode[]>(() =>
  showExtra.value
    ? [...baseCols.slice(0, -1), ...extraCols, baseCols[baseCols.length - 1]]
    : baseCols
)

// ─── 数据生成 ─────────────────────────────────────────────────────────────────

const DEPTS = ['技术部', '产品部', '运营部', '销售部', '财务部', '人事部']
const POSITIONS = ['工程师', '产品经理', '运营专员', '销售经理', '财务分析师', '招聘专员']
const CITIES = ['上海', '北京', '深圳', '杭州', '成都', '广州', '武汉', '南京']
const STATUSES = ['在职', '离职', '试用']

function makeRow() {
  const id = nextId++
  const di = id % DEPTS.length
  return {
    id,
    name: `员工${id}`,
    dept: DEPTS[di],
    position: POSITIONS[di],
    salary: (6000 + Math.floor(Math.random() * 12000)).toLocaleString(),
    city: CITIES[Math.floor(Math.random() * CITIES.length)],
    status: STATUSES[id % STATUSES.length],
    email: `emp${id}@example.com`,
    phone: `138${String(Math.floor(Math.random() * 100000000)).padStart(8, '0')}`,
    joinDate: `2024-${String((id % 12) + 1).padStart(2, '0')}-${String((id % 28) + 1).padStart(2, '0')}`,
    score: String(60 + Math.floor(Math.random() * 41)),
  }
}

function makeRows(n: number) {
  return Array.from({ length: n }, () => makeRow())
}

// 初始数据
const data = ref<Record<string, any>[]>(makeRows(15))

// ─── 固定行 ──────────────────────────────────────────────────────────────────

const summaryRow = reactive<Record<string, any>>({
  id: '合计', name: '', dept: '', position: '', salary: '', city: '', status: '',
  email: '', phone: '', joinDate: '', score: '',
})

function updateSummary() {
  summaryRow.id = '合计'
  summaryRow.name = `${data.value.length} 人`
  summaryRow.salary = data.value.reduce((s: number, r: Record<string, any>) => s + parseInt(String(r.salary).replace(/,/g, ''), 10), 0).toLocaleString()
}

const fixedRows = computed<FixedRowDef[]>(() => {
  if (!hasFixedRows.value) return []
  updateSummary()
  return [
    { position: 'top', data: { id: '统计', name: `共 ${data.value.length} 条`, dept: '', position: '', salary: '', city: '', status: '', email: '', phone: '', joinDate: '', score: '' } },
    { position: 'bottom', data: summaryRow },
  ]
})

// ─── 变化跟踪 & 高亮淡出 ────────────────────────────────────────────────

const FADE_DURATION = 1200
/** key = `${row.id}_${colKey}`, value = timestamp */
const changedCells = new Map<string, number>()
let fadeTimer: ReturnType<typeof setInterval> | null = null

function markChanged(rowId: any, colKey: string) {
  changedCells.set(`${rowId}_${colKey}`, Date.now())
  ensureFadeTimer()
}

function ensureFadeTimer() {
  if (fadeTimer) return
  fadeTimer = setInterval(() => {
    const now = Date.now()
    let hasActive = false
    for (const [k, t] of changedCells) {
      if (now - t >= FADE_DURATION) changedCells.delete(k)
      else hasActive = true
    }
    if (hasActive) {
      tableRef.value?.scheduleRender()
    } else {
      clearInterval(fadeTimer!)
      fadeTimer = null
      tableRef.value?.scheduleRender()
    }
  }, 50)
}

function getCellHighlight(row: Record<string, any>, _ri: number, colKey: string): string | undefined {
  const t = changedCells.get(`${row.id}_${colKey}`)
  if (t == null) return undefined
  const elapsed = Date.now() - t
  if (elapsed >= FADE_DURATION) return undefined
  const alpha = 0.35 * (1 - elapsed / FADE_DURATION)
  return `rgba(24, 144, 255, ${alpha.toFixed(3)})`
}

/** 包装单元格修改，同时记录变化 */
function setCell(row: Record<string, any>, field: string, value: any) {
  if (row[field] !== value) {
    row[field] = value
    markChanged(row.id, field)
  }
}

// ─── 表格选项 ─────────────────────────────────────────────────────────────────

const tableOptions: ProTableOptions = {
  rowBgColor: (row: Record<string, any>) => {
    if (row.status === '离职') return '#fff1f0'
    if (row.status === '试用') return '#fffbe6'
    return undefined
  },
  cellBgColor: getCellHighlight,
}

// ─── 操作方法 ─────────────────────────────────────────────────────────────────

/** 行数/结构变化后手动通知表格重算布局并刷新 */
function notifyDataChange() {
  tableRef.value?.recalcLayout()
  tableRef.value?.scheduleRender()
}

function appendRows(n: number) {
  data.value.push(...makeRows(n))
  notifyDataChange()
}

function prependRows(n: number) {
  data.value.unshift(...makeRows(n))
  notifyDataChange()
}

function removeFirstRows(n: number) {
  data.value.splice(0, Math.min(n, data.value.length))
  notifyDataChange()
}

function removeLastRows(n: number) {
  data.value.splice(Math.max(0, data.value.length - n), n)
  notifyDataChange()
}

function clearData() {
  data.value.splice(0, data.value.length)
  notifyDataChange()
}

function replaceAll() {
  data.value.splice(0, data.value.length, ...makeRows(20))
  notifyDataChange()
}

function updateRandom() {
  if (data.value.length === 0) return
  const fields = ['salary', 'city', 'status', 'score']
  for (let k = 0; k < 10; k++) {
    const ri = Math.floor(Math.random() * data.value.length)
    const fi = Math.floor(Math.random() * fields.length)
    const field = fields[fi]
    if (field === 'salary') setCell(data.value[ri], 'salary', (6000 + Math.floor(Math.random() * 12000)).toLocaleString())
    else if (field === 'city') setCell(data.value[ri], 'city', CITIES[Math.floor(Math.random() * CITIES.length)])
    else if (field === 'status') setCell(data.value[ri], 'status', STATUSES[Math.floor(Math.random() * STATUSES.length)])
    else if (field === 'score') setCell(data.value[ri], 'score', String(60 + Math.floor(Math.random() * 41)))
  }
  tableRef.value?.scheduleRender()
}

function toggleExtraCols() {
  showExtra.value = !showExtra.value
}

function toggleFixedRows() {
  hasFixedRows.value = !hasFixedRows.value
}

function toggleStriped() {
  striped.value = !striped.value
}

/** 内容随机：每 500ms 随机修改若干单元格的值 */
function contentAutoTick() {
  if (data.value.length === 0) return
  const count = 3 + Math.floor(Math.random() * 8)
  const fields = ['salary', 'city', 'status', 'name', 'dept', 'position']
  for (let k = 0; k < count; k++) {
    const ri = Math.floor(Math.random() * data.value.length)
    const field = fields[Math.floor(Math.random() * fields.length)]
    if (field === 'salary') setCell(data.value[ri], 'salary', (6000 + Math.floor(Math.random() * 12000)).toLocaleString())
    else if (field === 'city') setCell(data.value[ri], 'city', CITIES[Math.floor(Math.random() * CITIES.length)])
    else if (field === 'status') setCell(data.value[ri], 'status', STATUSES[Math.floor(Math.random() * STATUSES.length)])
    else if (field === 'name') setCell(data.value[ri], 'name', `员工${data.value[ri].id}-${Math.floor(Math.random() * 100)}`)
    else if (field === 'dept') { const di = Math.floor(Math.random() * DEPTS.length); setCell(data.value[ri], 'dept', DEPTS[di]); setCell(data.value[ri], 'position', POSITIONS[di]) }
    else if (field === 'position') setCell(data.value[ri], 'position', POSITIONS[Math.floor(Math.random() * POSITIONS.length)])
  }
  tableRef.value?.scheduleRender()
}

function toggleContentAuto() {
  contentAuto.value = !contentAuto.value
  if (contentAuto.value) {
    contentTimer = setInterval(contentAutoTick, 500)
  } else if (contentTimer) {
    clearInterval(contentTimer); contentTimer = null
  }
}

/** 操作随机：每 800ms 随机增删替换行 */
function opsAutoTick() {
  const action = Math.random()
  if (action < 0.35) {
    // 追加 1~3 行
    data.value.push(...makeRows(1 + Math.floor(Math.random() * 3)))
  } else if (action < 0.6 && data.value.length > 3) {
    // 删除随机 1~2 行
    const idx = Math.floor(Math.random() * data.value.length)
    data.value.splice(idx, 1 + Math.floor(Math.random() * 2))
  } else if (action < 0.8) {
    // 替换随机一行
    if (data.value.length > 0) {
      const idx = Math.floor(Math.random() * data.value.length)
      data.value.splice(idx, 1, makeRow())
    }
  } else {
    // 头部插入 1~2 行
    data.value.unshift(...makeRows(1 + Math.floor(Math.random() * 2)))
  }
  notifyDataChange()
}

function toggleOpsAuto() {
  opsAuto.value = !opsAuto.value
  if (opsAuto.value) {
    opsTimer = setInterval(opsAutoTick, 800)
  } else if (opsTimer) {
    clearInterval(opsTimer); opsTimer = null
  }
}

onUnmounted(() => {
  if (contentTimer) { clearInterval(contentTimer); contentTimer = null }
  if (opsTimer) { clearInterval(opsTimer); opsTimer = null }
  if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null }
})

// ─── 点击事件 ─────────────────────────────────────────────────────────────────

function onCellClick(payload: any) {
  if (payload.isHeader) {
    uni.showToast({ title: `表头：${payload.colKey}`, icon: 'none', duration: 1200 })
    return
  }
  uni.showToast({ title: `行${payload.rowIndex} ${payload.colKey}=${payload.value ?? '-'}`, icon: 'none', duration: 1500 })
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
  gap: 6px;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 12px;
  height: 30px;
  border-radius: 4px;
  background: #e6f7ff;
  flex-shrink: 0;
}

.btn--warn {
  background: #fff2e8;
}

.btn--accent {
  background: #f6ffed;
}

.btn--active {
  background: #1890ff;
  .btn-text { color: #fff; }
}

.btn-text {
  font-size: 12px;
  color: #333;
  white-space: nowrap;
}

.status-bar {
  padding: 4px 12px;
  background: #fafafa;
  border-bottom: 1px solid #f0f0f0;
}

.status-text {
  font-size: 11px;
  color: #888;
}

.desc-row {
  display: flex;
  align-items: center;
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
</style>
