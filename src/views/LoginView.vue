<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { Eye, EyeOff } from '@lucide/vue'
import BrandMark from '../components/BrandMark.vue'
import ServiceStatus from '../components/ServiceStatus.vue'
import { clientNames, errorMessage, type Client } from '../api'
import { homeRoute, sessionNotice, signIn } from '../session'

const router = useRouter()
const client = ref<Client>('platform')
const username = ref('')
const password = ref('')
const tenantCode = ref('')
const showPassword = ref(false)
const pending = ref(false)
const error = ref('')
const clientList: readonly Client[] = ['platform', 'tenant', 'technician']

function selectClient(value: Client) {
  if (value === client.value) return
  client.value = value
  password.value = ''
  showPassword.value = false
  error.value = ''
}

async function submit() {
  if (pending.value) return
  error.value = ''
  sessionNotice.value = ''
  if (!username.value.trim() || !password.value.trim() || (client.value !== 'platform' && !tenantCode.value.trim())) {
    error.value = '请填写所有登录信息。'
    return
  }

  pending.value = true
  try {
    await signIn(
      client.value,
      username.value.trim(),
      password.value,
      client.value === 'platform' ? undefined : tenantCode.value.trim(),
    )
    password.value = ''
    await router.replace(homeRoute())
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <main class="login-page" aria-labelledby="login-title">
    <div class="login-status">
      <ServiceStatus />
    </div>
    <section class="login-card">
      <header class="login-header">
        <BrandMark />
        <h1 id="login-title" class="sr-only">登录匠盟维保管理系统</h1>
        <p class="login-subtitle">设备维保与工单协作系统</p>
      </header>

      <div class="login-switch" role="group" aria-label="登录端">
        <button
          v-for="code in clientList"
          :key="code"
          type="button"
          :aria-pressed="client === code"
          :disabled="pending"
          @click="selectClient(code)"
        >
          {{ clientNames[code] }}端
        </button>
      </div>

      <form class="login-form" @submit.prevent="submit">
        <label v-if="client !== 'platform'" class="field">
          <span>租户编码</span>
          <input
            v-model="tenantCode"
            name="tenantCode"
            placeholder="请输入租户编码"
            maxlength="32"
            autocomplete="off"
            required
            :disabled="pending"
          />
        </label>

        <label class="field">
          <span>用户名</span>
          <input
            v-model="username"
            name="username"
            placeholder="请输入用户名"
            maxlength="64"
            autocomplete="username"
            required
            :disabled="pending"
          />
        </label>

        <div class="field">
          <label for="login-password">密码</label>
          <div class="input-password">
            <input
              id="login-password"
              v-model="password"
              name="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="请输入密码"
              maxlength="64"
              autocomplete="current-password"
              required
              :disabled="pending"
            />
            <button
              class="icon-button password-toggle"
              type="button"
              :aria-label="showPassword ? '隐藏密码' : '显示密码'"
              @click="showPassword = !showPassword"
            >
              <EyeOff v-if="showPassword" :size="16" />
              <Eye v-else :size="16" />
            </button>
          </div>
        </div>

        <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
        <div v-else-if="sessionNotice" class="notice-bar notice-warning" role="status">{{ sessionNotice }}</div>

        <button class="button button-primary login-submit" type="submit" :disabled="pending">
          {{ pending ? '正在登录…' : '登录' }}
        </button>
      </form>

      <p class="login-help">需要账号或忘记密码？请联系对应的管理员。</p>
    </section>
  </main>
</template>
