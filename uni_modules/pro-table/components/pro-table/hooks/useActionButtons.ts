/**
 * hooks/useActionButtons.ts
 * 通用点击区域反馈 & 命中检测。
 * 使用 LayerManager.clickRegistry（屏幕坐标）进行命中检测，
 * 精度与 canvas 绘制完全一致（各层 draw() 时注册的真实矩形）。
 */
import { ref } from 'vue'
import type { RowData } from '../types'
import type { LayerManager } from '../layers/LayerManager'

export function useActionButtons(
    getLayerManager: () => LayerManager | null,
    scheduleRender: () => void,
) {
    /** 当前按下的点击区域（用于绘制 pressed 样式） */
    const pressedArea = ref<{ colKey: string; rowIndex: number; areaKey: string } | null>(null)
    let _timer: ReturnType<typeof setTimeout> | null = null

    /**
     * 处理 cell-click 中的点击区域命中。
     * 使用 screenX/screenY 查询 ClickAreaRegistry。
     * 返回 true 表示已命中并调用了 onClick。
     */
    function handleCellClick(payload: {
        row: RowData | null
        rowIndex: number
        colKey: string
        isHeader: boolean
        screenX?: number
        screenY?: number
    }): boolean {
        if (payload.isHeader || payload.screenX == null || payload.screenY == null) return false

        const hit = getLayerManager()?.clickRegistry.hitTest(payload.screenX, payload.screenY)
        if (!hit) return false

        // 设置 pressed 状态 + 自动清除
        pressedArea.value = { colKey: payload.colKey, rowIndex: payload.rowIndex, areaKey: hit.key }
        if (_timer) clearTimeout(_timer)
        _timer = setTimeout(() => { pressedArea.value = null; _timer = null; scheduleRender() }, 150)
        scheduleRender()

        hit.onClick(hit.row, hit.rowIndex)
        return true
    }

    function destroy() {
        if (_timer) { clearTimeout(_timer); _timer = null }
    }

    return { pressedArea, handleCellClick, destroy }
}
