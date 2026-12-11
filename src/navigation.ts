import { Building2, ClipboardList, ContactRound, Cpu, HardHat, ListTree, Shield, UsersRound, Wrench } from '@lucide/vue'
import type { Client } from './api'

export interface WorkspacePage {
  path: string
  title: string
  client: Client
  permissions: readonly string[]
  group?: string
  icon: typeof Building2
  component: () => Promise<unknown>
}

export const workspacePages: WorkspacePage[] = [
  { path: '/platform/tenant', title: '租户管理', client: 'platform', permissions: ['platform:tenant:page'], icon: Building2, component: () => import('./views/TenantsView.vue') },
  { path: '/platform/work-order', title: '工单监管', client: 'platform', permissions: ['platform:work-order:page'], icon: ClipboardList, component: () => import('./views/PlatformWorkOrdersView.vue') },
  { path: '/tenant/work-order', title: '工单管理', client: 'tenant', permissions: ['tenant:work-order:page'], group: '维保业务', icon: ClipboardList, component: () => import('./views/TenantWorkOrdersView.vue') },
  { path: '/tenant/customer', title: '客户管理', client: 'tenant', permissions: ['tenant:customer:page'], group: '维保业务', icon: ContactRound, component: () => import('./views/TenantCustomersView.vue') },
  { path: '/tenant/equipment', title: '设备管理', client: 'tenant', permissions: ['tenant:equipment:page'], group: '维保业务', icon: Cpu, component: () => import('./views/TenantEquipmentsView.vue') },
  { path: '/tenant/technician', title: '技师管理', client: 'tenant', permissions: ['tenant:technician:page', 'tenant:technician:workload'], group: '维保业务', icon: HardHat, component: () => import('./views/TenantTechniciansView.vue') },
  { path: '/tenant/user', title: '用户管理', client: 'tenant', permissions: ['tenant:user:page'], group: '系统管理', icon: UsersRound, component: () => import('./views/TenantUsersView.vue') },
  { path: '/tenant/role', title: '角色管理', client: 'tenant', permissions: ['tenant:role:page'], group: '系统管理', icon: Shield, component: () => import('./views/TenantRolesView.vue') },
  { path: '/tenant/menu', title: '菜单管理', client: 'tenant', permissions: ['tenant:menu:tree'], group: '系统管理', icon: ListTree, component: () => import('./views/TenantMenusView.vue') },
  { path: '/technician/work-order', title: '我的工单', client: 'technician', permissions: ['technician:work-order:page', 'technician:work-order:today'], icon: Wrench, component: () => import('./views/TechnicianWorkOrdersView.vue') },
]
