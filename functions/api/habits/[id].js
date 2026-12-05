import { ApiResponse, initDatabase } from '../../utils/db.js'
import { AuthMiddleware } from '../../middlewares/auth.js'

const ALLOWED_COLOR_RE = /^#[0-9a-fA-F]{6}$/

export async function onRequest(context) {
  const { request, env, params } = context
  const origin = request.headers.get('Origin')
  if (request.method === 'OPTIONS') return ApiResponse.cors(origin)

  const dbInit = initDatabase(env, context.waitUntil)
  if (!dbInit.success) return dbInit.response

  const auth = await AuthMiddleware.extractUserFromRequest(request, env)
  if (!auth.success) return AuthMiddleware.createAuthErrorResponse(auth.error, origin)

  const { db } = dbInit
  const uid = auth.user.id
  const id = String(params.id || '').trim()
  if (!id) return ApiResponse.error('缺少习惯 ID', origin, 400)

  try {
    const existing = await db
      .prepare('SELECT * FROM habits WHERE id = ? AND uid = ?')
      .bind(id, uid)
      .first()
    if (!existing) return ApiResponse.error('习惯不存在', origin, 404)

    if (request.method === 'PUT') {
      const body = await request.json().catch(() => ({}))
      const name = body?.name !== undefined ? String(body.name).trim() : existing.name
      if (!name) return ApiResponse.error('习惯名称不能为空', origin, 400)
      if (name.length > 40) return ApiResponse.error('习惯名称不能超过 40 个字符', origin, 400)

      const emoji =
        body?.emoji !== undefined
          ? String(body.emoji).trim().slice(0, 8) || existing.emoji
          : existing.emoji
      const colorRaw = body?.color !== undefined ? String(body.color).trim() : existing.color
      const color = ALLOWED_COLOR_RE.test(colorRaw) ? colorRaw : existing.color
      const description =
        body?.description !== undefined
          ? String(body.description).trim().slice(0, 200)
          : existing.description
      const targetDays =
        body?.target_days_per_week !== undefined
          ? Math.min(Math.max(Number(body.target_days_per_week) || 7, 1), 7)
          : existing.target_days_per_week
      const isArchived =
        body?.is_archived !== undefined ? (body.is_archived ? 1 : 0) : existing.is_archived
      const now = new Date().toISOString()

      await db
        .prepare(
          `UPDATE habits
           SET name = ?, emoji = ?, color = ?, description = ?, target_days_per_week = ?, is_archived = ?, updated_at = ?
           WHERE id = ? AND uid = ?`
        )
        .bind(name, emoji, color, description, targetDays, isArchived, now, id, uid)
        .run()

      const updated = await db.prepare('SELECT * FROM habits WHERE id = ?').bind(id).first()
      return ApiResponse.success({ habit: updated }, origin)
    }

    if (request.method === 'DELETE') {
      await db.batch([
        db.prepare('DELETE FROM habit_checkins WHERE habit_id = ? AND uid = ?').bind(id, uid),
        db.prepare('DELETE FROM habit_shares WHERE habit_id = ? AND uid = ?').bind(id, uid),
        db.prepare('DELETE FROM habits WHERE id = ? AND uid = ?').bind(id, uid),
      ])
      return ApiResponse.success({ deleted: true }, origin)
    }

    return ApiResponse.error('不支持的请求方法', origin, 405)
  } catch (error) {
    console.error('Habit detail API error:', error)
    return ApiResponse.error('服务器内部错误', origin, 500)
  }
}
