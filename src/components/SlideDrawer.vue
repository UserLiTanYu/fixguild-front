<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'
import { X } from '@lucide/vue'

const props = defineProps<{ title: string; subtitle?: string; busy?: boolean; wide?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()

function onDialogClick(event: MouseEvent) {
  if (event.target === dialog.value && !props.busy) {
    emit('close')
  }
}

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog
    ref="dialog"
    class="drawer"
    :class="{ 'drawer-wide': wide }"
    :aria-labelledby="titleId"
    @cancel.prevent="!busy && emit('close')"
    @click="onDialogClick"
  >
    <div class="drawer-header">
      <div class="drawer-header-main">
        <h2 :id="titleId" class="drawer-title">{{ title }}</h2>
        <p v-if="subtitle" class="drawer-subtitle">{{ subtitle }}</p>
        <div v-if="$slots.meta" class="drawer-meta">
          <slot name="meta" />
        </div>
      </div>
      <button class="icon-button modal-close" type="button" aria-label="关闭" :disabled="busy" @click="emit('close')">
        <X :size="18" />
      </button>
    </div>
    <div class="drawer-body">
      <slot />
    </div>
    <div v-if="$slots.footer" class="drawer-footer">
      <slot name="footer" />
    </div>
  </dialog>
</template>
