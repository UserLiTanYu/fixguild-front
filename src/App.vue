<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, ExternalLink, LogOut, Menu, UserRound, X } from '@lucide/vue'
import BrandMark from './components/BrandMark.vue'
import ServiceStatus from './components/ServiceStatus.vue'
import { api, clientNames, errorMessage } from './api'
import { workspacePages, type WorkspacePage } from './navigation'
import { canOpenPage, clearSession, hasAnyPermission, homeRoute, refreshSession, session, userAuth, userInfo } from './session'

const route = useRoute()
const router = useRouter()
const bootstrapError = ref('')
const menuOpen = ref(false)
const signingOut = ref(false)
const logoutError = ref('')
const clientLabel = computed(() => (session.value ? `${clientNames[session.value.client]}控制台` : ''))
const visiblePages = computed(() => workspacePages.filter((page) => hasAnyPermission(page.client, page.permissions)))
const groupedNav = computed(() => visiblePages.value.some((page) => !!page.group))
const navGroups = computed(() => {
  const groups: { label: string; pages: WorkspacePage[] }[] = []
  for (const page of visiblePages.value) {
    const label = page.group || clientLabel.value
    const existing = groups.find((entry) => entry.label === label)
    if (existing) existing.pages.push(page)
    else groups.push({ label, pages: [page] })
  }
  return groups
})
const displayName = computed(() => userInfo.value?.nickname || userInfo.value?.username || '当前用户')

async function loadSession() {
  bootstrapError.value = ''
  try {
    await refreshSession()
  } catch (error) {
    if (session.value) bootstrapError.value = errorMessage(error)
  }
}

async function logout() {
  const active = session.value
  if (!active || signingOut.value) return
  signingOut.value = true
  logoutError.value = ''
  try {
    await api.logout(active)
    if (session.value === active) clearSession()
  } catch (error) {
    if (session.value === active) {
      logoutError.value = errorMessage(error)
      menuOpen.value = false
    }
  } finally {
    signingOut.value = false
  }
}

onMounted(loadSession)
watch(session, (value) => {
  if (!value) {
    logoutError.value = ''
    void router.replace('/login')
  }
})
watch([userAuth, () => route.path], ([auth, path]) => {
  if (auth && !canOpenPage(path)) void router.replace(homeRoute())
})
watch(
  () => route.path,
  () => {
    menuOpen.value = false
  },
)
</script>

<template>
  <RouterView v-if="route.path === '/login'" />
  <div v-else-if="session" class="app-shell" @keydown.esc="menuOpen = false">
    <button
      v-if="menuOpen"
      class="mobile-overlay"
      type="button"
      aria-label="关闭导航"
      @click="menuOpen = false"
    ></button>
    <aside id="app-navigation" class="sidebar" :class="{ 'sidebar-open': menuOpen }">
      <div class="sidebar-heading">
        <BrandMark />
        <button class="sidebar-close icon-button icon-button-sm" type="button" aria-label="关闭导航" @click="menuOpen = false">
          <X :size="18" />
        </button>
      </div>
      <div class="sidebar-nav">
        <template v-if="groupedNav">
          <div v-for="group in navGroups" :key="group.label" class="sidebar-section">
            <p class="sidebar-label">{{ group.label }}</p>
            <nav :aria-label="group.label">
              <RouterLink v-for="page in group.pages" :key="page.path" :to="page.path" class="nav-link">
                <component :is="page.icon" :size="16" />{{ page.title }}
              </RouterLink>
            </nav>
          </div>
          <div class="sidebar-section">
            <p class="sidebar-label">个人中心</p>
            <nav aria-label="个人中心">
              <RouterLink to="/account" class="nav-link"><UserRound :size="16" />我的账号</RouterLink>
            </nav>
          </div>
        </template>
        <div v-else class="sidebar-section">
          <p class="sidebar-label">{{ clientLabel }}</p>
          <nav aria-label="主导航">
            <RouterLink v-for="page in visiblePages" :key="page.path" :to="page.path" class="nav-link">
              <component :is="page.icon" :size="16" />{{ page.title }}
            </RouterLink>
            <RouterLink to="/account" class="nav-link"><UserRound :size="16" />我的账号</RouterLink>
          </nav>
        </div>
      </div>
      <div class="sidebar-footer">
        <a v-if="session.client === 'platform'" class="sidebar-doc" href="/doc.html" target="_blank" rel="noopener">
          <span>接口文档</span>
          <ExternalLink :size="14" />
        </a>
        <button class="sidebar-doc" type="button" :disabled="signingOut" @click="logout">
          <span>{{ signingOut ? '正在退出…' : '退出登录' }}</span>
          <LogOut :size="15" />
        </button>
      </div>
    </aside>

    <div class="app-body">
      <header class="topbar">
        <div class="breadcrumb">
          <button
            class="mobile-menu icon-button icon-button-sm"
            type="button"
            aria-label="打开导航"
            aria-controls="app-navigation"
            :aria-expanded="menuOpen"
            @click="menuOpen = !menuOpen"
          >
            <Menu :size="20" />
          </button>
          <span class="breadcrumb-root">{{ clientLabel }}</span>
          <ChevronRight class="breadcrumb-divider" :size="14" aria-hidden="true" />
          <span class="breadcrumb-current">{{ route.meta.title }}</span>
        </div>
        <div class="topbar-actions">
          <ServiceStatus />
          <RouterLink class="header-user" to="/account" aria-label="查看我的账号">
            <span class="avatar" aria-hidden="true">{{ Array.from(displayName)[0] }}</span>
            <span class="header-name">{{ displayName }}</span>
          </RouterLink>
        </div>
      </header>

      <main class="page-main">
        <div v-if="logoutError" class="notice-bar notice-error session-error" role="alert">
          <span>退出登录失败。{{ logoutError }}</span>
          <button type="button" class="text-button" @click="logout">重试退出</button>
        </div>
        <div v-if="bootstrapError" class="panel centered-state" role="alert">
          <p>{{ bootstrapError }}</p>
          <button class="button button-secondary button-sm" type="button" @click="loadSession">重试</button>
        </div>
        <RouterView v-else-if="userAuth && canOpenPage(route.path)" />
        <div v-else class="panel centered-state" role="status">
          <span class="spinner" aria-hidden="true"></span>
          <span>正在读取账号与权限…</span>
        </div>
      </main>
    </div>
  </div>
</template>
