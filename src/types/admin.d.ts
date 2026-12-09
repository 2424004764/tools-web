// 后台管理相关 TS 类型

/** 后台分页 */
export interface AdminPagination {
  total: number
  page: number
  pageSize: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

/** 用户（管理视图） */
export interface AdminUser {
  id: string
  email: string | null
  username: string | null
  avatar: string | null
  is_admin: number
  is_disabled: number
  disabled_reason: string | null
  disabled_at: string | null
  created_at: string
  last_login: string | null
  /** 是否设置过密码（邮箱+密码注册为 1；Google 等第三方登录为 0，无密码不可后台改密） */
  has_password?: number
  credits_balance?: number
  credits_earned?: number
  credits_spent?: number
  /** 用户存储已使用的字节数 */
  storage_used_bytes?: number
  /** 扣除有效上传预留后的可用存储字节数 */
  storage_available_bytes?: number
  /** 总存储配额字节数 */
  storage_quota_bytes?: number
  /** 有效上传预留（预扣）字节数：>0 且长期不消说明结算链路异常，可到存储明细清理 */
  storage_pending_bytes?: number
  /** 今日（本地 UTC+8 00:00 至今）使用过的工具数（DISTINCT tool_url）；0 表示今日未使用 */
  today_tool_count?: number
  /** 今日（本地 UTC+8 00:00 至今）工具使用总次数（每次进入工具页 = 1 次） */
  today_usage_count?: number
  /** 今日使用的工具明细（按 use_count 倒序），悬浮时展示 */
  today_tools?: TodayToolUsageItem[]
  /** 注册位置（取自最早一条 tool_usage_records 的地理位置），可能为 null */
  register_country?: string | null
  register_city?: string | null
  /** 注册 IP（取自最早一条 tool_usage_records 的 ip），可能为 null（旧记录无 ip 列） */
  register_ip?: string | null
}

/** 后台用户列表中「今日使用工具」悬浮明细条目 */
export interface TodayToolUsageItem {
  tool_url: string
  tool_title: string
  use_count: number
}

/** 创建用户请求体（管理员手动创建） */
export interface CreateUserPayload {
  email: string
  username: string
  /** 可选；留空时后端兜底生成 10 位 [a-z0-9] */
  password?: string
}

/** 创建用户返回结果 */
export interface CreateUserResult {
  id: string
  email: string
  username: string
  is_admin: boolean
  /** 仅当 password 留空由后端兜底生成时才存在；前端需提示用户复制并妥善保存 */
  generated_password?: string
}

/** 用户详情（含积分） */
export interface AdminUserDetail {
  user: AdminUser
  credits: AdminUserCredits
  recentTransactions: CreditTransaction[]
}

/** 积分主表 */
export interface AdminUserCredits {
  balance: number
  total_earned: number
  total_spent: number
  frozen: number
  remark: string | null
  created_at: string | null
  updated_at: string | null
}

/** 积分流水 */
export interface CreditTransaction {
  id: string
  uid: string
  type: 'grant' | 'deduct' | 'reverse' | 'refund'
  amount: number
  balance_after: number
  reason: string | null
  /** 流水来源：迁移前的老数据为 null（前端展示为"未知"） */
  source: 'system' | 'admin' | 'tool' | 'recharge' | 'oauth' | 'ai_gateway' | null
  operator_uid: string
  operator_email?: string
  operator_name?: string | null
  user_email?: string
  user_name?: string | null
  related_tx_id?: string | null
  created_at: string
}

/** 工具功能 */
export interface ToolFeature {
  id: string
  title: string
  url: string
  category_id: number
  category_name: string
  description: string | null
  logo: string | null
  sort_order: number
  is_enabled: number
  /** 每次使用消耗的积分；0 = 免费（model 维度未配置时的兜底） */
  credit_cost: number
  created_at: string
  updated_at: string
}

/** 上游链单项（tool_models.upstreams JSON 数组的元素） */
export interface ToolModelUpstream {
  /** ai_providers.slug，如 'bafang' */
  provider: string
  /** 厂商侧真实模型 ID（与 tool_models.model_key 解耦） */
  model_id: string
  /** auto = gemini- 前缀走 Google 原生，否则 OpenAI 兼容 */
  style: 'auto' | 'openai' | 'gemini'
  /** 附加请求参数（如动图模型 {"output_format":"gif","frame_count":9,...}）；openai 分支合并进请求体，gemini 忽略 */
  extra_body?: Record<string, string | number | boolean>
}

/** 工具可用的 model（按 model 维度扣费时用） */
export interface ToolModel {
  id: number
  tool_url: string
  model_key: string
  model_label: string
  description: string | null
  credit_cost: number
  sort_order: number
  is_enabled: number
  is_default: number
  /** 有序上游链（failover 按序切换）；null = 未配置（回退 legacy bafang） */
  upstreams: ToolModelUpstream[] | null
  created_at: string
  updated_at: string
}

/** 批量调整积分请求体 */
export interface BatchAdjustCreditPayload {
  type: 'grant' | 'deduct'
  amount: number
  reason?: string
  /** 缺省/空数组 = 作用于所有非管理员用户 */
  uids?: string[]
}

/** 批量调整积分返回 */
export interface BatchAdjustCreditResult {
  /** 实际尝试处理的用户数（已自动排除管理员和发起人） */
  total: number
  succeeded: number
  /** 仅 deduct 模式可能出现：用户余额本就是 0，已跳过 */
  skipped: number
  failed: { uid: string; error: string }[]
  /** 实际余额净变动：grant 为正、deduct 为负（部分扣减按实际值计算） */
  total_delta: number
  /** |实际变动| 之和（审计用） */
  balance_change_total: number
}

/** 批量删除用户返回的单条跳过/失败明细 */
export interface BatchDeleteUserItem {
  uid: string
  email: string | null
  username: string | null
  reason?: string
  error?: string
}

/** 批量删除用户返回 */
export interface BatchDeleteUsersResult {
  /** 提交的 uid 数（去重后） */
  requested: number
  succeeded: number
  /** 受保护（管理员/自己）或不存在而跳过的数量 */
  skipped: number
  skipped_detail: BatchDeleteUserItem[]
  failed: BatchDeleteUserItem[]
}

/** 分类聚合 */
export interface ToolCategorySummary {
  category_id: number
  category_name: string
  /** 分类排序（来自 tool_categories 表，越小越靠前） */
  sort_order?: number
  /** 分类是否启用（0=停用，停用后前台隐藏整个板块） */
  is_enabled?: number
  total: number
  enabled: number
}

/** 仪表盘统计 */
export interface AdminDashboard {
  totalUsers: number
  todayNew: number
  /** 本周新增用户（UTC+8 自然周周一起算） */
  weekNewUsers?: number
  /** 本月新增用户（UTC+8 自然月 1 日起） */
  monthNewUsers?: number
  /** 用户注册趋势（UTC+8 口径；每日近 90 天 / 每周近 12 周周一 / 每月近 12 月，稀疏点由前端补零） */
  userTrend?: {
    daily: ToolUsageTrendPoint[]
    weekly: ToolUsageTrendPoint[]
    monthly: ToolUsageTrendPoint[]
  }
  disabledUsers: number
  totalBalance: number
  totalEarned: number
  todayCreditSpent: number
  creditUsers: number
  recentTransactions: CreditTransaction[]
  tools: { total: number; enabled: number }
  /** 工具使用（依赖 tool_usage_records 表；老版本迁移前为 0） */
  todayToolUsage?: number
  weekToolUsage?: number
  monthToolUsage?: number
  totalToolUsage?: number
  /** TOP 10 工具按时间窗拆分（稀疏：窗口内无数据即为空数组） */
  topTools?: {
    daily: TopToolSummary[]
    weekly: TopToolSummary[]
    monthly: TopToolSummary[]
    all: TopToolSummary[]
  }
  /** 活跃用户：各时间窗使用过工具的去重用户数 */
  activeUserCounts?: { daily: number; weekly: number; monthly: number; all: number }
  /** 活跃用户：各时间窗使用工具次数 TOP 10 用户排名 */
  activeUsers?: {
    daily: ActiveUserSummary[]
    weekly: ActiveUserSummary[]
    monthly: ActiveUserSummary[]
    all: ActiveUserSummary[]
  }
  /** 单用户模式（activeUsers 面板带 uid 查询）：该用户各时间窗使用次数 */
  activeUserUsage?: { daily: number; weekly: number; monthly: number; all: number }
  /** 单用户使用趋势（UTC+8 口径，稀疏点由前端补零） */
  activeUserTrend?: {
    daily: ToolUsageTrendPoint[]
    weekly: ToolUsageTrendPoint[]
    monthly: ToolUsageTrendPoint[]
  }
  /** 工具使用趋势（UTC+8 口径；每日近 30 天 / 每周近 12 周周一 / 每月近 12 月，稀疏点由前端补零） */
  usageTrend?: {
    daily: ToolUsageTrendPoint[]
    weekly: ToolUsageTrendPoint[]
    monthly: ToolUsageTrendPoint[]
  }
  /** 网站访问（站点级 PV，依赖 site_visits 表；老版本迁移前为 0） */
  todaySiteVisits?: number
  weekSiteVisits?: number
  monthSiteVisits?: number
  totalSiteVisits?: number
  /** 网站访问趋势（UTC+8 口径，稀疏点由前端补零） */
  siteVisitTrend?: {
    daily: ToolUsageTrendPoint[]
    weekly: ToolUsageTrendPoint[]
    monthly: ToolUsageTrendPoint[]
  }
  /** 页面访问 TOP 10（按 path 聚合，累计口径） */
  topPages?: TopPageSummary[]
  /** 慢日志统计（依赖 slow_query_logs 表；未迁移兜底全为 0） */
  slowQueries?: SlowQuerySummary
  /** 待审核数（依赖 comments / friend_links 表；未迁移兜底为 0） */
  pendingComments?: number
  pendingFriendLinks?: number
  /** 待审核博客文章数；未迁移兜底为 0 */
  pendingBlogPosts?: number
  /** 待处理意见反馈数；未迁移兜底为 0 */
  pendingFeedback?: number
  /** 全站存储空间概况（依赖 user_storage_quota / storage_reservations 等表；未迁移兜底全为 0） */
  storage?: StorageSummary
  /** 存储新增占用趋势（UTC+8 口径，count 为该周期音乐/AI 图/子站新增占用字节数；稀疏点由前端补零） */
  storageTrend?: {
    daily: ToolUsageTrendPoint[]
    weekly: ToolUsageTrendPoint[]
    monthly: ToolUsageTrendPoint[]
  }
}

/** 全站存储空间概况（口径与存储明细页一致：可用 = 总量 - 已用 - 预扣） */
export interface StorageSummary {
  /** 已发放总空间（sum of quota_bytes） */
  quotaBytes: number
  /** 已使用 */
  usedBytes: number
  /** 预扣中（未过期的上传预留） */
  pendingBytes: number
  /** 预扣中的预留条数：>0 且长期不消说明结算链路异常，可到存储明细清理 */
  pendingCount: number
  /** 可用 = 总量 - 已用 - 预扣 */
  availableBytes: number
  /** 已产生存储记录的用户数 */
  users: number
  /** 来源占用拆解（音乐 / AI 创作图 / 子站上传；other 为已用减去可归集来源的未归集部分） */
  sources: {
    music: { count: number; bytes: number }
    aiCreation: { count: number; bytes: number }
    subsite: { count: number; bytes: number }
    other: { count: number; bytes: number }
  }
}

/** 页面访问 TOP 榜单项（按 path 聚合，累计口径） */
export interface TopPageSummary {
  path: string
  count: number
}

/** 工具使用趋势单个数据点（稀疏，缺失日期由前端补零） */export interface ToolUsageTrendPoint {
  /** 每日/每周为 'YYYY-MM-DD'（每周为周一日期），每月为 'YYYY-MM' */
  date: string
  count: number
}

/** 慢日志按时间窗聚合（UTC+8 自然日 / 周一 / 1 号起） */
export interface SlowQuerySummary {
  today: number
  week: number
  month: number
}

/** TOP 工具条目（仪表盘 / 后台统计共用） */
export interface TopToolSummary {
  tool_url: string
  tool_title: string
  /** 仪表盘用 count，后台统计用 use_count——后端字段不一致，前端用别名兼容 */
  count?: number
  use_count?: number
  last_used_at?: number
}

/** 活跃用户排名项（使用工具次数按 uid 聚合；用户可能已删除，名字缺失时回退 uid） */
export interface ActiveUserSummary {
  uid: string
  user_name: string
  user_email: string
  count: number
}

/** TOP 用户条目（后台统计） */
export interface TopUserSummary {
  uid: string
  use_count: number
  last_used_at: number
  user_email: string | null
  user_name: string | null
}

/** 来源统计条目（后台统计，全量） */
export interface TopSourceSummary {
  /** 来源标识（与 src/utils/source.ts SOURCE_LABELS 一致，如 'google' / 'direct'） */
  source: string
  use_count: number
  last_used_at: number
}

/** 来源黑名单条目（后台「推广来源统计」卡片管理） */
export interface SourceBlacklistItem {
  source: string
  reason: string
  created_by: string | null
  created_by_email: string
  /** UTC 'YYYY-MM-DD HH:MM:SS' */
  created_at: string
}

/** 工具使用记录明细 */
export interface ToolUsageRecord {
  id: number
  uid: string
  /** 客户端 IP（CF-Connecting-IP）；匿名用户靠这个标识，登录用户也存便于审计 */
  ip: string | null
  /** 该 IP 处于封禁中时为 ip_bans 行 id（解封用）；null 表示未封禁 */
  ip_ban_id?: string | null
  tool_url: string
  tool_title: string
  used_at: number
  user_email: string | null
  user_name: string | null
  /** ISO 3166-1 alpha-2 国家代码，如 'CN' / 'US'；来自 CF request.cf */
  country: string | null
  /** 省/州（CF 返回值格式依国家略有差异：可能是代码如 'GD' 也可能是名称） */
  region: string | null
  /** 城市名（原文/英文，如 'Shenzhen'） */
  city: string | null
  /** IANA 时区，如 'Asia/Shanghai' */
  timezone: string | null
  /** Cloudflare 接入点机场代码，如 'HKG' / 'LAX' */
  colo: string | null
  /** 推广来源（utm_source 优先 → referer 指纹 → 'direct'），迁移前为 null */
  source: string | null
}

/** 工具使用记录列表查询参数 */
export interface ToolUsageListParams {
  page?: number
  pageSize?: number
  uid?: string
  tool_url?: string
  /** 记录类型筛选：'tool' 仅站内工具 / 'app_jump' 仅「更多应用」产品跳转；不传 = 全部 */
  url_kind?: 'tool' | 'app_jump'
  /** 推广来源筛选，如 'google' / 'baidu' / 'direct' */
  source?: string
  /** YYYY-MM-DD（本地 UTC+8 当天 00:00 起算，含当天） */
  startDate?: string
  endDate?: string
}

/** 工具使用聚合统计 */
export interface ToolUsageStats {
  todayCount: number
  weekCount: number
  totalCount: number
  activeUsers30d: number
  topTools: TopToolSummary[]
  topUsers: TopUserSummary[]
  /** 推广来源统计（全量，按 use_count 倒序；分组与搜索引擎合计由前端按 SOURCE_CATEGORY_MEMBERS 计算） */
  sources: TopSourceSummary[]
  /** 被黑名单来源屏蔽的记录数（不计入上述任何统计） */
  blockedCount: number
  /** 黑名单来源个数 */
  blockedSourceCount: number
  /** 整张表的最早记录日期（UTC+8 'YYYY-MM-DD'）；用于标注统计区间 */
  rangeStart?: string | null
  /** 整张表的最新记录日期（UTC+8 'YYYY-MM-DD'）；用于标注统计区间 */
  rangeEnd?: string | null
}

/** IP 封禁规则（后台「工具使用记录」页管理） */
export interface IpBanRule {
  id: string
  /** 封禁键：IPv4 完整地址；IPv6 为 /64 前缀（如 '2408:820a:1234:5678::/64'） */
  ip: string
  /** 管理员提交的原始 IP（IPv6 完整地址，展示用） */
  original_ip: string
  reason: string
  banned_by: string | null
  banned_by_email: string
  /** UTC 'YYYY-MM-DD HH:MM:SS' */
  created_at: string
  /** UTC 'YYYY-MM-DD HH:MM:SS'；NULL = 永久 */
  expires_at: string | null
}

/** 生成记录（AI 工具调用日志） */
export interface GenerationRecord {
  id: string
  uid: string | null
  user_email?: string | null
  user_name?: string | null
  /** 工具 URL，例如 '/ai-image-edit/' */
  source: string
  /** 子模式，例如 'text-to-image' / 'image-to-image' */
  mode: string | null
  model: string | null
  status: 'in_progress' | 'success' | 'failed' | 'timeout' | 'reversed'
  cost: number
  result_url: string | null
  error_message: string | null
  duration_ms: number
  upstream_duration_ms: number | null
  upstream_status: number | null
  idempotency_key: string | null
  tx_id: string | null
  /** 原始 JSON 字符串；列表接口不返回（体积大），详情接口才有 */
  raw_data?: string
  /** 后端预解析后的对象（解析失败为 null）；仅详情接口返回 */
  raw_data_parsed?: Record<string, unknown> | null
  created_at: string
}

/** 全局 API 错误日志（由 functions/_middleware.js 自动写入） */
export interface ApiErrorLog {
  id: string
  path: string
  method: string
  /** 返回给客户端的 HTTP 状态码 */
  status: number
  error_message: string | null
  /** 服务端异常堆栈（由 ApiResponse.error(..., detail) 传入；仅 status=500 时才有值） */
  error_stack: string | null
  /** 失败环节：validation/auth/db/kv/upstream/unknown */
  error_stage: string | null
  upstream_name: string | null
  upstream_status: number | null
  upstream_body: string | null
  uid: string | null
  client_ip: string | null
  /** ISO 3166-1 alpha-2 国家代码，来自 CF request.cf */
  country: string | null
  /** 省/州（CF 返回值依国家而异） */
  region: string | null
  /** 城市名（英文/原文） */
  city: string | null
  /** IANA 时区，如 'Asia/Shanghai' */
  timezone: string | null
  /** CF 接入点机场代码，如 'HKG' / 'LAX' */
  colo: string | null
  user_agent: string | null
  duration_ms: number | null
  /** 原始 JSON 字符串 */
  extra: string | null
  /** 是否已处理：0=未处理，1=已处理 */
  is_resolved: 0 | 1
  resolved_at: string | null
  resolved_by: string | null
  resolved_note: string | null
  created_at: string
}

export interface ApiErrorLogParams {
  page?: number
  pageSize?: number
  path?: string
  status?: number
  stage?: string
  uid?: string
  keyword?: string
  startDate?: string
  endDate?: string
  /** '0' = 仅未处理，'1' = 仅已处理；不传 = 全部 */
  resolved?: '0' | '1'
}

/** SQL 慢查询日志（由 functions/utils/slow-query-log.js 异步写入） */
export interface SlowQueryLog {
  id: string
  sql_text: string
  /** bind 参数的 JSON 序列化字符串（最多 50 个，超出会被截断） */
  params: string | null
  /** SQL 首关键字：SELECT / INSERT / UPDATE / DELETE / CREATE / OTHER */
  operation: string | null
  /** SQL 里第一条出现的表名（粗略解析） */
  table_name: string | null
  duration_ms: number
  path: string | null
  method: string | null
  uid: string | null
  /** 'model'（Model.executeQuery 拦截）/ 'raw'（wrapDb 拦截） */
  source: string | null
  /** 若 SQL 抛出，记录异常信息 */
  error: string | null
  created_at: string
}

export interface SlowQueryLogParams {
  page?: number
  pageSize?: number
  /** 精确匹配表名 */
  table?: string
  /** 'model' / 'raw' */
  source?: string
  path?: string
  uid?: string
  /** 模糊匹配 SQL 文本 / 错误信息 / 路径 */
  keyword?: string
  /** 仅看耗时 >= N 毫秒 */
  minDuration?: number
  startDate?: string
  endDate?: string
}

/** 兑换码（管理视图） */
export interface RedeemCode {
  id: string
  code: string
  credits: number
  expires_at: string | null
  used_by: string | null
  used_at: string | null
  batch_id: string
  note: string | null
  created_at: string
  created_by: string | null
  /** 兑换人邮箱（LEFT JOIN user 派生） */
  user_email?: string | null
  /** 兑换人昵称 */
  user_name?: string | null
  /** 派生状态：unused / used / expired */
  status: 'unused' | 'used' | 'expired'
}

/** 兑换码批次摘要（管理后台顶部下拉） */
export interface RedeemCodeBatch {
  batch_id: string
  note: string | null
  total: number
  used: number
  created_at: string
}

/** 生成兑换码批次请求体 */
export interface GenerateRedeemCodesPayload {
  /** 每个码可兑换的积分（> 0） */
  credits: number
  /** 生成数量（1-1000） */
  count: number
  /** ISO 时间字符串，可选；空/缺省 = 永不过期 */
  expires_at?: string | null
  /** 批次备注，最多 200 字符 */
  note?: string | null
}

/** 生成兑换码批次返回 */
export interface GenerateRedeemCodesResult {
  batch_id: string
  count: number
  credits: number
  expires_at: string | null
  note: string | null
  codes: string[]
  created_at: string
}