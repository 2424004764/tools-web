/**
 * 轻量零依赖 GJSON 路径求值器（兼容 tidwall/gjson 常用语法）
 * 支持：
 * - 点路径：a.b.c、转义点号 a\.b
 * - 数组索引与长度：arr.0、arr.#
 * - 数组字段映射：arr.#.name、arr.#.tags.#
 * - 条件过滤（首条/全部）：arr.#(price>100).title、arr.#(price>100)#.title
 *   运算符：== != > >= < <= % !%（通配符 * ?）
 * - 通配符键名：user*、u?er
 * - 管道与内置修饰符：| @reverse @flatten @keys @values @ugly @pretty @this @join
 */

export interface GjsonResult {
  exists: boolean
  value: any
}

/** 通配符匹配（* 匹配任意字符，? 匹配单个字符） */
function wildcardMatch(str: string, pattern: string): boolean {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  const regexStr = '^' + escaped.replace(/\*/g, '.*').replace(/\?/g, '.') + '$'
  return new RegExp(regexStr).test(str)
}

/** 解析条件右侧字面量 */
function parseLiteral(raw: string): any {
  const s = raw.trim()
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1)
  }
  if (s === 'true') return true
  if (s === 'false') return false
  if (s === 'null') return null
  if (s !== '' && !Number.isNaN(Number(s))) return Number(s)
  return s
}

/** 按顶层分隔符切分（忽略括号、引号、转义字符内部的分隔符） */
function splitTopLevel(input: string, sep: string): string[] {
  const parts: string[] = []
  let cur = ''
  let depthParen = 0
  let depthBracket = 0
  let depthBrace = 0
  let quote: string | null = null

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (ch === '\\' && i + 1 < input.length) {
      cur += ch + input[i + 1]
      i++
      continue
    }
    if (quote) {
      cur += ch
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      cur += ch
      continue
    }
    if (ch === '(') depthParen++
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1)
    else if (ch === '[') depthBracket++
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1)
    else if (ch === '{') depthBrace++
    else if (ch === '}') depthBrace = Math.max(0, depthBrace - 1)

    if (ch === sep && depthParen === 0 && depthBracket === 0 && depthBrace === 0) {
      parts.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  parts.push(cur)
  return parts
}

/** 反转义键名中的 \. 等 */
function unescapeKey(key: string): string {
  return key.replace(/\\(.)/g, '$1')
}

/** 计算单个条件表达式 */
function evalCondition(item: any, cond: string): boolean {
  const trimmed = cond.trim()
  if (!trimmed) return false

  // 匹配运算符：>= <= != == !% > < %
  const opMatch = trimmed.match(/^(.*?)\s*(>=|<=|!=|==|!%|>|<|%)\s*(.+)$/)
  if (!opMatch) {
    // 存在性判断，例如 #(inStock)
    const res = evalSinglePath(item, trimmed)
    return res.exists && Boolean(res.value)
  }

  const [, leftPathRaw, op, rightRaw] = opMatch
  const leftPath = leftPathRaw.trim()
  let leftVal: any
  if (leftPath === '') {
    // 针对基础类型数组，例如 tags.#(=="go")#
    leftVal = item
  } else {
    const res = evalSinglePath(item, leftPath)
    if (!res.exists) return false
    leftVal = res.value
  }

  const rightVal = parseLiteral(rightRaw)

  switch (op) {
    case '==':
      return leftVal == rightVal
    case '!=':
      return leftVal != rightVal
    case '>':
      return leftVal > rightVal
    case '>=':
      return leftVal >= rightVal
    case '<':
      return leftVal < rightVal
    case '<=':
      return leftVal <= rightVal
    case '%':
      return wildcardMatch(String(leftVal ?? ''), String(rightVal ?? ''))
    case '!%':
      return !wildcardMatch(String(leftVal ?? ''), String(rightVal ?? ''))
    default:
      return false
  }
}

/** 应用内置修饰符 */
function applyModifier(val: any, mod: string): GjsonResult {
  const name = mod.split(':')[0]
  switch (name) {
    case '@this':
      return { exists: true, value: val }
    case '@reverse':
      if (Array.isArray(val)) return { exists: true, value: [...val].reverse() }
      if (val && typeof val === 'object') {
        const reversed: Record<string, any> = {}
        for (const k of Object.keys(val).reverse()) reversed[k] = val[k]
        return { exists: true, value: reversed }
      }
      return { exists: true, value: val }
    case '@flatten':
      if (Array.isArray(val)) {
        const out: any[] = []
        for (const item of val) {
          if (Array.isArray(item)) out.push(...item)
          else out.push(item)
        }
        return { exists: true, value: out }
      }
      return { exists: true, value: val }
    case '@keys':
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        return { exists: true, value: Object.keys(val) }
      }
      return { exists: false, value: undefined }
    case '@values':
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        return { exists: true, value: Object.values(val) }
      }
      return { exists: false, value: undefined }
    case '@join':
      if (Array.isArray(val)) {
        const merged: Record<string, any> = {}
        for (const item of val) {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            Object.assign(merged, item)
          }
        }
        return { exists: true, value: merged }
      }
      return { exists: true, value: val }
    case '@ugly':
      return { exists: true, value: JSON.stringify(val) }
    case '@pretty':
      return { exists: true, value: JSON.stringify(val, null, 2) }
    default:
      throw new Error(`不支持的修饰符: ${name}`)
  }
}

/** 对单个不含管道的路径片段求值 */
function evalSinglePath(root: any, path: string): GjsonResult {
  const trimmed = path.trim()
  if (!trimmed || trimmed === '@this') {
    return { exists: true, value: root }
  }

  const segments = splitTopLevel(trimmed, '.')
  return evalSegments(root, segments, 0)
}

function evalSegments(current: any, segments: string[], idx: number): GjsonResult {
  if (idx >= segments.length) {
    return { exists: true, value: current }
  }
  if (current === null || current === undefined) {
    return { exists: false, value: undefined }
  }

  const seg = segments[idx]
  if (seg === '') {
    return evalSegments(current, segments, idx + 1)
  }

  // 修饰符
  if (seg.startsWith('@')) {
    const modRes = applyModifier(current, seg)
    if (!modRes.exists) return modRes
    return evalSegments(modRes.value, segments, idx + 1)
  }

  // # 相关语法：#（数组长度或映射）、#(cond)、#(cond)#
  if (seg === '#') {
    if (!Array.isArray(current)) {
      return { exists: false, value: undefined }
    }
    // 最后一个片段：返回数组长度
    if (idx === segments.length - 1) {
      return { exists: true, value: current.length }
    }
    // 后续还有路径：对每个元素求值并收集存在的项
    const out: any[] = []
    for (const item of current) {
      const sub = evalSegments(item, segments, idx + 1)
      if (sub.exists) {
        out.push(sub.value)
      }
    }
    return { exists: true, value: out }
  }

  if (seg.startsWith('#(')) {
    const isAll = seg.endsWith(')#')
    const isFirst = !isAll && seg.endsWith(')')
    if (!isAll && !isFirst) {
      throw new Error(`条件语法缺少闭合括号: ${seg}`)
    }
    if (!Array.isArray(current)) {
      return { exists: false, value: undefined }
    }
    const cond = seg.slice(2, isAll ? -2 : -1)
    if (isAll) {
      const out: any[] = []
      for (const item of current) {
        if (evalCondition(item, cond)) {
          const sub = evalSegments(item, segments, idx + 1)
          if (sub.exists) out.push(sub.value)
        }
      }
      return { exists: true, value: out }
    } else {
      for (const item of current) {
        if (evalCondition(item, cond)) {
          return evalSegments(item, segments, idx + 1)
        }
      }
      return { exists: false, value: undefined }
    }
  }

  // 数组数字下标
  if (Array.isArray(current)) {
    if (/^\d+$/.test(seg)) {
      const n = Number(seg)
      if (n >= 0 && n < current.length) {
        return evalSegments(current[n], segments, idx + 1)
      }
      return { exists: false, value: undefined }
    }
    return { exists: false, value: undefined }
  }

  // 对象属性（支持通配符 * 和 ?）
  if (typeof current === 'object') {
    const hasWildcard = /(?<!\\)[*?]/.test(seg)
    if (hasWildcard) {
      const pattern = unescapeKey(seg)
      for (const key of Object.keys(current)) {
        if (wildcardMatch(key, pattern)) {
          return evalSegments(current[key], segments, idx + 1)
        }
      }
      return { exists: false, value: undefined }
    }
    const key = unescapeKey(seg)
    if (Object.prototype.hasOwnProperty.call(current, key)) {
      return evalSegments(current[key], segments, idx + 1)
    }
    return { exists: false, value: undefined }
  }

  return { exists: false, value: undefined }
}

/** 执行完整 GJSON 表达式（支持 | 管道） */
export function queryGjson(root: any, path: string): GjsonResult {
  const trimmed = path.trim()
  if (!trimmed) {
    return { exists: true, value: root }
  }
  const pipes = splitTopLevel(trimmed, '|')
  let current: any = root
  for (const part of pipes) {
    const res = evalSinglePath(current, part)
    if (!res.exists) return res
    current = res.value
  }
  return { exists: true, value: current }
}

/** 将单个值格式化为一行文本 */
export function formatLineValue(val: any): string {
  if (val === null) return 'null'
  if (val === undefined) return ''
  if (typeof val === 'string') return val
  if (typeof val === 'number' || typeof val === 'boolean') return String(val)
  return JSON.stringify(val)
}
