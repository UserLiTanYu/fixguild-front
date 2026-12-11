<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { Check, ChevronDown, ChevronUp, RefreshCw, Search, SlidersHorizontal } from '@lucide/vue'
import {
  api,
  errorMessage,
  type TechnicianToday,
  type TechnicianWorkOrderFilters,
  type WorkOrder,
  type WorkOrderPriorityCode,
  type WorkOrderStatusCode,
} from '../api'
import {
  canAcceptWorkOrder,
  canCompleteWorkOrder,
  canRejectWorkOrder,
  canStartWorkOrder,
  formatDateTimeInput,
  technicianWorkOrderStatusList,
  workOrderPriorityList,
  workOrderPriorityMeta,
  workOrderStatusMeta,
  type BadgeTone,
} from '../domain'
import { hasPermission, session, userInfo } from '../session'
import { usePagedList } from '../usePagedList'
import PageHeader from '../components/PageHeader.vue'
import PagedTable from '../components/PagedTable.vue'
import RowActionsMenu, { type RowActionItem } from '../components/RowActionsMenu.vue'
import StatusBadge from '../components/StatusBadge.vue'
import TechnicianWorkOrderActionDialog, { type TechnicianWorkOrderAction } from '../components/TechnicianWorkOrderActionDialog.vue'
import WorkOrderDetail from '../components/WorkOrderDetail.vue'

type Dialog =
  | { kind: 'detail'; orderUid: string }
  | { kind: TechnicianWorkOrderAction; order: WorkOrder }

interface RowActionGroup {
  primary: RowActionItem | null
  inline: RowActionItem[]
  overflow: RowActionItem[]
}

const can = (action: 'page' | 'detail' | 'today' | 'accept' | 'reject' | 'start' | 'complete') =>
  hasPermission('technician', `technician:work-order:${action}`)
const canReadPage = can('page')
const canReadToday = can('today')
const isBound = computed(() => !!userInfo.value?.technicianUid)
const hasActions = computed(() => can('detail') || can('accept') || can('reject') || can('start') || can('complete'))

const tab = ref<'today' | 'all'>(canReadToday ? 'today' : 'all')
const today = shallowRef<TechnicianToday | null>(null)
const todayLoading = ref(false)
const todayError = ref('')
const todayStatusFilter = ref<WorkOrderStatusCode | ''>('')
let todayRequest = 0

const filters = reactive({
  keyword: '',
  status: '' as WorkOrderStatusCode | '',
  priority: '' as WorkOrderPriorityCode | '',
  createTimeStart: '',
  createTimeEnd: '',
})
const showAdvanced = ref(false)
const dialog = shallowRef<Dialog | null>(null)
const message = ref('')
const filterError = ref('')

const { records, pageNum, pageSize, lastPage, total, loading, error, load, goTo, setSize, search } =
  usePagedList<WorkOrder, TechnicianWorkOrderFilters>(
    (query) => api.technicianWorkOrders(session.value!, query),
    false,
  )

const summaryMetrics = computed<
  Array<{ label: string; value: number | undefined; tone: BadgeTone; status: WorkOrderStatusCode }>
>(() => [
  { label: '待接单', value: today.value?.pendingAcceptCount, tone: 'amber', status: 'ASSIGNED' },
  { label: '已接单', value: today.value?.acceptedCount, tone: 'blue', status: 'ACCEPTED' },
  { label: '处理中', value: today.value?.inProgressCount, tone: 'purple', status: 'IN_PROGRESS' },
  { label: '今日完工', value: today.value?.todayCompletedCount, tone: 'green', status: 'COMPLETED' },
])

const todayStatusTabs: Array<{ status: WorkOrderStatusCode | ''; label: string }> = [
  { status: '', label: '全部在办' },
  { status: 'ASSIGNED', label: '待接单' },
  { status: 'ACCEPTED', label: '已接单' },
  { status: 'IN_PROGRESS', label: '处理中' },
]

const todayOrders = computed(() => today.value?.activeOrders ?? [])

const filteredTodayOrders = computed(() => {
  if (!todayStatusFilter.value) return todayOrders.value
  return todayOrders.value.filter((order) => order.status === todayStatusFilter.value)
})

const todayStatusCounts = computed(() => {
  const counts: Record<string, number> = {
    '': todayOrders.value.length,
    ASSIGNED: 0,
    ACCEPTED: 0,
    IN_PROGRESS: 0,
  }
  for (const order of todayOrders.value) {
    if (order.status in counts) counts[order.status] = (counts[order.status] ?? 0) + 1
  }
  return counts
})

const advancedFilterCount = computed(
  () => [filters.createTimeStart, filters.createTimeEnd].filter(Boolean).length,
)

const hasActiveFilters = computed(
  () =>
    !!(
      filters.keyword.trim() ||
      filters.status ||
      filters.priority !== '' ||
      advancedFilterCount.value > 0
    ),
)

function buildRowActions(list: WorkOrder[]) {
  const map = new Map<string, RowActionGroup>()
  for (const order of list) {
    let primary: RowActionItem | null = null
    const inline: RowActionItem[] = []
    const overflow: RowActionItem[] = []

    if (can('accept') && canAcceptWorkOrder(order.status)) {
      primary = {
        label: '接单',
        onSelect: () => {
          dialog.value = { kind: 'accept', order }
        },
      }
    } else if (can('start') && canStartWorkOrder(order.status)) {
      primary = {
        label: '开始处理',
        onSelect: () => {
          dialog.value = { kind: 'start', order }
        },
      }
    } else if (can('complete') && canCompleteWorkOrder(order.status)) {
      primary = {
        label: '提交完工',
        onSelect: () => {
          dialog.value = { kind: 'complete', order }
        },
      }
    }

    if (can('detail')) {
      inline.push({
        label: '详情',
        onSelect: () => {
          dialog.value = { kind: 'detail', orderUid: order.orderUid }
        },
      })
    }

    if (can('reject') && canRejectWorkOrder(order.status)) {
      const rejectAction: RowActionItem = {
        label: '拒单',
        danger: true,
        onSelect: () => {
          dialog.value = { kind: 'reject', order }
        },
      }
      const totalCount = (primary ? 1 : 0) + inline.length + 1
      if (totalCount >= 3) {
        overflow.push(rejectAction)
      } else {
        inline.push(rejectAction)
      }
    }

    map.set(order.orderUid, { primary, inline, overflow })
  }
  return map
}

const todayActionMap = computed(() => buildRowActions(filteredTodayOrders.value))
const allActionMap = computed(() => buildRowActions(records.value))

function isMetricActive(status: WorkOrderStatusCode) {
  if (tab.value === 'today') return todayStatusFilter.value === status
  return filters.status === status
}

function canClickMetric(status: WorkOrderStatusCode) {
  if (status === 'COMPLETED') return canReadPage
  return true
}

function toggleMetricFilter(status: WorkOrderStatusCode) {
  if (!canClickMetric(status)) return
  if (tab.value === 'today') {
    if (status === 'COMPLETED') {
      tab.value = 'all'
      todayStatusFilter.value = ''
      filters.status = 'COMPLETED'
      void applyFilters()
      return
    }
    todayStatusFilter.value = todayStatusFilter.value === status ? '' : status
    return
  }
  filters.status = filters.status === status ? '' : status
  void applyFilters()
}

async function loadToday() {
  const active = session.value
  if (!active || !canReadToday || !isBound.value) return
  const current = ++todayRequest
  todayLoading.value = true
  todayError.value = ''
  try {
    const result = await api.technicianToday(active)
    if (current === todayRequest) today.value = result
  } catch (problem) {
    if (current === todayRequest) todayError.value = errorMessage(problem)
  } finally {
    if (current === todayRequest) todayLoading.value = false
  }
}

async function refreshAll() {
  const tasks: Promise<unknown>[] = []
  if (canReadToday && isBound.value) tasks.push(loadToday())
  if (canReadPage && isBound.value) tasks.push(load())
  await Promise.all(tasks)
}

function applyFilters() {
  filterError.value = ''
  const createTimeStart = formatDateTimeInput(filters.createTimeStart)
  const createTimeEnd = formatDateTimeInput(filters.createTimeEnd)
  if (createTimeStart && createTimeEnd && createTimeEnd < createTimeStart) {
    filterError.value = '创建结束时间不能早于开始时间。'
    return
  }
  return search({
    keyword: filters.keyword.trim() || undefined,
    status: filters.status || undefined,
    priority: filters.priority === '' ? undefined : filters.priority,
    createTimeStart,
    createTimeEnd,
  })
}

function selectAllStatus(status: WorkOrderStatusCode | '') {
  if (filters.status === status) return
  filters.status = status
  void applyFilters()
}

function resetFilters() {
  filters.keyword = ''
  filters.status = ''
  filters.priority = ''
  filters.createTimeStart = ''
  filters.createTimeEnd = ''
  filterError.value = ''
  return applyFilters()
}

async function actionSaved(notice: string) {
  dialog.value = null
  message.value = notice
  await refreshAll()
}

onMounted(refreshAll)
</script>

<template>
  <div class="page-content">
    <PageHeader title="我的工单">
      <template v-if="isBound" #actions>
        <button
          class="button button-secondary"
          type="button"
          :disabled="todayLoading || loading"
          @click="refreshAll"
        >
          <RefreshCw :size="15" />刷新
        </button>
      </template>
    </PageHeader>

    <section v-if="!isBound" class="panel" aria-label="技师档案绑定提示">
      <div class="centered-state table-state">
        <p class="table-state-title">当前账号尚未绑定技师档案</p>
        <p class="table-state-desc">
          请联系租户管理员在「技师管理」中将本账号关联至对应技师档案，绑定完成后重新登录即可接收和处理工单。
        </p>
        <span v-if="userInfo?.uid" class="meta-tag mono">账号标识：{{ userInfo.uid }}</span>
      </div>
    </section>

    <template v-else>
      <section v-if="canReadToday && !todayError" class="metric-strip metric-strip-4" aria-label="今日工单概况">
        <button
          v-for="item in summaryMetrics"
          :key="item.label"
          type="button"
          class="metric-item metric-item-clickable"
          :class="[`metric-tone-${item.tone}`, { 'is-active': isMetricActive(item.status) }]"
          :aria-pressed="isMetricActive(item.status)"
          :disabled="!canClickMetric(item.status)"
          @click="toggleMetricFilter(item.status)"
        >
          <span class="metric-label">{{ item.label }}</span>
          <span class="metric-value">{{ todayLoading && !today ? '—' : (item.value ?? '—') }}</span>
        </button>
      </section>

      <div v-if="canReadToday && canReadPage" class="segmented-tabs" role="tablist" aria-label="我的工单视图">
        <button type="button" role="tab" :aria-selected="tab === 'today'" @click="tab = 'today'">
          今日待办
          <span v-if="today" class="tab-count">{{ todayOrders.length }}</span>
        </button>
        <button type="button" role="tab" :aria-selected="tab === 'all'" @click="tab = 'all'">
          全部工单
        </button>
      </div>

      <section v-if="tab === 'today' && canReadToday" class="panel" aria-labelledby="tech-today-title">
        <div class="panel-head">
          <div>
            <h2 id="tech-today-title">当前在办任务</h2>
            <p>按优先级与期望上门时间排序</p>
          </div>
          <div v-if="todayStatusFilter" class="panel-actions">
            <button class="button button-ghost button-sm" type="button" @click="todayStatusFilter = ''">
              查看全部在办
            </button>
          </div>
        </div>

        <div v-if="message" class="panel-notice notice-bar notice-success">
          <Check :size="16" />
          <span role="status">{{ message }}</span>
          <div class="notice-actions">
            <button class="text-button" type="button" @click="message = ''">关闭</button>
          </div>
        </div>

        <div class="status-tabs" role="tablist" aria-label="按在办状态筛选">
          <button
            v-for="item in todayStatusTabs"
            :key="item.status || 'all'"
            type="button"
            role="tab"
            :aria-selected="todayStatusFilter === item.status"
            @click="todayStatusFilter = item.status"
          >
            {{ item.label }}
            <span v-if="today" class="tab-count">{{ todayStatusCounts[item.status] ?? 0 }}</span>
          </button>
        </div>

        <div v-if="todayLoading && !today" class="centered-state table-state" role="status">
          <span class="spinner" aria-hidden="true"></span>
          <span>正在加载今日待办…</span>
        </div>
        <div v-else-if="todayError" class="centered-state table-state" role="alert">
          <p>{{ todayError }}</p>
          <button class="button button-secondary button-sm" type="button" @click="loadToday">重新加载</button>
        </div>
        <div v-else-if="!filteredTodayOrders.length" class="centered-state table-state">
          <p class="table-state-title">{{ todayStatusFilter ? '该状态下暂无在办工单' : '当前暂无在办工单' }}</p>
          <p class="table-state-desc">
            {{ todayStatusFilter ? '可切换其他状态或查看全部在办任务。' : '有新工单指派给您后会显示在这里。' }}
          </p>
          <div v-if="todayStatusFilter" class="table-state-action">
            <button class="button button-secondary button-sm" type="button" @click="todayStatusFilter = ''">
              查看全部在办
            </button>
          </div>
        </div>
        <div v-else class="table-scroll" tabindex="0" role="region" aria-label="技师当前在办工单表">
          <table>
            <thead>
              <tr>
                <th scope="col">工单</th>
                <th scope="col">客户 / 设备</th>
                <th scope="col">优先级</th>
                <th scope="col">状态</th>
                <th scope="col">期望上门 / 派单</th>
                <th v-if="hasActions" scope="col" class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="order in filteredTodayOrders" :key="order.orderUid">
                <td>
                  <div class="cell-stack">
                    <code class="cell-primary num">{{ order.orderNo }}</code>
                    <span class="cell-secondary">{{ order.title }}</span>
                  </div>
                </td>
                <td>
                  <div class="cell-stack">
                    <span class="cell-primary">{{ order.customerName || '—' }}</span>
                    <span v-if="order.equipmentName" class="cell-secondary">{{ order.equipmentName }}</span>
                  </div>
                </td>
                <td>
                  <StatusBadge
                    :label="workOrderPriorityMeta[order.priority]?.label ?? String(order.priority)"
                    :tone="workOrderPriorityMeta[order.priority]?.tone"
                  />
                </td>
                <td>
                  <StatusBadge
                    :label="workOrderStatusMeta[order.status]?.label ?? order.status"
                    :tone="workOrderStatusMeta[order.status]?.tone"
                    dot
                  />
                </td>
                <td class="num">
                  <div class="cell-stack">
                    <span>{{ order.expectTime || '未指定' }}</span>
                    <span v-if="order.assignTime" class="cell-secondary">派单 {{ order.assignTime }}</span>
                  </div>
                </td>
                <td v-if="hasActions" class="col-actions">
                  <div class="row-actions">
                    <button
                      v-for="item in todayActionMap.get(order.orderUid)?.inline ?? []"
                      :key="item.label"
                      class="text-button"
                      :class="{ 'text-danger': item.danger }"
                      type="button"
                      @click="item.onSelect?.()"
                    >
                      {{ item.label }}
                    </button>
                    <button
                      v-if="todayActionMap.get(order.orderUid)?.primary"
                      class="button button-primary button-sm"
                      type="button"
                      @click="todayActionMap.get(order.orderUid)?.primary?.onSelect?.()"
                    >
                      {{ todayActionMap.get(order.orderUid)?.primary?.label }}
                    </button>
                    <RowActionsMenu
                      v-if="(todayActionMap.get(order.orderUid)?.overflow.length ?? 0) > 0"
                      :items="todayActionMap.get(order.orderUid)?.overflow ?? []"
                      :label="`工单 ${order.orderNo} 更多操作`"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section v-else-if="canReadPage" class="panel" aria-label="我的全部工单">
        <div class="status-tabs" role="tablist" aria-label="按工单状态筛选">
          <button type="button" role="tab" :aria-selected="filters.status === ''" @click="selectAllStatus('')">
            全部
          </button>
          <button
            v-for="code in technicianWorkOrderStatusList"
            :key="code"
            type="button"
            role="tab"
            :aria-selected="filters.status === code"
            @click="selectAllStatus(code)"
          >
            {{ workOrderStatusMeta[code].label }}
          </button>
        </div>

        <div v-if="filterError" class="panel-notice notice-bar notice-error" role="alert">{{ filterError }}</div>
        <div v-else-if="message" class="panel-notice notice-bar notice-success">
          <Check :size="16" />
          <span role="status">{{ message }}</span>
          <div class="notice-actions">
            <button class="text-button" type="button" @click="message = ''">关闭</button>
          </div>
        </div>

        <form class="filter-bar" @submit.prevent="applyFilters">
          <div class="filter-row">
            <label class="field field-search">
              <span>关键词</span>
              <input v-model="filters.keyword" maxlength="128" placeholder="工单号 / 标题 / 客户名称" />
            </label>
            <label class="field">
              <span>优先级</span>
              <select v-model="filters.priority">
                <option value="">全部优先级</option>
                <option v-for="code in workOrderPriorityList" :key="code" :value="code">
                  {{ workOrderPriorityMeta[code].label }}
                </option>
              </select>
            </label>
            <div class="filter-actions">
              <button
                class="button button-ghost"
                type="button"
                :aria-expanded="showAdvanced"
                @click="showAdvanced = !showAdvanced"
              >
                <SlidersHorizontal :size="14" />
                更多筛选
                <span v-if="advancedFilterCount" class="tab-count">{{ advancedFilterCount }}</span>
                <ChevronUp v-if="showAdvanced" :size="14" />
                <ChevronDown v-else :size="14" />
              </button>
              <button class="button button-primary" type="submit"><Search :size="15" />查询</button>
              <button class="button button-secondary" type="button" @click="resetFilters">重置</button>
            </div>
          </div>

          <div v-if="showAdvanced" class="filter-advanced">
            <label class="field">
              <span>创建时间起</span>
              <input v-model="filters.createTimeStart" type="datetime-local" step="1" />
            </label>
            <label class="field">
              <span>创建时间止</span>
              <input v-model="filters.createTimeEnd" type="datetime-local" step="1" />
            </label>
          </div>
        </form>

        <PagedTable
          label="我的工单数据表"
          empty-text="没有符合条件的工单"
          :empty-description="hasActiveFilters ? '可调整筛选条件或重置后重新查看。' : '当前还没有分配给您的工单记录。'"
          :loading="loading"
          :error="error"
          :empty="!records.length"
          :page-num="pageNum"
          :page-size="pageSize"
          :last-page="lastPage"
          :total="total"
          @retry="load"
          @page="goTo"
          @size="setSize"
        >
          <template #empty-action>
            <button v-if="hasActiveFilters" class="button button-secondary button-sm" type="button" @click="resetFilters">
              重置筛选
            </button>
          </template>

          <table>
            <thead>
              <tr>
                <th scope="col">工单</th>
                <th scope="col">客户 / 设备</th>
                <th scope="col">优先级</th>
                <th scope="col">状态</th>
                <th scope="col">期望上门 / 创建</th>
                <th v-if="hasActions" scope="col" class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="order in records" :key="order.orderUid">
                <td>
                  <div class="cell-stack">
                    <code class="cell-primary num">{{ order.orderNo }}</code>
                    <span class="cell-secondary">{{ order.title }}</span>
                  </div>
                </td>
                <td>
                  <div class="cell-stack">
                    <span class="cell-primary">{{ order.customerName || '—' }}</span>
                    <span v-if="order.equipmentName" class="cell-secondary">{{ order.equipmentName }}</span>
                  </div>
                </td>
                <td>
                  <StatusBadge
                    :label="workOrderPriorityMeta[order.priority]?.label ?? String(order.priority)"
                    :tone="workOrderPriorityMeta[order.priority]?.tone"
                  />
                </td>
                <td>
                  <StatusBadge
                    :label="workOrderStatusMeta[order.status]?.label ?? order.status"
                    :tone="workOrderStatusMeta[order.status]?.tone"
                    dot
                  />
                </td>
                <td class="num">
                  <div class="cell-stack">
                    <span>{{ order.expectTime || '未指定' }}</span>
                    <span v-if="order.createTime" class="cell-secondary">创建 {{ order.createTime }}</span>
                  </div>
                </td>
                <td v-if="hasActions" class="col-actions">
                  <div class="row-actions">
                    <button
                      v-for="item in allActionMap.get(order.orderUid)?.inline ?? []"
                      :key="item.label"
                      class="text-button"
                      :class="{ 'text-danger': item.danger }"
                      type="button"
                      @click="item.onSelect?.()"
                    >
                      {{ item.label }}
                    </button>
                    <button
                      v-if="allActionMap.get(order.orderUid)?.primary"
                      class="button button-primary button-sm"
                      type="button"
                      @click="allActionMap.get(order.orderUid)?.primary?.onSelect?.()"
                    >
                      {{ allActionMap.get(order.orderUid)?.primary?.label }}
                    </button>
                    <RowActionsMenu
                      v-if="(allActionMap.get(order.orderUid)?.overflow.length ?? 0) > 0"
                      :items="allActionMap.get(order.orderUid)?.overflow ?? []"
                      :label="`工单 ${order.orderNo} 更多操作`"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </PagedTable>
      </section>
    </template>

    <WorkOrderDetail
      v-if="dialog?.kind === 'detail'"
      :order-uid="dialog.orderUid"
      client="technician"
      @close="dialog = null"
      @accept="dialog = { kind: 'accept', order: $event }"
      @reject="dialog = { kind: 'reject', order: $event }"
      @start="dialog = { kind: 'start', order: $event }"
      @complete="dialog = { kind: 'complete', order: $event }"
    />
    <TechnicianWorkOrderActionDialog
      v-else-if="dialog"
      :key="`${dialog.kind}-${dialog.order.orderUid}`"
      :action="dialog.kind"
      :order="dialog.order"
      @close="dialog = null"
      @saved="actionSaved"
    />
  </div>
</template>
