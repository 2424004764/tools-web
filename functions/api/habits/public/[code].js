import { ApiResponse, initDatabase } from '../../../utils/db.js'
import { getClientIp, hitLimit } from '../../../utils/rate-limit.js'

function getDateDaysAgo(days) {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

export async function onRequest(context) {
  const { request, env, params } = context
  const origin = request.headers.get('Origin')
  if (request.method === 'OPTIONS') return ApiResponse.cors(origin)

  const secureHeaders = {
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  }

  if (request.method !== 'GET') {
    return ApiResponse.error('不支持的请求方法', origin, 405, null, secureHeaders)
  }

  const code = String(params.code || '').trim()
  if (!/^[A-Za-z0-9]{6,20}$/.test(code)) {
    return ApiResponse.error('分享看板不存在或已取消', origin, 404, null, secureHeaders)
  }

  const ip = getClientIp(request)
  if (ip && env.VERIFICATION_CODES) {
    const limit = await hitLimit(env.VERIFICATION_CODES, `rl:habit-share:${ip}`, 60, 60)
    if (!limit.allowed) {
      return ApiResponse.error('请求过于频繁，请稍后重试', origin, 429, null, {
        ...secureHeaders,
        'Retry-After': String(limit.retryAfterSec || 60),
      })
    }
  }

  const dbInit = initDatabase(env, context.waitUntil)
  if (!dbInit.success) return ApiResponse.error('服务暂不可用', origin, 503, null, secureHeaders)

  const { db } = dbInit

  try {
    const share = await db
      .prepare('SELECT * FROM habit_shares WHERE share_code = ? AND is_active = 1')
      .bind(code)
      .first()

    if (!share) {
      return ApiResponse.error('分享看板不存在或已取消', origin, 404, null, secureHeaders)
    }

    const sinceDate = getDateDaysAgo(370)

    let habits = []
    let checkins = []

    if (share.habit_id) {
      const [hRes, cRes] = await Promise.all([
        db
          .prepare(
            'SELECT id, name, emoji, color, description, target_days_per_week, created_at FROM habits WHERE id = ? AND uid = ?'
          )
          .bind(share.habit_id, share.uid)
          .all(),
        db
          .prepare(
            'SELECT habit_id, checkin_date, note FROM habit_checkins WHERE habit_id = ? AND uid = ? AND checkin_date >= ? ORDER BY checkin_date DESC'
          )
          .bind(share.habit_id, share.uid, sinceDate)
          .all(),
      ])
      habits = hRes.results || []
      checkins = cRes.results || []
    } else {
      const [hRes, cRes] = await Promise.all([
        db
          .prepare(
            'SELECT id, name, emoji, color, description, target_days_per_week, created_at FROM habits WHERE uid = ? AND is_archived = 0 ORDER BY sort_order ASC, created_at ASC'
          )
          .bind(share.uid)
          .all(),
        db
          .prepare(
            'SELECT habit_id, checkin_date, note FROM habit_checkins WHERE uid = ? AND checkin_date >= ? ORDER BY checkin_date DESC'
          )
          .bind(share.uid, sinceDate)
          .all(),
      ])
      habits = hRes.results || []
      const activeIds = new Set(habits.map((h) => h.id))
      checkins = (cRes.results || []).filter((c) => activeIds.has(c.habit_id))
    }

    const sanitizedCheckins = checkins.map((c) => ({
      habit_id: c.habit_id,
      checkin_date: c.checkin_date,
      note: share.show_notes ? c.note : '',
    }))

    // 异步更新浏览计数
    const incPromise = db
      .prepare('UPDATE habit_shares SET view_count = view_count + 1 WHERE id = ?')
      .bind(share.id)
      .run()
    if (context.waitUntil) context.waitUntil(incPromise)
    else await incPromise

    return ApiResponse.success(
      {
        share: {
          title: share.title,
          share_code: share.share_code,
          show_notes: Boolean(share.show_notes),
          view_count: (share.view_count || 0) + 1,
          updated_at: share.updated_at,
        },
        habits,
        checkins: sanitizedCheckins,
      },
      origin,
      200,
      secureHeaders
    )
  } catch (error) {
    console.error('Public habit share API error:', error)
    return ApiResponse.error('服务器内部错误', origin, 500, null, secureHeaders)
  }
}
