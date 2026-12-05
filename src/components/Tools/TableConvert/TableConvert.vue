<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import * as XLSX from 'xlsx'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = computed(() => ({
  title: isEn.value ? 'Excel / CSV Format Converter' : 'Excel / CSV 多格式转换',
}))

type OutputFormat = 'markdown' | 'sql' | 'json' | 'html' | 'csv'

const SAMPLE_TSV = `id\tname\tdepartment\tsalary\tactive
101\t张三\t研发部\t18000\ttrue
102\t李四\t产品部\t16500\ttrue
103\t王五\t设计部\t15000\tfalse`

const rawInput = ref(SAMPLE_TSV)
const outputFormat = ref<OutputFormat>('markdown')
const mdAlign = ref<'left' | 'center' | 'right'>('left')
const sqlTableName = ref('my_table')
const hasHeader = ref(true)
const fileName = ref('')

const formatOptions = computed<{ value: OutputFormat; label: string; ext: string }[]>(() => [
  { value: 'markdown', label: isEn.value ? 'Markdown Table' : 'Markdown 表格', ext: 'md' },
  { value: 'sql', label: 'SQL INSERT', ext: 'sql' },
  { value: 'json', label: isEn.value ? 'JSON Array' : 'JSON 数组', ext: 'json' },
  { value: 'html', label: isEn.value ? 'HTML Table' : 'HTML 表格', ext: 'html' },
  { value: 'csv', label: isEn.value ? 'Standard CSV' : '标准 CSV', ext: 'csv' },
])

// 解析粘贴的 TSV / CSV / Markdown 表格为二维数组
function parseTableText(text: string): string[][] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0)
  if (!lines.length) return []

  // 判断是否为 Markdown 表格
  if (lines[0].trim().startsWith('|') && lines[0].trim().endsWith('|')) {
    return lines
      .filter((l) => !/^\|[\s:-]+(\|[\s:-]+)*\|?$/.test(l.trim()))
      .map((l) =>
        l
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim())
      )
  }

  // 自动检测分隔符：优先制表符（从 Excel 复制默认是 Tab）
  const firstLine = lines[0]
  const sep = firstLine.includes('\t') ? '\t' : ','

  if (sep === '\t') {
    return lines.map((l) => l.split('\t').map((c) => c.trim()))
  }

  // RFC 4180 CSV 解析：直接扫描原文以保留引号内的换行符
  const result: string[][] = []
  let row: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cur += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(cur.trim())
      cur = ''
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cur.trim())
      if (row.some((c) => c.length > 0)) {
        result.push(row)
      }
      row = []
      cur = ''
    } else {
      cur += ch
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur.trim())
    if (row.some((c) => c.length > 0)) {
      result.push(row)
    }
  }
  return result
}

const rows = computed(() => {
  const parsed = parseTableText(rawInput.value)
  if (!parsed.length) return []
  const maxCols = Math.max(...parsed.map((r) => r.length))
  return parsed.map((r) => {
    const copyRow = [...r]
    while (copyRow.length < maxCols) copyRow.push('')
    return copyRow
  })
})

const headers = computed(() => {
  if (!rows.value.length) return []
  if (hasHeader.value) return rows.value[0]
  return rows.value[0].map((_, idx) => `col_${idx + 1}`)
})

const dataRows = computed(() => {
  if (!rows.value.length) return []
  return hasHeader.value ? rows.value.slice(1) : rows.value
})

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const outputText = computed(() => {
  if (!rows.value.length) return ''
  const hdrs = headers.value
  const body = dataRows.value

  switch (outputFormat.value) {
    case 'markdown': {
      const alignToken =
        mdAlign.value === 'center' ? ':---:' : mdAlign.value === 'right' ? '---:' : ':---'
      const esc = (s: string) => s.replace(/\|/g, '\\|')
      const headLine = `| ${hdrs.map(esc).join(' | ')} |`
      const sepLine = `| ${hdrs.map(() => alignToken).join(' | ')} |`
      const bodyLines = body.map((r) => `| ${r.map(esc).join(' | ')} |`)
      return [headLine, sepLine, ...bodyLines].join('\n')
    }
    case 'sql': {
      const tbl = sqlTableName.value.trim() || 'my_table'
      const cols = hdrs.map((h) => `\`${h.replace(/`/g, '')}\``).join(', ')
      const sqlVal = (v: string) => {
        if (v === '' || v.toLowerCase() === 'null') return 'NULL'
        if (/^-?\d+(\.\d+)?$/.test(v)) return v
        if (v.toLowerCase() === 'true' || v.toLowerCase() === 'false') return v.toUpperCase()
        return `'${v.replace(/'/g, "''")}'`
      }
      return body
        .map((r) => `INSERT INTO \`${tbl}\` (${cols}) VALUES (${r.map(sqlVal).join(', ')});`)
        .join('\n')
    }
    case 'json': {
      const list = body.map((r) => {
        const obj: Record<string, unknown> = {}
        hdrs.forEach((h, i) => {
          const val = r[i] ?? ''
          if (/^-?\d+(\.\d+)?$/.test(val)) obj[h] = Number(val)
          else if (val === 'true') obj[h] = true
          else if (val === 'false') obj[h] = false
          else obj[h] = val
        })
        return obj
      })
      return JSON.stringify(list, null, 2)
    }
    case 'html': {
      const ths = hdrs.map((h) => `      <th>${escapeHtml(h)}</th>`).join('\n')
      const trs = body
        .map(
          (r) =>
            `    <tr>\n${r.map((c) => `      <td>${escapeHtml(c)}</td>`).join('\n')}\n    </tr>`
        )
        .join('\n')
      return `<table>\n  <thead>\n    <tr>\n${ths}\n    </tr>\n  </thead>\n  <tbody>\n${trs}\n  </tbody>\n</table>`
    }
    case 'csv': {
      const csvCell = (s: string) =>
        /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
      return [hdrs, ...body].map((r) => r.map(csvCell).join(',')).join('\n')
    }
  }
})

const handleFileUpload = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  try {
    const buf = await file.arrayBuffer()
    const wb = XLSX.read(buf, { type: 'array' })
    const sheet = wb.Sheets[wb.SheetNames[0]]
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' })
    rawInput.value = aoa
      .map((row) => (row as unknown[]).map((c) => String(c ?? '')).join('\t'))
      .join('\n')
    fileName.value = file.name
    ElMessage.success(isEn.value ? `Imported ${file.name} (${aoa.length} rows)` : `已导入 ${file.name}（${aoa.length} 行）`)
  } catch (err: any) {
    ElMessage.error(isEn.value ? `Failed to parse file: ${err?.message || err}` : `解析文件失败：${err?.message || err}`)
  }
}

const copyOutput = () => {
  if (!outputText.value) return
  copy(outputText.value)
}

const downloadOutput = () => {
  if (!outputText.value) return
  const ext = formatOptions.value.find((f) => f.value === outputFormat.value)?.ext || 'txt'
  const blob = new Blob([outputText.value], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `table-converted.${ext}`
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <label class="el-button el-button--primary el-button--small cursor-pointer">
            {{ isEn ? 'Upload Excel / CSV' : '上传 Excel / CSV' }}
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.tsv"
              class="hidden"
              @change="handleFileUpload"
            />
          </label>
          <el-checkbox v-model="hasHeader" size="small">{{ isEn ? 'First row as header' : '首行为表头' }}</el-checkbox>
          <span v-if="fileName" class="text-xs text-gray-500">{{ isEn ? 'File:' : '当前文件：' }} {{ fileName }}</span>
        </div>

        <el-radio-group v-model="outputFormat" size="small">
          <el-radio-button v-for="opt in formatOptions" :key="opt.value" :label="opt.value">
            {{ opt.label }}
          </el-radio-button>
        </el-radio-group>
      </div>

      <!-- 特定格式配置 -->
      <div class="flex flex-wrap items-center gap-4 text-sm">
        <div v-if="outputFormat === 'markdown'" class="flex items-center gap-2">
          <span class="text-gray-500">{{ isEn ? 'Alignment:' : '对齐方式：' }}</span>
          <el-radio-group v-model="mdAlign" size="small">
            <el-radio-button label="left">{{ isEn ? 'Left' : '左对齐' }}</el-radio-button>
            <el-radio-button label="center">{{ isEn ? 'Center' : '居中' }}</el-radio-button>
            <el-radio-button label="right">{{ isEn ? 'Right' : '右对齐' }}</el-radio-button>
          </el-radio-group>
        </div>
        <div v-if="outputFormat === 'sql'" class="flex items-center gap-2">
          <span class="text-gray-500">{{ isEn ? 'Table Name:' : '目标表名：' }}</span>
          <el-input v-model="sqlTableName" size="small" style="width: 160px" />
        </div>
        <span class="text-xs text-gray-400">
          {{ isEn ? `Detected ${headers.length} columns × ${dataRows.length} rows` : `已识别 ${headers.length} 列 × ${dataRows.length} 条数据` }}
        </span>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">
              {{ isEn ? 'Paste Table Data (Excel copy, CSV, TSV, Markdown table)' : '粘贴表格数据（支持直接从 Excel 复制、CSV、TSV、Markdown 表格）' }}
            </span>
            <div class="flex gap-2">
              <el-button size="small" @click="rawInput = SAMPLE_TSV">{{ isEn ? 'Sample' : '示例' }}</el-button>
              <el-button size="small" @click="rawInput = ''">{{ isEn ? 'Clear' : '清空' }}</el-button>
            </div>
          </div>
          <el-input
            v-model="rawInput"
            type="textarea"
            :rows="15"
            :placeholder="isEn ? 'Paste directly from Excel, or upload a .xlsx/.csv file...' : '直接从 Excel 复制粘贴，或上传 .xlsx/.csv 文件...'"
            class="font-mono text-sm"
          />
        </div>

        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Converted Result' : '转换结果' }}</span>
            <div class="flex gap-2">
              <el-button size="small" type="primary" :disabled="!outputText" @click="copyOutput">
                {{ isEn ? 'Copy' : '复制结果' }}
              </el-button>
              <el-button size="small" :disabled="!outputText" @click="downloadOutput">
                {{ isEn ? 'Download' : '下载文件' }}
              </el-button>
            </div>
          </div>
          <el-input
            :model-value="outputText"
            type="textarea"
            :rows="15"
            readonly
            class="font-mono text-sm"
          />
        </div>
      </div>

      <!-- 实时表格预览 -->
      <div v-if="rows.length" class="space-y-2">
        <div class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Data Preview (first 20 rows)' : '数据预览（前 20 行）' }}</div>
        <div class="overflow-x-auto border border-gray-200 dark:border-slate-700 rounded-xl">
          <table class="w-full text-xs text-left border-collapse">
            <thead class="bg-gray-50 dark:bg-slate-800">
              <tr>
                <th
                  v-for="(h, i) in headers"
                  :key="i"
                  class="px-3 py-2 border-b border-gray-200 dark:border-slate-700 font-semibold"
                >
                  {{ h }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(r, ri) in dataRows.slice(0, 20)"
                :key="ri"
                class="border-b border-gray-100 dark:border-slate-800 last:border-b-0"
              >
                <td v-for="(c, ci) in r" :key="ci" class="px-3 py-1.5">{{ c }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{
          isEn
            ? 'Upload Excel (.xlsx/.xls) and CSV/TSV files or paste directly from Excel, WPS, or Lark Sheets to convert into Markdown tables, SQL INSERT statements, JSON arrays, HTML tables, or standard CSV. Runs locally in your browser to protect data privacy.'
            : '支持上传 Excel（.xlsx/.xls）和 CSV/TSV 文件，或直接从 Excel / WPS / 飞书表格复制粘贴，一键转换为 Markdown 表格、SQL INSERT 语句、JSON 数组、HTML 表格或标准 CSV。纯前端本地解析，保护数据隐私。'
        }}
      </el-text>
    </ToolDetail>
  </div>
</template>
