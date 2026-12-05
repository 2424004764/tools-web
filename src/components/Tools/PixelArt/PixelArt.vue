<script setup lang="ts">
import { computed, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const title = computed(() => (isEn.value ? 'Pixel Art Editor' : '像素画编辑器（Pixel Art）'))

const PALETTE = [
  '#111827', '#ffffff', '#ef4444', '#f97316', '#f59e0b', '#eab308',
  '#22c55e', '#10b981', '#06b6d4', '#3b82f6', '#6366f1', '#a855f7',
  '#ec4899', '#92400e', '#64748b', '#cbd5e1',
]

const gridSize = ref(16)
const currentColor = ref('#3b82f6')
const tool = ref<'pen' | 'eraser' | 'fill'>('pen')
const mirrorX = ref(false)
const showGrid = ref(true)
const pixels = ref<string[]>(Array(16 * 16).fill(''))
let isDrawing = false

const changeSize = (size: number) => {
  gridSize.value = size
  pixels.value = Array(size * size).fill('')
}

const clearAll = () => {
  pixels.value = Array(gridSize.value * gridSize.value).fill('')
}

const floodFill = (startIdx: number, targetColor: string, fillColor: string) => {
  if (targetColor === fillColor) return
  const n = gridSize.value
  const stack = [startIdx]
  const next = [...pixels.value]
  while (stack.length) {
    const i = stack.pop()!
    if (next[i] !== targetColor) continue
    next[i] = fillColor
    const x = i % n
    const y = Math.floor(i / n)
    if (x > 0) stack.push(i - 1)
    if (x < n - 1) stack.push(i + 1)
    if (y > 0) stack.push(i - n)
    if (y < n - 1) stack.push(i + n)
  }
  pixels.value = next
}

const applyTool = (idx: number) => {
  const n = gridSize.value
  if (tool.value === 'fill') {
    floodFill(idx, pixels.value[idx], currentColor.value)
    return
  }
  const color = tool.value === 'eraser' ? '' : currentColor.value
  pixels.value[idx] = color
  if (mirrorX.value) {
    const x = idx % n
    const y = Math.floor(idx / n)
    pixels.value[y * n + (n - 1 - x)] = color
  }
}

const exportPng = () => {
  const n = gridSize.value
  const scale = Math.floor(512 / n)
  const canvas = document.createElement('canvas')
  canvas.width = n * scale
  canvas.height = n * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const c = pixels.value[y * n + x]
      if (!c) continue
      ctx.fillStyle = c
      ctx.fillRect(x * scale, y * scale, scale, scale)
    }
  }
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = `pixel-art-${n}x${n}.png`
  a.click()
}

window.addEventListener('pointerup', () => (isDrawing = false))
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="title" />

    <div class="p-4 rounded-2xl bg-white space-y-4">
      <!-- 工具栏 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <el-radio-group v-model="tool" size="small">
            <el-radio-button label="pen">{{ isEn ? '✏️ Pen' : '✏️ 画笔' }}</el-radio-button>
            <el-radio-button label="fill">{{ isEn ? '🪣 Fill' : '🪣 油漆桶' }}</el-radio-button>
            <el-radio-button label="eraser">{{ isEn ? '🧹 Eraser' : '🧹 橡皮擦' }}</el-radio-button>
          </el-radio-group>

          <el-radio-group :model-value="gridSize" size="small" @change="(v) => changeSize(Number(v))">
            <el-radio-button :label="16">16×16</el-radio-button>
            <el-radio-button :label="24">24×24</el-radio-button>
            <el-radio-button :label="32">32×32</el-radio-button>
          </el-radio-group>

          <el-checkbox v-model="mirrorX">{{ isEn ? 'Mirror X' : '左右镜像' }}</el-checkbox>
          <el-checkbox v-model="showGrid">{{ isEn ? 'Show Grid' : '显示网格' }}</el-checkbox>
        </div>

        <div class="flex items-center gap-2">
          <el-button size="small" type="danger" plain @click="clearAll">{{ isEn ? 'Clear' : '清空' }}</el-button>
          <el-button size="small" type="primary" @click="exportPng">{{ isEn ? 'Export HD PNG' : '导出高清 PNG' }}</el-button>
        </div>
      </div>

      <!-- 调色板 -->
      <div class="flex flex-wrap items-center gap-2">
        <button
          v-for="c in PALETTE"
          :key="c"
          type="button"
          class="w-7 h-7 rounded-lg border-2 transition-transform"
          :class="currentColor === c && tool !== 'eraser' ? 'border-blue-500 scale-110 shadow' : 'border-gray-200'"
          :style="{ backgroundColor: c }"
          @click="() => { currentColor = c; if (tool === 'eraser') tool = 'pen' }"
        />
        <el-color-picker v-model="currentColor" size="small" />
      </div>

      <!-- 像素画布 -->
      <div class="flex justify-center">
        <div
          class="w-full max-w-md aspect-square grid select-none touch-none border border-gray-300 rounded-lg overflow-hidden bg-[conic-gradient(#f3f4f6_90deg,#fff_90deg_180deg,#f3f4f6_180deg_270deg,#fff_270deg)] bg-[length:16px_16px]"
          :style="{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }"
        >
          <div
            v-for="(c, idx) in pixels"
            :key="idx"
            class="cursor-crosshair"
            :class="showGrid ? 'border-[0.5px] border-gray-200/60' : ''"
            :style="{ backgroundColor: c || 'transparent' }"
            @pointerdown="() => { isDrawing = true; applyTool(idx) }"
            @pointerenter="() => { if (isDrawing && tool !== 'fill') applyTool(idx) }"
          />
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Usage' : '使用说明'">
      <el-text>
        {{ isEn
          ? 'Retro pixel art editor supporting 16×16 / 24×24 / 32×32 canvases, pen, bucket fill, horizontal mirror symmetry (great for avatars and sprites), and transparent HD PNG export.'
          : '复古像素画编辑器，支持 16×16 / 24×24 / 32×32 画布、画笔、油漆桶填充、左右镜像对称绘制（画头像/小怪物超方便）以及透明背景高清 PNG 导出。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
