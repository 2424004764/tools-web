import { ApiResponse, initDatabase } from '../../utils/db.js'
import { AuthMiddleware } from '../../middlewares/auth.js'

const SHARE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'

function generateShareCode(len = 10) {
  const bytes = new Uint8Array(len)
  crypto.getRandomValues(bytes)
  let out = ''
  for (let i = 0; i < len; i++) {
    out += SHARE_CHARS[bytes[i] % SHARE_CHARS.length]
  }
  return out
}

export async function onRequest(context) {
  const { request, env } = context
  const origin = request.headers.get('Origin')
  if (request.method === 'OPTIONS') return ApiResponse.cors(origin)

  const dbInit = initDatabase(env, context.waitUntil)
  if (!dbInit.success) return dbInit.response

  const auth = await AuthMiddleware.extractUserFromRequest(request, env)
  if (!auth.success) return AuthMiddleware.createAuthErrorResponse(auth.error, origin)

  const { db } = dbInit
  const uid = auth.user.id

  try {
    if (request.method === 'GET') {
      const res = await db
        .prepare(
          `SELECT s.*, h.name AS habit_name, h.emoji AS habit_emoji
           FROM habit_shares s
           LEFT JOIN habits h ON s.habit_id = h.id
           WHERE s.uid = ? AND s.is_active = 1
           ORDER BY s.updated_at DESC`
        )
        .bind(uid)
        .all()
      return ApiResponse.success({ shares: res.results || [] }, origin)
    }

    if (request.method === 'POST') {
      const body = await request.json().catch(() => ({}))
      const habitId = body?.habit_id ? String(body.habit_id).trim() : null
      const title = String(body?.title ?? '').trim().slice(0, 60) || '我的习惯打卡看板'
      const showNotes = body?.show_notes ? 1 : 0

      if (habitId) {
        const habit = await db
          .prepare('SELECT id FROM habits WHERE id = ? AND uid = ?')
          .bind(habitId, uid)
          .first()
        if (!habit) return ApiResponse.error('指定习惯不存在', origin, 404)
      }

      const existing = habitId
        ? await db
            .prepare('SELECT * FROM habit_shares WHERE uid = ? AND habit_id = ? AND is_active = 1')
            .bind(uid, habitId)
            .first()
        : await db
            .prepare('SELECT * FROM habit_shares WHERE uid = ? AND habit_id IS NULL AND is_active = 1')
            .bind(uid)
            .first()

      const now = new Date().toISOString()

      if (existing) {
        await db
          .prepare('UPDATE habit_shares SET title = ?, show_notes = ?, updated_at = ? WHERE id = ? AND uid = ?')
          .bind(title, showNotes, now, existing.id, uid)
          .run()
        const updated = await db.prepare('SELECT * FROM habit_shares WHERE id = ?').bind(existing.id).first()
        return ApiResponse.success({ share: updated }, origin)
      }

      const id = crypto.randomUUID()
      const shareCode = generateShareCode(10)
      await db
        .prepare(
          `INSERT INTO habit_shares (id, uid, share_code, habit_id, title, show_notes, is_active, view_count, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?, ?)`
        )
        .bind(id, uid, shareCode, habitId, title, showNotes, now, now)
        .run()

      const share = await db.prepare('SELECT * FROM habit_shares WHERE id = ?').bind(id).first()
      return ApiResponse.success({ share }, origin, 201)
    }

    if (request.method === 'DELETE') {
      const url = new URL(request.url)
      const id = String(url.searchParams.get('id') || '').trim()
      if (!id) return ApiResponse.error('缺少分享 ID', origin, 400)
      await db
        .prepare('DELETE FROM habit_shares WHERE id = ? AND uid = ?')
        .bind(id, uid)
        .run()
      return ApiResponse.success({ deleted: true }, origin)
    }

    return ApiResponse.error('不支持的请求方法', origin, 405)
  } catch (error) {
    console.error('Habit share API error:', error)
    return ApiResponse.error('服务器内部错误', origin, 500)
  }
}
