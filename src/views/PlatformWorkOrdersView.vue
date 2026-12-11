<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { ChevronDown, ChevronUp, RefreshCw, Search, SlidersHorizontal } from '@lucide/vue'
import {
  api,
  type PlatformWorkOrder,
  type PlatformWorkOrderFilters,
  type Tenant,
  type WorkOrderPriorityCode,
  type WorkOrderStatusCode,
} from '../api'
import {
  formatDateTimeInput,
  loadAllPages,
  workOrderPriorityList,
  workOrderPriorityMeta,
  workOrderStatusList,
  workOrderStatusMeta,
} from '../domain'
import { canManageTenant, hasPermission, session } from '../session'
import { usePagedList } from '../usePagedList'
import PageHeader from '../components/PageHeader.vue'
import PagedTable from '../components/PagedTable.vue'
import StatusBadge from '../components/StatusBadge.vue'
import WorkOrderDetail from '../components/WorkOrderDetail.vue'

const canDetail = hasPermission('platform', 'platform:work-order:detail')
const canReadTenants = canManageTenant('page')
const tenants = shallowRef<Tenant[]>([])
const detailUid = ref<string | null>(null)
const showAdvanced = ref(false)
const filterError = ref('')

const filters = reactive({
  tenantCode: '',
  keyword: '',
  status: '' as WorkOrderStatusCode | '',
  priority: '' as WorkOrderPriorityCode | '',
  createTimeStart: '',
  createTimeEnd: '',
})

const { records, pageNum, pageSize, lastPage, total, loading, error, load, goTo, setSize, search } =
  usePagedList<PlatformWorkOrder, PlatformWorkOrderFilters>((query) => api.platformWorkOrders(session.value!, query))

const advancedFilterCount = computed(
  () => [filters.createTimeStart, filters.createTimeEnd].filter(Boolean).length,
)

const hasActiveFilters = computed(
  () =>
    !!(
      filters.tenantCode.trim() ||
      filters.keyword.trim() ||
      filters.status ||
      filters.priority !== '' ||
      advancedFilterCount.value > 0
    ),
)

async function loadTenants() {
  const active = session.value
  if (!active || !canReadTenants) return
  try {
    tenants.value = await loadAllPages((pageNum, pageSize) => api.tenants(active, { pageNum, pageSize }))
  } catch {
    // 租户下拉加载失败不阻断工单监管分页
  }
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
    tenantCode: filters.tenantCode.trim() || undefined,
    keyword: filters.keyword.trim() || undefined,
    status: filters.status || undefined,
    priority: filters.priority === '' ? undefined : filters.priority,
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
  filters.tenantCode = ''
  filters.keyword = ''
  filters.status = ''
  filters.priority = ''
  filters.createTimeStart = ''
  filters.createTimeEnd = ''
  filterError.value = ''
  return applyFilters()
}

onMounted(loadTenants)
</script>

<template>
  <div class="page-content">
    <PageHeader title="跨租户工单">
      <template #actions>
        <button class="button button-secondary" type="button" :disabled="loading" @click="load">
          <RefreshCw :size="15" />刷新
        </button>
      </template>
    </PageHeader>

    <section class="panel" aria-label="跨租户工单列表">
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

      <form class="filter-bar" @submit.prevent="applyFilters">
        <div class="filter-row">
          <label class="field">
            <span>所属租户</span>
            <select v-if="canReadTenants" v-model="filters.tenantCode">
              <option value="">全部租户</option>
              <option v-for="tenant in tenants" :key="tenant.uid" :value="tenant.tenantCode">
                {{ tenant.tenantName }}（{{ tenant.tenantCode }}）
              </option>
            </select>
            <input v-else v-model="filters.tenantCode" maxlength="32" placeholder="输入完整租户编码，如 T0001" />
          </label>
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
        label="平台全局工单数据表"
        empty-text="没有符合条件的工单"
        :empty-description="hasActiveFilters ? '可调整筛选条件或重置后重新查看。' : '当前暂无跨租户工单记录。'"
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
              <th scope="col">所属租户</th>
              <th scope="col">工单</th>
              <th scope="col">客户 / 设备</th>
              <th scope="col">优先级</th>
              <th scope="col">状态</th>
              <th scope="col">指派技师</th>
              <th scope="col">期望上门 / 创建</th>
              <th v-if="canDetail" scope="col" class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in records" :key="order.orderUid">
              <td><span class="meta-tag mono">{{ order.tenantId }}</span></td>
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
              <td v-if="canDetail" class="col-actions">
                <div class="row-actions">
                  <button class="text-button" type="button" @click="detailUid = order.orderUid">详情</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </PagedTable>
    </section>

    <WorkOrderDetail v-if="detailUid" :order-uid="detailUid" client="platform" @close="detailUid = null" />
  </div>
</template>
