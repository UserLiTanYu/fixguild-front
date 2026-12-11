<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import {
  api,
  errorMessage,
  type Customer,
  type Equipment,
  type WorkOrder,
  type WorkOrderAttachmentInput,
  type WorkOrderCreateResult,
  type WorkOrderPriorityCode,
  type WorkOrderUpdateFields,
} from '../api'
import {
  createRequestId,
  formatDateTimeInput,
  loadAllPages,
  toDateTimeLocal,
  workOrderPriorityList,
  workOrderPriorityMeta,
  workOrderStatusMeta,
} from '../domain'
import { hasPermission, session } from '../session'
import AttachmentListEditor, { type AttachmentDraftItem } from './AttachmentListEditor.vue'
import ModalDialog from './ModalDialog.vue'

const props = defineProps<{ order?: WorkOrder }>()
const emit = defineEmits<{ close: []; saved: [created?: WorkOrderCreateResult] }>()
const editing = computed(() => !!props.order)
const canReadCustomers = hasPermission('tenant', 'tenant:customer:page')
const canReadEquipments = hasPermission('tenant', 'tenant:equipment:page')

// 同一次建单弹窗内复用同一个请求编号，防止网络超时重试时重复创建工单
const requestId = createRequestId('WO')

const customers = shallowRef<Customer[]>([])
const loadingCustomers = ref(!editing.value && canReadCustomers)
const customersError = ref('')
const equipments = shallowRef<Equipment[]>([])
const loadingEquipments = ref(false)
const equipmentsError = ref('')
let equipmentLoadSeq = 0

const form = reactive({
  customerUid: props.order?.customerUid ?? '',
  equipmentUid: props.order?.equipmentUid ?? '',
  title: props.order?.title ?? '',
  description: props.order?.description ?? '',
  priority: (props.order?.priority ?? 2) as WorkOrderPriorityCode,
  expectTime: toDateTimeLocal(props.order?.expectTime),
  remark: props.order?.remark ?? '',
})
const attachments = ref<AttachmentDraftItem[]>([])
const pending = ref(false)
const error = ref('')

const customerPickerBlocked = computed(
  () => !editing.value && canReadCustomers && (loadingCustomers.value || !!customersError.value || !customers.value.length),
)

async function loadCustomers() {
  const active = session.value
  if (!active || editing.value || !canReadCustomers) return
  loadingCustomers.value = true
  customersError.value = ''
  try {
    customers.value = await loadAllPages((pageNum, pageSize) => api.customers(active, { pageNum, pageSize, status: 1 }))
  } catch (problem) {
    customersError.value = errorMessage(problem)
  } finally {
    loadingCustomers.value = false
  }
}

async function loadEquipments(customerUid: string) {
  const active = session.value
  const current = ++equipmentLoadSeq
  equipments.value = []
  equipmentsError.value = ''
  if (!active || editing.value || !canReadEquipments || !customerUid) {
    loadingEquipments.value = false
    return
  }
  loadingEquipments.value = true
  try {
    const list = await loadAllPages((pageNum, pageSize) => api.equipments(active, { pageNum, pageSize, customerUid }))
    if (current !== equipmentLoadSeq) return
    // 已报废设备不支持报修建单，自动过滤
    equipments.value = list.filter((item) => item.status !== 3)
  } catch (problem) {
    if (current === equipmentLoadSeq) equipmentsError.value = errorMessage(problem)
  } finally {
    if (current === equipmentLoadSeq) loadingEquipments.value = false
  }
}

watch(
  () => form.customerUid,
  (customerUid) => {
    if (editing.value) return
    form.equipmentUid = ''
    void loadEquipments(customerUid.trim())
  },
)

function parseAttachments(): WorkOrderAttachmentInput[] | undefined {
  if (!attachments.value.length) return undefined
  const parsed: WorkOrderAttachmentInput[] = []
  for (let i = 0; i < attachments.value.length; i++) {
    const item = attachments.value[i]!
    const fileName = item.fileName.trim()
    const fileKey = item.fileKey.trim()
    if (!fileName || !fileKey) {
      throw new Error(`请完整填写第 ${i + 1} 条附件的文件名和存储路径，或移除空行。`)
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
  return parsed
}

async function submit() {
  const active = session.value
  if (!active || pending.value) return
  error.value = ''

  const title = form.title.trim()
  const customerUid = form.customerUid.trim()
  if (!title || (!editing.value && !customerUid)) {
    error.value = '请填写所有必填项。'
    return
  }

  const description = form.description.trim()
  const remark = form.remark.trim()
  const expectTime = formatDateTimeInput(form.expectTime)

  if (props.order) {
    const updates: Omit<WorkOrderUpdateFields, 'orderUid'> = {}
    if (title !== props.order.title) updates.title = title
    if (description !== (props.order.description ?? '')) updates.description = description
    if (form.priority !== props.order.priority) updates.priority = form.priority
    if (expectTime && expectTime !== props.order.expectTime) updates.expectTime = expectTime
    if (remark !== (props.order.remark ?? '')) updates.remark = remark
    if (!Object.keys(updates).length) {
      emit('close')
      return
    }
    pending.value = true
    try {
      await api.updateWorkOrder(active, { ...updates, orderUid: props.order.orderUid })
      emit('saved')
    } catch (problem) {
      error.value = errorMessage(problem)
    } finally {
      pending.value = false
    }
    return
  }

  let parsedAttachments: WorkOrderAttachmentInput[] | undefined
  try {
    parsedAttachments = parseAttachments()
  } catch (problem) {
    error.value = problem instanceof Error ? problem.message : '附件信息格式不正确，请检查后重试。'
    return
  }

  pending.value = true
  try {
    const created = await api.createWorkOrder(
      active,
      {
        customerUid,
        equipmentUid: form.equipmentUid.trim() || undefined,
        title,
        description: description || undefined,
        priority: form.priority,
        expectTime,
        attachments: parsedAttachments,
        remark: remark || undefined,
      },
      requestId,
    )
    emit('saved', created)
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    pending.value = false
  }
}

onMounted(loadCustomers)
</script>

<template>
  <ModalDialog
    :title="editing ? '编辑工单' : '新建工单'"
    :subtitle="editing && order ? `${order.orderNo} · ${workOrderStatusMeta[order.status]?.label ?? order.status}` : undefined"
    :busy="pending"
    wide
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <div class="modal-content">
        <fieldset class="form-section" :disabled="pending">
          <div class="form-grid">
            <template v-if="!editing">
              <div class="field">
                <label for="wo-customer">所属客户 <span class="required">*</span></label>
                <div v-if="loadingCustomers" class="field-static">正在加载客户列表…</div>
                <div v-else-if="customersError" class="notice-bar notice-error" role="alert">
                  <span>{{ customersError }}</span>
                  <button class="text-button" type="button" @click="loadCustomers">重试</button>
                </div>
                <template v-else-if="canReadCustomers">
                  <select id="wo-customer" v-model="form.customerUid" required>
                    <option value="" disabled>请选择客户</option>
                    <option v-for="customer in customers" :key="customer.uid" :value="customer.uid">
                      {{ customer.name }}（{{ customer.customerCode }}）
                    </option>
                  </select>
                  <small v-if="!customers.length" class="field-hint">当前暂无可用客户，请先在「客户管理」中创建或启用。</small>
                </template>
                <template v-else>
                  <input id="wo-customer" v-model="form.customerUid" maxlength="32" placeholder="输入所属客户 UID" required />
                  <small class="field-hint">当前账号无客户列表权限，可直接输入客户 UID。</small>
                </template>
              </div>

              <div class="field">
                <label for="wo-equipment">关联设备</label>
                <div v-if="loadingEquipments" class="field-static">正在加载客户设备…</div>
                <div v-else-if="equipmentsError" class="notice-bar notice-error" role="alert">
                  <span>{{ equipmentsError }}</span>
                  <button class="text-button" type="button" @click="loadEquipments(form.customerUid.trim())">重试</button>
                </div>
                <template v-else-if="canReadEquipments">
                  <select id="wo-equipment" v-model="form.equipmentUid" :disabled="!form.customerUid">
                    <option value="">{{ form.customerUid ? '暂不关联设备（可选）' : '请先选择客户' }}</option>
                    <option v-for="equipment in equipments" :key="equipment.uid" :value="equipment.uid">
                      {{ equipment.equipmentName }}（{{ equipment.equipmentCode }}）
                    </option>
                  </select>
                  <small v-if="form.customerUid && !equipments.length" class="field-hint">该客户暂无可报修设备。</small>
                </template>
                <template v-else>
                  <input id="wo-equipment" v-model="form.equipmentUid" maxlength="32" placeholder="可选，输入归属该客户的设备 UID" />
                </template>
              </div>
            </template>

            <label class="field field-span-2">
              <span>工单标题 <span class="required">*</span></span>
              <input v-model="form.title" maxlength="128" placeholder="例如 三楼会议室空调不制冷" required />
            </label>

            <label class="field">
              <span>优先级</span>
              <select v-model.number="form.priority">
                <option v-for="code in workOrderPriorityList" :key="code" :value="code">
                  {{ workOrderPriorityMeta[code].label }}
                </option>
              </select>
            </label>

            <label class="field">
              <span>期望上门时间</span>
              <input v-model="form.expectTime" type="datetime-local" step="1" />
              <small v-if="editing && order?.expectTime" class="field-hint">不填写新时间时将保持原预约时间</small>
            </label>

            <label class="field field-span-2">
              <span>问题描述</span>
              <textarea v-model="form.description" maxlength="4000" rows="3" placeholder="描述故障现象、位置及影响范围" />
            </label>

            <label class="field field-span-2">
              <span>备注</span>
              <textarea v-model="form.remark" maxlength="500" rows="2" placeholder="填写补充说明或注意事项" />
            </label>
          </div>
        </fieldset>

        <AttachmentListEditor
          v-if="!editing"
          v-model="attachments"
          title="报修附件（可选，最多 20 项）"
          empty-text="暂无报修附件，需要补充现场照片或资料时点击右上角添加。"
          :disabled="pending"
          :max-items="20"
        />

        <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
      </div>

      <div class="modal-footer">
        <button class="button button-secondary" type="button" :disabled="pending" @click="emit('close')">取消</button>
        <button class="button button-primary" type="submit" :disabled="pending || customerPickerBlocked">
          {{ pending ? '正在提交…' : editing ? '保存修改' : '新建工单' }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
