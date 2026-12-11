<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { api, errorMessage, type Customer, type Equipment, type EquipmentFields, type EquipmentStatusCode } from '../api'
import { equipmentStatusList, equipmentStatusMeta, loadAllPages } from '../domain'
import { hasPermission, session } from '../session'
import ModalDialog from './ModalDialog.vue'

const props = defineProps<{ equipment?: Equipment }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const editing = computed(() => !!props.equipment)
const canReadCustomers = hasPermission('tenant', 'tenant:customer:page')
const customers = shallowRef<Customer[]>([])
const loadingCustomers = ref(canReadCustomers)
const customersError = ref('')
const form = reactive({
  customerUid: props.equipment?.customerUid ?? '',
  equipmentCode: props.equipment?.equipmentCode ?? '',
  equipmentName: props.equipment?.equipmentName ?? '',
  brand: props.equipment?.brand ?? '',
  model: props.equipment?.model ?? '',
  installDate: props.equipment?.installDate ?? '',
  warrantyEndDate: props.equipment?.warrantyEndDate ?? '',
  location: props.equipment?.location ?? '',
  status: props.equipment?.status ?? (1 as EquipmentStatusCode),
  remark: props.equipment?.remark ?? '',
})
const pending = ref(false)
const error = ref('')
const currentCustomerMissing = computed(() =>
  editing.value && !!props.equipment?.customerUid && !customers.value.some((c) => c.uid === props.equipment?.customerUid),
)
const customerPickerBlocked = computed(() =>
  canReadCustomers && (loadingCustomers.value || !!customersError.value || (!editing.value && !customers.value.length)),
)

async function loadCustomers() {
  const active = session.value
  if (!active || !canReadCustomers) return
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

async function submit() {
  const active = session.value
  if (!active || pending.value) return
  error.value = ''

  const customerUid = form.customerUid.trim()
  const equipmentCode = form.equipmentCode.trim()
  const equipmentName = form.equipmentName.trim()
  if (!customerUid || !equipmentName || (!editing.value && !equipmentCode)) {
    error.value = '请填写所有必填项。'
    return
  }

  const installDate = form.installDate || undefined
  const warrantyEndDate = form.warrantyEndDate || undefined
  const mergedInstall = installDate ?? props.equipment?.installDate ?? undefined
  const mergedWarranty = warrantyEndDate ?? props.equipment?.warrantyEndDate ?? undefined
  if (mergedInstall && mergedWarranty && mergedWarranty < mergedInstall) {
    error.value = '保修截止日期不能早于安装日期。'
    return
  }

  const brand = form.brand.trim()
  const model = form.model.trim()
  const location = form.location.trim()
  const remark = form.remark.trim()

  pending.value = true
  try {
    if (props.equipment) {
      const updates: EquipmentFields = {}
      if (customerUid !== (props.equipment.customerUid ?? '')) updates.customerUid = customerUid
      if (equipmentName !== props.equipment.equipmentName) updates.equipmentName = equipmentName
      if (brand !== (props.equipment.brand ?? '')) updates.brand = brand
      if (model !== (props.equipment.model ?? '')) updates.model = model
      if (installDate && installDate !== props.equipment.installDate) updates.installDate = installDate
      if (warrantyEndDate && warrantyEndDate !== props.equipment.warrantyEndDate) updates.warrantyEndDate = warrantyEndDate
      if (location !== (props.equipment.location ?? '')) updates.location = location
      if (form.status !== props.equipment.status) updates.status = form.status
      if (remark !== (props.equipment.remark ?? '')) updates.remark = remark
      if (!Object.keys(updates).length) {
        emit('close')
        return
      }
      await api.updateEquipment(active, { ...updates, uid: props.equipment.uid })
    } else {
      await api.createEquipment(active, {
        customerUid,
        equipmentCode,
        equipmentName,
        brand: brand || undefined,
        model: model || undefined,
        installDate,
        warrantyEndDate,
        location: location || undefined,
        status: form.status,
        remark: remark || undefined,
      })
    }
    emit('saved')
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
    :title="editing ? '编辑设备' : '新增设备'"
    :subtitle="editing ? equipment?.equipmentCode : '租户内设备编码需保持唯一'"
    :busy="pending"
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <div class="modal-content">
        <p v-if="editing" class="form-hint">设备编码创建后不可修改；日期留空提交时将保留原值。</p>
        <fieldset class="form-section" :disabled="pending">
          <div class="form-grid">
            <div class="field field-span-2">
              <label for="equipment-customer">所属客户 <span class="required">*</span></label>
              <div v-if="loadingCustomers" class="field-static">正在加载启用客户…</div>
              <div v-else-if="customersError" class="notice-bar notice-error" role="alert">
                <span>{{ customersError }}</span>
                <button class="text-button" type="button" @click="loadCustomers">重试</button>
              </div>
              <template v-else-if="canReadCustomers">
                <select id="equipment-customer" v-model="form.customerUid" required>
                  <option value="" disabled>请选择所属客户</option>
                  <option v-if="currentCustomerMissing && equipment?.customerUid" :value="equipment.customerUid">
                    {{ equipment.customerName || equipment.customerUid }}（当前所属）
                  </option>
                  <option v-for="customer in customers" :key="customer.uid" :value="customer.uid">
                    {{ customer.name }}（{{ customer.customerCode }}）
                  </option>
                </select>
                <small v-if="!customers.length && !editing" class="field-hint">当前没有正常状态的客户，请先创建或启用客户。</small>
              </template>
              <template v-else>
                <input id="equipment-customer" v-model="form.customerUid" maxlength="32" placeholder="输入所属客户 UID" required />
                <small class="field-hint">当前账号无客户列表权限，请输入已知客户 UID。</small>
              </template>
            </div>
            <label class="field">
              <span>设备编码 <span v-if="!editing" class="required">*</span></span>
              <input v-model="form.equipmentCode" maxlength="32" placeholder="例如 EQ0010" :readonly="editing" required />
            </label>
            <label class="field">
              <span>设备名称 <span class="required">*</span></span>
              <input v-model="form.equipmentName" maxlength="128" placeholder="请输入设备名称" required />
            </label>
            <label class="field">
              <span>品牌</span>
              <input v-model="form.brand" maxlength="64" placeholder="例如 格力" />
            </label>
            <label class="field">
              <span>型号</span>
              <input v-model="form.model" maxlength="64" placeholder="例如 KFR-120" />
            </label>
            <label class="field">
              <span>设备状态</span>
              <select v-model.number="form.status">
                <option v-for="code in equipmentStatusList" :key="code" :value="code">
                  {{ equipmentStatusMeta[code].label }}
                </option>
              </select>
            </label>
            <label class="field">
              <span>安装位置</span>
              <input v-model="form.location" maxlength="255" placeholder="例如 1 号楼 3 层会议室" />
            </label>
            <label class="field">
              <span>安装日期</span>
              <input v-model="form.installDate" type="date" />
            </label>
            <label class="field">
              <span>保修截止日期</span>
              <input v-model="form.warrantyEndDate" type="date" />
            </label>
            <label class="field field-span-2">
              <span>备注</span>
              <textarea v-model="form.remark" maxlength="500" rows="2" placeholder="填写设备备注" />
            </label>
          </div>
        </fieldset>
        <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
      </div>
      <div class="modal-footer">
        <button class="button button-secondary" type="button" :disabled="pending" @click="emit('close')">取消</button>
        <button class="button button-primary" type="submit" :disabled="pending || customerPickerBlocked">
          {{ pending ? '正在保存…' : editing ? '保存修改' : '创建设备' }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
