<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api, errorMessage, type Equipment } from '../api'
import { equipmentStatusMeta } from '../domain'
import { hasPermission, session } from '../session'
import SlideDrawer from './SlideDrawer.vue'
import StatusBadge from './StatusBadge.vue'

const props = defineProps<{ uid: string }>()
const emit = defineEmits<{ close: []; edit: [equipment: Equipment] }>()
const equipment = ref<Equipment | null>(null)
const error = ref('')
const canUpdate = hasPermission('tenant', 'tenant:equipment:update')

async function load() {
  const active = session.value
  if (!active) return
  error.value = ''
  try {
    equipment.value = await api.equipmentDetail(active, props.uid)
  } catch (problem) {
    error.value = errorMessage(problem)
  }
}

onMounted(load)
</script>

<template>
  <SlideDrawer :title="equipment?.equipmentName || '设备详情'" :subtitle="equipment?.equipmentCode" @close="emit('close')">
    <template v-if="equipment" #meta>
      <StatusBadge
        :label="equipmentStatusMeta[equipment.status]?.label ?? String(equipment.status)"
        :tone="equipmentStatusMeta[equipment.status]?.tone"
        dot
      />
      <span v-if="equipment.brand" class="meta-tag">{{ equipment.brand }}</span>
    </template>

    <div v-if="error" class="notice-bar notice-error" role="alert">
      <span>{{ error }}</span>
      <button class="text-button" type="button" @click="load">重试</button>
    </div>

    <div v-else-if="!equipment" class="centered-state" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <span>正在加载设备详情…</span>
    </div>

    <template v-else>
      <section class="detail-section">
        <h3 class="detail-section-title">基本信息</h3>
        <dl class="detail-grid">
          <div>
            <dt>设备编码</dt>
            <dd><code>{{ equipment.equipmentCode }}</code></dd>
          </div>
          <div>
            <dt>所属客户</dt>
            <dd>{{ equipment.customerName || '—' }}</dd>
          </div>
          <div>
            <dt>品牌</dt>
            <dd>{{ equipment.brand || '—' }}</dd>
          </div>
          <div>
            <dt>型号</dt>
            <dd>{{ equipment.model || '—' }}</dd>
          </div>
          <div class="detail-span-2">
            <dt>安装位置</dt>
            <dd>{{ equipment.location || '—' }}</dd>
          </div>
        </dl>
      </section>

      <section class="detail-section">
        <h3 class="detail-section-title">维保周期与备注</h3>
        <dl class="detail-grid">
          <div>
            <dt>安装日期</dt>
            <dd class="num">{{ equipment.installDate || '—' }}</dd>
          </div>
          <div>
            <dt>保修截止日期</dt>
            <dd class="num">{{ equipment.warrantyEndDate || '—' }}</dd>
          </div>
          <div>
            <dt>创建时间</dt>
            <dd class="num">{{ equipment.createTime || '—' }}</dd>
          </div>
          <div>
            <dt>更新时间</dt>
            <dd class="num">{{ equipment.updateTime || '—' }}</dd>
          </div>
          <div class="detail-span-2">
            <dt>备注</dt>
            <dd class="preserve-lines">{{ equipment.remark || '—' }}</dd>
          </div>
        </dl>
      </section>

      <details class="tech-details">
        <summary>系统标识</summary>
        <div class="tech-details-body">
          <dl class="detail-grid">
            <div class="detail-span-2">
              <dt>设备 UID</dt>
              <dd><code>{{ equipment.uid }}</code></dd>
            </div>
            <div class="detail-span-2">
              <dt>所属客户 UID</dt>
              <dd>
                <code v-if="equipment.customerUid">{{ equipment.customerUid }}</code>
                <span v-else class="muted">—</span>
              </dd>
            </div>
          </dl>
        </div>
      </details>
    </template>

    <template #footer>
      <button class="button button-secondary" type="button" @click="emit('close')">关闭</button>
      <button v-if="equipment && canUpdate" class="button button-primary" type="button" @click="emit('edit', equipment)">编辑设备</button>
    </template>
  </SlideDrawer>
</template>
