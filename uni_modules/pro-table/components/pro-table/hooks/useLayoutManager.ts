/**
 * hooks/useLayoutManager.ts
 * 管理表格布局状态：列宽/行高覆盖、recalcLayout、侦听 columns/data/options 变化。
 */
import { ref, shallowRef, watch } from 'vue'
import type { ShallowRef, Ref } from 'vue'
import type { ColumnNode, TableLayout, ResolvedOptions, FixedRowDef, RowData } from '../types'
import { computeTableLayout } from './useTableLayout'

export function useLayoutManager(
    getColumns: () => ColumnNode[],
    getData: () => RowData[] | undefined,
    getMergedOptions: () => ResolvedOptions,
    getContainerW: () => number,
    getFixedRows: () => FixedRowDef[] | undefined,
    onLayoutChanged: () => void,
): {
    layout: ShallowRef<TableLayout | null>
    colWidthOverrides: Ref<Record<string, number>>
    rowHeightOverrides: Ref<Record<number, number>>
    fixedTopRows: ReturnType<typeof ref>
    fixedBottomRows: ReturnType<typeof ref>
    recalcLayout: () => void
} {
    const layout = shallowRef<TableLayout | null>(null)
    const colWidthOverrides = ref<Record<string, number>>({})
    const rowHeightOverrides = ref<Record<number, number>>({})

    const fixedTopRows = ref<FixedRowDef[]>([])
    const fixedBottomRows = ref<FixedRowDef[]>([])

    function recalcLayout() {
        const rows = getFixedRows() ?? []
        fixedTopRows.value = rows.filter(r => r.position === 'top')
        fixedBottomRows.value = rows.filter(r => r.position === 'bottom')

        const opts = getMergedOptions()
        const cellHeight = Math.ceil(opts.fontSize * 1.2) + opts.paddingY * 2
        layout.value = computeTableLayout(
            getColumns(),
            getData() ?? [],
            opts,
            cellHeight,
            cellHeight,
            colWidthOverrides.value,
            getContainerW(),
            rowHeightOverrides.value,
        )
    }

    // 同一批数据/配置/测量变化合并一次布局计算；不监听滚动位置。
    // deep只在输入改变时工作，支持原位更新列与单元格，不进入每帧绘制路径。
    watch(
        [getColumns, getMergedOptions, getData, getFixedRows, getContainerW],
        () => { recalcLayout(); onLayoutChanged() },
        { deep: true },
    )

    return { layout, colWidthOverrides, rowHeightOverrides, fixedTopRows, fixedBottomRows, recalcLayout }
}
