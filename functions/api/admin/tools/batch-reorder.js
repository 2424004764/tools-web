// Admin 批量重排工具排序 API
// POST /api/admin/tools/batch-reorder
// body: { items: [{ id: string, sort_order: number }] }
//
// 用法：后台右侧工具列表（按分类分组）拖拽重排后，前端把新顺序的 id+sort_order 一次性提交。
// sort_order 只需在分类内单调即可（列表查询先按分类排序，再按 sort_order）。
// 单次 db.batch 原子写所有行的 sort_order，不会出现「排到一半挂掉导致顺序错乱」。
//
// 鉴权已在 _middleware.js 完成。

import { invalidatePublicToolsCache } from '../../tools.js'
import { invalidateHotToolsCache } from '../../tools/hot.js'

const corsHeaders = {
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

function json(data, status = 200) {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

function jsonError(message, status = 500) {
  return new Response(JSON.stringify({ success: false, error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

function nowSql() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ')
}

export async function onRequest(context) {
  const { request, env } = context
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }
  if (request.method !== 'POST') return jsonError('不支持的请求方法', 405)

  const db = env.DB
  if (!db) return jsonError('数据库未配置', 500)

  const body = await request.json().catch(() => ({}))
  const items = body?.items
  if (!Array.isArray(items) || items.length === 0) {
    return jsonError('items 必须是非空数组', 400)
  }
  if (items.length > 200) {
    return jsonError(`单次最多 200 项，当前 ${items.length}`, 400)
  }

  // 工具 id 是字符串（如 randompassword），与数字 id 的分类/模型接口不同；去重保序
  const seen = new Set()
  const cleaned = []
  for (const it of items) {
    const id = typeof it?.id === 'string' ? it.id.trim() : ''
    const sortOrder = parseInt(it?.sort_order, 10)
    if (!id || id.length > 100) {
      return jsonError(`id 必须是非空字符串（≤100 字符），收到：${it?.id}`, 400)
    }
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      return jsonError(`sort_order 必须是非负整数，收到：${it?.sort_order}`, 400)
    }
    if (seen.has(id)) continue
    seen.add(id)
    cleaned.push({ id, sortOrder })
  }
  if (cleaned.length === 0) {
    return jsonError('过滤后无有效项', 400)
  }

  try {
    // 校验 id 都存在（一次性 IN 查询）
    const placeholders = cleaned.map(() => '?').join(',')
    const existing = await db
      .prepare(`SELECT id FROM tool_features WHERE id IN (${placeholders})`)
      .bind(...cleaned.map((x) => x.id))
      .all()
    const existingIds = new Set((existing.results || []).map((r) => r.id))
    const missing = cleaned.filter((x) => !existingIds.has(x.id))
    if (missing.length > 0) {
      return jsonError(
        `以下 id 不存在：${missing.map((m) => m.id).join(', ')}`,
        400,
      )
    }

    // 单次 batch 原子写所有 sort_order
    const now = nowSql()
    const stmts = cleaned.map((x) =>
      db
        .prepare(
          `UPDATE tool_features SET sort_order = ?, updated_at = ? WHERE id = ?`,
        )
        .bind(x.sortOrder, now, x.id),
    )
    await db.batch(stmts)
    invalidatePublicToolsCache()
    invalidateHotToolsCache()

    return json({ updated: cleaned.length })
  } catch (error) {
    console.error('admin/tools/batch-reorder error:', error)
    return jsonError(error.message || '服务器错误', 500)
  }
}
