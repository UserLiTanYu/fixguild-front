<script setup lang="ts">
import { computed, reactive, ref, shallowRef } from 'vue'
import { Check, LockKeyhole, Plus, RefreshCw, Search } from '@lucide/vue'
import { api, errorMessage, type RoleFilters, type TenantRole, type TenantStatus as Status } from '../api'
import { dataScopeLabels } from '../domain'
import { hasPermission, refreshSession, session } from '../session'
import { usePagedList } from '../usePagedList'
import PageHeader from '../components/PageHeader.vue'
import PagedTable from '../components/PagedTable.vue'
import RoleForm from '../components/RoleForm.vue'
import RoleMenusDialog from '../components/RoleMenusDialog.vue'
import RowActionsMenu, { type RowActionItem } from '../components/RowActionsMenu.vue'
import TenantDeleteDialog from '../components/TenantDeleteDialog.vue'
import TenantStatus from '../components/TenantStatus.vue'

const filters = reactive({ roleCode: '', roleName: '', status: '' as Status | '' })
const hasActiveFilters = ref(false)
const can = (action: 'create' | 'update' | 'menus' | 'delete') => hasPermission('tenant', `tenant:role:${action}`)
const hasActions = computed(() => can('update') || can('menus') || can('delete'))
type RoleIdentity = Pick<TenantRole, 'uid' | 'roleName'>
const dialog = shallowRef<
  | { kind: 'create' }
  | { kind: 'edit'; role: TenantRole }
  | { kind: 'menus' | 'delete'; role: RoleIdentity }
  | null
>(null)
const newRole = shallowRef<RoleIdentity | null>(null)
const message = ref('')
const refreshError = ref('')
const { records, pageNum, pageSize, lastPage, total, loading, error, load, goTo, setSize, search } =
  usePagedList<TenantRole, RoleFilters>((query) => api.tenantRoles(session.value!, query))

function applyFilters() {
  const next: RoleFilters = {
    roleCode: filters.roleCode.trim() || undefined,
    roleName: filters.roleName.trim() || undefined,
    status: filters.status === '' ? undefined : filters.status,
  }
  hasActiveFilters.value = Object.values(next).some((value) => value !== undefined)
  return search(next)
}

function resetFilters() {
  filters.roleCode = ''
  filters.roleName = ''
  filters.status = ''
  return applyFilters()
}

function roleMenuItems(role: TenantRole): RowActionItem[] {
  if (role.isSystem === 1 || !can('delete')) return []
  return [
    {
      label: '删除',
      danger: true,
      onSelect: () => {
        dialog.value = { kind: 'delete', role }
      },
    },
  ]
}

async function saved(createdRole?: RoleIdentity) {
  const change = dialog.value
  dialog.value = null
  newRole.value = createdRole ?? null
  const notices = { menus: '菜单权限已更新', create: '角色已创建', edit: '角色已更新', delete: '角色已删除' }
  message.value = change ? notices[change.kind] : ''
  refreshError.value = ''
  if (change?.kind === 'edit' || change?.kind === 'menus') {
    try {
      await refreshSession()
    } catch (problem) {
      refreshError.value = `保存成功，当前账号权限刷新失败。${errorMessage(problem)}`
    }
  }
  if (!session.value || !hasPermission('tenant', 'tenant:role:page')) return
  if (change?.kind === 'create') await goTo(1)
  else await load()
}

function openNewRoleMenus() {
  if (!newRole.value) return
  dialog.value = { kind: 'menus', role: newRole.value }
}
</script>

<template>
  <div class="page-content">
    <PageHeader title="角色管理">
      <template #actions>
        <button class="button button-secondary" type="button" :disabled="loading" @click="load">
          <RefreshCw :size="15" />刷新
        </button>
        <button v-if="can('create')" class="button button-primary" type="button" @click="dialog = { kind: 'create' }">
          <Plus :size="16" />新增角色
        </button>
      </template>
    </PageHeader>

    <section class="panel" aria-label="角色列表">
      <div v-if="refreshError" class="panel-notice notice-bar notice-error" role="alert">
        <span>{{ refreshError }}</span>
        <button class="text-button" type="button" @click="refreshError = ''">关闭</button>
      </div>
      <div v-else-if="message" class="panel-notice notice-bar notice-success">
        <Check :size="16" aria-hidden="true" />
        <span role="status">{{ message }}</span>
        <div class="notice-actions">
          <button v-if="newRole && can('menus')" class="text-button" type="button" @click="openNewRoleMenus">配置菜单权限</button>
          <button class="text-button" type="button" @click="message = ''; newRole = null">关闭</button>
        </div>
      </div>

      <form class="filter-bar" @submit.prevent="applyFilters">
        <div class="filter-row">
          <label class="field">
            <span>角色编码</span>
            <input v-model="filters.roleCode" maxlength="64" placeholder="输入完整编码" />
          </label>
          <label class="field field-search">
            <span>角色名称</span>
            <input v-model="filters.roleName" maxlength="64" placeholder="输入名称关键词" />
          </label>
          <label class="field">
            <span>状态</span>
            <select v-model="filters.status">
              <option value="">全部状态</option>
              <option :value="1">启用</option>
              <option :value="0">停用</option>
            </select>
          </label>
          <div class="filter-actions">
            <button class="button button-primary" type="submit"><Search :size="15" />查询</button>
            <button class="button button-secondary" type="button" @click="resetFilters">重置</button>
          </div>
        </div>
      </form>

      <PagedTable
        label="租户角色数据表"
        :empty-text="hasActiveFilters ? '没有符合条件的角色' : '暂无角色'"
        :empty-description="hasActiveFilters ? '尝试调整筛选条件或重置后重新查询。' : '当前租户还没有角色记录。'"
        :loading="loading"
        :error="error"
        :empty="!records.length"
        :page-num="pageNum"
        :page-size="pageSize"
        :last-page="lastPage"
        :total="total"
        @retry="load"
        @page="goTo"
        @size="setSize"
      >
        <template v-if="hasActiveFilters || can('create')" #empty-action>
          <button v-if="hasActiveFilters" class="button button-secondary button-sm" type="button" @click="resetFilters">重置筛选</button>
          <button v-else-if="can('create')" class="button button-primary button-sm" type="button" @click="dialog = { kind: 'create' }">
            <Plus :size="15" />新增角色
          </button>
        </template>

        <table>
          <thead>
            <tr>
              <th scope="col">角色</th>
              <th scope="col">类型</th>
              <th scope="col">数据范围</th>
              <th scope="col">状态</th>
              <th scope="col">备注</th>
              <th v-if="hasActions" scope="col" class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="role in records" :key="role.uid">
              <td>
                <div class="cell-stack">
                  <span class="cell-primary">{{ role.roleName }}</span>
                  <code class="cell-secondary">{{ role.roleCode }}</code>
                </div>
              </td>
              <td><span class="meta-tag">{{ role.isSystem === 1 ? '系统内置' : '自定义' }}</span></td>
              <td>{{ dataScopeLabels[role.dataScope] || '—' }}</td>
              <td><TenantStatus :status="role.status" /></td>
              <td class="record-text">{{ role.remark || '—' }}</td>
              <td v-if="hasActions" class="col-actions">
                <div class="row-actions">
                  <template v-if="role.isSystem !== 1">
                    <button v-if="can('menus')" class="text-button" type="button" @click="dialog = { kind: 'menus', role }">配置权限</button>
                    <button v-if="can('update')" class="text-button" type="button" @click="dialog = { kind: 'edit', role }">编辑</button>
                    <RowActionsMenu :items="roleMenuItems(role)" />
                  </template>
                  <span v-else class="protected-role"><LockKeyhole :size="13" aria-hidden="true" />内置只读</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </PagedTable>
    </section>

    <RoleForm v-if="dialog?.kind === 'create'" key="create" @close="dialog = null" @saved="saved" />
    <RoleForm v-else-if="dialog?.kind === 'edit'" key="edit" :role="dialog.role" @close="dialog = null" @saved="saved" />
    <RoleMenusDialog v-else-if="dialog?.kind === 'menus'" :role="dialog.role" @close="dialog = null" @saved="saved" />
    <TenantDeleteDialog
      v-else-if="dialog?.kind === 'delete'"
      kind="role"
      :uid="dialog.role.uid"
      :name="dialog.role.roleName"
      @close="dialog = null"
      @deleted="saved()"
    />
  </div>
</template>
