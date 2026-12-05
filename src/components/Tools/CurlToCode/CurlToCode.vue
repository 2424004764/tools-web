<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: 'cURL 转代码',
})

type CodeLang = 'fetch' | 'axios' | 'python' | 'go' | 'php'

interface ParsedCurl {
  method: string
  url: string
  headers: Record<string, string>
  data: string | null
  isJson: boolean
  basicAuth: string | null
  formFields: Array<{ key: string; value: string }>
}

const SAMPLES: Record<string, string> = {
  postJson: `curl 'https://api.example.com/v1/users' \\
  -X POST \\
  -H 'Content-Type: application/json' \\
  -H 'Authorization: Bearer sk-demo-token-123' \\
  --data-raw '{"name":"Alice","role":"admin","active":true}'`,
  getQuery: `curl -G 'https://api.example.com/v1/search?q=vue3&page=1' \\
  -H 'Accept: application/json' \\
  -H 'X-Request-Id: req-2026'`,
  formPost: `curl -X POST 'https://api.example.com/v1/upload' \\
  -u 'admin:secret123' \\
  -F 'title=年度报告' \\
  -F 'category=finance'`,
}

const curlInput = ref(SAMPLES.postJson)
const targetLang = ref<CodeLang>('fetch')

const langOptions: { value: CodeLang; label: string }[] = [
  { value: 'fetch', label: 'JS Fetch' },
  { value: 'axios', label: 'JS Axios' },
  { value: 'python', label: 'Python Requests' },
  { value: 'go', label: 'Go net/http' },
  { value: 'php', label: 'PHP cURL' },
]

// 将 shell 命令行按引号和转义拆分成 token
function tokenizeShell(input: string): string[] {
  // 处理续行符 \ + 换行
  const normalized = input.replace(/\\\r?\n/g, ' ').trim()
  const tokens: string[] = []
  let current = ''
  let inSingle = false
  let inDouble = false
  let escaped = false

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]
    if (escaped) {
      current += ch
      escaped = false
      continue
    }
    if (ch === '\\' && !inSingle) {
      escaped = true
      continue
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle
      continue
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble
      continue
    }
    if (/\s/.test(ch) && !inSingle && !inDouble) {
      if (current.length > 0) {
        tokens.push(current)
        current = ''
      }
      continue
    }
    current += ch
  }
  if (current.length > 0) tokens.push(current)
  return tokens
}

function parseCurl(raw: string): { parsed: ParsedCurl | null; error: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { parsed: null, error: '' }

  const tokens = tokenizeShell(trimmed)
  if (tokens.length === 0) return { parsed: null, error: '' }

  let idx = 0
  if (tokens[0].toLowerCase() === 'curl') idx = 1

  let method = ''
  let url = ''
  const headers: Record<string, string> = {}
  const dataParts: string[] = []
  const formFields: Array<{ key: string; value: string }> = []
  let basicAuth: string | null = null
  let forceGet = false

  while (idx < tokens.length) {
    const t = tokens[idx]
    if (t === '-X' || t === '--request') {
      method = (tokens[++idx] || 'GET').toUpperCase()
    } else if (t === '-H' || t === '--header') {
      const h = tokens[++idx] || ''
      const colon = h.indexOf(':')
      if (colon > 0) {
        headers[h.slice(0, colon).trim()] = h.slice(colon + 1).trim()
      }
    } else if (
      t === '-d' ||
      t === '--data' ||
      t === '--data-raw' ||
      t === '--data-binary' ||
      t === '--data-urlencode'
    ) {
      dataParts.push(tokens[++idx] || '')
    } else if (t === '--json') {
      dataParts.push(tokens[++idx] || '')
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/json'
      if (!headers['Accept']) headers['Accept'] = 'application/json'
    } else if (t === '-F' || t === '--form') {
      const f = tokens[++idx] || ''
      const eq = f.indexOf('=')
      if (eq > 0) {
        formFields.push({ key: f.slice(0, eq), value: f.slice(eq + 1) })
      }
    } else if (t === '-u' || t === '--user') {
      basicAuth = tokens[++idx] || null
    } else if (t === '-b' || t === '--cookie') {
      headers['Cookie'] = tokens[++idx] || ''
    } else if (t === '-A' || t === '--user-agent') {
      headers['User-Agent'] = tokens[++idx] || ''
    } else if (t === '-e' || t === '--referer') {
      headers['Referer'] = tokens[++idx] || ''
    } else if (t === '-I' || t === '--head') {
      method = 'HEAD'
    } else if (t === '-G' || t === '--get') {
      forceGet = true
    } else if (t === '--url') {
      url = tokens[++idx] || ''
    } else if (t.startsWith('-')) {
      // 忽略其他常见无参标志，如 -k -L -s -v --compressed
    } else if (!url) {
      url = t
    }
    idx++
  }

  if (!url) {
    return { parsed: null, error: isEn.value ? 'No request URL detected. Please check the cURL format.' : '未在命令中识别到请求 URL，请检查 cURL 格式。' }
  }

  let data: string | null = dataParts.length > 0 ? dataParts.join('&') : null
  if (forceGet) {
    method = 'GET'
    if (data) {
      url += (url.includes('?') ? '&' : '?') + data
      data = null
    }
  }
  if (!method) {
    method = data !== null || formFields.length > 0 ? 'POST' : 'GET'
  }

  const ct = Object.entries(headers).find(([k]) => k.toLowerCase() === 'content-type')?.[1] || ''
  let isJson = ct.toLowerCase().includes('application/json')
  if (!isJson && data) {
    try {
      const parsedJson = JSON.parse(data)
      if (typeof parsedJson === 'object' && parsedJson !== null) isJson = true
    } catch {
      // not json
    }
  }

  return {
    parsed: { method, url, headers, data, isJson, basicAuth, formFields },
    error: '',
  }
}

function genFetch(p: ParsedCurl): string {
  const headers: Record<string, string> = { ...p.headers }
  if (p.basicAuth) {
    headers['Authorization'] = `Basic ${btoa(p.basicAuth)}`
  }

  const lines: string[] = []
  if (p.formFields.length > 0) {
    lines.push('const formData = new FormData();')
    p.formFields.forEach((f) => {
      lines.push(`formData.append(${JSON.stringify(f.key)}, ${JSON.stringify(f.value)});`)
    })
    lines.push('')
  }

  const opts: string[] = []
  if (p.method !== 'GET') opts.push(`  method: ${JSON.stringify(p.method)},`)
  if (Object.keys(headers).length > 0) {
    opts.push(
      `  headers: ${JSON.stringify(headers, null, 2).replace(/\n/g, '\n  ')},`
    )
  }
  if (p.formFields.length > 0) {
    opts.push('  body: formData,')
  } else if (p.data !== null) {
    if (p.isJson) {
      try {
        const pretty = JSON.stringify(JSON.parse(p.data), null, 2).replace(/\n/g, '\n  ')
        opts.push(`  body: JSON.stringify(${pretty}),`)
      } catch {
        opts.push(`  body: ${JSON.stringify(p.data)},`)
      }
    } else {
      opts.push(`  body: ${JSON.stringify(p.data)},`)
    }
  }

  const initBlock = opts.length > 0 ? `, {\n${opts.join('\n')}\n}` : ''
  lines.push(`const response = await fetch(${JSON.stringify(p.url)}${initBlock});`)
  lines.push('const result = await response.json();')
  lines.push('console.log(result);')
  return lines.join('\n')
}

function genAxios(p: ParsedCurl): string {
  const lines: string[] = ["import axios from 'axios';", '']
  const headers: Record<string, string> = { ...p.headers }
  if (p.basicAuth) {
    headers['Authorization'] = `Basic ${btoa(p.basicAuth)}`
  }

  if (p.formFields.length > 0) {
    lines.push('const formData = new FormData();')
    p.formFields.forEach((f) => {
      lines.push(`formData.append(${JSON.stringify(f.key)}, ${JSON.stringify(f.value)});`)
    })
    lines.push('')
  }

  const cfg: string[] = [
    `  method: ${JSON.stringify(p.method.toLowerCase())},`,
    `  url: ${JSON.stringify(p.url)},`,
  ]
  if (Object.keys(headers).length > 0) {
    cfg.push(`  headers: ${JSON.stringify(headers, null, 2).replace(/\n/g, '\n  ')},`)
  }
  if (p.formFields.length > 0) {
    cfg.push('  data: formData,')
  } else if (p.data !== null) {
    if (p.isJson) {
      try {
        const pretty = JSON.stringify(JSON.parse(p.data), null, 2).replace(/\n/g, '\n  ')
        cfg.push(`  data: ${pretty},`)
      } catch {
        cfg.push(`  data: ${JSON.stringify(p.data)},`)
      }
    } else {
      cfg.push(`  data: ${JSON.stringify(p.data)},`)
    }
  }

  lines.push(`const { data } = await axios({\n${cfg.join('\n')}\n});`)
  lines.push('console.log(data);')
  return lines.join('\n')
}

function toPythonLiteral(val: unknown, indent = 0): string {
  if (val === null) return 'None'
  if (typeof val === 'boolean') return val ? 'True' : 'False'
  if (typeof val === 'number') return String(val)
  if (typeof val === 'string') return JSON.stringify(val)
  const pad = ' '.repeat(indent)
  const innerPad = ' '.repeat(indent + 4)
  if (Array.isArray(val)) {
    if (val.length === 0) return '[]'
    return `[\n${val.map((item) => `${innerPad}${toPythonLiteral(item, indent + 4)}`).join(',\n')}\n${pad}]`
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>)
    if (entries.length === 0) return '{}'
    return `{\n${entries.map(([k, v]) => `${innerPad}${JSON.stringify(k)}: ${toPythonLiteral(v, indent + 4)}`).join(',\n')}\n${pad}}`
  }
  return JSON.stringify(val)
}

function genPython(p: ParsedCurl): string {
  const lines: string[] = ['import requests', '']
  lines.push(`url = ${JSON.stringify(p.url)}`)

  if (Object.keys(p.headers).length > 0) {
    lines.push(`headers = ${JSON.stringify(p.headers, null, 4)}`)
  }
  if (p.formFields.length > 0) {
    const obj: Record<string, string> = {}
    p.formFields.forEach((f) => (obj[f.key] = f.value))
    lines.push(`data = ${JSON.stringify(obj, null, 4)}`)
  } else if (p.data !== null) {
    if (p.isJson) {
      try {
        const pyJson = toPythonLiteral(JSON.parse(p.data))
        lines.push(`payload = ${pyJson}`)
      } catch {
        lines.push(`payload = ${JSON.stringify(p.data)}`)
      }
    } else {
      lines.push(`payload = ${JSON.stringify(p.data)}`)
    }
  }

  const args: string[] = [JSON.stringify(p.method), 'url']
  if (Object.keys(p.headers).length > 0) args.push('headers=headers')
  if (p.basicAuth) {
    const [u, pw = ''] = p.basicAuth.split(':')
    args.push(`auth=(${JSON.stringify(u)}, ${JSON.stringify(pw)})`)
  }
  if (p.formFields.length > 0) {
    args.push('data=data')
  } else if (p.data !== null) {
    args.push(p.isJson ? 'json=payload' : 'data=payload')
  }

  lines.push('')
  lines.push(`response = requests.request(${args.join(', ')})`)
  lines.push('print(response.status_code, response.text)')
  return lines.join('\n')
}

function genGo(p: ParsedCurl): string {
  const hasForm = p.formFields.length > 0
  const hasBody = !hasForm && p.data !== null
  const lines: string[] = [
    'package main',
    '',
    'import (',
    ...(hasForm ? ['\t"bytes"'] : []),
    '\t"fmt"',
    '\t"io"',
    ...(hasForm ? ['\t"mime/multipart"'] : []),
    '\t"net/http"',
    ...(hasBody ? ['\t"strings"'] : []),
    ')',
    '',
    'func main() {',
  ]
  if (hasForm) {
    lines.push('\tvar buf bytes.Buffer')
    lines.push('\twriter := multipart.NewWriter(&buf)')
    for (const f of p.formFields) {
      lines.push(`\t_ = writer.WriteField(${JSON.stringify(f.key)}, ${JSON.stringify(f.value)})`)
    }
    lines.push('\twriter.Close()')
    lines.push(`\treq, err := http.NewRequest(${JSON.stringify(p.method)}, ${JSON.stringify(p.url)}, &buf)`)
  } else if (hasBody) {
    lines.push(`\tbody := strings.NewReader(${JSON.stringify(p.data)})`)
    lines.push(`\treq, err := http.NewRequest(${JSON.stringify(p.method)}, ${JSON.stringify(p.url)}, body)`)
  } else {
    lines.push(`\treq, err := http.NewRequest(${JSON.stringify(p.method)}, ${JSON.stringify(p.url)}, nil)`)
  }
  lines.push('\tif err != nil {\n\t\tpanic(err)\n\t}')
  if (hasForm) {
    lines.push('\treq.Header.Set("Content-Type", writer.FormDataContentType())')
  }

  for (const [k, v] of Object.entries(p.headers)) {
    lines.push(`\treq.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`)
  }
  if (p.basicAuth) {
    const [u, pw = ''] = p.basicAuth.split(':')
    lines.push(`\treq.SetBasicAuth(${JSON.stringify(u)}, ${JSON.stringify(pw)})`)
  }

  lines.push(
    '\tresp, err := http.DefaultClient.Do(req)',
    '\tif err != nil {\n\t\tpanic(err)\n\t}',
    '\tdefer resp.Body.Close()',
    '\trespBody, _ := io.ReadAll(resp.Body)',
    '\tfmt.Println(string(respBody))',
    '}'
  )
  return lines.join('\n')
}

function genPhp(p: ParsedCurl): string {
  const lines: string[] = [
    '<?php',
    '$ch = curl_init();',
    `curl_setopt($ch, CURLOPT_URL, ${JSON.stringify(p.url)});`,
    'curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);',
    `curl_setopt($ch, CURLOPT_CUSTOMREQUEST, ${JSON.stringify(p.method)});`,
  ]
  if (Object.keys(p.headers).length > 0) {
    const hdrs = Object.entries(p.headers).map(([k, v]) => `    ${JSON.stringify(`${k}: ${v}`)}`)
    lines.push(`curl_setopt($ch, CURLOPT_HTTPHEADER, [\n${hdrs.join(',\n')}\n]);`)
  }
  if (p.basicAuth) {
    lines.push(`curl_setopt($ch, CURLOPT_USERPWD, ${JSON.stringify(p.basicAuth)});`)
  }
  if (p.data !== null) {
    lines.push(`curl_setopt($ch, CURLOPT_POSTFIELDS, ${JSON.stringify(p.data)});`)
  } else if (p.formFields.length > 0) {
    const items = p.formFields.map((f) => `    ${JSON.stringify(f.key)} => ${JSON.stringify(f.value)}`)
    lines.push(`curl_setopt($ch, CURLOPT_POSTFIELDS, [\n${items.join(',\n')}\n]);`)
  }
  lines.push(
    '$response = curl_exec($ch);',
    'curl_close($ch);',
    'echo $response;'
  )
  return lines.join('\n')
}

const parseResult = computed(() => parseCurl(curlInput.value))

const outputCode = computed(() => {
  const p = parseResult.value.parsed
  if (!p) return ''
  switch (targetLang.value) {
    case 'fetch':
      return genFetch(p)
    case 'axios':
      return genAxios(p)
    case 'python':
      return genPython(p)
    case 'go':
      return genGo(p)
    case 'php':
      return genPhp(p)
  }
})

const copyCode = () => {
  if (!outputCode.value) return
  copy(outputCode.value)
}

const loadSample = (key: keyof typeof SAMPLES) => {
  curlInput.value = SAMPLES[key]
  ElMessage.success(isEn.value ? 'Sample cURL loaded' : '已加载示例 cURL')
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <el-radio-group v-model="targetLang" size="small">
          <el-radio-button v-for="l in langOptions" :key="l.value" :label="l.value">
            {{ l.label }}
          </el-radio-button>
        </el-radio-group>

        <div class="flex flex-wrap gap-2">
          <el-button size="small" @click="loadSample('postJson')">{{ isEn ? 'Sample: POST JSON' : '示例：POST JSON' }}</el-button>
          <el-button size="small" @click="loadSample('getQuery')">{{ isEn ? 'Sample: GET Query' : '示例：GET 查询' }}</el-button>
          <el-button size="small" @click="loadSample('formPost')">{{ isEn ? 'Sample: Form + Auth' : '示例：表单 + Auth' }}</el-button>
          <el-button size="small" @click="curlInput = ''">{{ isEn ? 'Clear' : '清空' }}</el-button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="flex flex-col gap-2">
          <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Input cURL Command' : '输入 cURL 命令' }}</span>
          <el-input
            v-model="curlInput"
            type="textarea"
            :rows="15"
            :placeholder="isEn ? 'Paste a cURL command copied from browser DevTools...' : '粘贴浏览器 DevTools 复制的 cURL 命令...'"
            class="font-mono text-sm"
          />
          <el-alert
            v-if="parseResult.error"
            :title="parseResult.error"
            type="error"
            :closable="false"
            show-icon
          />
          <!-- 解析摘要 -->
          <div
            v-if="parseResult.parsed"
            class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800 text-xs space-y-1.5"
          >
            <div class="flex items-center gap-2">
              <el-tag size="small" type="success">{{ parseResult.parsed.method }}</el-tag>
              <span class="font-mono break-all text-gray-700 dark:text-gray-200">
                {{ parseResult.parsed.url }}
              </span>
            </div>
            <div class="text-gray-500 dark:text-gray-400">
              {{ isEn ? `Headers: ${Object.keys(parseResult.parsed.headers).length}` : `Headers: ${Object.keys(parseResult.parsed.headers).length} 个` }}
              <span v-if="parseResult.parsed.basicAuth">{{ isEn ? ' · Basic Auth' : ' · 含 Basic Auth' }}</span>
              <span v-if="parseResult.parsed.formFields.length">
                {{ isEn ? ` · Form fields: ${parseResult.parsed.formFields.length}` : ` · 表单字段 ${parseResult.parsed.formFields.length} 个` }}
              </span>
              <span v-else-if="parseResult.parsed.data">
                · Body {{ parseResult.parsed.isJson ? '(JSON)' : '(Raw)' }}
              </span>
            </div>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Generated Code' : '生成代码' }}</span>
            <el-button size="small" type="primary" :disabled="!outputCode" @click="copyCode">
              {{ isEn ? 'Copy Code' : '复制代码' }}
            </el-button>
          </div>
          <el-input
            :model-value="outputCode"
            type="textarea"
            :rows="18"
            readonly
            :placeholder="isEn ? 'Converted code will appear here...' : '转换后的代码将显示在这里...'"
            class="font-mono text-sm"
          />
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn
          ? 'Convert cURL commands from browser DevTools or terminal into JavaScript Fetch, Axios, Python Requests, Go net/http, and PHP cURL. Parses headers, JSON/form bodies, cookies, and Basic Auth locally in your browser.'
          : '支持将浏览器 DevTools（Copy as cURL）或终端中的 cURL 命令快速转换为 JavaScript Fetch、Axios、Python Requests、Go net/http 与 PHP cURL 代码，支持解析请求头、JSON/表单 Body、Cookie 与 Basic Auth。纯前端本地解析，不发送任何网络请求。'
        }}
      </el-text>
    </ToolDetail>
  </div>
</template>
