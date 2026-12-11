<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>()
</script>

<template>
  <header class="page-header">
    <div class="page-header-main">
      <div class="page-header-title-row">
        <h1>{{ title }}</h1>
        <slot name="meta" />
      </div>
      <p v-if="subtitle" class="page-header-subtitle">{{ subtitle }}</p>
      <slot />
    </div>
    <div v-if="$slots.actions" class="page-header-actions">
      <slot name="actions" />
    </div>
  </header>
</template>
