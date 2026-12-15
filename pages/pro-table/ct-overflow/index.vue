<template>
  <safe-page>
    <template #navbar>
    <custom-navbar title="文字溢出控制">
      <template #right>
        <demo-desc>
          <view class="desc-row">
            <text class="desc-text">cellOverflow: clip（超出截断）/ ellipsis（省略号）/ wrap（自动折行）；maxLines 限制最大折行数</text>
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
    title: 'clip 截断',
    width: 110,
    cellOverflow: 'clip',
    tooltip: true,
  },
  {
    key: 'ellipsis',
    title: 'ellipsis 省略',
    width: 110,
    cellOverflow: 'ellipsis',
    tooltip: true,
  },
  {
    key: 'wrap',
    title: 'wrap 换行',
    width: 150,
    cellOverflow: 'wrap',
  },
  {
    key: 'wrap2',
    title: 'wrap 最多行',
    width: 150,
    cellOverflow: 'wrap',
    maxLines: 2,
  },
]

const longTexts = [
  '这是一段超出列宽的长文字，不同溢出模式下展示效果各异。',
  '短文字',
  '中等长度文字，测试各溢出策略在不同文本量下的表现差异。',
  'This is a long English sentence that exceeds the column width for overflow testing.',
  '多行文字：第一行内容。第二行内容。第三行内容。第四行内容。超过 maxLines 后截断。',
  '混合内容 mixed content 12345 中英混排溢出处理。',
]

const data = Array.from({ length: 12 }, (_, i) => {
  const text = longTexts[i % longTexts.length]
  return {
    id: i + 1,
    name: `员工${i + 1}`,
    clip: text,
    ellipsis: text,
    wrap: text,
    wrap2: text,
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


