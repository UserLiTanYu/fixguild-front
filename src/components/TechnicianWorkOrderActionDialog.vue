<script setup lang="ts">
import { ref } from 'vue'
import { api, errorMessage, type WorkOrder, type WorkOrderAttachmentInput } from '../api'
import { createRequestId } from '../domain'
import { session } from '../session'
import AttachmentListEditor, { type AttachmentDraftItem } from './AttachmentListEditor.vue'
import ModalDialog from './ModalDialog.vue'

export type TechnicianWorkOrderAction = 'accept' | 'reject' | 'start' | 'complete'

const props = defineProps<{
  action: TechnicianWorkOrderAction
  order: Pick<WorkOrder, 'orderUid' | 'orderNo' | 'title' | 'status'>
}>()
const emit = defineEmits<{ close: []; saved: [message: string] }>()

const prefixes: Record<TechnicianWorkOrderAction, string> = {
  accept: 'ACC',
  reject: 'REJ',
  start: 'STR',
  complete: 'CMP',
}
// 同一次弹窗内重试复用同一个请求编号，避免弱网重试导致重复提交
const requestId = createRequestId(prefixes[props.action])

const text = ref('')
const attachments = ref<AttachmentDraftItem[]>(
  props.action === 'complete'
    ? [{ id: 'att-init-1', fileName: '', fileKey: '', attachmentType: 1, fileSize: '' }]
    : [],
)
const pending = ref(false)
const error = ref('')

const titles: Record<TechnicianWorkOrderAction, string> = {
  accept: '确认接单',
  reject: '拒单退回',
  start: '开始处理',
  complete: '提交完工',
}

const submitLabels: Record<TechnicianWorkOrderAction, string> = {
  accept: '确认接单',
  reject: '确认拒单',
  start: '开始处理',
  complete: '提交完工',
}

function parseCompletionAttachments(): WorkOrderAttachmentInput[] {
  if (!attachments.value.length) {
    throw new Error('提交完工至少需要 1 张图片类型的现场照片。')
  }
  const parsed: WorkOrderAttachmentInput[] = []
  for (let i = 0; i < attachments.value.length; i++) {
    const item = attachments.value[i]!
    const fileName = item.fileName.trim()
    const fileKey = item.fileKey.trim()
    if (!fileName || !fileKey) {
      throw new Error(`请完整填写第 ${i + 1} 条附件的文件名和存储路径。`)
    }
    let fileSize: number | undefined
    const sizeText = String(item.fileSize ?? '').trim()
    if (sizeText) {
      const num = Number(sizeText)
      if (!Number.isInteger(num) || num < 0) {
        throw new Error(`第 ${i + 1} 条附件的文件大小须为非负整数（字节）。`)
      }
      fileSize = num
    }
    parsed.push({ fileName, fileKey, fileType: item.attachmentType, fileSize })
  }
  if (!parsed.some((item) => item.fileType === 1)) {
    throw new Error('完工附件中至少需要包含 1 张「图片」类型的现场照片。')
  }
  return parsed
}

async function submit() {
  const active = session.value
  if (!active || pending.value) return
  error.value = ''
  const trimmed = text.value.trim()

  if (props.action === 'reject' && !trimmed) {
    error.value = '请填写拒单原因。'
    return
  }
  if (props.action === 'complete' && !trimmed) {
    error.value = '请填写完工说明。'
    return
  }

  let completionAttachments: WorkOrderAttachmentInput[] = []
  if (props.action === 'complete') {
    try {
      completionAttachments = parseCompletionAttachments()
    } catch (problem) {
      error.value = problem instanceof Error ? problem.message : '完工附件信息格式不正确，请检查后重试。'
      return
    }
  }

  pending.value = true
  try {
    if (props.action === 'accept') {
      await api.acceptWorkOrder(active, { orderUid: props.order.orderUid, remark: trimmed || undefined }, requestId)
      emit('saved', `工单 ${props.order.orderNo} 已接单`)
    } else if (props.action === 'reject') {
      await api.rejectWorkOrder(active, { orderUid: props.order.orderUid, reason: trimmed }, requestId)
      emit('saved', `工单 ${props.order.orderNo} 已拒单并退回待派单`)
    } else if (props.action === 'start') {
      await api.startWorkOrder(active, { orderUid: props.order.orderUid, remark: trimmed || undefined }, requestId)
      emit('saved', `工单 ${props.order.orderNo} 已开始处理`)
    } else {
      await api.completeWorkOrder(
        active,
        { orderUid: props.order.orderUid, finishRemark: trimmed, attachments: completionAttachments },
        requestId,
      )
      emit('saved', `工单 ${props.order.orderNo} 已提交完工，等待验收确认`)
    }
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <ModalDialog
    :title="titles[action]"
    :subtitle="`${order.orderNo} · ${order.title}`"
    :busy="pending"
    :compact="action !== 'complete'"
    :wide="action === 'complete'"
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <div class="modal-content">
        <template v-if="action === 'accept'">
          <p class="confirmation-text">接单后工单状态将更新为「已接单」，请尽快联系客户确认上门时间。</p>
          <label class="field">
            <span>接单备注</span>
            <textarea
              v-model="text"
              maxlength="500"
              rows="3"
              placeholder="可选，例如：已联系客户，预计 30 分钟后到达"
              :disabled="pending"
            />
          </label>
        </template>

        <template v-else-if="action === 'reject'">
          <div class="notice-bar notice-warning">拒单后工单将退回「待派单」，由调度重新安排其他技师处理。</div>
          <label class="field">
            <span>拒单原因 <span class="required">*</span></span>
            <textarea
              v-model="text"
              maxlength="500"
              rows="3"
              placeholder="请填写拒单原因，例如：当日排期已满或不在服务区域"
              :disabled="pending"
              required
            />
          </label>
        </template>

        <template v-else-if="action === 'start'">
          <p class="confirmation-text">确认已到达现场并开始维修？工单状态将更新为「处理中」。</p>
          <label class="field">
            <span>开工备注</span>
            <textarea
              v-model="text"
              maxlength="500"
              rows="3"
              placeholder="可选，例如：已到场检查压缩机压力"
              :disabled="pending"
            />
          </label>
        </template>

        <template v-else>
          <label class="field">
            <span>完工说明 <span class="required">*</span></span>
            <textarea
              v-model="text"
              maxlength="1000"
              rows="3"
              placeholder="详细说明故障原因、维修措施与试机结果"
              :disabled="pending"
              required
            />
          </label>

          <AttachmentListEditor
            v-model="attachments"
            title="完工照片与附件（至少 1 张图片）"
            hint="请至少添加 1 张类型为「图片」的现场完工照片，最多支持 20 项。"
            :disabled="pending"
            :min-items="1"
            :max-items="20"
          />
        </template>

        <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
      </div>

      <div class="modal-footer">
        <button class="button button-secondary" type="button" :disabled="pending" @click="emit('close')">取消</button>
        <button
          class="button"
          :class="action === 'reject' ? 'button-danger' : 'button-primary'"
          type="submit"
          :disabled="pending"
        >
          {{ pending ? '正在提交…' : submitLabels[action] }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
