<script setup lang="ts">
import { computed, ref } from 'vue'
import { api, errorMessage, type TenantUser } from '../api'
import { session } from '../session'
import ModalDialog from './ModalDialog.vue'

const props = defineProps<{ user: TenantUser; action: 'status' | 'reset' }>()
const emit = defineEmits<{ close: []; saved: [message: string]; reset: [username: string, password: string] }>()
const nextStatus = computed(() => (props.user.status === 1 ? 0 : 1))
const title = computed(() => (props.action === 'reset' ? '重置密码' : nextStatus.value === 1 ? '启用用户' : '停用用户'))
const confirmLabel = computed(() => (props.action === 'reset' ? '确认重置' : nextStatus.value === 1 ? '确认启用' : '确认停用'))
const pending = ref(false)
const error = ref('')

async function confirm() {
  const active = session.value
  if (!active || pending.value) return
  pending.value = true
  error.value = ''
  try {
    if (props.action === 'reset') {
      const result = await api.resetUserPassword(active, props.user.uid)
      emit('reset', result.username, result.newPassword)
    } else {
      await api.setUserStatus(active, props.user.uid, nextStatus.value)
      emit('saved', nextStatus.value === 1 ? '用户已启用' : '用户已停用')
    }
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <ModalDialog :title="title" :busy="pending" compact @close="emit('close')">
    <div class="modal-content">
      <p v-if="action === 'reset'" class="confirmation-text">确认重置账号「{{ user.username }}」的登录密码？</p>
      <p v-else class="confirmation-text">确认{{ nextStatus === 1 ? '启用' : '停用' }}账号「{{ user.username }}」？</p>
      <div v-if="action === 'reset'" class="notice-bar notice-warning">重置后该用户将立即退出登录，新密码仅显示一次。</div>
      <div v-else-if="nextStatus === 0" class="notice-bar notice-warning">停用后该用户将立即退出登录，重新启用后方可继续登录。</div>
      <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
    </div>
    <div class="modal-footer">
      <button class="button button-secondary" type="button" :disabled="pending" @click="emit('close')">取消</button>
      <button
        class="button"
        :class="action === 'status' && nextStatus === 1 ? 'button-primary' : 'button-danger'"
        type="button"
        :disabled="pending"
        @click="confirm"
      >
        {{ pending ? '正在提交…' : confirmLabel }}
      </button>
    </div>
  </ModalDialog>
</template>
