<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { api, errorMessage, type Technician, type TechnicianStatusCode, type TechnicianUpdateFields } from '../api'
import { technicianStatusList, technicianStatusMeta } from '../domain'
import { session } from '../session'
import ModalDialog from './ModalDialog.vue'

const props = defineProps<{ technician?: Technician }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const editing = computed(() => !!props.technician)
const form = reactive({
  technicianCode: props.technician?.technicianCode ?? '',
  name: props.technician?.name ?? '',
  userUid: props.technician?.userUid ?? '',
  unbindUser: false,
  skillTags: props.technician?.skillTags ?? '',
  level: props.technician?.level ?? 1,
  status: props.technician?.status ?? (1 as TechnicianStatusCode),
  maxOrderCount: props.technician?.maxOrderCount ?? 5,
  entryTime: props.technician?.entryTime ?? '',
  remark: props.technician?.remark ?? '',
})
const pending = ref(false)
const error = ref('')

async function submit() {
  const active = session.value
  if (!active || pending.value) return
  error.value = ''

  const technicianCode = form.technicianCode.trim()
  const name = form.name.trim()
  if (!name || (!editing.value && !technicianCode)) {
    error.value = '请填写所有必填项。'
    return
  }
  if (!Number.isInteger(form.level) || form.level < 1 || form.level > 9) {
    error.value = '技师等级须为 1 到 9 的整数。'
    return
  }
  if (!Number.isInteger(form.maxOrderCount) || form.maxOrderCount < 1 || form.maxOrderCount > 100) {
    error.value = '最大并行工单数须为 1 到 100 的整数。'
    return
  }

  const userUid = form.userUid.trim()
  const skillTags = form.skillTags.trim()
  const entryTime = form.entryTime || undefined
  const remark = form.remark.trim()

  pending.value = true
  try {
    if (props.technician) {
      const updates: Omit<TechnicianUpdateFields, 'uid'> = {}
      if (name !== props.technician.name) updates.name = name
      if (form.unbindUser) {
        updates.unbindUser = true
      } else if (userUid && userUid !== (props.technician.userUid ?? '')) {
        updates.userUid = userUid
      }
      if (skillTags !== (props.technician.skillTags ?? '')) updates.skillTags = skillTags
      if (form.level !== props.technician.level) updates.level = form.level
      if (form.maxOrderCount !== props.technician.maxOrderCount) updates.maxOrderCount = form.maxOrderCount
      if (entryTime && entryTime !== props.technician.entryTime) updates.entryTime = entryTime
      if (remark !== (props.technician.remark ?? '')) updates.remark = remark

      if (!Object.keys(updates).length) {
        emit('close')
        return
      }
      await api.updateTechnician(active, { ...updates, uid: props.technician.uid })
    } else {
      await api.createTechnician(active, {
        technicianCode,
        name,
        userUid: userUid || undefined,
        skillTags: skillTags || undefined,
        level: form.level,
        status: form.status,
        maxOrderCount: form.maxOrderCount,
        entryTime,
        remark: remark || undefined,
      })
    }
    emit('saved')
  } catch (problem) {
    error.value = errorMessage(problem)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <ModalDialog
    :title="editing ? '编辑技师' : '新增技师'"
    :subtitle="editing ? technician?.technicianCode : '租户内技师编码需保持唯一'"
    :busy="pending"
    @close="emit('close')"
  >
    <form @submit.prevent="submit">
      <div class="modal-content">
        <p v-if="editing" class="form-hint">技师编码不可修改，状态请在列表中通过「变更状态」调整；入职日期留空提交时将保留原值。</p>
        <fieldset class="form-section" :disabled="pending">
          <div class="form-grid">
            <label class="field">
              <span>技师编码 <span v-if="!editing" class="required">*</span></span>
              <input v-model="form.technicianCode" maxlength="32" placeholder="例如 TECH0010" :readonly="editing" required />
            </label>
            <label class="field">
              <span>姓名 <span class="required">*</span></span>
              <input v-model="form.name" maxlength="64" placeholder="请输入技师姓名" required />
            </label>
            <label class="field">
              <span>技师等级 <span class="required">*</span></span>
              <select v-model.number="form.level" required>
                <option v-for="level in 9" :key="level" :value="level">{{ level }} 级</option>
              </select>
            </label>
            <label class="field">
              <span>最大并行工单数 <span class="required">*</span></span>
              <input v-model.number="form.maxOrderCount" type="number" min="1" max="100" required />
            </label>
            <label v-if="!editing" class="field">
              <span>初始状态 <span class="required">*</span></span>
              <select v-model.number="form.status" required>
                <option v-for="code in technicianStatusList" :key="code" :value="code">
                  {{ technicianStatusMeta[code].label }}
                </option>
              </select>
            </label>
            <div v-else class="field">
              <span>当前状态</span>
              <div class="field-static">{{ technicianStatusMeta[form.status]?.label ?? String(form.status) }}</div>
            </div>
            <label class="field">
              <span>入职日期</span>
              <input v-model="form.entryTime" type="date" />
            </label>
            <label class="field field-span-2">
              <span>技能标签</span>
              <input v-model="form.skillTags" maxlength="255" placeholder="用逗号分隔，例如 空调,水电,暖通" />
            </label>
            <div class="field field-span-2">
              <label for="tech-user-uid">关联技师端账号 UID</label>
              <input
                id="tech-user-uid"
                v-model="form.userUid"
                maxlength="32"
                :placeholder="editing && technician?.userUid ? '输入新的账号 UID 以更换绑定' : '可选，输入同租户技师端账号 UID'"
                :disabled="form.unbindUser"
              />
              <small v-if="editing && (technician?.username || technician?.userUid)" class="field-hint">
                当前已绑定：{{ technician.username || '技师端账号' }}（UID：<code>{{ technician.userUid }}</code>）。不修改则保持原绑定。
              </small>
              <small v-else class="field-hint">仅支持绑定同租户已启用的技师端账号，可在技师端「我的账号」中查看 UID。</small>
              <label v-if="editing && technician?.userUid" class="check-label">
                <input v-model="form.unbindUser" type="checkbox" />解绑当前技师端账号
              </label>
            </div>
            <label class="field field-span-2">
              <span>备注</span>
              <textarea v-model="form.remark" maxlength="500" rows="2" placeholder="填写技师备注" />
            </label>
          </div>
        </fieldset>
        <div v-if="error" class="notice-bar notice-error" role="alert">{{ error }}</div>
      </div>
      <div class="modal-footer">
        <button class="button button-secondary" type="button" :disabled="pending" @click="emit('close')">取消</button>
        <button class="button button-primary" type="submit" :disabled="pending">
          {{ pending ? '正在保存…' : editing ? '保存修改' : '创建技师' }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
