<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { chat } from '@/components/Tools/AiTextToVideo/api'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: 'AI翻译',
  desc: '由AI大模型驱动，支持多语言互译，源语言可自动检测。'
})

const langNameMap: Record<string, string> = {
  zh: 'Chinese', en: 'English', ja: 'Japanese', ko: 'Korean',
  fr: 'French', de: 'German', es: 'Spanish', pt: 'Portuguese',
  it: 'Italian', ru: 'Russian', ar: 'Arabic', vi: 'Vietnamese',
  tr: 'Turkish', id: 'Indonesian', nl: 'Dutch', pl: 'Polish'
}
const langName = (code: string) => langNameMap[code] || code

const buildPrompt = () => {
  const src = sourceLang.value
  const tgt = targetLang.value
  const srcText = sourceText.value.trim()
  const lines: string[] = [
    'You are a professional translator.',
    src === 'auto'
      ? 'Auto-detect the source language.'
      : `The source language is ${langName(src)}.`,
    `Translate the following text into ${langName(tgt)}.`,
    'Rules: preserve meaning, tone & formatting (line breaks, markdown, code blocks, URLs);',
    'keep numbers/units; do not add explanations, examples, or notes.',
    'Only output the translated text and nothing else.',
    '---TEXT START---',
    srcText,
    '---TEXT END---'
  ]
  return lines.join('\n')
}

const sourceText = ref('')
const resultText = ref('')
const loading = ref(false)

type Lang = { label: string; value: string }
const langs = computed<Lang[]>(() => [
  { label: isEn.value ? 'Auto Detect' : '自动检测', value: 'auto' },
  { label: isEn.value ? 'Chinese' : '中文', value: 'zh' },
  { label: isEn.value ? 'English' : '英文', value: 'en' },
  { label: isEn.value ? 'Japanese' : '日文', value: 'ja' },
  { label: isEn.value ? 'Korean' : '韩文', value: 'ko' },
  { label: isEn.value ? 'French' : '法文', value: 'fr' },
  { label: isEn.value ? 'German' : '德文', value: 'de' },
  { label: isEn.value ? 'Spanish' : '西班牙文', value: 'es' },
  { label: isEn.value ? 'Portuguese' : '葡萄牙文', value: 'pt' },
  { label: isEn.value ? 'Italian' : '意大利文', value: 'it' },
  { label: isEn.value ? 'Russian' : '俄文', value: 'ru' },
  { label: isEn.value ? 'Arabic' : '阿拉伯文', value: 'ar' },
  { label: isEn.value ? 'Vietnamese' : '越南文', value: 'vi' },
  { label: isEn.value ? 'Turkish' : '土耳其文', value: 'tr' },
  { label: isEn.value ? 'Indonesian' : '印尼文', value: 'id' },
  { label: isEn.value ? 'Dutch' : '荷兰文', value: 'nl' },
  { label: isEn.value ? 'Polish' : '波兰文', value: 'pl' },
])

const sourceLang = ref<Lang['value']>('auto')
const targetLang = ref<Lang['value']>('zh')

const swap = () => {
  if (sourceLang.value === 'auto') return
  const s = sourceLang.value
  sourceLang.value = targetLang.value
  targetLang.value = s
  const t = sourceText.value
  sourceText.value = resultText.value
  resultText.value = t
}

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    alert(isEn.value ? 'Copied' : '已复制')
  } catch {
    alert(isEn.value ? 'Copy failed, please copy manually' : '复制失败，请手动复制')
  }
}

const translate = async () => {
  if (!sourceText.value.trim()) return
  if (targetLang.value === 'auto') {
    alert(isEn.value ? 'Target language cannot be Auto Detect' : '目标语言不能为自动检测')
    return
  }
  loading.value = true
  resultText.value = ''
  try {
    const prompt = buildPrompt()

    // Agnes 免费对话（走 /api/ai-proxy 通用代理）
    resultText.value = await chat('agnes/agnes-2.5-flash', [
      { role: 'user', content: prompt }
    ])
  } catch (e) {
    console.error(e)
    alert(isEn.value ? 'Translation failed, please try again later' : '翻译失败，请稍后重试')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />
    <div class="p-4 rounded-2xl bg-white">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="space-y-3">
          <div class="grid grid-cols-1 gap-2">
            <select v-model="sourceLang" class="w-full p-2 border rounded">
              <option v-for="l in langs" :key="l.value" :value="l.value">{{ l.label }}</option>
            </select>
          </div>
          <textarea
            v-model="sourceText"
            :placeholder="isEn ? 'Enter text to translate...' : '输入要翻译的文本...'"
            class="w-full p-3 border rounded min-h-[180px]"
          ></textarea>
          <div class="flex gap-2">
            <button @click="translate" :disabled="loading" class="px-4 py-2 rounded text-white"
              :class="loading ? 'bg-gray-400' : 'bg-blue-600 hover:bg-blue-700'">
              {{ loading ? (isEn ? 'Translating...' : '翻译中...') : (isEn ? 'Translate' : '开始翻译') }}
            </button>
            <button @click="swap" class="px-4 py-2 rounded border hover:bg-gray-50">{{ isEn ? 'Swap Languages & Text' : '交换语言与文本' }}</button>
            <button @click="copy(sourceText)" class="px-4 py-2 rounded border hover:bg-gray-50">{{ isEn ? 'Copy Source' : '复制原文' }}</button>
          </div>
        </div>
        <div class="space-y-3">
          <select v-model="targetLang" class="w-full p-2 border rounded">
            <option v-for="l in langs.filter(x=>x.value!=='auto')" :key="l.value" :value="l.value">{{ l.label }}</option>
          </select>
          <textarea
            v-model="resultText"
            readonly
            class="w-full p-3 border rounded min-h-[180px] bg-gray-50"
            :placeholder="isEn ? 'Translation result will appear here' : '翻译结果将显示在这里'"
          ></textarea>
          <div class="flex gap-2">
            <button @click="copy(resultText)" class="px-4 py-2 rounded border hover:bg-gray-50">{{ isEn ? 'Copy Translation' : '复制译文' }}</button>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>{{ isEn ? 'Powered by AI LLMs, supports multi-language translation with automatic source language detection.' : info.desc }}</el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
</style>
