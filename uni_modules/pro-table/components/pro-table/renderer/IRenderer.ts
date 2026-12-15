/**
 * IRenderer — 与平台无关的即时模式 2D 绘图接口。
 *
 * 实现类：
 *   Canvas2dRenderer   — type="2d" 新 API（H5 / 小程序新版）
 *   UniLegacyRenderer  — uni.createCanvasContext 旧 API（低版本小程序兜底）
 *   MockRenderer       — 单元测试用（记录调用，不真正绘制）
 *
 * 上层（LayerManager、各 Layer）只依赖此接口，不感知任何平台细节。
 */
export interface IRenderer {

  // ─── 1. 矩形 ─────────────────────────────────────────────────────────────────
  clearRect(x: number, y: number, w: number, h: number): void
  fillRect(x: number, y: number, w: number, h: number): void
  strokeRect(x: number, y: number, w: number, h: number): void

  // ─── 2. 文字 ─────────────────────────────────────────────────────────────────
  fillText(text: string, x: number, y: number): void
  /**
   * 估算文字像素宽度。
   * 旧 API 无原生支持时由实现类用每字符 CJK≈fontSize、ASCII≈fontSize*0.6 近似。
   */
  measureText(text: string): { width: number }

  /**
   * 当 textBaseline='middle' 时，fillText(text, x, y) 实际向下额外偏移的像素量。
   * Canvas2dRenderer 原生支持 middle 基线，返回 0。
   * UniLegacyRenderer 需手动补偿，返回 fontSize × 0.35。
   * 调用方用此值将下划线等后续图形坐标对齐到文字真实位置。
   */
  textMiddleYOffset(): number

  // ─── 3. 路径 ─────────────────────────────────────────────────────────────────
  beginPath(): void
  closePath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  arc(x: number, y: number, r: number, startAngle: number, endAngle: number, ccw?: boolean): void
  /**
   * 三次贝塞尔曲线。
   * 可与 {@link moveTo} 配合实现 Catmull-Rom 平滑折线。
   * 旧版小程序 canvas 已支持；部分超低版本使用可选链安全降级。
   */
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void
  rect(x: number, y: number, w: number, h: number): void
  stroke(): void
  fill(): void
  clip(): void

  // ─── 4. 状态栈与坐标变换 ──────────────────────────────────────────────────────
  save(): void
  restore(): void
  translate(x: number, y: number): void
  scale(x: number, y: number): void
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void
  setLineDash(segments: number[]): void
  /**
   * 设置线段端点样式。
   * - 'butt'  — 平头（默认）
   * - 'round' — 圆头（趋势折线推荐，视觉更柔和）
   * - 'square'— 方头
   * 旧版小程序通过 setLineCap 方法设置；部分超低版本使用可选链安全降级。
   */
  setLineCap(cap: 'butt' | 'round' | 'square'): void
  /**
   * 设置线段拐角样式。
   * - 'miter' — 尖角（默认）
   * - 'round' — 圆角（折线连接处推荐）
   * - 'bevel' — 斜切
   * 旧版小程序通过 setLineJoin 方法设置；部分超低版本使用可选链安全降级。
   */
  setLineJoin(join: 'miter' | 'round' | 'bevel'): void

  // ─── 5. 图像 ─────────────────────────────────────────────────────────────────
  drawImage(image: any, ...args: number[]): void

  // ─── 6. 样式设置 ─────────────────────────────────────────────────────────────
  // 统一使用 setter 形式：
  //   Canvas2dRenderer 内部转为属性赋值（ctx.fillStyle = color）
  //   UniLegacyRenderer 直接转发同名方法（ctx.setFillStyle(color)）
  setFillStyle(color: string): void
  setStrokeStyle(color: string): void
  setLineWidth(width: number): void
  setFontSize(size: number): void
  setTextAlign(align: 'left' | 'center' | 'right'): void
  setTextBaseline(baseline: 'top' | 'middle' | 'bottom' | 'alphabetic' | 'hanging'): void
  setGlobalAlpha(alpha: number): void
  setShadow(offsetX: number, offsetY: number, blur: number, color: string): void

  // ─── 7. 提交 ────────────────────────────────────────────────────────────────
  /**
   * 提交本帧绘制指令。
   *   Canvas2dRenderer：同步 noop，指令已即时生效，callback 立即调用。
   *   UniLegacyRenderer：调用 ctx.draw(false, callback)，异步回调。
   */
  commit(callback?: () => void): void
}
