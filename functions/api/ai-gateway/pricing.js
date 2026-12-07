// 统一 AI 网关 - 按场景查询模型价格（公开只读，不暴露厂商 Key / URL）
// GET /api/ai-gateway/pricing?app=demo_app
// GET /api/ai-gateway/pricing?app=demo_app&scene=image
// GET /api/ai-gateway/pricing?group=demo_app:image
//
// 每个启用的调度组按候选链 priority 升序取第一个可用（模型与厂商均启用）的主模型计费配置。

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

// 单 IP 内存级限流：每分钟最多 30 次，防恶意批量枚举/刷接口
const RATE_WINDOW_MS = 60_000
const RATE_MAX_REQ = 30
const ipHits = new Map()

function isRateLimited(ip) {
  const now = Date.now()
  if (ipHits.size > 2000) {
    for (const [k, v] of ipHits) {
      if (now >= v.resetAt) ipHits.delete(k)
    }
  }
  const rec = ipHits.get(ip)
  if (!rec || now >= rec.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return false
  }
  rec.count += 1
  return rec.count > RATE_MAX_REQ
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
      ...corsHeaders,
    },
  })
}

function parseJsonArray(str) {
  try {
    const v = JSON.parse(str)
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

function formatDisplayPrice(m) {
  const mode = m?.billing_mode || 'free'
  if (mode === 'per_call') {
    const p = Number(m.price_per_call || 0)
    return p > 0 ? `${p} 积分/次` : '免费'
  }
  if (mode === 'per_token') {
    const inP = Number(m.input_price_per_m || 0)
    const outP = Number(m.output_price_per_m || 0)
    if (inP <= 0 && outP <= 0) return '免费'
    return `按量计费（入 ${inP} / 出 ${outP} 积分/1M）`
  }
  return '免费'
}

export async function onRequest(context) {
  const { request, env } = context
  if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (request.method !== 'GET') return json({ ok: false, error: 'Method not allowed' }, 405)

  const url = new URL(request.url)
  const app = (url.searchParams.get('app') || '').trim().toLowerCase()
  const scene = (url.searchParams.get('scene') || '').trim().toLowerCase()
  const groupParam = (url.searchParams.get('group') || '').trim().toLowerCase()

  if (!app && !groupParam) {
    return json({ ok: false, error: '请传 app 或 group 参数（例如 ?app=demo_app 或 ?group=demo_app:image）' }, 400)
  }

  const clientIp = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() || 'unknown'
  if (isRateLimited(clientIp)) {
    return json({ ok: false, error: '请求过于频繁，请稍后再试' }, 429)
  }

  // Cloudflare Edge Cache（60 秒）：命中缓存直接返回，不消耗 D1 查询
  const cache = typeof caches !== 'undefined' ? caches.default : null
  const cacheKey = cache
    ? new Request(`${url.origin}${url.pathname}?app=${encodeURIComponent(app)}&scene=${encodeURIComponent(scene)}&group=${encodeURIComponent(groupParam)}`, { method: 'GET' })
    : null
  if (cache && cacheKey) {
    const cached = await cache.match(cacheKey).catch(() => null)
    if (cached) return cached
  }

  const db = env.DB
  try {
    let groups = []
    if (groupParam) {
      const res = await db
        .prepare(
          `SELECT id, group_key, app_key, scene_key, name, candidates
           FROM gateway_groups WHERE group_key = ? AND status = 1`,
        )
        .bind(groupParam)
        .all()
      groups = res.results || []
    } else if (app && scene) {
      const res = await db
        .prepare(
          `SELECT id, group_key, app_key, scene_key, name, candidates
           FROM gateway_groups
           WHERE status = 1 AND ((app_key = ? AND scene_key = ?) OR group_key = ?)
           ORDER BY id ASC`,
        )
        .bind(app, scene, `${app}:${scene}`)
        .all()
      groups = res.results || []
    } else {
      const res = await db
        .prepare(
          `SELECT id, group_key, app_key, scene_key, name, candidates
           FROM gateway_groups
           WHERE status = 1 AND (app_key = ? OR group_key LIKE ?)
           ORDER BY id ASC`,
        )
        .bind(app, `${app}:%`)
        .all()
      groups = res.results || []
    }

    if (groups.length === 0) {
      return json({ ok: true, items: [], unit: '1 积分 = 0.01 元（1 分钱）' })
    }

    // 收集所有候选模型 ID，一次批量查出模型与厂商启用状态
    const allModelIds = [
      ...new Set(
        groups.flatMap((g) =>
          parseJsonArray(g.candidates)
            .map((c) => Number(c?.model))
            .filter((id) => Number.isInteger(id) && id > 0),
        ),
      ),
    ]

    let modelMap = new Map()
    if (allModelIds.length > 0) {
      const mres = await db
        .prepare(
          `SELECT m.id, m.model_id, m.name, m.capabilities, m.billing_mode, m.price_per_call,
                  m.input_price_per_m, m.output_price_per_m, m.cache_read_price_per_m,
                  m.status AS model_status, p.status AS provider_status
           FROM gateway_models m
           LEFT JOIN gateway_providers p ON p.id = m.provider_id
           WHERE m.id IN (${allModelIds.map(() => '?').join(',')})`,
        )
        .bind(...allModelIds)
        .all()
      modelMap = new Map((mres.results || []).map((m) => [m.id, m]))
    }

    const items = groups.map((g) => {
      const cands = parseJsonArray(g.candidates)
        .map((c, i) => ({ model: Number(c?.model), priority: Number(c?.priority ?? 100), i }))
        .filter((c) => Number.isInteger(c.model) && c.model > 0)
        .sort((a, b) => a.priority - b.priority || a.i - b.i)

      // 取第一个模型和厂商均启用的主模型
      let primary = null
      for (const c of cands) {
        const m = modelMap.get(c.model)
        if (m && m.model_status === 1 && m.provider_status === 1) {
          primary = m
          break
        }
      }

      const billingMode = primary?.billing_mode || 'free'
      const item = {
        group_key: g.group_key,
        app_key: g.app_key || (g.group_key.includes(':') ? g.group_key.split(':')[0] : ''),
        scene_key: g.scene_key || (g.group_key.includes(':') ? g.group_key.split(':').slice(1).join(':') : ''),
        name: g.name || g.group_key,
        available: !!primary,
        billing_mode: billingMode,
        display_price: formatDisplayPrice(primary),
      }

      if (billingMode === 'per_call') {
        item.price_per_call = Number(primary.price_per_call || 0)
      } else if (billingMode === 'per_token') {
        item.input_price_per_m = Number(primary.input_price_per_m || 0)
        item.output_price_per_m = Number(primary.output_price_per_m || 0)
        if (primary.cache_read_price_per_m != null) {
          item.cache_read_price_per_m = Number(primary.cache_read_price_per_m)
        }
      }
      return item
    })

    const resp = json({ ok: true, items, unit: '1 积分 = 0.01 元（1 分钱）' })
    if (cache && cacheKey) {
      try {
        const putP = cache.put(cacheKey, resp.clone())
        if (typeof context.waitUntil === 'function') context.waitUntil(putP)
      } catch { /* ignore */ }
    }
    return resp
  } catch (err) {
    console.error('[ai-gateway/pricing] error:', err)
    return json({ ok: false, error: '查询场景价格失败' }, 500)
  }
}
