<template>
  <safe-page>
    <template #navbar>
      <custom-navbar title="树形数据">
        <template #right>
          <demo-desc>
            <view class="desc-row">
              <text class="desc-text">treeProps 配置树形展开/折叠；lazy=true 时点击三角图标异步加载子节点</text>
            </view>
          </demo-desc>
        </template>
      </custom-navbar>
    </template>
    <!-- 功能操作栏 -->
    <scroll-view class="toolbar" scroll-x>
      <view class="btn-row">
        <view class="btn btn--accent" @tap="onExpandAll">
          <text class="btn-text">全部展开</text>
        </view>
        <view class="btn btn--accent" @tap="onCollapseAll">
          <text class="btn-text">全部折叠</text>
        </view>
        <view class="sep" />
        <view :class="['btn', lazyMode && 'btn--on']" @tap="toggleLazy">
          <text class="btn-text">{{ lazyMode ? '异步加载✓' : '异步加载' }}</text>
        </view>
      </view>
    </scroll-view>

    <!-- 状态栏 -->
    <view class="status-bar">
      <text class="status-text">{{ lazyMode ? '懒加载模式：点击 ▶ 触发异步请求（600~1000ms 延迟）' : '静态模式：三级嵌套数据' }}</text>
    </view>

    <!-- 表格 -->
    <view class="table-wrap">
      <pro-table
        ref="tableRef"
        :columns="columns"
        :data="currentData"
        :treeProps="treeConfig"
      />
    </view>
  </safe-page>
</template>

<script lang="ts" setup>
import { ref, reactive, computed } from 'vue'
import CustomNavbar from '@/components/custom-navbar.vue'
import SafePage from '@/components/safe-page.vue'
import ProTable from '@/uni_modules/pro-table/components/pro-table/pro-table.vue'
import DemoDesc from '@/components/demo-desc.vue'
import type { ColumnNode, TreeConfig, RowData } from '@/uni_modules/pro-table'

const tableRef = ref<InstanceType<typeof ProTable>>()

const columns: ColumnNode[] = [
  { key: 'name', title: '部门 / 姓名', width: 200 },
  { key: 'role', title: '角色', width: 120 },
  { key: 'count', title: '人数', width: 80, cellAlign: 'right', headerAlign: 'right' },
  { key: 'city', title: '城市', width: 100 },
  { key: 'status', title: '状态', width: 80, cellAlign: 'center' },
]

// ─── 懒加载模式开关 ─────────────────────────────────────────────────────────
const lazyMode = ref(false)

function toggleLazy() {
  lazyMode.value = !lazyMode.value
  tableRef.value?.collapseAll()
}

// ─── 静态嵌套数据 ────────────────────────────────────────────────────────────
const staticData = [
  {
    id: 'dept-1', name: '技术部', role: '部门', count: 8, city: '上海', status: '运营中',
    children: [
      {
        id: 'team-1-1', name: '前端组', role: '小组', count: 4, city: '上海', status: '运营中',
        children: [
          { id: 'p-1', name: '张三', role: '高级工程师', count: '', city: '上海', status: '在职' },
          { id: 'p-2', name: '李四', role: '工程师', count: '', city: '上海', status: '在职' },
          { id: 'p-3', name: '王五', role: '工程师', count: '', city: '上海', status: '在职' },
          { id: 'p-4', name: '赵六', role: '实习生', count: '', city: '上海', status: '在职' },
        ],
      },
      {
        id: 'team-1-2', name: '后端组', role: '小组', count: 4, city: '上海', status: '运营中',
        children: [
          { id: 'p-5', name: '孙七', role: '高级工程师', count: '', city: '上海', status: '在职' },
          { id: 'p-6', name: '周八', role: '工程师', count: '', city: '上海', status: '在职' },
          { id: 'p-7', name: '吴九', role: '工程师', count: '', city: '上海', status: '离职' },
          { id: 'p-8', name: '郑十', role: '实习生', count: '', city: '上海', status: '在职' },
        ],
      },
    ],
  },
  {
    id: 'dept-2', name: '产品部', role: '部门', count: 5, city: '北京', status: '运营中',
    children: [
      { id: 'p-9', name: '钱十一', role: '产品总监', count: '', city: '北京', status: '在职' },
      {
        id: 'team-2-1', name: '体验组', role: '小组', count: 4, city: '北京', status: '运营中',
        children: [
          { id: 'p-10', name: '冯十二', role: '产品经理', count: '', city: '北京', status: '在职' },
          { id: 'p-11', name: '陈十三', role: '交互设计', count: '', city: '北京', status: '在职' },
          { id: 'p-12', name: '褚十四', role: 'UI 设计', count: '', city: '北京', status: '在职' },
          { id: 'p-13', name: '卫十五', role: '用户研究', count: '', city: '北京', status: '在职' },
        ],
      },
    ],
  },
  {
    id: 'dept-3', name: '运营部', role: '部门', count: 3, city: '深圳', status: '运营中',
    children: [
      { id: 'p-14', name: '蒋十六', role: '运营总监', count: '', city: '深圳', status: '在职' },
      { id: 'p-15', name: '沈十七', role: '运营专员', count: '', city: '深圳', status: '在职' },
      { id: 'p-16', name: '韩十八', role: '运营专员', count: '', city: '深圳', status: '离职' },
    ],
  },
]

// ─── 懒加载数据（根节点仅标记 hasChildren=true，子节点按需返回）──────────────
const lazyData = [
  { id: 'dept-1', name: '技术部', role: '部门', count: 8, city: '上海', status: '运营中', hasChildren: true },
  { id: 'dept-2', name: '产品部', role: '部门', count: 5, city: '北京', status: '运营中', hasChildren: true },
  { id: 'dept-3', name: '运营部', role: '部门', count: 3, city: '深圳', status: '运营中', hasChildren: true },
  { id: 'dept-4', name: '销售部', role: '部门', count: 6, city: '广州', status: '运营中', hasChildren: true },
]

/** 模拟网络请求，按父节点 id 返回子节点数据 */
function mockFetchChildren(row: RowData): Promise<RowData[]> {
  return new Promise(resolve => {
    setTimeout(() => {
      const id = row.id as string
      const cityMap: Record<string, string> = {
        'dept-1': '上海', 'dept-2': '北京', 'dept-3': '深圳', 'dept-4': '广州',
      }
      const city = cityMap[id] ?? '成都'
      if (id.startsWith('dept-')) {
        resolve([
          { id: `${id}-g1`, name: `${row.name}-研发组`, role: '小组', count: 3, city, status: '运营中', hasChildren: true },
          { id: `${id}-g2`, name: `${row.name}-测试组`, role: '小组', count: 2, city, status: '运营中', hasChildren: true },
        ])
      } else {
        resolve([
          { id: `${id}-e1`, name: `${row.name}-员工A`, role: '工程师', count: '', city, status: '在职' },
          { id: `${id}-e2`, name: `${row.name}-员工B`, role: '工程师', count: '', city, status: '在职' },
          { id: `${id}-e3`, name: `${row.name}-员工C`, role: '实习生', count: '', city, status: '在职' },
        ])
      }
    }, 600 + Math.random() * 400)
  })
}

const currentData = computed(() => lazyMode.value ? lazyData : staticData)

const treeConfig = computed<TreeConfig>(() => ({
  childrenKey: 'children',
  rowKey: 'id',
  indent: 20,
  defaultExpandAll: false,
  defaultExpandedKeys: lazyMode.value ? [] : ['dept-1'],
  ...(lazyMode.value ? {
    lazy: true,
    hasChildrenField: 'hasChildren',
    loadChildren: mockFetchChildren,
  } : {}),
}))

function onExpandAll() { tableRef.value?.expandAll() }
function onCollapseAll() { tableRef.value?.collapseAll() }
</script>

<style lang="scss" scoped>
.toolbar {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 8px;
  background: #fff;
  border-bottom: 1px solid #eee;
}

.btn-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.sep {
  width: 1px;
  height: 20px;
  background: #e0e0e0;
  flex-shrink: 0;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 12px;
  height: 28px;
  border-radius: 14px;
  background: #f0f0f0;
  flex-shrink: 0;
}

.btn--on {
  background: #1890ff;
  .btn-text { color: #fff; }
}

.btn--accent {
  background: #f6ffed;
}

.btn-text {
  font-size: 12px;
  color: #555;
  white-space: nowrap;
}

.table-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.status-bar {
  padding: 4px 12px;
  background: #fafafa;
  border-bottom: 1px solid #f0f0f0;
}

.status-text {
  font-size: 11px;
  color: #888;
}
</style>
