<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api, errorMessage, type Tenant } from '../api'
import { canManageTenant, session } from '../session'
import SlideDrawer from './SlideDrawer.vue'
import TenantStatus from './TenantStatus.vue'

const props = defineProps<{ uid: string }>()
const emit = defineEmits<{ close: []; edit: [tenant: Tenant] }>()
const tenant = ref<Tenant | null>(null)
const error = ref('')

async function load() {
  const active = session.value
  if (!active) return
  error.value = ''
  try {
    tenant.value = await api.tenantDetail(active, props.uid)
  } catch (problem) {
    error.value = errorMessage(problem)
  }
}

onMounted(load)
</script>

<template>
  <SlideDrawer title="租户详情" :subtitle="tenant?.tenantName" @close="emit('close')">
    <template v-if="tenant" #meta>
      <TenantStatus :status="tenant.status" />
    </template>

    <div v-if="error" class="notice-bar notice-error" role="alert">
      <span>{{ error }}</span>
      <button class="text-button" type="button" @click="load">重试</button>
    </div>

    <div v-else-if="!tenant" class="centered-state" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <span>正在加载租户详情…</span>
    </div>

    <template v-else>
      <section class="detail-section">
        <h3 class="detail-section-title">基本信息</h3>
        <dl class="detail-grid">
          <div>
            <dt>租户名称</dt>
            <dd>{{ tenant.tenantName }}</dd>
          </div>
          <div>
            <dt>租户编码</dt>
            <dd><code>{{ tenant.tenantCode }}</code></dd>
          </div>
          <div>
            <dt>联系人</dt>
            <dd>{{ tenant.contactName || '—' }}</dd>
          </div>
          <div>
            <dt>联系手机号</dt>
            <dd class="num">{{ tenant.contactMobile || '—' }}</dd>
          </div>
          <div>
            <dt>最大用户数</dt>
            <dd class="num">{{ tenant.maxUserCount ?? '—' }}</dd>
          </div>
          <div>
            <dt>到期时间</dt>
            <dd class="num">{{ tenant.expireTime || '长期有效' }}</dd>
          </div>
          <div class="detail-span-2">
            <dt>备注</dt>
            <dd class="preserve-lines">{{ tenant.remark || '—' }}</dd>
          </div>
        </dl>
      </section>

      <section class="detail-section">
        <h3 class="detail-section-title">时间记录</h3>
        <dl class="detail-grid">
          <div>
            <dt>创建时间</dt>
            <dd class="num">{{ tenant.createTime || '—' }}</dd>
          </div>
          <div>
            <dt>更新时间</dt>
            <dd class="num">{{ tenant.updateTime || '—' }}</dd>
          </div>
        </dl>
      </section>

      <details class="tech-details">
        <summary>系统标识</summary>
        <div class="tech-details-body">
          <dl class="detail-grid">
            <div class="detail-span-2">
              <dt>租户 UID</dt>
              <dd><code>{{ tenant.uid }}</code></dd>
            </div>
          </dl>
        </div>
      </details>
    </template>

    <template #footer>
      <button class="button button-secondary" type="button" @click="emit('close')">关闭</button>
      <button v-if="tenant && canManageTenant('update')" class="button button-primary" type="button" @click="emit('edit', tenant)">
        编辑租户
      </button>
    </template>
  </SlideDrawer>
</template>
