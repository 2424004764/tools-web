import { ApiResponse, initDatabase } from '../../utils/db.js'
import { AuthMiddleware } from '../../middlewares/auth.js'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export async function onRequest(context) {
  const { request, env } = context
  const origin = request.headers.get('Origin')
  if (request.method === 'OPTIONS') return ApiResponse.cors(origin)
  if (request.method !== 'POST') return ApiResponse.error('不支持的请求方法', origin, 405)

  const dbInit = initDatabase(env, context.waitUntil)
  if (!dbInit.success) return dbInit.response

  const auth = await AuthMiddleware.extractUserFromRequest(request, env)
  if (!auth.success) return AuthMiddleware.createAuthErrorResponse(auth.error, origin)

  const { db } = dbInit
  const uid = auth.user.id

  try {
    const body = await request.json().catch(() => ({}))
    const habitId = String(body?.habit_id ?? '').trim()
    const checkinDate = String(body?.date ?? '').trim()
    const note = body?.note !== undefined ? String(body.note).trim().slice(0, 200) : undefined
    const mode = String(body?.mode ?? 'toggle') // 'toggle' | 'note'

    if (!habitId) return ApiResponse.error('缺少 habit_id', origin, 400)
    if (!DATE_RE.test(checkinDate)) return ApiResponse.error('日期格式必须为 YYYY-MM-DD', origin, 400)

    const habit = await db
      .prepare('SELECT id FROM habits WHERE id = ? AND uid = ?')
      .bind(habitId, uid)
      .first()
    if (!habit) return ApiResponse.error('习惯不存在', origin, 404)

    const existing = await db
      .prepare('SELECT * FROM habit_checkins WHERE habit_id = ? AND checkin_date = ? AND uid = ?')
      .bind(habitId, checkinDate, uid)
      .first()

    if (existing) {
      if (mode === 'note') {
        await db
          .prepare('UPDATE habit_checkins SET note = ? WHERE id = ? AND uid = ?')
          .bind(note ?? '', existing.id, uid)
          .run()
        return ApiResponse.success(
          { checked: true, checkin: { ...existing, note: note ?? '' } },
          origin
        )
      }
      await db
        .prepare('DELETE FROM habit_checkins WHERE id = ? AND uid = ?')
        .bind(existing.id, uid)
        .run()
      return ApiResponse.success({ checked: false, habit_id: habitId, checkin_date: checkinDate }, origin)
    }

    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    const safeNote = note ?? ''
    await db
      .prepare(
        `INSERT INTO habit_checkins (id, uid, habit_id, checkin_date, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(id, uid, habitId, checkinDate, safeNote, now)
      .run()

    return ApiResponse.success(
      {
        checked: true,
        checkin: {
          id,
          habit_id: habitId,
          checkin_date: checkinDate,
          note: safeNote,
          created_at: now,
        },
      },
      origin
    )
  } catch (error) {
    console.error('Habit checkin API error:', error)
    return ApiResponse.error('服务器内部错误', origin, 500)
  }
}
