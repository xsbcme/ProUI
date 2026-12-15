import type { IRenderer } from './IRenderer'

/**
 * UniLegacyRenderer
 * 基于 uni.createCanvasContext 旧 API 的 IRenderer 实现。
 * 适用于不支持 type="2d" 新 canvas 的低版本小程序。
 *
 * 差异点：
 *   1. 样式通过 set* 方法设置（setFillStyle / setStrokeStyle 等），而非属性赋值。
 *   2. 指令不即时生效，需调用 commit() → ctx.draw(false, cb) 异步提交。
 *   3. 无原生 measureText，由内部用"字号 × 0.6 × 字符数"近似估算。
 *   4. setTransform / setLineDash 部分平台不支持，使用可选链安全降级。
 *   5. DPR 由旧 API 隐式处理，始终返回 { x: 1, y: 1 }。
 */
export class UniLegacyRenderer implements IRenderer {
  private readonly _ctx: any

  /** 当前字号（px），用于 measureText 近似估算，随 setFontSize 同步更新 */
  private _fontSize = 14

  /**
   * 当前文字基线模式，用于 fillText Y 轴补偿。
   * WeChat 旧版 canvas API 的 setTextBaseline('middle') 在部分 Android 设备上不生效
   * （实际渲染为 alphabetic），导致文字偏上；此处统一用偏移量手动模拟。
   */
  private _textBaseline = 'alphabetic'

  /**
   * JSBridge 样式缓存：记录上次实际发送给旧 API 的值，值相同时跳过 JSBridge 调用。
   *
   * 背景：uni.createCanvasContext 的每条指令都是一次 JSBridge IPC 消息，
   * 一帧内 150 个单元格 × 4 次 set* 调用 ≈ 600 次 JSBridge 调用，
   * 通过缓存可将重复调用降至接近 0，大幅缩短 ctx.draw() 时间（约 20–40ms/帧）。
   *
   * null 表示"从未发送"，保证第一次调用一定穿透到旧 API。
   */
  private _lastFillStyle:    string | null = null
  private _lastStrokeStyle:  string | null = null
  private _lastLineWidth:    number | null = null
  private _lastTextAlign:    string | null = null
  /** 已发送到旧 API 的字号（区别于 _fontSize，后者随 setFontSize 立即更新供 measureText 使用） */
  private _lastFontSize:     number | null = null
  /** 已发送到旧 API 的 baseline（'middle' 从不发送，固不需单独记录） */
  private _lastSentBaseline: string | null = null

  /**
   * 与 save()/restore() 对应的样式缓存镜像栈。
   * 旧 API 的 save()/restore() 会恢复绘图状态；JS 侧缓存必须同步跟踪，
   * 否则 restore() 后画布状态与缓存不一致，导致后续相同值误判为"已发送"而跳过。
   */
  private _styleStack: Array<{
    fillStyle:    string | null
    strokeStyle:  string | null
    lineWidth:    number | null
    textAlign:    string | null
    fontSize:     number | null
    sentBaseline: string | null
    appFontSize:  number
    appBaseline:  string
  }> = []

  constructor(ctx: any) {
    this._ctx = ctx
  }

  // ─── 矩形 ──────────────────────────────────────────────────────────────────
  clearRect(x: number, y: number, w: number, h: number) { this._ctx.clearRect(x, y, w, h) }
  fillRect(x: number, y: number, w: number, h: number) { this._ctx.fillRect(x, y, w, h) }
  strokeRect(x: number, y: number, w: number, h: number) { this._ctx.strokeRect(x, y, w, h) }

  // ─── 文字 ──────────────────────────────────────────────────────────────────
  fillText(text: string, x: number, y: number) {
    if (this._textBaseline === 'middle') {
      // 旧 API 的 'middle' 基线在部分 Android 机型上等同于 alphabetic（基线在 Y 处）。
      // 不依赖旧 API，改为直接让基线落在 Y + ascent，使文字视觉中心对齐 Y。
      // 补偿量 ≈ 0.35 × fontSize（典型无衬线字体字形高度约 0.7em，视觉中心 ≈ baseline + 0.35em）。
      this._ctx.fillText(text, x, y + this._fontSize * 0.35)
    } else {
      this._ctx.fillText(text, x, y)
    }
  }
  /**
   * 旧 API 无 measureText，按字符类型分别估算：
   *   CJK（中日韩）字符 ≈ fontSize（全角方块）
   *   其余字符（ASCII、数字等）≈ fontSize × 0.6
   */
  measureText(text: string) {
    let w = 0
    for (const ch of text) {
      const code = ch.charCodeAt(0)
      const isCJK =
        (code >= 0x4e00 && code <= 0x9fff) ||
        (code >= 0x3400 && code <= 0x4dbf) ||
        (code >= 0xff00 && code <= 0xffef) ||
        (code >= 0x3000 && code <= 0x303f)
      w += isCJK ? this._fontSize : this._fontSize * 0.6
    }
    return { width: w }
  }

  /**
   * fillText 在 textBaseline='middle' 时实际向下偏移 fontSize×0.35（弥补旧 API 不支持 middle 基线）。
   * 调用方需将下划线等路径坐标同步加上此偏移量，以对齐文字真实渲染位置。
   */
  textMiddleYOffset(): number {
    return this._textBaseline === 'middle' ? this._fontSize * 0.35 : 0
  }

  // ─── 路径 ──────────────────────────────────────────────────────────────────
  beginPath() { this._ctx.beginPath() }
  closePath() { this._ctx.closePath() }
  moveTo(x: number, y: number) { this._ctx.moveTo(x, y) }
  lineTo(x: number, y: number) { this._ctx.lineTo(x, y) }
  arc(x: number, y: number, r: number, s: number, e: number, ccw?: boolean) {
    this._ctx.arc(x, y, r, s, e, ccw)
  }
  /** 旧 API 已支持；部分超低版本使用可选链安全降级。 */
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number) {
    this._ctx.bezierCurveTo?.(cp1x, cp1y, cp2x, cp2y, x, y)
  }
  rect(x: number, y: number, w: number, h: number) { this._ctx.rect(x, y, w, h) }
  stroke() { this._ctx.stroke() }
  fill() { this._ctx.fill() }
  clip() { this._ctx.clip() }

  // ─── 状态栈与变换 ────────────────────────────────────────────────────────────
  save() {
    this._styleStack.push({
      fillStyle:    this._lastFillStyle,
      strokeStyle:  this._lastStrokeStyle,
      lineWidth:    this._lastLineWidth,
      textAlign:    this._lastTextAlign,
      fontSize:     this._lastFontSize,
      sentBaseline: this._lastSentBaseline,
      appFontSize:  this._fontSize,
      appBaseline:  this._textBaseline,
    })
    this._ctx.save()
  }
  restore() {
    const s = this._styleStack.pop()
    if (s) {
      this._lastFillStyle    = s.fillStyle
      this._lastStrokeStyle  = s.strokeStyle
      this._lastLineWidth    = s.lineWidth
      this._lastTextAlign    = s.textAlign
      this._lastFontSize     = s.fontSize
      this._lastSentBaseline = s.sentBaseline
      this._fontSize    = s.appFontSize
      this._textBaseline = s.appBaseline
    } else {
      // 栈下溢（外部意外多次 restore）：清空缓存，强制下次调用穿透到旧 API
      this._lastFillStyle = this._lastStrokeStyle = this._lastTextAlign = this._lastSentBaseline = null
      this._lastLineWidth = this._lastFontSize = null
    }
    this._ctx.restore()
  }
  translate(x: number, y: number) { this._ctx.translate(x, y) }
  scale(x: number, y: number) { this._ctx.scale(x, y) }
  /** 旧 API 部分平台不支持 setTransform，使用可选链安全降级。 */
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number) {
    this._ctx.setTransform?.(a, b, c, d, e, f)
  }
  /** 旧 API 部分平台不支持 setLineDash，使用可选链安全降级。 */
  setLineDash(segments: number[]) { this._ctx.setLineDash?.(segments) }
  /** 旧 API 通过 setLineCap 方法设置；部分超低版本使用可选链安全降级。 */
  setLineCap(cap: 'butt' | 'round' | 'square') { this._ctx.setLineCap?.(cap) }
  /** 旧 API 通过 setLineJoin 方法设置；部分超低版本使用可选链安全降级。 */
  setLineJoin(join: 'miter' | 'round' | 'bevel') { this._ctx.setLineJoin?.(join) }

  // ─── 图像 ──────────────────────────────────────────────────────────────────
  drawImage(image: any, ...args: number[]) { this._ctx.drawImage(image, ...args) }

  // ─── 颜色归一化 ──────────────────────────────────────────────────────────────
  /**
   * 旧版 canvas API 不支持 CSS4 的 #RRGGBBAA（9 位 hex）格式，遇到时自动转为 rgba()。
   * 其余格式（#RGB / #RRGGBB / rgb() / rgba() / 颜色名）直接透传。
   */
  private _normalizeColor(color: string): string {
    if (color.length === 9 && color[0] === '#') {
      const r = parseInt(color.slice(1, 3), 16)
      const g = parseInt(color.slice(3, 5), 16)
      const b = parseInt(color.slice(5, 7), 16)
      const a = (parseInt(color.slice(7, 9), 16) / 255).toFixed(3)
      return `rgba(${r},${g},${b},${a})`
    }
    return color
  }

  // ─── 样式设置（方法调用形式，含 JSBridge 调用去重缓存）────────────────────────
  setFillStyle(color: string) {
    const c = this._normalizeColor(color)
    if (this._lastFillStyle === c) return
    this._lastFillStyle = c
    this._ctx.setFillStyle(c)
  }
  setStrokeStyle(color: string) {
    const c = this._normalizeColor(color)
    if (this._lastStrokeStyle === c) return
    this._lastStrokeStyle = c
    this._ctx.setStrokeStyle(c)
  }
  setLineWidth(width: number) {
    if (this._lastLineWidth === width) return
    this._lastLineWidth = width
    this._ctx.setLineWidth(width)
  }
  setFontSize(size: number) {
    this._fontSize = size          // 始终同步，measureText / textMiddleYOffset 依赖
    if (this._lastFontSize === size) return
    this._lastFontSize = size
    this._ctx.setFontSize(size)
    // Match Canvas2D typography when the legacy context supports CSS font.
    if ('font' in this._ctx) this._ctx.font = `${size}px sans-serif`
  }
  setTextAlign(align: 'left' | 'center' | 'right') {
    if (this._lastTextAlign === align) return
    this._lastTextAlign = align
    this._ctx.setTextAlign(align)
  }
  setTextBaseline(baseline: 'top' | 'middle' | 'bottom' | 'alphabetic' | 'hanging') {
    this._textBaseline = baseline  // 始终同步，fillText 补偿依赖
    if (baseline === 'middle') return  // 'middle' 不发送旧 API（用偏移量模拟），无需缓存
    if (this._lastSentBaseline === baseline) return
    this._lastSentBaseline = baseline
    this._ctx.setTextBaseline(baseline)
  }
  setGlobalAlpha(alpha: number) { this._ctx.setGlobalAlpha?.(alpha) }
  setShadow(offsetX: number, offsetY: number, blur: number, color: string) {
    this._ctx.setShadow?.(offsetX, offsetY, blur, color)
  }

  // ─── 提交 ──────────────────────────────────────────────────────────────────
  /** 旧 API 异步提交：ctx.draw(false, callback)。 */
  commit(callback?: () => void) { this._ctx.draw(false, callback) }
}
