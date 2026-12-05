import { ApiResponse, initDatabase } from '../../utils/db.js'
import { AuthMiddleware } from '../../middlewares/auth.js'

const MAX_HABITS_PER_USER = 50
const ALLOWED_COLOR_RE = /^#[0-9a-fA-F]{6}$/

function getDateDaysAgo(days) {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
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
      const url = new URL(request.url)
      const includeArchived = url.searchParams.get('includeArchived') === '1'
      const days = Math.min(Math.max(Number(url.searchParams.get('days')) || 370, 30), 730)
      const sinceDate = getDateDaysAgo(days)

      const habitsSql = includeArchived
        ? 'SELECT * FROM habits WHERE uid = ? ORDER BY is_archived ASC, sort_order ASC, created_at ASC'
        : 'SELECT * FROM habits WHERE uid = ? AND is_archived = 0 ORDER BY sort_order ASC, created_at ASC'

      const [habitsRes, checkinsRes] = await Promise.all([
        db.prepare(habitsSql).bind(uid).all(),
        db
          .prepare(
            'SELECT id, habit_id, checkin_date, note, created_at FROM habit_checkins WHERE uid = ? AND checkin_date >= ? ORDER BY checkin_date DESC'
          )
          .bind(uid, sinceDate)
          .all(),
      ])

      return ApiResponse.success(
        {
          habits: habitsRes.results || [],
          checkins: checkinsRes.results || [],
        },
        origin
      )
    }

    if (request.method === 'POST') {
      const body = await request.json().catch(() => ({}))
      const name = String(body?.name ?? '').trim()
      if (!name) return ApiResponse.error('习惯名称不能为空', origin, 400)
      if (name.length > 40) return ApiResponse.error('习惯名称不能超过 40 个字符', origin, 400)

      const countRow = await db
        .prepare('SELECT COUNT(*) AS cnt FROM habits WHERE uid = ? AND is_archived = 0')
        .bind(uid)
        .first()
      if ((countRow?.cnt || 0) >= MAX_HABITS_PER_USER) {
        return ApiResponse.error(`最多创建 ${MAX_HABITS_PER_USER} 个活跃习惯`, origin, 400)
      }

      const emoji = String(body?.emoji ?? '✨').trim().slice(0, 8) || '✨'
      const colorRaw = String(body?.color ?? '#10b981').trim()
      const color = ALLOWED_COLOR_RE.test(colorRaw) ? colorRaw : '#10b981'
      const description = String(body?.description ?? '').trim().slice(0, 200)
      const targetDays = Math.min(Math.max(Number(body?.target_days_per_week) || 7, 1), 7)

      const id = crypto.randomUUID()
      const now = new Date().toISOString()

      await db
        .prepare(
          `INSERT INTO habits (id, uid, name, emoji, color, description, target_days_per_week, is_archived, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`
        )
        .bind(id, uid, name, emoji, color, description, targetDays, now, now)
        .run()

      const habit = await db.prepare('SELECT * FROM habits WHERE id = ?').bind(id).first()
      return ApiResponse.success({ habit }, origin, 201)
    }

    return ApiResponse.error('不支持的请求方法', origin, 405)
  } catch (error) {
    console.error('Habits API error:', error)
    return ApiResponse.error('服务器内部错误', origin, 500)
  }
}
