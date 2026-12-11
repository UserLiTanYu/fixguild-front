export const clientNames = { platform: '平台', tenant: '租户', technician: '技师' } as const
export type Client = keyof typeof clientNames
export type TenantStatus = 0 | 1

export interface Session {
  client: Client
  tokenName: string
  tokenValue: string
}

export interface UserInfo {
  uid: string
  userCode: string
  username: string
  nickname: string | null
  tenantId: string
  clientCode: Client
  email: string | null
  avatar: string | null
  dataScope: number | null
  technicianUid: string | null
}

export interface MenuNode {
  uid: string
  menuName: string
  menuType: 'M' | 'C' | 'F'
  path: string | null
  perms: string | null
  children: MenuNode[]
}

export interface UserAuth {
  roles: string[]
  permissions: string[]
  menus: MenuNode[]
}

export interface Tenant {
  uid: string
  tenantCode: string
  tenantName: string
  contactName: string | null
  contactMobile: string | null
  status: TenantStatus
  expireTime: string | null
  maxUserCount: number | null
  remark: string | null
  createTime: string | null
  updateTime: string | null
}

export interface TenantFields {
  tenantName?: string
  contactName?: string
  contactMobile?: string
  expireTime?: string
  maxUserCount?: number
  remark?: string
}

export interface CreateTenant extends TenantFields {
  tenantCode: string
  tenantName: string
  status: TenantStatus
  adminUsername: string
  adminNickname?: string
}

export interface TenantCredentials {
  uid: string
  tenantCode: string
  adminUsername: string
  adminUserUid: string
  initialPassword: string
}

interface Envelope<T> {
  code: number
  msg: string
  data: T
  traceId?: string
}

export interface PageResult<T> {
  records: T[]
  total: number
  pageNum: number
  pageSize: number
}

export interface PageQuery {
  pageNum: number
  pageSize: number
}

interface TenantQuery extends PageQuery {
  tenantCode?: string
  tenantName?: string
  status?: TenantStatus
}

export interface TenantRole {
  uid: string
  roleCode: string
  roleName: string
  dataScope: number
  status: TenantStatus
  isSystem: 0 | 1
  remark: string | null
}

export interface RoleFilters {
  roleCode?: string
  roleName?: string
  status?: TenantStatus
}

export interface RoleFields {
  roleName: string
  status: TenantStatus
  remark: string
}

export interface TenantUser {
  uid: string
  userCode: string
  username: string
  nickname: string | null
  email: string | null
  status: TenantStatus
  lastLoginTime: string | null
  createTime: string | null
  roleUids: string[]
  roleNames: string[]
}

export interface UserFilters {
  username?: string
  nickname?: string
  status?: TenantStatus
}

export interface UserFields {
  nickname?: string
  email?: string
  roleUids?: string[]
}

export interface UserCredentials {
  uid: string
  username: string
  initialPassword: string
}

export type EquipmentStatusCode = 1 | 2 | 3
export type TechnicianStatusCode = 1 | 2 | 3 | 4
export type WorkOrderStatusCode = 'PENDING' | 'ASSIGNED' | 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CONFIRMED' | 'CANCELED'
export type WorkOrderPriorityCode = 1 | 2 | 3 | 4
export type WorkOrderAttachmentTypeCode = 1 | 2 | 3 | 9

export interface Customer {
  uid: string
  customerCode: string
  name: string
  contactName: string | null
  address: string | null
  longitude: number | null
  latitude: number | null
  customerLevel: number | null
  status: TenantStatus
  remark: string | null
  createTime: string | null
  updateTime: string | null
}

export interface CustomerFilters {
  keyword?: string
  customerLevel?: number
  status?: TenantStatus
}

export interface CustomerFields {
  name?: string
  contactName?: string
  address?: string
  longitude?: number
  latitude?: number
  customerLevel?: number
  status?: TenantStatus
  remark?: string
}

export interface Equipment {
  uid: string
  customerUid: string | null
  customerName: string | null
  equipmentCode: string
  equipmentName: string
  model: string | null
  brand: string | null
  installDate: string | null
  warrantyEndDate: string | null
  location: string | null
  status: EquipmentStatusCode
  remark: string | null
  createTime: string | null
  updateTime: string | null
}

export interface EquipmentFilters {
  customerUid?: string
  keyword?: string
  status?: EquipmentStatusCode
}

export interface EquipmentFields {
  customerUid?: string
  equipmentName?: string
  model?: string
  brand?: string
  installDate?: string
  warrantyEndDate?: string
  location?: string
  status?: EquipmentStatusCode
  remark?: string
}

export interface Technician {
  uid: string
  technicianCode: string
  name: string
  userUid: string | null
  username: string | null
  skillTags: string | null
  level: number | null
  status: TechnicianStatusCode
  currentOrderCount: number | null
  maxOrderCount: number | null
  rating: number | null
  entryTime: string | null
  remark: string | null
  createTime: string | null
  updateTime: string | null
}

export interface TechnicianFilters {
  keyword?: string
  status?: TechnicianStatusCode
  level?: number
}

export interface TechnicianCreateFields {
  technicianCode: string
  name: string
  userUid?: string
  skillTags?: string
  level?: number
  status?: TechnicianStatusCode
  maxOrderCount?: number
  entryTime?: string
  remark?: string
}

export interface TechnicianUpdateFields {
  uid: string
  name?: string
  userUid?: string
  unbindUser?: boolean
  skillTags?: string
  level?: number
  maxOrderCount?: number
  entryTime?: string
  remark?: string
}

export interface TechnicianWorkloadFilters {
  keyword?: string
  status?: TechnicianStatusCode
}

export interface TechnicianWorkload {
  uid: string
  technicianCode: string
  name: string
  status: TechnicianStatusCode
  currentOrderCount: number
  maxOrderCount: number
  availableSlots: number
  assignedCount: number
  acceptedCount: number
  inProgressCount: number
}

export interface WorkOrderAttachmentInput {
  fileName: string
  fileKey: string
  fileType?: WorkOrderAttachmentTypeCode
  fileSize?: number
}

export interface WorkOrderAttachment {
  uid: string
  fileName: string
  fileKey: string
  fileType: number | null
  fileSize: number | null
  uploaderType: number | null
  createTime: string | null
}

export interface WorkOrderLog {
  action: string
  fromStatus: string | null
  toStatus: string | null
  operatorName: string | null
  operatorType: number | null
  remark: string | null
  traceId: string | null
  createTime: string | null
}

export interface WorkOrderDispatch {
  uid: string
  technicianUid: string | null
  technicianName: string | null
  dispatchType: number | null
  status: number | null
  assignTime: string | null
  acceptTime: string | null
  rejectReason: string | null
  remark: string | null
}

export interface WorkOrder {
  orderUid: string
  orderNo: string
  customerUid: string | null
  customerName: string | null
  equipmentUid: string | null
  equipmentName: string | null
  technicianUid: string | null
  technicianName: string | null
  title: string
  description: string | null
  priority: WorkOrderPriorityCode
  source: number | null
  status: WorkOrderStatusCode
  expectTime: string | null
  assignTime: string | null
  acceptTime: string | null
  startTime: string | null
  finishTime: string | null
  confirmTime: string | null
  cancelTime: string | null
  cancelReason: string | null
  finishRemark: string | null
  timeoutFlag: 0 | 1 | null
  evaluationScore: number | null
  version: number | null
  remark: string | null
  createTime: string | null
  updateTime: string | null
}

export interface WorkOrderDetail extends WorkOrder {
  customer: Customer | null
  equipment: Equipment | null
  technician: Technician | null
  logs: WorkOrderLog[]
  attachments: WorkOrderAttachment[]
  dispatches: WorkOrderDispatch[]
}

export interface WorkOrderFilters {
  status?: WorkOrderStatusCode
  priority?: WorkOrderPriorityCode
  technicianUid?: string
  customerUid?: string
  keyword?: string
  createTimeStart?: string
  createTimeEnd?: string
}

export interface WorkOrderCreateFields {
  customerUid: string
  equipmentUid?: string
  title: string
  description?: string
  priority?: WorkOrderPriorityCode
  expectTime?: string
  attachments?: WorkOrderAttachmentInput[]
  remark?: string
}

export interface WorkOrderUpdateFields {
  orderUid: string
  title?: string
  description?: string
  priority?: WorkOrderPriorityCode
  expectTime?: string
  remark?: string
}

export interface WorkOrderCreateResult {
  orderUid: string
  orderNo: string
}

export interface TechnicianToday {
  pendingAcceptCount: number
  acceptedCount: number
  inProgressCount: number
  todayCompletedCount: number
  activeOrders: WorkOrder[]
}

export interface TechnicianWorkOrderFilters {
  status?: WorkOrderStatusCode
  priority?: WorkOrderPriorityCode
  keyword?: string
  createTimeStart?: string
  createTimeEnd?: string
}

export interface PlatformWorkOrder extends WorkOrder {
  tenantId: string
}

export interface PlatformWorkOrderDetail extends WorkOrderDetail {
  tenantId: string
}

export interface PlatformWorkOrderFilters {
  tenantCode?: string
  status?: WorkOrderStatusCode
  priority?: WorkOrderPriorityCode
  keyword?: string
  createTimeStart?: string
  createTimeEnd?: string
}

export class ApiError extends Error {
  constructor(message: string, readonly code: number, readonly traceId?: string) {
    super(message)
  }
}

export function errorMessage(error: unknown) {
  if (!(error instanceof Error)) return '请求失败，请重试。'
  if (error instanceof ApiError && error.traceId) return `${error.message}（追踪 ID ${error.traceId}）`
  return error.message
}

let onSessionExpired: (session: Session) => void = () => {}

export function setSessionExpiredHandler(handler: typeof onSessionExpired) {
  onSessionExpired = handler
}

async function request<T>(path: string, body?: object | null, session?: Session, extraHeaders?: Record<string, string>): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (body) headers.set('Content-Type', 'application/json')
  if (session) {
    headers.set(session.tokenName, session.tokenValue)
    headers.set('client-code', session.client)
  }
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) headers.set(key, value)
  }

  let response: Response
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    })
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError'
    throw new ApiError(timedOut ? '请求超时，请检查后端服务。' : '无法连接后端服务，请稍后重试。', 0)
  }

  const result: Envelope<T> | null = await response.json().catch(() => null)
  if (!response.ok || !result || result.code !== 0) {
    const code = result?.code || response.status
    const authExpired = response.status === 401 || result?.code === 401 || result?.code === 501
    if (session && authExpired) onSessionExpired(session)
    const message = result?.msg || (authExpired ? '登录已失效' : '后端服务响应异常，请检查接口配置。')
    throw new ApiError(message, code, result?.traceId || response.headers.get('X-Trace-Id') || undefined)
  }

  return result.data
}

const platformAdmin = '/platform/api'
const tenantEndpoint = `${platformAdmin}/tenant`
const tenantAdmin = '/tenant/api'
const technicianApi = '/technician/api'

export const api = {
  health: () => request<string>('/api/health'),
  login: (client: Client, body: { username: string; password: string; tenantCode?: string }) =>
    request<Omit<Session, 'client'> & { userInfo: UserInfo }>(`/account/api/${client}/login`, body),
  userInfo: (session: Session) => request<UserInfo>(`/account/api/${session.client}/user/info`, null, session),
  userAuth: (session: Session) => request<UserAuth>(`/account/api/${session.client}/user/auth`, null, session),
  logout: (session: Session) => request<void>(`/account/api/${session.client}/logout`, null, session),
  changePassword: (session: Session, body: { oldPassword: string; newPassword: string }) =>
    request<void>(`/account/api/${session.client}/password/change`, body, session),
  tenants: (session: Session, query: TenantQuery) => request<PageResult<Tenant>>(`${tenantEndpoint}/page`, query, session),
  tenantDetail: (session: Session, uid: string) => request<Tenant>(`${tenantEndpoint}/detail`, { uid }, session),
  createTenant: (session: Session, body: CreateTenant) => request<TenantCredentials>(`${tenantEndpoint}/create`, body, session),
  updateTenant: (session: Session, body: TenantFields & { uid: string }) => request<void>(`${tenantEndpoint}/update`, body, session),
  setTenantStatus: (session: Session, uid: string, status: TenantStatus) =>
    request<void>(`${tenantEndpoint}/status`, { uid, status }, session),
  tenantMenus: (session: Session) => request<MenuNode[]>(`${tenantAdmin}/menu/tree`, null, session),
  tenantRoles: (session: Session, query: PageQuery & RoleFilters) =>
    request<PageResult<TenantRole>>(`${tenantAdmin}/role/page`, query, session),
  createRole: (session: Session, body: RoleFields & { roleCode: string }) =>
    request<string>(`${tenantAdmin}/role/create`, body, session),
  updateRole: (session: Session, body: Partial<RoleFields> & { uid: string }) =>
    request<void>(`${tenantAdmin}/role/update`, body, session),
  assignRoleMenus: (session: Session, uid: string, menuUids: string[]) =>
    request<void>(`${tenantAdmin}/role/menus`, { uid, menuUids }, session),
  deleteRole: (session: Session, uid: string) =>
    request<void>(`${tenantAdmin}/role/delete`, { uid }, session),
  tenantUsers: (session: Session, query: PageQuery & UserFilters) =>
    request<PageResult<TenantUser>>(`${tenantAdmin}/user/page`, query, session),
  createUser: (session: Session, body: UserFields & { username: string; nickname: string; roleUids: string[] }) =>
    request<UserCredentials>(`${tenantAdmin}/user/create`, body, session),
  updateUser: (session: Session, body: UserFields & { uid: string }) =>
    request<void>(`${tenantAdmin}/user/update`, body, session),
  resetUserPassword: (session: Session, uid: string) =>
    request<{ uid: string; username: string; newPassword: string }>(`${tenantAdmin}/user/reset-password`, { uid }, session),
  setUserStatus: (session: Session, uid: string, status: TenantStatus) =>
    request<void>(`${tenantAdmin}/user/status`, { uid, status }, session),
  deleteUser: (session: Session, uid: string) =>
    request<void>(`${tenantAdmin}/user/delete`, { uid }, session),
  customers: (session: Session, query: PageQuery & CustomerFilters) =>
    request<PageResult<Customer>>(`${tenantAdmin}/customer/page`, query, session),
  customerDetail: (session: Session, uid: string) =>
    request<Customer>(`${tenantAdmin}/customer/detail`, { uid }, session),
  createCustomer: (session: Session, body: CustomerFields & { customerCode: string; name: string }) =>
    request<string>(`${tenantAdmin}/customer/create`, body, session),
  updateCustomer: (session: Session, body: CustomerFields & { uid: string }) =>
    request<void>(`${tenantAdmin}/customer/update`, body, session),
  equipments: (session: Session, query: PageQuery & EquipmentFilters) =>
    request<PageResult<Equipment>>(`${tenantAdmin}/equipment/page`, query, session),
  equipmentDetail: (session: Session, uid: string) =>
    request<Equipment>(`${tenantAdmin}/equipment/detail`, { uid }, session),
  createEquipment: (session: Session, body: EquipmentFields & { customerUid: string; equipmentCode: string; equipmentName: string }) =>
    request<string>(`${tenantAdmin}/equipment/create`, body, session),
  updateEquipment: (session: Session, body: EquipmentFields & { uid: string }) =>
    request<void>(`${tenantAdmin}/equipment/update`, body, session),
  technicians: (session: Session, query: PageQuery & TechnicianFilters) =>
    request<PageResult<Technician>>(`${tenantAdmin}/technician/page`, query, session),
  createTechnician: (session: Session, body: TechnicianCreateFields) =>
    request<string>(`${tenantAdmin}/technician/create`, body, session),
  updateTechnician: (session: Session, body: TechnicianUpdateFields) =>
    request<void>(`${tenantAdmin}/technician/update`, body, session),
  setTechnicianStatus: (session: Session, uid: string, status: TechnicianStatusCode) =>
    request<void>(`${tenantAdmin}/technician/status`, { uid, status }, session),
  technicianWorkload: (session: Session, query: TechnicianWorkloadFilters = {}) =>
    request<TechnicianWorkload[]>(`${tenantAdmin}/technician/workload`, query, session),
  workOrders: (session: Session, query: PageQuery & WorkOrderFilters) =>
    request<PageResult<WorkOrder>>(`${tenantAdmin}/work-order/page`, query, session),
  workOrderDetail: (session: Session, orderUid: string) =>
    request<WorkOrderDetail>(`${tenantAdmin}/work-order/detail`, { orderUid }, session),
  createWorkOrder: (session: Session, body: WorkOrderCreateFields, requestId: string) =>
    request<WorkOrderCreateResult>(`${tenantAdmin}/work-order/create`, body, session, { 'X-Request-Id': requestId }),
  updateWorkOrder: (session: Session, body: WorkOrderUpdateFields) =>
    request<void>(`${tenantAdmin}/work-order/update`, body, session),
  assignWorkOrder: (session: Session, body: { orderUid: string; technicianUid: string; remark?: string }, requestId: string) =>
    request<void>(`${tenantAdmin}/work-order/assign`, body, session, { 'X-Request-Id': requestId }),
  cancelWorkOrder: (session: Session, body: { orderUid: string; cancelReason: string }, requestId: string) =>
    request<void>(`${tenantAdmin}/work-order/cancel`, body, session, { 'X-Request-Id': requestId }),
  confirmWorkOrder: (session: Session, body: { orderUid: string; remark?: string }, requestId: string) =>
    request<void>(`${tenantAdmin}/work-order/confirm`, body, session, { 'X-Request-Id': requestId }),
  reopenWorkOrder: (session: Session, body: { orderUid: string; reason: string }, requestId: string) =>
    request<void>(`${tenantAdmin}/work-order/reopen`, body, session, { 'X-Request-Id': requestId }),
  technicianWorkOrders: (session: Session, query: PageQuery & TechnicianWorkOrderFilters) =>
    request<PageResult<WorkOrder>>(`${technicianApi}/work-order/page`, query, session),
  technicianWorkOrderDetail: (session: Session, orderUid: string) =>
    request<WorkOrderDetail>(`${technicianApi}/work-order/detail`, { orderUid }, session),
  technicianToday: (session: Session) =>
    request<TechnicianToday>(`${technicianApi}/work-order/today`, null, session),
  acceptWorkOrder: (session: Session, body: { orderUid: string; remark?: string }, requestId: string) =>
    request<void>(`${technicianApi}/work-order/accept`, body, session, { 'X-Request-Id': requestId }),
  rejectWorkOrder: (session: Session, body: { orderUid: string; reason: string }, requestId: string) =>
    request<void>(`${technicianApi}/work-order/reject`, body, session, { 'X-Request-Id': requestId }),
  startWorkOrder: (session: Session, body: { orderUid: string; remark?: string }, requestId: string) =>
    request<void>(`${technicianApi}/work-order/start`, body, session, { 'X-Request-Id': requestId }),
  completeWorkOrder: (
    session: Session,
    body: { orderUid: string; finishRemark: string; attachments: WorkOrderAttachmentInput[] },
    requestId: string,
  ) => request<void>(`${technicianApi}/work-order/complete`, body, session, { 'X-Request-Id': requestId }),
  platformWorkOrders: (session: Session, query: PageQuery & PlatformWorkOrderFilters) =>
    request<PageResult<PlatformWorkOrder>>(`${platformAdmin}/work-order/page`, query, session),
  platformWorkOrderDetail: (session: Session, orderUid: string) =>
    request<PlatformWorkOrderDetail>(`${platformAdmin}/work-order/detail`, { orderUid }, session),
}
