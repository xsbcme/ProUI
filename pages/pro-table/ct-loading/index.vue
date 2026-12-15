<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="加载状态">
        <template #right>
          <demo-desc>
            <view class="desc-row">
              <text class="badge blue">loading</text>
              <text class="desc-text">loading=true 时在画布上覆盖动画加载层</text>
            </view>
            <view class="desc-row">
              <text class="badge green">初始加载</text>
              <text class="desc-text">清空数据后展示 loading，数据就绪后自动消失</text>
            </view>
            <view class="desc-row">
              <text class="badge orange">刷新加载</text>
              <text class="desc-text">保留旧数据可见，覆盖 loading 动画，完成后替换数据</text>
            </view>
          </demo-desc>
        </template>
      </custom-navbar>
    </template>

    <view class="toolbar">
      <view :class="['btn', loading && 'btn--disabled']" @tap="doInitLoad">
        <text class="btn-text">初始加载（清空数据）</text>
      </view>
      <view :class="['btn', loading && 'btn--disabled']" @tap="doRefreshLoad">
        <text class="btn-text">刷新加载（保留数据）</text>
      </view>
      <view class="status">
        <text class="status-text">{{ statusText }}</text>
      </view>
    </view>

    <view class="table-wrap">
      <pro-table
        ref="tableRef"
        :columns="columns"
        :data="data"
        :loading="loading"
        :enable-hover="true"
        :enable-striped="true"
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
import type { ColumnNode } from '@/uni_modules/pro-table'

const tableRef = ref<InstanceType<typeof ProTable> | null>(null)

const columns: ColumnNode[] = [
  { key: 'id',       title: 'ID',   width: 60,  cellAlign: 'center', headerAlign: 'center' },
  { key: 'name',     title: '姓名', width: 100 },
  { key: 'dept',     title: '部门', width: 100 },
  { key: 'position', title: '职位', width: 120, cellOverflow: 'ellipsis' },
  { key: 'salary',   title: '薪资', width: 110, cellAlign: 'right', headerAlign: 'right' },
  { key: 'city',     title: '城市', width: 80,  cellAlign: 'center' },
  { key: 'status',   title: '状态', width: 70,  cellAlign: 'center' },
]

const DEPTS     = ['技术部', '产品部', '运营部', '销售部', '财务部']
const POSITIONS = ['工程师', '产品经理', '销售专员', '运营专员', '财务主管']
const CITIES    = ['上海', '北京', '深圳', '杭州', '成都', '广州']
const STATUSES  = ['在职', '在职', '在职', '离职', '试用']

let nextId = 1
function makeRows(n: number) {
  return Array.from({ length: n }, () => {
    const id = nextId++
    return {
      id,
      name:     `员工${id}`,
      dept:     DEPTS[id % DEPTS.length],
      position: POSITIONS[id % POSITIONS.length],
      salary:   (8000 + Math.floor(Math.random() * 10000)).toLocaleString(),
      city:     CITIES[Math.floor(Math.random() * CITIES.length)],
      status:   STATUSES[Math.floor(Math.random() * STATUSES.length)],
    }
  })
}

const loading    = ref(false)
const statusText = ref('点击按钮模拟不同加载场景')
const data       = ref(makeRows(30))

/** 初始加载：先清空数据，再 loading，模拟首次请求 */
function doInitLoad() {
  if (loading.value) return
  statusText.value = '初始加载中…'
  data.value = []
  loading.value = true
  tableRef.value?.recalcLayout()
  setTimeout(() => {
    nextId = 1
    data.value = makeRows(30)
    loading.value = false
    tableRef.value?.recalcLayout()
    statusText.value = `加载完成，共 ${data.value.length} 行`
  }, 2500)
}

/** 刷新加载：保留旧数据，覆盖 loading 动画，模拟列表刷新 */
function doRefreshLoad() {
  if (loading.value) return
  statusText.value = '刷新中，旧数据仍可见…'
  loading.value = true
  setTimeout(() => {
    nextId = 1
    data.value = makeRows(30)
    loading.value = false
    statusText.value = `刷新完成，共 ${data.value.length} 行`
  }, 2500)
}
</script>

<style lang="scss" scoped>
.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  background: #fff;
  border-bottom: 1px solid #eee;
}

.btn {
  padding: 0 16px;
  height: 30px;
  border-radius: 15px;
  background: #e6f4ff;
  display: flex;
  align-items: center;
}

.btn--disabled {
  opacity: 0.45;
}

.btn-text {
  font-size: 12px;
  color: #1890ff;
  white-space: nowrap;
}

.status {
  margin-left: 4px;
}

.status-text {
  font-size: 12px;
  color: #888;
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
.green  { background: #52c41a; }
.orange { background: #fa8c16; }

.desc-text {
  font-size: 12px;
  color: #444;
  line-height: 1.5;
}
</style>
