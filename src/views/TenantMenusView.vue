<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import { RefreshCw } from '@lucide/vue'
import { api, errorMessage, type MenuNode } from '../api'
import { session } from '../session'
import MenuTree from '../components/MenuTree.vue'
import PageHeader from '../components/PageHeader.vue'

const menus = shallowRef<MenuNode[]>([])
const loading = ref(true)
const error = ref('')

async function loadMenus() {
  const active = session.value
  if (!active) return
  loading.value = true
  error.value = ''
  try {
    menus.value = await api.tenantMenus(active)
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    loading.value = false
  }
}

onMounted(loadMenus)
</script>

<template>
  <div class="page-content">
    <PageHeader title="菜单管理">
      <template #actions>
        <button class="button button-secondary" type="button" :disabled="loading" @click="loadMenus">
          <RefreshCw :size="15" />刷新
        </button>
      </template>
    </PageHeader>

    <section class="panel" aria-label="租户菜单树">
      <div v-if="loading" class="centered-state table-state" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <span>正在加载菜单…</span>
      </div>
      <div v-else-if="error" class="centered-state table-state" role="alert">
        <p>{{ error }}</p>
        <button class="button button-secondary button-sm" type="button" @click="loadMenus">重新加载</button>
      </div>
      <div v-else-if="!menus.length" class="centered-state table-state">
        <p class="table-state-title">暂无菜单数据</p>
        <p class="table-state-desc">当前租户还没有可用的目录、菜单或按钮权限项。</p>
      </div>
      <div v-else class="menu-panel-content">
        <MenuTree :nodes="menus" details />
      </div>
    </section>
  </div>
</template>
