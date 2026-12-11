<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { AlertTriangle } from '@lucide/vue'
import { api } from '../api'

const status = ref<'checking' | 'up' | 'down'>('checking')

async function check() {
  status.value = 'checking'
  try {
    status.value = (await api.health()) === 'UP' ? 'up' : 'down'
  } catch {
    status.value = 'down'
  }
}

onMounted(check)
</script>

<template>
  <button v-if="status === 'down'" class="service-status" type="button" @click="check">
    <AlertTriangle :size="14" aria-hidden="true" />服务连接异常，点击重试
  </button>
</template>
