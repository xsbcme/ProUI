<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="Tooltip 提示">
      <template #right>
        <demo-desc>
          <view class="desc-row">
            <text class="badge blue">tooltip: true</text>
            <text class="desc-text">列配置中开启，H5 悬停 400ms 后显示，小程序点击后显示（3s 自动隐藏）</text>
          </view>
          <view class="desc-row">
            <text class="badge purple">列级控制</text>
            <text class="desc-text">与 cellOverflow 无关，任意列均可独立开启；未设置 tooltip 的列悬停无提示</text>
          </view>
          <view class="desc-row">
            <text class="badge orange">滚动隐藏</text>
            <text class="desc-text">横向/纵向滚动时 tooltip 自动隐藏，避免坐标错位</text>
          </view>
        </demo-desc>
      </template>
    </custom-navbar>
    </template>

    <view class="table-wrap">
      <pro-table :columns="columns" :data="data" />
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import DemoDesc from '@/components/demo-desc.vue'
import type { ColumnNode } from '@/uni_modules/pro-table'

const columns: ColumnNode[] = [
  { key: 'id', title: '#', width: 40, cellAlign: 'center', headerAlign: 'center' },
  { key: 'name', title: '姓名', width: 70 },
  {
    key: 'clip',
    title: 'clip（有 tooltip）',
    width: 120,
    cellOverflow: 'clip',
    tooltip: true,
  },
  {
    key: 'ellipsis',
    title: 'ellipsis（有 tooltip）',
    width: 130,
    cellOverflow: 'ellipsis',
    tooltip: true,
  },
  {
    key: 'no_tooltip',
    title: 'clip（无 tooltip）',
    width: 120,
    cellOverflow: 'clip',
  },
  {
    key: 'remark',
    title: '备注（有 tooltip）',
    width: 120,
    tooltip: true,
  },
]

const longTexts = [
  '这是一段超出列宽的长文字，悬停可查看完整内容。',
  'Long English text that exceeds the column width for tooltip testing.',
  '中等长度，测试tooltip 在不同文字宽度下的布局效果。',
  '短文字',
  '混合内容 mixed content 12345 中英混排 tooltip 处理。',
  '第一行。第二行。第三行。第四行。多段内容换行展示。',
]

const data = Array.from({ length: 15 }, (_, i) => {
  const text = longTexts[i % longTexts.length]
  return {
    id: i + 1,
    name: `员工${i + 1}`,
    clip: text,
    ellipsis: text,
    no_tooltip: text,
    remark: i % 3 === 0 ? text : `普通备注${i + 1}`,
  }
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


