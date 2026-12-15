/**
 * hooks/useRowSelection.ts
 * 行选择状态管理（checkbox / radio）及内部列注入。
 */
import { ref, computed, watch } from 'vue'
import type { ComputedRef } from 'vue'
import type { ColumnNode, RowSelectionConfig, RowData } from '../types'
import { SELECT_COL_KEY, drawCheckbox, drawRadio } from '../layers/rowSelectHelper'

export function useRowSelection(
    getColumns: () => ColumnNode[],
    getData: () => RowData[] | undefined,
    getRowSelection: () => RowSelectionConfig | undefined,
    getSelectedRowKeys: () => number[] | undefined,
    emit: {
        'row-select-change'(payload: { indices: number[]; rows: RowData[] }): void
        'update:selectedRowKeys'(keys: number[]): void
    },
    scheduleRender: () => void,
): {
    selectedRows: ReturnType<typeof ref<Set<number>>>
    internalColumns: ComputedRef<ColumnNode[]>
    toggleRowSelect: (rowIndex: number) => void
    toggleSelectAll: () => void
} {
    const selectedRows = ref<Set<number>>(new Set())

    // 受控模式同步
    watch(
        getSelectedRowKeys,
        (keys: number[] | undefined) => {
            const next: Set<number> = keys ? new Set(keys) : new Set()
            const prev = selectedRows.value
            if (next.size === prev.size && [...next].every(k => prev.has(k))) return
            selectedRows.value = next
            scheduleRender()
        },
        { immediate: true },
    )

    const internalColumns = computed<ColumnNode[]>(() => {
        const rs = getRowSelection()
        if (!rs) return getColumns()
        const type = rs.type ?? 'checkbox'
        const rawW = rs.columnWidth
        const colW = typeof rawW === 'string' ? (parseInt(rawW) || 40) : (rawW ?? 40)
        const selectCol: ColumnNode = {
            key: SELECT_COL_KEY,
            title: rs.columnTitle ?? '',
            width: colW,
            fixed: rs.fixed !== false ? 'left' : undefined,
            cellAlign: 'center',
            render: ({ ctx: r, x, y, width: w, height: h, rowIndex }) => {
                const cx = x + w / 2
                const cy = y + h / 2
                const isSelected = selectedRows.value.has(rowIndex)
                if (type === 'checkbox') {
                    drawCheckbox(r, cx, cy, isSelected)
                } else {
                    drawRadio(r, cx, cy, isSelected)
                }
            },
        }
        return [selectCol, ...getColumns()]
    })

    function emitChange(keys: Set<number>) {
        const data = getData() ?? []
        const indices = [...keys].sort((a, b) => a - b)
        const rows = indices.map(i => data[i]).filter(Boolean) as RowData[]
        emit['row-select-change']({ indices, rows })
        emit['update:selectedRowKeys'](indices)
    }

    function toggleRowSelect(rowIndex: number) {
        const prev = selectedRows.value
        const newSet = new Set<number>(prev)
        if ((getRowSelection()?.type ?? 'checkbox') === 'radio') {
            if (newSet.has(rowIndex)) { newSet.delete(rowIndex) }
            else { newSet.clear(); newSet.add(rowIndex) }
        } else {
            if (newSet.has(rowIndex)) { newSet.delete(rowIndex) }
            else { newSet.add(rowIndex) }
        }
        selectedRows.value = newSet
        emitChange(newSet)
        scheduleRender()
    }

    function toggleSelectAll() {
        const data = getData() ?? []
        const prev = selectedRows.value
        const newSet = new Set<number>()
        if (prev.size < data.length) {
            for (let i = 0; i < data.length; i++) newSet.add(i)
        }
        selectedRows.value = newSet
        emitChange(newSet)
        scheduleRender()
    }

    return { selectedRows, internalColumns, toggleRowSelect, toggleSelectAll }
}
