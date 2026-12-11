<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { api, errorMessage, type Customer, type CustomerFields, type TenantStatus } from '../api'
import { session } from '../session'
import ModalDialog from './ModalDialog.vue'

const props = defineProps<{ customer?: Customer }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const editing = computed(() => !!props.customer)
const form = reactive({
  customerCode: props.customer?.customerCode ?? '',
  name: props.customer?.name ?? '',
  contactName: props.customer?.contactName ?? '',
  address: props.customer?.address ?? '',
  longitude: props.customer?.longitude != null ? String(props.customer.longitude) : '',
  latitude: props.customer?.latitude != null ? String(props.customer.latitude) : '',
  customerLevel: props.customer?.customerLevel ?? 1,
  status: props.customer?.status ?? (1 as TenantStatus),
  remark: props.customer?.remark ?? '',
})
const pending = ref(false)
const error = ref('')

function parseCoordinate(raw: string | number, min: number, max: number, label: string): number | undefined {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed) return undefined
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${label}须在 ${min} 到 ${max} 之间。`)
  }
  return value
}

async function submit() {
  const active = session.value
  if (!active || pending.value) return
  error.value = ''

  const customerCode = form.customerCode.trim()
  const name = form.name.trim()
  if (!name || (!editing.value && !customerCode)) {
    error.value = '请填写所有必填项。'
    return
  }

  let longitude: number | undefined
  let latitude: number | undefined
  try {
    longitude = parseCoordinate(form.longitude, -180, 180, '经度')
    latitude = parseCoordinate(form.latitude, -90, 90, '纬度')
  } catch (problem) {
    error.value = problem instanceof Error ? problem.message : '坐标格式不正确。'
    return
  }

  const contactName = form.contactName.trim()
  const address = form.address.trim()
  const remark = form.remark.trim()

  pending.value = true
  try {
    if (props.customer) {
      const updates: CustomerFields = {}
      if (name !== props.customer.name) updates.name = name
      if (contactName !== (props.customer.contactName ?? '')) updates.contactName = contactName
      if (address !== (props.customer.address ?? '')) updates.address = address
      if (longitude !== undefined && longitude !== props.customer.longitude) updates.longitude = longitude
      if (latitude !== undefined && latitude !== props.customer.latitude) updates.latitude = latitude
      if (form.customerLevel !== props.customer.customerLevel) updates.customerLevel = form.customerLevel
      if (form.status !== props.customer.status) updates.status = form.status
      if (remark !== (props.customer.remark ?? '')) updates.remark = remark
      if (!Object.keys(updates).length) {
        emit('close')
        return
      }
      await api.updateCustomer(active, { ...updates, uid: props.customer.uid })
    } else {
      await api.createCustomer(active, {
        customerCode,
        name,
        contactName: contactName || undefined,
        address: address || undefined,
        longitude,
        latitude,
        customerLevel: form.customerLevel,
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
</script>

<template>
  <ModalDialog
    :title="editing ? '编辑客户' : '新增客户'"
    :subtitle="editing ? customer?.customerCode : '租户内客户编码需保持唯一'"
    :busy="pending"
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <div class="modal-content">
        <p v-if="editing" class="form-hint">客户编码创建后不可修改；经纬度留空提交时将保留原值。</p>
        <fieldset class="form-section" :disabled="pending">
          <div class="form-grid">
            <label class="field field-span-2">
              <span>客户名称 <span class="required">*</span></span>
              <input v-model="form.name" maxlength="128" placeholder="请输入客户名称" required />
            </label>
            <label class="field">
              <span>客户编码 <span v-if="!editing" class="required">*</span></span>
              <input v-model="form.customerCode" maxlength="32" placeholder="例如 CUS0010" :readonly="editing" required />
            </label>
            <label class="field">
              <span>联系人</span>
              <input v-model="form.contactName" maxlength="64" placeholder="请输入联系人姓名" />
            </label>
            <label class="field">
              <span>客户等级</span>
              <select v-model.number="form.customerLevel">
                <option v-for="level in 9" :key="level" :value="level">{{ level }} 级</option>
              </select>
            </label>
            <label class="field">
              <span>状态</span>
              <select v-model="form.status">
                <option :value="1">正常</option>
                <option :value="0">停用</option>
              </select>
            </label>
            <label class="field field-span-2">
              <span>地址</span>
              <input v-model="form.address" maxlength="255" placeholder="请输入客户服务地址" />
            </label>
            <label class="field">
              <span>经度</span>
              <input v-model="form.longitude" type="number" step="0.000001" min="-180" max="180" placeholder="-180 ~ 180" />
            </label>
            <label class="field">
              <span>纬度</span>
              <input v-model="form.latitude" type="number" step="0.000001" min="-90" max="90" placeholder="-90 ~ 90" />
            </label>
            <label class="field field-span-2">
              <span>备注</span>
              <textarea v-model="form.remark" maxlength="500" rows="2" placeholder="填写客户备注" />
            </label>
          </div>
        </fieldset>
        <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
      </div>
      <div class="modal-footer">
        <button class="button button-secondary" type="button" :disabled="pending" @click="emit('close')">取消</button>
        <button class="button button-primary" type="submit" :disabled="pending">{{ pending ? '正在保存…' : editing ? '保存修改' : '创建客户' }}</button>
      </div>
    </form>
  </ModalDialog>
</template>
