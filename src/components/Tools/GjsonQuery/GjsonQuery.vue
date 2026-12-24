<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { consumeTransfer } from '@/utils/tool-transfer'
import { useLocale } from '@/i18n'
import { formatLineValue, queryGjson } from './gjson'

const { isEn } = useLocale()

const info = reactive({
  title: 'GJSON 在线查询',
})

const SAMPLE_JSON = JSON.stringify(
  {
    code: 0,
    data: {
      total: 4,
      users: [
        { id: 101, name: '张三', role: 'admin', score: 95, active: true, tags: ['go', 'vue'] },
        { id: 102, name: '李四', role: 'editor', score: 82, active: true, tags: ['ts', 'node'] },
        { id: 103, name: '王五', role: 'viewer', score: 68, active: false, tags: ['python'] },
        { id: 104, name: '赵六', role: 'editor', score: 91, active: true, tags: ['go', 'rust'] },
      ],
    },
  },
  null,
  2
)

const jsonInput = ref(SAMPLE_JSON)
const expr = ref('data.users.#.name')
const outputMode = ref<'lines' | 'json'>('lines')
const deduplicate = ref(false)
const skipEmpty = ref(true)

const EXAMPLES = computed(() => [
  { label: isEn.value ? 'All names' : '所有用户名', path: 'data.users.#.name' },
  { label: isEn.value ? 'Score > 80' : '分数 > 80 的姓名', path: 'data.users.#(score>80)#.name' },
  { label: isEn.value ? 'Active users' : '启用用户的 ID', path: 'data.users.#(active==true)#.id' },
  { label: isEn.value ? 'First editor' : '首个 editor', path: 'data.users.#(role=="editor").name' },
  { label: isEn.value ? 'Array length' : '数组长度', path: 'data.users.#' },
  { label: isEn.value ? 'Flatten tags' : '扁平化所有标签', path: 'data.users.#.tags|@flatten' },
  { label: isEn.value ? 'Reverse names' : '倒序姓名', path: 'data.users.#.name|@reverse' },
])

const queryState = computed(() => {
  const raw = jsonInput.value.trim()
  if (!raw) {
    return { exists: false, value: undefined as any, lines: [] as string[], error: '' }
  }
  try {
    const parsed = JSON.parse(raw)
    const res = queryGjson(parsed, expr.value)
    if (!res.exists) {
      return { exists: false, value: undefined, lines: [] as string[], error: '' }
    }

    let items: any[] = Array.isArray(res.value) ? res.value : [res.value]
    if (skipEmpty.value) {
      items = items.filter((v) => v !== null && v !== undefined && v !== '')
    }
    if (deduplicate.value) {
      const seen = new Set<string>()
      items = items.filter((v) => {
        const key = typeof v === 'object' ? JSON.stringify(v) : `${typeof v}:${String(v)}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
    }

    const lines = items.map(formatLineValue)
    return {
      exists: true,
      value: Array.isArray(res.value) ? items : items[0],
      lines,
      error: '',
    }
  } catch (e: any) {
    return {
      exists: false,
      value: undefined,
      lines: [] as string[],
      error: e?.message || (isEn.value ? 'JSON parse or query failed' : 'JSON 解析或查询失败'),
    }
  }
})

const outputText = computed(() => {
  if (queryState.value.error || !queryState.value.exists) return ''
  if (outputMode.value === 'lines') {
    return queryState.value.lines.join('\n')
  }
  return JSON.stringify(queryState.value.value, null, 2)
})

const matchCount = computed(() => {
  if (queryState.value.error || !queryState.value.exists) return 0
  return queryState.value.lines.length
})

function formatInputJson() {
  const raw = jsonInput.value.trim()
  if (!raw) return
  try {
    jsonInput.value = JSON.stringify(JSON.parse(raw), null, 2)
  } catch (e: any) {
    ElMessage.error(e?.message || (isEn.value ? 'Invalid JSON' : 'JSON 格式有误'))
  }
}

function downloadTxt() {
  if (!outputText.value) return
  const blob = new Blob([outputText.value], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = outputMode.value === 'lines' ? 'gjson-result.txt' : 'gjson-result.json'
  a.click()
  URL.revokeObjectURL(url)
}

onMounted(() => {
  const incoming = consumeTransfer('/gjson')
  if (incoming?.text) {
    jsonInput.value = incoming.text
    ElMessage.success(
      isEn.value
        ? `Received JSON from “${incoming.from || 'upstream tool'}”`
        : `已接收来自「${incoming.from || '上游工具'}」的 JSON 数据`
    )
  }
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'GJSON Query & Extractor' : info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <!-- 匹配规则输入栏 -->
      <div class="space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <el-input
            v-model="expr"
            :placeholder="isEn ? 'Enter GJSON path, e.g. data.users.#.name' : '输入 GJSON 匹配规则，如 data.users.#.name'"
            clearable
            class="flex-1 min-w-[240px] font-mono"
          >
            <template #prepend>GJSON</template>
          </el-input>

          <el-radio-group v-model="outputMode" size="small">
            <el-radio-button value="lines">{{ isEn ? 'One Per Line' : '一行一个' }}</el-radio-button>
            <el-radio-button value="json">JSON</el-radio-button>
          </el-radio-group>

          <el-checkbox v-model="deduplicate" size="small">{{ isEn ? 'Deduplicate' : '结果去重' }}</el-checkbox>
          <el-checkbox v-model="skipEmpty" size="small">{{ isEn ? 'Skip empty' : '忽略空值' }}</el-checkbox>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 text-xs">
          <span class="text-gray-500">{{ isEn ? 'Examples:' : '常用示例：' }}</span>
          <el-button v-for="ex in EXAMPLES" :key="ex.path" size="small" @click="expr = ex.path">
            {{ ex.label }}
          </el-button>
        </div>
      </div>

      <el-alert v-if="queryState.error" :title="queryState.error" type="error" :closable="false" show-icon />

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">
              {{ isEn ? 'Input JSON' : '输入 JSON' }}
            </span>
            <div class="flex gap-2">
              <el-button size="small" @click="formatInputJson">{{ isEn ? 'Format' : '格式化' }}</el-button>
              <el-button size="small" @click="jsonInput = SAMPLE_JSON">{{ isEn ? 'Load Sample' : '加载示例' }}</el-button>
              <el-button size="small" @click="jsonInput = ''">{{ isEn ? 'Clear' : '清空' }}</el-button>
            </div>
          </div>
          <el-input
            v-model="jsonInput"
            type="textarea"
            :rows="18"
            :placeholder="isEn ? 'Paste your JSON here...' : '在此粘贴 JSON 数据...'"
            class="font-mono text-xs"
          />
        </div>

        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">
              {{ isEn ? `Matches (${matchCount})` : `提取结果（共 ${matchCount} 条）` }}
            </span>
            <div class="flex gap-2">
              <el-button size="small" :disabled="!outputText" @click="downloadTxt">
                {{ isEn ? 'Download' : '导出' }}
              </el-button>
              <el-button size="small" type="primary" :disabled="!outputText" @click="copy(outputText)">
                {{ isEn ? 'Copy Result' : '复制结果' }}
              </el-button>
            </div>
          </div>
          <el-input
            :model-value="outputText"
            type="textarea"
            :rows="18"
            readonly
            :placeholder="isEn ? 'No matched result' : '暂无匹配结果'"
            class="font-mono text-xs"
          />
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'GJSON Syntax Guide' : 'GJSON 语法说明'">
      <div class="text-sm text-gray-600 dark:text-gray-300 space-y-2 leading-relaxed">
        <p>
          {{
            isEn
              ? 'Query and extract array fields from JSON using tidwall/gjson path syntax, outputting one value per line or formatted JSON.'
              : '使用 GJSON 路径语法从 JSON 中快速提取数组字段，默认按「一行一个」输出，方便直接复制到表格、脚本或批量处理工具中。'
          }}
        </p>
        <ul class="list-disc pl-5 space-y-1 font-mono text-xs">
          <li><code>users.#.name</code> — {{ isEn ? 'Extract name from every item in users array' : '提取 users 数组中每个对象的 name 字段' }}</li>
          <li><code>users.0.name</code> — {{ isEn ? 'Get the first item name' : '取第 1 个元素的 name' }}</li>
          <li><code>users.#</code> — {{ isEn ? 'Get array length' : '获取数组长度' }}</li>
          <li><code>users.#(score>80)#.name</code> — {{ isEn ? 'Filter all items matching condition (== != > >= < <= % !%)' : '筛选所有满足条件的元素并提取字段（支持 == != > >= < <= % !%）' }}</li>
          <li><code>users.#(role=="admin").name</code> — {{ isEn ? 'Match the first item only' : '只取第 1 条满足条件的元素' }}</li>
          <li><code>users.#.tags|@flatten</code> — {{ isEn ? 'Pipe & modifiers: @flatten, @reverse, @keys, @values, @join, @pretty, @ugly' : '管道与修饰符：支持 | 串联及 @flatten、@reverse、@keys、@values、@join、@pretty、@ugly' }}</li>
        </ul>
      </div>
    </ToolDetail>
  </div>
</template>
