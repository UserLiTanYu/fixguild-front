<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { api, errorMessage, type TechnicianStatusCode, type WorkOrder } from '../api'
import { createRequestId, loadAllPages, technicianStatusMeta, workOrderStatusMeta } from '../domain'
import { hasPermission, session } from '../session'
import ModalDialog from './ModalDialog.vue'

export type TenantWorkOrderAction = 'assign' | 'cancel' | 'confirm' | 'reopen'

interface TechnicianOption {
  uid: string
  code: string
  name: string
  status: TechnicianStatusCode
  currentOrderCount: number
  maxOrderCount: number
  skillTags: string | null
  available: boolean
  reason: string
}

const props = defineProps<{
  action: TenantWorkOrderAction
  order: Pick<WorkOrder, 'orderUid' | 'orderNo' | 'title' | 'status' | 'finishRemark'>
}>()
const emit = defineEmits<{ close: []; saved: [message: string] }>()

const canReadTechPage = hasPermission('tenant', 'tenant:technician:page')
const canReadTechWorkload = hasPermission('tenant', 'tenant:technician:workload')
const canPickTechnician = canReadTechPage || canReadTechWorkload

const prefixes: Record<TenantWorkOrderAction, string> = {
  assign: 'ASG',
  cancel: 'CNL',
  confirm: 'CFM',
  reopen: 'ROP',
}
// 同一次弹窗内重试复用同一个请求编号，避免网络抖动导致重复提交
const requestId = createRequestId(prefixes[props.action])

const technicianUid = ref('')
const text = ref('')
const technicians = shallowRef<TechnicianOption[]>([])
const loadingTechs = ref(props.action === 'assign' && canPickTechnician)
const techsError = ref('')
const pending = ref(false)
const error = ref('')

const titles: Record<TenantWorkOrderAction, string> = {
  assign: '工单派单',
  cancel: '取消工单',
  confirm: '确认完工',
  reopen: '发起返工',
}

const submitLabels: Record<TenantWorkOrderAction, string> = {
  assign: '确认派单',
  cancel: '确认取消',
  confirm: '确认完工',
  reopen: '确认返工',
}

const availableCount = computed(() => technicians.value.filter((item) => item.available).length)
const assignBlocked = computed(
  () => props.action === 'assign' && canPickTechnician && (loadingTechs.value || !!techsError.value || availableCount.value === 0),
)
const activeBeforeCancel = computed(
  () => props.order.status === 'ASSIGNED' || props.order.status === 'ACCEPTED' || props.order.status === 'IN_PROGRESS',
)

function toOption(item: {
  uid: string
  technicianCode: string
  name: string
  status: TechnicianStatusCode
  currentOrderCount: number | null
  maxOrderCount: number | null
  skillTags?: string | null
}): TechnicianOption {
  const current = item.currentOrderCount ?? 0
  const max = item.maxOrderCount ?? 5
  const statusOk = item.status === 1
  const capacityOk = current < max
  let reason = ''
  if (!statusOk) reason = technicianStatusMeta[item.status]?.label ?? '不可接单'
  else if (!capacityOk) reason = '已满载'
  return {
    uid: item.uid,
    code: item.technicianCode,
    name: item.name,
    status: item.status,
    currentOrderCount: current,
    maxOrderCount: max,
    skillTags: item.skillTags ?? null,
    available: statusOk && capacityOk,
    reason,
  }
}

async function loadTechnicians() {
  const active = session.value
  if (!active || props.action !== 'assign' || !canPickTechnician) return
  loadingTechs.value = true
  techsError.value = ''
  try {
    let options: TechnicianOption[]
    if (canReadTechPage) {
      const list = await loadAllPages((pageNum, pageSize) => api.technicians(active, { pageNum, pageSize }))
      options = list.map(toOption)
    } else {
      const list = await api.technicianWorkload(active, {})
      options = list.map(toOption)
    }
    options.sort((a, b) => Number(b.available) - Number(a.available) || a.currentOrderCount - b.currentOrderCount)
    technicians.value = options
    if (!technicianUid.value) {
      const first = options.find((item) => item.available)
      if (first) technicianUid.value = first.uid
    }
  } catch (problem) {
    techsError.value = errorMessage(problem)
  } finally {
    loadingTechs.value = false
  }
}

async function submit() {
  const active = session.value
  if (!active || pending.value) return
  error.value = ''
  const trimmed = text.value.trim()

  if (props.action === 'assign' && !technicianUid.value.trim()) {
    error.value = '请选择或输入目标技师。'
    return
  }
  if (props.action === 'cancel' && !trimmed) {
    error.value = '请填写取消原因。'
    return
  }
  if (props.action === 'reopen' && !trimmed) {
    error.value = '请填写返工原因。'
    return
  }

  pending.value = true
  try {
    if (props.action === 'assign') {
      await api.assignWorkOrder(
        active,
        { orderUid: props.order.orderUid, technicianUid: technicianUid.value.trim(), remark: trimmed || undefined },
        requestId,
      )
      emit('saved', `工单 ${props.order.orderNo} 已派单`)
    } else if (props.action === 'cancel') {
      await api.cancelWorkOrder(active, { orderUid: props.order.orderUid, cancelReason: trimmed }, requestId)
      emit('saved', `工单 ${props.order.orderNo} 已取消`)
    } else if (props.action === 'confirm') {
      await api.confirmWorkOrder(active, { orderUid: props.order.orderUid, remark: trimmed || undefined }, requestId)
      emit('saved', `工单 ${props.order.orderNo} 已确认完工`)
    } else {
      await api.reopenWorkOrder(active, { orderUid: props.order.orderUid, reason: trimmed }, requestId)
      emit('saved', `工单 ${props.order.orderNo} 已退回返工`)
    }
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    pending.value = false
  }
}

onMounted(loadTechnicians)
</script>

<template>
  <ModalDialog
    :title="titles[action]"
    :subtitle="`${order.orderNo} · ${order.title}`"
    :busy="pending"
    :compact="action !== 'assign'"
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <div class="modal-content">
        <template v-if="action === 'assign'">
          <div class="field">
            <label for="assign-tech">目标技师 <span class="required">*</span></label>
            <div v-if="loadingTechs" class="field-static">正在加载技师列表…</div>
            <div v-else-if="techsError" class="notice-bar notice-error" role="alert">
              <span>{{ techsError }}</span>
              <button class="text-button" type="button" @click="loadTechnicians">重试</button>
            </div>
            <template v-else-if="canPickTechnician">
              <select id="assign-tech" v-model="technicianUid" :disabled="pending" required>
                <option value="" disabled>请选择可接单技师</option>
                <option v-for="tech in technicians" :key="tech.uid" :value="tech.uid" :disabled="!tech.available">
                  {{ tech.name }}（{{ tech.code }}）· 当前负荷 {{ tech.currentOrderCount }}/{{ tech.maxOrderCount }}<template v-if="tech.skillTags"> · {{ tech.skillTags }}</template><template v-if="tech.reason"> [{{ tech.reason }}]</template>
                </option>
              </select>
              <small v-if="!availableCount" class="field-hint">
                当前没有可接单且未满负荷的技师，请先在「技师管理」调整状态或接单上限后再派单。
              </small>
              <small v-else class="field-hint">仅可选择状态为「可接单」且未满负荷的技师，列表按当前负荷由低到高排列。</small>
            </template>
            <template v-else>
              <input id="assign-tech" v-model="technicianUid" maxlength="32" placeholder="输入技师 UID" :disabled="pending" required />
              <small class="field-hint">当前账号无技师列表权限，可直接输入可接单技师的 UID。</small>
            </template>
          </div>
          <label class="field">
            <span>派单备注</span>
            <textarea v-model="text" maxlength="500" rows="3" placeholder="可选，例如：请尽快联系客户上门排查" :disabled="pending" />
          </label>
        </template>

        <template v-else-if="action === 'cancel'">
          <p class="confirmation-text">
            当前工单状态为「{{ workOrderStatusMeta[order.status]?.label ?? order.status }}」，取消后将关闭工单且无法恢复。
          </p>
          <div v-if="activeBeforeCancel" class="notice-bar notice-warning">
            取消后将同步结束本次派单，已指派技师不再继续处理该工单。
          </div>
          <label class="field">
            <span>取消原因 <span class="required">*</span></span>
            <textarea v-model="text" maxlength="500" rows="3" placeholder="请填写取消原因" :disabled="pending" required />
          </label>
        </template>

        <template v-else-if="action === 'confirm'">
          <div v-if="order.finishRemark" class="notice-bar notice-info">
            <span><strong>技师完工说明：</strong>{{ order.finishRemark }}</span>
          </div>
          <p class="confirmation-text">确认验收通过后，工单将归档为「已确认」，后续不可再修改或发起返工。</p>
          <label class="field">
            <span>验收备注</span>
            <textarea v-model="text" maxlength="500" rows="3" placeholder="可选，例如：客户现场验收满意" :disabled="pending" />
          </label>
        </template>

        <template v-else>
          <p class="confirmation-text">发起返工后，工单将退回「处理中」，由原指派技师继续跟进处理并重新提交完工。</p>
          <label class="field">
            <span>返工原因 <span class="required">*</span></span>
            <textarea v-model="text" maxlength="500" rows="3" placeholder="请说明返工问题与复检要求" :disabled="pending" required />
          </label>
        </template>

        <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
      </div>

      <div class="modal-footer">
        <button class="button button-secondary" type="button" :disabled="pending" @click="emit('close')">取消</button>
        <button
          class="button"
          :class="action === 'cancel' ? 'button-danger' : 'button-primary'"
          type="submit"
          :disabled="pending || assignBlocked"
        >
          {{ pending ? '正在提交…' : submitLabels[action] }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
