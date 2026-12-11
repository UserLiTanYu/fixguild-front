<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Check, X } from '@lucide/vue'
import {
  api,
  errorMessage,
  type Client,
  type PlatformWorkOrderDetail,
  type WorkOrder,
  type WorkOrderDetail,
  type WorkOrderStatusCode,
} from '../api'
import {
  canAcceptWorkOrder,
  canAssignWorkOrder,
  canCancelWorkOrder,
  canCompleteWorkOrder,
  canConfirmWorkOrder,
  canRejectWorkOrder,
  canReopenWorkOrder,
  canStartWorkOrder,
  formatFileSize,
  isWorkOrderEditable,
  workOrderActionLabels,
  workOrderAttachmentTypeLabels,
  workOrderDispatchStatusMeta,
  workOrderDispatchTypeLabels,
  workOrderOperatorTypeLabels,
  workOrderPriorityMeta,
  workOrderSourceLabels,
  workOrderStatusMeta,
} from '../domain'
import { hasPermission, session } from '../session'
import SlideDrawer from './SlideDrawer.vue'
import StatusBadge from './StatusBadge.vue'

type AnyDetail = WorkOrderDetail | PlatformWorkOrderDetail

interface WorkflowStepItem {
  key: string
  label: string
  time: string | null
  state: 'done' | 'active' | 'pending' | 'canceled'
}

const props = withDefaults(defineProps<{ orderUid: string; client?: Client }>(), { client: 'tenant' })
const emit = defineEmits<{
  close: []
  edit: [order: WorkOrder]
  assign: [order: WorkOrder]
  cancel: [order: WorkOrder]
  confirm: [order: WorkOrder]
  reopen: [order: WorkOrder]
  accept: [order: WorkOrder]
  reject: [order: WorkOrder]
  start: [order: WorkOrder]
  complete: [order: WorkOrder]
}>()

const detail = ref<AnyDetail | null>(null)
const loading = ref(true)
const error = ref('')
const tab = ref<'overview' | 'logs' | 'attachments' | 'dispatches'>('overview')

const drawerTitle = computed(() => (detail.value ? detail.value.title : '工单详情'))
const drawerSubtitle = computed(() => (detail.value ? detail.value.orderNo : undefined))

const tenantId = computed(() => {
  if (!detail.value || !('tenantId' in detail.value)) return null
  return detail.value.tenantId || null
})

const canTenant = (action: 'update' | 'assign' | 'cancel' | 'confirm' | 'reopen') =>
  props.client === 'tenant' && hasPermission('tenant', `tenant:work-order:${action}`)
const canTech = (action: 'accept' | 'reject' | 'start' | 'complete') =>
  props.client === 'technician' && hasPermission('technician', `technician:work-order:${action}`)

const statusLabel = (code: string | null | undefined) => {
  if (!code) return '—'
  return (workOrderStatusMeta as Record<string, { label: string } | undefined>)[code]?.label ?? code
}

const attachmentTypeLabel = (type: number | null) => {
  if (type == null) return '—'
  return (workOrderAttachmentTypeLabels as Record<number, string | undefined>)[type] ?? `类型 ${type}`
}

function formatShortTime(value: string | null | undefined) {
  if (!value) return ''
  const trimmed = value.trim()
  if (trimmed.length >= 16 && trimmed[4] === '-' && trimmed[10] === ' ') {
    return trimmed.slice(5, 16)
  }
  return trimmed
}

const workflowSteps = computed<WorkflowStepItem[]>(() => {
  const current = detail.value
  if (!current) return []

  const base: Array<{ key: string; label: string; time: string | null }> = [
    { key: 'create', label: '创建', time: current.createTime },
    { key: 'assign', label: '派单', time: current.assignTime },
    { key: 'accept', label: '接单', time: current.acceptTime },
    { key: 'start', label: '处理中', time: current.startTime },
    { key: 'finish', label: '完工', time: current.finishTime },
    { key: 'confirm', label: '确认', time: current.confirmTime },
  ]

  if (current.status === 'CANCELED') {
    let lastReached = 0
    if (current.assignTime) lastReached = 1
    if (current.acceptTime) lastReached = 2
    if (current.startTime) lastReached = 3
    if (current.finishTime) lastReached = 4
    const reached: WorkflowStepItem[] = base.slice(0, lastReached + 1).map((step) => ({
      ...step,
      state: 'done',
    }))
    reached.push({
      key: 'cancel',
      label: '已取消',
      time: current.cancelTime,
      state: 'canceled',
    })
    return reached
  }

  if (current.status === 'CONFIRMED') {
    return base.map((step) => ({ ...step, state: 'done' }))
  }

  const activeIndexMap: Record<Exclude<WorkOrderStatusCode, 'CANCELED' | 'CONFIRMED'>, number> = {
    PENDING: 0,
    ASSIGNED: 1,
    ACCEPTED: 2,
    IN_PROGRESS: 3,
    COMPLETED: 4,
  }
  const activeIndex = activeIndexMap[current.status] ?? 0
  return base.map((step, index) => ({
    ...step,
    state: index < activeIndex ? 'done' : index === activeIndex ? 'active' : 'pending',
  }))
})

const traceItems = computed(() => {
  const logs = detail.value?.logs ?? []
  const items: Array<{ key: string; label: string; title: string }> = []
  const seen = new Set<string>()
  for (let i = 0; i < logs.length; i++) {
    const log = logs[i]!
    const traceId = log.traceId?.trim()
    if (!traceId || seen.has(traceId)) continue
    seen.add(traceId)
    const actionText = workOrderActionLabels[log.action] ?? log.action
    items.push({
      key: `${traceId}-${i}`,
      label: `${actionText} · ${traceId}`,
      title: log.createTime ? `${actionText}（${log.createTime}）` : actionText,
    })
  }
  return items
})

async function load() {
  const active = session.value
  if (!active) return
  loading.value = true
  error.value = ''
  try {
    if (props.client === 'platform') detail.value = await api.platformWorkOrderDetail(active, props.orderUid)
    else if (props.client === 'technician') detail.value = await api.technicianWorkOrderDetail(active, props.orderUid)
    else detail.value = await api.workOrderDetail(active, props.orderUid)
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <SlideDrawer :title="drawerTitle" :subtitle="drawerSubtitle" wide @close="emit('close')">
    <template v-if="detail" #meta>
      <span v-if="tenantId" class="meta-tag mono">租户 {{ tenantId }}</span>
      <StatusBadge
        :label="workOrderStatusMeta[detail.status]?.label ?? detail.status"
        :tone="workOrderStatusMeta[detail.status]?.tone"
        dot
      />
      <StatusBadge
        :label="`优先级：${workOrderPriorityMeta[detail.priority]?.label ?? detail.priority}`"
        :tone="workOrderPriorityMeta[detail.priority]?.tone"
      />
      <StatusBadge v-if="detail.timeoutFlag === 1" label="已超时" tone="red" />
    </template>

    <div v-if="error" class="centered-state" role="alert">
      <p>{{ error }}</p>
      <button class="button button-secondary button-sm" type="button" @click="load">重新加载</button>
    </div>

    <div v-else-if="loading || !detail" class="centered-state" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <span>正在加载工单详情…</span>
    </div>

    <template v-else>
      <div class="underline-tabs detail-tabs" role="tablist" aria-label="工单详情分区">
        <button type="button" role="tab" :aria-selected="tab === 'overview'" @click="tab = 'overview'">
          工单概览
        </button>
        <button type="button" role="tab" :aria-selected="tab === 'logs'" @click="tab = 'logs'">
          状态日志
          <span class="tab-count">{{ detail.logs.length }}</span>
        </button>
        <button type="button" role="tab" :aria-selected="tab === 'attachments'" @click="tab = 'attachments'">
          附件列表
          <span class="tab-count">{{ detail.attachments.length }}</span>
        </button>
        <button type="button" role="tab" :aria-selected="tab === 'dispatches'" @click="tab = 'dispatches'">
          派单记录
          <span class="tab-count">{{ detail.dispatches.length }}</span>
        </button>
      </div>

      <div v-if="tab === 'overview'" class="detail-stack">
        <ol class="workflow-steps" aria-label="工单流程进度">
          <li
            v-for="(step, index) in workflowSteps"
            :key="step.key"
            class="workflow-step"
            :class="{
              'step-done': step.state === 'done',
              'step-active': step.state === 'active',
              'step-canceled': step.state === 'canceled',
            }"
          >
            <span class="workflow-step-dot" aria-hidden="true">
              <Check v-if="step.state === 'done'" :size="12" :stroke-width="2.5" />
              <X v-else-if="step.state === 'canceled'" :size="12" :stroke-width="2.5" />
              <template v-else>{{ index + 1 }}</template>
            </span>
            <span class="workflow-step-label">{{ step.label }}</span>
            <span
              v-if="step.state !== 'pending' && step.time"
              class="workflow-step-time"
              :title="step.time"
            >
              {{ formatShortTime(step.time) }}
            </span>
          </li>
        </ol>

        <div class="detail-section">
          <dl class="detail-grid">
            <div v-if="tenantId">
              <dt>所属租户</dt>
              <dd><code>{{ tenantId }}</code></dd>
            </div>
            <div>
              <dt>工单号</dt>
              <dd><code class="num">{{ detail.orderNo }}</code></dd>
            </div>
            <div>
              <dt>报修来源</dt>
              <dd>{{ detail.source != null ? (workOrderSourceLabels[detail.source] ?? `来源 ${detail.source}`) : '—' }}</dd>
            </div>
            <div>
              <dt>期望上门</dt>
              <dd class="num">{{ detail.expectTime || '未指定' }}</dd>
            </div>
            <div>
              <dt>客户评分</dt>
              <dd class="num">{{ detail.evaluationScore != null ? `${detail.evaluationScore} 分` : '—' }}</dd>
            </div>
            <div class="detail-span-2">
              <dt>问题描述</dt>
              <dd class="preserve-lines">{{ detail.description || '—' }}</dd>
            </div>
            <div v-if="detail.finishRemark" class="detail-span-2">
              <dt>完工说明</dt>
              <dd class="preserve-lines">{{ detail.finishRemark }}</dd>
            </div>
            <div v-if="detail.cancelReason" class="detail-span-2">
              <dt>取消原因</dt>
              <dd class="preserve-lines">{{ detail.cancelReason }}</dd>
            </div>
            <div class="detail-span-2">
              <dt>备注</dt>
              <dd class="preserve-lines">{{ detail.remark || '—' }}</dd>
            </div>
          </dl>
        </div>

        <div class="detail-section">
          <p class="detail-section-title">关联信息</p>
          <div class="relation-grid">
            <div class="relation-card">
              <h3>客户档案</h3>
              <template v-if="detail.customer">
                <strong>{{ detail.customer.name }}</strong>
                <code>{{ detail.customer.customerCode }}</code>
                <p v-if="detail.customer.contactName">联系人：{{ detail.customer.contactName }}</p>
                <p v-if="detail.customer.address">{{ detail.customer.address }}</p>
              </template>
              <p v-else>{{ detail.customerName || '—' }}</p>
            </div>
            <div class="relation-card">
              <h3>关联设备</h3>
              <template v-if="detail.equipment">
                <strong>{{ detail.equipment.equipmentName }}</strong>
                <code>{{ detail.equipment.equipmentCode }}</code>
                <p v-if="detail.equipment.brand || detail.equipment.model">
                  {{ [detail.equipment.brand, detail.equipment.model].filter(Boolean).join(' / ') }}
                </p>
                <p v-if="detail.equipment.location">{{ detail.equipment.location }}</p>
              </template>
              <p v-else>{{ detail.equipmentName || '未绑定设备' }}</p>
            </div>
            <div class="relation-card">
              <h3>指派技师</h3>
              <template v-if="detail.technician">
                <strong>{{ detail.technician.name }}</strong>
                <code>{{ detail.technician.technicianCode }}</code>
                <p v-if="detail.technician.skillTags">技能：{{ detail.technician.skillTags }}</p>
              </template>
              <p v-else>{{ detail.technicianName || '暂未派单' }}</p>
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="tab === 'logs'">
        <ol v-if="detail.logs.length" class="timeline">
          <li v-for="(item, index) in detail.logs" :key="`${item.createTime}-${index}`" class="timeline-item">
            <div class="timeline-head">
              <strong>{{ workOrderActionLabels[item.action] ?? item.action }}</strong>
              <span class="timeline-transition">
                <template v-if="item.fromStatus">{{ statusLabel(item.fromStatus) }} → </template>{{ statusLabel(item.toStatus) }}
              </span>
              <span class="timeline-time">{{ item.createTime || '—' }}</span>
            </div>
            <p v-if="item.remark" class="timeline-note preserve-lines">{{ item.remark }}</p>
            <div class="timeline-meta">
              <span>
                操作人：{{ item.operatorName || '—' }}<template v-if="item.operatorType != null">（{{ workOrderOperatorTypeLabels[item.operatorType] ?? item.operatorType }}）</template>
              </span>
            </div>
          </li>
        </ol>
        <div v-else class="centered-state">
          <p class="table-state-title">暂无状态日志</p>
          <p class="table-state-desc">工单创建及后续状态变更记录会按时间顺序展示在这里。</p>
        </div>
      </div>

      <div v-else-if="tab === 'attachments'">
        <div v-if="detail.attachments.length" class="table-scroll detail-table-box">
          <table>
            <thead>
              <tr>
                <th scope="col">文件名</th>
                <th scope="col">类型</th>
                <th scope="col">存储路径</th>
                <th scope="col">大小</th>
                <th scope="col">上传人</th>
                <th scope="col">上传时间</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="att in detail.attachments" :key="att.uid">
                <td class="record-text"><strong>{{ att.fileName }}</strong></td>
                <td><span class="meta-tag">{{ attachmentTypeLabel(att.fileType) }}</span></td>
                <td class="record-text"><code>{{ att.fileKey }}</code></td>
                <td class="num">{{ formatFileSize(att.fileSize) }}</td>
                <td>{{ att.uploaderType != null ? (workOrderOperatorTypeLabels[att.uploaderType] ?? att.uploaderType) : '—' }}</td>
                <td class="num">{{ att.createTime || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="centered-state">
          <p class="table-state-title">暂无附件</p>
          <p class="table-state-desc">报修或完工时登记的现场照片与文件会展示在这里。</p>
        </div>
      </div>

      <div v-else>
        <div v-if="detail.dispatches.length" class="table-scroll detail-table-box">
          <table>
            <thead>
              <tr>
                <th scope="col">指派技师</th>
                <th scope="col">派单方式</th>
                <th scope="col">状态</th>
                <th scope="col">派单时间</th>
                <th scope="col">接单时间</th>
                <th scope="col">备注 / 拒单原因</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in detail.dispatches" :key="item.uid">
                <td>{{ item.technicianName || item.technicianUid || '—' }}</td>
                <td>{{ item.dispatchType != null ? (workOrderDispatchTypeLabels[item.dispatchType] ?? item.dispatchType) : '—' }}</td>
                <td>
                  <StatusBadge
                    v-if="item.status != null"
                    :label="workOrderDispatchStatusMeta[item.status]?.label ?? String(item.status)"
                    :tone="workOrderDispatchStatusMeta[item.status]?.tone"
                    dot
                  />
                  <span v-else>—</span>
                </td>
                <td class="num">{{ item.assignTime || '—' }}</td>
                <td class="num">{{ item.acceptTime || '—' }}</td>
                <td class="record-text">{{ item.rejectReason || item.remark || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="centered-state">
          <p class="table-state-title">暂无派单记录</p>
          <p class="table-state-desc">工单指派技师后，每次派单与接单结果都会记录在这里。</p>
        </div>
      </div>

      <details class="tech-details">
        <summary>技术标识（联调参考）</summary>
        <div class="tech-details-body">
          <dl class="detail-grid">
            <div>
              <dt>工单 UID</dt>
              <dd><code>{{ detail.orderUid }}</code></dd>
            </div>
            <div>
              <dt>数据版本</dt>
              <dd class="num">{{ detail.version != null ? `v${detail.version}` : '—' }}</dd>
            </div>
            <div v-if="tenantId">
              <dt>租户编码</dt>
              <dd><code>{{ tenantId }}</code></dd>
            </div>
            <div v-if="traceItems.length" class="detail-span-2">
              <dt>日志 Trace ID（{{ traceItems.length }}）</dt>
              <dd>
                <div class="code-chips">
                  <code v-for="trace in traceItems" :key="trace.key" :title="trace.title">{{ trace.label }}</code>
                </div>
              </dd>
            </div>
          </dl>
        </div>
      </details>
    </template>

    <template #footer>
      <button class="button button-secondary" type="button" @click="emit('close')">关闭</button>
      <template v-if="detail">
        <button
          v-if="canTenant('cancel') && canCancelWorkOrder(detail.status)"
          class="button button-danger-soft"
          type="button"
          @click="emit('cancel', detail)"
        >
          取消工单
        </button>
        <button
          v-if="canTenant('reopen') && canReopenWorkOrder(detail.status)"
          class="button button-secondary"
          type="button"
          @click="emit('reopen', detail)"
        >
          发起返工
        </button>
        <button
          v-if="canTenant('update') && isWorkOrderEditable(detail.status)"
          class="button button-secondary"
          type="button"
          @click="emit('edit', detail)"
        >
          编辑工单
        </button>
        <button
          v-if="canTenant('assign') && canAssignWorkOrder(detail.status)"
          class="button button-primary"
          type="button"
          @click="emit('assign', detail)"
        >
          派单
        </button>
        <button
          v-if="canTenant('confirm') && canConfirmWorkOrder(detail.status)"
          class="button button-primary"
          type="button"
          @click="emit('confirm', detail)"
        >
          确认完工
        </button>

        <button
          v-if="canTech('reject') && canRejectWorkOrder(detail.status)"
          class="button button-danger-soft"
          type="button"
          @click="emit('reject', detail)"
        >
          拒单
        </button>
        <button
          v-if="canTech('accept') && canAcceptWorkOrder(detail.status)"
          class="button button-primary"
          type="button"
          @click="emit('accept', detail)"
        >
          接单
        </button>
        <button
          v-if="canTech('start') && canStartWorkOrder(detail.status)"
          class="button button-primary"
          type="button"
          @click="emit('start', detail)"
        >
          开始处理
        </button>
        <button
          v-if="canTech('complete') && canCompleteWorkOrder(detail.status)"
          class="button button-primary"
          type="button"
          @click="emit('complete', detail)"
        >
          提交完工
        </button>
      </template>
    </template>
  </SlideDrawer>
</template>
