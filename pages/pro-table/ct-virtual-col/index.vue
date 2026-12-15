<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="列虚拟滚动">
        <template #right>
          <demo-desc>
            <view class="desc-row">
              <text class="badge blue">列虚拟滚动</text>
              <text class="desc-text">{{ METRIC_COUNT }} 列主区（超过激活阈值 10），横向滚动时仅渲染可见列（含 2 列缓冲）</text>
            </view>
            <view class="desc-row">
              <text class="badge green">行虚拟滚动</text>
              <text class="desc-text">{{ data.length }} 行同时触发行虚拟滚动（阈值 30），行列两方向协同工作</text>
            </view>
            <view class="desc-row">
              <text class="badge purple">固定列</text>
              <text class="desc-text">左固定 ID 列、右固定合计列，在大量主区列中保持位置</text>
            </view>
          </demo-desc>
        </template>
      </custom-navbar>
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
import DemoDesc from '@/components/demo-desc.vue'
import type { ColumnNode } from '@/uni_modules/pro-table'

const clickInfo = ref('')
function onCellClick(payload: any) {
  clickInfo.value = `点击：行${payload.rowIndex}  列${payload.colKey} = ${JSON.stringify(payload.value)}`
}

// 150 个主区列，横向总宽 150×88 = 13200px，大幅超过列虚拟滚动阈值（10 列）
const METRIC_COUNT = 150

// 1 fixed-left + 20 主区 + 1 fixed-right
const columns: ColumnNode[] = [
  {
    key: 'id', title: 'ID', width: 60,
    fixed: 'left', cellAlign: 'center', headerAlign: 'center',
  },
  ...Array.from({ length: METRIC_COUNT }, (_, i) => ({
    key: `m${i + 1}`,
    title: `指标${String(i + 1).padStart(2, '0')}`,
    width: 88,
    cellAlign: 'right' as const,
    headerAlign: 'center' as const,
  })),
  {
    key: 'total', title: '合计', width: 100,
    fixed: 'right', cellAlign: 'right', headerAlign: 'right',
  },
]

// 200 行：行数 > 30 同时触发行虚拟滚动
const data = Array.from({ length: 200 }, (_, ri) => {
  const row: Record<string, any> = { id: ri + 1 }
  let total = 0
  for (let ci = 1; ci <= METRIC_COUNT; ci++) {
    const v = 1000 + ri * 11 + ci * 7
    row[`m${ci}`] = v.toLocaleString()
    total += v
  }
  row.total = total.toLocaleString()
  return row
})
</script>

<style lang="scss" scoped>
.page {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f5f5f5;
}

.desc-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 8px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;

  &.blue {
    background: #e6f4ff;
    color: #0958d9;
    border: 1px solid #91caff;
  }

  &.green {
    background: #f6ffed;
    color: #389e0d;
    border: 1px solid #b7eb8f;
  }

  &.purple {
    background: #f9f0ff;
    color: #531dab;
    border: 1px solid #d3adf7;
  }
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

.click-info {
  padding: 8px 16px;
  background: #fff;
  border-top: 1px solid #eee;
  font-size: 12px;
  color: #666;
}
</style>


