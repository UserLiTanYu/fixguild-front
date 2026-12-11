<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, shallowRef } from 'vue'
import { Check, Plus, RefreshCw, Search } from '@lucide/vue'
import { api, type Tenant, type TenantCredentials, type TenantStatus as Status } from '../api'
import { canManageTenant, session } from '../session'
import { usePagedList } from '../usePagedList'
import CredentialsDialog from '../components/CredentialsDialog.vue'
import PageHeader from '../components/PageHeader.vue'
import PagedTable from '../components/PagedTable.vue'
import RowActionsMenu, { type RowActionItem } from '../components/RowActionsMenu.vue'
import TenantDetail from '../components/TenantDetail.vue'
import TenantForm from '../components/TenantForm.vue'
import TenantStatus from '../components/TenantStatus.vue'
import TenantStatusDialog from '../components/TenantStatusDialog.vue'

interface TenantFilters {
  tenantCode?: string
  tenantName?: string
  status?: Status
}

type Dialog =
  | { kind: 'create' }
  | { kind: 'detail'; uid: string }
  | { kind: 'edit' | 'status'; tenant: Tenant }
  | { kind: 'credentials'; credentials: TenantCredentials }

const filters = reactive({ tenantCode: '', tenantName: '', status: '' as Status | '' })
const appliedStatus = ref<Status | ''>('')
const hasActiveFilters = ref(false)
const summary = shallowRef<{ enabled: number; disabled: number } | null>(null)
const dialog = shallowRef<Dialog | null>(null)
const message = ref('')
const hasActions = computed(() => canManageTenant('detail') || canManageTenant('update') || canManageTenant('status'))
const { records, pageNum, pageSize, lastPage, total, loading, error, load, goTo, setSize, search } =
  usePagedList<Tenant, TenantFilters>((query) => api.tenants(session.value!, query))

const summaryCards = computed(() => [
  {
    label: '全部租户',
    value: summary.value ? summary.value.enabled + summary.value.disabled : null,
    status: '' as Status | '',
    toneClass: 'metric-tone-blue',
  },
  {
    label: '启用中',
    value: summary.value?.enabled ?? null,
    status: 1 as Status | '',
    toneClass: 'metric-tone-green',
  },
  {
    label: '已停用',
    value: summary.value?.disabled ?? null,
    status: 0 as Status | '',
    toneClass: 'metric-tone-neutral',
  },
])

let summaryRequest = 0

async function loadSummary() {
  const active = session.value
  if (!active) return
  const requestId = ++summaryRequest
  try {
    const [enabled, disabled] = await Promise.all([
      api.tenants(active, { pageNum: 1, pageSize: 1, status: 1 }),
      api.tenants(active, { pageNum: 1, pageSize: 1, status: 0 }),
    ])
    if (requestId === summaryRequest) summary.value = { enabled: enabled.total, disabled: disabled.total }
  } catch {
    if (requestId === summaryRequest) summary.value = null
  }
}

function refresh() {
  void load()
  void loadSummary()
}

function applyFilters() {
  const next: TenantFilters = {
    tenantCode: filters.tenantCode.trim() || undefined,
    tenantName: filters.tenantName.trim() || undefined,
    status: filters.status === '' ? undefined : filters.status,
  }
  appliedStatus.value = filters.status
  hasActiveFilters.value = Object.values(next).some((value) => value !== undefined)
  return search(next)
}

function selectStatus(nextStatus: Status | '') {
  filters.status = nextStatus
  return applyFilters()
}

function resetFilters() {
  filters.tenantCode = ''
  filters.tenantName = ''
  filters.status = ''
  return applyFilters()
}

function tenantMenuItems(tenant: Tenant): RowActionItem[] {
  if (!canManageTenant('status')) return []
  return [
    {
      label: tenant.status === 1 ? '停用租户' : '启用租户',
      danger: tenant.status === 1,
      onSelect: () => {
        dialog.value = { kind: 'status', tenant }
      },
    },
  ]
}

function saved(credentials?: TenantCredentials) {
  if (credentials) {
    dialog.value = { kind: 'credentials', credentials }
    void goTo(1)
    void loadSummary()
  } else {
    dialog.value = null
    message.value = '租户资料已更新'
    void load()
  }
}

function statusSaved(notice: string) {
  dialog.value = null
  message.value = notice
  refresh()
}

onMounted(loadSummary)
onUnmounted(() => {
  summaryRequest++
})
</script>

<template>
  <div class="page-content">
    <PageHeader title="租户管理">
      <template #actions>
        <button class="button button-secondary" type="button" :disabled="loading" @click="refresh">
          <RefreshCw :size="15" />刷新
        </button>
        <button v-if="canManageTenant('create')" class="button button-primary" type="button" @click="dialog = { kind: 'create' }">
          <Plus :size="16" />新建租户
        </button>
      </template>
    </PageHeader>

    <section class="metric-strip metric-strip-3" aria-label="租户概况">
      <button
        v-for="card in summaryCards"
        :key="card.label"
        type="button"
        class="metric-item metric-item-clickable"
        :class="[card.toneClass, { 'is-active': appliedStatus === card.status }]"
        :aria-pressed="appliedStatus === card.status"
        @click="selectStatus(card.status)"
      >
        <span class="metric-label">{{ card.label }}</span>
        <span class="metric-value">{{ card.value ?? '—' }}</span>
      </button>
    </section>

    <section class="panel" aria-label="租户列表">
      <div v-if="message" class="panel-notice notice-bar notice-success" role="status">
        <Check :size="16" aria-hidden="true" />
        <span>{{ message }}</span>
        <button type="button" class="text-button" @click="message = ''">关闭</button>
      </div>

      <form class="filter-bar" @submit.prevent="applyFilters">
        <div class="filter-row">
          <label class="field">
            <span>租户编码</span>
            <input v-model="filters.tenantCode" maxlength="32" placeholder="输入完整编码" />
          </label>
          <label class="field field-search">
            <span>租户名称</span>
            <input v-model="filters.tenantName" maxlength="128" placeholder="输入名称关键词" />
          </label>
          <label class="field">
            <span>状态</span>
            <select v-model="filters.status">
              <option value="">全部状态</option>
              <option :value="1">启用</option>
              <option :value="0">停用</option>
            </select>
          </label>
          <div class="filter-actions">
            <button class="button button-primary" type="submit"><Search :size="15" />查询</button>
            <button class="button button-secondary" type="button" @click="resetFilters">重置</button>
          </div>
        </div>
      </form>

      <PagedTable
        label="租户数据表"
        :empty-text="hasActiveFilters ? '没有符合条件的租户' : '暂无租户'"
        :empty-description="hasActiveFilters ? '尝试调整筛选条件或重置后重新查询。' : '当前还没有已开通的租户记录。'"
        :loading="loading"
        :error="error"
        :empty="!records.length"
        :page-num="pageNum"
        :page-size="pageSize"
        :last-page="lastPage"
        :total="total"
        @retry="refresh"
        @page="goTo"
        @size="setSize"
      >
        <template v-if="hasActiveFilters || canManageTenant('create')" #empty-action>
          <button v-if="hasActiveFilters" class="button button-secondary button-sm" type="button" @click="resetFilters">重置筛选</button>
          <button v-else-if="canManageTenant('create')" class="button button-primary button-sm" type="button" @click="dialog = { kind: 'create' }">
            <Plus :size="15" />新建租户
          </button>
        </template>

        <table>
          <thead>
            <tr>
              <th scope="col">租户</th>
              <th scope="col">联系人</th>
              <th scope="col">状态</th>
              <th scope="col">最大用户数</th>
              <th scope="col">到期时间</th>
              <th v-if="hasActions" scope="col" class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tenant in records" :key="tenant.uid">
              <td>
                <div class="cell-stack">
                  <span class="cell-primary">{{ tenant.tenantName }}</span>
                  <code class="cell-secondary">{{ tenant.tenantCode }}</code>
                </div>
              </td>
              <td>
                <div class="cell-stack">
                  <span>{{ tenant.contactName || '—' }}</span>
                  <span v-if="tenant.contactMobile" class="cell-secondary num">{{ tenant.contactMobile }}</span>
                </div>
              </td>
              <td><TenantStatus :status="tenant.status" /></td>
              <td class="num">{{ tenant.maxUserCount ?? '—' }}</td>
              <td class="num">{{ tenant.expireTime || '长期有效' }}</td>
              <td v-if="hasActions" class="col-actions">
                <div class="row-actions">
                  <button v-if="canManageTenant('detail')" class="text-button" type="button" @click="dialog = { kind: 'detail', uid: tenant.uid }">详情</button>
                  <button v-if="canManageTenant('update')" class="text-button" type="button" @click="dialog = { kind: 'edit', tenant }">编辑</button>
                  <RowActionsMenu :items="tenantMenuItems(tenant)" />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </PagedTable>
    </section>

    <TenantForm v-if="dialog?.kind === 'create'" key="create" @close="dialog = null" @saved="saved" />
    <TenantForm v-else-if="dialog?.kind === 'edit'" key="edit" :tenant="dialog.tenant" @close="dialog = null" @saved="saved" />
    <TenantDetail v-else-if="dialog?.kind === 'detail'" :uid="dialog.uid" @close="dialog = null" @edit="dialog = { kind: 'edit', tenant: $event }" />
    <TenantStatusDialog v-else-if="dialog?.kind === 'status'" :tenant="dialog.tenant" @close="dialog = null" @saved="statusSaved" />
    <CredentialsDialog
      v-else-if="dialog?.kind === 'credentials'"
      title="租户创建成功"
      :tenant-code="dialog.credentials.tenantCode"
      :username="dialog.credentials.adminUsername"
      :password="dialog.credentials.initialPassword"
      username-label="管理员用户名"
      @close="dialog = null"
    />
  </div>
</template>
