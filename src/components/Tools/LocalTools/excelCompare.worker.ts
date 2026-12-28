import * as XLSX from 'xlsx'

let tables: string[][][] = [[], []]

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      tables = await Promise.all(data.files.map(async (file: File | null) => {
        if (!file) return []
        const book = XLSX.read(await file.arrayBuffer())
        return XLSX.utils.sheet_to_json<string[]>(book.Sheets[book.SheetNames[0]], {
          header: 1, raw: false, defval: '', blankrows: false,
        })
      }))
      self.postMessage({ type: 'loaded', counts: tables.map(rows => Math.max(0, rows.length - 1)) })
      return
    }
    const columns: number[] = data.columns
    const skipped = [0, 0]
    const maps = tables.map((rows, table) => {
      const col = columns[table]
      if (!Number.isInteger(col) || col < 1 || col > (rows[0]?.length || 0)) {
        throw new Error((table === 0 ? '旧表' : '新表') + '匹配列序号超出范围')
      }
      const map = new Map<string, string[]>()
      for (const row of rows.slice(1)) {
        const key = row[col - 1]
        if (!key) { skipped[table]++; continue }
        if (map.has(key)) throw new Error((table === 0 ? '旧表' : '新表') + '匹配列存在重复值：' + key)
        map.set(key, row)
      }
      return map
    })
    const counts = { added: 0, removed: 0, changed: 0, same: 0 }
    const chunks: string[] = []
    const preview: string[] = []
    const encode = (cells: string[]) => cells.map(value => '"' + value.replace(/"/g, '""') + '"').join(',') + '\r\n'
    const header = encode(['状态', '匹配值', '旧行', '新行'])
    let chunk = header
    const append = (key: string, old?: string[], next?: string[]) => {
      const kind = !old ? 'added' : !next ? 'removed' : 'changed'
      counts[kind]++
      const line = encode([!old ? '新增' : !next ? '删除' : '修改', key, JSON.stringify(old || []), JSON.stringify(next || [])])
      chunk += line
      if (preview.length < 100) preview.push(line.length > 1000 ? line.slice(0, 1000) + '…\r\n' : line)
      if (chunk.length >= 65536) { chunks.push(chunk); chunk = '' }
    }
    for (const [key, old] of maps[0]) {
      const next = maps[1].get(key)
      if (next && JSON.stringify(old.filter((_, i) => i !== columns[0] - 1)) ===
        JSON.stringify(next.filter((_, i) => i !== columns[1] - 1))) counts.same++
      else append(key, old, next)
    }
    for (const [key, next] of maps[1]) {
      if (!maps[0].has(key)) append(key, undefined, next)
    }
    if (chunk) chunks.push(chunk)
    self.postMessage({
      type: 'result', counts, skipped,
      preview: header + preview.join(''),
      blob: new Blob(['\uFEFF', ...chunks], { type: 'text/csv;charset=utf-8' }),
    })
  } catch (error) {
    self.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
