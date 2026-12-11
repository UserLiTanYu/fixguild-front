<script setup lang="ts">
import { Plus, Trash2 } from '@lucide/vue'
import type { WorkOrderAttachmentTypeCode } from '../api'
import { attachmentTypeList, workOrderAttachmentTypeLabels } from '../domain'

export interface AttachmentDraftItem {
  id?: number | string
  fileName: string
  fileKey: string
  attachmentType: WorkOrderAttachmentTypeCode
  fileSize: string
}

let nextDraftId = 1

const props = withDefaults(
  defineProps<{
    modelValue: AttachmentDraftItem[]
    title?: string
    addLabel?: string
    hint?: string
    emptyText?: string
    disabled?: boolean
    minItems?: number
    maxItems?: number
  }>(),
  {
    title: '附件',
    addLabel: '添加附件',
    hint: '',
    emptyText: '暂无附件，需要时点击右上角添加。',
    disabled: false,
    minItems: 0,
    maxItems: 20,
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: AttachmentDraftItem[]] }>()

function addItem() {
  if (props.disabled || props.modelValue.length >= props.maxItems) return
  emit('update:modelValue', [
    ...props.modelValue,
    {
      id: `att-${nextDraftId++}`,
      fileName: '',
      fileKey: '',
      attachmentType: 1,
      fileSize: '',
    },
  ])
}

function removeItem(index: number) {
  if (props.disabled || props.modelValue.length <= props.minItems) return
  emit(
    'update:modelValue',
    props.modelValue.filter((_, idx) => idx !== index),
  )
}

function updateItem<K extends keyof AttachmentDraftItem>(index: number, key: K, value: AttachmentDraftItem[K]) {
  emit(
    'update:modelValue',
    props.modelValue.map((item, idx) => (idx === index ? { ...item, [key]: value } : item)),
  )
}
</script>

<template>
  <div class="attachment-editor">
    <div class="attachment-editor-head">
      <span class="attachment-editor-title">{{ title }}</span>
      <button
        class="button button-secondary button-sm"
        type="button"
        :disabled="disabled || modelValue.length >= maxItems"
        @click="addItem"
      >
        <Plus :size="14" />{{ addLabel }}
      </button>
    </div>

    <p v-if="hint" class="form-note">{{ hint }}</p>

    <p v-if="!modelValue.length" class="form-note">{{ emptyText }}</p>

    <div v-else class="attachment-rows">
      <div v-for="(item, index) in modelValue" :key="item.id ?? index" class="attachment-row">
        <label class="field">
          <span>文件名<span class="required">*</span></span>
          <input
            :value="item.fileName"
            maxlength="255"
            placeholder="例如 repair-photo.jpg"
            required
            :disabled="disabled"
            @input="updateItem(index, 'fileName', ($event.target as HTMLInputElement).value)"
          />
        </label>

        <label class="field">
          <span>存储路径 / 编号<span class="required">*</span></span>
          <input
            :value="item.fileKey"
            maxlength="500"
            placeholder="例如 workorder/2026/12/photo.jpg"
            required
            :disabled="disabled"
            @input="updateItem(index, 'fileKey', ($event.target as HTMLInputElement).value)"
          />
        </label>

        <label class="field">
          <span>类型</span>
          <select
            :value="item.attachmentType"
            :disabled="disabled"
            @change="updateItem(index, 'attachmentType', Number(($event.target as HTMLSelectElement).value) as WorkOrderAttachmentTypeCode)"
          >
            <option v-for="code in attachmentTypeList" :key="code" :value="code">
              {{ workOrderAttachmentTypeLabels[code] }}
            </option>
          </select>
        </label>

        <label class="field">
          <span>大小（字节）</span>
          <input
            :value="item.fileSize"
            type="number"
            min="0"
            step="1"
            placeholder="可选"
            :disabled="disabled"
            @input="updateItem(index, 'fileSize', ($event.target as HTMLInputElement).value)"
          />
        </label>

        <button
          class="icon-button attachment-remove"
          type="button"
          :disabled="disabled || modelValue.length <= minItems"
          :aria-label="`移除第 ${index + 1} 条附件`"
          title="移除附件"
          @click="removeItem(index)"
        >
          <Trash2 :size="15" />
        </button>
      </div>
    </div>
  </div>
</template>
