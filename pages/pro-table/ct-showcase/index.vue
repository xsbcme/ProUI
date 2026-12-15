<template>
    <safe-page>
        <template #navbar>
            <custom-navbar title="综合展示">
                <template #right>
                    <demo-desc>
                        <view class="desc-row">
                            <text class="badge blue">综合</text>
                            <text class="desc-text">整合所有主要功能：多级表头、固定列/行、自定义渲染、选区、行选择、tooltip、resize、虚拟滚动等</text>
                        </view>
                    </demo-desc>
                </template>
            </custom-navbar>
        </template>

        <!-- 功能切换栏 -->
        <scroll-view class="toolbar" :class="{ 'toolbar--dark': themeKey === 'dark' }" scroll-x>
            <view class="btn-row">
                <!-- 显示 -->
                <view :class="['btn', enableStriped && 'btn--on']" @tap="enableStriped = !enableStriped">
                    <text class="btn-text">斑马纹</text>
                </view>
                <view :class="['btn', enableHover && 'btn--on']" @tap="enableHover = !enableHover">
                    <text class="btn-text">行hover</text>
                </view>
                <view :class="['btn', enableColHover && 'btn--on']" @tap="enableColHover = !enableColHover">
                    <text class="btn-text">列hover</text>
                </view>

                <view class="sep" />

                <!-- 选择 -->
                <view :class="['btn', enableSelection && 'btn--on']" @tap="enableSelection = !enableSelection">
                    <text class="btn-text">选区</text>
                </view>
                <view :class="['btn', selectMode !== 'none' && 'btn--on']" @tap="cycleSelectMode">
                    <text class="btn-text">{{ selectModeLabel }}</text>
                </view>

                <view class="sep" />

                <!-- 结构 -->
                <view :class="['btn', showMultiHeader && 'btn--on']" @tap="showMultiHeader = !showMultiHeader">
                    <text class="btn-text">多级表头</text>
                </view>
                <view :class="['btn', showFixedRows && 'btn--on']" @tap="showFixedRows = !showFixedRows">
                    <text class="btn-text">固定行</text>
                </view>
                <view :class="['btn', enableSpan && 'btn--on']" @tap="enableSpan = !enableSpan">
                    <text class="btn-text">合并单元格</text>
                </view>
                <view :class="['btn', showOverlay && 'btn--on']" @tap="showOverlay = !showOverlay">
                    <text class="btn-text">趋势线</text>
                </view>

                <view class="sep" />

                <!-- 主题 -->
                <view :class="['btn', themeKey === 'default' && 'btn--on']" @tap="themeKey = 'default'">
                    <text class="btn-text">默认</text>
                </view>
                <view :class="['btn', themeKey === 'dark' && 'btn--on']" @tap="themeKey = 'dark'">
                    <text class="btn-text">深色</text>
                </view>
                <view :class="['btn', themeKey === 'compact' && 'btn--on']" @tap="themeKey = 'compact'">
                    <text class="btn-text">紧凑</text>
                </view>

                <view class="sep" />

                <!-- 动态数据 -->
                <view class="btn btn--accent" @tap="doAppendRows">
                    <text class="btn-text">+5行</text>
                </view>
                <view class="btn btn--accent" @tap="doDeleteRows">
                    <text class="btn-text">-5行</text>
                </view>
                <view class="btn btn--accent" @tap="doRandomModify">
                    <text class="btn-text">随机修改</text>
                </view>
                <view :class="['btn', contentAutoActive && 'btn--on']" @tap="toggleContentAuto">
                    <text class="btn-text">{{ contentAutoActive ? '停止自动' : '自动更新' }}</text>
                </view>

                <view class="sep" />

                <!-- API -->
                <view class="btn btn--accent" @tap="doSelectAll">
                    <text class="btn-text">全选</text>
                </view>
                <view class="btn btn--accent" @tap="doDeselectAll">
                    <text class="btn-text">取消全选</text>
                </view>
                <view class="btn btn--accent" @tap="doScrollToRow50">
                    <text class="btn-text">跳到50行</text>
                </view>
                <view class="btn btn--accent" @tap="doScrollToColCity">
                    <text class="btn-text">跳到城市列</text>
                </view>
                <view class="btn btn--accent" @tap="refreshData">
                    <text class="btn-text">刷新数据</text>
                </view>
                <view class="btn btn--accent" @tap="simulateInitLoading">
                    <text class="btn-text">初始加载</text>
                </view>
                <view class="btn btn--accent" @tap="simulateRefreshLoading">
                    <text class="btn-text">刷新加载</text>
                </view>
            </view>
        </scroll-view>

        <!-- 状态栏 -->
        <view class="status-bar" :class="{ 'status-bar--dark': themeKey === 'dark' }">
            <text class="status-text">
                {{ data.length }}行 · {{ leafColCount }}列 · 固定行{{ fixedRows.length }}
                {{ selectionInfo }}{{ rowSelectInfo }}
            </text>
        </view>

        <!-- 表格 -->
        <view class="table-wrap">
            <pro-table ref="tableRef" :columns="currentColumns" :data="data" :options="tableOptions"
                :fixed-rows="fixedRows" :enable-striped="enableStriped" :enable-hover="enableHover"
                :enable-col-hover="enableColHover" :enable-selection="enableSelection"
                :row-selection="rowSelectionConfig" :body-overlay-draw="showOverlay ? bodyOverlayDraw : undefined"
                :loading="tableLoading" @cell-click="onCellClick" @selection-change="onSelectionChange"
                @selection-end="onSelectionEnd" @row-select-change="onRowSelectChange" @col-resize="onColResize" />
        </view>
    </safe-page>
</template>

<script lang="ts" setup>
import { ref, computed, watch, onUnmounted } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import DemoDesc from '@/components/demo-desc.vue'
import type {
    ColumnNode, ProTableOptions, FixedRowDef, CellSpan,
    RowSelectionConfig, CellRenderParams, OverlayDrawPayload,
} from '@/uni_modules/pro-table'

const tableRef = ref<InstanceType<typeof ProTable> | null>(null)

// ─── 功能开关 ─────────────────────────────────────────────────────────────────

const enableStriped = ref(true)
const enableHover = ref(true)
const enableColHover = ref(false)
const enableSelection = ref(false)
const showFixedRows = ref(true)
const showMultiHeader = ref(true)
const showOverlay = ref(false)
const enableSpan = ref(true)
const tableLoading = ref(false)

// ─── 主题切换 ─────────────────────────────────────────────────────────────────
type ThemeKey = 'default' | 'dark' | 'compact'
const themeKey = ref<ThemeKey>('compact')

// ─── 动态数据单元格高亮状态 ──────────────────────────────────────────────────
const FADE_DURATION = 1200
const changedCells = new Map<string, number>()
let fadeTimer: ReturnType<typeof setInterval> | null = null
const contentAutoActive = ref(false)
let contentAutoTimer: ReturnType<typeof setInterval> | null = null

const selectionInfo = ref('')
const rowSelectInfo = ref('')

// ─── 行选择模式（无 / checkbox / radio）──────────────────────────────────────

type SelectMode = 'none' | 'checkbox' | 'radio'
const selectMode = ref<SelectMode>('none')
const selectModeLabel = computed(() => {
    if (selectMode.value === 'checkbox') return '多选✓'
    if (selectMode.value === 'radio') return '单选✓'
    return '行选择'
})

function cycleSelectMode() {
    const modes: SelectMode[] = ['none', 'checkbox', 'radio']
    const idx = modes.indexOf(selectMode.value)
    selectMode.value = modes[(idx + 1) % modes.length]
}

const rowSelectionConfig = computed<RowSelectionConfig | undefined>(() => {
    if (selectMode.value === 'none') return undefined
    return { type: selectMode.value, columnWidth: 40 }
})

// ─── 合并单元格 span 回调 ────────────────────────────────────────────────────

function deptSpan(row: Record<string, any>, rowIndex: number): CellSpan | null {
    if (!enableSpan.value) return null
    const d = data.value
    if (rowIndex > 0 && d[rowIndex - 1]?.dept === row.dept) return { rowspan: 0 }
    let span = 1
    while (rowIndex + span < d.length && d[rowIndex + span]?.dept === row.dept) span++
    return span > 1 ? { rowspan: span } : null
}

function citySpan(row: Record<string, any>): CellSpan | null {
    if (!enableSpan.value) return null
    if (row.status === '离职') return { colspan: 2 }
    return null
}

// ─── 列定义 ──────────────────────────────────────────────────────────────────

function makeScoreRender({ drawCircle, value, x, y, width, height, fontSize }: CellRenderParams) {
    const s = Number(value) || 0
    const color = s >= 90 ? '#52c41a' : s >= 70 ? '#faad14' : '#ff4d4f'
    // 半径 = fontSize - 2，仅受列宽约束，与实际行高无关：
    // 同行其他列换行导致行高增大时，圆大小不变（compact r=9, default r=11）
    const r = Math.min((width - 6) / 2, fontSize - 2)
    drawCircle(x + width / 2, y + height / 2, r, color, { text: String(s), textColor: '#fff' })
}

function makeLevelRender({ drawText, value }: CellRenderParams) {
    const colors: Record<string, string> = { S: '#722ed1', A: '#52c41a', B: '#1890ff', C: '#faad14', D: '#ff4d4f' }
    drawText(String(value ?? ''), colors[String(value)] ?? '#333')
}

function makeStatusRender({ drawText, value }: CellRenderParams) {
    const colors: Record<string, string> = { '在职': '#52c41a', '离职': '#ff4d4f', '试用': '#faad14' }
    drawText(String(value ?? ''), colors[String(value)] ?? '#333')
}

function makeProgressRender({ ctx, x, y, width, height, row }: CellRenderParams) {
    const score = Number(row.score)
    if (isNaN(score)) return
    const pad = 4
    const barH = 8
    const barY = y + (height - barH) / 2
    const maxW = width - pad * 2
    const ratio = Math.min(score, 100) / 100
    const barW = Math.max(1, maxW * ratio)
    // track
    ctx.setFillStyle('rgba(0,0,0,0.06)')
    ctx.fillRect(x + pad, barY, maxW, barH)
    // fill
    const color = score >= 90 ? '#52c41a' : score >= 70 ? '#faad14' : '#ff4d4f'
    ctx.setFillStyle(color)
    ctx.fillRect(x + pad, barY, barW, barH)
}

// 简单列（非多级表头）
const flatColumns = computed<ColumnNode[]>(() => [
    { key: 'id', title: 'ID', width: 55, cellAlign: 'center', headerAlign: 'center', fixed: 'left' },
    { key: 'name', title: '姓名', width: 90, tooltip: true },
    { key: 'dept', title: '部门', width: 90, span: deptSpan },
    { key: 'position', title: '职位', width: 80, cellOverflow: 'ellipsis', tooltip: true },
    { key: 'baseSalary', title: '基本工资', width: 95, cellAlign: 'right', headerAlign: 'right', resizable: true },
    { key: 'bonus', title: '奖金', width: 80, cellAlign: 'right', headerAlign: 'right', resizable: true },
    { key: 'totalPay', title: '总薪酬', width: 100, cellAlign: 'right', headerAlign: 'right' },
    { key: 'city', title: '城市', width: 75, cellAlign: 'center', span: citySpan },
    { key: 'joinDate', title: '入职日期', width: 100, cellAlign: 'center' },
    { key: 'score', title: '评分', width: 70, cellAlign: 'center', render: makeScoreRender },
    { key: 'scoreBar', title: '进度', width: 80, render: makeProgressRender },
    { key: 'level', title: '等级', width: 65, cellAlign: 'center', render: makeLevelRender },
    { key: 'remark', title: '备注', minWidth: 180, cellOverflow: 'wrap', maxLines: 2, tooltip: true },
    { key: 'status', title: '状态', width: 65, cellAlign: 'center', fixed: 'right', render: makeStatusRender },
])

// 多级表头列
const multiHeaderColumns = computed<ColumnNode[]>(() => [
    { key: 'id', title: 'ID', width: 55, cellAlign: 'center', headerAlign: 'center', fixed: 'left' },
    {
        key: '_personal', title: '个人信息', children: [
            { key: 'name', title: '姓名', width: 90, tooltip: true, fixed: 'left'  },
            { key: 'dept', title: '部门', width: 90, span: deptSpan },
            { key: 'position', title: '职位', width: 80, cellOverflow: 'ellipsis', tooltip: true },
        ],
    },
    {
        key: '_salary', title: '薪酬信息', children: [
            { key: 'baseSalary', title: '基本工资', width: 95, cellAlign: 'right', headerAlign: 'right', resizable: true },
            { key: 'bonus', title: '奖金', width: 80, cellAlign: 'right', headerAlign: 'right', resizable: true },
            { key: 'totalPay', title: '总薪酬', width: 100, cellAlign: 'right', headerAlign: 'right' },
        ],
    },
    {
        key: '_eval', title: '考核评估', children: [
            { key: 'score', title: '评分', width: 70, cellAlign: 'center', render: makeScoreRender },
            { key: 'scoreBar', title: '进度', width: 80, render: makeProgressRender },
            { key: 'level', title: '等级', width: 65, cellAlign: 'center', render: makeLevelRender},
        ],
    },
    { key: 'city', title: '城市', width: 75, cellAlign: 'center', span: citySpan },
    { key: 'joinDate', title: '入职日期', width: 100, cellAlign: 'center' },
    { key: 'remark', title: '备注', minWidth: 180, cellOverflow: 'wrap', maxLines: 2, tooltip: true },
    { key: 'status', title: '状态', width: 65, cellAlign: 'center', fixed: 'right', render: makeStatusRender },
])

const currentColumns = computed<ColumnNode[]>(() =>
    showMultiHeader.value ? multiHeaderColumns.value : flatColumns.value
)

function countLeafCols(cols: ColumnNode[]): number {
    let n = 0
    for (const c of cols) n += c.children?.length ? countLeafCols(c.children) : 1
    return n
}
const leafColCount = computed(() => countLeafCols(currentColumns.value))

// ─── 数据生成 ─────────────────────────────────────────────────────────────────

const DEPTS = ['技术部', '产品部', '运营部', '销售部', '财务部', '人事部', '市场部', '法务部']
const POSITIONS = [
    '高级工程师', '产品经理', '运营总监', '销售经理',
    '财务分析师', 'HR经理', '市场专员', '法务顾问',
    '前端开发', '后端架构师', '数据分析师', '项目经理',
]
const CITIES = ['上海', '北京', '深圳', '杭州', '成都', '广州', '武汉', '南京', '西安', '重庆']
const STATUSES = ['在职', '在职', '在职', '离职', '试用'] // 在职概率更高
const LEVELS = ['S', 'A', 'A', 'B', 'B', 'B', 'C', 'C', 'D']
const REMARKS = [
    '年度优秀员工，负责核心业务模块开发和团队技术指导',
    '主导多个跨部门协作项目，沟通能力突出',
    '连续三个季度超额完成 KPI，业绩优秀',
    '新入职员工，正在适应期中',
    '负责海外市场拓展，经常出差',
    '技术能力强，代码质量高',
    '参与公司技术委员会',
    '',
]

let nextId = 1

function makeRow() {
    const id = nextId++
    const di = id % DEPTS.length
    const base = 8000 + Math.floor(Math.random() * 15000)
    const bonus = Math.floor(Math.random() * 5000)
    const score = 55 + Math.floor(Math.random() * 45)
    return {
        id,
        name: `员工${id}`,
        dept: DEPTS[di],
        position: POSITIONS[Math.floor(Math.random() * POSITIONS.length)],
        baseSalary: base.toLocaleString(),
        bonus: bonus.toLocaleString(),
        totalPay: (base + bonus).toLocaleString(),
        city: CITIES[Math.floor(Math.random() * CITIES.length)],
        joinDate: `${2020 + (id % 5)}-${String((id % 12) + 1).padStart(2, '0')}-${String((id % 28) + 1).padStart(2, '0')}`,
        score,
        level: LEVELS[Math.floor(Math.random() * LEVELS.length)],
        status: STATUSES[Math.floor(Math.random() * STATUSES.length)],
        remark: REMARKS[Math.floor(Math.random() * REMARKS.length)],
    }
}

function makeData(n: number) {
    nextId = 1
    const rows = Array.from({ length: n }, () => makeRow())
    // 按部门排序，确保同部门连续，span 合并效果明显
    rows.sort((a, b) => a.dept.localeCompare(b.dept))
    rows.forEach((r, i) => { r.id = i + 1; r.name = `员工${i + 1}` })
    return rows
}

const data = ref<Record<string, any>[]>(makeData(200))

function refreshData() {
    data.value = makeData(200)
    changedCells.clear()
}

// ─── 固定行 ──────────────────────────────────────────────────────────────────

const fixedRows = computed<FixedRowDef[]>(() => {
    if (!showFixedRows.value) return []
    const rows = data.value
    const count = rows.length || 1
    const avgScore = rows.length
        ? Math.round(rows.reduce((s, r) => s + (Number(r.score) || 0), 0) / count)
        : 0
    const totalBase = rows.reduce((s, r) => s + (parseInt(String(r.baseSalary).replace(/,/g, ''), 10) || 0), 0)
    const totalBonus = rows.reduce((s, r) => s + (parseInt(String(r.bonus).replace(/,/g, ''), 10) || 0), 0)
    return [
        {
            position: 'top',
            data: {
                id: '统计', name: `共 ${rows.length} 人`, dept: '', position: '',
                baseSalary: '', bonus: '', totalPay: '', city: '', joinDate: '',
                score: '', scoreBar: '', level: '', remark: '', status: '',
            },
            cellRender: {
                score: ({ drawText }: CellRenderParams) => drawText(''),
                scoreBar: ({ drawText }: CellRenderParams) => drawText(''),
                level: ({ drawText }: CellRenderParams) => drawText(''),
                status: ({ drawText }: CellRenderParams) => drawText(''),
            },
        },
        {
            position: 'bottom',
            data: {
                id: '合计', name: '', dept: '', position: '',
                baseSalary: totalBase.toLocaleString(), bonus: totalBonus.toLocaleString(),
                totalPay: (totalBase + totalBonus).toLocaleString(),
                city: '', joinDate: '',
                score: avgScore, scoreBar: avgScore, level: '', remark: '', status: '',
            },
            cellRender: {
                score: ({ drawText }: CellRenderParams) => drawText(`平均 ${avgScore}`, '#1677ff'),
                scoreBar: ({ drawText }: CellRenderParams) => drawText(`${avgScore}%`, '#1677ff'),
                level: ({ drawText }: CellRenderParams) => drawText(''),
                status: ({ drawText }: CellRenderParams) => drawText(''),
            },
        },
    ]
})

// ─── Overlay 绘制：进度列趋势折线 ──────────────────────────────────────────

function bodyOverlayDraw(payload: OverlayDrawPayload) {
    const barIdx = payload.getColIndexByKey('scoreBar')
    if (barIdx < 0) return
    const rows = data.value
    const points: { x: number; y: number }[] = []
    for (let ri = 0; ri < rows.length; ri++) {
        const score = Number(rows[ri].score) || 0
        const rect = payload.helper.getCellRect(barIdx, ri)
        if (!rect || rect.w <= 0) continue
        const ratio = Math.min(score, 100) / 100
        const x = rect.x + 4 + (rect.w - 8) * ratio
        const y = rect.y + rect.h / 2
        points.push({ x, y })
    }
    if (points.length >= 2) {
        payload.drawPolyline(points, 'rgba(24,144,255,0.45)', 1.5)
    }
    for (const pt of points) {
        payload.drawCircle(pt.x, pt.y, 2.5, '#1677ff')
    }
}

// ─── 表格选项（含主题 + 动态单元格高亮）────────────────────────────────────────

function markChanged(rowId: any, colKey: string) {
    changedCells.set(`${rowId}_${colKey}`, Date.now())
    if (!fadeTimer) {
        fadeTimer = setInterval(() => {
            const now = Date.now()
            let hasActive = false
            for (const [k, t] of changedCells) {
                if (now - t >= FADE_DURATION) changedCells.delete(k)
                else hasActive = true
            }
            tableRef.value?.scheduleRender()
            if (!hasActive) { clearInterval(fadeTimer!); fadeTimer = null }
        }, 50)
    }
}

function getCellHighlight(row: Record<string, any>, _ri: number, colKey: string): string | undefined {
    const t = changedCells.get(`${row.id}_${colKey}`)
    if (t == null) return undefined
    const elapsed = Date.now() - t
    if (elapsed >= FADE_DURATION) return undefined
    const alpha = 0.35 * (1 - elapsed / FADE_DURATION)
    return `rgba(24, 144, 255, ${alpha.toFixed(3)})`
}

function setSCCell(row: Record<string, any>, field: string, value: any) {
    if (row[field] !== value) { row[field] = value; markChanged(row.id, field) }
}

const tableOptions = computed<ProTableOptions>(() => {
    const isDark = themeKey.value === 'dark'
    const isCompact = themeKey.value === 'compact'
    return {
        ...(isDark ? {
            headerBgColor: '#1d1d1d',
            bodyBgColor: '#2d2d2d',
            borderColor: '#444',
            textColor: '#e0e0e0',
            hoverRowBgColor: '#3a3a3a',
            hoverColBgColor: '#3d3d3d',
            stripedBgColor: '#383838',
            cellBgColor: getCellHighlight,
        } : {
            hoverRowBgColor: '#e6f4ff',
            hoverColBgColor: '#f6ffed',
            rowBgColor: (row: Record<string, any>) => {
                if (row.status === '离职') return '#fff1f0'
                if (row.status === '试用') return '#fffbe6'
                return undefined
            },
            cellBgColor: getCellHighlight,
        }),
        ...(isCompact ? { padding: [4, 8] as [number, number], fontSize: 11 } : {}),
    }
})

// ─── 动态数据操作 ────────────────────────────────────────────────────────────

function doAppendRows() {
    for (let i = 0; i < 5; i++) data.value.push(makeRow())
    tableRef.value?.recalcLayout()
    tableRef.value?.scheduleRender()
}

function doDeleteRows() {
    if (data.value.length <= 5) {
        uni.showToast({ title: '行数太少', icon: 'none', duration: 1000 })
        return
    }
    data.value.splice(data.value.length - 5, 5)
    tableRef.value?.recalcLayout()
    tableRef.value?.scheduleRender()
}

function doRandomModify() {
    if (data.value.length === 0) return
    for (let k = 0; k < 8; k++) {
        const ri = Math.floor(Math.random() * data.value.length)
        const row = data.value[ri]
        const pick = Math.floor(Math.random() * 4)
        if (pick === 0) setSCCell(row, 'city', CITIES[Math.floor(Math.random() * CITIES.length)])
        else if (pick === 1) setSCCell(row, 'status', STATUSES[Math.floor(Math.random() * STATUSES.length)])
        else if (pick === 2) setSCCell(row, 'level', LEVELS[Math.floor(Math.random() * LEVELS.length)])
        else setSCCell(row, 'score', 55 + Math.floor(Math.random() * 45))
    }
    tableRef.value?.scheduleRender()
}

function toggleContentAuto() {
    contentAutoActive.value = !contentAutoActive.value
    if (contentAutoActive.value) {
        contentAutoTimer = setInterval(doRandomModify, 600)
    } else if (contentAutoTimer) {
        clearInterval(contentAutoTimer)
        contentAutoTimer = null
    }
}

// ─── 对外 API 操作按钮 ──────────────────────────────────────────────────────

function doSelectAll() {
    if (selectMode.value === 'none') selectMode.value = 'checkbox'
    setTimeout(() => tableRef.value?.selectAll(), 50)
}

function doDeselectAll() {
    tableRef.value?.deselectAll()
}

function doScrollToRow50() {
    tableRef.value?.scrollToRow(49)
}

function doScrollToColCity() {
    tableRef.value?.scrollToColumn('city')
}

function simulateInitLoading() {
    data.value = []
    tableLoading.value = true
    tableRef.value?.recalcLayout()
    setTimeout(() => {
        data.value = makeData(200)
        tableLoading.value = false
        tableRef.value?.recalcLayout()
    }, 2000)
}

function simulateRefreshLoading() {
    tableLoading.value = true
    setTimeout(() => {
        data.value = makeData(200)
        tableLoading.value = false
    }, 2000)
}

// enableSpan 改变时手动触发重绘（span 回调在 draw 时求值，不影响 layout）
watch(enableSpan, () => tableRef.value?.scheduleRender())

onUnmounted(() => {
    if (contentAutoTimer) { clearInterval(contentAutoTimer); contentAutoTimer = null }
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null }
})

// ─── 事件处理 ─────────────────────────────────────────────────────────────────

function onCellClick(payload: any) {
    if (payload.isHeader) {
        uni.showToast({ title: `表头：${payload.colKey}`, icon: 'none', duration: 1200 })
        return
    }
    const fixedLabel = payload.fixedRow ? `[固定${payload.fixedRow === 'top' ? '顶' : '底'}] ` : ''
    uni.showToast({
        title: `${fixedLabel}行${payload.rowIndex} ${payload.colKey}=${payload.value ?? '-'}`,
        icon: 'none', duration: 1500,
    })
}

function onSelectionChange(payload: { range: any }) {
    const r = payload.range
    if (!r) { selectionInfo.value = ''; return }
    const r0 = Math.min(r.startRow, r.endRow) + 1
    const r1 = Math.max(r.startRow, r.endRow) + 1
    const c0 = Math.min(r.startColIndex, r.endColIndex) + 1
    const c1 = Math.max(r.startColIndex, r.endColIndex) + 1
    selectionInfo.value = r0 === r1 && c0 === c1
        ? ` · 选中 R${r0}C${c0}`
        : ` · 选区 R${r0}-${r1} C${c0}-${c1}`
}

function onSelectionEnd(payload: { range: any }) {
    const r = payload.range
    if (!r) return
    const r0 = Math.min(r.startRow, r.endRow) + 1
    const r1 = Math.max(r.startRow, r.endRow) + 1
    const c0 = Math.min(r.startColIndex, r.endColIndex) + 1
    const c1 = Math.max(r.startColIndex, r.endColIndex) + 1
    const msg = r0 === r1 && c0 === c1
        ? `选中 R${r0}C${c0}`
        : `选区 R${r0}~${r1} × C${c0}~${c1}（${r1 - r0 + 1}行 ${c1 - c0 + 1}列）`
    uni.showToast({ title: msg, icon: 'none', duration: 2000 })
}

function onRowSelectChange(payload: { indices: number[] }) {
    rowSelectInfo.value = payload.indices.length
        ? ` · 已选 ${payload.indices.length} 行`
        : ''
}

function onColResize(payload: { key: string; width: number }) {
    uni.showToast({ title: `${payload.key} → ${Math.round(payload.width)}px`, icon: 'none', duration: 800 })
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

.toolbar--dark {
    background: #1d1d1d;
    border-bottom-color: #333;

    .btn {
        background: #333;
    }

    .btn--on {
        background: #177ddc;
    }

    .btn--accent {
        background: #1a3a1a;
    }

    .btn-text {
        color: #ccc;
    }

    .sep {
        background: #444;
    }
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

    .btn-text {
        color: #fff;
    }
}

.btn--accent {
    background: #f6ffed;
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

.status-bar--dark {
    background: #252525;
    border-bottom-color: #333;

    .status-text {
        color: #888;
    }
}

.status-text {
    font-size: 11px;
    color: #888;
}

.desc-row {
    display: flex;
    align-items: flex-start;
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

.blue {
    background: #1890ff;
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
