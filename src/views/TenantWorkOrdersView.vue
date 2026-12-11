<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { Check, ChevronDown, ChevronUp, Plus, RefreshCw, Search, SlidersHorizontal } from '@lucide/vue'
import {
  api,
  type Customer,
  type Technician,
  type WorkOrder,
  type WorkOrderCreateResult,
  type WorkOrderFilters,
  type WorkOrderPriorityCode,
  type WorkOrderStatusCode,
} from '../api'
import {
  canAssignWorkOrder,
  canCancelWorkOrder,
  canConfirmWorkOrder,
  canReopenWorkOrder,
  formatDateTimeInput,
  isWorkOrderEditable,
  loadAllPages,
  workOrderPriorityList,
  workOrderPriorityMeta,
  workOrderStatusList,
  workOrderStatusMeta,
} from '../domain'
import { hasPermission, session } from '../session'
import { usePagedList } from '../usePagedList'
import PageHeader from '../components/PageHeader.vue'
import PagedTable from '../components/PagedTable.vue'
import RowActionsMenu, { type RowActionItem } from '../components/RowActionsMenu.vue'
import StatusBadge from '../components/StatusBadge.vue'
import TenantWorkOrderActionDialog, { type TenantWorkOrderAction } from '../components/TenantWorkOrderActionDialog.vue'
import WorkOrderDetail from '../components/WorkOrderDetail.vue'
import WorkOrderForm from '../components/WorkOrderForm.vue'

type ActionOrder = Pick<WorkOrder, 'orderUid' | 'orderNo' | 'title' | 'status' | 'finishRemark'>
type Dialog =
  | { kind: 'create' }
  | { kind: 'detail'; orderUid: string }
  | { kind: 'edit'; order: WorkOrder }
  | { kind: TenantWorkOrderAction; order: ActionOrder }

const filters = reactive({
  keyword: '',
  status: '' as WorkOrderStatusCode | '',
  priority: '' as WorkOrderPriorityCode | '',
  customerUid: '',
  technicianUid: '',
  createTimeStart: '',
  createTimeEnd: '',
})

const can = (action: 'detail' | 'create' | 'update' | 'assign' | 'cancel' | 'confirm' | 'reopen') =>
  hasPermission('tenant', `tenant:work-order:${action}`)
const canReadCustomers = hasPermission('tenant', 'tenant:customer:page')
const canReadTechnicians = hasPermission('tenant', 'tenant:technician:page')
const hasActions = computed(
  () => can('detail') || can('update') || can('assign') || can('cancel') || can('confirm') || can('reopen'),
)

const customers = shallowRef<Customer[]>([])
const technicians = shallowRef<Technician[]>([])
const dialog = shallowRef<Dialog | null>(null)
const createdOrder = shallowRef<WorkOrderCreateResult | null>(null)
const showAdvanced = ref(false)
const message = ref('')
const filterError = ref('')

const { records, pageNum, pageSize, lastPage, total, loading, error, load, goTo, setSize, search } =
  usePagedList<WorkOrder, WorkOrderFilters>((query) => api.workOrders(session.value!, query))

const advancedFilterCount = computed(
  () => [filters.technicianUid.trim(), filters.createTimeStart, filters.createTimeEnd].filter(Boolean).length,
)

const hasActiveFilters = computed(
  () =>
    !!(
      filters.keyword.trim() ||
      filters.status ||
      filters.priority !== '' ||
      filters.customerUid.trim() ||
      advancedFilterCount.value > 0
    ),
)

const rowActionMap = computed(() => {
  const map = new Map<string, { inline: RowActionItem[]; overflow: RowActionItem[] }>()
  for (const order of records.value) {
    const primary: RowActionItem[] = []
    const secondary: RowActionItem[] = []
    if (can('detail')) {
      primary.push({
        label: '详情',
        onSelect: () => {
          dialog.value = { kind: 'detail', orderUid: order.orderUid }
        },
      })
    }
    if (can('assign') && canAssignWorkOrder(order.status)) {
      primary.push({
        label: '派单',
        onSelect: () => {
          dialog.value = { kind: 'assign', order }
        },
      })
    }
    if (can('confirm') && canConfirmWorkOrder(order.status)) {
      primary.push({
        label: '确认完工',
        onSelect: () => {
          dialog.value = { kind: 'confirm', order }
        },
      })
    }
    if (can('update') && isWorkOrderEditable(order.status)) {
      secondary.push({
        label: '编辑',
        onSelect: () => {
          dialog.value = { kind: 'edit', order }
        },
      })
    }
    if (can('reopen') && canReopenWorkOrder(order.status)) {
      secondary.push({
        label: '返工',
        onSelect: () => {
          dialog.value = { kind: 'reopen', order }
        },
      })
    }
    if (can('cancel') && canCancelWorkOrder(order.status)) {
      secondary.push({
        label: '取消',
        danger: true,
        onSelect: () => {
          dialog.value = { kind: 'cancel', order }
        },
      })
    }
    const totalCount = primary.length + secondary.length
    if (totalCount < 3) {
      map.set(order.orderUid, { inline: [...primary, ...secondary], overflow: [] })
    } else {
      map.set(order.orderUid, { inline: primary, overflow: secondary })
    }
  }
  return map
})

async function loadFilterOptions() {
  const active = session.value
  if (!active) return
  const tasks: Promise<void>[] = []
  if (canReadCustomers) {
    tasks.push(
      loadAllPages((pageNum, pageSize) => api.customers(active, { pageNum, pageSize }))
        .then((list) => {
          customers.value = list
        })
        .catch(() => {}),
    )
  }
  if (canReadTechnicians) {
    tasks.push(
      loadAllPages((pageNum, pageSize) => api.technicians(active, { pageNum, pageSize }))
        .then((list) => {
          technicians.value = list
        })
        .catch(() => {}),
    )
  }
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
    customerUid: filters.customerUid.trim() || undefined,
    technicianUid: filters.technicianUid.trim() || undefined,
    createTimeStart,
    createTimeEnd,
  })
}

function selectStatus(status: WorkOrderStatusCode | '') {
  if (filters.status === status) return
  filters.status = status
  void applyFilters()
}

function resetFilters() {
  filters.keyword = ''
  filters.status = ''
  filters.priority = ''
  filters.customerUid = ''
  filters.technicianUid = ''
  filters.createTimeStart = ''
  filters.createTimeEnd = ''
  filterError.value = ''
  return applyFilters()
}

async function saved(created?: WorkOrderCreateResult) {
  dialog.value = null
  if (created) {
    createdOrder.value = created
    message.value = `工单已创建（工单号：${created.orderNo}）`
    await goTo(1)
  } else {
    createdOrder.value = null
    message.value = '工单信息已更新'
    await load()
  }
}

async function actionSaved(notice: string) {
  dialog.value = null
  createdOrder.value = null
  message.value = notice
  await load()
}

function assignCreatedOrder() {
  if (!createdOrder.value) return
  const match = records.value.find((item) => item.orderUid === createdOrder.value?.orderUid)
  dialog.value = {
    kind: 'assign',
    order: match ?? {
      orderUid: createdOrder.value.orderUid,
      orderNo: createdOrder.value.orderNo,
      title: '新建工单',
      status: 'PENDING',
      finishRemark: null,
    },
  }
}

onMounted(loadFilterOptions)
</script>

<template>
  <div class="page-content">
    <PageHeader title="工单管理">
      <template #actions>
        <button class="button button-secondary" type="button" :disabled="loading" @click="load">
          <RefreshCw :size="15" />刷新
        </button>
        <button v-if="can('create')" class="button button-primary" type="button" @click="dialog = { kind: 'create' }">
          <Plus :size="15" />新建工单
        </button>
      </template>
    </PageHeader>

    <section class="panel" aria-label="工单列表">
      <div class="status-tabs" role="tablist" aria-label="按工单状态筛选">
        <button type="button" role="tab" :aria-selected="filters.status === ''" @click="selectStatus('')">
          全部
        </button>
        <button
          v-for="code in workOrderStatusList"
          :key="code"
          type="button"
          role="tab"
          :aria-selected="filters.status === code"
          @click="selectStatus(code)"
        >
          {{ workOrderStatusMeta[code].label }}
        </button>
      </div>

      <div v-if="filterError" class="panel-notice notice-bar notice-error" role="alert">{{ filterError }}</div>
      <div v-else-if="message" class="panel-notice notice-bar notice-success">
        <Check :size="16" />
        <span role="status">{{ message }}</span>
        <div class="notice-actions">
          <button v-if="createdOrder && can('assign')" class="text-button" type="button" @click="assignCreatedOrder">立即派单</button>
          <button
            v-if="createdOrder && can('detail')"
            class="text-button"
            type="button"
            @click="dialog = { kind: 'detail', orderUid: createdOrder.orderUid }"
          >
            查看详情
          </button>
          <button class="text-button" type="button" @click="message = ''; createdOrder = null">关闭</button>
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
              <option v-for="code in workOrderPriorityList" :key="code" :value="code">{{ workOrderPriorityMeta[code].label }}</option>
            </select>
          </label>
          <label class="field">
            <span>所属客户</span>
            <select v-if="canReadCustomers" v-model="filters.customerUid">
              <option value="">全部客户</option>
              <option v-for="customer in customers" :key="customer.uid" :value="customer.uid">
                {{ customer.name }}（{{ customer.customerCode }}）
              </option>
            </select>
            <input v-else v-model="filters.customerUid" maxlength="32" placeholder="输入客户 UID" />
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
            <span>指派技师</span>
            <select v-if="canReadTechnicians" v-model="filters.technicianUid">
              <option value="">全部技师</option>
              <option v-for="tech in technicians" :key="tech.uid" :value="tech.uid">
                {{ tech.name }}（{{ tech.technicianCode }}）
              </option>
            </select>
            <input v-else v-model="filters.technicianUid" maxlength="32" placeholder="输入技师 UID" />
          </label>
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
        label="工单数据表"
        empty-text="没有符合条件的工单"
        :empty-description="hasActiveFilters ? '可调整筛选条件或重置后重新查看。' : '当前还没有维保工单记录。'"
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
          <button
            v-else-if="can('create')"
            class="button button-primary button-sm"
            type="button"
            @click="dialog = { kind: 'create' }"
          >
            <Plus :size="14" />新建工单
          </button>
        </template>

        <table>
          <thead>
            <tr>
              <th scope="col">工单</th>
              <th scope="col">客户 / 设备</th>
              <th scope="col">优先级</th>
              <th scope="col">状态</th>
              <th scope="col">指派技师</th>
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
              <td>{{ order.technicianName || '未派单' }}</td>
              <td class="num">
                <div class="cell-stack">
                  <span>{{ order.expectTime || '未指定' }}</span>
                  <span v-if="order.createTime" class="cell-secondary">创建 {{ order.createTime }}</span>
                </div>
              </td>
              <td v-if="hasActions" class="col-actions">
                <div class="row-actions">
                  <button
                    v-for="item in rowActionMap.get(order.orderUid)?.inline ?? []"
                    :key="item.label"
                    class="text-button"
                    :class="{ 'text-danger': item.danger }"
                    type="button"
                    @click="item.onSelect?.()"
                  >
                    {{ item.label }}
                  </button>
                  <RowActionsMenu
                    v-if="(rowActionMap.get(order.orderUid)?.overflow.length ?? 0) > 0"
                    :items="rowActionMap.get(order.orderUid)?.overflow ?? []"
                    :label="`工单 ${order.orderNo} 更多操作`"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </PagedTable>
    </section>

    <WorkOrderForm v-if="dialog?.kind === 'create'" key="create" @close="dialog = null" @saved="saved" />
    <WorkOrderForm v-else-if="dialog?.kind === 'edit'" key="edit" :order="dialog.order" @close="dialog = null" @saved="saved" />
    <WorkOrderDetail
      v-else-if="dialog?.kind === 'detail'"
      :order-uid="dialog.orderUid"
      @close="dialog = null"
      @edit="dialog = { kind: 'edit', order: $event }"
      @assign="dialog = { kind: 'assign', order: $event }"
      @cancel="dialog = { kind: 'cancel', order: $event }"
      @confirm="dialog = { kind: 'confirm', order: $event }"
      @reopen="dialog = { kind: 'reopen', order: $event }"
    />
    <TenantWorkOrderActionDialog
      v-else-if="dialog?.kind === 'assign' || dialog?.kind === 'cancel' || dialog?.kind === 'confirm' || dialog?.kind === 'reopen'"
      :key="`${dialog.kind}-${dialog.order.orderUid}`"
      :action="dialog.kind"
      :order="dialog.order"
      @close="dialog = null"
      @saved="actionSaved"
    />
  </div>
</template>
