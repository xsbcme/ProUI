/**
 * lottery-types.ts
 * 双区数字走势图共享数据类型 + 原始历史数据生成
 */

export interface LottoRow {
  issue: string
  f1: number; f2: number; f3: number; f4: number; f5: number
  b1: number; b2: number
  fSum: number
  bSum: number
  [key: string]: any
}

function pickNumbers(max: number, count: number): number[] {
  const pool = Array.from({ length: max }, (_, i) => i + 1)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count).sort((a, b) => a - b)
}

export const HISTORY_COUNT = 50

// 前区大小分界：≥ 18 为大；后区大小分界：≥ 7 为大
export const FRONT_BIG = 18
export const BACK_BIG  = 7
export const FRONT_MAX = 35
export const BACK_MAX  = 12

/** 随机生成 50 期历史开奖数据（模拟数据，每次刷新页面重新生成） */
export const rawHistory: LottoRow[] = Array.from({ length: HISTORY_COUNT }, (_, i) => {
  const issue = `2025${String(i + 1).padStart(3, '0')}`
  const front = pickNumbers(35, 5)
  const back  = pickNumbers(12, 2)
  return {
    issue,
    f1: front[0], f2: front[1], f3: front[2], f4: front[3], f5: front[4],
    b1: back[0],  b2: back[1],
    fSum: front.reduce((s, v) => s + v, 0),
    bSum: back.reduce((s, v) => s + v, 0),
  }
})

// ─── 每期衍生统计 ─────────────────────────────────────────────────────────────

export interface RowStats {
  /** 前区奇数个数 */  fOdd: number
  /** 前区偶数个数 */  fEven: number
  /** 前区大数个数（≥18） */  fBig: number
  /** 前区小数个数（<18） */  fSmall: number
  /** 前区一区（1-12）个数 */  fZ1: number
  /** 前区二区（13-24）个数 */ fZ2: number
  /** 前区三区（25-35）个数 */ fZ3: number
  /** 前区跨度（最大-最小） */ fSpan: number
  /** 前区AC值（复杂度指标） */ fAC: number
  /** 后区奇数个数 */  bOdd: number
  /** 后区偶数个数 */  bEven: number
  /** 后区大数（≥7） */  bBig: number
  /** 后区小数（<7） */  bSmall: number
  /** 后区跨度 */  bSpan: number
  /** 后区奇偶组合 0=奇奇 1=奇偶 2=偶偶 */ bOddCombo: 0 | 1 | 2
  /** 后区大小组合 0=双小 1=大小 2=双大 */ bSizeCombo: 0 | 1 | 2
  /** 后区和值区间 0=小(3-9) 1=中(10-16) 2=大(17-23) */ bSumZone: 0 | 1 | 2
}

function calcAC(nums: number[]): number {
  const diffs = new Set<number>()
  for (let i = 0; i < nums.length; i++)
    for (let j = i + 1; j < nums.length; j++)
      diffs.add(Math.abs(nums[i] - nums[j]))
  return diffs.size - (nums.length - 1)
}

export const rowStatsList: RowStats[] = rawHistory.map(r => {
  const f = [r.f1, r.f2, r.f3, r.f4, r.f5]
  const b = [r.b1, r.b2]
  const bOdd = b.filter(v => v % 2 === 1).length
  const bBig = b.filter(v => v >= BACK_BIG).length
  return {
    fOdd:   f.filter(v => v % 2 === 1).length,
    fEven:  f.filter(v => v % 2 === 0).length,
    fBig:   f.filter(v => v >= FRONT_BIG).length,
    fSmall: f.filter(v => v < FRONT_BIG).length,
    fZ1:    f.filter(v => v <= 12).length,
    fZ2:    f.filter(v => v >= 13 && v <= 24).length,
    fZ3:    f.filter(v => v >= 25).length,
    fSpan:  f[4] - f[0],
    fAC:    calcAC(f),
    bOdd,
    bEven:  2 - bOdd,
    bBig,
    bSmall: 2 - bBig,
    bSpan:  b[1] - b[0],
    bOddCombo:  (bOdd === 2 ? 0 : bOdd === 1 ? 1 : 2) as 0 | 1 | 2,
    bSizeCombo: bBig as 0 | 1 | 2,
    bSumZone:   (r.bSum <= 9 ? 0 : r.bSum <= 16 ? 1 : 2) as 0 | 1 | 2,
  }
})

// ─── 遗漏统计（全局，每个号码在整段历史中的遗漏情况） ───────────────────────

export interface MissStat {
  num: number
  /** 当前连续遗漏期数 */
  current: number
  /** 历史最大遗漏期数 */
  maxMiss: number
  /** 出现次数 */
  count: number
  /** 平均间隔（期数 / 出现次数） */
  avgInterval: number
}

function buildMissStats(
  nums: number[],
  getHit: (row: LottoRow, n: number) => boolean,
): MissStat[] {
  return nums.map(n => {
    let current = 0, maxMiss = 0, count = 0, streak = 0
    for (let i = 0; i < rawHistory.length; i++) {
      if (getHit(rawHistory[i], n)) {
        if (streak > maxMiss) maxMiss = streak
        streak = 0
        count++
      } else {
        streak++
      }
    }
    current = streak
    if (streak > maxMiss) maxMiss = streak
    return { num: n, current, maxMiss, count, avgInterval: count > 0 ? +(HISTORY_COUNT / count).toFixed(1) : HISTORY_COUNT }
  })
}

export const frontMissStats: MissStat[] = buildMissStats(
  Array.from({ length: FRONT_MAX }, (_, i) => i + 1),
  (row, n) => row.f1 === n || row.f2 === n || row.f3 === n || row.f4 === n || row.f5 === n,
)

export const backMissStats: MissStat[] = buildMissStats(
  Array.from({ length: BACK_MAX }, (_, i) => i + 1),
  (row, n) => row.b1 === n || row.b2 === n,
)
