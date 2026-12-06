// 公开的工具列表 API（前台消费）
// GET /api/tools
// 返回启用的工具（is_enabled = 1），按分类 + 排序返回；
// disabled 字段为已停用工具的 url 列表（前台路由守卫拦截直达链接用）。
//
// 鉴权：不要求登录；用于替换前端硬编码的 tools.ts。
// 若 tool_features 表为空（未迁移），返回 { data: [], fallback: true }
// 前端 store 检测 fallback=true 时回退到 tools.ts。

import { getToolSwitchView } from '../utils/tool-switch.js'

const corsHeaders = {
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

const PUBLIC_TOOLS_TTL_MS = 120_000
let toolsJsonCache = null // { at: number, body: string }
let toolsInflight = null

export function invalidatePublicToolsCache() {
  toolsJsonCache = null
}

function jsonRaw(body, status = 200, cacheable = false) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...(cacheable ? { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=120' } : {}),
      ...corsHeaders,
    },
  })
}

function json(data, status = 200) {
  return jsonRaw(JSON.stringify(data), status, false)
}

function jsonError(message, status = 500) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET') return jsonError('不支持的请求方法', 405)

  const db = env?.DB
  if (!db) return jsonError('数据库未配置', 500)

  try {
    const now = Date.now()
    if (toolsJsonCache && now - toolsJsonCache.at < PUBLIC_TOOLS_TTL_MS) {
      return jsonRaw(toolsJsonCache.body, 200, true)
    }

    if (!toolsInflight) {
      toolsInflight = (async () => {
        // 仅返回启用项；不在前台展示被禁用的工具。
        // 分类名称与排序以 tool_categories 表为准（LEFT JOIN 兜底未知分类）。
        const result = await db
          .prepare(
            `SELECT t.id, t.title, t.url, t.category_id,
                    COALESCE(c.name, t.category_name, '其他') AS category_name,
                    t.description, t.logo, t.sort_order
             FROM tool_features t
             LEFT JOIN tool_categories c ON c.id = t.category_id
             WHERE t.is_enabled = 1
               AND COALESCE(c.is_enabled, 1) = 1
             ORDER BY COALESCE(c.sort_order, 9999) ASC, t.category_id ASC, t.sort_order ASC, t.id ASC`,
          )
          .all()

        const rows = result.results || []
        if (rows.length === 0) {
          return { fallback: true, body: JSON.stringify({ data: [], categories: [], fallback: true }) }
        }

        const switchView = await getToolSwitchView(db)
        const disabledUrls = switchView ? switchView.urls : []

        const catMap = new Map()
        for (const row of rows) {
          const catKey = row.category_id
          if (!catMap.has(catKey)) {
            catMap.set(catKey, {
              id: row.category_id,
              title: row.category_name,
              list: [],
            })
          }
          catMap.get(catKey).list.push({
            id: row.id,
            title: row.title,
            logo: row.logo,
            desc: row.description,
            url: row.url,
            cateId: row.category_id,
            cate: row.category_name,
          })
        }

        const body = JSON.stringify({
          data: rows.map((r) => ({
            id: r.id,
            title: r.title,
            logo: r.logo,
            desc: r.description,
            url: r.url,
            cateId: r.category_id,
            cate: r.category_name,
          })),
          categories: Array.from(catMap.values()),
          disabled: disabledUrls,
          fallback: false,
        })
        toolsJsonCache = { at: Date.now(), body }
        return { fallback: false, body }
      })().finally(() => {
        toolsInflight = null
      })
    }

    const built = await toolsInflight
    return jsonRaw(built.body, 200, !built.fallback)
  } catch (error) {
    console.error('public /api/tools error:', error)
    return jsonError(error.message || '服务器错误', 500)
  }
}