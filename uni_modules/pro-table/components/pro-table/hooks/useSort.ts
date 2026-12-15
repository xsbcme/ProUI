/**
 * hooks/useSort.ts
 * 列排序状态管理：sortState / toggleSort / sortedData。
 */
import { ref, computed, watch, type Ref, type ComputedRef } from 'vue'
import type { ColumnNode, RowData, SortState, SortOrder } from '../types'

/** 在列树中递归查找指定 key 的列 */
export function findColumnByKey(cols: ColumnNode[], key: string): ColumnNode | undefined {
    for (const c of cols) {
        if (c.key === key) return c
        if (c.children?.length) {
            const found = findColumnByKey(c.children, key)
            if (found) return found
        }
    }
}

export function useSort<T extends RowData>(
    getColumns: () => ColumnNode[],
    getData: () => T[],
    onSortChange: (state: SortState) => void,
    scheduleRender: () => void,
    isTreeMode?: () => boolean,
) {
    const sortState = ref<SortState>({ key: '', order: null })

    // 初始化 defaultSortOrder
    watch(getColumns, (cols) => {
        if (sortState.value.key) return
        const col = _findDefaultSort(cols)
        if (col) sortState.value = { key: col.key, order: col.defaultSortOrder! }
    }, { immediate: true })

    function toggleSort(colKey: string) {
        if (isTreeMode?.()) return   // 树形模式下保持层级顺序，禁用列排序
        const col = findColumnByKey(getColumns(), colKey)
        if (!col?.sortable) return
        const cur = sortState.value
        let nextOrder: SortOrder
        if (cur.key !== colKey) nextOrder = 'asc'
        else if (cur.order === 'asc') nextOrder = 'desc'
        else if (cur.order === 'desc') nextOrder = null
        else nextOrder = 'asc'
        sortState.value = { key: nextOrder ? colKey : '', order: nextOrder }
        onSortChange(sortState.value)
        scheduleRender()
    }

    const sortedData: ComputedRef<T[]> = computed(() => {
        const data = getData()
        if (isTreeMode?.()) return data   // 树形模式下不排序，保持层级顺序
        const { key, order } = sortState.value
        if (!key || !order) return data
        const col = findColumnByKey(getColumns(), key)
        if (!col) return data
        const sorted = [...data]
        if (col.sorter) {
            sorted.sort((a, b) => order === 'asc' ? col.sorter!(a, b) : col.sorter!(b, a))
        } else {
            sorted.sort((a, b) => {
                const va = a[key], vb = b[key]
                if (va == null && vb == null) return 0
                if (va == null) return order === 'asc' ? -1 : 1
                if (vb == null) return order === 'asc' ? 1 : -1
                if (typeof va === 'number' && typeof vb === 'number') return order === 'asc' ? va - vb : vb - va
                return order === 'asc' ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va))
            })
        }
        return sorted as T[]
    })

    return { sortState, sortedData, toggleSort }
}

function _findDefaultSort(cols: ColumnNode[]): ColumnNode | undefined {
    for (const c of cols) {
        if (c.defaultSortOrder) return c
        if (c.children?.length) {
            const found = _findDefaultSort(c.children)
            if (found) return found
        }
    }
}
