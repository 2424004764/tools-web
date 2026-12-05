<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '文本信息批量提取',
})

type ExtractType = 'url' | 'email' | 'phone' | 'ipv4' | 'number' | 'date' | 'custom'

const SAMPLE_TEXT = `2026-11-30 10:15:00 [INFO] 用户 Alice (alice@example.com, 13800138000) 从 192.168.1.105 访问了 https://tool.fologde.com/json
2026-11-30 10:18:22 [WARN] 客服邮箱 support@demo.cn，备用电话 18612345678，来源 IP 10.0.0.8，回调地址 http://api.example.com/v1/hook?id=42
2026-11-30 10:20:00 [INFO] 重复访问 https://tool.fologde.com/json 耗时 128.5ms，邮箱 alice@example.com`

const sourceText = ref(SAMPLE_TEXT)
const extractType = ref<ExtractType>('url')
const customRegex = ref('\\b[A-Z]{2,}\\b')
const deduplicate = ref(true)
const sortResult = ref(false)
const joinSeparator = ref('\n')

const presets = computed<{ value: ExtractType; label: string; regex: RegExp }[]>(() => [
  { value: 'url', label: isEn.value ? 'URLs' : 'URL 网址', regex: /https?:\/\/[^\s"'<>()（）\u4e00-\u9fa5]+/gi },
  { value: 'email', label: isEn.value ? 'Emails' : '电子邮箱', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g },
  { value: 'phone', label: isEn.value ? 'CN Mobile' : '中国手机号', regex: /(?<!\d)1[3-9]\d{9}(?!\d)/g },
  { value: 'ipv4', label: isEn.value ? 'IPv4 Address' : 'IPv4 地址', regex: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g },
  { value: 'date', label: isEn.value ? 'Date (YYYY-MM-DD)' : '日期 (YYYY-MM-DD)', regex: /\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/g },
  { value: 'number', label: isEn.value ? 'Numbers' : '数字/小数', regex: /-?\d+(?:\.\d+)?/g },
  { value: 'custom', label: isEn.value ? 'Custom Regex' : '自定义正则', regex: /.*/g },
])

const regexError = ref('')

const extractedList = computed(() => {
  const text = sourceText.value
  if (!text) {
    regexError.value = ''
    return []
  }

  let re: RegExp
  if (extractType.value === 'custom') {
    if (!customRegex.value.trim()) {
      regexError.value = ''
      return []
    }
    try {
      re = new RegExp(customRegex.value, 'g')
      regexError.value = ''
    } catch (e: any) {
      regexError.value = isEn.value ? `Regex syntax error: ${e?.message || e}` : `正则表达式语法错误：${e?.message || e}`
      return []
    }
  } else {
    regexError.value = ''
    re = presets.value.find((p) => p.value === extractType.value)!.regex
  }

  const matches = text.match(re) || []
  let list = matches.map((m) => m.trim()).filter(Boolean)
  if (deduplicate.value) list = Array.from(new Set(list))
  if (sortResult.value) list = [...list].sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true }))
  return list
})

const outputText = computed(() => extractedList.value.join(joinSeparator.value))

const downloadResult = () => {
  if (!outputText.value) return
  const blob = new Blob([outputText.value], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `extracted-${extractType.value}-${Date.now()}.txt`
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Batch Text Extractor' : '文本信息批量提取'" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <el-radio-group v-model="extractType" size="small">
          <el-radio-button v-for="p in presets" :key="p.value" :label="p.value">
            {{ p.label }}
          </el-radio-button>
        </el-radio-group>

        <div class="flex flex-wrap items-center gap-3 text-xs">
          <el-checkbox v-model="deduplicate" size="small">{{ isEn ? 'Deduplicate' : '自动去重' }}</el-checkbox>
          <el-checkbox v-model="sortResult" size="small">{{ isEn ? 'Sort' : '排序' }}</el-checkbox>
          <el-select v-model="joinSeparator" size="small" style="width: 115px">
            <el-option :label="isEn ? 'Newline' : '换行分隔'" :value="'\n'" />
            <el-option :label="isEn ? 'Comma' : '逗号分隔'" value=", " />
            <el-option :label="isEn ? 'Semicolon' : '分号分隔'" value="; " />
          </el-select>
        </div>
      </div>

      <div v-if="extractType === 'custom'" class="flex items-center gap-2">
        <span class="text-xs text-gray-500 whitespace-nowrap">{{ isEn ? 'Custom Regex:' : '自定义正则：' }}</span>
        <el-input v-model="customRegex" size="small" class="font-mono" :placeholder="isEn ? 'Enter regular expression (without leading/trailing slashes)' : '输入正则表达式（不含前后斜杠）'" />
      </div>
      <el-alert v-if="regexError" :title="regexError" type="error" :closable="false" show-icon />

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Source Text / Logs' : '原始文本 / 日志' }}</span>
            <div class="flex gap-2">
              <el-button size="small" @click="sourceText = SAMPLE_TEXT">{{ isEn ? 'Load Sample' : '加载示例' }}</el-button>
              <el-button size="small" @click="sourceText = ''">{{ isEn ? 'Clear' : '清空' }}</el-button>
            </div>
          </div>
          <el-input
            v-model="sourceText"
            type="textarea"
            :rows="15"
            :placeholder="isEn ? 'Paste any messy text, logs, or HTML source...' : '粘贴任意杂乱文本、日志或网页源码...'"
            class="font-mono text-sm"
          />
        </div>

        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">
              {{ isEn ? `Extracted Results (${extractedList.length} items)` : `提取结果（共 ${extractedList.length} 条）` }}
            </span>
            <div class="flex gap-2">
              <el-button size="small" type="primary" :disabled="!outputText" @click="copy(outputText)">
                {{ isEn ? 'Copy Result' : '复制结果' }}
              </el-button>
              <el-button size="small" :disabled="!outputText" @click="downloadResult">{{ isEn ? 'Export TXT' : '导出 TXT' }}</el-button>
            </div>
          </div>
          <el-input
            :model-value="outputText"
            type="textarea"
            :rows="15"
            readonly
            :placeholder="isEn ? 'Extracted items will appear here...' : '提取出的信息将显示在这里...'"
            class="font-mono text-sm"
          />
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Feature Description' : '功能说明'">
      <el-text>
        {{ isEn ? 'Batch extract URLs, email addresses, Chinese mobile numbers, IPv4 addresses, dates, numbers, or custom regex matches from messy logs, HTML source, or long documents. Supports auto-deduplication, sorting, and TXT export. Processed locally in your browser.' : '从杂乱日志、网页源码或长文档中一键批量提取 URL 链接、电子邮箱、中国手机号、IPv4 地址、日期、数字或自定义正则匹配内容，支持自动去重、排序与导出 TXT。纯前端本地处理。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
