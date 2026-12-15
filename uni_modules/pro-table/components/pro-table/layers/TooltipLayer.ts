/**
 * layers/TooltipLayer.ts
 *
 * 溢出单元格完整内容 Tooltip 层（zIndex = 70，高于 SelectionLayer = 65）。
 *
 * 设计原则：
 *   - 完全在 canvas 内绘制，不依赖任何 DOM overlay，H5 / 小程序零差异。
 *   - 由 pro-table 组件直接调用 show() / hide()，无需 emit 事件给父层。
 *
 * 坐标系：
 *   LayerManager 在 render() 开始时对 renderer 施加 translate(-scrollLeft, -scrollTop)，
 *   使各层工作在逻辑坐标系。TooltipLayer 需要固定在屏幕（canvas）坐标，
 *   因此在 draw() 内先反向偏移 translate(scrollLeft, scrollTop) 切回屏幕坐标系，
 *   然后以 _screenX / _screenY 绘制（与 SelectionLayer 做法一致）。
 */
import type { IRenderer } from '../renderer/IRenderer'
import type { ITableLayer, ILayerDrawContext } from './ITableLayer'
import { roundRectPath } from '../utils'

/**
 * 将长文本按最大宽度折行，返回各行字符串。
 * 先按 '\n' 切段，再对每段逐字测量宽度。
 */
function wrapText(r: IRenderer, text: string, maxW: number, fontSize: number): string[] {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    if (!para) { lines.push(''); continue }
    let line = ''
    for (const ch of para) {
      const candidate = line + ch
      if (r.measureText(candidate).width > maxW && line.length > 0) {
        lines.push(line)
        line = ch
      } else {
        line = candidate
      }
    }
    if (line) lines.push(line)
  }
  return lines.length ? lines : ['']
}

// ─── TooltipLayer ─────────────────────────────────────────────────────────────

export class TooltipLayer implements ITableLayer {
  readonly name = 'tooltip'
  /** 最高 zIndex，覆盖所有内容层和选区层。 */
  readonly zIndex = 70
  isDirty = false

  private _visible = false
  /** canvas 屏幕坐标（相对 canvas 左上角），由 pro-table 在 hover/tap 时传入。 */
  private _screenX = 0
  private _screenY = 0
  private _text = ''

  // ─── 公共 API ──────────────────────────────────────────────────────────────

  /**
   * 显示 tooltip。
   * @param text    单元格完整内容（支持 '\n' 折行）
   * @param screenX 触发点在 canvas 内的屏幕 X（来自 IPointerPoint.x）
   * @param screenY 触发点在 canvas 内的屏幕 Y（来自 IPointerPoint.y）
   */
  show(text: string, screenX: number, screenY: number): void {
    this._text    = text
    this._screenX = screenX
    this._screenY = screenY
    this._visible = true
    this.isDirty  = true
  }

  hide(): void {
    if (!this._visible) return
    this._visible = false
    this.isDirty  = true
  }

  markDirty(): void { this.isDirty = true }

  // ─── ITableLayer.draw ─────────────────────────────────────────────────────

  draw(r: IRenderer, ctx: ILayerDrawContext): void {
    if (!this._visible || !this._text) return

    const { scroll, viewport } = ctx

    const FONT    = 12
    const PAD_X   = 10
    const PAD_Y   = 7
    const LINE_H  = 18
    const RADIUS  = 6
    /** 箭头半宽和高度 */
    const ARW     = 6   // arrow half-width
    const ARH     = 7   // arrow height
    /** tooltip 框与触发点之间的间距（含箭头空间） */
    const GAP     = ARH + 4
    /** tooltip 框最大宽度：取视口宽的 70%，至少 120px，最多 280px */
    const MAX_W   = Math.max(120, Math.min(280, viewport.w * 0.7))
    const MIN_W   = 40
    const innerW  = MAX_W - PAD_X * 2

    // ── 切换到屏幕坐标系（抵消 LayerManager 的 translate(-scrollLeft, -scrollTop)）
    r.save()
    r.translate(scroll.left, scroll.top)

    // ── 折行计算
    r.setFontSize(FONT)
    const lines = wrapText(r, this._text, innerW, FONT)
    // 测量实际最大行宽，使 tooltip 宽度自适应内容
    let maxLineW = 0
    for (const line of lines) {
      const lw = r.measureText(line).width
      if (lw > maxLineW) maxLineW = lw
    }
    const boxW  = Math.max(MIN_W, Math.min(MAX_W, maxLineW + PAD_X * 2))
    const boxH  = PAD_Y * 2 + (lines.length - 1) * LINE_H + FONT

    const px = this._screenX
    const py = this._screenY

    // ── 确定 tooltip 框位置及箭头方向
    // arrowSide: 箭头所在框的哪条边（指向触发点一侧）
    //   'top'    — 框在触发点下方，箭头在框顶
    //   'bottom' — 框在触发点上方，箭头在框底
    let bx: number
    let by: number
    let arrowSide: 'top' | 'bottom'

    // 垂直方向：优先向下；不够则向上
    if (py + GAP + boxH <= viewport.h - 4) {
      by = py + GAP
      arrowSide = 'top'
    } else {
      by = py - GAP - boxH
      arrowSide = 'bottom'
    }
    if (by < 4) by = 4

    // 水平方向：以触发点为箭头水平中心，整体框不超出两侧
    bx = px - ARW * 2
    if (bx + boxW > viewport.w - 4) bx = viewport.w - 4 - boxW
    if (bx < 4)                      bx = 4

    // 箭头水平位置：跟随触发点，钳制在圆角之内
    const arrowCX = Math.max(bx + RADIUS + ARW, Math.min(px, bx + boxW - RADIUS - ARW))

    const BG = 'rgba(30,30,30,0.90)'

    // ── 绘制箭头三角形（先绘制，再让框体覆盖箭头根部，尖端伸出框外）
    r.setShadow(0, 2, 8, 'rgba(0,0,0,0.22)')
    r.setFillStyle(BG)
    r.beginPath()
    if (arrowSide === 'top') {
      // 框在触发点下方，箭头尖端向上伸出框顶
      r.moveTo(arrowCX,        by - ARH)    // 尖端：框顶上方
      r.lineTo(arrowCX - ARW,  by)          // 根部左
      r.lineTo(arrowCX + ARW,  by)          // 根部右
    } else {
      // 框在触发点上方，箭头尖端向下伸出框底
      r.moveTo(arrowCX,        by + boxH + ARH)  // 尖端：框底下方
      r.lineTo(arrowCX - ARW,  by + boxH)        // 根部左
      r.lineTo(arrowCX + ARW,  by + boxH)        // 根部右
    }
    r.closePath()
    r.fill()

    // ── 绘制圆角矩形框体（覆盖箭头根部，视觉无缝衔接）
    r.setShadow(0, 0, 0, 'transparent')
    r.setFillStyle(BG)
    roundRectPath(r, bx, by, boxW, boxH, RADIUS)
    r.fill()

    // ── 关闭阴影，绘制文字
    r.setShadow(0, 0, 0, 'transparent')
    r.setFillStyle('#ffffff')
    r.setTextAlign('left')
    r.setTextBaseline('top')
    for (let i = 0; i < lines.length; i++) {
      r.fillText(lines[i], bx + PAD_X, by + PAD_Y + i * LINE_H)
    }

    r.restore()
  }
}
