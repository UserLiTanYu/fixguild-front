<script setup lang="ts">
import { computed, reactive, ref, shallowRef } from 'vue'
import { Check, Plus, RefreshCw, Search } from '@lucide/vue'
import { api, type Customer, type CustomerFilters, type TenantStatus } from '../api'
import { hasPermission, session } from '../session'
import { usePagedList } from '../usePagedList'
import CustomerDetail from '../components/CustomerDetail.vue'
import CustomerForm from '../components/CustomerForm.vue'
import PageHeader from '../components/PageHeader.vue'
import PagedTable from '../components/PagedTable.vue'
import StatusBadge from '../components/StatusBadge.vue'

type Dialog = { kind: 'create' } | { kind: 'detail'; uid: string } | { kind: 'edit'; customer: Customer }

const filters = reactive({
  keyword: '',
  customerLevel: '' as number | '',
  status: '' as TenantStatus | '',
})
const can = (action: 'create' | 'update' | 'detail') => hasPermission('tenant', `tenant:customer:${action}`)
const hasActions = computed(() => can('detail') || can('update'))
const dialog = shallowRef<Dialog | null>(null)
const message = ref('')
const { records, pageNum, pageSize, lastPage, total, loading, error, load, goTo, setSize, search } =
  usePagedList<Customer, CustomerFilters>((query) => api.customers(session.value!, query))

function applyFilters() {
  return search({
    keyword: filters.keyword.trim() || undefined,
    customerLevel: filters.customerLevel === '' ? undefined : filters.customerLevel,
    status: filters.status === '' ? undefined : filters.status,
  })
}

function resetFilters() {
  filters.keyword = ''
  filters.customerLevel = ''
  filters.status = ''
  return applyFilters()
}

async function saved() {
  const created = dialog.value?.kind === 'create'
  dialog.value = null
  message.value = created ? '客户已创建' : '客户资料已更新'
  if (created) await goTo(1)
  else await load()
}
</script>

<template>
  <div class="page-content">
    <PageHeader title="客户管理">
      <template #actions>
        <button class="icon-button refresh-button" type="button" aria-label="刷新列表" title="刷新列表" :disabled="loading" @click="load">
          <RefreshCw :size="16" />
        </button>
        <button v-if="can('create')" class="button button-primary" type="button" @click="dialog = { kind: 'create' }">
          <Plus :size="16" />新增客户
        </button>
      </template>
    </PageHeader>

    <section class="panel" aria-label="客户列表">
      <div v-if="message" class="panel-notice notice-bar notice-success" role="status">
        <Check :size="16" />
        <span>{{ message }}</span>
        <button class="text-button" type="button" @click="message = ''">关闭</button>
      </div>

      <form class="filter-bar" @submit.prevent="applyFilters">
        <div class="filter-row">
          <label class="field field-search">
            <span>关键字</span>
            <input v-model="filters.keyword" maxlength="128" placeholder="客户编码或名称" />
          </label>
          <label class="field">
            <span>客户等级</span>
            <select v-model="filters.customerLevel">
              <option value="">全部等级</option>
              <option v-for="level in 9" :key="level" :value="level">{{ level }} 级</option>
            </select>
          </label>
          <label class="field">
            <span>状态</span>
            <select v-model="filters.status">
              <option value="">全部状态</option>
              <option :value="1">正常</option>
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
        label="客户档案数据表"
        empty-text="没有符合条件的客户"
        empty-description="可调整筛选条件后重试，或新增客户档案。"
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
            <Plus :size="14" />新增客户
          </button>
        </template>

        <table>
          <thead>
            <tr>
              <th scope="col">客户</th>
              <th scope="col">联系人</th>
              <th scope="col">地址</th>
              <th scope="col">等级</th>
              <th scope="col">状态</th>
              <th scope="col">更新时间</th>
              <th v-if="hasActions" scope="col" class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="customer in records" :key="customer.uid">
              <td>
                <div class="cell-stack">
                  <span class="cell-primary">{{ customer.name }}</span>
                  <code class="cell-secondary">{{ customer.customerCode }}</code>
                </div>
              </td>
              <td>{{ customer.contactName || '—' }}</td>
              <td class="record-text">
                <span>{{ customer.address || '—' }}</span>
                <span v-if="customer.longitude != null && customer.latitude != null" class="cell-secondary num">
                  {{ customer.longitude }}, {{ customer.latitude }}
                </span>
              </td>
              <td><span class="meta-tag">{{ customer.customerLevel ?? 1 }} 级</span></td>
              <td>
                <StatusBadge
                  :label="customer.status === 1 ? '正常' : '停用'"
                  :tone="customer.status === 1 ? 'green' : 'neutral'"
                  dot
                />
              </td>
              <td class="num">{{ customer.updateTime || customer.createTime || '—' }}</td>
              <td v-if="hasActions" class="col-actions">
                <div class="row-actions">
                  <button v-if="can('detail')" class="text-button" type="button" @click="dialog = { kind: 'detail', uid: customer.uid }">详情</button>
                  <button v-if="can('update')" class="text-button" type="button" @click="dialog = { kind: 'edit', customer }">编辑</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </PagedTable>
    </section>

    <CustomerForm v-if="dialog?.kind === 'create'" key="create" @close="dialog = null" @saved="saved" />
    <CustomerForm v-else-if="dialog?.kind === 'edit'" key="edit" :customer="dialog.customer" @close="dialog = null" @saved="saved" />
    <CustomerDetail v-else-if="dialog?.kind === 'detail'" :uid="dialog.uid" @close="dialog = null" @edit="dialog = { kind: 'edit', customer: $event }" />
  </div>
</template>
