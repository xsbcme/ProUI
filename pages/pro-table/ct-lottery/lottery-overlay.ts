/**
 * lottery-overlay.ts
 * 双区数字走势图 Overlay 绘制工具函数
 */
import type { OverlayDrawPayload } from '@/uni_modules/pro-table'
import type { LottoRow } from './lottery-types'

// ─────────────────────────────────────────────────────────────────────────────
// 频次热力（固定顶行）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 在固定顶行绘制号码出现频次的热力背景 + 数字。
 * 频次越高，橙红色越深；超过 70% 最大频次时文字改为白色。
 */
export function drawFreqHeat(
  payload: OverlayDrawPayload,
  freqMap: Record<string, number>,
  prefix: string,
  max: number,
) {
  const { getColIndexByKey, drawCellBg, drawCellText } = payload
  const maxFreq = Math.max(...Object.values(freqMap))
  if (maxFreq === 0) return
  for (let n = 1; n <= max; n++) {
    const key = `${prefix}${n}`
    const freq = freqMap[key] ?? 0
    if (freq === 0) continue
    const colIdx = getColIndexByKey(key)
    if (colIdx < 0) continue
    const alpha = (freq / maxFreq) * 0.7
    drawCellBg(colIdx, 0, `rgba(255,112,67,${alpha.toFixed(2)})`)
    drawCellText(colIdx, 0, String(freq), {
      color: freq >= maxFreq * 0.7 ? '#fff' : '#bf360c',
      fontSize: 9,
    })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 走势区（经典彩票连线走势图）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 走势图，三遍渲染：
 *
 *   1. 区间渐变背景：对每段空白（上次命中 → 下次命中之间的格子），按
 *      progress = (rowIdx - lastHit) / (nextHit - lastHit) 计算透明度，
 *      越靠近下一次命中颜色越深（引力晕），不遮挡任何文字。
 *   2. 遗漏期数文字（灰色小字，miss >= minMissLabel 才显示）绘于背景上方。
 *   3. 命中彩球（覆盖在最上层）。
 *
 * @param hitFields    命中字段列表，已升序，如 ['f1','f2','f3','f4','f5']
 * @param prefix       走势列 key 前缀，如 'ft_'
 * @param max          号码上限，如 35
 * @param ballColor    彩球填充色（同色系用于渐变背景）
 * @param minMissLabel 遗漏期数 ≥ 此值才显示数字，默认 5
 */
export function drawTrendZone(
  payload: OverlayDrawPayload,
  rows: LottoRow[],
  hitFields: string[],
  prefix: string,
  max: number,
  ballColor: string,
  minMissLabel = 5,
) {
  const { getColIndexByKey, getCellCenter, getCellRadius, getCellRect,
    drawCircle, drawRect, drawCellText, visibleRowRange, isColVisible } = payload

  const visStart = visibleRowRange.start
  const visEnd = visibleRowRange.end

  // 预缓存列索引（避免循环内重复 getColIndexByKey + 字符串拼接，O(max) 查一次）
  const colIndices = Array.from({ length: max }, (_, i) => getColIndexByKey(`${prefix}${i + 1}`))

  // 预计算每个号码的命中行索引列表（全量，用于计算区间 & 遗漏；绘制阶段限制可见范围）
  const hitRows = new Array<number[]>(max + 1).fill(null as any).map(() => [] as number[])
  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const row = rows[rowIdx]
    for (const f of hitFields) {
      const n = row[f] as number
      if (n > 0 && n <= max) hitRows[n].push(rowIdx)
    }
  }

  // ─── Pass 1：区间渐变背景（不遮挡文字，绘在最底层）────────────────────────
  for (let n = 1; n <= max; n++) {
    const colIdx = colIndices[n - 1]
    if (colIdx < 0) continue
    if (!isColVisible(colIdx)) continue  // 列不在视口内，跳过整列 JS 计算
    const hits = hitRows[n]
    const segments: Array<[number, number]> = []
    const sentinels = [-1, ...hits, rows.length]
    for (let i = 0; i < sentinels.length - 1; i++)
      segments.push([sentinels[i], sentinels[i + 1]])

    for (const [prevHit, nextHit] of segments) {
      const gapLen = nextHit - prevHit - 1
      if (gapLen <= 0) continue
      // 仅在可见行范围内绘制，跳过不可见区间
      const drawStart = Math.max(prevHit + 1, visStart)
      const drawEnd = Math.min(nextHit - 1, visEnd)
      for (let rowIdx = drawStart; rowIdx <= drawEnd; rowIdx++) {
        const progress = (rowIdx - prevHit) / (nextHit - prevHit)
        const alpha = 0.03 + Math.pow(progress, 1.6) * 0.19
        const { x, y, w, h } = getCellRect(colIdx, rowIdx)
        drawRect(x + 1, y, w - 2, h, ballColor, alpha)
      }
    }
  }

  // ─── Pass 2：遗漏数字（绘于渐变背景之上）────────────────────────────────────
  // 先从头扫描到 visStart-1 仅更新 lastSeen 状态，不绘制
  const lastSeen = new Array<number>(max + 1).fill(-1)
  for (let rowIdx = 0; rowIdx < visStart; rowIdx++) {
    const row = rows[rowIdx]
    for (const f of hitFields) { const v = row[f] as number; if (v > 0 && v <= max) lastSeen[v] = rowIdx }
  }
  // 仅在可见范围内绘制
  for (let rowIdx = visStart; rowIdx <= Math.min(visEnd, rows.length - 1); rowIdx++) {
    const row = rows[rowIdx]
    const hitSet = new Set<number>()
    for (const f of hitFields) { const v = row[f] as number; if (v > 0) hitSet.add(v) }
    for (let n = 1; n <= max; n++) {
      const colIdx = colIndices[n - 1]
      if (colIdx < 0) continue
      // 列不可见时跳过 miss 计算（lastSeen 由 hitSet 维护，与此无关，不受影响）
      if (!hitSet.has(n) && isColVisible(colIdx)) {
        const miss = lastSeen[n] === -1 ? rowIdx + 1 : rowIdx - lastSeen[n]
        if (miss >= minMissLabel)
          drawCellText(colIdx, rowIdx, String(miss), { color: '#aaa', fontSize: 9 })
      }
    }
    for (const n of hitSet) if (n > 0 && n <= max) lastSeen[n] = rowIdx
  }

  // ─── Pass 3：命中彩球（最上层，仅可见行）───────────────────────────────────
  for (let rowIdx = visStart; rowIdx <= Math.min(visEnd, rows.length - 1); rowIdx++) {
    const row = rows[rowIdx]
    for (const f of hitFields) {
      const num = row[f] as number
      if (!num || num <= 0) continue
      const colIdx = colIndices[num - 1]
      if (colIdx < 0) continue
      const { x, y } = getCellCenter(colIdx, rowIdx)
      drawCircle(x, y, getCellRadius(colIdx), ballColor, { text: String(num), textColor: '#fff' })
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 和值趋势折线图
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 在和值列内绘制水平移动的趋势折线：
 *   - 点的 x 坐标 = 按 (value - minVal)/(maxVal - minVal) 映射到列宽范围内
 *   - 点的 y 坐标 = 单元格下部（60% 高度处），上部留给数字文字
 *   - 平滑曲线连接所有点，展现和值随期数的涨落走势
 *
 * 调用方需将对应列的 render 设为 () => {} 以免文字被重复渲染。
 *
 * @param sumKey  和值字段名，如 'fSum'
 * @param color   颜色（点、线、文字统一色）
 * @param minVal  数据最小值（用于归一化）
 * @param maxVal  数据最大值
 */
export function drawSumTrend(
  payload: OverlayDrawPayload,
  rows: LottoRow[],
  sumKey: string,
  color: string,
  minVal: number,
  maxVal: number,
) {
  const { getColIndexByKey, getCellRect, drawText, drawCircle, drawSmoothLine, visibleRowRange } = payload
  const colIdx = getColIndexByKey(sumKey)
  if (colIdx < 0) return

  const PAD = 5
  const range = maxVal - minVal || 1
  const pts: { x: number; y: number }[] = []

  const visStart = visibleRowRange.start
  const visEnd = visibleRowRange.end

  // 全量扫描构建折线点集（drawSmoothLine 内部会自动按 Y 轴裁剪到可见窗口，
  // 无需在此手动限制范围——库层保证 bezierCurveTo 命令只发可见行段）
  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const val = rows[rowIdx][sumKey] as number
    if (!val && val !== 0) continue
    const { x, y, w, h } = getCellRect(colIdx, rowIdx)
    const ratio = Math.max(0, Math.min(1, (val - minVal) / range))
    const dotX = x + PAD + ratio * (w - PAD * 2)
    const dotY = y + h * 0.72
    pts.push({ x: dotX, y: dotY })
    // 仅在可见范围内绘制文字（底层 drawText 亦有 Y 轴保护，双重保障）
    if (rowIdx >= visStart && rowIdx <= visEnd) {
      drawText(String(val), x + w / 2, y + h * 0.28, {
        align: 'center', baseline: 'middle', color, fontSize: 10,
      })
    }
  }

  if (pts.length >= 2) drawSmoothLine(pts, color, 1.5)
  // 仅绘制可见行的数据点
  for (let rowIdx = visStart; rowIdx <= Math.min(visEnd, rows.length - 1); rowIdx++) {
    const val = rows[rowIdx][sumKey] as number
    if (!val && val !== 0) continue
    const { x, y, w, h } = getCellRect(colIdx, rowIdx)
    const ratio = Math.max(0, Math.min(1, (val - minVal) / range))
    const dotX = x + PAD + ratio * (w - PAD * 2)
    const dotY = y + h * 0.72
    drawCircle(dotX, dotY, 3, color)
  }
}
