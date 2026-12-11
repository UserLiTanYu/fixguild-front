<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api, errorMessage, type Customer } from '../api'
import { hasPermission, session } from '../session'
import SlideDrawer from './SlideDrawer.vue'
import StatusBadge from './StatusBadge.vue'

const props = defineProps<{ uid: string }>()
const emit = defineEmits<{ close: []; edit: [customer: Customer] }>()
const customer = ref<Customer | null>(null)
const error = ref('')
const canUpdate = hasPermission('tenant', 'tenant:customer:update')

async function load() {
  const active = session.value
  if (!active) return
  error.value = ''
  try {
    customer.value = await api.customerDetail(active, props.uid)
  } catch (problem) {
    error.value = errorMessage(problem)
  }
}

onMounted(load)
</script>

<template>
  <SlideDrawer :title="customer?.name || '客户详情'" :subtitle="customer?.customerCode" @close="emit('close')">
    <template v-if="customer" #meta>
      <StatusBadge :label="customer.status === 1 ? '正常' : '停用'" :tone="customer.status === 1 ? 'green' : 'neutral'" dot />
      <span class="meta-tag">{{ customer.customerLevel != null ? `${customer.customerLevel} 级` : '未分级' }}</span>
    </template>

    <div v-if="error" class="notice-bar notice-error" role="alert">
      <span>{{ error }}</span>
      <button class="text-button" type="button" @click="load">重试</button>
    </div>

    <div v-else-if="!customer" class="centered-state" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <span>正在加载客户详情…</span>
    </div>

    <template v-else>
      <section class="detail-section">
        <h3 class="detail-section-title">基本信息</h3>
        <dl class="detail-grid">
          <div>
            <dt>客户名称</dt>
            <dd>{{ customer.name }}</dd>
          </div>
          <div>
            <dt>客户编码</dt>
            <dd><code>{{ customer.customerCode }}</code></dd>
          </div>
          <div>
            <dt>联系人</dt>
            <dd>{{ customer.contactName || '—' }}</dd>
          </div>
          <div>
            <dt>客户等级</dt>
            <dd>{{ customer.customerLevel != null ? `${customer.customerLevel} 级` : '—' }}</dd>
          </div>
        </dl>
      </section>

      <section class="detail-section">
        <h3 class="detail-section-title">服务地址与备注</h3>
        <dl class="detail-grid">
          <div class="detail-span-2">
            <dt>地址</dt>
            <dd>{{ customer.address || '—' }}</dd>
          </div>
          <div>
            <dt>经度</dt>
            <dd class="num">{{ customer.longitude ?? '—' }}</dd>
          </div>
          <div>
            <dt>纬度</dt>
            <dd class="num">{{ customer.latitude ?? '—' }}</dd>
          </div>
          <div class="detail-span-2">
            <dt>备注</dt>
            <dd class="preserve-lines">{{ customer.remark || '—' }}</dd>
          </div>
        </dl>
      </section>

      <section class="detail-section">
        <h3 class="detail-section-title">记录时间</h3>
        <dl class="detail-grid">
          <div>
            <dt>创建时间</dt>
            <dd class="num">{{ customer.createTime || '—' }}</dd>
          </div>
          <div>
            <dt>更新时间</dt>
            <dd class="num">{{ customer.updateTime || '—' }}</dd>
          </div>
        </dl>
      </section>

      <details class="tech-details">
        <summary>系统标识</summary>
        <div class="tech-details-body">
          <dl class="detail-grid">
            <div class="detail-span-2">
              <dt>客户 UID</dt>
              <dd><code>{{ customer.uid }}</code></dd>
            </div>
          </dl>
        </div>
      </details>
    </template>

    <template #footer>
      <button class="button button-secondary" type="button" @click="emit('close')">关闭</button>
      <button v-if="customer && canUpdate" class="button button-primary" type="button" @click="emit('edit', customer)">编辑客户</button>
    </template>
  </SlideDrawer>
</template>
