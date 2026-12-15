/**
 * pro-table/utils.ts
 * 通用工具函数。
 */

import type { IRenderer } from './renderer/IRenderer'
import type { CircleOptions } from './types'

// ─── 通用操作按钮 ─────────────────────────────────────────────────────────────

/** 操作按钮定义 */
export interface ActionButtonDef {
  /** 唯一标识，用于命中检测返回值 */
  key: string
  /** 按钮文字 */
  label: string
  /** 按钮类型：button=填充背景, link=链接文字 */
  type?: 'button' | 'link'
  /** 主色（button 的背景色 / link 的文字色），默认 '#1890ff' */
  color?: string
  /** 文字颜色（仅 button 类型），默认 '#fff' */
  textColor?: string
  /** hover 时的颜色（button 的背景色 / link 的文字色） */
  hoverColor?: string
}

export interface ActionButtonDrawOptions {
  fontSize?: number
  gap?: number
  paddingX?: number
  btnHeight?: number
  btnPaddingX?: number
  borderRadius?: number
}

interface ButtonRect {
  key: string
  x: number
  y: number
  w: number
  h: number
}

/**
 * 计算按钮布局（相对于单元格左上角）。
 * 返回每个按钮在单元格坐标系内的矩形。
 */
function computeButtonRects(
  cellW: number,
  cellH: number,
  buttons: ActionButtonDef[],
  opts: ActionButtonDrawOptions = {},
  measureFn?: (text: string) => { width: number },
): ButtonRect[] {
  const fontSize = opts.fontSize ?? 12
  const gap = opts.gap ?? 12
  const paddingX = opts.paddingX ?? 10
  const btnPaddingX = opts.btnPaddingX ?? 10
  const btnH = opts.btnHeight ?? 22

  const rects: ButtonRect[] = []
  let curX = paddingX

  for (const btn of buttons) {
    const isLink = btn.type === 'link'
    const textW = measureFn
      ? measureFn(btn.label).width
      : btn.label.length * fontSize * 0.6
    const w = isLink ? textW : textW + btnPaddingX * 2
    const h = isLink ? btnH : btnH
    const y = (cellH - h) / 2
    rects.push({ key: btn.key, x: curX, y, w, h })
    curX += w + gap
  }
  return rects
}

/**
 * 在单元格内绘制操作按钮（支持 button / link 两种风格）。
 * isHovered 为 true 时绘制 hover 样式。
 */
export function drawActionButtons(
  ctx: IRenderer,
  cellX: number,
  cellY: number,
  cellW: number,
  cellH: number,
  buttons: ActionButtonDef[],
  isHovered: boolean = false,
  opts: ActionButtonDrawOptions = {},
) {
  const fontSize = opts.fontSize ?? 12
  const borderRadius = opts.borderRadius ?? 3

  ctx.setFontSize(fontSize)
  const measureFn = (text: string) => ctx.measureText(text)
  const rects = computeButtonRects(cellW, cellH, buttons, opts, measureFn)

  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i]
    const rect = rects[i]
    const isLink = btn.type === 'link'
    const baseColor = btn.color ?? '#1890ff'
    const hoverColor = btn.hoverColor ?? (isLink ? '#40a9ff' : darkenColor(baseColor, 0.15))
    const color = isHovered ? hoverColor : baseColor

    const bx = cellX + rect.x
    const by = cellY + rect.y

    if (isLink) {
      // 链接样式：只绘制文字，hover 时加下划线
      ctx.setFillStyle(color)
      ctx.setTextAlign('left')
      ctx.setTextBaseline('middle')
      ctx.fillText(btn.label, bx, by + rect.h / 2)
      if (isHovered) {
        // 下划线
        const tw = ctx.measureText(btn.label).width
        ctx.setStrokeStyle(color)
        ctx.setLineWidth(1)
        ctx.beginPath()
        ctx.moveTo(bx, by + rect.h / 2 + fontSize / 2)
        ctx.lineTo(bx + tw, by + rect.h / 2 + fontSize / 2)
        ctx.stroke()
      }
    } else {
      // 填充按钮样式
      ctx.setFillStyle(color)
      // 圆角矩形
      roundRectPath(ctx, bx, by, rect.w, rect.h, borderRadius)
      ctx.fill()
      // 按钮文字
      ctx.setFillStyle(btn.textColor ?? '#fff')
      ctx.setTextAlign('center')
      ctx.setTextBaseline('middle')
      ctx.fillText(btn.label, bx + rect.w / 2, by + rect.h / 2)
    }
  }
}

/**
 * 命中检测：根据单元格内的 localX/localY 判断点击了哪个按钮。
 * 返回按钮的 key，未命中返回 null。
 */
export function hitTestActionButton(
  localX: number,
  localY: number,
  cellW: number,
  cellH: number,
  buttons: ActionButtonDef[],
  opts: ActionButtonDrawOptions = {},
  measureFn?: (text: string) => { width: number },
): string | null {
  const rects = computeButtonRects(cellW, cellH, buttons, opts, measureFn)
  for (const rect of rects) {
    if (
      localX >= rect.x && localX <= rect.x + rect.w &&
      localY >= rect.y && localY <= rect.y + rect.h
    ) {
      return rect.key
    }
  }
  return null
}

// ─── 圆形绘制原语 ─────────────────────────────────────────────────────────────

/**
 * 圆形绘制原语，供 LayerDrawHelper.drawCircle 和 CellRenderParams.drawCircle 共用。
 * 消除三处重复的 save/arc/fill/stroke/text/restore 逻辑。
 * @param r        平台无关渲染器
 * @param cx       圆心 x
 * @param cy       圆心 y
 * @param radius   半径
 * @param color    填充色
 * @param opts     可选样式（描边 / 居中文字）
 * @param fontSize 文字字号，opts.text 不为空时使用，默认 12
 */
export function drawCirclePrimitive(
  r: IRenderer,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  opts?: CircleOptions,
  fontSize = 12,
): void {
  r.save()
  r.beginPath()
  r.arc(cx, cy, radius, 0, Math.PI * 2)
  r.setFillStyle(color)
  r.fill()
  if (opts?.strokeColor) {
    r.setStrokeStyle(opts.strokeColor)
    r.setLineWidth(opts.strokeWidth ?? 1.5)
    r.stroke()
  }
  if (opts?.text != null && opts.text !== '') {
    r.setFillStyle(opts.textColor ?? '#ffffff')
    r.setFontSize(fontSize)
    r.setTextAlign('center')
    r.setTextBaseline('middle')
    r.fillText(opts.text, cx, cy)
  }
  r.restore()
}

// ─── 圆角矩形路径原语 ────────────────────────────────────────────────────────────

/**
 * 圆角矩形路径原语，供 LayerDrawHelper.drawRoundRect、drawActionButtons、TooltipLayer 共用。
 * 只绘制路径，不做 fill / stroke / save / restore，由调用方按需处理。
 */
export function roundRectPath(ctx: IRenderer, x: number, y: number, w: number, h: number, r: number): void {
  const rd = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rd, y)
  ctx.lineTo(x + w - rd, y)
  ctx.arc(x + w - rd, y + rd, rd, -Math.PI / 2, 0)
  ctx.lineTo(x + w, y + h - rd)
  ctx.arc(x + w - rd, y + h - rd, rd, 0, Math.PI / 2)
  ctx.lineTo(x + rd, y + h)
  ctx.arc(x + rd, y + h - rd, rd, Math.PI / 2, Math.PI)
  ctx.lineTo(x, y + rd)
  ctx.arc(x + rd, y + rd, rd, Math.PI, Math.PI * 1.5)
  ctx.closePath()
}

/** 简单地将十六进制颜色加深 */
function darkenColor(hex: string, amount: number): string {
  const c = hex.replace('#', '')
  const num = parseInt(c, 16)
  const r = Math.max(0, ((num >> 16) & 0xff) * (1 - amount)) | 0
  const g = Math.max(0, ((num >> 8) & 0xff) * (1 - amount)) | 0
  const b = Math.max(0, (num & 0xff) * (1 - amount)) | 0
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

/**
 * 防抖：在 delay 毫秒内连续调用时只执行最后一次。
 * 返回带 cancel() 方法的包装函数。
 */
export function debounce<T extends (...args: any[]) => void>(
  fn: T,
  delay: number
): T & { cancel(): void } {
  let timer: ReturnType<typeof setTimeout> | null = null

  const wrapped = function (...args: Parameters<T>) {
    if (timer !== null) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      fn(...args)
    }, delay)
  } as T & { cancel(): void }

  wrapped.cancel = () => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  return wrapped
}
