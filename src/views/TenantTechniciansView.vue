<script setup lang="ts">
import { computed, reactive, ref, shallowRef } from 'vue'
import { Check, Plus, RefreshCw, Search, Star } from '@lucide/vue'
import { api, type Technician, type TechnicianFilters, type TechnicianStatusCode } from '../api'
import { splitTags, technicianStatusList, technicianStatusMeta } from '../domain'
import { hasPermission, session } from '../session'
import { usePagedList } from '../usePagedList'
import PageHeader from '../components/PageHeader.vue'
import PagedTable from '../components/PagedTable.vue'
import StatusBadge from '../components/StatusBadge.vue'
import TechnicianForm from '../components/TechnicianForm.vue'
import TechnicianStatusDialog from '../components/TechnicianStatusDialog.vue'
import TechnicianWorkloadPanel from '../components/TechnicianWorkloadPanel.vue'

type Dialog = { kind: 'create' } | { kind: 'edit' | 'status'; technician: Technician }

const can = (action: 'page' | 'create' | 'update' | 'status' | 'workload') => hasPermission('tenant', `tenant:technician:${action}`)
const canReadPage = can('page')
const canReadWorkload = can('workload')
const hasActions = computed(() => can('update') || can('status'))
const tab = ref<'list' | 'workload'>(canReadPage ? 'list' : 'workload')
const workloadPanel = ref<InstanceType<typeof TechnicianWorkloadPanel> | null>(null)

const filters = reactive({
  keyword: '',
  status: '' as TechnicianStatusCode | '',
  level: '' as number | '',
})
const dialog = shallowRef<Dialog | null>(null)
const message = ref('')
const { records, pageNum, pageSize, lastPage, total, loading, error, load, goTo, setSize, search } =
  usePagedList<Technician, TechnicianFilters>((query) => api.technicians(session.value!, query), canReadPage)

function applyFilters() {
  return search({
    keyword: filters.keyword.trim() || undefined,
    status: filters.status === '' ? undefined : filters.status,
    level: filters.level === '' ? undefined : filters.level,
  })
}

function resetFilters() {
  filters.keyword = ''
  filters.status = ''
  filters.level = ''
  return applyFilters()
}

async function saved() {
  const created = dialog.value?.kind === 'create'
  dialog.value = null
  message.value = created ? '技师已创建' : '技师资料已更新'
  if (canReadPage) {
    if (created) await goTo(1)
    else await load()
  }
  if (tab.value === 'workload') {
    await workloadPanel.value?.reload()
  }
}

async function statusSaved(notice: string) {
  dialog.value = null
  message.value = notice
  await load()
}
</script>

<template>
  <div class="page-content">
    <PageHeader title="技师管理">
      <template #actions>
        <button
          v-if="tab === 'list' && canReadPage"
          class="icon-button refresh-button"
          type="button"
          aria-label="刷新列表"
          title="刷新列表"
          :disabled="loading"
          @click="load"
        >
          <RefreshCw :size="16" />
        </button>
        <button
          v-else-if="canReadWorkload"
          class="icon-button refresh-button"
          type="button"
          aria-label="刷新负荷统计"
          title="刷新负荷统计"
          :disabled="workloadPanel?.loading"
          @click="workloadPanel?.reload()"
        >
          <RefreshCw :size="16" />
        </button>
        <button v-if="can('create')" class="button button-primary" type="button" @click="dialog = { kind: 'create' }">
          <Plus :size="16" />新增技师
        </button>
      </template>
    </PageHeader>

    <div v-if="canReadPage && canReadWorkload" class="segmented-tabs" role="tablist" aria-label="技师管理视图">
      <button type="button" role="tab" :aria-selected="tab === 'list'" @click="tab = 'list'">技师档案</button>
      <button type="button" role="tab" :aria-selected="tab === 'workload'" @click="tab = 'workload'">负荷统计</button>
    </div>

    <div v-if="message && (tab !== 'list' || !canReadPage)" class="notice-bar notice-success" role="status">
      <Check :size="16" />
      <span>{{ message }}</span>
      <button class="text-button" type="button" @click="message = ''">关闭</button>
    </div>

    <section v-if="tab === 'list' && canReadPage" class="panel" aria-label="技师列表">
      <div v-if="message" class="panel-notice notice-bar notice-success" role="status">
        <Check :size="16" />
        <span>{{ message }}</span>
        <button class="text-button" type="button" @click="message = ''">关闭</button>
      </div>

      <form class="filter-bar" @submit.prevent="applyFilters">
        <div class="filter-row">
          <label class="field field-search">
            <span>关键字</span>
            <input v-model="filters.keyword" maxlength="128" placeholder="编码 / 姓名 / 技能标签" />
          </label>
          <label class="field">
            <span>状态</span>
            <select v-model="filters.status">
              <option value="">全部状态</option>
              <option v-for="code in technicianStatusList" :key="code" :value="code">
                {{ technicianStatusMeta[code].label }}
              </option>
            </select>
          </label>
          <label class="field">
            <span>技师等级</span>
            <select v-model="filters.level">
              <option value="">全部等级</option>
              <option v-for="level in 9" :key="level" :value="level">{{ level }} 级</option>
            </select>
          </label>
          <div class="filter-actions">
            <button class="button button-primary" type="submit"><Search :size="15" />查询</button>
            <button class="button button-secondary" type="button" @click="resetFilters">重置</button>
          </div>
        </div>
      </form>

      <PagedTable
        label="技师档案数据表"
        empty-text="没有符合条件的技师"
        empty-description="可调整筛选条件后重试，或新增技师档案。"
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
            <Plus :size="14" />新增技师
          </button>
        </template>

        <table>
          <thead>
            <tr>
              <th scope="col">技师</th>
              <th scope="col">绑定账号</th>
              <th scope="col">技能标签</th>
              <th scope="col">等级</th>
              <th scope="col">工单负荷 / 评分</th>
              <th scope="col">状态</th>
              <th scope="col">入职日期</th>
              <th v-if="hasActions" scope="col" class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tech in records" :key="tech.uid">
              <td>
                <div class="cell-stack">
                  <span class="cell-primary">{{ tech.name }}</span>
                  <code class="cell-secondary">{{ tech.technicianCode }}</code>
                </div>
              </td>
              <td>
                <div
                  v-if="tech.username || tech.userUid"
                  class="cell-stack"
                  :title="tech.userUid ? `用户 UID：${tech.userUid}` : undefined"
                >
                  <div><StatusBadge label="已绑定" tone="blue" /></div>
                  <span v-if="tech.username" class="cell-secondary">{{ tech.username }}</span>
                </div>
                <StatusBadge v-else label="未绑定" tone="neutral" />
              </td>
              <td>
                <div v-if="splitTags(tech.skillTags).length" class="table-chips">
                  <span v-for="tag in splitTags(tech.skillTags)" :key="tag" class="meta-tag">{{ tag }}</span>
                </div>
                <span v-else class="muted">—</span>
              </td>
              <td><span class="meta-tag">{{ tech.level ?? 1 }} 级</span></td>
              <td class="num">
                <div class="cell-stack">
                  <span>{{ tech.currentOrderCount ?? 0 }} / {{ tech.maxOrderCount ?? 5 }}</span>
                  <span v-if="tech.rating != null" class="cell-secondary rating-inline">
                    <Star :size="12" />{{ Number(tech.rating).toFixed(2) }}
                  </span>
                </div>
              </td>
              <td>
                <StatusBadge
                  :label="technicianStatusMeta[tech.status]?.label ?? String(tech.status)"
                  :tone="technicianStatusMeta[tech.status]?.tone"
                  dot
                />
              </td>
              <td class="num">{{ tech.entryTime || '—' }}</td>
              <td v-if="hasActions" class="col-actions">
                <div class="row-actions">
                  <button v-if="can('update')" class="text-button" type="button" @click="dialog = { kind: 'edit', technician: tech }">编辑</button>
                  <button v-if="can('status')" class="text-button" type="button" @click="dialog = { kind: 'status', technician: tech }">变更状态</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </PagedTable>
    </section>

    <TechnicianWorkloadPanel v-else-if="canReadWorkload" ref="workloadPanel" />

    <TechnicianForm v-if="dialog?.kind === 'create'" key="create" @close="dialog = null" @saved="saved" />
    <TechnicianForm v-else-if="dialog?.kind === 'edit'" key="edit" :technician="dialog.technician" @close="dialog = null" @saved="saved" />
    <TechnicianStatusDialog v-else-if="dialog?.kind === 'status'" :technician="dialog.technician" @close="dialog = null" @saved="statusSaved" />
  </div>
</template>
