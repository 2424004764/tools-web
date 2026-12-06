// 站点首屏只读配置聚合接口
// GET /api/bootstrap
// 一次请求返回前台框架启动所需的只读配置（site_config: comment_system / giscus / products + approved friend_links），
// 将原先首屏并发的 4 次独立 API 往返合并为 1 次，并叠加 Cloudflare Edge Cache API + isolate 内存双层缓存。

const corsHeaders = {
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

const DEFAULTS = {
  comment_system: 'giscus',
  giscus_repo: '',
  giscus_repo_id: '',
  giscus_category: 'General',
  giscus_category_id: '',
  giscus_mapping: 'title',
  products_matrix: '',
}

const BOOTSTRAP_TTL_MS = 120_000
let memCache = null // { at: number, body: string }
let inflight = null

export function invalidateBootstrapCache() {
  memCache = null
}

function normalizeSystem(value) {
  return value === 'custom' || value === 'disabled' ? value : 'giscus'
}

function parseEnabledProducts(raw) {
  if (!raw) return null
  try {
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return null
    return arr.filter((p) => p && typeof p === 'object' && p.enabled !== false)
  } catch {
    return null
  }
}

function buildResponse(body, cacheStatus) {
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=30, s-maxage=120, stale-while-revalidate=300',
      'X-Bootstrap-Cache': cacheStatus,
      ...corsHeaders,
    },
  })
}

async function loadBootstrapBody(db) {
  const [cfgRes, linksRes] = await db.batch([
    db.prepare(`SELECT key, value FROM site_config`),
    db.prepare(
      `SELECT id, name, url, description
       FROM friend_links
       WHERE status = 'approved'
       ORDER BY sort_order ASC, created_at DESC
       LIMIT 100`,
    ),
  ])

  const map = { ...DEFAULTS }
  for (const row of cfgRes?.results || []) {
    if (row.key in DEFAULTS && row.value != null && row.value !== '') {
      map[row.key] = row.value
    }
  }
  const comment_system = normalizeSystem(map.comment_system)
  const giscus =
    comment_system === 'giscus'
      ? {
          repo: map.giscus_repo,
          repo_id: map.giscus_repo_id,
          category: map.giscus_category,
          category_id: map.giscus_category_id,
          mapping: map.giscus_mapping,
        }
      : { repo: '', repo_id: '', category: '', category_id: '', mapping: 'title' }

  const friendLinks = (linksRes?.results || []).map((row) => ({
    id: row.id,
    name: row.name,
    url: row.url,
    description: row.description || '',
  }))

  return JSON.stringify({
    data: {
      comment_system,
      giscus,
      products: parseEnabledProducts(map.products_matrix),
      friendLinks,
    },
  })
}

export async function onRequest(context) {
  const { request, env } = context
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders })
  }
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: '不支持的请求方法' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    })
  }

  const db = env?.DB
  if (!db) {
    return new Response(JSON.stringify({ error: '数据库未配置' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    })
  }

  // L1: Cloudflare Edge Cache API（仅在运行时存在 caches.default 时启用）
  const edge = typeof caches !== 'undefined' && caches.default ? caches.default : null
  const cacheKey = edge ? new Request(new URL('/api/bootstrap', request.url).toString(), { method: 'GET' }) : null
  if (edge && cacheKey) {
    try {
      const hit = await edge.match(cacheKey)
      if (hit) {
        return new Response(hit.body, {
          status: hit.status,
          headers: { ...Object.fromEntries(hit.headers.entries()), 'X-Bootstrap-Cache': 'HIT-EDGE' },
        })
      }
    } catch { /* ignore */ }
  }

  // L2: Isolate 内存缓存
  const now = Date.now()
  if (memCache && now - memCache.at < BOOTSTRAP_TTL_MS) {
    return buildResponse(memCache.body, 'HIT-MEM')
  }

  try {
    if (!inflight) {
      inflight = loadBootstrapBody(db)
        .then((body) => {
          memCache = { at: Date.now(), body }
          return body
        })
        .finally(() => {
          inflight = null
        })
    }
    const body = await inflight
    const resp = buildResponse(body, 'MISS')
    if (edge && cacheKey) {
      const putTask = edge.put(cacheKey, resp.clone()).catch(() => {})
      if (typeof context.waitUntil === 'function') context.waitUntil(putTask)
    }
    return resp
  } catch (error) {
    console.error('[bootstrap] error:', error)
    return new Response(JSON.stringify({ error: error?.message || '服务器错误' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    })
  }
}
