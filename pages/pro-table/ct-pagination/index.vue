<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="分页">
        <template #right>
          <demo-desc>
            <view class="desc-row">
              <text class="desc-text">pagination prop 启用客户端分页；page-change 事件可接入服务端分页</text>
            </view>
          </demo-desc>
        </template>
      </custom-navbar>
    </template>

    <!-- 功能栏 -->
    <scroll-view class="toolbar" scroll-x>
      <view class="btn-row">
        <view :class="['btn', !serverMode && 'btn--on']" @tap="serverMode = false">
          <text class="btn-text">客户端分页</text>
        </view>
        <view :class="['btn', serverMode && 'btn--on']" @tap="switchServerMode">
          <text class="btn-text">服务端分页</text>
        </view>
        <view class="sep" />
        <view
          v-for="ps in pageSizeOptions"
          :key="ps"
          :class="['btn', currentPageSize === ps && 'btn--on']"
          @tap="onSetPageSize(ps)"
        >
          <text class="btn-text">{{ ps }}条/页</text>
        </view>
      </view>
    </scroll-view>

    <!-- 状态栏 -->
    <view class="status-bar">
      <text class="status-text">{{ statusText }}</text>
    </view>

    <!-- 表格 -->
    <view class="table-wrap">
      <pro-table
        ref="tableRef"
        :columns="columns"
        :data="displayData"
        :pagination="paginationConfig"
        :loading="loading"
        @page-change="onPageChange"
      />
    </view>

    <!-- 分页控件 -->
    <view class="pager">
      <view :class="['pager-btn', isFirstPage && 'pager-btn--disabled']" @tap="onPrevPage">
        <text class="pager-btn-text">‹ 上一页</text>
      </view>
      <view class="pager-pages">
        <view
          v-for="p in visiblePages"
          :key="p"
          :class="['pager-num', p === currentPage && 'pager-num--active', p === '…' && 'pager-num--ellipsis']"
          @tap="p !== '…' ? onGoTo(p as number) : undefined"
        >
          <text class="pager-num-text">{{ p }}</text>
        </view>
      </view>
      <view :class="['pager-btn', isLastPage && 'pager-btn--disabled']" @tap="onNextPage">
        <text class="pager-btn-text">下一页 ›</text>
      </view>
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { ref, computed } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import DemoDesc from '@/components/demo-desc.vue'
import type { ColumnNode, PaginationConfig } from '@/uni_modules/pro-table'

const tableRef = ref<InstanceType<typeof ProTable>>()

const columns: ColumnNode[] = [
  { key: 'id',       title: 'ID',   width: 60,  cellAlign: 'center', headerAlign: 'center' },
  { key: 'name',     title: '姓名', width: 90 },
  { key: 'dept',     title: '部门', width: 100 },
  { key: 'position', title: '职位', width: 110, cellOverflow: 'ellipsis' },
  { key: 'salary',   title: '薪资', width: 100, cellAlign: 'right', headerAlign: 'right' },
  { key: 'city',     title: '城市', width: 80,  cellAlign: 'center' },
  { key: 'status',   title: '状态', width: 70,  cellAlign: 'center' },
]

// ─── 数据生成 ──────────────────────────────────────────────────────────────
const TOTAL = 158
const DEPTS = ['技术部', '产品部', '运营部', '销售部', '财务部']
const POSITIONS = ['高级工程师', '产品经理', '运营专员', '销售经理', '财务分析师']
const CITIES = ['上海', '北京', '深圳', '杭州', '成都']
const STATUSES = ['在职', '在职', '在职', '离职', '试用']

const allData = Array.from({ length: TOTAL }, (_, i) => ({
  id: i + 1,
  name: `员工${i + 1}`,
  dept: DEPTS[i % 5],
  position: POSITIONS[i % 5],
  salary: '¥' + (8000 + i * 300).toLocaleString(),
  city: CITIES[i % 5],
  status: STATUSES[i % STATUSES.length],
}))

// ─── 分页状态 ──────────────────────────────────────────────────────────────
const serverMode = ref(false)
const pageSizeOptions = [10, 20, 50]
const currentPageSize = ref(20)
const currentPage = ref(1)
const loading = ref(false)

/** 服务端模式下当前页的数据（模拟） */
const serverPageData = ref(allData.slice(0, currentPageSize.value))

function switchServerMode() {
  serverMode.value = true
  currentPage.value = 1
  serverPageData.value = allData.slice(0, currentPageSize.value)
}

/**
 * 客户端分页：pro-table 内部切片，传入全量数据 + pagination prop
 * 服务端分页：外部手动切片，pagination.total 指定总条数
 */
const displayData = computed(() =>
  serverMode.value ? serverPageData.value : allData
)

const pageCount = computed(() => Math.ceil(TOTAL / currentPageSize.value))

const paginationConfig = computed<PaginationConfig>(() => ({
  current: currentPage.value,
  pageSize: currentPageSize.value,
  total: TOTAL,
  pageSizeOptions: pageSizeOptions,
}))

const isFirstPage = computed(() => currentPage.value <= 1)
const isLastPage  = computed(() => currentPage.value >= pageCount.value)

const statusText = computed(() => {
  const start = (currentPage.value - 1) * currentPageSize.value + 1
  const end = Math.min(currentPage.value * currentPageSize.value, TOTAL)
  return `第 ${start}–${end} 条 / 共 ${TOTAL} 条 · 第 ${currentPage.value}/${pageCount.value} 页 · ${serverMode.value ? '服务端' : '客户端'}分页`
})

/** 页码按钮：最多显示 5 个，两端加省略号 */
const visiblePages = computed<(number | '…')[]>(() => {
  const total = pageCount.value
  const cur = currentPage.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages: (number | '…')[] = [1]
  if (cur > 3) pages.push('…')
  for (let p = Math.max(2, cur - 1); p <= Math.min(total - 1, cur + 1); p++) pages.push(p)
  if (cur < total - 2) pages.push('…')
  pages.push(total)
  return pages
})

// ─── 翻页操作 ──────────────────────────────────────────────────────────────
function _fetchPage(page: number, ps: number) {
  if (!serverMode.value) {
    currentPage.value = page
    tableRef.value?.goTo(page)
    return
  }
  // 服务端模式：模拟 600ms 请求
  loading.value = true
  setTimeout(() => {
    const start = (page - 1) * ps
    serverPageData.value = allData.slice(start, start + ps)
    currentPage.value = page
    loading.value = false
    tableRef.value?.recalcLayout()
  }, 600)
}

function onPrevPage() { if (!isFirstPage.value) _fetchPage(currentPage.value - 1, currentPageSize.value) }
function onNextPage() { if (!isLastPage.value)  _fetchPage(currentPage.value + 1, currentPageSize.value) }
function onGoTo(page: number) { _fetchPage(page, currentPageSize.value) }

function onSetPageSize(ps: number) {
  currentPageSize.value = ps
  _fetchPage(1, ps)
}

/** pro-table 内部触发（客户端分页时） */
function onPageChange(payload: { page: number; pageSize: number }) {
  currentPage.value = payload.page
}
</script>

<style lang="scss" scoped>
.toolbar {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 8px;
  background: #fff;
  border-bottom: 1px solid #eee;
}

.btn-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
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

.btn--on {
  background: #1890ff;
  .btn-text { color: #fff; }
}

.btn-text {
  font-size: 12px;
  color: #555;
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

.table-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 8px;
  background: #fff;
  border-top: 1px solid #eee;
}

.pager-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 10px;
  height: 28px;
  border-radius: 14px;
  background: #1890ff;
}

.pager-btn--disabled {
  background: #d9d9d9;
  opacity: 0.6;
}

.pager-btn-text {
  font-size: 12px;
  color: #fff;
  white-space: nowrap;
}

.pager-pages {
  display: flex;
  align-items: center;
  gap: 4px;
}

.pager-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  border-radius: 14px;
  background: #f0f0f0;
  padding: 0 6px;
}

.pager-num--active {
  background: #1890ff;
  .pager-num-text { color: #fff; }
}

.pager-num--ellipsis {
  background: transparent;
}

.pager-num-text {
  font-size: 12px;
  color: #555;
}
</style>
