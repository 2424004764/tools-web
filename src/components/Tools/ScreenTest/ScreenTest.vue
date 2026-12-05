<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

interface TestPattern {
  id: string
  name: string
  desc: string
  bg?: string
  type: 'solid' | 'gradient' | 'grid' | 'bars'
}

const PATTERNS = computed<TestPattern[]>(() => [
  { id: 'black', name: isEn.value ? 'Pure Black (Bright Pixels / Bleed)' : '纯黑（测亮点/漏光）', desc: isEn.value ? 'Check corner backlight bleed and stuck bright pixels in a dark room' : '暗室下检查屏幕四角漏光与常亮坏点', bg: '#000000', type: 'solid' },
  { id: 'white', name: isEn.value ? 'Pure White (Dead Pixels / Tint)' : '纯白（测暗点/发黄）', desc: isEn.value ? 'Check dark spots, gray patches, color cast, and brightness uniformity' : '检查黑点、灰斑、偏色与亮度均匀度', bg: '#FFFFFF', type: 'solid' },
  { id: 'red', name: isEn.value ? 'Pure Red (Red Subpixels)' : '纯红（测红色子像素）', desc: isEn.value ? 'Check for missing red subpixels or color dots' : '检查红色像素缺失或色点', bg: '#FF0000', type: 'solid' },
  { id: 'green', name: isEn.value ? 'Pure Green (Green Subpixels)' : '纯绿（测绿色子像素）', desc: isEn.value ? 'Check green subpixel defects (most sensitive to human eyes)' : '检查绿色像素异常（人眼最敏感）', bg: '#00FF00', type: 'solid' },
  { id: 'blue', name: isEn.value ? 'Pure Blue (Blue Subpixels)' : '纯蓝（测蓝色子像素）', desc: isEn.value ? 'Check blue subpixel defects' : '检查蓝色像素异常', bg: '#0000FF', type: 'solid' },
  { id: 'gray', name: isEn.value ? '256-Level Grayscale Gradient' : '256 级灰阶渐变', desc: isEn.value ? 'Check smooth tonal transitions and banding' : '检查色阶过渡是否平滑、有无断层', type: 'gradient' },
  { id: 'bars', name: isEn.value ? 'Classic Color Bars' : '经典彩条测试', desc: isEn.value ? 'Check color reproduction and saturation' : '检查色彩还原与饱和度', type: 'bars' },
  { id: 'grid', name: isEn.value ? 'Geometric Grid' : '几何网格线', desc: isEn.value ? 'Check edge distortion and alignment' : '检查屏幕边缘畸变与对齐', type: 'grid' },
])

const isFullscreen = ref(false)
const activeIdx = ref(0)
const overlayRef = ref<HTMLDivElement | null>(null)

// 屏幕参数与刷新率监测
const screenInfo = reactive({
  width: 0,
  height: 0,
  dpr: 1,
  colorDepth: 24,
  fps: 0,
  maxFps: 0,
})

let rafId = 0
let frameCount = 0
let lastTime = performance.now()

const measureLoop = (now: number) => {
  frameCount++
  const elapsed = now - lastTime
  if (elapsed >= 500) {
    const currentFps = Math.round((frameCount * 1000) / elapsed)
    screenInfo.fps = currentFps
    if (currentFps > screenInfo.maxFps) screenInfo.maxFps = currentFps
    frameCount = 0
    lastTime = now
  }
  rafId = requestAnimationFrame(measureLoop)
}

const startTest = async (idx = 0) => {
  activeIdx.value = idx
  isFullscreen.value = true
  try {
    if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen()
    }
  } catch {
    // 浏览器不支持或拒绝全屏时仍使用 fixed 全屏层
  }
}

const exitTest = async () => {
  isFullscreen.value = false
  if (document.fullscreenElement) {
    try {
      await document.exitFullscreen()
    } catch {
      // ignore
    }
  }
}

const nextPattern = () => {
  activeIdx.value = (activeIdx.value + 1) % PATTERNS.value.length
}

const prevPattern = () => {
  activeIdx.value = (activeIdx.value - 1 + PATTERNS.value.length) % PATTERNS.value.length
}

const onKeyDown = (e: KeyboardEvent) => {
  if (!isFullscreen.value) return
  if (e.key === 'Escape') {
    exitTest()
  } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    nextPattern()
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    prevPattern()
  }
}

const onFsChange = () => {
  if (!document.fullscreenElement && isFullscreen.value) {
    isFullscreen.value = false
  }
}

onMounted(() => {
  screenInfo.width = window.screen.width
  screenInfo.height = window.screen.height
  screenInfo.dpr = window.devicePixelRatio || 1
  screenInfo.colorDepth = window.screen.colorDepth || 24
  rafId = requestAnimationFrame(measureLoop)
  window.addEventListener('keydown', onKeyDown)
  document.addEventListener('fullscreenchange', onFsChange)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
  window.removeEventListener('keydown', onKeyDown)
  document.removeEventListener('fullscreenchange', onFsChange)
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Screen Dead Pixel & Refresh Rate Test' : '屏幕坏点与刷新率检测'" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-5">
      <!-- 实时刷新率与屏幕参数卡片 -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div class="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-center">
          <div class="text-xs text-gray-500">{{ isEn ? 'Live Refresh Rate' : '实时刷新率' }}</div>
          <div class="text-3xl font-mono font-bold text-blue-600 dark:text-blue-400 mt-1">
            {{ screenInfo.fps || '--' }} <span class="text-sm font-normal">Hz</span>
          </div>
          <div class="text-xs text-gray-400 mt-0.5">{{ isEn ? 'Peak' : '峰值' }} {{ screenInfo.maxFps || '--' }} Hz</div>
        </div>
        <div class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 text-center">
          <div class="text-xs text-gray-500">{{ isEn ? 'Logical Resolution' : '逻辑分辨率' }}</div>
          <div class="text-xl font-mono font-bold text-gray-800 dark:text-gray-100 mt-2">
            {{ screenInfo.width }} × {{ screenInfo.height }}
          </div>
        </div>
        <div class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 text-center">
          <div class="text-xs text-gray-500">{{ isEn ? 'Physical Pixels (Est.)' : '物理像素 (估算)' }}</div>
          <div class="text-xl font-mono font-bold text-gray-800 dark:text-gray-100 mt-2">
            {{ Math.round(screenInfo.width * screenInfo.dpr) }} × {{ Math.round(screenInfo.height * screenInfo.dpr) }}
          </div>
        </div>
        <div class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 text-center">
          <div class="text-xs text-gray-500">{{ isEn ? 'Scale / Color Depth' : '缩放比 / 色深' }}</div>
          <div class="text-xl font-mono font-bold text-gray-800 dark:text-gray-100 mt-2">
            {{ screenInfo.dpr }}x · {{ screenInfo.colorDepth }}bit
          </div>
        </div>
      </div>

      <!-- 一键全屏检测入口 -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-gray-50 dark:bg-slate-800">
        <div v-if="isEn" class="text-sm text-gray-600 dark:text-gray-300">
          In fullscreen, <strong>click the screen</strong> or press <strong>Space / Arrow keys</strong> to switch patterns, and press <strong>ESC</strong> to exit.
        </div>
        <div v-else class="text-sm text-gray-600 dark:text-gray-300">
          进入全屏后，<strong>点击屏幕</strong> 或按 <strong>空格 / 方向键</strong> 切换检测画面，按 <strong>ESC</strong> 退出。
        </div>
        <el-button type="primary" @click="startTest(0)">{{ isEn ? 'Start Fullscreen Test' : '开始全屏坏点检测' }}</el-button>
      </div>

      <!-- 预设测试图卡片 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          v-for="(p, idx) in PATTERNS"
          :key="p.id"
          class="text-left p-3 rounded-xl border border-gray-200 dark:border-slate-700 hover:border-blue-500 transition-colors flex flex-col gap-2"
          @click="startTest(idx)"
        >
          <div
            class="w-full h-20 rounded-lg border border-gray-200 dark:border-slate-700 overflow-hidden"
            :style="
              p.type === 'solid'
                ? { backgroundColor: p.bg }
                : p.type === 'gradient'
                  ? { background: 'linear-gradient(90deg, #000000 0%, #ffffff 100%)' }
                  : p.type === 'bars'
                    ? { background: 'linear-gradient(90deg, #fff 0 14%, #ff0 14% 28%, #0ff 28% 42%, #0f0 42% 57%, #f0f 57% 71%, #f00 71% 85%, #00f 85% 100%)' }
                    : { backgroundImage: 'linear-gradient(#94a3b8 1px, transparent 1px), linear-gradient(90deg, #94a3b8 1px, transparent 1px)', backgroundSize: '16px 16px', backgroundColor: '#0f172a' }
            "
          />
          <div class="font-medium text-sm text-gray-800 dark:text-gray-100">{{ p.name }}</div>
          <div class="text-xs text-gray-500">{{ p.desc }}</div>
        </button>
      </div>
    </div>

    <!-- 全屏检测遮罩层 -->
    <div
      v-if="isFullscreen"
      ref="overlayRef"
      class="fixed inset-0 z-[9999] cursor-pointer select-none"
      :style="
        PATTERNS[activeIdx].type === 'solid'
          ? { backgroundColor: PATTERNS[activeIdx].bg }
          : PATTERNS[activeIdx].type === 'gradient'
            ? { background: 'linear-gradient(90deg, #000000 0%, #ffffff 100%)' }
            : PATTERNS[activeIdx].type === 'bars'
              ? { background: 'linear-gradient(90deg, #fff 0 14.28%, #ff0 14.28% 28.56%, #0ff 28.56% 42.84%, #0f0 42.84% 57.12%, #f0f 57.12% 71.4%, #f00 71.4% 85.68%, #00f 85.68% 100%)' }
              : { backgroundImage: 'linear-gradient(rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.45) 1px, transparent 1px)', backgroundSize: '40px 40px', backgroundColor: '#000000' }
      "
      @click="nextPattern"
    >
      <div
        class="fixed bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-black/65 text-white text-xs flex items-center gap-3 backdrop-blur"
        @click.stop
      >
        <span>{{ activeIdx + 1 }} / {{ PATTERNS.length }} · {{ PATTERNS[activeIdx].name }}</span>
        <button class="underline" @click="prevPattern">{{ isEn ? 'Previous' : '上一张' }}</button>
        <button class="underline" @click="nextPattern">{{ isEn ? 'Next' : '下一张' }}</button>
        <button class="text-rose-300 underline" @click="exitTest">{{ isEn ? 'Exit (ESC)' : '退出 (ESC)' }}</button>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'About' : '功能说明'">
      <el-text>
        {{ isEn ? 'Display inspection tool for new monitors, laptops, and phones: supports fullscreen solid colors (black/white/red/green/blue) to detect dead pixels, stuck pixels, and backlight bleed, plus 256-level grayscale, color bars, geometric grid, and real-time browser refresh rate (Hz) measurement.' : '新购显示器、笔记本与手机验机工具：支持全屏纯色（黑/白/红/绿/蓝）检测坏点、亮点与漏光，支持 256 级灰阶、彩条与几何网格测试，并基于浏览器帧回调实时检测当前屏幕刷新率（Hz）。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
