<script setup lang="ts">
import { computed, ref } from 'vue'
import { KeyRound } from '@lucide/vue'
import PageHeader from '../components/PageHeader.vue'
import StatusBadge from '../components/StatusBadge.vue'
import MenuTree from '../components/MenuTree.vue'
import ChangePasswordDialog from '../components/ChangePasswordDialog.vue'
import { clientNames } from '../api'
import { dataScopeLabels } from '../domain'
import { userAuth, userInfo } from '../session'

const authView = ref<'roles' | 'menus'>('menus')
const changingPassword = ref(false)
const displayName = computed(() => userInfo.value?.nickname || userInfo.value?.username || '当前用户')
</script>

<template>
  <div v-if="userInfo && userAuth" class="page-content">
    <PageHeader title="我的账号">
      <template #actions>
        <button class="button button-secondary" type="button" @click="changingPassword = true">
          <KeyRound :size="15" />修改密码
        </button>
      </template>
    </PageHeader>

    <div class="account-grid">
      <section class="panel">
        <div class="panel-head">
          <h2>基本资料</h2>
        </div>
        <div class="panel-body">
          <div class="profile-identity">
            <span class="avatar avatar-large" aria-hidden="true">{{ Array.from(displayName)[0] }}</span>
            <div>
              <strong class="profile-identity-name">{{ displayName }}</strong>
              <p class="profile-identity-meta">{{ clientNames[userInfo.clientCode] }}端 · {{ userInfo.username }}</p>
            </div>
          </div>

          <dl class="detail-grid profile-data">
            <div>
              <dt>昵称</dt>
              <dd>{{ userInfo.nickname || '—' }}</dd>
            </div>
            <div>
              <dt>用户名</dt>
              <dd>{{ userInfo.username }}</dd>
            </div>
            <div>
              <dt>登录端</dt>
              <dd>{{ clientNames[userInfo.clientCode] }}端</dd>
            </div>
            <div v-if="userInfo.clientCode !== 'platform'">
              <dt>租户编码</dt>
              <dd><code>{{ userInfo.tenantId }}</code></dd>
            </div>
            <div>
              <dt>数据范围</dt>
              <dd>{{ userInfo.dataScope != null ? (dataScopeLabels[userInfo.dataScope] || `范围 ${userInfo.dataScope}`) : '—' }}</dd>
            </div>
            <div>
              <dt>邮箱</dt>
              <dd>{{ userInfo.email || '—' }}</dd>
            </div>
            <div v-if="userInfo.clientCode === 'technician'">
              <dt>技师档案</dt>
              <dd>
                <StatusBadge
                  :label="userInfo.technicianUid ? '已绑定' : '未绑定'"
                  :tone="userInfo.technicianUid ? 'green' : 'amber'"
                  dot
                />
              </dd>
            </div>
            <div class="detail-span-2">
              <dt>角色</dt>
              <dd>
                <div v-if="userAuth.roles.length" class="table-chips">
                  <span v-for="role in userAuth.roles" :key="role" class="meta-tag">{{ role }}</span>
                </div>
                <span v-else class="muted">暂无已分配角色</span>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>角色与可用菜单</h2>
        </div>
        <div class="panel-body access-content">
          <div class="underline-tabs" role="tablist" aria-label="授权视图">
            <button
              type="button"
              role="tab"
              :aria-selected="authView === 'menus'"
              @click="authView = 'menus'"
            >
              可用菜单
              <span class="tab-count">{{ userAuth.menus.length }}</span>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="authView === 'roles'"
              @click="authView = 'roles'"
            >
              已分配角色
              <span class="tab-count">{{ userAuth.roles.length }}</span>
            </button>
          </div>

          <div v-if="authView === 'menus'">
            <MenuTree v-if="userAuth.menus.length" :nodes="userAuth.menus" />
            <p v-else class="muted">当前账号没有已分配菜单。</p>
          </div>

          <div v-else>
            <div v-if="userAuth.roles.length" class="code-chips">
              <code v-for="role in userAuth.roles" :key="role">{{ role }}</code>
            </div>
            <p v-else class="muted">当前账号没有已分配角色。</p>
          </div>
        </div>
      </section>
    </div>

    <details class="tech-details">
      <summary>系统标识与权限明细</summary>
      <div class="tech-details-body">
        <dl class="detail-grid">
          <div>
            <dt>用户编码</dt>
            <dd><code>{{ userInfo.userCode }}</code></dd>
          </div>
          <div>
            <dt>用户 UID</dt>
            <dd><code>{{ userInfo.uid }}</code></dd>
          </div>
          <div v-if="userInfo.clientCode === 'technician'">
            <dt>关联技师 UID</dt>
            <dd>
              <code v-if="userInfo.technicianUid">{{ userInfo.technicianUid }}</code>
              <span v-else class="muted">未绑定技师档案</span>
            </dd>
          </div>
        </dl>

        <div class="detail-section">
          <p class="detail-section-title">权限标识（{{ userAuth.permissions.length }}）</p>
          <ul v-if="userAuth.permissions.length" class="permission-list">
            <li v-for="permission in userAuth.permissions" :key="permission">
              <code>{{ permission }}</code>
            </li>
          </ul>
          <p v-else class="muted">当前账号没有已分配权限。</p>
        </div>
      </div>
    </details>

    <ChangePasswordDialog v-if="changingPassword" @close="changingPassword = false" />
  </div>
</template>
