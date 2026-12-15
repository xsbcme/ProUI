/**
 * hooks/usePagination.ts
 * 客户端分页逻辑。
 *
 * 职责：
 * - 接收全量数据数组，根据 current/pageSize 计算当前页切片
 * - 提供 goTo / nextPage / prevPage / setPageSize 操作
 * - 在 isPagination=false 时直接透传数据（不截断）
 */
import { ref, computed, watch, type Ref, type ComputedRef } from 'vue'
import type { PaginationConfig, RowData } from '../types'

export interface UsePaginationReturn<T extends RowData> {
  /** 当前页的数据切片 */
  pagedData: ComputedRef<T[]>
  /** 当前页码（1 起始） */
  currentPage: Ref<number>
  /** 当前每页条数 */
  pageSize: Ref<number>
  /** 数据总条数 */
  total: ComputedRef<number>
  /** 总页数 */
  pageCount: ComputedRef<number>
  /** 跳转到指定页 */
  goTo: (page: number) => void
  /** 上一页 */
  prevPage: () => void
  /** 下一页 */
  nextPage: () => void
  /** 修改每页条数（同时重置到第 1 页） */
  setPageSize: (size: number) => void
  /** 是否是首页 */
  isFirstPage: ComputedRef<boolean>
  /** 是否是末页 */
  isLastPage: ComputedRef<boolean>
}

export function usePagination<T extends RowData>(
  getData: () => T[],
  getPagination: () => PaginationConfig | undefined,
  onPageChange?: (page: number, pageSize: number) => void,
): UsePaginationReturn<T> {
  const currentPage = ref(1)
  const pageSize = ref(getPagination()?.pageSize ?? 20)

  // 初始化时同步外部传入的 current/pageSize
  watch(
    () => getPagination(),
    (cfg) => {
      if (!cfg) return
      if (cfg.pageSize && cfg.pageSize !== pageSize.value) pageSize.value = cfg.pageSize
      if (cfg.current && cfg.current !== currentPage.value) {
        // 夹紧到合法范围（依赖已更新的 pageCount computed）
        currentPage.value = Math.max(1, Math.min(pageCount.value, cfg.current))
      }
    },
    { immediate: true },
  )

  const total = computed(() => {
    const cfg = getPagination()
    // server-side pagination 时使用外部 total；否则用本地数据长度
    if (cfg?.total !== undefined) return cfg.total
    return getData().length
  })

  const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))

  // 总条数减少（如数据被删除）导致最大页码变小时，自动将当前页够夹紧到合法范围
  watch(pageCount, (count) => {
    if (currentPage.value > count) {
      currentPage.value = count
      onPageChange?.(count, pageSize.value)
    }
  })

  const isFirstPage = computed(() => currentPage.value <= 1)
  const isLastPage = computed(() => currentPage.value >= pageCount.value)

  const pagedData = computed<T[]>(() => {
    if (!getPagination()) return getData()
    const data = getData()
    // 本地分页：切片
    const start = (currentPage.value - 1) * pageSize.value
    const end = start + pageSize.value
    return data.slice(start, end)
  })

  function goTo(page: number) {
    const p = Math.max(1, Math.min(pageCount.value, page))
    if (p === currentPage.value) return
    currentPage.value = p
    onPageChange?.(p, pageSize.value)
  }

  function prevPage() { goTo(currentPage.value - 1) }
  function nextPage() { goTo(currentPage.value + 1) }

  function setPageSize(size: number) {
    pageSize.value = size
    currentPage.value = 1
    onPageChange?.(1, size)
  }

  return {
    pagedData, currentPage, pageSize, total, pageCount,
    goTo, prevPage, nextPage, setPageSize,
    isFirstPage, isLastPage,
  }
}
