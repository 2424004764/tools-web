<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '图片转 ASCII 字符画',
})

const CHARSETS: Record<string, string> = {
  standard: '@%#*+=-:. ',
  dense: '$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/|()1{}[]?-_+~<>i!lI;:,"^`\'. ',
  blocks: '█▓▒░ ',
}

const charsetKey = ref('standard')
const cols = ref(90)
const invert = ref(false)
const colored = ref(true)
const asciiText = ref('')
const asciiHtml = ref('')
const sourceImg = ref<HTMLImageElement | null>(null)

const renderAscii = () => {
  const img = sourceImg.value
  if (!img) return
  const width = cols.value
  const aspect = img.height / img.width
  const height = Math.max(10, Math.round(width * aspect * 0.52))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.drawImage(img, 0, 0, width, height)
  const { data } = ctx.getImageData(0, 0, width, height)

  const chars = CHARSETS[charsetKey.value] || CHARSETS.standard
  const textLines: string[] = []
  const htmlLines: string[] = []

  for (let y = 0; y < height; y++) {
    let tLine = ''
    let hLine = ''
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
      const norm = invert.value ? 1 - lum : lum
      const ch = chars[Math.min(chars.length - 1, Math.floor(norm * chars.length))]
      tLine += ch
      const safeCh = ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch
      hLine += colored.value ? `<span style="color:rgb(${r},${g},${b})">${safeCh}</span>` : safeCh
    }
    textLines.push(tLine)
    htmlLines.push(hLine)
  }

  asciiText.value = textLines.join('\n')
  asciiHtml.value = htmlLines.join('\n')
}

const onFileChange = (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => {
    sourceImg.value = img
    renderAscii()
    URL.revokeObjectURL(url)
  }
  img.src = url
}

const copyText = async () => {
  if (!asciiText.value) return
  await navigator.clipboard.writeText(asciiText.value)
  ElMessage.success(isEn.value ? 'ASCII plain text copied' : '已复制 ASCII 纯文本')
}

watch([charsetKey, cols, invert, colored], renderAscii)
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white space-y-4">
      <div class="flex flex-wrap items-center gap-4">
        <label class="el-button el-button--primary cursor-pointer">
          {{ isEn ? 'Upload Image' : '选择图片上传' }}
          <input type="file" accept="image/*" class="hidden" @change="onFileChange" />
        </label>

        <el-select v-model="charsetKey" style="width: 140px">
          <el-option :label="isEn ? 'Standard' : '经典字符'" value="standard" />
          <el-option :label="isEn ? 'High Density' : '高密度细节'" value="dense" />
          <el-option :label="isEn ? 'Block Pixels' : '方块像素'" value="blocks" />
        </el-select>

        <div class="flex items-center gap-2">
          <span class="text-xs text-gray-500">{{ isEn ? 'Width' : '宽度' }} {{ cols }}</span>
          <el-slider v-model="cols" :min="40" :max="160" :step="5" style="width: 110px" />
        </div>

        <el-checkbox v-model="colored">{{ isEn ? 'Color Output' : '彩色输出' }}</el-checkbox>
        <el-checkbox v-model="invert">{{ isEn ? 'Invert' : '反色' }}</el-checkbox>

        <el-button v-if="asciiText" type="success" plain @click="copyText">{{ isEn ? 'Copy Plain Text' : '复制纯文本' }}</el-button>
      </div>

      <div
        v-if="asciiText"
        class="rounded-xl bg-slate-950 p-4 overflow-auto max-h-[600px]"
      >
        <pre
          v-if="colored"
          class="font-mono text-[8px] sm:text-[10px] leading-[1.05] tracking-[0.05em] m-0"
          v-html="asciiHtml"
        />
        <pre
          v-else
          class="font-mono text-[8px] sm:text-[10px] leading-[1.05] tracking-[0.05em] text-emerald-300 m-0"
        >{{ asciiText }}</pre>
      </div>

      <div v-else class="rounded-xl border-2 border-dashed border-gray-200 py-16 text-center text-gray-400">
        {{ isEn ? 'Upload any JPG / PNG / WebP image to generate color or B&W ASCII art in real time (100% local)' : '上传任意 JPG / PNG / WebP 图片，即可实时生成彩色或黑白 ASCII 字符画（纯本地处理）' }}
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn
          ? 'Converts local images into B&W or color ASCII art and block pixel art in real time using Canvas luminance sampling, with customizable character density and one-click plain text copy.'
          : '基于 Canvas 像素亮度采样算法，将本地图片实时转换为黑白或彩色 ASCII 字符画与像素方块画，支持自定义字符密度与一键复制纯文本。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
