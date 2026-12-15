/**
 * layers/rowSelectHelper.ts
 * 行单选/多选控件绘制辅助，用于 canvas 表格内联渲染。
 * checkbox 与 radio 统一使用相同视觉尺寸，保证外观一致。
 */
import type { IRenderer } from '../renderer/IRenderer'

/** 注入的选择列 key（内部保留） */
export const SELECT_COL_KEY   = '__select__'
/** 选择列宽度（px） */
export const SELECT_COL_WIDTH = 40

/** checkbox / radio 统一尺寸（px） */
const SZ       = 14
const PRIMARY  = '#1890ff'
const BORDER   = '#d9d9d9'
const BG       = '#ffffff'
const TICK     = '#ffffff'
const DISABLED_BG     = '#f5f5f5'
const DISABLED_BORDER = '#d9d9d9'
const DISABLED_TICK   = '#bfbfbf'

/**
 * 绘制复选框（多选）。
 * @param r             渲染器
 * @param cx / cy       图标中心坐标（屏幕像素）
 * @param checked       是否全选
 * @param indeterminate 半选（仅表头 select-all 使用）
 * @param disabled      禁用态：显示灰色且不可交互
 */
export function drawCheckbox(
  r: IRenderer,
  cx: number,
  cy: number,
  checked: boolean,
  indeterminate = false,
  disabled = false,
): void {
  const half = SZ / 2
  const rad  = 2
  const bx = cx - half
  const by = cy - half

  const isActive = checked || indeterminate
  const fillColor   = disabled ? DISABLED_BG  : (isActive ? PRIMARY : BG)
  const strokeColor = disabled ? DISABLED_BORDER : (isActive ? PRIMARY : BORDER)

  // 圆角矩形背景 & 边框
  r.beginPath()
  _roundRectPath(r, bx, by, SZ, SZ, rad)
  r.setFillStyle(fillColor)
  r.fill()
  r.setStrokeStyle(strokeColor)
  r.setLineWidth(1.5)
  r.stroke()

  // 内部图标
  if (checked) {
    r.setStrokeStyle(disabled ? DISABLED_TICK : TICK)
    r.setLineWidth(1.5)
    r.beginPath()
    r.moveTo(bx + 2.5,        cy + 1)
    r.lineTo(bx + half - 1,   by + SZ - 3.5)
    r.lineTo(bx + SZ - 2.5,   by + 3.5)
    r.stroke()
  } else if (indeterminate) {
    r.setStrokeStyle(disabled ? DISABLED_TICK : TICK)
    r.setLineWidth(2)
    r.beginPath()
    r.moveTo(cx - 4, cy)
    r.lineTo(cx + 4, cy)
    r.stroke()
  }
}

/**
 * 绘制单选框（单选）。
 * @param r           渲染器
 * @param cx / cy     图标中心坐标（屏幕像素）
 * @param checked     是否选中
 * @param disabled    禁用态：显示灰色且不可交互
 */
export function drawRadio(
  r: IRenderer,
  cx: number,
  cy: number,
  checked: boolean,
  disabled = false,
): void {
  const half = SZ / 2

  // 外圆
  r.beginPath()
  r.arc(cx, cy, half, 0, Math.PI * 2)
  r.setFillStyle(disabled ? DISABLED_BG : BG)
  r.fill()
  r.setStrokeStyle(checked && !disabled ? PRIMARY : DISABLED_BORDER)
  r.setLineWidth(1.5)
  r.stroke()

  // 内点
  if (checked) {
    r.beginPath()
    r.arc(cx, cy, 4, 0, Math.PI * 2)
    r.setFillStyle(disabled ? DISABLED_TICK : PRIMARY)
    r.fill()
  }
}

// ── 内部工具 ──────────────────────────────────────────────────────────────────

function _roundRectPath(
  r: IRenderer,
  x: number, y: number,
  w: number, h: number,
  rad: number,
): void {
  const PI = Math.PI
  r.moveTo(x + rad,     y)
  r.lineTo(x + w - rad, y)
  r.arc(x + w - rad, y + rad,     rad, -PI / 2, 0)
  r.lineTo(x + w,     y + h - rad)
  r.arc(x + w - rad, y + h - rad, rad, 0,       PI / 2)
  r.lineTo(x + rad,  y + h)
  r.arc(x + rad,     y + h - rad, rad, PI / 2,  PI)
  r.lineTo(x,        y + rad)
  r.arc(x + rad,     y + rad,     rad, PI,       PI * 1.5)
  r.closePath()
}
