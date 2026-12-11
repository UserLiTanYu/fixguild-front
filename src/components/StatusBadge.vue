<script setup lang="ts">
import type { BadgeTone } from '../domain'

defineProps<{ label: string; tone?: BadgeTone; dot?: boolean }>()
</script>

<template>
  <span class="status-badge" :class="`tone-${tone ?? 'neutral'}`">
    <span v-if="dot" class="status-dot" aria-hidden="true"></span>{{ label }}
  </span>
</template>
