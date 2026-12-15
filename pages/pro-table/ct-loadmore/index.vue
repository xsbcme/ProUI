<template>
    <safe-page>
        <template #navbar>
            <custom-navbar title="上拉加载更多">
                <template #right>
                    <demo-desc>
                        <view class="desc-row">
                            <text class="desc-text">滚动到底部自动触发 load-more 事件，模拟分页加载数据</text>
                        </view>
                    </demo-desc>
                </template>
            </custom-navbar>
        </template>
        <view class="table-wrap">
            <pro-table ref="tableRef" :columns="columns" :data="data" :loading="loading" @load-more="onLoadMore" />
        </view>
        <view class="status-bar">
            <text>{{ statusText }}</text>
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
const loading = ref(false)
const page = ref(1)
const pageSize = 20
const totalPages = 5

const statusText = ref(`已加载 ${pageSize} 条，共 ${pageSize * totalPages} 条`)

const columns: ColumnNode[] = [
    { key: 'id', title: 'ID', width: 60, cellAlign: 'center', headerAlign: 'center' },
    { key: 'name', title: '姓名', width: 100 },
    { key: 'dept', title: '部门', width: 120 },
    { key: 'position', title: '职位', width: 120 },
    { key: 'salary', title: '薪资', width: 100, cellAlign: 'right', headerAlign: 'right' },
    { key: 'city', title: '城市', width: 80 },
    { key: 'email', title: '邮箱', width: 180 },
]

function generateRows(startIndex: number, count: number) {
    const depts = ['技术部', '产品部', '运营部', '销售部', '财务部']
    const positions = ['工程师', '产品经理', '运营专员', '销售经理', '财务分析师']
    const cities = ['上海', '北京', '深圳', '杭州', '成都']
    return Array.from({ length: count }, (_, i) => {
        const idx = startIndex + i
        return {
            id: idx + 1,
            name: `员工${idx + 1}`,
            dept: depts[idx % 5],
            position: positions[idx % 5],
            salary: '¥' + (8000 + idx * 300).toLocaleString(),
            city: cities[idx % 5],
            email: `user${idx + 1}@example.com`,
        }
    })
}

const data = ref(generateRows(0, pageSize))

function onLoadMore() {
    if (loading.value) return
    if (page.value >= totalPages) {
        statusText.value = `全部加载完成，共 ${data.value.length} 条`
        return
    }
    loading.value = true
    statusText.value = '正在加载更多...'

    // 模拟网络延迟
    setTimeout(() => {
        page.value++
        const newRows = generateRows((page.value - 1) * pageSize, pageSize)
        data.value = [...data.value, ...newRows]
        loading.value = false

        if (page.value >= totalPages) {
            statusText.value = `全部加载完成，共 ${data.value.length} 条`
        } else {
            statusText.value = `已加载 ${data.value.length} 条，共 ${pageSize * totalPages} 条`
        }
    }, 800)
}
</script>

<style lang="scss" scoped>
.desc-row {
    display: flex;
    align-items: center;
    gap: 8px;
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

.status-bar {
    padding: 8px 16px;
    background: #fff;
    border-top: 1px solid #eee;
    font-size: 12px;
    color: #666;
    text-align: center;
}
</style>
