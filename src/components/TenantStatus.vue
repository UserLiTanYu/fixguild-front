<script setup lang="ts">
import type { TenantStatus } from '../api'
import StatusBadge from './StatusBadge.vue'

defineProps<{ status: TenantStatus }>()
</script>

<template>
  <StatusBadge :label="status === 1 ? '启用' : '停用'" :tone="status === 1 ? 'green' : 'neutral'" dot />
</template>
