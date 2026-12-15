import type { IRenderer } from './IRenderer'

/**
 * Canvas2dRenderer
 * 基于 type="2d" 原生 Canvas 2D API 的 IRenderer 实现。
 * 适用于 H5 及支持新 canvas API 的小程序。
 *
 * 构造时传入已经过 warmup 的 CanvasRenderingContext2D 实例及 DPR 值。
 * commit() 为同步 noop（指令已即时生效）。
 */
export class Canvas2dRenderer implements IRenderer {
  private readonly _ctx: CanvasRenderingContext2D

  constructor(ctx: CanvasRenderingContext2D) {
    this._ctx = ctx
  }

  // ─── 矩形 ──────────────────────────────────────────────────────────────────
  clearRect(x: number, y: number, w: number, h: number) { this._ctx.clearRect(x, y, w, h) }
  fillRect(x: number, y: number, w: number, h: number) { this._ctx.fillRect(x, y, w, h) }
  strokeRect(x: number, y: number, w: number, h: number) { this._ctx.strokeRect(x, y, w, h) }

  // ─── 文字 ──────────────────────────────────────────────────────────────────
  fillText(text: string, x: number, y: number) { this._ctx.fillText(text, x, y) }
  measureText(text: string) { return this._ctx.measureText(text) }
  /** Canvas2d 原生支持 middle 基线，无需额外补偿。 */
  textMiddleYOffset(): number { return 0 }

  // ─── 路径 ──────────────────────────────────────────────────────────────────
  beginPath() { this._ctx.beginPath() }
  closePath() { this._ctx.closePath() }
  moveTo(x: number, y: number) { this._ctx.moveTo(x, y) }
  lineTo(x: number, y: number) { this._ctx.lineTo(x, y) }
  arc(x: number, y: number, r: number, s: number, e: number, ccw?: boolean) {
    this._ctx.arc(x, y, r, s, e, ccw)
  }
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number) {
    this._ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y)
  }
  rect(x: number, y: number, w: number, h: number) { this._ctx.rect(x, y, w, h) }
  stroke() { this._ctx.stroke() }
  fill() { this._ctx.fill() }
  clip() { this._ctx.clip() }

  // ─── 状态栈与变换 ────────────────────────────────────────────────────────────
  save() { this._ctx.save() }
  restore() { this._ctx.restore() }
  translate(x: number, y: number) { this._ctx.translate(x, y) }
  scale(x: number, y: number) { this._ctx.scale(x, y) }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number) {
    this._ctx.setTransform(a, b, c, d, e, f)
  }
  setLineDash(segments: number[]) { this._ctx.setLineDash(segments) }
  setLineCap(cap: 'butt' | 'round' | 'square') { this._ctx.lineCap = cap }
  setLineJoin(join: 'miter' | 'round' | 'bevel') { this._ctx.lineJoin = join }

  // ─── 图像 ──────────────────────────────────────────────────────────────────
  drawImage(image: any, ...args: number[]) { (this._ctx.drawImage as any)(image, ...args) }

  // ─── 样式设置（属性赋值形式）────────────────────────────────────────────────
  setFillStyle(color: string) { this._ctx.fillStyle = color }
  setStrokeStyle(color: string) { this._ctx.strokeStyle = color }
  setLineWidth(width: number) { this._ctx.lineWidth = width }
  setFontSize(size: number) { this._ctx.font = `${size}px sans-serif` }
  setTextAlign(align: 'left' | 'center' | 'right') { this._ctx.textAlign = align }
  setTextBaseline(baseline: 'top' | 'middle' | 'bottom' | 'alphabetic' | 'hanging') {
    this._ctx.textBaseline = baseline
  }
  setGlobalAlpha(alpha: number) { this._ctx.globalAlpha = alpha }
  setShadow(offsetX: number, offsetY: number, blur: number, color: string) {
    this._ctx.shadowOffsetX = offsetX
    this._ctx.shadowOffsetY = offsetY
    this._ctx.shadowBlur = blur
    this._ctx.shadowColor = color
  }

  // ─── 提交 ──────────────────────────────────────────────────────────────────
  /** type="2d" 指令即时生效，callback 同步调用。 */
  commit(callback?: () => void) { callback?.() }
}
