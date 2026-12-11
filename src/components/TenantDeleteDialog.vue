<script setup lang="ts">
import { computed, ref } from 'vue'
import { api, errorMessage } from '../api'
import { session } from '../session'
import ModalDialog from './ModalDialog.vue'

const props = defineProps<{ kind: 'user' | 'role'; uid: string; name: string }>()
const emit = defineEmits<{ close: []; deleted: [] }>()
const label = computed(() => (props.kind === 'user' ? '用户' : '角色'))
const pending = ref(false)
const error = ref('')

async function confirm() {
  const active = session.value
  if (!active || pending.value) return
  pending.value = true
  error.value = ''
  try {
    const remove = props.kind === 'user' ? api.deleteUser : api.deleteRole
    await remove(active, props.uid)
    emit('deleted')
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <ModalDialog :title="`删除${label}`" :busy="pending" compact @close="emit('close')">
    <div class="modal-content">
      <p class="confirmation-text">确认删除{{ label }}「{{ name }}」？</p>
      <div v-if="kind === 'user'" class="notice-bar notice-warning">删除后将解除该用户的角色绑定，并使其当前登录失效。</div>
      <div v-else class="notice-bar notice-warning">删除后将移除该角色的菜单权限；已分配给用户的角色需先解除绑定。</div>
      <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
    </div>
    <div class="modal-footer">
      <button class="button button-secondary" type="button" :disabled="pending" @click="emit('close')">取消</button>
      <button class="button button-danger" type="button" :disabled="pending" @click="confirm">
        {{ pending ? '正在删除…' : '确认删除' }}
      </button>
    </div>
  </ModalDialog>
</template>
