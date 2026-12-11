<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId } from 'vue'
import { MoreHorizontal } from '@lucide/vue'

export interface RowActionItem {
  label: string
  danger?: boolean
  disabled?: boolean
  onSelect?: () => void
}

withDefaults(
  defineProps<{
    items: RowActionItem[]
    label?: string
  }>(),
  {
    label: '更多操作',
  },
)

const emit = defineEmits<{ select: [item: RowActionItem, index: number] }>()

const open = ref(false)
const positioned = ref(false)
const triggerRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLDivElement | null>(null)
const menuStyle = ref<{ top: string; left: string }>({ top: '0px', left: '0px' })
const menuId = useId()

function detachListeners() {
  document.removeEventListener('pointerdown', onPointerDown, true)
  document.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('scroll', close, true)
  window.removeEventListener('resize', close)
}

function attachListeners() {
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('keydown', onKeyDown)
  window.addEventListener('scroll', close, true)
  window.addEventListener('resize', close)
}

function close() {
  if (!open.value) return
  open.value = false
  positioned.value = false
  detachListeners()
}

function onPointerDown(event: PointerEvent) {
  const target = event.target as Node | null
  if (!target) return
  if (triggerRef.value?.contains(target) || menuRef.value?.contains(target)) return
  close()
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  close()
  triggerRef.value?.focus()
}

async function openMenu() {
  const trigger = triggerRef.value
  if (!trigger) return
  positioned.value = false
  open.value = true
  attachListeners()

  await nextTick()
  const menu = menuRef.value
  if (!menu || !open.value) return

  const rect = trigger.getBoundingClientRect()
  const menuRect = menu.getBoundingClientRect()
  const gap = 4
  const margin = 8

  const fitsBelow = rect.bottom + gap + menuRect.height <= window.innerHeight - margin
  const fitsAbove = rect.top - gap - menuRect.height >= margin

  let top = rect.bottom + gap
  if (!fitsBelow && fitsAbove) {
    top = rect.top - gap - menuRect.height
  } else {
    top = Math.max(margin, Math.min(top, window.innerHeight - menuRect.height - margin))
  }

  let left = rect.right - menuRect.width
  left = Math.max(margin, Math.min(left, window.innerWidth - menuRect.width - margin))

  menuStyle.value = { top: `${Math.round(top)}px`, left: `${Math.round(left)}px` }
  positioned.value = true
}

function toggle() {
  if (open.value) {
    close()
  } else {
    void openMenu()
  }
}

function handleSelect(item: RowActionItem, index: number) {
  if (item.disabled) return
  close()
  item.onSelect?.()
  emit('select', item, index)
}

onBeforeUnmount(detachListeners)
</script>

<template>
  <button
    v-if="items.length"
    ref="triggerRef"
    class="icon-button row-menu-trigger"
    type="button"
    :aria-label="label"
    aria-haspopup="menu"
    :aria-expanded="open"
    :aria-controls="open ? menuId : undefined"
    @click.stop="toggle"
  >
    <MoreHorizontal :size="16" />
  </button>

  <Teleport to="body">
    <div
      v-if="open"
      :id="menuId"
      ref="menuRef"
      class="row-menu-popover"
      role="menu"
      :style="{
        top: menuStyle.top,
        left: menuStyle.left,
        visibility: positioned ? 'visible' : 'hidden',
      }"
    >
      <button
        v-for="(item, index) in items"
        :key="`${item.label}-${index}`"
        class="row-menu-item"
        :class="{ 'row-menu-item-danger': item.danger }"
        type="button"
        role="menuitem"
        :disabled="item.disabled"
        @click="handleSelect(item, index)"
      >
        {{ item.label }}
      </button>
    </div>
  </Teleport>
</template>
