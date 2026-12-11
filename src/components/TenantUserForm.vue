<script setup lang="ts">
import { computed, onMounted, reactive, ref, shallowRef } from 'vue'
import { api, errorMessage, type TenantRole, type TenantUser, type UserCredentials, type UserFields } from '../api'
import { hasPermission, session } from '../session'
import ModalDialog from './ModalDialog.vue'

const props = defineProps<{ user?: TenantUser }>()
const emit = defineEmits<{ close: []; saved: [credentials?: UserCredentials] }>()
const canReadRoles = hasPermission('tenant', 'tenant:role:page')
const fields = reactive({
  username: props.user?.username ?? '',
  nickname: props.user?.nickname ?? '',
  email: props.user?.email ?? '',
})
const roles = shallowRef<TenantRole[]>([])
const checked = ref<string[]>([])
const initialChecked = shallowRef<string[]>([])
const manual = ref(props.user?.roleUids.join('\n') ?? '')
const loading = ref(canReadRoles)
const rolesError = ref('')
const pending = ref(false)
const error = ref('')
const selection = computed(() => (canReadRoles ? checked.value : [...new Set(manual.value.split(/[\s,，]+/).filter(Boolean))]))
const unavailableCount = computed(() => (props.user?.roleUids.length ?? 0) - initialChecked.value.length)
const rolePickerBlocked = computed(() => canReadRoles && (loading.value || !!rolesError.value || !roles.value.length))

async function loadRoles() {
  const active = session.value
  if (!active || !canReadRoles) return
  loading.value = true
  rolesError.value = ''
  const activeRoles: TenantRole[] = []
  const pageSize = 200
  try {
    for (let pageNum = 1; ; pageNum++) {
      const page = await api.tenantRoles(active, { pageNum, pageSize, status: 1 })
      activeRoles.push(...page.records)
      if (!page.records.length || page.pageNum * page.pageSize >= page.total) break
    }
    roles.value = activeRoles
    initialChecked.value = activeRoles.filter((role) => props.user?.roleUids.includes(role.uid)).map((role) => role.uid)
    checked.value = [...initialChecked.value]
  } catch (problem) {
    rolesError.value = errorMessage(problem)
  } finally {
    loading.value = false
  }
}

function hasRoleChanges() {
  if (canReadRoles && rolePickerBlocked.value) return false
  const initial = canReadRoles ? initialChecked.value : props.user?.roleUids ?? []
  return initial.length !== selection.value.length || initial.some((uid) => !selection.value.includes(uid))
}

async function submit() {
  const active = session.value
  if (!active || pending.value) return
  const nickname = fields.nickname.trim()
  const email = fields.email.trim()
  const username = fields.username.trim()
  const changesRoles = !props.user || hasRoleChanges()
  const changesNickname = !props.user || nickname !== (props.user.nickname ?? '')
  if ((!props.user && !username) || (changesNickname && !nickname)) {
    error.value = '请填写用户名和昵称。'
    return
  }
  if (changesRoles && !selection.value.length) {
    error.value = '至少选择一个角色。'
    return
  }

  pending.value = true
  error.value = ''
  try {
    if (props.user) {
      const updates: UserFields = {}
      if (changesNickname) updates.nickname = nickname
      if (email !== (props.user.email ?? '')) updates.email = email
      if (changesRoles) updates.roleUids = selection.value
      if (!Object.keys(updates).length) {
        emit('close')
        return
      }
      await api.updateUser(active, { ...updates, uid: props.user.uid })
      emit('saved')
    } else {
      emit('saved', await api.createUser(active, { username, nickname, email: email || undefined, roleUids: selection.value }))
    }
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    pending.value = false
  }
}

onMounted(loadRoles)
</script>

<template>
  <ModalDialog
    :title="user ? '编辑用户' : '新增用户'"
    :subtitle="user ? undefined : '创建后将生成一次性初始密码，请及时保存。'"
    :busy="pending"
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <div class="modal-content">
        <fieldset class="form-section" :disabled="pending">
          <legend>账号资料</legend>
          <div class="form-grid">
            <label class="field">
              <span>用户名<span v-if="!user" class="required">*</span></span>
              <input v-model="fields.username" :readonly="!!user" autocomplete="off" maxlength="64" placeholder="请输入用户名" required />
            </label>
            <label class="field">
              <span>昵称<span v-if="!user || !!user.nickname" class="required">*</span></span>
              <input v-model="fields.nickname" maxlength="64" placeholder="请输入昵称" :required="!user || !!user.nickname" />
            </label>
            <label class="field field-span-2">
              <span>邮箱</span>
              <input v-model="fields.email" type="email" maxlength="128" placeholder="可选" />
            </label>
          </div>
        </fieldset>

        <fieldset class="form-section" :disabled="pending">
          <legend>分配角色<span class="required">*</span></legend>
          <div v-if="loading" class="centered-state" role="status">
            <span class="spinner" aria-hidden="true"></span>
            <span>正在加载可用角色…</span>
          </div>
          <div v-else-if="rolesError" class="notice-bar notice-error" role="alert">
            <span>{{ rolesError }}</span>
            <button type="button" class="text-button" @click="loadRoles">重试</button>
          </div>
          <template v-else-if="canReadRoles">
            <div v-if="roles.length" class="selection-panel role-options">
              <label v-for="role in roles" :key="role.uid" class="role-option">
                <input v-model="checked" type="checkbox" :value="role.uid" />
                <span>{{ role.roleName }}</span>
                <code>{{ role.roleCode }}</code>
              </label>
            </div>
            <p v-else class="muted">暂无可分配的启用角色。</p>
            <p v-if="user && unavailableCount" class="form-hint">
              原已分配的角色中有 {{ unavailableCount }} 个当前不可选。仅修改账号资料时保留原分配，调整勾选后按本次选择保存。
            </p>
          </template>
          <label v-else class="field">
            <span>角色 UID<span class="required">*</span></span>
            <textarea v-model="manual" rows="3" placeholder="用换行或逗号分隔" />
            <small class="field-hint">当前账号无角色列表查看权限，可输入已启用角色的 UID。</small>
          </label>
        </fieldset>

        <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
      </div>

      <div class="modal-footer">
        <button class="button button-secondary" type="button" :disabled="pending" @click="emit('close')">取消</button>
        <button class="button button-primary" type="submit" :disabled="pending || (!user && rolePickerBlocked)">
          {{ pending ? '正在保存…' : user ? '保存修改' : '创建用户' }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
