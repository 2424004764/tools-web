<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const uploadedImg = ref<HTMLImageElement | null>(null)
const fileName = ref('')

const GRADIENTS = computed(() => [
  { name: isEn.value ? 'Aurora Purple' : '极光紫蓝', colors: ['#6366f1', '#ec4899'] },
  { name: isEn.value ? 'Ocean Teal' : '海洋青蓝', colors: ['#0ea5e9', '#10b981'] },
  { name: isEn.value ? 'Sunset Orange' : '落日暖橙', colors: ['#f97316', '#ef4444'] },
  { name: isEn.value ? 'Deep Night' : '暗夜深空', colors: ['#0f172a', '#334155'] },
  { name: isEn.value ? 'Fresh Mint' : '薄荷清新', colors: ['#34d399', '#3b82f6'] },
  { name: isEn.value ? 'Soft Lavender' : '柔和粉紫', colors: ['#c084fc', '#f472b6'] },
])

const config = reactive({
  gradientIdx: 0,
  padding: 64,
  radius: 16,
  shadow: 36,
  frameStyle: 'macos' as 'macos' | 'dark-macos' | 'none',
  titleText: 'tool.fologde.com',
  aspect: 'auto' as 'auto' | '16:9' | '4:3' | '3:4',
})

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
}

function renderCanvas() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')!

  const img = uploadedImg.value
  const srcW = img ? img.naturalWidth : 800
  const srcH = img ? img.naturalHeight : 480
  const barH = config.frameStyle === 'none' ? 0 : 38
  const pad = config.padding

  let outW = srcW + pad * 2
  let outH = srcH + barH + pad * 2

  if (config.aspect !== 'auto') {
    const [aw, ah] = config.aspect.split(':').map(Number)
    const targetRatio = aw / ah
    if (outW / outH < targetRatio) {
      outW = Math.round(outH * targetRatio)
    } else {
      outH = Math.round(outW / targetRatio)
    }
  }

  canvas.width = outW
  canvas.height = outH

  // 背景渐变
  const gColors = GRADIENTS.value[config.gradientIdx].colors
  const grad = ctx.createLinearGradient(0, 0, outW, outH)
  grad.addColorStop(0, gColors[0])
  grad.addColorStop(1, gColors[1])
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, outW, outH)

  const boxW = srcW
  const boxH = srcH + barH
  const boxX = Math.round((outW - boxW) / 2)
  const boxY = Math.round((outH - boxH) / 2)

  // 外阴影
  ctx.save()
  ctx.shadowColor = 'rgba(15, 23, 42, 0.42)'
  ctx.shadowBlur = config.shadow
  ctx.shadowOffsetY = Math.round(config.shadow * 0.35)
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, config.radius)
  ctx.fillStyle = config.frameStyle === 'dark-macos' ? '#1e293b' : '#ffffff'
  ctx.fill()
  ctx.restore()

  // 裁剪圆角容器
  ctx.save()
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, config.radius)
  ctx.clip()

  // 窗口顶栏
  if (config.frameStyle !== 'none') {
    const isDark = config.frameStyle === 'dark-macos'
    ctx.fillStyle = isDark ? '#1e293b' : '#f1f5f9'
    ctx.fillRect(boxX, boxY, boxW, barH)

    const dots = ['#ef4444', '#f59e0b', '#10b981']
    dots.forEach((c, i) => {
      ctx.beginPath()
      ctx.arc(boxX + 20 + i * 20, boxY + barH / 2, 6, 0, Math.PI * 2)
      ctx.fillStyle = c
      ctx.fill()
    })

    if (config.titleText.trim()) {
      ctx.fillStyle = isDark ? '#94a3b8' : '#64748b'
      ctx.font = '500 13px Inter, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(config.titleText, boxX + boxW / 2, boxY + barH / 2)
    }
  }

  // 绘制图片或占位演示图
  if (img) {
    ctx.drawImage(img, boxX, boxY + barH, srcW, srcH)
  } else {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(boxX, boxY + barH, srcW, srcH)
    ctx.fillStyle = '#94a3b8'
    ctx.font = '600 24px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(isEn.value ? 'Upload or Ctrl+V to paste any screenshot' : '上传或 Ctrl+V 粘贴任意截图', boxX + srcW / 2, boxY + barH + srcH / 2)
  }

  ctx.restore()
}

const loadImageFile = (file: File) => {
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => {
    uploadedImg.value = img
    fileName.value = file.name
    URL.revokeObjectURL(url)
    renderCanvas()
  }
  img.src = url
}

const handleFile = (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) loadImageFile(file)
}

const handlePaste = (e: ClipboardEvent) => {
  const items = e.clipboardData?.items
  if (!items) return
  for (const item of Array.from(items)) {
    if (item.type.startsWith('image/')) {
      const f = item.getAsFile()
      if (f) {
        loadImageFile(f)
        ElMessage.success(isEn.value ? 'Screenshot pasted from clipboard' : '已从剪贴板粘贴截图')
      }
      break
    }
  }
}

const downloadPng = () => {
  const canvas = canvasRef.value
  if (!canvas) return
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mockup-${Date.now()}.png`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success(isEn.value ? 'HD mockup exported' : '高清套壳图已导出')
  }, 'image/png')
}

watch([config, isEn], () => nextTick(renderCanvas))

onMounted(() => {
  renderCanvas()
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1" @paste="handlePaste">
    <DetailHeader :title="isEn ? 'Screenshot Mockup Beautifier' : '截图套壳美化'" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <label class="el-button el-button--primary el-button--small cursor-pointer">
            {{ isEn ? 'Upload Screenshot (or Ctrl+V)' : '上传截图（或直接 Ctrl+V 粘贴）' }}
            <input type="file" accept="image/*" class="hidden" @change="handleFile" />
          </label>
          <span v-if="fileName" class="text-xs text-gray-500">{{ fileName }}</span>
        </div>
        <el-button type="success" size="small" @click="downloadPng">{{ isEn ? 'Export HD PNG' : '导出高清 PNG' }}</el-button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <!-- 左侧参数 -->
        <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-3 text-xs">
          <div>
            <div class="text-gray-500 mb-1.5">{{ isEn ? 'Background Gradient' : '背景渐变' }}</div>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="(g, i) in GRADIENTS"
                :key="g.name"
                class="h-8 rounded-lg border-2 transition-transform"
                :class="config.gradientIdx === i ? 'border-blue-500 scale-105' : 'border-transparent'"
                :style="{ background: `linear-gradient(135deg, ${g.colors[0]}, ${g.colors[1]})` }"
                :title="g.name"
                @click="config.gradientIdx = i"
              />
            </div>
          </div>

          <div>
            <div class="text-gray-500 mb-1">{{ isEn ? 'Window Frame' : '窗口边框' }}</div>
            <el-radio-group v-model="config.frameStyle" size="small">
              <el-radio-button label="macos">{{ isEn ? 'Light' : '浅色栏' }}</el-radio-button>
              <el-radio-button label="dark-macos">{{ isEn ? 'Dark' : '深色栏' }}</el-radio-button>
              <el-radio-button label="none">{{ isEn ? 'None' : '无边框' }}</el-radio-button>
            </el-radio-group>
          </div>

          <div v-if="config.frameStyle !== 'none'">
            <div class="text-gray-500 mb-1">{{ isEn ? 'Title Bar Text' : '顶栏标题' }}</div>
            <el-input v-model="config.titleText" size="small" :placeholder="isEn ? 'Optional title or URL' : '可选标题/网址'" />
          </div>

          <div>
            <div class="text-gray-500 mb-1">{{ isEn ? 'Aspect Ratio' : '画布比例' }}</div>
            <el-radio-group v-model="config.aspect" size="small">
              <el-radio-button label="auto">{{ isEn ? 'Auto' : '自适应' }}</el-radio-button>
              <el-radio-button label="16:9">16:9</el-radio-button>
              <el-radio-button label="4:3">4:3</el-radio-button>
              <el-radio-button label="3:4">3:4</el-radio-button>
            </el-radio-group>
          </div>

          <div>
            <div class="text-gray-500">{{ isEn ? 'Padding:' : '内边距：' }}{{ config.padding }}px</div>
            <el-slider v-model="config.padding" :min="16" :max="140" size="small" />
          </div>
          <div>
            <div class="text-gray-500">{{ isEn ? 'Border Radius:' : '圆角：' }}{{ config.radius }}px</div>
            <el-slider v-model="config.radius" :min="0" :max="36" size="small" />
          </div>
          <div>
            <div class="text-gray-500">{{ isEn ? 'Shadow:' : '阴影强度：' }}{{ config.shadow }}</div>
            <el-slider v-model="config.shadow" :min="0" :max="80" size="small" />
          </div>
        </div>

        <!-- 右侧预览 -->
        <div class="lg:col-span-3 p-4 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-950 flex items-center justify-center overflow-auto">
          <canvas ref="canvasRef" class="max-w-full max-h-[520px] rounded-lg shadow" />
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'About' : '功能说明'">
      <el-text>
        {{ isEn ? 'Upload or paste (Ctrl+V) any product screenshot to add gradient backgrounds, light/dark macOS window title bars, rounded corners, and soft shadows. Supports 16:9, 4:3, and 3:4 HD PNG export for social media and technical docs.' : '支持上传或直接 Ctrl+V 粘贴产品截图，一键添加精美渐变背景、macOS 浅/深色窗口标题栏、圆角与柔和投影，支持 16:9 / 4:3 / 3:4 等比例输出高清 PNG，适合公众号、小红书与技术文档配图。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
