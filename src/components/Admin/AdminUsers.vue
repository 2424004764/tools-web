<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import {
  fetchAdminUsers,
  adjustUserCredits,
  toggleAdminUserDisabled,
  updateAdminUser,
  batchAdjustUserCredits,
  batchDeleteUsers,
  fetchUserCreditLogs,
  createAdminUser,
  deleteAdminUser,
  resetAdminUserPassword,
  adjustUserStorage,
  type ResetUserPasswordResult,
  type AdjustStorageResult,
} from '@/api/admin/user'
import type {
  AdminUser,
  AdminPagination,
  BatchAdjustCreditResult,
  CreateUserResult,
  CreditTransaction,
} from '@/types/admin'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useRouter, useRoute } from 'vue-router'
import {
  Refresh,
  View,
  Hide,
  ArrowDown,
} from '@element-plus/icons-vue'
import { formatLocation } from '@/utils/geo-name'
import { formatStorageBytes } from '@/api/storageQuota'
import defaultAvatar from '@/assets/default_avatar.png'

const router = useRouter()
const route = useRoute()

// tool_url 来自可编辑的工具表：只信任 http(s) 与站内相对路径，
// 防止被填入 javascript: 等协议后点击即执行
const isSafeToolUrl = (u?: string | null) =>
  !!u && (/^https?:\/\//i.test(u) || u.startsWith('/'))

// 存储列点击 → 存储明细页并直接打开该用户弹窗
const goStorageDetail = (uid: string) => {
  router.push({ path: '/admin/storage', query: { uid } })
}

const loading = ref(false)
const list = ref<AdminUser[]>([])
const pagination = ref<AdminPagination>({
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 0,
  hasNext: false,
  hasPrev: false,
})

const filter = reactive({
  keyword: '',
  disabled: '' as '' | '0' | '1',
  // 今日使用工具排序：'' 走默认注册时间倒序；'today_usage' 走后端聚合排序
  sort: '' as '' | 'today_usage',
  order: 'desc' as 'desc' | 'asc',
  registrationDateRange: [] as string[],
})

// 库里的时间格式不统一：既有 "2026-10-23 05:13:00"（UTC），也有完整
// ISO 串 "2026-10-23T05:13:00.663Z"。带时区的直接解析，不带的按 UTC 处理。
const formatTime = (s: string | null) => {
  if (!s) return '-'
  const str = s.trim()
  let d: Date
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(str)) {
    d = new Date(str)
  } else if (str.includes(':')) {
    d = new Date(str.replace(' ', 'T') + 'Z')
  } else {
    d = new Date(`${str}T00:00:00Z`)
  }
  if (Number.isNaN(d.getTime())) return s
  return d.toLocaleString('zh-CN', { hour12: false })
}

// 头像加载失败时回落到本地默认头像，并清掉 onerror，
// 避免 fallback URL 自身也加载失败时陷入「反复触发 error」的死循环。
const onAvatarError = (e: Event) => {
  const img = e.target as HTMLImageElement | null
  if (!img) return
  if (img.dataset.fallback === '1') return
  img.dataset.fallback = '1'
  img.onerror = null
  img.src = defaultAvatar
}

// 请求代际：快速翻页/切筛选时仅最新一次 load 的响应可写回，防止旧响应覆盖新数据
let loadSeq = 0

const load = async () => {
  const seq = ++loadSeq
  loading.value = true
  try {
    const result = await fetchAdminUsers({
      page: pagination.value.page,
      pageSize: pagination.value.pageSize,
      keyword: filter.keyword || undefined,
      disabled: filter.disabled || undefined,
      sort: filter.sort || undefined,
      order: filter.sort ? filter.order : undefined,
      startDate: filter.registrationDateRange[0] || undefined,
      endDate: filter.registrationDateRange[1] || undefined,
    })
    if (seq !== loadSeq) return
    list.value = result.list
    pagination.value = result.pagination
  } catch (err) {
    if (seq === loadSeq) console.error(err)
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

const handleSearch = () => {
  pagination.value.page = 1
  load()
}

const handlePageChange = (p: number) => {
  pagination.value.page = p
  load()
}

// 「今日使用工具」表头排序：排序键下发后端（分页下必须 SQL 排序，前端排当前页无意义）
const handleSortChange = ({
  prop,
  order,
}: {
  prop: string
  order: 'ascending' | 'descending' | null
}) => {
  if (prop === 'today_usage_count' && order) {
    filter.sort = 'today_usage'
    filter.order = order === 'ascending' ? 'asc' : 'desc'
  } else {
    filter.sort = ''
    filter.order = 'desc'
  }
  pagination.value.page = 1
  load()
}

// ============ 表格选择 ============
const selectedUids = ref<string[]>([])
const handleSelectionChange = (rows: AdminUser[]) => {
  selectedUids.value = rows.map((r) => r.id)
}
const clearSelection = () => {
  selectedUids.value = []
}
const isSelectable = (row: AdminUser) => !row.is_admin

const copyUid = (uid: string) => {
  navigator.clipboard?.writeText(uid).then(
    () => ElMessage.success('UID 已复制'),
    () => ElMessage.warning('复制失败'),
  )
}

// ============ 积分调整弹窗 ============
const creditDialog = reactive({
  visible: false,
  uid: '',
  userLabel: '',
  type: 'grant' as 'grant' | 'deduct',
  amount: 0,
  reason: '',
  submitting: false,
})

// 积分调整弹窗是否已填过内容（true 时关闭需确认，避免误触丢失）
const creditDialogDirty = computed(
  () => creditDialog.amount > 0 || (creditDialog.reason || '').trim().length > 0,
)

// 改名弹窗是否已修改用户名（true 时关闭需确认）
const editDialogDirty = computed(() => (editDialog.username || '').trim().length > 0)

// 批量积分调整是否已填过金额/备注（true 时关闭需确认）
const batchCreditDialogDirty = computed(
  () =>
    batchCreditDialog.amount > 0 || (batchCreditDialog.reason || '').trim().length > 0,
)

// 创建用户弹窗是否已填过表单（true 时关闭需确认）
const createDialogDirty = computed(() => {
  const f = createDialog.form
  return (
    (f.email || '').trim().length > 0 ||
    (f.username || '').trim().length > 0 ||
    (f.password || '').length > 0
  )
})

// 通用「已填过」时点遮罩 / ESC 触发二次确认
// ElMessageBox 走顶层 await 异步；cancel = 留在弹窗，confirm = 关闭
const beforeCloseCreditDialog = async (done: () => void) => {
  if (!creditDialogDirty.value) return done()
  try {
    await ElMessageBox.confirm(
      '已填写的金额/备注会丢失，确定关闭？',
      '关闭确认',
      { type: 'warning', confirmButtonText: '仍要关闭', cancelButtonText: '继续编辑' },
    )
    done()
  } catch {
    /* 取消 */
  }
}

const beforeCloseEditDialog = async (done: () => void) => {
  if (!editDialogDirty.value) return done()
  try {
    await ElMessageBox.confirm(
      '已填写的用户名会丢失，确定关闭？',
      '关闭确认',
      { type: 'warning', confirmButtonText: '仍要关闭', cancelButtonText: '继续编辑' },
    )
    done()
  } catch {
    /* 取消 */
  }
}

const beforeCloseBatchCreditDialog = async (done: () => void) => {
  // 完成态页面（lastResult）直接关，没有正在编辑的输入
  if (batchCreditDialog.lastResult) return done()
  if (!batchCreditDialogDirty.value) return done()
  try {
    await ElMessageBox.confirm(
      '已填写的金额/备注会丢失，确定关闭？',
      '关闭确认',
      { type: 'warning', confirmButtonText: '仍要关闭', cancelButtonText: '继续编辑' },
    )
    done()
  } catch {
    /* 取消 */
  }
}

const beforeCloseCreateDialog = async (done: () => void) => {
  // 已生成完结果 = 创建成功，关闭安全
  if (createDialog.result) return done()
  if (!createDialogDirty.value) return done()
  try {
    await ElMessageBox.confirm(
      '已填写的邮箱/用户名/密码会丢失，确定关闭？',
      '关闭确认',
      { type: 'warning', confirmButtonText: '仍要关闭', cancelButtonText: '继续编辑' },
    )
    done()
  } catch {
    /* 取消 */
  }
}

const openCreditDialog = (user: AdminUser) => {
  creditDialog.uid = user.id
  creditDialog.userLabel = user.username || user.email || user.id
  creditDialog.type = 'grant'
  creditDialog.amount = 0
  creditDialog.reason = ''
  creditDialog.visible = true
}

// 取消按钮与右上角 X / 遮罩 / ESC 走同一套脏检查关闭流程：
// el-dialog 的 before-close 只拦截用户触发的关闭，不拦截程序化置 v-model=false
const requestCloseCreditDialog = () =>
  beforeCloseCreditDialog(() => {
    creditDialog.visible = false
  })
const requestCloseStorageDialog = () =>
  beforeCloseStorageDialog(() => {
    storageDialog.visible = false
  })
const requestCloseEditDialog = () =>
  beforeCloseEditDialog(() => {
    editDialog.visible = false
  })
const requestCloseBatchCreditDialog = () =>
  beforeCloseBatchCreditDialog(() => {
    batchCreditDialog.visible = false
  })
const requestCloseResetPwdDialog = () =>
  beforeCloseResetPwdDialog(() => {
    resetPwdDialog.visible = false
  })
const requestCloseCreateDialog = () =>
  beforeCloseCreateDialog(() => {
    createDialog.visible = false
  })

const submitCredit = async () => {
  if (!creditDialog.uid) return
  if (!Number.isInteger(creditDialog.amount) || creditDialog.amount <= 0) {
    ElMessage.warning('请输入大于 0 的整数金额')
    return
  }
  creditDialog.submitting = true
  try {
    const result = await adjustUserCredits(creditDialog.uid, {
      type: creditDialog.type,
      amount: creditDialog.amount,
      reason: creditDialog.reason || undefined,
    })
    ElMessage.success(
      `${creditDialog.type === 'grant' ? '赠送' : '扣减'}成功：余额 ${result.balanceBefore} → ${result.balanceAfter}`,
    )
    creditDialog.visible = false
    load()
  } catch (err: any) {
    console.error(err)
    ElMessage.error(err?.response?.data?.error || '操作失败')
  } finally {
    creditDialog.submitting = false
  }
}

// ============ 存储额度调整弹窗（赠送 / 扣减，与积分调整同交互） ============
const storageDialog = reactive({
  visible: false,
  uid: '',
  userLabel: '',
  type: 'grant' as 'grant' | 'deduct',
  /** 输入值 + 单位（MB / GB），提交时统一换算为整数 MB */
  amount: null as number | null,
  unit: 'GB' as 'MB' | 'GB',
  reason: '',
  /** 打开时的额度快照（字节），用于展示调整前后 */
  quotaBefore: 0,
  usedBytes: 0,
  submitting: false,
  lastResult: null as AdjustStorageResult | null,
})

const storageDialogDirty = computed(
  () => storageMb.value > 0 || (storageDialog.reason || '').trim().length > 0,
)

const beforeCloseStorageDialog = async (done: () => void) => {
  if (storageDialog.lastResult) return done()
  if (!storageDialogDirty.value) return done()
  try {
    await ElMessageBox.confirm(
      '已填写的容量/备注会丢失，确定关闭？',
      '关闭确认',
      { type: 'warning', confirmButtonText: '仍要关闭', cancelButtonText: '继续编辑' },
    )
    done()
  } catch {
    /* 取消 */
  }
}

const openStorageDialog = (user: AdminUser) => {
  storageDialog.uid = user.id
  storageDialog.userLabel = user.username || user.email || user.id
  storageDialog.type = 'grant'
  storageDialog.amount = null
  storageDialog.unit = 'GB'
  storageDialog.reason = ''
  storageDialog.quotaBefore = user.storage_quota_bytes ?? 0
  storageDialog.usedBytes = user.storage_used_bytes ?? 0
  storageDialog.lastResult = null
  storageDialog.visible = true
}

// 输入值按单位换算为整数 MB（GB 支持两位小数：1.5 GB = 1536 MB）
const storageMb = computed(() => {
  const amount = Number(storageDialog.amount)
  if (!Number.isFinite(amount) || amount <= 0) return 0
  return Math.floor(storageDialog.unit === 'GB' ? amount * 1024 : amount)
})

// 切换单位时同步换算已填数值，避免 512 MB 误变成 512 GB
const onStorageUnitChange = (unit: 'MB' | 'GB') => {
  const amount = Number(storageDialog.amount)
  if (!Number.isFinite(amount) || amount <= 0) return
  storageDialog.amount =
    unit === 'GB' ? Number((amount / 1024).toFixed(2)) : Math.round(amount * 1024)
}

const storageQuotaAfter = computed(() => {
  const delta = storageMb.value * 1024 * 1024
  if (delta <= 0) return storageDialog.quotaBefore
  if (storageDialog.type === 'grant') return storageDialog.quotaBefore + delta
  return Math.max(0, storageDialog.quotaBefore - delta)
})

const submitStorage = async () => {
  if (!storageDialog.uid) return
  if (storageMb.value <= 0) {
    ElMessage.warning('请输入大于 0 的容量')
    return
  }
  if (storageMb.value > 1048576) {
    ElMessage.warning('单次调整上限 1 TB（1024 GB）')
    return
  }
  storageDialog.submitting = true
  try {
    const result = await adjustUserStorage(storageDialog.uid, {
      type: storageDialog.type,
      mb: storageMb.value,
      reason: storageDialog.reason || undefined,
    })
    storageDialog.lastResult = result
    ElMessage.success(
      `${storageDialog.type === 'grant' ? '赠送' : '扣减'}成功：额度 ${formatStorageBytes(result.quotaBytesBefore)} → ${formatStorageBytes(result.quotaBytesAfter)}`,
    )
    if (result.overUsed) {
      ElMessage.warning('调整后额度低于已用：已有文件保留，但剩余可用为 0')
    }
    storageDialog.visible = false
    load()
  } catch (err: any) {
    console.error(err)
    ElMessage.error(err?.response?.data?.error || '操作失败')
  } finally {
    storageDialog.submitting = false
  }
}

// ============ 批量积分调整弹窗 ============
const batchCreditDialog = reactive({
  visible: false,
  type: 'grant' as 'grant' | 'deduct',
  amount: 0,
  reason: '',
  submitting: false,
  lastResult: null as BatchAdjustCreditResult | null,
})

const openBatchCreditDialog = () => {
  batchCreditDialog.type = 'grant'
  batchCreditDialog.amount = 0
  batchCreditDialog.reason = ''
  batchCreditDialog.lastResult = null
  batchCreditDialog.visible = true
}

const closeBatchCreditDialog = () => {
  batchCreditDialog.visible = false
  // 关闭弹窗后清掉上次结果，避免下次打开时残留
  batchCreditDialog.lastResult = null
}

const submitBatchCredit = async () => {
  if (!Number.isInteger(batchCreditDialog.amount) || batchCreditDialog.amount <= 0) {
    ElMessage.warning('请输入大于 0 的整数金额')
    return
  }
  const scopeAll = selectedUids.value.length === 0

  // 全用户模式额外二次确认
  // 注意不展示具体人数：pagination.total 是当前筛选下的总数（含管理员），
  // 而全用户模式实际作用于全部非管理员用户，两者口径不同
  if (scopeAll) {
    const op = batchCreditDialog.type === 'grant' ? '赠送' : '扣减'
    try {
      const { value } = await ElMessageBox.prompt(
        `本次将对【全部非管理员用户（管理员和您自己已被自动排除）】${op} ${batchCreditDialog.amount} 积分。\n\n请输入「确认」二字以继续。`,
        '⚠️ 全用户范围确认',
        {
          confirmButtonText: '确认执行',
          cancelButtonText: '取消',
          inputPlaceholder: '请输入：确认',
          inputPattern: /^确认$/,
          inputValidator: (v: string) =>
            v === '确认' || (v && v.trim() === '确认') || '请输入「确认」二字',
          type: 'warning',
        },
      )
      if (value !== '确认') return
    } catch {
      return
    }
  }

  batchCreditDialog.submitting = true
  try {
    const result = await batchAdjustUserCredits({
      type: batchCreditDialog.type,
      amount: batchCreditDialog.amount,
      reason: batchCreditDialog.reason || undefined,
      uids: scopeAll ? undefined : selectedUids.value,
    })
    batchCreditDialog.lastResult = result
    ElMessage.success(
      `完成：成功 ${result.succeeded}，跳过 ${result.skipped}，失败 ${result.failed.length}`,
    )
    clearSelection()
    load()
  } catch (err: any) {
    console.error(err)
    ElMessage.error(err?.response?.data?.error || '操作失败')
  } finally {
    batchCreditDialog.submitting = false
  }
}

// ============ 单用户积分明细弹窗 ============
const logsDialog = reactive({
  visible: false,
  uid: '',
  userLabel: '',
  currentBalance: 0,
  list: [] as CreditTransaction[],
  loading: false,
  type: '' as '' | 'grant' | 'deduct' | 'reverse',
  page: 1,
  pageSize: 15,
  total: 0,
})

const openLogsDialog = async (user: AdminUser) => {
  logsDialog.visible = true
  logsDialog.uid = user.id
  logsDialog.userLabel = user.username || user.email || user.id
  logsDialog.currentBalance = user.credits_balance ?? 0
  logsDialog.page = 1
  logsDialog.type = ''
  await loadLogs()
}

// 流水请求代际：快速连点两个用户时，仅最新弹窗对应 uid 的响应可写回
let logsSeq = 0

const loadLogs = async () => {
  if (!logsDialog.uid) return
  const seq = ++logsSeq
  logsDialog.loading = true
  try {
    const result = await fetchUserCreditLogs(logsDialog.uid, {
      page: logsDialog.page,
      pageSize: logsDialog.pageSize,
      type: logsDialog.type,
    })
    if (seq !== logsSeq) return
    logsDialog.list = result.list
    logsDialog.total = result.pagination.total
  } catch (err: any) {
    if (seq === logsSeq) {
      console.error(err)
      ElMessage.error(err?.response?.data?.error || '加载流水失败')
    }
  } finally {
    if (seq === logsSeq) logsDialog.loading = false
  }
}

const handleLogsPageChange = (p: number) => {
  logsDialog.page = p
  loadLogs()
}

const handleLogsTypeChange = () => {
  logsDialog.page = 1
  loadLogs()
}

const typeMeta = (t: CreditTransaction['type']) => {
  switch (t) {
    case 'grant':   return { label: '获得', type: 'success' as const }
    case 'deduct':  return { label: '消费', type: 'danger' as const }
    case 'reverse': return { label: '退还', type: 'warning' as const }
    case 'refund':  return { label: '退款', type: 'warning' as const }
    default:        return { label: t,     type: 'info' as const }
  }
}

const signedLogAmount = (row: CreditTransaction) => {
  const abs = Math.abs(Number(row.amount || 0))
  if (abs === 0) return 0
  if (row.type === 'deduct') return -abs
  if (row.type === 'grant' || row.type === 'reverse' || row.type === 'refund') return abs
  return Number(row.amount || 0)
}

const formatLogAmount = (row: CreditTransaction) => {
  const val = signedLogAmount(row)
  return val > 0 ? `+${val}` : `${val}`
}

const logAmountClass = (row: CreditTransaction) => {
  const val = signedLogAmount(row)
  if (val > 0) return 'text-emerald-600'
  if (val < 0) return 'text-rose-600'
  return 'text-ink-400'
}

const sourceMeta = (s: CreditTransaction['source']) => {
  switch (s) {
    case 'system':     return { label: '系统',     type: 'info' as const }
    case 'admin':      return { label: '管理员',   type: 'warning' as const }
    case 'tool':       return { label: '工具',     type: 'success' as const }
    case 'recharge':   return { label: '兑换码',   type: 'warning' as const }
    case 'oauth':      return { label: '子站应用', type: 'primary' as const }
    case 'ai_gateway': return { label: 'AI 网关',  type: 'primary' as const }
    default:           return { label: '未知',     type: 'info' as const }
  }
}

// ============ 启用/禁用用户 ============
const handleToggleDisabled = async (user: AdminUser) => {
  const willDisable = !user.is_disabled
  let reason = ''
  if (willDisable) {
    try {
      const { value } = await ElMessageBox.prompt(
        '请输入禁用原因（可选）',
        '禁用用户',
        {
          confirmButtonText: '确认禁用',
          cancelButtonText: '取消',
          inputPlaceholder: '例如：违规行为',
          inputValidator: () => true,
        },
      )
      reason = value || ''
    } catch {
      return
    }
  }
  try {
    await toggleAdminUserDisabled(user.id, willDisable, reason)
    ElMessage.success(willDisable ? '已禁用' : '已启用')
    load()
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.error || '操作失败')
  }
}

// ============ 删除用户 ============
// 删除后当前页可能越界（如末页唯一一条被删），回退到最后一个有效页再加载，
// 否则后端按越界页码返回空列表，表格显示为空白
const clampPageAfterDelete = (deletedCount: number) => {
  const remaining = Math.max(0, pagination.value.total - deletedCount)
  const maxPage = Math.max(1, Math.ceil(remaining / pagination.value.pageSize))
  if (pagination.value.page > maxPage) pagination.value.page = maxPage
}

const handleDeleteUser = async (user: AdminUser) => {
  const label = user.username || user.email || user.id
  try {
    await ElMessageBox.confirm(
      `确定永久删除用户「${label}」（${user.email || '-'}）吗？此操作不可恢复，会一并清理该用户的积分、流水、收藏、密码库等所有数据。`,
      '⚠️ 删除用户',
      {
        confirmButtonText: '永久删除',
        cancelButtonText: '取消',
        type: 'warning',
      },
    )
  } catch {
    return
  }
  try {
    await deleteAdminUser(user.id)
    ElMessage.success('已删除')
    clampPageAfterDelete(1)
    load()
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.error || '删除失败')
  }
}

// ============ 批量删除用户 ============
// 删除不可恢复，必须先勾选（不支持「不勾选=全部用户」），并要求输入「删除」二字确认
const batchDeleting = ref(false)

const handleBatchDelete = async () => {
  if (selectedUids.value.length === 0) {
    ElMessage.warning('请先勾选要删除的用户')
    return
  }
  const count = selectedUids.value.length
  try {
    const { value } = await ElMessageBox.prompt(
      `本次将永久删除已勾选的 ${count} 个用户，并一并清理其积分、流水、收藏、密码库等所有数据。此操作不可恢复！\n\n请输入「删除」二字以继续。`,
      '⚠️ 批量删除用户',
      {
        confirmButtonText: '永久删除',
        cancelButtonText: '取消',
        inputPlaceholder: '请输入：删除',
        inputPattern: /^删除$/,
        inputValidator: (v: string) =>
          v === '删除' || (v && v.trim() === '删除') || '请输入「删除」二字',
        type: 'warning',
      },
    )
    if (value !== '删除') return
  } catch {
    return
  }

  batchDeleting.value = true
  try {
    const result = await batchDeleteUsers(selectedUids.value)
    if (result.failed.length === 0 && result.skipped === 0) {
      ElMessage.success(`批量删除完成：成功 ${result.succeeded} 个`)
    } else {
      const parts = [`成功 ${result.succeeded} 个`]
      if (result.skipped > 0) parts.push(`跳过 ${result.skipped} 个`)
      if (result.failed.length > 0) parts.push(`失败 ${result.failed.length} 个`)
      const detail = [
        ...result.skipped_detail.map((s) => `${s.email || s.uid}（${s.reason}）`),
        ...result.failed.map((f) => `${f.email || f.uid}（${f.error}）`),
      ].join('；')
      await ElMessageBox.alert(
        `${parts.join('，')}。明细：${detail}`,
        '批量删除完成（部分未处理）',
        { type: 'warning', confirmButtonText: '知道了' },
      )
    }
    clearSelection()
    clampPageAfterDelete(result.succeeded)
    load()
  } catch (err: any) {
    console.error(err)
    ElMessage.error(err?.response?.data?.error || '批量删除失败')
  } finally {
    batchDeleting.value = false
  }
}

// ============ 修改用户名 ============
const editDialog = reactive({
  visible: false,
  uid: '',
  username: '',
  submitting: false,
})

const openEditDialog = (user: AdminUser) => {
  editDialog.uid = user.id
  editDialog.username = user.username || ''
  editDialog.visible = true
}

const submitEdit = async () => {
  if (!editDialog.uid) return
  const username = (editDialog.username || '').trim()
  if (!username) {
    ElMessage.warning('用户名不能为空')
    return
  }
  editDialog.submitting = true
  try {
    await updateAdminUser(editDialog.uid, { username })
    ElMessage.success('已更新')
    editDialog.visible = false
    load()
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.error || '操作失败')
  } finally {
    editDialog.submitting = false
  }
}

// ============ 创建用户弹窗 ============
const createDialog = reactive({
  visible: false,
  submitting: false,
  form: { email: '', username: '', password: '' },
  showPassword: false,
  result: null as CreateUserResult | null,
})

// ============ 重置密码弹窗（仅邮箱+密码注册的用户） ============
const resetPwdDialog = reactive({
  visible: false,
  uid: '',
  userLabel: '',
  password: '',
  showPassword: false,
  submitting: false,
  result: null as ResetUserPasswordResult | null,
})

const resetPwdDialogDirty = computed(() => resetPwdDialog.password.length > 0)

const beforeCloseResetPwdDialog = async (done: () => void) => {
  if (resetPwdDialog.result) return done()
  if (!resetPwdDialogDirty.value) return done()
  try {
    await ElMessageBox.confirm(
      '已填写的新密码会丢失，确定关闭？',
      '关闭确认',
      { type: 'warning', confirmButtonText: '仍要关闭', cancelButtonText: '继续编辑' },
    )
    done()
  } catch {
    /* 取消 */
  }
}

const openResetPwdDialog = (user: AdminUser) => {
  resetPwdDialog.uid = user.id
  resetPwdDialog.userLabel = user.username || user.email || user.id
  resetPwdDialog.password = ''
  resetPwdDialog.showPassword = false
  resetPwdDialog.result = null
  resetPwdDialog.visible = true
}

const fillResetGeneratedPassword = () => {
  resetPwdDialog.password = generateLocalPassword(10)
  resetPwdDialog.showPassword = true
}

const submitResetPwd = async () => {
  if (!resetPwdDialog.uid) return
  resetPwdDialog.submitting = true
  try {
    const result = await resetAdminUserPassword(
      resetPwdDialog.uid,
      resetPwdDialog.password || undefined,
    )
    resetPwdDialog.result = result
    ElMessage.success('密码已重置')
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.error || '重置失败')
  } finally {
    resetPwdDialog.submitting = false
  }
}

const finishResetPwd = () => {
  resetPwdDialog.visible = false
}

// 与 functions/api/admin/users/index.js::generatePassword 字符集/长度严格一致
const generateLocalPassword = (len = 10): string => {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let out = ''
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return out
}

const openCreateDialog = () => {
  createDialog.form = { email: '', username: '', password: '' }
  createDialog.showPassword = false
  createDialog.result = null
  createDialog.visible = true
}

const fillGeneratedPassword = () => {
  createDialog.form.password = generateLocalPassword(10)
  createDialog.showPassword = true
}

const submitCreate = async () => {
  if (!createDialog.form.email.trim()) {
    ElMessage.warning('请输入邮箱')
    return
  }
  if (!createDialog.form.username.trim()) {
    ElMessage.warning('请输入用户名')
    return
  }
  createDialog.submitting = true
  try {
    const result = await createAdminUser({
      email: createDialog.form.email.trim(),
      username: createDialog.form.username.trim(),
      password: createDialog.form.password || undefined,
    })
    createDialog.result = result
    ElMessage.success('用户创建成功')
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.error || '创建失败')
  } finally {
    createDialog.submitting = false
  }
}

const finishCreate = () => {
  createDialog.visible = false
  load()
}

const copyText = (text: string, label = '内容') => {
  navigator.clipboard?.writeText(text).then(
    () => ElMessage.success(`${label}已复制`),
    () => ElMessage.warning('复制失败'),
  )
}

onMounted(() => {
  // 支持从仪表盘等入口带 query 跳入并恢复筛选
  if (route.query.disabled === '1') filter.disabled = '1'
  const startDate = typeof route.query.startDate === 'string' ? route.query.startDate : ''
  const endDate = typeof route.query.endDate === 'string' ? route.query.endDate : ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(startDate) && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    filter.registrationDateRange = [startDate, endDate]
  }
  load()
  updateIsMobile()
  window.addEventListener('resize', updateIsMobile)
})
onUnmounted(() => {
  window.removeEventListener('resize', updateIsMobile)
})

// 移动端检测（< 640px）：用于弹窗宽度自适应
const isMobile = ref(false)
const updateIsMobile = () => {
  isMobile.value = window.innerWidth < 640
}
</script>

<template>
  <div v-loading="loading" class="mx-auto max-w-[1400px]">
    <div class="flex flex-wrap items-end gap-3 mb-4">
      <h2 class="text-xl font-semibold text-ink-900 mr-auto">用户管理</h2>

      <el-input
        v-model="filter.keyword"
        placeholder="搜索邮箱 / 用户名 / UID"
        clearable
        class="!w-56"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      >
        <template #append>
          <el-button @click="handleSearch">搜索</el-button>
        </template>
      </el-input>

      <el-date-picker
        v-model="filter.registrationDateRange"
        type="daterange"
        value-format="YYYY-MM-DD"
        range-separator="至"
        start-placeholder="注册开始日期"
        end-placeholder="注册结束日期"
        clearable
        class="!w-[320px] !max-w-[320px] !flex-none"
        @change="handleSearch"
      />

      <el-select
        v-model="filter.disabled"
        placeholder="状态"
        clearable
        class="!w-32"
        @change="handleSearch"
      >
        <el-option label="全部" value="" />
        <el-option label="正常" value="0" />
        <el-option label="已禁用" value="1" />
      </el-select>

      <el-button @click="load">刷新</el-button>
    </div>

    <div class="flex flex-wrap items-center gap-3 mb-4">
      <el-button
        type="primary"
        :disabled="batchCreditDialog.submitting || createDialog.submitting"
        @click="openCreateDialog"
      >
        创建用户
      </el-button>
      <el-button
        type="primary"
        :disabled="batchCreditDialog.submitting || batchDeleting"
        @click="openBatchCreditDialog"
      >
        批量调整积分
      </el-button>
      <el-tooltip
        content="批量删除不可恢复，需先勾选用户"
        placement="top"
        :disabled="selectedUids.length > 0"
      >
        <span>
          <el-button
            type="danger"
            plain
            :disabled="selectedUids.length === 0 || batchCreditDialog.submitting"
            :loading="batchDeleting"
            @click="handleBatchDelete"
          >
            批量删除
          </el-button>
        </span>
      </el-tooltip>
      <span v-if="selectedUids.length > 0" class="text-sm text-ink-500">
        已选 <span class="font-semibold text-accent-600">{{ selectedUids.length }}</span> 个用户
        <el-button link size="small" type="info" @click="clearSelection">清空</el-button>
      </span>
      <span v-else class="text-xs text-ink-400">
        批量调整积分不勾选则作用于全部非管理员用户；批量删除需先勾选
      </span>
    </div>

    <el-card shadow="never" class="!rounded-xl user-list-card">
      <el-table
        :data="list"
        stripe
        size="small"
        class="user-list-table"
        @selection-change="handleSelectionChange"
        @sort-change="handleSortChange"
      >
        <el-table-column
          type="selection"
          width="42"
          :selectable="isSelectable"
        />
        <el-table-column label="头像" width="56" align="center">
          <template #default="{ row }">
            <el-image
              :src="row.avatar || defaultAvatar"
              :alt="row.username || row.email"
              :title="row.username || row.email"
              :preview-src-list="[row.avatar || defaultAvatar]"
              preview-teleported
              fit="cover"
              class="w-8 h-8 rounded-full object-cover border border-border-default bg-ink-50"
              loading="lazy"
              @error="onAvatarError"
            />
          </template>
        </el-table-column>
        <el-table-column label="邮箱 / UID" min-width="190">
          <template #default="{ row }">
            <div class="flex min-w-0 flex-col gap-0 leading-tight">
              <span
                class="truncate text-ink-900"
                :title="row.email || '-'"
              >{{ row.email || '-' }}</span>
              <div class="flex min-w-0 items-center gap-1">
                <code class="min-w-0 truncate text-[10px] text-ink-400 font-mono" :title="row.id">{{ row.id.slice(0, 10) }}…</code>
                <el-button link size="small" class="!shrink-0 !p-0 !text-xs" @click="copyUid(row.id)">复制 UID</el-button>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="用户名" min-width="110">
          <template #default="{ row }">
            <span class="block truncate text-ink-700" :title="row.username || '-'">{{ row.username || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="积分余额" width="82" align="right">
          <template #default="{ row }">
            <el-tag type="success" effect="plain" size="small">
              {{ row.credits_balance ?? 0 }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="已用 / 可用 / 预扣" width="158" align="right">
          <template #default="{ row }">
            <span
              class="storage-cell block truncate text-xs tabular-nums"
              :title="`已用 ${formatStorageBytes(row.storage_used_bytes ?? 0)} / 可用 ${formatStorageBytes(row.storage_available_bytes ?? 0)} / 预扣 ${formatStorageBytes(row.storage_pending_bytes ?? 0)}，点击查看存储明细`"
              @click="goStorageDetail(row.id)"
            >
              {{ formatStorageBytes(row.storage_used_bytes ?? 0) }} /
              {{ formatStorageBytes(row.storage_available_bytes ?? 0) }} /
              <span
                v-if="(row.storage_pending_bytes ?? 0) > 0"
                class="font-medium text-warning-600"
                title="上传预扣未结算的额度；长期不消说明结算链路异常，可到存储明细清理"
              >⚠ {{ formatStorageBytes(row.storage_pending_bytes) }}</span>
              <span v-else class="text-ink-400">{{ formatStorageBytes(row.storage_pending_bytes ?? 0) }}</span>
            </span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="68">
          <template #default="{ row }">
            <el-tag
              v-if="row.is_admin"
              type="warning"
              effect="dark"
              size="small"
            >管理员</el-tag>
            <el-tag
              v-else-if="row.is_disabled"
              type="danger"
              effect="dark"
              size="small"
            >已禁用</el-tag>
            <el-tag v-else type="success" effect="plain" size="small">正常</el-tag>
          </template>
        </el-table-column>
        <el-table-column
          label="今日使用工具"
          prop="today_usage_count"
          sortable="custom"
          width="142"
          align="center"
        >
          <template #default="{ row }">
            <template v-if="(row.today_usage_count ?? 0) > 0">
              <el-popover
                placement="left-start"
                :width="280"
                trigger="hover"
                :show-after="120"
                popper-class="today-tools-popover"
                :disabled="!row.today_tools || row.today_tools.length === 0"
              >
                <template #reference>
                  <span class="cursor-pointer inline-flex items-baseline gap-0.5 px-1.5 py-0.5 rounded hover:bg-accent-50 transition-colors tabular-nums leading-tight">
                    <span class="font-semibold text-accent-600 text-sm">{{ row.today_tool_count ?? 0 }}</span>
                    <span class="text-ink-500 text-xs mx-0.5">个工具 /</span>
                    <span class="font-semibold text-accent-600 text-sm">{{ row.today_usage_count ?? 0 }}</span>
                    <span class="text-ink-500 text-xs ml-0.5">次</span>
                  </span>
                </template>
                <div v-if="row.today_tools && row.today_tools.length > 0">
                  <div class="text-xs font-medium text-ink-700 mb-2 flex items-center justify-between">
                    <span>今日使用的工具</span>
                    <span class="text-ink-400">共 {{ row.today_tools.length }} 个 · {{ row.today_usage_count }} 次</span>
                  </div>
                  <ul class="space-y-1 max-h-64 overflow-auto">
                    <li
                      v-for="t in row.today_tools"
                      :key="t.tool_url"
                      class="flex items-center justify-between gap-2 text-xs hover:bg-accent-50 -mx-1 px-1 py-0.5 rounded"
                    >
                      <a
                        v-if="isSafeToolUrl(t.tool_url)"
                        :href="t.tool_url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-ink-800 truncate hover:text-accent-600"
                        :title="t.tool_title"
                      >
                        {{ t.tool_title }}
                      </a>
                      <span v-else class="text-ink-800 truncate">{{ t.tool_title }}</span>
                      <el-tag size="small" effect="plain" type="info" class="!shrink-0">
                        {{ t.use_count }} 次
                      </el-tag>
                    </li>
                  </ul>
                </div>
              </el-popover>
            </template>
            <span v-else class="text-xs text-ink-400">-</span>
          </template>
        </el-table-column>
        <el-table-column label="注册位置" width="112">
          <template #default="{ row }">
            <div class="flex flex-col gap-0.5 leading-tight">
              <span
                v-if="row.register_country || row.register_city"
                class="text-xs text-ink-700"
              >
                {{ formatLocation(row.register_country, row.register_city) }}
              </span>
              <span
                v-else
                class="text-xs text-ink-400"
              >-</span>
              <span
                v-if="row.register_ip"
                class="text-[10px] text-ink-400 font-mono"
                :title="`首次工具使用时的 IP（CF-Connecting-IP）`"
              >
                {{ row.register_ip }}
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="注册 / 最后登录" min-width="145">
          <template #default="{ row }">
            <div class="flex flex-col gap-0.5 leading-tight">
              <div class="flex items-center gap-1 text-[11px]">
                <span class="text-ink-400">注册</span>
                <span class="text-ink-700 tabular-nums">{{ formatTime(row.created_at) }}</span>
              </div>
              <div class="flex items-center gap-1 text-[11px]">
                <span class="text-ink-400">登录</span>
                <span class="text-ink-700 tabular-nums">{{ formatTime(row.last_login) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="72" fixed="right" align="center">
          <template #default="{ row }">
            <el-popover
              placement="bottom-end"
              :width="140"
              trigger="click"
              :teleported="true"
              :show-arrow="false"
              :hide-after="0"
              popper-class="row-action-popover"
            >
              <template #reference>
                <el-button link size="small" type="primary" @click.stop>
                  操作<el-icon class="el-icon--right"><ArrowDown /></el-icon>
                </el-button>
              </template>
              <ul class="row-action-menu" @click.stop>
                <li class="row-action-item" @click="openCreditDialog(row)">调整积分</li>
                <li class="row-action-item" @click="openLogsDialog(row)">积分明细</li>
                <li class="row-action-item" @click="openStorageDialog(row)">调整存储</li>
                <li class="row-action-item" @click="openEditDialog(row)">改名</li>
                <!-- 第三方登录（Google 等）用户没有密码，不提供后台改密入口 -->
                <li v-if="row.has_password" class="row-action-item" @click="openResetPwdDialog(row)">改密</li>
                <li v-if="!row.is_admin" class="row-action-item row-action-divider" @click="handleToggleDisabled(row)">
                  {{ row.is_disabled ? '启用' : '禁用' }}
                </li>
                <li v-if="!row.is_admin" class="row-action-item row-action-item-danger" @click="handleDeleteUser(row)">
                  删除
                </li>
              </ul>
            </el-popover>
          </template>
        </el-table-column>
      </el-table>

      <div :class="isMobile ? 'flex justify-center mt-4 overflow-x-auto py-1' : 'flex justify-end mt-4'">
        <el-pagination
          :current-page="pagination.page"
          :page-size="pagination.pageSize"
          :total="pagination.total"
          :page-count="pagination.totalPages"
          :layout="isMobile ? 'prev, pager, next' : 'total, prev, pager, next, jumper'"
          :pager-count="isMobile ? 5 : 7"
          :small="isMobile"
          :background="true"
          @current-change="handlePageChange"
        />
      </div>
    </el-card>

    <!-- 积分调整弹窗 -->
    <el-dialog
      v-model="creditDialog.visible"
      :title="`调整积分 - ${creditDialog.userLabel}`"
      :width="isMobile ? '92vw' : '420px'"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :before-close="beforeCloseCreditDialog"
    >
      <el-form :label-width="isMobile ? '64px' : '80px'" class="!mt-2">
        <el-form-item label="操作类型">
          <el-radio-group v-model="creditDialog.type">
            <el-radio-button value="grant">赠送</el-radio-button>
            <el-radio-button value="deduct">扣减</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="金额" required>
          <el-input-number
            v-model="creditDialog.amount"
            :min="1"
            :max="1000000"
            :step="10"
            controls-position="right"
            class="!w-full"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input
            v-model="creditDialog.reason"
            placeholder="可选，将记录在流水中"
            maxlength="200"
            show-word-limit
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <!-- 移动端按钮纵向堆叠 + 占满宽度，桌面端保持横向 -->
        <div :class="isMobile ? 'flex flex-col gap-2 w-full' : 'flex justify-end gap-2'">
          <el-button
            @click="requestCloseCreditDialog"
            :class="isMobile ? '!w-full !order-2' : '!order-1'"
          >取消</el-button>
          <el-button
            type="primary"
            :loading="creditDialog.submitting"
            @click="submitCredit"
            :class="isMobile ? '!w-full !order-1' : '!order-2'"
          >
            确认{{ creditDialog.type === 'grant' ? '赠送' : '扣减' }}
          </el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 调整存储弹窗（赠送 / 扣减） -->
    <el-dialog
      v-model="storageDialog.visible"
      :title="`调整存储 - ${storageDialog.userLabel}`"
      :width="isMobile ? '92vw' : '440px'"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :before-close="beforeCloseStorageDialog"
    >
      <el-form :label-width="isMobile ? '64px' : '80px'" class="!mt-2">
        <el-form-item label="操作类型">
          <el-radio-group v-model="storageDialog.type">
            <el-radio-button value="grant">赠送</el-radio-button>
            <el-radio-button value="deduct">扣减</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="容量" required>
          <div class="flex w-full gap-2">
            <el-input-number
              v-model="storageDialog.amount"
              :min="storageDialog.unit === 'GB' ? 0.01 : 1"
              :max="storageDialog.unit === 'GB' ? 1024 : 1048576"
              :step="storageDialog.unit === 'GB' ? 1 : 100"
              :precision="storageDialog.unit === 'GB' ? 2 : 0"
              controls-position="right"
              class="!flex-1 min-w-0"
            />
            <el-select
              v-model="storageDialog.unit"
              class="!w-24"
              @change="onStorageUnitChange"
            >
              <el-option label="MB" value="MB" />
              <el-option label="GB" value="GB" />
            </el-select>
          </div>
          <div class="text-xs text-ink-500 mt-1 w-full">
            可选 MB / GB，1 GB = 1024 MB（如赠 2 GB 选 GB 后填 2 即可）
          </div>
        </el-form-item>
        <el-form-item label="调整预览">
          <div class="w-full rounded-md px-3 py-2 text-xs bg-surface-2 text-ink-600 leading-relaxed">
            当前额度
            <span class="font-semibold text-ink-900 tabular-nums">{{ formatStorageBytes(storageDialog.quotaBefore) }}</span>
            <span class="text-ink-400">（已用 {{ formatStorageBytes(storageDialog.usedBytes) }}）</span>
            <template v-if="storageMb > 0">
              <span class="mx-1 text-ink-400">→</span>
              调整后
              <span
                class="font-semibold tabular-nums"
                :class="storageDialog.type === 'grant' ? 'text-emerald-600' : 'text-rose-600'"
              >{{ formatStorageBytes(storageQuotaAfter) }}</span>
              <span
                v-if="storageDialog.type === 'deduct' && storageQuotaAfter < storageDialog.usedBytes"
                class="text-danger-600 block mt-0.5"
              >
                ⚠️ 调整后额度低于已用：已有文件保留，但剩余可用为 0
              </span>
            </template>
          </div>
        </el-form-item>
        <el-form-item label="备注">
          <el-input
            v-model="storageDialog.reason"
            placeholder="可选"
            maxlength="200"
            show-word-limit
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <!-- 移动端按钮纵向堆叠 + 占满宽度，桌面端保持横向 -->
        <div :class="isMobile ? 'flex flex-col gap-2 w-full' : 'flex justify-end gap-2'">
          <el-button
            @click="requestCloseStorageDialog"
            :class="isMobile ? '!w-full !order-2' : '!order-1'"
          >取消</el-button>
          <el-button
            type="primary"
            :loading="storageDialog.submitting"
            @click="submitStorage"
            :class="isMobile ? '!w-full !order-1' : '!order-2'"
          >
            确认{{ storageDialog.type === 'grant' ? '赠送' : '扣减' }}
          </el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 改名弹窗 -->
    <el-dialog
      v-model="editDialog.visible"
      title="修改用户名"
      :width="isMobile ? '92vw' : '380px'"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :before-close="beforeCloseEditDialog"
    >
      <el-form :label-width="isMobile ? '64px' : '80px'" class="!mt-2">
        <el-form-item label="用户名">
          <el-input v-model="editDialog.username" maxlength="64" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <div :class="isMobile ? 'flex flex-col gap-2 w-full' : 'flex justify-end gap-2'">
          <el-button
            @click="requestCloseEditDialog"
            :class="isMobile ? '!w-full !order-2' : '!order-1'"
          >取消</el-button>
          <el-button
            type="primary"
            :loading="editDialog.submitting"
            @click="submitEdit"
            :class="isMobile ? '!w-full !order-1' : '!order-2'"
          >保存</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 批量积分调整弹窗 -->
    <el-dialog
      v-model="batchCreditDialog.visible"
      :title="batchCreditDialog.lastResult ? '批量调整完成' : '批量调整积分'"
      :width="isMobile ? '92vw' : '560px'"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :before-close="beforeCloseBatchCreditDialog"
      @close="closeBatchCreditDialog"
    >
      <template v-if="!batchCreditDialog.lastResult">
        <el-form :label-width="isMobile ? '64px' : '80px'" class="!mt-2">
          <el-form-item label="操作类型">
            <el-radio-group v-model="batchCreditDialog.type">
              <el-radio-button value="grant">赠送</el-radio-button>
              <el-radio-button value="deduct">扣减</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="金额" required>
            <el-input-number
              v-model="batchCreditDialog.amount"
              :min="1"
              :max="1000000"
              :step="10"
              controls-position="right"
              class="!w-full"
            />
          </el-form-item>
          <el-form-item label="备注">
            <el-input
              v-model="batchCreditDialog.reason"
              placeholder="可选，将记录在所有流水中"
              maxlength="200"
              show-word-limit
            />
          </el-form-item>
          <el-form-item label="作用范围">
            <div
              class="w-full rounded-md px-3 py-2 text-sm border"
              :class="
                selectedUids.length > 0
                  ? 'bg-accent-50 border-accent-200 text-accent-700'
                  : 'bg-danger-50 border-danger-200 text-danger-700'
              "
            >
              <template v-if="selectedUids.length > 0">
                ✓ 已勾选 <strong>{{ selectedUids.length }}</strong> 个用户
                <span class="text-ink-500 text-xs ml-1">（管理员行已自动排除）</span>
              </template>
              <template v-else>
                ⚠️ 未勾选任何用户，将作用于
                <strong>全部非管理员用户</strong>
                （管理员和您自己已被自动排除）
              </template>
            </div>
            <div class="text-xs text-ink-500 mt-1">
              deduct 模式：余额不足时会扣到 0，流水会标注实际扣减额。
            </div>
          </el-form-item>
        </el-form>
      </template>

      <template v-else>
        <el-descriptions :column="2" border size="small" class="!mt-2">
          <el-descriptions-item label="处理总数">{{ batchCreditDialog.lastResult.total }}</el-descriptions-item>
          <el-descriptions-item label="成功">{{ batchCreditDialog.lastResult.succeeded }}</el-descriptions-item>
          <el-descriptions-item label="跳过（余额为 0）">{{ batchCreditDialog.lastResult.skipped }}</el-descriptions-item>
          <el-descriptions-item label="失败">{{ batchCreditDialog.lastResult.failed.length }}</el-descriptions-item>
          <el-descriptions-item label="净变动" :span="2">
            <span :class="batchCreditDialog.lastResult.total_delta >= 0 ? 'text-success-600' : 'text-danger-600'">
              {{ batchCreditDialog.lastResult.total_delta >= 0 ? '+' : '' }}{{ batchCreditDialog.lastResult.total_delta }}
            </span>
            <span class="text-ink-500 text-xs ml-2">
              （绝对变动合计 {{ batchCreditDialog.lastResult.balance_change_total }}）
            </span>
          </el-descriptions-item>
        </el-descriptions>

        <div
          v-if="batchCreditDialog.lastResult.failed.length > 0"
          class="mt-4 max-h-48 overflow-auto rounded border border-danger-200 bg-danger-50 p-2"
        >
          <div class="text-sm font-medium text-danger-700 mb-1">失败列表：</div>
          <ul class="text-xs text-ink-700 space-y-0.5">
            <li v-for="f in batchCreditDialog.lastResult.failed" :key="f.uid">
              <code class="text-ink-500">{{ f.uid.slice(0, 12) }}…</code>
              — {{ f.error }}
            </li>
          </ul>
        </div>
      </template>

      <template #footer>
        <div :class="isMobile ? 'flex flex-col gap-2 w-full' : 'flex justify-end gap-2'">
          <template v-if="!batchCreditDialog.lastResult">
            <el-button
              @click="requestCloseBatchCreditDialog"
              :class="isMobile ? '!w-full !order-2' : '!order-1'"
            >取消</el-button>
            <el-button
              type="primary"
              :loading="batchCreditDialog.submitting"
              @click="submitBatchCredit"
              :class="isMobile ? '!w-full !order-1' : '!order-2'"
            >
              确认{{ batchCreditDialog.type === 'grant' ? '赠送' : '扣减' }}
            </el-button>
          </template>
          <template v-else>
            <el-button
              type="primary"
              @click="closeBatchCreditDialog"
              :class="isMobile ? '!w-full' : ''"
            >关闭</el-button>
          </template>
        </div>
      </template>
    </el-dialog>

    <!-- 单用户积分明细弹窗 -->
    <el-dialog
      v-model="logsDialog.visible"
      :title="`积分明细 - ${logsDialog.userLabel}`"
      :width="isMobile ? '92vw' : '820px'"
      :close-on-click-modal="true"
    >
      <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div class="flex items-baseline gap-2">
          <span class="text-sm text-ink-500">当前余额</span>
          <span class="text-xl font-semibold text-emerald-600 tabular-nums">
            {{ logsDialog.currentBalance.toLocaleString('zh-CN') }}
          </span>
          <span class="text-xs text-ink-500">积分</span>
          <span class="text-xs text-ink-400 ml-2">
            UID: <code>{{ logsDialog.uid.slice(0, 12) }}…</code>
          </span>
        </div>
        <el-radio-group
          v-model="logsDialog.type"
          size="small"
          @change="handleLogsTypeChange"
        >
          <el-radio-button value="">全部</el-radio-button>
          <el-radio-button value="grant">获得</el-radio-button>
          <el-radio-button value="deduct">消费</el-radio-button>
          <el-radio-button value="reverse">退还</el-radio-button>
        </el-radio-group>
      </div>

      <el-table
        :data="logsDialog.list"
        v-loading="logsDialog.loading"
        stripe
        size="small"
        :max-height="500"
        :empty-text="logsDialog.loading ? '加载中…' : '暂无流水记录'"
      >
        <el-table-column label="时间" width="150">
          <template #default="{ row }">
            <span class="text-xs text-ink-700 tabular-nums">{{ formatTime(row.created_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="typeMeta(row.type).type" size="small" effect="plain">
              {{ typeMeta(row.type).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="变动" width="90" align="right">
          <template #default="{ row }">
            <span
              class="tabular-nums font-semibold"
              :class="logAmountClass(row)"
            >
              {{ formatLogAmount(row) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="余额" width="80" align="right">
          <template #default="{ row }">
            <span class="tabular-nums text-ink-700">{{ row.balance_after }}</span>
          </template>
        </el-table-column>
        <el-table-column label="来源" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="sourceMeta(row.source).type" size="small" effect="plain">
              {{ sourceMeta(row.source).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作人" min-width="140">
          <template #default="{ row }">
            <span class="text-xs text-ink-700">
              {{ row.operator_name || row.operator_email || row.operator_uid }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="原因" min-width="200">
          <template #default="{ row }">
            <span class="text-xs text-ink-600 break-all">{{ row.reason || '-' }}</span>
          </template>
        </el-table-column>
      </el-table>

      <div :class="isMobile ? 'flex justify-center mt-3 overflow-x-auto py-1' : 'flex justify-end mt-3'">
        <el-pagination
          :current-page="logsDialog.page"
          :page-size="logsDialog.pageSize"
          :total="logsDialog.total"
          :page-count="Math.max(1, Math.ceil(logsDialog.total / logsDialog.pageSize))"
          :layout="isMobile ? 'prev, pager, next' : 'total, prev, pager, next'"
          :pager-count="isMobile ? 5 : 7"
          :small="isMobile"
          :background="true"
          @current-change="handleLogsPageChange"
        />
      </div>
    </el-dialog>

    <!-- 重置密码弹窗（仅邮箱+密码注册的用户） -->
    <el-dialog
      v-model="resetPwdDialog.visible"
      :title="`重置密码 - ${resetPwdDialog.userLabel}`"
      :width="isMobile ? '92vw' : '480px'"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :before-close="beforeCloseResetPwdDialog"
    >
      <template v-if="!resetPwdDialog.result">
        <el-alert
          type="warning"
          title="重置后旧密码立即失效，请将新密码告知用户。"
          :closable="false"
          show-icon
          class="!mb-4"
        />
        <el-form :label-width="isMobile ? '64px' : '90px'" class="!mt-2">
          <el-form-item label="新密码">
            <el-input
              v-model="resetPwdDialog.password"
              :type="resetPwdDialog.showPassword ? 'text' : 'password'"
              placeholder="留空将自动生成 10 位随机密码"
              maxlength="64"
              clearable
            >
              <template #suffix>
                <div class="flex items-center gap-1">
                  <el-tooltip content="生成 10 位随机密码" placement="top">
                    <el-button
                      link
                      size="small"
                      :icon="Refresh"
                      @click="fillResetGeneratedPassword"
                    />
                  </el-tooltip>
                  <el-tooltip
                    :content="resetPwdDialog.showPassword ? '隐藏密码' : '显示密码'"
                    placement="top"
                  >
                    <el-button
                      link
                      size="small"
                      :icon="resetPwdDialog.showPassword ? View : Hide"
                      @click="resetPwdDialog.showPassword = !resetPwdDialog.showPassword"
                    />
                  </el-tooltip>
                </div>
              </template>
            </el-input>
            <div class="text-xs text-ink-500 mt-1">
              仅邮箱 + 密码注册的用户支持改密；Google 等第三方登录用户没有密码，不显示此入口。
            </div>
          </el-form-item>
        </el-form>
      </template>

      <template v-else>
        <el-alert
          type="success"
          title="密码重置成功！请妥善保存以下新密码并告知用户。"
          :closable="false"
          show-icon
          class="!mb-4"
        />
        <el-descriptions :column="1" border size="default">
          <el-descriptions-item label="新密码">
            <div class="flex items-center gap-2 flex-wrap">
              <code class="text-sm font-mono text-rose-600 select-all">
                {{ resetPwdDialog.result.generated_password || resetPwdDialog.password }}
              </code>
              <el-tag
                v-if="resetPwdDialog.result.generated_password"
                size="small"
                type="warning"
                effect="plain"
              >服务端生成</el-tag>
              <el-tag v-else size="small" type="info" effect="plain">管理员设置</el-tag>
              <el-button
                link
                size="small"
                type="primary"
                @click="copyText(resetPwdDialog.result.generated_password || resetPwdDialog.password, '新密码')"
              >
                复制
              </el-button>
            </div>
          </el-descriptions-item>
        </el-descriptions>
        <div
          v-if="resetPwdDialog.result.generated_password"
          class="text-xs text-danger-600 mt-3"
        >
          ⚠️ 此密码仅展示一次，关闭弹窗后无法再次查看，请立即复制并告知用户。
        </div>
      </template>

      <template #footer>
        <template v-if="!resetPwdDialog.result">
          <el-button @click="requestCloseResetPwdDialog">取消</el-button>
          <el-button
            type="primary"
            :loading="resetPwdDialog.submitting"
            @click="submitResetPwd"
          >
            确认重置
          </el-button>
        </template>
        <template v-else>
          <el-button type="primary" @click="finishResetPwd">完成</el-button>
        </template>
      </template>
    </el-dialog>

    <!-- 创建用户弹窗 -->
    <el-dialog
      v-model="createDialog.visible"
      title="创建用户"
      :width="isMobile ? '92vw' : '520px'"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :before-close="beforeCloseCreateDialog"
    >
      <!-- 表单面板 -->
      <template v-if="!createDialog.result">
        <el-form :label-width="isMobile ? '64px' : '90px'" class="!mt-2">
          <el-form-item label="邮箱" required>
            <el-input
              v-model="createDialog.form.email"
              placeholder="例如：user@example.com"
              maxlength="120"
              clearable
            />
          </el-form-item>
          <el-form-item label="用户名" required>
            <el-input
              v-model="createDialog.form.username"
              placeholder="用户显示名"
              maxlength="64"
              clearable
            />
          </el-form-item>
          <el-form-item label="初始密码">
            <el-input
              v-model="createDialog.form.password"
              :type="createDialog.showPassword ? 'text' : 'password'"
              placeholder="留空将自动生成 10 位随机密码"
              maxlength="64"
              clearable
            >
              <template #suffix>
                <div class="flex items-center gap-1">
                  <el-tooltip content="生成 10 位随机密码" placement="top">
                    <el-button
                      link
                      size="small"
                      :icon="Refresh"
                      @click="fillGeneratedPassword"
                    />
                  </el-tooltip>
                  <el-tooltip
                    :content="createDialog.showPassword ? '隐藏密码' : '显示密码'"
                    placement="top"
                  >
                    <el-button
                      link
                      size="small"
                      :icon="createDialog.showPassword ? View : Hide"
                      @click="createDialog.showPassword = !createDialog.showPassword"
                    />
                  </el-tooltip>
                </div>
              </template>
            </el-input>
            <div class="text-xs text-ink-500 mt-1">
              留空时由后端生成 10 位小写字母 + 数字随机密码，并在成功面板中展示一次。
            </div>
          </el-form-item>
        </el-form>
      </template>

      <!-- 成功面板 -->
      <template v-else>
        <el-alert
          type="success"
          title="用户创建成功！请妥善保存以下信息并告知用户。"
          :closable="false"
          show-icon
          class="!mb-4"
        />
        <el-descriptions :column="1" border size="default">
          <el-descriptions-item label="UID">
            <div class="flex items-center gap-2">
              <code class="text-xs text-ink-700 break-all">{{ createDialog.result.id }}</code>
              <el-button link size="small" @click="copyText(createDialog.result.id, 'UID')">
                复制
              </el-button>
            </div>
          </el-descriptions-item>
          <el-descriptions-item label="邮箱">
            <span class="text-ink-900">{{ createDialog.result.email }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="用户名">
            <span class="text-ink-900">{{ createDialog.result.username }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="权限">
            <el-tag type="success" effect="plain" size="small">普通用户</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="初始密码">
            <div class="flex items-center gap-2 flex-wrap">
              <code class="text-sm font-mono text-rose-600 select-all">
                {{ createDialog.result.generated_password || createDialog.form.password }}
              </code>
              <el-tag
                v-if="createDialog.result.generated_password"
                size="small"
                type="warning"
                effect="plain"
              >服务端生成</el-tag>
              <el-tag
                v-else
                size="small"
                type="info"
                effect="plain"
              >管理员设置</el-tag>
              <el-button
                link
                size="small"
                type="primary"
                @click="copyText(createDialog.result.generated_password || createDialog.form.password, '初始密码')"
              >
                复制
              </el-button>
            </div>
          </el-descriptions-item>
        </el-descriptions>
        <div
          v-if="createDialog.result.generated_password"
          class="text-xs text-danger-600 mt-3"
        >
          ⚠️ 此密码由服务端生成，仅展示一次，关闭弹窗后无法再次查看，请立即复制并告知用户。
        </div>
        <div
          v-else
          class="text-xs text-ink-500 mt-3"
        >
          此密码由您在表单中设置，关闭弹窗后如遗忘可通过「重置密码」流程处理。
        </div>
      </template>

      <template #footer>
        <template v-if="!createDialog.result">
          <el-button @click="requestCloseCreateDialog">取消</el-button>
          <el-button
            type="primary"
            :loading="createDialog.submitting"
            @click="submitCreate"
          >
            创建
          </el-button>
        </template>
        <template v-else>
          <el-button type="primary" @click="finishCreate">完成</el-button>
        </template>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.user-list-card :deep(.el-card__body) {
  padding: 12px;
}

.user-list-table :deep(.el-table__cell) {
  padding: 6px 0;
}

.user-list-table :deep(.cell) {
  padding-left: 6px;
  padding-right: 6px;
}

/* 存储列：链接化样式，点击跳转存储明细页 */
.storage-cell {
  color: rgb(var(--accent-600));
  cursor: pointer;
  text-decoration: none;
  transition: color 0.15s ease;
}
.storage-cell:hover {
  text-decoration: underline;
  color: rgb(var(--accent-700));
}

/* 行操作 popover 内部菜单：替代 el-dropdown-menu 的自定义 ul/li 渲染。
   用 popover 比 el-dropdown 在触屏上更可靠（一次 tap 直接显示，无 focus 二次点击问题）。 */
.row-action-menu {
  list-style: none;
  margin: 0;
  padding: 4px 0;
  min-width: 110px;
}
.row-action-item {
  padding: 8px 12px;
  font-size: 13px;
  color: rgb(63, 63, 70);
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.12s ease, color 0.12s ease;
}
.row-action-item:hover,
.row-action-item:active {
  background-color: rgb(239, 246, 255);
  color: rgb(234, 88, 12);
}
.row-action-divider {
  border-top: 1px solid rgb(244, 244, 245);
  margin-top: 4px;
  padding-top: 8px;
}
.row-action-item-danger {
  color: rgb(220, 38, 38);
}
.row-action-item-danger:hover,
.row-action-item-danger:active {
  background-color: rgb(254, 242, 242);
  color: rgb(185, 28, 28);
}
</style>