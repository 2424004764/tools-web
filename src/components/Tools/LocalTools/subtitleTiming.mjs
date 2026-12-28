const stamp = '(?:\\d{2,}:)?\\d{2}:\\d{2}[,.]\\d{3}'
const timingLine = new RegExp('^([\\t ]*)(' + stamp + ')([\\t ]+-->[\\t ]+)(' + stamp + ')(.*)$', 'gm')

function milliseconds(text) {
  const parts = text.replace(',', '.').split(':')
  const seconds = Number(parts.pop())
  const minutes = Number(parts.pop())
  const hours = Number(parts.pop() || 0)
  if (minutes >= 60 || seconds >= 60) throw new Error('时间格式错误，分和秒必须小于 60')
  return Math.round((hours * 3600 + minutes * 60 + seconds) * 1000)
}
function format(time, original) {
  const pad = (value, length = 2) => String(value).padStart(length, '0')
  return pad(Math.floor(time / 3600000)) + ':' + pad(Math.floor(time / 60000) % 60) + ':' +
    pad(Math.floor(time / 1000) % 60) + (original.includes(',') ? ',' : '.') + pad(time % 1000, 3)
}

export function nudgeSubtitle(cue, seconds) {
  if (!Number.isFinite(seconds)) throw new Error('请填写有效的微调秒数')
  const start = milliseconds(cue.from)
  const end = milliseconds(cue.to)
  // Keep duration intact when moving a cue against the beginning of the track.
  const delta = Math.max(-start, Math.round(seconds * 1000))
  return { start: format(start + delta, cue.from), end: format(end + delta, cue.to) }
}

export function shiftSubtitles(source, seconds, options = {}) {
  if (!Number.isFinite(seconds)) throw new Error('请填写有效的偏移秒数')
  const rangeStart = options.rangeStart ?? 1
  const rangeEnd = options.rangeEnd ?? Infinity
  if (!Number.isInteger(rangeStart) || rangeStart < 1 ||
    (rangeEnd !== Infinity && (!Number.isInteger(rangeEnd) || rangeEnd < rangeStart))) {
    throw new Error('请填写有效的字幕序号范围，结束序号不能小于开始序号')
  }
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const cues = []
  let count = 0
  let clipped = 0
  const output = normalized.replace(timingLine, (line, spaces, start, arrow, end, settings, position) => {
    const startMs = milliseconds(start)
    const endMs = milliseconds(end)
    if (endMs < startMs) throw new Error('第 ' + (count + 1) + ' 条字幕结束时间早于开始时间')
    const number = count + 1
    const edit = options.edits?.[number]
    if (edit && (!new RegExp('^' + stamp + '$').test(edit.start) || !new RegExp('^' + stamp + '$').test(edit.end))) {
      throw new Error('请使用 00:00:00,000 或 00:00:00.000 时间格式')
    }
    const delta = number >= rangeStart && number <= rangeEnd ? Math.round(seconds * 1000) : 0
    const newStart = edit ? milliseconds(edit.start) : startMs + delta
    const newEnd = edit ? milliseconds(edit.end) : endMs + delta
    if (newEnd < newStart) throw new Error('第 ' + number + ' 条字幕结束时间早于开始时间')
    if (newStart < 0 || newEnd < 0) clipped++
    const from = format(Math.max(0, newStart), start)
    const to = format(Math.max(0, newEnd), end)
    count++
    if (count > (options.previewStart ?? 0) && cues.length < (options.previewLimit ?? 100)) {
      const tail = normalized.slice(position + line.length)
      const stop = tail.indexOf('\n\n')
      cues.push({ number, start, end, from, to, edited: Boolean(edit), text: tail.slice(0, stop < 0 ? 500 : Math.min(stop, 500)).trim() })
    }
    return spaces + from + arrow + to + settings
  })
  if (!count && source.trim()) throw new Error('未找到有效字幕时间，请导入 SRT、VTT 或检查时间格式')
  return { output, count, clipped, cues, extension: normalized.startsWith('WEBVTT') ? 'vtt' : 'srt' }
}
