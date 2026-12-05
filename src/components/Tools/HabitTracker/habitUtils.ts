export interface HabitItem {
  id: string
  name: string
  emoji: string
  color: string
  description: string
  target_days_per_week: number
  is_archived?: number
  created_at?: string
}

export interface HabitCheckin {
  id?: string
  habit_id: string
  checkin_date: string // YYYY-MM-DD
  note?: string
  created_at?: string
}

export interface HabitShare {
  id: string
  share_code: string
  habit_id: string | null
  title: string
  show_notes: number
  view_count: number
  habit_name?: string
  habit_emoji?: string
  updated_at?: string
}

export const PRESET_EMOJIS = [
  '🏃', '📚', '💧', '🌙', '🧘', '💪', '✍️', '🎧',
  '🥗', '🚫', '💻', '🌅', '🧠', '🎯', '🪴', '✨',
]

export const PRESET_COLORS = [
  '#10b981', // emerald
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#f59e0b', // amber
  '#ef4444', // red
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#6366f1', // indigo
]

export function formatLocalDate(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + delta)
  return formatLocalDate(dt)
}

export function getLast7Days(): { date: string; label: string; shortDay: string; isToday: boolean }[] {
  const today = formatLocalDate()
  const weekLabels = ['日', '一', '二', '三', '四', '五', '六']
  const res: { date: string; label: string; shortDay: string; isToday: boolean }[] = []
  for (let i = 6; i >= 0; i--) {
    const date = addDays(today, -i)
    const [y, m, d] = date.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    res.push({
      date,
      label: `${m}/${d}`,
      shortDay: i === 0 ? '今' : weekLabels[dt.getDay()],
      isToday: i === 0,
    })
  }
  return res
}

/**
 * 计算某个习惯的当前连续打卡天数（Streak）与历史最长连续天数
 */
export function calcStreaks(dates: Set<string>): { current: number; longest: number } {
  if (!dates.size) return { current: 0, longest: 0 }

  const today = formatLocalDate()
  const yesterday = addDays(today, -1)

  // 当前连续：从今天或昨天开始往前数
  let current = 0
  let cursor = dates.has(today) ? today : dates.has(yesterday) ? yesterday : ''
  while (cursor && dates.has(cursor)) {
    current++
    cursor = addDays(cursor, -1)
  }

  // 历史最长连续
  const sorted = Array.from(dates).sort()
  let longest = 1
  let run = 1
  for (let i = 1; i < sorted.length; i++) {
    if (addDays(sorted[i - 1], 1) === sorted[i]) {
      run++
      if (run > longest) longest = run
    } else {
      run = 1
    }
  }

  return { current, longest }
}

export interface HeatmapCell {
  date: string
  count: number
  level: 0 | 1 | 2 | 3 | 4
  isFuture: boolean
  monthLabel?: string
}

/**
 * 生成最近 weeks 周（默认 52 周）的 GitHub 风格热力图数据（按周列分组）
 */
export function buildHeatmapWeeks(
  countByDate: Map<string, number>,
  maxPossible: number,
  weeks = 52
): HeatmapCell[][] {
  const today = new Date()
  const todayStr = formatLocalDate(today)
  // 找到本周六作为结束日，确保每列都是 7 天（周日~周六）
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  end.setDate(end.getDate() + (6 - end.getDay()))

  const start = new Date(end)
  start.setDate(start.getDate() - weeks * 7 + 1)

  const columns: HeatmapCell[][] = []
  let lastMonth = -1

  for (let w = 0; w < weeks; w++) {
    const col: HeatmapCell[] = []
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start)
      cur.setDate(start.getDate() + w * 7 + d)
      const dateStr = formatLocalDate(cur)
      const isFuture = dateStr > todayStr
      const count = isFuture ? 0 : countByDate.get(dateStr) || 0

      let level: 0 | 1 | 2 | 3 | 4 = 0
      if (count > 0) {
        if (maxPossible <= 1) {
          level = 4
        } else {
          const ratio = count / maxPossible
          if (ratio >= 0.85) level = 4
          else if (ratio >= 0.55) level = 3
          else if (ratio >= 0.3) level = 2
          else level = 1
        }
      }

      let monthLabel: string | undefined
      if (d === 0 && cur.getMonth() !== lastMonth) {
        lastMonth = cur.getMonth()
        monthLabel = `${lastMonth + 1}月`
      }

      col.push({ date: dateStr, count, level, isFuture, monthLabel })
    }
    columns.push(col)
  }

  return columns
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return `rgba(16, 185, 129, ${alpha})`
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
