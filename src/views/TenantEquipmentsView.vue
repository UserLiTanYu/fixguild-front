<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { Check, Plus, RefreshCw, Search } from '@lucide/vue'
import { api, type Customer, type Equipment, type EquipmentFilters, type EquipmentStatusCode } from '../api'
import { equipmentStatusList, equipmentStatusMeta, loadAllPages } from '../domain'
import { hasPermission, session } from '../session'
import { usePagedList } from '../usePagedList'
import EquipmentDetail from '../components/EquipmentDetail.vue'
import EquipmentForm from '../components/EquipmentForm.vue'
import PageHeader from '../components/PageHeader.vue'
import PagedTable from '../components/PagedTable.vue'
import StatusBadge from '../components/StatusBadge.vue'

type Dialog = { kind: 'create' } | { kind: 'detail'; uid: string } | { kind: 'edit'; equipment: Equipment }

const filters = reactive({
  customerUid: '',
  keyword: '',
  status: '' as EquipmentStatusCode | '',
})
const can = (action: 'create' | 'update' | 'detail') => hasPermission('tenant', `tenant:equipment:${action}`)
const canReadCustomers = hasPermission('tenant', 'tenant:customer:page')
const hasActions = computed(() => can('detail') || can('update'))
const customers = shallowRef<Customer[]>([])
const dialog = shallowRef<Dialog | null>(null)
const message = ref('')
const { records, pageNum, pageSize, lastPage, total, loading, error, load, goTo, setSize, search } =
  usePagedList<Equipment, EquipmentFilters>((query) => api.equipments(session.value!, query))

async function loadCustomers() {
  const active = session.value
  if (!active || !canReadCustomers) return
  try {
    customers.value = await loadAllPages((pageNum, pageSize) => api.customers(active, { pageNum, pageSize }))
  } catch {
    // 筛选下拉加载失败不阻断设备列表查询
  }
}

function applyFilters() {
  return search({
    customerUid: filters.customerUid.trim() || undefined,
    keyword: filters.keyword.trim() || undefined,
    status: filters.status === '' ? undefined : filters.status,
  })
}

function resetFilters() {
  filters.customerUid = ''
  filters.keyword = ''
  filters.status = ''
  return applyFilters()
}

async function saved() {
  const created = dialog.value?.kind === 'create'
  dialog.value = null
  message.value = created ? '设备已创建' : '设备资料已更新'
  if (created) await goTo(1)
  else await load()
}

onMounted(loadCustomers)
</script>

<template>
  <div class="page-content">
    <PageHeader title="设备管理">
      <template #actions>
        <button class="icon-button refresh-button" type="button" aria-label="刷新列表" title="刷新列表" :disabled="loading" @click="load">
          <RefreshCw :size="16" />
        </button>
        <button v-if="can('create')" class="button button-primary" type="button" @click="dialog = { kind: 'create' }">
          <Plus :size="16" />新增设备
        </button>
      </template>
    </PageHeader>

    <section class="panel" aria-label="设备列表">
      <div v-if="message" class="panel-notice notice-bar notice-success" role="status">
        <Check :size="16" />
        <span>{{ message }}</span>
        <button class="text-button" type="button" @click="message = ''">关闭</button>
      </div>

      <form class="filter-bar" @submit.prevent="applyFilters">
        <div class="filter-row">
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
          <label class="field field-search">
            <span>关键字</span>
            <input v-model="filters.keyword" maxlength="128" placeholder="编码 / 名称 / 型号 / 品牌" />
          </label>
          <label class="field">
            <span>状态</span>
            <select v-model="filters.status">
              <option value="">全部状态</option>
              <option v-for="code in equipmentStatusList" :key="code" :value="code">
                {{ equipmentStatusMeta[code].label }}
              </option>
            </select>
          </label>
          <div class="filter-actions">
            <button class="button button-primary" type="submit"><Search :size="15" />查询</button>
            <button class="button button-secondary" type="button" @click="resetFilters">重置</button>
          </div>
        </div>
      </form>

      <PagedTable
        label="设备档案数据表"
        empty-text="没有符合条件的设备"
        empty-description="可调整筛选条件后重试，或新增设备台账。"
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
        <template v-if="can('create')" #empty-action>
          <button class="button button-secondary button-sm" type="button" @click="dialog = { kind: 'create' }">
            <Plus :size="14" />新增设备
          </button>
        </template>

        <table>
          <thead>
            <tr>
              <th scope="col">设备</th>
              <th scope="col">所属客户</th>
              <th scope="col">品牌 / 型号</th>
              <th scope="col">安装位置</th>
              <th scope="col">保修截止</th>
              <th scope="col">状态</th>
              <th v-if="hasActions" scope="col" class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in records" :key="item.uid">
              <td>
                <div class="cell-stack">
                  <span class="cell-primary">{{ item.equipmentName }}</span>
                  <code class="cell-secondary">{{ item.equipmentCode }}</code>
                </div>
              </td>
              <td>{{ item.customerName || '—' }}</td>
              <td>
                <div class="cell-stack">
                  <span>{{ item.brand || '—' }}</span>
                  <span v-if="item.model" class="cell-secondary">{{ item.model }}</span>
                </div>
              </td>
              <td class="record-text">{{ item.location || '—' }}</td>
              <td class="num">{{ item.warrantyEndDate || '—' }}</td>
              <td>
                <StatusBadge
                  :label="equipmentStatusMeta[item.status]?.label ?? String(item.status)"
                  :tone="equipmentStatusMeta[item.status]?.tone"
                  dot
                />
              </td>
              <td v-if="hasActions" class="col-actions">
                <div class="row-actions">
                  <button v-if="can('detail')" class="text-button" type="button" @click="dialog = { kind: 'detail', uid: item.uid }">详情</button>
                  <button v-if="can('update')" class="text-button" type="button" @click="dialog = { kind: 'edit', equipment: item }">编辑</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </PagedTable>
    </section>

    <EquipmentForm v-if="dialog?.kind === 'create'" key="create" @close="dialog = null" @saved="saved" />
    <EquipmentForm v-else-if="dialog?.kind === 'edit'" key="edit" :equipment="dialog.equipment" @close="dialog = null" @saved="saved" />
    <EquipmentDetail v-else-if="dialog?.kind === 'detail'" :uid="dialog.uid" @close="dialog = null" @edit="dialog = { kind: 'edit', equipment: $event }" />
  </div>
</template>
