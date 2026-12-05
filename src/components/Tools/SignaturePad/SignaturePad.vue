<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getStroke } from 'perfect-freehand'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '电子手写签名板',
})

interface StrokeRecord {
  points: number[][]
  color: string
  size: number
}

const canvasRef = ref<HTMLCanvasElement | null>(null)
const penColor = ref('#111827')
const penSize = ref(7)
const strokes = ref<StrokeRecord[]>([])
const currentPoints = ref<number[][]>([])
const isDrawing = ref(false)

const colorPresets = computed(() => [
  { label: isEn.value ? 'Classic Black' : '经典黑', value: '#111827' },
  { label: isEn.value ? 'Signature Blue' : '签字蓝', value: '#1d4ed8' },
  { label: isEn.value ? 'Stamp Red' : '印章红', value: '#dc2626' },
])

function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return ''
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length]
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2)
      return acc
    },
    ['M', ...stroke[0], 'Q'] as (string | number)[]
  )
  d.push('Z')
  return d.join(' ')
}

function redraw() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  const all: StrokeRecord[] = [
    ...strokes.value,
    ...(currentPoints.value.length
      ? [{ points: currentPoints.value, color: penColor.value, size: penSize.value }]
      : []),
  ]

  for (const s of all) {
    const outline = getStroke(s.points, {
      size: s.size,
      thinning: 0.6,
      smoothing: 0.55,
      streamline: 0.55,
    })
    const pathData = getSvgPathFromStroke(outline)
    if (!pathData) continue
    ctx.fillStyle = s.color
    ctx.fill(new Path2D(pathData))
  }
}

function getPointerPos(e: PointerEvent): [number, number, number] {
  const canvas = canvasRef.value!
  const rect = canvas.getBoundingClientRect()
  const scaleX = canvas.width / rect.width
  const scaleY = canvas.height / rect.height
  return [
    (e.clientX - rect.left) * scaleX,
    (e.clientY - rect.top) * scaleY,
    e.pressure || 0.5,
  ]
}

const onPointerDown = (e: PointerEvent) => {
  const canvas = canvasRef.value
  if (!canvas) return
  canvas.setPointerCapture(e.pointerId)
  isDrawing.value = true
  currentPoints.value = [getPointerPos(e)]
  redraw()
}

const onPointerMove = (e: PointerEvent) => {
  if (!isDrawing.value) return
  currentPoints.value.push(getPointerPos(e))
  redraw()
}

const onPointerUp = () => {
  if (!isDrawing.value) return
  isDrawing.value = false
  if (currentPoints.value.length > 0) {
    strokes.value.push({
      points: currentPoints.value,
      color: penColor.value,
      size: penSize.value,
    })
    currentPoints.value = []
    redraw()
  }
}

const undo = () => {
  if (!strokes.value.length) return
  strokes.value.pop()
  redraw()
}

const clearCanvas = () => {
  strokes.value = []
  currentPoints.value = []
  redraw()
}

const exportPng = (trimmed: boolean) => {
  const canvas = canvasRef.value
  if (!canvas || !strokes.value.length) {
    ElMessage.warning(isEn.value ? 'Please draw your signature on the pad first' : '请先在画板中手写签名')
    return
  }

  let outCanvas = canvas
  if (trimmed) {
    const ctx = canvas.getContext('2d')!
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    let minX = width
    let minY = height
    let maxX = 0
    let maxY = 0
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 0) {
          if (x < minX) minX = x
          if (y < minY) minY = y
          if (x > maxX) maxX = x
          if (y > maxY) maxY = y
        }
      }
    }
    if (maxX >= minX && maxY >= minY) {
      const pad = 20
      const tw = maxX - minX + 1 + pad * 2
      const th = maxY - minY + 1 + pad * 2
      const tmp = document.createElement('canvas')
      tmp.width = tw
      tmp.height = th
      tmp.getContext('2d')!.drawImage(canvas, minX, minY, maxX - minX + 1, maxY - minY + 1, pad, pad, maxX - minX + 1, maxY - minY + 1)
      outCanvas = tmp
    }
  }

  outCanvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `signature-${Date.now()}.png`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success(isEn.value ? 'Transparent PNG signature exported' : '透明背景 PNG 签名已导出')
  }, 'image/png')
}

const exportSvg = () => {
  const canvas = canvasRef.value
  if (!canvas || !strokes.value.length) {
    ElMessage.warning(isEn.value ? 'Please draw your signature on the pad first' : '请先在画板中手写签名')
    return
  }
  const paths = strokes.value
    .map((s) => {
      const outline = getStroke(s.points, {
        size: s.size,
        thinning: 0.6,
        smoothing: 0.55,
        streamline: 0.55,
      })
      const d = getSvgPathFromStroke(outline)
      return `  <path d="${d}" fill="${s.color}" />`
    })
    .join('\n')

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas.width} ${canvas.height}">\n${paths}\n</svg>`
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `signature-${Date.now()}.svg`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success(isEn.value ? 'Vector SVG signature exported' : '矢量 SVG 签名已导出')
}

onMounted(() => {
  redraw()
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Electronic Signature Pad' : info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-1.5">
            <span class="text-xs text-gray-500">{{ isEn ? 'Ink Color:' : '笔迹颜色：' }}</span>
            <button
              v-for="c in colorPresets"
              :key="c.value"
              class="w-6 h-6 rounded-full border-2 transition-transform"
              :class="penColor === c.value ? 'border-blue-500 scale-110' : 'border-gray-300'"
              :style="{ backgroundColor: c.value }"
              :title="c.label"
              @click="penColor = c.value"
            />
            <el-color-picker v-model="penColor" size="small" />
          </div>

          <div class="flex items-center gap-2 w-40">
            <span class="text-xs text-gray-500 whitespace-nowrap">{{ isEn ? 'Stroke' : '笔锋' }} {{ penSize }}</span>
            <el-slider v-model="penSize" :min="3" :max="18" size="small" />
          </div>
        </div>

        <div class="flex flex-wrap gap-2">
          <el-button size="small" :disabled="!strokes.length" @click="undo">{{ isEn ? 'Undo' : '撤销' }}</el-button>
          <el-button size="small" :disabled="!strokes.length" @click="clearCanvas">{{ isEn ? 'Clear' : '清空' }}</el-button>
          <el-button size="small" type="primary" :disabled="!strokes.length" @click="exportPng(true)">
            {{ isEn ? 'Export Transparent PNG (Auto-Crop)' : '导出透明 PNG（自动裁边）' }}
          </el-button>
          <el-button size="small" :disabled="!strokes.length" @click="exportSvg">{{ isEn ? 'Export SVG' : '导出 SVG' }}</el-button>
        </div>
      </div>

      <div class="relative rounded-xl border-2 border-dashed border-gray-300 dark:border-slate-600 bg-white overflow-hidden">
        <canvas
          ref="canvasRef"
          width="1000"
          height="420"
          class="w-full h-[320px] sm:h-[380px] touch-none cursor-crosshair block"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
        />
        <div
          v-if="!strokes.length && !isDrawing"
          class="absolute inset-0 flex items-center justify-center pointer-events-none text-gray-300 text-lg select-none"
        >
          {{ isEn ? 'Draw your signature here with mouse or touch' : '请在此区域使用鼠标或手指手写签名' }}
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn ? 'Supports mouse, trackpad, stylus, and touchscreen signatures with natural stroke smoothing. Export auto-cropped transparent PNG or vector SVG with one click for Word, PDF contracts, and approval forms.' : '支持电脑鼠标、触控板、手写笔与手机触屏手写签名，采用自然笔锋平滑算法，支持一键导出自动裁剪留白的透明背景 PNG 或矢量 SVG，方便直接插入 Word、PDF 合同与审批单。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
