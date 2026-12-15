<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="多行文字着色">
        <template #right>
          <demo-desc>
            <view class="desc-row">
              <text class="desc-text">cellOverflow: 'wrap' 结合 render 回调调用 drawText(text, color)，按条件染色同时保留自动折行效果</text>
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
import type { ColumnNode, CellRenderParams } from '@/uni_modules/pro-table'

/**
 * 根据风险等级返回对应颜色
 */
function riskColor(level: string): string {
  const map: Record<string, string> = {
    高: '#ff4d4f',
    中: '#fa8c16',
    低: '#52c41a',
  }
  return map[level] ?? '#333'
}

const columns: ColumnNode[] = [
  { key: 'id',    title: '#',    width: 40, cellAlign: 'center', headerAlign: 'center' },
  { key: 'name',  title: '员工', width: 80 },
  { key: 'risk',  title: '风险', width: 56, cellAlign: 'center' },
  {
    // 默认 drawText（无 render）：换行但使用默认颜色
    key: 'desc',
    title: 'wrap 默认色',
    width: 160,
    cellOverflow: 'wrap',
    maxLines: 3,
  },
  {
    // 自定义 render：根据风险等级给文字染色，同时保留换行
    key: 'desc',
    title: 'wrap + render 染色',
    width: 160,
    cellOverflow: 'wrap',
    maxLines: 3,
    render({ drawText, value, row }: CellRenderParams) {
      drawText(value, riskColor(row.risk))
    },
  },
  {
    // ellipsis + render 染色
    key: 'desc',
    title: 'ellipsis + render 染色',
    width: 160,
    cellOverflow: 'ellipsis',
    render({ drawText, value, row }: CellRenderParams) {
      drawText(value, riskColor(row.risk))
    },
  },
]

const descs = [
  '该员工近期存在多项合规风险，需要重点关注并及时进行沟通处理，确保合规流程完整。',
  '整体表现良好，偶有延迟提交，建议持续观察后续工作节奏与效率提升情况。',
  '风险较低，各项指标正常，继续保持当前工作状态，后续按常规流程跟进即可。',
  '存在数据异常记录，中等风险，已启动内部核查程序，预计本月内完成复核。',
  '高频操作异常，系统自动标记高风险，已挂起相关权限，等待人工审核确认。',
  '新员工试用期内，评估周期尚未结束，当前数据仅供参考，不作为最终考核依据。',
]

const riskLevels = ['高', '中', '低', '中', '高', '低']

const data = Array.from({ length: 18 }, (_, i) => ({
  id: i + 1,
  name: `员工 ${i + 1}`,
  risk: riskLevels[i % riskLevels.length],
  desc: descs[i % descs.length],
}))
</script>

<style lang="scss" scoped>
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
