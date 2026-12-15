/**
 * hooks/useTreeData.ts
 * 树形数据展平 & 展开/折叠状态管理。
 *
 * 职责：
 * - 将嵌套 children 的树形数据递归展平为可见行数组
 * - 为每行注入 __level__ / __expanded__ / __hasChildren__ / __isLeaf__ 元数据
 * - 维护 expandedKeys 响应式集合，提供 toggle / expandAll / collapseAll
 * - 不改变原始数据对象，仅追加 RowMeta 字段
 */
import { ref, computed, watch, shallowRef, type Ref, type ComputedRef } from 'vue'
import type { RowData, TreeConfig } from '../types'

export interface UseTreeDataReturn<T extends RowData> {
  /** 展平后的可见行（未展开的子行已被过滤），供下游 useSort / useLayoutManager 使用 */
  flatData: Ref<T[]>
  /** 当前展开的行 key 集合 */
  expandedKeys: Ref<Set<string | number>>
  /** 切换某行展开/折叠 */
  toggleExpand: (rowKey: string | number) => void
  /** 全部展开 */
  expandAll: () => void
  /** 全部折叠 */
  collapseAll: () => void
  /** 是否处于树形模式 */
  isTreeMode: ComputedRef<boolean>
  /** 树形列的 colKey（绘制缩进+图标的列） */
  treeColumnKey: ComputedRef<string>
  /** 每级缩进量（px） */
  indent: ComputedRef<number>
  /** 行唯一标识字段名 */
  rowKeyField: ComputedRef<string>
  /** 子节点字段名 */
  childrenField: ComputedRef<string>
}

export function useTreeData<T extends RowData>(
  getData: () => T[],
  getTreeConfig: () => TreeConfig | undefined,
  getFirstLeafColKey: () => string,
  onDataChange?: () => void,
): UseTreeDataReturn<T> {
  const expandedKeys = ref<Set<string | number>>(new Set())
  /** 每次 lazy 加载完成后自增，触发 flatData 全量重算 */
  const _treeVersion = ref(0)
  /** lazy 模式下已加载过子节点的行 key 集合 */
  const _loadedKeys = new Set<string | number>()
  let _initialized = false
  /**
   * toggleExpand 内部做增量更新时置 true，跳过 expandedKeys watcher 触发的全量重算；
   * 外部直接修改 expandedKeys（如 v-model）时仍会全量重算。
   */
  let _skipFlatWatch = false

  const isTreeMode = computed(() => {
    const cfg = getTreeConfig()
    if (!cfg) return false
    // lazy 模式只要配置了 loadChildren 即为树形模式
    if (cfg.lazy && cfg.loadChildren) return true
    const childrenKey = cfg.childrenKey ?? 'children'
    const hcField = cfg.hasChildrenField ?? 'hasChildren'
    const data = getData()
    return data.some(row => {
      const children = row[childrenKey]
      if (Array.isArray(children) && children.length > 0) return true
      if (row[hcField] === true) return true
      return false
    })
  })

  const childrenField = computed(() => getTreeConfig()?.childrenKey ?? 'children')
  const rowKeyField = computed(() => getTreeConfig()?.rowKey ?? 'id')
  const indent = computed(() => getTreeConfig()?.indent ?? 8)
  const treeColumnKey = computed(() => getTreeConfig()?.treeColumnKey ?? getFirstLeafColKey())

  // 初始化 expandedKeys（仅首次）
  watch([() => getData(), () => getTreeConfig()], () => {
    if (_initialized) return
    const cfg = getTreeConfig()
    if (!cfg) return
    const data = getData()
    if (!data.length) return
    _initialized = true

    const keys = new Set<string | number>()
    const hcField = cfg.hasChildrenField ?? 'hasChildren'
    if (cfg.defaultExpandAll) {
      _collectAllParentKeys(data, cfg.childrenKey ?? 'children', cfg.rowKey ?? 'id', hcField, keys)
    } else if (cfg.defaultExpandedKeys?.length) {
      for (const k of cfg.defaultExpandedKeys) keys.add(k)
    }
    expandedKeys.value = keys
  }, { immediate: true })

  // ─── flatData（shallowRef + 增量更新）─────────────────────────────────────────

  const flatData = shallowRef<T[]>([])

  /** 全量重算 flatData（数据换引用 / 树模式切换 / lazy 加载完成 / expandAll/collapseAll 时调用）*/
  function _recomputeFlat() {
    const data = getData()
    if (!isTreeMode.value) { flatData.value = data; return }
    const cfg = getTreeConfig()!
    const ck = childrenField.value
    const rk = rowKeyField.value
    const hcField = cfg.hasChildrenField ?? 'hasChildren'
    const result: T[] = []
    _flatten(data, ck, rk, hcField, expandedKeys.value, 0, result)
    flatData.value = result
  }

  // data 数组引用替换 / 树模式变化 / lazy 版本自增 → 全量重算
  watch([() => getData(), isTreeMode, () => _treeVersion.value], _recomputeFlat, { immediate: true })

  // expandedKeys 被外部直接修改（非 toggleExpand 路径）时全量重算
  watch(expandedKeys, () => {
    if (_skipFlatWatch) return
    _recomputeFlat()
  }, { flush: 'sync' })

  /**
   * 增量展开：在当前 flatData 的 pos+1 处插入子行，O(children_count)。
   * 仅在非 lazy 模式的 toggleExpand 中调用。
   */
  function _expandInFlat(key: string | number): void {
    const cfg = getTreeConfig()
    if (!cfg) return
    const ck = cfg.childrenKey ?? 'children'
    const rk = cfg.rowKey ?? 'id'
    const hcField = cfg.hasChildrenField ?? 'hasChildren'
    const arr: T[] = flatData.value
    const pos = arr.findIndex((r: T) => (r as any)[rk] === key)
    if (pos < 0) return
    const parentRow = arr[pos]
    const children = (parentRow as any)[ck] as T[] | undefined
    if (!Array.isArray(children) || children.length === 0) return
    const parentLevel = (parentRow as any).__level__ ?? 0
    // 构建包含当前 key 的临时展开集合，使已展开的孙节点也能递归展开
    const tempExpanded = new Set<string | number>(expandedKeys.value)
    tempExpanded.add(key)
    const insertRows: T[] = []
    _flatten(children, ck, rk, hcField, tempExpanded, parentLevel + 1, insertRows)
    ;(parentRow as any).__expanded__ = true
    const newArr = arr.slice()
    newArr.splice(pos + 1, 0, ...insertRows)
    flatData.value = newArr
  }

  /**
   * 增量折叠：从 flatData 中移除指定节点的所有后代行，O(descendants_count)。
   * 仅在非 lazy 模式的 toggleExpand 中调用。
   */
  function _collapseInFlat(key: string | number): void {
    const cfg = getTreeConfig()
    if (!cfg) return
    const rk = cfg.rowKey ?? 'id'
    const arr: T[] = flatData.value
    const pos = arr.findIndex((r: T) => (r as any)[rk] === key)
    if (pos < 0) return
    const parentLevel = (arr[pos] as any).__level__ ?? 0
    // 找到连续后代行的结束位置（level 更深的行均为后代）
    let end = pos + 1
    while (end < arr.length && ((arr[end] as any).__level__ ?? 0) > parentLevel) end++
    ;(arr[pos] as any).__expanded__ = false
    const newArr = arr.slice()
    newArr.splice(pos + 1, end - pos - 1)
    flatData.value = newArr
  }

  function toggleExpand(key: string | number) {
    const cfg = getTreeConfig()
    // lazy 模式：首次展开时异步加载子节点
    if (cfg?.lazy && cfg.loadChildren && !_loadedKeys.has(key)) {
      const data = getData()
      const rk = rowKeyField.value
      const ck = childrenField.value
      const row = _findRow(data, rk, key, ck)
      if (row) {
        // 防止重复加载：该节点已处于加载中时，忽略重复点击
        if ((row as any).__loading__) return
        // 标记 loading，expandedKeys 变化触发 watcher 全量重算（此时显示 loading 状态）
        ;(row as any).__loading__ = true
        const newSet = new Set(expandedKeys.value)
        newSet.add(key)
        expandedKeys.value = newSet
        onDataChange?.()
        cfg.loadChildren(row).then(children => {
          ;(row as any)[ck] = children
          ;(row as any).__hasChildren__ = children.length > 0
          ;(row as any).__loading__ = false
          _loadedKeys.add(key)
          // 自增版本号触发 watcher 全量重算
          _treeVersion.value++
          onDataChange?.()
        }).catch((err) => {
          console.error('[pro-table] loadChildren failed for key:', key, err)
          ;(row as any).__loading__ = false
          // 展开失败则收回
          const s = new Set(expandedKeys.value)
          s.delete(key)
          expandedKeys.value = s
          _treeVersion.value++
          onDataChange?.()
          getTreeConfig()?.onLoadError?.(err, row)
        })
        return
      }
    }
    // 非 lazy 模式：增量更新 flatData，避免全量递归
    const isCurrentlyExpanded = expandedKeys.value.has(key)
    if (isCurrentlyExpanded) {
      _collapseInFlat(key)
    } else {
      _expandInFlat(key)
    }
    // 更新 expandedKeys，设 _skipFlatWatch 跳过 watcher 触发的冗余全量重算
    _skipFlatWatch = true
    const newSet = new Set(expandedKeys.value)
    if (isCurrentlyExpanded) newSet.delete(key)
    else newSet.add(key)
    expandedKeys.value = newSet
    _skipFlatWatch = false
    onDataChange?.()
  }

  function expandAll() {
    const cfg = getTreeConfig()
    if (!cfg) return
    const keys = new Set<string | number>()
    const hcField = cfg.hasChildrenField ?? 'hasChildren'
    _collectAllParentKeys(getData(), childrenField.value, rowKeyField.value, hcField, keys)
    expandedKeys.value = keys
    _recomputeFlat()
    onDataChange?.()
  }

  function collapseAll() {
    expandedKeys.value = new Set()
    _recomputeFlat()
    onDataChange?.()
  }

  return {
    flatData, expandedKeys, toggleExpand, expandAll, collapseAll,
    isTreeMode, treeColumnKey, indent, rowKeyField, childrenField,
  }
}

// ─── 内部辅助 ──────────────────────────────────────────────────────────────────

/** 递归展平树形数据为可见行，注入 RowMeta */
function _flatten<T extends RowData>(
  rows: T[], ck: string, rk: string, hcField: string,
  expanded: Set<string | number>,
  level: number, result: T[],
) {
  for (const row of rows) {
    const children = row[ck] as T[] | undefined
    const loadedChildren = Array.isArray(children) && children.length > 0
    // lazy 模式下行对象上的 hasChildrenField 或已有 children 均视为有子节点
    const hasChildren = loadedChildren || row[hcField] === true
    const key = row[rk]
    const isExpanded = hasChildren && expanded.has(key)

    ;(row as any).__level__ = level
    ;(row as any).__expanded__ = isExpanded
    ;(row as any).__hasChildren__ = hasChildren
    ;(row as any).__isLeaf__ = !hasChildren

    result.push(row)
    if (isExpanded && loadedChildren && children) {
      _flatten(children, ck, rk, hcField, expanded, level + 1, result)
    }
  }
}

/** 递归在树形数据中按 rowKey 查找行对象 */
function _findRow(rows: RowData[], rk: string, key: string | number, ck = 'children'): RowData | undefined {
  for (const row of rows) {
    if (row[rk] === key) return row
    const children = row[ck] as RowData[] | undefined
    if (Array.isArray(children)) {
      const found = _findRow(children, rk, key, ck)
      if (found) return found
    }
  }
  return undefined
}

/** 递归收集所有有子节点的行 key */
function _collectAllParentKeys(
  rows: RowData[], ck: string, rk: string, hcField: string, keys: Set<string | number>,
) {
  for (const row of rows) {
    const children = row[ck] as RowData[] | undefined
    if ((Array.isArray(children) && children.length > 0) || row[hcField] === true) {
      keys.add(row[rk])
      if (Array.isArray(children)) _collectAllParentKeys(children, ck, rk, hcField, keys)
    }
  }
}
