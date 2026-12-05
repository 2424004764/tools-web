<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const info = computed(() => ({
  title: isEn.value ? 'Zero-Width Blind Watermark' : '零宽字符盲水印',
}))

// 零宽字符编码映射：0 -> \u200B, 1 -> \u200C, 边界标记 -> \u200D
const ZERO = '\u200B'
const ONE = '\u200C'
const BOUNDARY = '\u200D'
const ZW_REGEX = /[\u200B\u200C\u200D\uFEFF]/g

const coverText = ref('这是一段看起来完全普通的公告文案，欢迎转发分享给你的朋友。')
const secretText = ref('UID:10086-2026')
const encodedOutput = ref('')
const decodeInput = ref('')

function encodeZeroWidth(secret: string): string {
  const bytes = new TextEncoder().encode(secret)
  let bits = ''
  for (const b of bytes) {
    bits += b.toString(2).padStart(8, '0')
  }
  const encoded = bits.replace(/0/g, ZERO).replace(/1/g, ONE)
  return BOUNDARY + encoded + BOUNDARY
}

function decodeZeroWidth(text: string): string {
  const start = text.indexOf(BOUNDARY)
  if (start === -1) return ''
  const end = text.indexOf(BOUNDARY, start + 1)
  if (end === -1) return ''
  const body = text.slice(start + 1, end)
  let bits = ''
  for (const ch of body) {
    if (ch === ZERO) bits += '0'
    else if (ch === ONE) bits += '1'
  }
  if (bits.length < 8) return ''
  const bytes: number[] = []
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2))
  }
  try {
    return new TextDecoder().decode(new Uint8Array(bytes))
  } catch {
    return ''
  }
}

const doEncode = () => {
  if (!coverText.value) {
    ElMessage.warning(isEn.value ? 'Please enter visible cover text' : '请输入可见载体文本')
    return
  }
  if (!secretText.value) {
    ElMessage.warning(isEn.value ? 'Please enter secret watermark text' : '请输入要隐藏的水印信息')
    return
  }
  const cleanCover = coverText.value.replace(ZW_REGEX, '')
  const hidden = encodeZeroWidth(secretText.value)
  // 插入到第一个字符之后，防止首尾 trim 时被吞掉
  const pos = cleanCover.length > 1 ? 1 : cleanCover.length
  encodedOutput.value = cleanCover.slice(0, pos) + hidden + cleanCover.slice(pos)
  decodeInput.value = encodedOutput.value
  ElMessage.success(isEn.value ? 'Generated text with invisible blind watermark' : '已生成含不可见盲水印的文本')
}

const encodedZeroWidthCount = computed(() => (encodedOutput.value.match(ZW_REGEX) || []).length)
const decodedSecret = computed(() => decodeZeroWidth(decodeInput.value))
const hiddenCount = computed(() => (decodeInput.value.match(ZW_REGEX) || []).length)
const cleanedText = computed(() => decodeInput.value.replace(ZW_REGEX, ''))

const copyEncoded = () => {
  if (!encodedOutput.value) return
  copy(encodedOutput.value)
}

const copyCleaned = () => {
  if (!cleanedText.value) return
  copy(cleanedText.value)
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-5">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <!-- 嵌入盲水印 -->
        <div class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-3">
          <div class="text-sm font-semibold text-gray-800 dark:text-gray-100">{{ isEn ? '1. Embed Invisible Watermark' : '1. 嵌入隐藏盲水印' }}</div>
          <div class="space-y-1">
            <span class="text-xs text-gray-500">{{ isEn ? 'Visible cover text:' : '可见载体文本：' }}</span>
            <el-input v-model="coverText" type="textarea" :rows="3" :placeholder="isEn ? 'Enter normal text to display...' : '输入对外展示的普通文本...'" />
          </div>
          <div class="space-y-1">
            <span class="text-xs text-gray-500">{{ isEn ? 'Hidden watermark / tracking info (supports Unicode):' : '隐藏水印 / 溯源信息（支持中英文）：' }}</span>
            <el-input v-model="secretText" :placeholder="isEn ? 'e.g. Employee ID, User ID, copyright notice...' : '例如：员工编号、用户ID、版权声明...'" />
          </div>
          <div class="flex gap-2">
            <el-button type="primary" size="small" @click="doEncode">{{ isEn ? 'Generate Watermarked Text' : '生成盲水印文本' }}</el-button>
            <el-button size="small" :disabled="!encodedOutput" @click="copyEncoded">{{ isEn ? 'Copy Watermarked Text' : '复制带水印文本' }}</el-button>
          </div>
          <div v-if="encodedOutput" class="space-y-1">
            <span class="text-xs text-emerald-600">
              {{ isEn ? `Result (visually identical to original, contains ${encodedZeroWidthCount} zero-width chars):` : `生成结果（肉眼与原文完全一致，实际包含 ${encodedZeroWidthCount} 个零宽字符）：` }}
            </span>
            <el-input :model-value="encodedOutput" type="textarea" :rows="3" readonly />
          </div>
        </div>

        <!-- 解码与清除 -->
        <div class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-3">
          <div class="text-sm font-semibold text-gray-800 dark:text-gray-100">{{ isEn ? '2. Extract Watermark / Strip Zero-Width Chars' : '2. 提取盲水印 / 清除零宽字符' }}</div>
          <div class="space-y-1">
            <span class="text-xs text-gray-500">{{ isEn ? 'Paste text to inspect:' : '粘贴待检测文本：' }}</span>
            <el-input v-model="decodeInput" type="textarea" :rows="5" :placeholder="isEn ? 'Paste text containing zero-width watermark...' : '粘贴包含零宽盲水印的文本...'" />
          </div>
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <el-tag :type="hiddenCount > 0 ? 'warning' : 'info'" size="small">
              {{ isEn ? `Zero-width chars detected: ${hiddenCount}` : `检测到零宽字符：${hiddenCount} 个` }}
            </el-tag>
            <el-button size="small" :disabled="hiddenCount === 0" @click="copyCleaned">
              {{ isEn ? 'Copy Clean Text' : '复制清除水印后的纯净文本' }}
            </el-button>
          </div>
          <div class="p-3 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 min-h-[72px]">
            <div class="text-xs text-gray-400 mb-1">{{ isEn ? 'Decoded hidden message:' : '解码出的隐藏信息：' }}</div>
            <div v-if="decodedSecret" class="font-mono text-sm font-semibold text-emerald-600 break-all">
              {{ decodedSecret }}
            </div>
            <div v-else class="text-xs text-gray-400">{{ isEn ? 'No watermark encoded by this tool detected' : '未检测到本工具编码的盲水印' }}</div>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Description' : '功能说明'">
      <el-text>
        {{ isEn ? 'Uses Unicode zero-width characters (ZWSP / ZWNJ / ZWJ) to embed invisible tracking IDs or hidden messages into ordinary text. Useful for leak tracing, copyright blind watermarking, and one-click detection/removal of hidden zero-width characters.' : '利用 Unicode 零宽字符（ZWSP / ZWNJ / ZWJ）将任意中英文追踪标识或悄悄话隐写进普通文案中，肉眼完全不可见；可用于文档防泄密溯源、版权盲水印标记，也支持一键检测并清除文本中的隐藏零宽字符。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
