<script setup lang="ts">
import { ref } from 'vue'
import { api, errorMessage, type Technician, type TechnicianStatusCode } from '../api'
import { technicianStatusList, technicianStatusMeta } from '../domain'
import { session } from '../session'
import ModalDialog from './ModalDialog.vue'
import StatusBadge from './StatusBadge.vue'

const props = defineProps<{ technician: Technician }>()
const emit = defineEmits<{ close: []; saved: [message: string] }>()
const nextStatus = ref<TechnicianStatusCode>(props.technician.status)
const pending = ref(false)
const error = ref('')

async function confirm() {
  const active = session.value
  if (!active || pending.value) return
  if (nextStatus.value === props.technician.status) {
    emit('close')
    return
  }
  pending.value = true
  error.value = ''
  try {
    await api.setTechnicianStatus(active, props.technician.uid, nextStatus.value)
    emit('saved', `技师「${props.technician.name}」状态已更新为${technicianStatusMeta[nextStatus.value].label}`)
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <ModalDialog title="变更技师状态" :subtitle="`${technician.name}（${technician.technicianCode}）`" :busy="pending" compact @close="emit('close')">
    <form @submit.prevent="confirm">
      <div class="modal-content">
        <div class="field">
          <span>当前状态</span>
          <div>
            <StatusBadge
              :label="technicianStatusMeta[technician.status]?.label ?? String(technician.status)"
              :tone="technicianStatusMeta[technician.status]?.tone"
              dot
            />
          </div>
        </div>
        <label class="field">
          <span>目标状态 <span class="required">*</span></span>
          <select v-model.number="nextStatus" :disabled="pending" required>
            <option v-for="code in technicianStatusList" :key="code" :value="code">
              {{ technicianStatusMeta[code].label }}
            </option>
          </select>
        </label>
        <p class="form-hint">设为「可接单」且未达并行上限时可参与派单；停用后将不再接收新工单。</p>
        <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
      </div>
      <div class="modal-footer">
        <button class="button button-secondary" type="button" :disabled="pending" @click="emit('close')">取消</button>
        <button
          class="button"
          :class="nextStatus === 4 ? 'button-danger' : 'button-primary'"
          type="submit"
          :disabled="pending || nextStatus === technician.status"
        >
          {{ pending ? '正在提交…' : '确认变更' }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
