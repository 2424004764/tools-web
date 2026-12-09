// 统一 AI 网关 - 核心编排
// 对外（端点层）暴露：
//   runGatewayChat      生文（stream=false 返回归一化 JSON；stream=true 返回事件异步迭代器）
//   runGatewayImageGen  生图（openai images/generations + gemini 原生生图）
//   probeProvider       厂商连通性探测（后台「测试连接」，单候选不走链）
//   logGatewayCall      gateway_logs 埋点（失败不抛错）
//
// 流式容灾语义：拉到上游首个 SSE 事件即视为「已提交」，此前失败可切换下一候选；
// 已提交后中断只能结束流（不换厂商重放，避免内容拼接错乱/重复计费）。

import { ADAPTERS, PROTOCOLS, normalizeBaseUrl } from './adapters.js'
import { resolveGatewayChain, runChainWithFailover, isFailoverableStatus } from './scheduler.js'
import { extractUidFromRequest } from '../model-resolver.js'
import { lookupAccessToken, isTokenUsable, tokenHasScope } from '../../oauth/_lib.js'

// 入口支持的 capability（注册表可存 image_edit/video，运行时随 adapter 扩充再放开）
export const GATEWAY_CAPABILITIES = ['chat', 'chat_stream', 'image_gen']

const ROLES = ['system', 'user', 'assistant', 'tool']
const MAX_MESSAGES = 200
const MAX_CONTENT_CHARS = 200000
const MAX_TOOLS = 128

// ============ 网关鉴权：站内登录 JWT 或 OAuth access_token 二选一 ============
// OAuth（oat_ 前缀）走 RFC 6750 Bearer 校验（与 userinfo 等资源端点同一套表与语义，scope: ai）；
// 其余按站内登录 JWT 校验（extractUidFromRequest）。两种凭证返回同一形状。

/**
 * @returns {Promise<{uid:string, source:'jwt'|'oauth', clientId?:string}
 *   |{uid:'', error:'unauthorized'|'invalid_token'|'insufficient_scope', message:string}>}
 */
export async function extractGatewayUid(request, env, db) {
  const authHeader = request.headers.get('Authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''

  if (token.startsWith('oat_')) {
    let row
    try {
      row = await lookupAccessToken(db, token)
    } catch {
      return { uid: '', error: 'server_error', message: '令牌校验失败' }
    }
    if (!row || !isTokenUsable(row)) {
      return { uid: '', error: 'invalid_token', message: 'access_token 无效或已过期' }
    }
    if (!tokenHasScope(row, 'ai')) {
      return { uid: '', error: 'insufficient_scope', message: '该 access_token 未被授予 ai scope（授权时需带 scope=profile ai）' }
    }
    return { uid: row.user_id, source: 'oauth', clientId: row.client_id }
  }

  const uid = await extractUidFromRequest(request, env)
  return uid ? { uid, source: 'jwt' } : { uid: '', error: 'unauthorized', message: '请先登录后再使用 AI 网关，或使用 OAuth access_token（scope 含 ai）' }
}

/** oat_ 鉴权失败 → RFC 6750 风格错误体（与 userinfo 一致）；端点据此返回 */
export function oauthDenyBody(result) {
  return { error: result.error, error_description: result.message }
}

// ============ payload 归一化 ============

/**
 * 校验并归一化 chat payload
 * @returns {{ok:true, value:object} | {ok:false, error:string}}
 */
export function normalizeChatPayload(payload) {
  if (!payload || typeof payload !== 'object') return { ok: false, error: 'payload 必须是对象' }
  const messages = payload.messages
  if (!Array.isArray(messages) || messages.length === 0) {
    return { ok: false, error: 'messages 必须是非空数组' }
  }
  if (messages.length > MAX_MESSAGES) return { ok: false, error: `messages 超过上限 ${MAX_MESSAGES} 条` }

  let totalChars = 0
  for (const m of messages) {
    if (!m || typeof m !== 'object') return { ok: false, error: 'messages 每项必须是对象' }
    if (!ROLES.includes(m.role)) return { ok: false, error: `role 只能是 ${ROLES.join(' / ')}` }
    if (m.role === 'tool' && (typeof m.tool_call_id !== 'string' || !m.tool_call_id)) {
      return { ok: false, error: 'tool 消息缺少 tool_call_id' }
    }
    // assistant 带 tool_calls 时 content 允许为 null/undefined
    if ((m.content === null || m.content === undefined) && m.role === 'assistant' && Array.isArray(m.tool_calls)) {
      continue
    }
    if (typeof m.content === 'string') {
      totalChars += m.content.length
      continue
    }
    if (!Array.isArray(m.content)) return { ok: false, error: 'content 必须是字符串或分块数组' }
    for (const p of m.content) {
      if (!p || typeof p !== 'object') return { ok: false, error: 'content 分块格式非法' }
      if (p.type === 'text') {
        if (typeof p.text !== 'string') return { ok: false, error: 'text 分块缺少 text 字段' }
        totalChars += p.text.length
      } else if (p.type === 'image_url') {
        const url = p.image_url?.url
        if (typeof url !== 'string' || !url) return { ok: false, error: 'image_url 分块缺少 url' }
      } else {
        return { ok: false, error: 'content 分块 type 只支持 text / image_url' }
      }
    }
  }
  if (totalChars > MAX_CONTENT_CHARS) return { ok: false, error: '文本内容过长' }

  const value = { messages }
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
  const maxTokens = num(payload.max_tokens)
  if (maxTokens !== undefined) {
    if (maxTokens < 1 || maxTokens > 200000) return { ok: false, error: 'max_tokens 范围 1~200000' }
    value.max_tokens = Math.floor(maxTokens)
  }
  const temperature = num(payload.temperature)
  if (temperature !== undefined) {
    if (temperature < 0 || temperature > 2) return { ok: false, error: 'temperature 范围 0~2' }
    value.temperature = temperature
  }
  const topP = num(payload.top_p)
  if (topP !== undefined) {
    if (topP < 0 || topP > 1) return { ok: false, error: 'top_p 范围 0~1' }
    value.top_p = topP
  }
  if (payload.stop !== undefined && payload.stop !== null) {
    const stop = Array.isArray(payload.stop) ? payload.stop : [payload.stop]
    if (stop.some((s) => typeof s !== 'string' || !s)) return { ok: false, error: 'stop 必须是非空字符串数组' }
    if (stop.length > 4) return { ok: false, error: 'stop 最多 4 项' }
    value.stop = stop.slice(0, 4)
  }
  if (payload.tools !== undefined && payload.tools !== null) {
    if (!Array.isArray(payload.tools)) return { ok: false, error: 'tools 必须是数组' }
    if (payload.tools.length > MAX_TOOLS) return { ok: false, error: `tools 最多 ${MAX_TOOLS} 项` }
    if (payload.tools.length > 0) value.tools = payload.tools
  }
  if (payload.tool_choice !== undefined && payload.tool_choice !== null) {
    value.tool_choice = payload.tool_choice
  }
  if (typeof payload.parallel_tool_calls === 'boolean') {
    value.parallel_tool_calls = payload.parallel_tool_calls
  }
  if (payload.response_format && typeof payload.response_format === 'object') {
    value.response_format = payload.response_format
  }
  return { ok: true, value }
}

// ============ SSE 解析 ============

/** 读取 SSE body，逐个 yield 出 data: 行解析后的 JSON（[DONE] 与解析失败跳过） */
async function* sseJsonGenerator(reader) {
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const line of lines) {
        const s = line.trim()
        if (!s.startsWith('data:')) continue
        const data = s.slice(5).trim()
        if (!data || data === '[DONE]') continue
        try {
          yield JSON.parse(data)
        } catch {
          // 非 JSON 行忽略
        }
      }
    }
  } finally {
    try {
      // errored 流的 cancel() 会以 storedError 拒绝，必须 await 让 catch 接住，
      // 否则产生 unhandled rejection（Workers 日志噪音/严格模式风险）
      await reader.cancel()
    } catch {
      /* 上游已关 */
    }
  }
}

/** 提取上游 HTTP 200 SSE 载荷里内嵌的错误对象（如 {"error":{"message":...}} / {"type":"error",...}） */
function extractSseErrorMessage(raw) {
  if (!raw || typeof raw !== 'object') return ''
  if (raw.error) {
    if (typeof raw.error === 'string') return raw.error
    if (typeof raw.error === 'object') {
      return String(raw.error.message || raw.error.msg || raw.error.type || JSON.stringify(raw.error))
    }
  }
  if (raw.type === 'error') {
    return String(raw.message || raw.error?.message || '上游流式返回错误')
  }
  return ''
}

/** 已提交后的流：继续拉 source，经 adapter 转成 canonical 事件；中途异常/错误包 → error 事件收尾；结束时清理超时与断连监听 */
function committedEventStream(firstEvent, source, adapter, onCleanup = null) {
  let cleaned = false
  const finishCleanup = () => {
    if (cleaned) return
    cleaned = true
    try {
      onCleanup?.()
    } catch {
      /* ignore */
    }
  }
  return {
    [Symbol.asyncIterator]() {
      let yieldedFirst = false
      let failed = false
      return {
        async next() {
          if (!yieldedFirst) {
            yieldedFirst = true
            if (firstEvent) return { value: firstEvent, done: false }
          }
          while (true) {
            // 注意：终止事件（error）必须以 done:false 发出——for await 会丢弃
            // done:true 结果上的 value，挂在 done:true 上 = 消费方永远收不到
            if (failed) {
              finishCleanup()
              return { done: true }
            }
            let r
            try {
              r = await source.next()
            } catch (err) {
              failed = true
              finishCleanup()
              return {
                value: { error: `流式响应中断: ${String(err?.message || err).slice(0, 200)}`, finish: 'error' },
                done: false,
              }
            }
            if (r.done) {
              finishCleanup()
              return { done: true }
            }
            const sseErr = extractSseErrorMessage(r.value)
            if (sseErr) {
              failed = true
              try { await source.return?.() } catch { /* ignore */ }
              finishCleanup()
              return {
                value: { error: `上游流式错误: ${sseErr.slice(0, 200)}`, finish: 'error' },
                done: false,
              }
            }
            const ev = adapter.extractStreamEvent(r.value)
            if (ev) return { value: ev, done: false }
          }
        },
        async return(v) {
          finishCleanup()
          try {
            if (typeof source.return === 'function') await source.return(v)
          } catch {
            /* ignore */
          }
          return { done: true, value: v }
        },
        async throw(e) {
          finishCleanup()
          try {
            if (typeof source.return === 'function') await source.return()
          } catch {
            /* ignore */
          }
          return Promise.reject(e)
        },
      }
    },
  }
}

// ============ attempt 构造 ============

async function fetchOrNetworkError(fetchImpl, url, init) {
  try {
    return { res: await fetchImpl(url, init) }
  } catch (err) {
    const isAbort = err?.name === 'AbortError' || /abort/i.test(err?.message || '')
    return {
      failure: { ok: false, failoverable: true, status: 0, error: isAbort ? '上游调用超时' : err?.message || '网络错误' },
    }
  }
}

async function badResponse(res) {
  const text = await res.text().catch(() => '')
  return {
    ok: false,
    failoverable: isFailoverableStatus(res.status),
    status: res.status,
    error: `上游错误 ${res.status}: ${text.slice(0, 300)}`,
  }
}

const makeChatJsonAttempt = (canonical, fetchImpl) => async (entry, signal) => {
  const adapter = ADAPTERS[entry.protocol]
  const { url, headers, body } = adapter.buildChat(entry, canonical, { stream: false })
  const { res, failure } = await fetchOrNetworkError(fetchImpl, url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  })
  if (failure) return failure
  if (!res.ok) return badResponse(res)

  let json
  try {
    json = await res.json()
  } catch {
    return { ok: false, failoverable: true, status: res.status, error: '上游返回非 JSON 响应' }
  }
  const parsed = adapter.parseChat(json)
  const hasToolCalls = Array.isArray(parsed?.tool_calls) && parsed.tool_calls.length > 0
  if (!parsed || ((parsed.content == null || parsed.content === '') && !hasToolCalls)) {
    return { ok: false, failoverable: true, status: res.status, error: '上游返回空内容' }
  }
  return {
    ok: true,
    content: parsed.content || '',
    ...(hasToolCalls ? { tool_calls: parsed.tool_calls } : {}),
    finish_reason: parsed.finish_reason || (hasToolCalls ? 'tool_calls' : 'stop'),
    usage: parsed.usage || null,
  }
}

const makeChatStreamAttempt = (canonical, fetchImpl) => async (entry, signal, cleanupAbort) => {
  const adapter = ADAPTERS[entry.protocol]
  const { url, headers, body } = adapter.buildChat(entry, canonical, { stream: true })
  const { res, failure } = await fetchOrNetworkError(fetchImpl, url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  })
  if (failure) return failure
  if (!res.ok) return badResponse(res)
  if (!res.body) return { ok: false, failoverable: true, status: res.status, error: '上游未返回流式响应体' }

  // 首有效事件前可容灾：跳过 role 空壳，遇到内嵌 error JSON 立即识别失败并切换下一候选
  const source = sseJsonGenerator(res.body.getReader())
  let firstEv = null
  while (true) {
    let step
    try {
      step = await source.next()
    } catch (err) {
      return { ok: false, failoverable: true, status: res.status, error: `读取上游流失败: ${String(err?.message || err).slice(0, 200)}` }
    }
    if (step.done) {
      return { ok: false, failoverable: true, status: res.status, error: '上游未返回任何流式事件' }
    }
    const sseErr = extractSseErrorMessage(step.value)
    if (sseErr) {
      try { await source.return?.() } catch { /* ignore */ }
      return { ok: false, failoverable: true, status: res.status, error: `上游流式错误: ${sseErr.slice(0, 300)}` }
    }
    const ev = adapter.extractStreamEvent(step.value)
    if (ev) {
      firstEv = ev
      break
    }
  }
  return {
    ok: true,
    _handoffCleanup: true,
    events: committedEventStream(firstEv, source, adapter, cleanupAbort),
  }
}

const makeImageGenAttempt = (payload, fetchImpl) => async (entry, signal) => {
  const adapter = ADAPTERS[entry.protocol]
  const { url, headers, body } = adapter.buildImageGen(entry, payload)
  const { res, failure } = await fetchOrNetworkError(fetchImpl, url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  })
  if (failure) return failure
  if (!res.ok) return badResponse(res)

  let json
  try {
    json = await res.json()
  } catch {
    return { ok: false, failoverable: true, status: res.status, error: '上游返回非 JSON 响应' }
  }
  const image = adapter.parseImageGen(json)
  if (!image) {
    return { ok: false, failoverable: true, status: res.status, error: '上游返回成功但未找到图片数据' }
  }
  return { ok: true, image }
}

// ============ 高层入口 ============

/**
 * 生文（chat / chat_stream 统一入口）
 * @param {object} opts { db, groupKey, modelId, payload, stream, totalTimeoutMs, externalSignal, fetchImpl }
 * @returns 非流式成功：{ ok:true, result:{content, finish_reason, usage}, used, attempts, skipped, group, totalDurationMs }
 *          流式成功：  { ok:true, result:{events}, used, attempts, skipped, group, totalDurationMs }
 *          失败：      { ok:false, reason, status, error, attempts, skipped, group, totalDurationMs }
 */
// ============ 积分预扣与失败自动退款 ============

function nowSqlUtc() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ')
}

function entryPerCallCost(entry) {
  if (!entry || entry.billingMode !== 'per_call') return 0
  const p = Number(entry.pricePerCall || 0)
  return Number.isFinite(p) && p > 0 ? Math.round(p * 10000) / 10000 : 0
}

const MICRO_PER_CREDIT = 1_000_000

// 中国法定节假日（全天视为闲时，按国务院放假安排维护）
const CN_HOLIDAYS = new Set([
  // 2026
  '2026-01-01', '2026-01-02', '2026-01-03',
  '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19', '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
  '2026-04-04', '2026-04-05', '2026-04-06',
  '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
  '2026-06-19', '2026-06-20', '2026-06-21',
  '2026-09-25', '2026-09-26', '2026-09-27',
  '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07',
  // 2027 元旦
  '2027-01-01', '2027-01-02', '2027-01-03',
])

/**
 * 判断当前是否处于空闲时段（北京时间 UTC+8）
 * 高峰时段：周一至周五（不含中国法定节假日）09:00-12:00、14:00-18:00；其余全天为空闲时段。
 */
export function isGatewayOffPeak(now = new Date()) {
  const bj = new Date(now.getTime() + 8 * 3600 * 1000)
  const day = bj.getUTCDay() // 0=周日, 6=周六
  if (day === 0 || day === 6) return true
  const ymd = bj.toISOString().slice(0, 10)
  if (CN_HOLIDAYS.has(ymd)) return true
  const hour = bj.getUTCHours()
  const isPeak = (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18)
  return !isPeak
}

/**
 * 计算按 Token 计费的精确微积分花费（1 积分 = 1,000,000 微积分）
 * 由于单价是「每 1M tokens 积分数」，tokens × price_per_m 直接等于微积分。
 */
export function calculateTokenCostMicro(entry, usage, now = new Date()) {
  if (!entry || entry.billingMode !== 'per_token') return 0
  const inputTokens = Math.max(0, Number(usage?.input_tokens || 0))
  const cachedTokens = Math.max(0, Math.min(inputTokens, Number(usage?.cached_tokens || 0)))
  const uncachedInput = inputTokens - cachedTokens
  const outputTokens = Math.max(0, Number(usage?.output_tokens || 0))
  const inPrice = Math.max(0, Number(entry.inputPricePerM || 0))
  const outPrice = Math.max(0, Number(entry.outputPricePerM || 0))
  const cachePrice = entry.cacheReadPricePerM != null ? Math.max(0, Number(entry.cacheReadPricePerM)) : inPrice
  let raw = uncachedInput * inPrice + cachedTokens * cachePrice + outputTokens * outPrice
  const disc = Number(entry.offpeakDiscount)
  if (Number.isFinite(disc) && disc > 0 && disc < 1 && isGatewayOffPeak(now)) {
    raw *= disc
  }
  return Math.max(0, Math.round(raw))
}

function formatMicroCredits(micro) {
  const val = Math.max(0, Number(micro || 0)) / MICRO_PER_CREDIT
  if (val === 0) return '0'
  if (val < 0.01) return val.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')
  return val.toFixed(2)
}

/**
 * 结算 per_token（零头池满 1 扣 1）与 free（0 分明细）调用记录
 * @returns {Promise<{costCredits:number, deductedCredits:number, pendingCredits:number}>}
 */
export async function settleGatewayUsageCredits(db, { uid, group, entry, fallbackLabel = '', usage = null, chargedPerCall = null }) {
  if (!db || !uid || !entry) return { costCredits: 0, deductedCredits: 0, pendingCredits: 0 }
  const mode = entry.billingMode || 'free'
  if (mode === 'per_call') {
    const c = typeof chargedPerCall === 'number' && Number.isFinite(chargedPerCall) ? chargedPerCall : entryPerCallCost(entry)
    return { costCredits: c, deductedCredits: c, pendingCredits: 0 }
  }

  const label = buildGatewayBillingLabel(group, entry, fallbackLabel)
  const now = nowSqlUtc()

  if (mode === 'free') {
    try {
      await db
        .prepare(
          `INSERT INTO credit_transactions
             (id, uid, type, amount, balance_after, reason, operator_uid, source, created_at)
           VALUES (?, ?, 'deduct', 0, COALESCE((SELECT balance FROM user_credits WHERE uid = ?), 0), ?, 'SYSTEM', 'ai_gateway', ?)`,
        )
        .bind(crypto.randomUUID(), uid, uid, `AI网关调用: ${label}｜免费模型`.slice(0, 180), now)
        .run()
    } catch (e) {
      console.error('[ai-gateway] write free tx failed:', e)
    }
    return { costCredits: 0, deductedCredits: 0, pendingCredits: 0 }
  }

  if (mode === 'per_token') {
    const nowDate = new Date()
    const disc = Number(entry.offpeakDiscount)
    const hitOffPeak = Number.isFinite(disc) && disc > 0 && disc < 1 && isGatewayOffPeak(nowDate)
    const costMicro = calculateTokenCostMicro(entry, usage, nowDate)
    const costCredits = Math.round((costMicro / MICRO_PER_CREDIT) * 10000) / 10000
    try {
      let actualDeduct = 0
      let newPending = 0
      let balanceAfter = 0
      let updated = false

      // CAS 乐观锁重试（8 次 + 短抖动，防并发丢失 pending_micro_credits、防余额扣负、尊重 frozen 冻结额）
      for (let attempt = 0; attempt < 8; attempt++) {
        const row = await db
          .prepare('SELECT balance, frozen, pending_micro_credits FROM user_credits WHERE uid = ?')
          .bind(uid)
          .first()
        if (!row) {
          return { costCredits, deductedCredits: 0, pendingCredits: 0 }
        }
        const curBalance = Number(row.balance || 0)
        const curFrozen = Number(row.frozen || 0)
        // 按整积分可扣余额向下取整（+1e-9 防小数余额如 1.0000 浮点误差），避免把余额扣成负小数
        const curAvail = Math.floor(Math.max(0, curBalance - curFrozen) + 1e-9)
        const curPending = Math.max(0, Number(row.pending_micro_credits || 0))
        const totalMicro = curPending + costMicro
        const rawDeduct = Math.floor(totalMicro / MICRO_PER_CREDIT)
        actualDeduct = Math.min(rawDeduct, curAvail)
        newPending = totalMicro - actualDeduct * MICRO_PER_CREDIT

        const upd = await db
          .prepare(
            `UPDATE user_credits
             SET balance = ROUND(balance - ?, 4), total_spent = ROUND(total_spent + ?, 4), pending_micro_credits = ?, updated_at = ?
             WHERE uid = ? AND balance = ? AND COALESCE(frozen, 0) = ? AND COALESCE(pending_micro_credits, 0) = ? AND balance - COALESCE(frozen, 0) + 1e-9 >= ?
             RETURNING balance, pending_micro_credits`,
          )
          .bind(actualDeduct, actualDeduct, newPending, now, uid, curBalance, curFrozen, curPending, actualDeduct)
          .first()
        if (upd) {
          balanceAfter = Math.max(0, Number(upd.balance || 0))
          newPending = Math.max(0, Number(upd.pending_micro_credits || 0))
          updated = true
          break
        }
        if (attempt < 7) {
          await new Promise((r) => setTimeout(r, 5 + Math.floor(Math.random() * 15)))
        }
      }

      // 极端并发下 8 次 CAS 均冲突：降级仅原子累加零头池（本次实扣精确为 0，留待下次凑整扣），保证不丢费且账目 100% 平
      if (!updated) {
        const fallback = await db
          .prepare(
            `UPDATE user_credits
             SET pending_micro_credits = COALESCE(pending_micro_credits, 0) + ?,
                 updated_at = ?
             WHERE uid = ?
             RETURNING balance, pending_micro_credits`,
          )
          .bind(costMicro, now, uid)
          .first()
        if (!fallback) {
          return { costCredits, deductedCredits: 0, pendingCredits: 0 }
        }
        actualDeduct = 0
        balanceAfter = Math.max(0, Number(fallback.balance || 0))
        newPending = Math.max(0, Number(fallback.pending_micro_credits || 0))
      }

      const costStr = formatMicroCredits(costMicro)
      const pendingStr = formatMicroCredits(newPending)
      const offpeakTag = hitOffPeak ? (disc === 0.5 ? '（闲时半价）' : `（闲时${Math.round(disc * 10)}折）`) : ''
      const reason =
        actualDeduct > 0
          ? `AI网关调用: ${label}｜本次 ${costStr} 积分${offpeakTag}，实扣 ${actualDeduct} 积分，余零头 ${pendingStr}`
          : `AI网关调用: ${label}｜本次 ${costStr} 积分${offpeakTag}，累计零头 ${pendingStr}（满 1 积分自动扣除）`

      await db
        .prepare(
          `INSERT INTO credit_transactions
             (id, uid, type, amount, balance_after, reason, operator_uid, source, created_at)
           VALUES (?, ?, 'deduct', ?, ?, ?, 'SYSTEM', 'ai_gateway', ?)`,
        )
        .bind(crypto.randomUUID(), uid, actualDeduct > 0 ? -actualDeduct : 0, balanceAfter, reason.slice(0, 180), now)
        .run()

      return { costCredits, deductedCredits: actualDeduct, pendingCredits: newPending / MICRO_PER_CREDIT }
    } catch (e) {
      console.error('[ai-gateway] settle per_token credits failed:', e)
      return { costCredits, deductedCredits: 0, pendingCredits: 0 }
    }
  }

  return { costCredits: 0, deductedCredits: 0, pendingCredits: 0 }
}

function buildGatewayBillingLabel(group, entry, fallbackLabel) {
  const modelId = entry?.modelId || ''
  if (group?.key) {
    const groupPart = group.name && group.name !== group.key ? `${group.name} (${group.key})` : group.key
    return modelId ? `${groupPart} · ${modelId}` : groupPart
  }
  return modelId || fallbackLabel
}

async function deductGatewayCredits(db, uid, amount, reason) {
  const cost = Math.round(Math.abs(Number(amount || 0)) * 10000) / 10000
  if (!uid || !(cost > 0)) return null
  const now = nowSqlUtc()
  const res = await db
    .prepare(
      `UPDATE user_credits
       SET balance = ROUND(balance - ?, 4), total_spent = ROUND(total_spent + ?, 4), updated_at = ?
       WHERE uid = ? AND balance - COALESCE(frozen, 0) + 1e-9 >= ?`,
    )
    .bind(cost, cost, now, uid, cost)
    .run()
  if ((res?.meta?.changes ?? res?.changes ?? 0) === 0) {
    return null
  }
  const txId = crypto.randomUUID()
  try {
    await db
      .prepare(
        `INSERT INTO credit_transactions
           (id, uid, type, amount, balance_after, reason, operator_uid, source, created_at)
         VALUES (?, ?, 'deduct', ?, (SELECT balance FROM user_credits WHERE uid = ?), ?, 'SYSTEM', 'ai_gateway', ?)`,
      )
      .bind(txId, uid, -cost, uid, String(reason || 'AI网关调用').slice(0, 100), now)
      .run()
  } catch (e) {
    console.error('[ai-gateway] write deduct tx failed, rolling back balance:', e)
    try {
      await db
        .prepare(
          `UPDATE user_credits
           SET balance = ROUND(balance + ?, 4), total_spent = ROUND(MAX(0, total_spent - ?), 4), updated_at = ?
           WHERE uid = ?`,
        )
        .bind(cost, cost, now, uid)
        .run()
    } catch (e2) {
      console.error('[ai-gateway] rollback deduct balance failed:', e2)
    }
    return null
  }
  return txId
}

export async function refundGatewayCredits(db, uid, amount, reason, relatedTxId = null) {
  const refundAmt = Math.round(Math.abs(Number(amount || 0)) * 10000) / 10000
  if (!db || !uid || !(refundAmt > 0)) return false
  const now = nowSqlUtc()
  try {
    if (relatedTxId) {
      const existed = await db
        .prepare(
          `SELECT 1 FROM credit_transactions
           WHERE uid = ? AND related_tx_id = ? AND type = 'refund' AND source = 'ai_gateway' LIMIT 1`,
        )
        .bind(uid, relatedTxId)
        .first()
      if (existed) return false
    }
    const stmts = [
      db
        .prepare(
          `UPDATE user_credits
           SET balance = ROUND(balance + ?, 4), total_spent = ROUND(MAX(0, total_spent - ?), 4), updated_at = ?
           WHERE uid = ?`,
        )
        .bind(refundAmt, refundAmt, now, uid),
      db
        .prepare(
          `INSERT INTO credit_transactions
             (id, uid, type, amount, balance_after, reason, operator_uid, source, related_tx_id, created_at)
           VALUES (?, ?, 'refund', ?, (SELECT balance FROM user_credits WHERE uid = ?), ?, 'SYSTEM', 'ai_gateway', ?, ?)`,
        )
        .bind(crypto.randomUUID(), uid, refundAmt, uid, String(reason || 'AI网关调用失败退款').slice(0, 100), relatedTxId || null, now),
    ]
    if (typeof db.batch === 'function') {
      await db.batch(stmts)
    } else {
      for (const s of stmts) await s.run()
    }
    return true
  } catch (e) {
    console.error('[ai-gateway] refund credits failed:', e)
    return false
  }
}

async function runWithGatewayBilling(db, uid, group, fallbackLabel, chain, execFn) {
  let effectiveChain = chain
  const hasPaidCandidate = chain.some((e) => entryPerCallCost(e) > 0 || e?.billingMode === 'per_token')
  if (uid && hasPaidCandidate && chain.length > 1) {
    const balRow = await db
      .prepare('SELECT balance, frozen FROM user_credits WHERE uid = ?')
      .bind(uid)
      .first()
    const available = Math.max(0, Number(balRow?.balance || 0) - Number(balRow?.frozen || 0))
    const affordable = chain.filter((e) => {
      const c = entryPerCallCost(e)
      if (c > 0) return available >= c
      if (e?.billingMode === 'per_token') return available >= 1
      return true
    })
    if (affordable.length === 0) {
      const minNeed = Math.min(...chain.map((e) => (entryPerCallCost(e) > 0 ? entryPerCallCost(e) : 1)))
      return {
        ok: false,
        reason: 'insufficient_credits',
        status: 402,
        error: `积分余额不足（本次调用至少需 ${minNeed} 积分），请先充值后再使用`,
        attempts: [],
        totalDurationMs: 0,
      }
    }
    effectiveChain = affordable
  }

  const primary = effectiveChain[0]
  const preLabel = buildGatewayBillingLabel(group, primary, fallbackLabel)
  const preCost = uid ? entryPerCallCost(primary) : 0
  let deductTxId = null
  if (preCost > 0) {
    deductTxId = await deductGatewayCredits(db, uid, preCost, `AI网关调用: ${preLabel}`)
    if (!deductTxId) {
      return {
        ok: false,
        reason: 'insufficient_credits',
        status: 402,
        error: `积分余额不足（本次调用需 ${preCost} 积分），请先充值后再使用`,
        attempts: [],
        totalDurationMs: 0,
      }
    }
  } else if (uid && primary?.billingMode === 'per_token') {
    const row = await db
      .prepare('SELECT balance, frozen FROM user_credits WHERE uid = ?')
      .bind(uid)
      .first()
    const available = Number(row?.balance || 0) - Number(row?.frozen || 0)
    if (available < 1) {
      return {
        ok: false,
        reason: 'insufficient_credits',
        status: 402,
        error: '积分余额不足（按 Token 计费需至少 1 积分余额），请先充值后再使用',
        attempts: [],
        totalDurationMs: 0,
      }
    }
  }

  let outcome
  try {
    outcome = await execFn(effectiveChain)
  } catch (err) {
    if (preCost > 0) {
      await refundGatewayCredits(db, uid, preCost, `AI网关调用异常退款: ${preLabel}`, deductTxId)
    }
    throw err
  }

  const finalLabel = buildGatewayBillingLabel(group, outcome.used || primary, fallbackLabel)
  // 若降级切换了实际命中的模型，同步刷新扣费流水的说明为最终命中模型
  if (deductTxId && outcome.ok && outcome.used && outcome.used.modelId !== primary?.modelId) {
    try {
      await db
        .prepare(`UPDATE credit_transactions SET reason = ? WHERE id = ?`)
        .bind(`AI网关调用: ${finalLabel}`.slice(0, 100), deductTxId)
        .run()
    } catch { /* ignore */ }
  }

  const actualCost = outcome.ok ? entryPerCallCost(outcome.used) : 0
  let chargedPerCall = preCost
  if (preCost > 0 && actualCost < preCost) {
    const diff = Math.round((preCost - actualCost) * 10000) / 10000
    // 仅彻底失败全额退款写入 relatedTxId 做防重锚点；降级差价退还不占槽，避免影响后续流式中断全退
    await refundGatewayCredits(
      db,
      uid,
      diff,
      outcome.ok ? `AI网关降级差价退还: ${finalLabel}` : `AI网关调用失败退款: ${preLabel}`,
      outcome.ok ? null : deductTxId,
    )
    chargedPerCall = actualCost
  } else if (uid && outcome.ok && actualCost > preCost) {
    const diff = Math.round((actualCost - preCost) * 10000) / 10000
    const extraReason = preCost > 0 ? `AI网关降级补扣差价: ${finalLabel}` : `AI网关调用: ${finalLabel}`
    const extraTxId = await deductGatewayCredits(db, uid, diff, extraReason)
    if (extraTxId) {
      if (!deductTxId) deductTxId = extraTxId
      chargedPerCall = actualCost
    } else {
      console.error('[ai-gateway] extra deduct after failover failed (insufficient credits):', { uid, diff, finalLabel })
    }
  }

  return { ...outcome, deductTxId, chargedPerCall: outcome.ok ? chargedPerCall : 0 }
}

export async function runGatewayChat(db, opts = {}) {
  const {
    uid = '',
    groupKey,
    modelId,
    payload,
    stream = false,
    totalTimeoutMs = 120000,
    externalSignal = null,
    fetchImpl = fetch,
  } = opts

  const norm = normalizeChatPayload(payload)
  if (!norm.ok) {
    return { ok: false, reason: 'bad-request', status: 400, error: norm.error, attempts: [], skipped: [], group: null, totalDurationMs: 0 }
  }

  let resolved
  try {
    resolved = await resolveGatewayChain(db, { groupKey, modelId, capability: 'chat' })
  } catch (err) {
    console.error('[ai-gateway] resolveGatewayChain error:', err)
    return { ok: false, reason: 'internal', status: 500, error: '调度组解析失败，请稍后重试', attempts: [], skipped: [], group: null, totalDurationMs: 0 }
  }
  if (!resolved.chain.length) {
    return { ok: false, reason: 'no-upstream', status: 503, error: describeSkipped(resolved.skipped), attempts: [], ...resolved, totalDurationMs: 0 }
  }

  const attempt = stream ? makeChatStreamAttempt(norm.value, fetchImpl) : makeChatJsonAttempt(norm.value, fetchImpl)
  const outcome = await runWithGatewayBilling(db, uid, resolved.group, String(modelId || 'chat'), resolved.chain, (effectiveChain) =>
    runChainWithFailover(effectiveChain, {
      attempt,
      totalTimeoutMs,
      externalSignal,
    }),
  )
  return { ...outcome, skipped: resolved.skipped, group: resolved.group }
}

/**
 * 生图
 * @param {object} opts { db, uid, groupKey, modelId, payload:{prompt,size?}, totalTimeoutMs=300000, ... }
 */
export async function runGatewayImageGen(db, opts = {}) {
  const { uid = '', groupKey, modelId, payload, totalTimeoutMs = 300000, externalSignal = null, fetchImpl = fetch } = opts

  const prompt = typeof payload?.prompt === 'string' ? payload.prompt.trim() : ''
  if (!prompt) {
    return { ok: false, reason: 'bad-request', status: 400, error: 'prompt 必填', attempts: [], skipped: [], group: null, totalDurationMs: 0 }
  }
  if (prompt.length > 8000) {
    return { ok: false, reason: 'bad-request', status: 400, error: 'prompt 过长（≤8000 字符）', attempts: [], skipped: [], group: null, totalDurationMs: 0 }
  }
  const size = typeof payload?.size === 'string' && /^\d{2,5}x\d{2,5}$/.test(payload.size) ? payload.size : '1024x1024'

  let resolved
  try {
    resolved = await resolveGatewayChain(db, { groupKey, modelId, capability: 'image_gen' })
  } catch (err) {
    console.error('[ai-gateway] resolveGatewayChain error:', err)
    return { ok: false, reason: 'internal', status: 500, error: '调度组解析失败，请稍后重试', attempts: [], skipped: [], group: null, totalDurationMs: 0 }
  }
  if (!resolved.chain.length) {
    return { ok: false, reason: 'no-upstream', status: 503, error: describeSkipped(resolved.skipped), attempts: [], ...resolved, totalDurationMs: 0 }
  }

  const outcome = await runWithGatewayBilling(db, uid, resolved.group, String(modelId || 'image_gen'), resolved.chain, (effectiveChain) =>
    runChainWithFailover(effectiveChain, {
      attempt: makeImageGenAttempt({ prompt, size }, fetchImpl),
      totalTimeoutMs,
      externalSignal,
    }),
  )
  return { ...outcome, skipped: resolved.skipped, group: resolved.group }
}

/**
 * 厂商连通性探测（后台「测试连接」）：单候选直连，不走调度链
 * @param {object} opts { providerId, modelId(厂商侧), timeoutMs=30000, fetchImpl }
 */
export async function probeProvider(db, opts = {}) {
  const { providerId, modelId, timeoutMs = 30000, fetchImpl = fetch } = opts
  const t0 = Date.now()
  let p
  try {
    p = await db
      .prepare('SELECT id, slug, protocol, base_url, api_key, status FROM gateway_providers WHERE id = ?')
      .bind(providerId)
      .first()
  } catch {
    p = null
  }
  if (!p) return { ok: false, latencyMs: 0, error: '厂商不存在' }
  if (p.status !== 1) return { ok: false, latencyMs: 0, error: '厂商已停用' }
  if (!PROTOCOLS.includes(p.protocol)) return { ok: false, latencyMs: 0, error: `协议非法: ${p.protocol}` }
  if (!(p.api_key || '').trim()) return { ok: false, latencyMs: 0, error: '未配置 API Key' }
  if (!modelId || !/^[\w.-]{1,128}$/.test(modelId)) return { ok: false, latencyMs: 0, error: 'model_id 非法' }

  const entry = {
    providerSlug: p.slug,
    protocol: p.protocol,
    baseUrl: normalizeBaseUrl(p.base_url),
    apiKey: p.api_key.trim(),
    modelId,
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let result
  try {
    result = await makeChatJsonAttempt(
      { messages: [{ role: 'user', content: '连通性测试，请只回复：OK' }], max_tokens: 16 },
      fetchImpl,
    )(entry, controller.signal)
  } finally {
    clearTimeout(timer)
  }
  const latencyMs = Date.now() - t0
  if (result.ok) {
    return { ok: true, latencyMs, reply: String(result.content).slice(0, 200), protocol: p.protocol }
  }
  return { ok: false, latencyMs, status: result.status || 0, error: String(result.error || '探测失败').slice(0, 300) }
}

/** skipped 摘要 → 给前端的一句话错误 */
export function describeSkipped(skipped) {
  if (!Array.isArray(skipped) || skipped.length === 0) return '无可用上游'
  const parts = skipped.slice(0, 5).map((s) => [s.provider, s.model, s.reason].filter(Boolean).join(': '))
  return `无可用上游（${parts.join('；')}）`
}

// ============ 调用明细日志（出入参 / 首字 / token） ============

/**
 * 入参脱敏序列化（落 gateway_logs.request_body / response_body 用）：
 *   - data URL（base64 图片等）替换为 `data:<mime>;base64,<N chars>` 占位
 *   - 超长整体截断（默认 16KB），尾部标注原始长度
 */
export function sanitizeJsonForLog(value, maxLen = 16384) {
  let json
  try {
    json = JSON.stringify(value, (_k, v) => {
      if (typeof v === 'string' && v.startsWith('data:') && v.includes('base64,')) {
        const semi = v.indexOf(';')
        const mime = semi > 5 ? v.slice(5, semi) : ''
        return `data:${mime};base64,<${v.length} chars>`
      }
      return v
    })
  } catch {
    return '(序列化失败)'
  }
  if (typeof json !== 'string') return String(json)
  if (json.length > maxLen) return `${json.slice(0, maxLen)}…(截断，共 ${json.length} 字符)`
  return json
}

/**
 * 包装 canonical 事件流：逐个透传，同时累计首字时间 / 输出全文 / token 用量 / 结束原因，
 * 流结束（正常 / 异常 / 消费方提前 break）后回调 onDone(stats)。
 * 端点用它在 SSE 泵送完成后写 gateway_logs 明细。
 * stats: { ttftMs, text, reasoning, usage: {input_tokens, output_tokens}|null, finishReason, streamError }
 */
export function instrumentedEvents(events, t0, onDone) {
  let ttftMs = 0
  let text = ''
  let reasoning = ''
  const toolCalls = []
  let usage = null
  let finishReason = null
  let streamError = ''
  let notified = false
  const notify = () => {
    if (notified) return
    notified = true
    try {
      onDone({ ttftMs, text, reasoning, toolCalls, usage, finishReason, streamError })
    } catch (err) {
      console.error('[ai-gateway] instrumentedEvents onDone error:', err)
    }
  }
  // 入参可能是 async generator（自带 .next）或 { [Symbol.asyncIterator] } 对象
  // （committedEventStream 产物），先归一化成 iterator 再用
  const toIterator = (src) => {
    if (src && typeof src[Symbol.asyncIterator] === 'function') return src[Symbol.asyncIterator]()
    return src
  }
  return {
    [Symbol.asyncIterator]() {
      const it = toIterator(events)
      return {
        async next() {
          let r
          try {
            r = await it.next()
          } catch (err) {
            streamError = String(err?.message || err).slice(0, 300)
            notify()
            throw err
          }
          if (r.done) {
            notify()
            return r
          }
          const ev = r.value || {}
          // 首字时间：第一个 delta、reasoning 或 tool_calls 事件
          if (!ttftMs && (ev.delta || ev.reasoning || (Array.isArray(ev.tool_calls) && ev.tool_calls.length))) {
            ttftMs = Date.now() - t0
          }
          if (ev.delta) text += ev.delta
          if (ev.reasoning) reasoning += ev.reasoning
          if (Array.isArray(ev.tool_calls) && ev.tool_calls.length) toolCalls.push(...ev.tool_calls)
          if (ev.usage) usage = { ...(usage || {}), ...ev.usage }
          if (ev.finish) finishReason = ev.finish
          if (ev.error) streamError = String(ev.error).slice(0, 300)
          return r
        },
        async return(v) {
          notify()
          return typeof it.return === 'function' ? it.return(v) : { done: true, value: v }
        },
        async throw(e) {
          if (!streamError) streamError = String(e?.message || e).slice(0, 300)
          notify()
          return typeof it.throw === 'function' ? it.throw(e) : Promise.reject(e)
        },
      }
    },
  }
}

/** gateway_logs 埋点：失败静默（日志不影响主链路） */
export async function logGatewayCall(db, row) {
  try {
    await db
      .prepare(
        `INSERT INTO gateway_logs
         (uid, capability, group_key, provider_slug, model_id, ok, http_status, duration_ms, attempts, error,
          request_body, response_body, ttft_ms, input_tokens, output_tokens, cached_tokens, finish_reason, attempts_detail, cost)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        row.uid || '',
        row.capability || '',
        row.groupKey || '',
        row.providerSlug || '',
        row.modelId || '',
        row.ok ? 1 : 0,
        row.httpStatus || 0,
        row.durationMs || 0,
        row.attempts || 1,
        String(row.error || '').slice(0, 500),
        String(row.requestBody || '').slice(0, 65535),
        String(row.responseBody || '').slice(0, 65535),
        Math.max(0, Math.min(row.ttftMs || 0, 86400000)),
        Math.max(0, Math.min(row.inputTokens || 0, 2147483647)),
        Math.max(0, Math.min(row.outputTokens || 0, 2147483647)),
        Math.max(0, Math.min(row.cachedTokens || 0, 2147483647)),
        String(row.finishReason || '').slice(0, 32),
        String(row.attemptsDetail || '').slice(0, 16384),
        Math.max(0, Number(row.cost || 0)),
      )
      .run()
  } catch (err) {
    console.error('[ai-gateway] logGatewayCall failed:', err)
  }
}
