import type {
  EquipmentStatusCode,
  PageResult,
  TechnicianStatusCode,
  WorkOrderAttachmentTypeCode,
  WorkOrderPriorityCode,
  WorkOrderStatusCode,
} from './api'

export type BadgeTone = 'green' | 'blue' | 'amber' | 'red' | 'purple' | 'neutral'

export interface BadgeMeta {
  label: string
  tone: BadgeTone
}

export const dataScopeLabels: Record<number, string> = {
  1: '全部',
  2: '本租户',
  3: '本人',
  4: '本客户',
}

export const equipmentStatusMeta: Record<EquipmentStatusCode, BadgeMeta> = {
  1: { label: '正常', tone: 'green' },
  2: { label: '维修中', tone: 'amber' },
  3: { label: '报废', tone: 'neutral' },
}

export const technicianStatusMeta: Record<TechnicianStatusCode, BadgeMeta> = {
  1: { label: '可接单', tone: 'green' },
  2: { label: '忙碌', tone: 'amber' },
  3: { label: '休息', tone: 'blue' },
  4: { label: '停用', tone: 'neutral' },
}

export const workOrderStatusMeta: Record<WorkOrderStatusCode, BadgeMeta> = {
  PENDING: { label: '待派单', tone: 'amber' },
  ASSIGNED: { label: '已派单', tone: 'blue' },
  ACCEPTED: { label: '已接单', tone: 'blue' },
  IN_PROGRESS: { label: '处理中', tone: 'purple' },
  COMPLETED: { label: '已完工', tone: 'green' },
  CONFIRMED: { label: '已确认', tone: 'green' },
  CANCELED: { label: '已取消', tone: 'neutral' },
}

export const workOrderPriorityMeta: Record<WorkOrderPriorityCode, BadgeMeta> = {
  1: { label: '低', tone: 'neutral' },
  2: { label: '普通', tone: 'blue' },
  3: { label: '高', tone: 'amber' },
  4: { label: '紧急', tone: 'red' },
}

export const workOrderSourceLabels: Record<number, string> = {
  1: '租户创建',
  2: '客户报修',
  3: '导入',
}

export const workOrderActionLabels: Record<string, string> = {
  CREATE: '创建工单',
  ASSIGN: '派单',
  ACCEPT: '接单',
  REJECT: '拒单',
  START: '开始处理',
  COMPLETE: '完工',
  CONFIRM: '确认完工',
  CANCEL: '取消工单',
  REOPEN: '返工',
}

export const workOrderAttachmentTypeLabels: Record<WorkOrderAttachmentTypeCode, string> = {
  1: '图片',
  2: '视频',
  3: 'PDF',
  9: '其他',
}

export const workOrderDispatchTypeLabels: Record<number, string> = {
  1: '手动',
  2: '自动',
}

export const workOrderDispatchStatusMeta: Record<number, BadgeMeta> = {
  1: { label: '待接单', tone: 'amber' },
  2: { label: '已接单', tone: 'green' },
  3: { label: '已拒绝', tone: 'red' },
  4: { label: '已取消', tone: 'neutral' },
}

export const workOrderOperatorTypeLabels: Record<number, string> = {
  1: '平台',
  2: '租户',
  3: '技师',
  4: '系统',
  5: '客户',
}

export const workOrderStatusList = Object.keys(workOrderStatusMeta) as WorkOrderStatusCode[]
export const technicianWorkOrderStatusList: WorkOrderStatusCode[] = [
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'COMPLETED',
  'CONFIRMED',
  'CANCELED',
]
export const workOrderPriorityList = [1, 2, 3, 4] as const satisfies readonly WorkOrderPriorityCode[]
export const equipmentStatusList = [1, 2, 3] as const satisfies readonly EquipmentStatusCode[]
export const technicianStatusList = [1, 2, 3, 4] as const satisfies readonly TechnicianStatusCode[]
export const attachmentTypeList = [1, 2, 3, 9] as const satisfies readonly WorkOrderAttachmentTypeCode[]

export function isWorkOrderEditable(status: WorkOrderStatusCode) {
  return status === 'PENDING' || status === 'ASSIGNED'
}

export function canAssignWorkOrder(status: WorkOrderStatusCode) {
  return status === 'PENDING'
}

export function canCancelWorkOrder(status: WorkOrderStatusCode) {
  return status === 'PENDING' || status === 'ASSIGNED' || status === 'ACCEPTED' || status === 'IN_PROGRESS'
}

export function canConfirmWorkOrder(status: WorkOrderStatusCode) {
  return status === 'COMPLETED'
}

export function canReopenWorkOrder(status: WorkOrderStatusCode) {
  return status === 'COMPLETED'
}

export function canAcceptWorkOrder(status: WorkOrderStatusCode) {
  return status === 'ASSIGNED'
}

export function canRejectWorkOrder(status: WorkOrderStatusCode) {
  return status === 'ASSIGNED'
}

export function canStartWorkOrder(status: WorkOrderStatusCode) {
  return status === 'ACCEPTED'
}

export function canCompleteWorkOrder(status: WorkOrderStatusCode) {
  return status === 'IN_PROGRESS'
}

export function formatDateTimeInput(value: string) {
  if (!value) return undefined
  return (value.length === 16 ? `${value}:00` : value).replace('T', ' ')
}

export function toDateTimeLocal(value: string | null | undefined) {
  return value ? value.replace(' ', 'T') : ''
}

export function splitTags(tags: string | null | undefined) {
  if (!tags) return []
  return tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean)
}

export function formatFileSize(bytes: number | null | undefined) {
  if (bytes == null) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function createRequestId(prefix = 'REQ') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().replace(/-/g, '')}`
  }
  const random = Math.random().toString(16).slice(2, 10)
  return `${prefix}-${Date.now().toString(36)}-${random}`
}

export async function loadAllPages<T>(fetchPage: (pageNum: number, pageSize: number) => Promise<PageResult<T>>, pageSize = 200) {
  const items: T[] = []
  for (let pageNum = 1; ; pageNum++) {
    const page = await fetchPage(pageNum, pageSize)
    items.push(...page.records)
    if (!page.records.length || page.pageNum * page.pageSize >= page.total) break
  }
  return items
}
