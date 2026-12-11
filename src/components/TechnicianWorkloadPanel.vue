<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { Search } from '@lucide/vue'
import { api, errorMessage, type TechnicianStatusCode, type TechnicianWorkload } from '../api'
import { technicianStatusList, technicianStatusMeta } from '../domain'
import { session } from '../session'
import StatusBadge from './StatusBadge.vue'

const filters = reactive({
  keyword: '',
  status: '' as TechnicianStatusCode | '',
})
const items = shallowRef<TechnicianWorkload[]>([])
const loading = ref(true)
const error = ref('')
let requestNumber = 0

const summaryMetrics = computed(() => {
  const list = items.value
  const availableTechs = list.filter((t) => t.status === 1).length
  const activeOrders = list.reduce((sum, t) => sum + t.assignedCount + t.acceptedCount + t.inProgressCount, 0)
  const totalSlots = list.reduce((sum, t) => sum + t.availableSlots, 0)
  return [
    {
      label: '统计技师数',
      value: list.length,
      hint: loading.value ? '当前筛选范围' : `当前筛选范围 · 可接单 ${availableTechs} 人`,
      tone: 'blue',
    },
    {
      label: '当前在办工单',
      value: activeOrders,
      hint: '当前筛选范围 · 待接单 / 已接单 / 处理中',
      tone: 'amber',
    },
    {
      label: '剩余可接单容量',
      value: totalSlots,
      hint: '当前筛选范围内剩余可分配名额',
      tone: 'green',
    },
  ]
})

function loadPercent(item: TechnicianWorkload) {
  if (!item.maxOrderCount) return 0
  return Math.min(100, Math.round((item.currentOrderCount / item.maxOrderCount) * 100))
}

function workloadBarClass(item: TechnicianWorkload) {
  const percent = loadPercent(item)
  if (item.availableSlots <= 0 || percent >= 100) return 'is-full'
  if (percent >= 75) return 'is-warn'
  return ''
}

async function load() {
  const active = session.value
  if (!active) return
  const current = ++requestNumber
  loading.value = true
  error.value = ''
  try {
    const data = await api.technicianWorkload(active, {
      keyword: filters.keyword.trim() || undefined,
      status: filters.status === '' ? undefined : filters.status,
    })
    if (current === requestNumber) items.value = data
  } catch (problem) {
    if (current === requestNumber) error.value = errorMessage(problem)
  } finally {
    if (current === requestNumber) loading.value = false
  }
}

function resetFilters() {
  filters.keyword = ''
  filters.status = ''
  return load()
}

defineExpose({ reload: load, loading })
onMounted(load)
</script>

<template>
  <div class="page-content">
    <section v-if="!error" class="metric-strip metric-strip-3" aria-label="负荷概况">
      <div v-for="metric in summaryMetrics" :key="metric.label" class="metric-item" :class="`metric-tone-${metric.tone}`">
        <span class="metric-label">{{ metric.label }}</span>
        <strong class="metric-value">{{ loading ? '—' : metric.value }}</strong>
        <span class="metric-hint">{{ metric.hint }}</span>
      </div>
    </section>

    <section class="panel" aria-labelledby="workload-list-title">
      <div class="panel-head">
        <div>
          <h2 id="workload-list-title">技师负荷明细</h2>
          <p>按当前并行工单数升序排列，便于优先调度低负荷技师。</p>
        </div>
      </div>

      <form class="filter-bar" @submit.prevent="load">
        <div class="filter-row">
          <label class="field field-search">
            <span>关键字</span>
            <input v-model="filters.keyword" maxlength="64" placeholder="技师编码或姓名" />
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
          <div class="filter-actions">
            <button class="button button-primary" type="submit"><Search :size="15" />查询</button>
            <button class="button button-secondary" type="button" @click="resetFilters">重置</button>
          </div>
        </div>
      </form>

      <div v-if="loading" class="centered-state table-state" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <span>正在统计负荷…</span>
      </div>
      <div v-else-if="error" class="centered-state table-state" role="alert">
        <p>{{ error }}</p>
        <button class="button button-secondary button-sm" type="button" @click="load">重新加载</button>
      </div>
      <div v-else-if="!items.length" class="centered-state table-state">
        <p class="table-state-title">暂无符合条件的技师负荷数据</p>
        <p class="table-state-desc">可调整筛选条件后重新查询。</p>
      </div>
      <div v-else class="table-scroll" tabindex="0" role="region" aria-label="技师负荷统计表">
        <table>
          <thead>
            <tr>
              <th scope="col">技师</th>
              <th scope="col">状态</th>
              <th scope="col">并行负荷</th>
              <th scope="col">剩余容量</th>
              <th scope="col">待接单</th>
              <th scope="col">已接单</th>
              <th scope="col">处理中</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in items" :key="item.uid">
              <td>
                <div class="cell-stack">
                  <span class="cell-primary">{{ item.name }}</span>
                  <code class="cell-secondary">{{ item.technicianCode }}</code>
                </div>
              </td>
              <td>
                <StatusBadge
                  :label="technicianStatusMeta[item.status]?.label ?? String(item.status)"
                  :tone="technicianStatusMeta[item.status]?.tone"
                  dot
                />
              </td>
              <td>
                <div class="workload-bar">
                  <div class="workload-bar-head">
                    <span class="num">{{ item.currentOrderCount }} / {{ item.maxOrderCount }}</span>
                    <span class="muted num">{{ loadPercent(item) }}%</span>
                  </div>
                  <div class="workload-bar-track" aria-hidden="true">
                    <div
                      class="workload-bar-fill"
                      :class="workloadBarClass(item)"
                      :style="{ width: `${loadPercent(item)}%` }"
                    ></div>
                  </div>
                </div>
              </td>
              <td class="num">{{ item.availableSlots }}</td>
              <td class="num">{{ item.assignedCount }}</td>
              <td class="num">{{ item.acceptedCount }}</td>
              <td class="num">{{ item.inProgressCount }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
