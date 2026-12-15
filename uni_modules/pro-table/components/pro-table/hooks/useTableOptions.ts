/**
 * hooks/useTableOptions.ts
 * 选项合并与解析：将 ProTableOptions prop 合并到 ResolvedOptions。
 */
import { computed } from 'vue'
import type { ComputedRef } from 'vue'
import type { ProTableOptions, ResolvedOptions } from '../types'

const DEFAULT_OPTIONS: ProTableOptions = {
    borderColor: '#e8e8e8',
    headerBgColor: '#fafafa',
    bodyBgColor: '#ffffff',
    hoverRowBgColor: '#f5f5f5',
    hoverColBgColor: '#f0f7ff',
    stripedBgColor: '#fafafa',
    textColor: '#333333',
    fontSize: 13,
    padding: [8, 8],
    selectionFillColor: 'rgba(24,144,255,0.12)',
    selectionBorderColor: '#1890ff',
}

function resolvePadding(padding: ProTableOptions['padding']): [number, number] {
    if (padding == null) return [8, 8]
    if (typeof padding === 'number') return [padding, padding]
    return padding
}

export function useTableOptions(
    getOptions: () => ProTableOptions | undefined,
): {
    mergedOptions: ComputedRef<ResolvedOptions>
} {
    const mergedOptions = computed<ResolvedOptions>(() => {
        const raw: ProTableOptions = { ...DEFAULT_OPTIONS, ...(getOptions() ?? {}) }
        const [paddingY, paddingX] = resolvePadding(raw.padding)
        const fontSize = raw.fontSize ?? 13
        return {
            borderColor: raw.borderColor!,
            headerBgColor: raw.headerBgColor!,
            bodyBgColor: raw.bodyBgColor!,
            hoverRowBgColor: raw.hoverRowBgColor!,
            hoverColBgColor: raw.hoverColBgColor!,
            stripedBgColor: raw.stripedBgColor!,
            textColor: raw.textColor!,
            fontSize,
            paddingX,
            paddingY,
            rowBgColor: raw.rowBgColor,
            cellBgColor: raw.cellBgColor,
            selectionFillColor:   raw.selectionFillColor   ?? 'rgba(24,144,255,0.12)',
            selectionBorderColor: raw.selectionBorderColor ?? '#1890ff',
            resizeHandleVisible: getOptions()?.resizeHandleVisible ?? false,
        }
    })

    return { mergedOptions }
}
