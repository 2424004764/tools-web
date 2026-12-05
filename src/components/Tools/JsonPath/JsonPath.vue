<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { consumeTransfer } from '@/utils/tool-transfer'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: 'JSONPath 在线查询',
})

const SAMPLE_JSON = JSON.stringify(
  {
    store: {
      name: '一方书屋',
      books: [
        { id: 1, title: '深入理解计算机系统', author: 'Randal', price: 139, inStock: true },
        { id: 2, title: '设计数据密集型应用', author: 'Martin', price: 128, inStock: true },
        { id: 3, title: '代码大全', author: 'Steve', price: 98, inStock: false },
        { id: 4, title: '重构', author: 'Martin', price: 89, inStock: true },
      ],
    },
  },
  null,
  2
)

const jsonInput = ref(SAMPLE_JSON)
const expr = ref('$.store.books[*].title')
const deduplicate = ref(false)

const EXAMPLES = computed(() => [
  { label: isEn.value ? 'All titles' : '所有书名', path: '$.store.books[*].title' },
  { label: isEn.value ? 'First book' : '第一本书', path: '$.store.books[0]' },
  { label: isEn.value ? 'First 2 slice' : '前两本切片', path: '$.store.books[0:2]' },
  { label: isEn.value ? 'Price > 100' : '价格 > 100', path: '$.store.books[?(@.price > 100)].title' },
  { label: isEn.value ? 'Recursive author' : '深度搜所有 author', path: '$..author' },
])

// 轻量零依赖 JSONPath 求值器（支持 $ .prop [i] [a:b] [*] ..prop [?(@.k op v)]）
function evalFilter(item: any, cond: string): boolean {
  if (!item || typeof item !== 'object') return false
  const m = cond.trim().match(/^@\.([a-zA-Z0-9_$-]+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/)
  if (!m) {
    // 存在性判断 @.inStock
    const ex = cond.trim().match(/^@\.([a-zA-Z0-9_$-]+)$/)
    return ex ? Boolean(item[ex[1]]) : false
  }
  const [, field, op, rawVal] = m
  const left = item[field]
  let right: any = rawVal.trim()
  if ((right.startsWith('"') && right.endsWith('"')) || (right.startsWith("'") && right.endsWith("'"))) {
    right = right.slice(1, -1)
  } else if (right === 'true') {
    right = true
  } else if (right === 'false') {
    right = false
  } else if (right === 'null') {
    right = null
  } else if (!Number.isNaN(Number(right))) {
    right = Number(right)
  }

  switch (op) {
    case '==': return left == right
    case '!=': return left != right
    case '>': return left > right
    case '>=': return left >= right
    case '<': return left < right
    case '<=': return left <= right
    default: return false
  }
}

function collectRecursive(node: any, prop: string, acc: any[]) {
  if (Array.isArray(node)) {
    node.forEach((el) => collectRecursive(el, prop, acc))
  } else if (node && typeof node === 'object') {
    if (prop === '*') {
      Object.values(node).forEach((v) => acc.push(v))
    } else if (prop in node) {
      acc.push(node[prop])
    }
    Object.values(node).forEach((v) => collectRecursive(v, prop, acc))
  }
}

function queryJsonPath(root: any, pathStr: string): any[] {
  const s = pathStr.trim()
  if (!s || s === '$') return [root]
  let p = s.startsWith('$') ? s.slice(1) : s

  // 拆分为 token：..prop | .prop | [*] | [0] | [0:2] | [?(@...)]
  const tokens: Array<{ type: string; value: string }> = []
  let i = 0
  while (i < p.length) {
    if (p.startsWith('..', i)) {
      i += 2
      let name = ''
      while (i < p.length && p[i] !== '.' && p[i] !== '[') name += p[i++]
      tokens.push({ type: 'deep', value: name || '*' })
    } else if (p[i] === '.') {
      i++
      let name = ''
      while (i < p.length && p[i] !== '.' && p[i] !== '[') name += p[i++]
      if (name) tokens.push({ type: 'prop', value: name })
    } else if (p[i] === '[') {
      const end = p.indexOf(']', i)
      if (end === -1) throw new Error(isEn.value ? 'Missing closing bracket ]' : '缺少闭合括号 ]')
      const inner = p.slice(i + 1, end).trim()
      tokens.push({ type: 'bracket', value: inner })
      i = end + 1
    } else {
      let name = ''
      while (i < p.length && p[i] !== '.' && p[i] !== '[') name += p[i++]
      if (name) tokens.push({ type: 'prop', value: name })
    }
  }

  let current: any[] = [root]
  for (const tok of tokens) {
    const next: any[] = []
    for (const node of current) {
      if (node === null || node === undefined) continue
      if (tok.type === 'deep') {
        collectRecursive(node, tok.value, next)
      } else if (tok.type === 'prop') {
        if (tok.value === '*') {
          if (Array.isArray(node)) next.push(...node)
          else if (typeof node === 'object') next.push(...Object.values(node))
        } else if (typeof node === 'object' && tok.value in node) {
          next.push(node[tok.value])
        }
      } else if (tok.type === 'bracket') {
        const v = tok.value
        if (v === '*') {
          if (Array.isArray(node)) next.push(...node)
          else if (typeof node === 'object') next.push(...Object.values(node))
        } else if (v.startsWith('?(') && v.endsWith(')')) {
          const cond = v.slice(2, -1)
          if (Array.isArray(node)) {
            node.forEach((item) => {
              if (evalFilter(item, cond)) next.push(item)
            })
          }
        } else if (v.includes(':')) {
          if (Array.isArray(node)) {
            const [sStr, eStr] = v.split(':')
            const start = sStr ? Number(sStr) : 0
            const end = eStr ? Number(eStr) : node.length
            next.push(...node.slice(start, end))
          }
        } else if (/^-?\d+$/.test(v)) {
          if (Array.isArray(node)) {
            const idx = Number(v)
            const actual = idx < 0 ? node.length + idx : idx
            if (actual >= 0 && actual < node.length) next.push(node[actual])
          }
        } else {
          const key = v.replace(/^['"]|['"]$/g, '')
          if (typeof node === 'object' && key in node) next.push(node[key])
        }
      }
    }
    current = next
  }
  return current
}

const queryResult = computed(() => {
  const raw = jsonInput.value.trim()
  if (!raw) return { data: [] as any[], error: '' }
  try {
    const parsed = JSON.parse(raw)
    let res = queryJsonPath(parsed, expr.value)
    if (deduplicate.value) {
      const seen = new Set<string>()
      res = res.filter((item) => {
        const k = JSON.stringify(item)
        if (seen.has(k)) return false
        seen.add(k)
        return true
      })
    }
    return { data: res, error: '' }
  } catch (e: any) {
    return { data: [] as any[], error: e?.message || (isEn.value ? 'Parse or query failed' : '解析或查询失败') }
  }
})

const outputText = computed(() =>
  queryResult.value.error ? '' : JSON.stringify(queryResult.value.data, null, 2)
)

onMounted(() => {
  const incoming = consumeTransfer('/jsonpath')
  if (incoming?.text) {
    jsonInput.value = incoming.text
    ElMessage.success(isEn.value ? `Received JSON from “${incoming.from || 'upstream tool'}”` : `已接收来自「${incoming.from || '上游工具'}」的 JSON 数据`)
  }
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'JSONPath Evaluator' : info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <!-- 表达式输入栏 -->
      <div class="space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <el-input v-model="expr" :placeholder="isEn ? 'Enter JSONPath, e.g. $.store.books[*].title' : '输入 JSONPath，如 $.store.books[*].title'" class="flex-1 font-mono">
            <template #prepend>JSONPath</template>
          </el-input>
          <el-checkbox v-model="deduplicate" size="small">{{ isEn ? 'Deduplicate' : '结果去重' }}</el-checkbox>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 text-xs">
          <span class="text-gray-500">{{ isEn ? 'Examples:' : '常用示例：' }}</span>
          <el-button v-for="ex in EXAMPLES" :key="ex.path" size="small" @click="expr = ex.path">
            {{ ex.label }}
          </el-button>
        </div>
      </div>

      <el-alert v-if="queryResult.error" :title="queryResult.error" type="error" :closable="false" show-icon />

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Input JSON' : '输入 JSON' }}</span>
            <div class="flex gap-2">
              <el-button size="small" @click="jsonInput = SAMPLE_JSON">{{ isEn ? 'Load Sample' : '加载示例' }}</el-button>
              <el-button size="small" @click="jsonInput = ''">{{ isEn ? 'Clear' : '清空' }}</el-button>
            </div>
          </div>
          <el-input v-model="jsonInput" type="textarea" :rows="16" class="font-mono text-xs" />
        </div>

        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">
              {{ isEn ? `Matches (${queryResult.data.length})` : `匹配结果（共 ${queryResult.data.length} 条）` }}
            </span>
            <el-button size="small" type="primary" :disabled="!outputText" @click="copy(outputText)">
              {{ isEn ? 'Copy Result' : '复制结果' }}
            </el-button>
          </div>
          <el-input :model-value="outputText" type="textarea" :rows="16" readonly class="font-mono text-xs" />
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn ? 'Extract fields from nested JSON using JSONPath expressions. Supports property access, array indexing & slicing, wildcards [*], recursive descent ..key, filter predicates [?(@.price > 100)], deduplication, and one-click copy.' : '使用 JSONPath 表达式快速从复杂嵌套 JSON 中提取目标字段，支持属性访问、数组下标与切片、通配符 [*]、深度递归 ..key 以及条件过滤 [?(@.price > 100)]，支持去重与一键复制结果。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
