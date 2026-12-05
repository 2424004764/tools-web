<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const title = computed(() => (isEn.value ? 'LED Scroller Display' : 'LED 显示屏'))
const showPanel = ref(window.innerWidth >= 768)

interface LedParams {
  text: string
  color: string
  bg: string
  size: number
  bold: boolean
  speed: number
  border: boolean
  glow: boolean
  dot: boolean
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/
const DEFAULT_PARAMS: LedParams = {
  text: '欢迎使用 LED 显示屏',
  color: '#ff0000',
  bg: '#000000',
  size: 120,
  bold: true,
  speed: 20,
  border: true,
  glow: true,
  dot: false,
}

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n))

const parseParams = (): LedParams => {
  const sp = new URLSearchParams(window.location.search)
  const get = (k: string) => sp.get(k) ?? ''
  const num = (k: string, def: number) => {
    const v = parseInt(get(k), 10)
    return Number.isFinite(v) ? v : def
  }
  // 布尔：参数缺失 → 默认值；参数为空串 → true；其他按 '1' 判断
  const parseBool = (k: string, defaultVal: boolean): boolean => {
    const v = sp.get(k)
    if (v === null) return defaultVal
    if (v === '') return true
    return v === '1'
  }

  const color = HEX_RE.test(get('color')) ? get('color') : DEFAULT_PARAMS.color
  const bg = HEX_RE.test(get('bg')) ? get('bg') : DEFAULT_PARAMS.bg

  return {
    text: get('text') || DEFAULT_PARAMS.text,
    color,
    bg,
    size: clamp(num('size', DEFAULT_PARAMS.size), 20, 500),
    bold: parseBool('bold', DEFAULT_PARAMS.bold),
    speed: clamp(num('speed', DEFAULT_PARAMS.speed), 5, 60),
    border: parseBool('border', DEFAULT_PARAMS.border),
    glow: parseBool('glow', DEFAULT_PARAMS.glow),
    dot: parseBool('dot', DEFAULT_PARAMS.dot),
  }
}

const params = ref(parseParams())

const syncUrl = () => {
  const sp = new URLSearchParams()
  sp.set('text', params.value.text)
  sp.set('color', HEX_RE.test(params.value.color) ? params.value.color : DEFAULT_PARAMS.color)
  sp.set('bg', HEX_RE.test(params.value.bg) ? params.value.bg : DEFAULT_PARAMS.bg)
  sp.set('size', String(params.value.size))
  sp.set('speed', String(params.value.speed))
  if (params.value.bold) sp.set('bold', '1')
  if (params.value.border) sp.set('border', '1')
  if (params.value.glow) sp.set('glow', '1')
  if (params.value.dot) sp.set('dot', '1')
  const newUrl = `${window.location.pathname}?${sp.toString()}`
  window.history.replaceState({}, '', newUrl)
}

watch(params, syncUrl, { deep: true })

const normalizeColor = (field: 'color' | 'bg') => {
  if (!HEX_RE.test(params.value[field] || '')) {
    params.value[field] = DEFAULT_PARAMS[field]
  }
}

const copyUrl = async () => {
  try {
    await navigator.clipboard.writeText(window.location.href)
    ElMessage.success(isEn.value ? 'URL copied' : 'URL 已复制')
  } catch {
    // 兜底：老浏览器或非安全上下文
    const ta = document.createElement('textarea')
    ta.value = window.location.href
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    ElMessage.success(isEn.value ? 'URL copied' : 'URL 已复制')
  }
}

const cssVars = computed(() => ({
  '--color': HEX_RE.test(params.value.color) ? params.value.color : DEFAULT_PARAMS.color,
  '--bg': HEX_RE.test(params.value.bg) ? params.value.bg : DEFAULT_PARAMS.bg,
  '--size': params.value.size + 'px',
  '--speed': params.value.speed + 's',
  '--font-weight': params.value.bold ? 'bold' : 'normal',
}))

const isFullscreen = ref(false)
const ledScreenRef = ref<HTMLElement | null>(null)

const toggleFullscreen = async () => {
  const el = ledScreenRef.value
  if (!el) return
  try {
    if (!document.fullscreenElement) {
      await el.requestFullscreen()
    } else {
      await document.exitFullscreen()
    }
  } catch (e) {
    ElMessage.warning(isEn.value ? 'Fullscreen is not supported in this browser' : '当前浏览器不支持全屏')
  }
}

const onFsChange = () => {
  isFullscreen.value = !!document.fullscreenElement
}

onMounted(() => document.addEventListener('fullscreenchange', onFsChange))
onBeforeUnmount(() => document.removeEventListener('fullscreenchange', onFsChange))
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="title" />

    <div class="p-4 rounded-2xl bg-white">
      <div
        ref="ledScreenRef"
        class="led-screen mb-4 relative"
        :style="cssVars"
        :class="{
          'no-border': !params.border,
          'dot': params.dot,
        }"
      >
        <div class="led-text" :class="{ 'no-glow': !params.glow }">
          {{ params.text }}
        </div>
        <el-button
          class="absolute top-2 right-2"
          size="small"
          type="primary"
          @click="toggleFullscreen"
        >
          {{ isFullscreen ? (isEn ? 'Exit Fullscreen' : '退出全屏') : (isEn ? 'Fullscreen' : '全屏播放') }}
        </el-button>
      </div>
    </div>

    <div class="p-4 mt-3 rounded-2xl bg-white">
      <div class="hidden md:block mb-3">
        <el-button @click="showPanel = !showPanel">
          {{ showPanel ? (isEn ? 'Hide Settings' : '隐藏配置面板') : (isEn ? 'Show Settings' : '显示配置面板') }}
        </el-button>
      </div>
      <div class="md:hidden mb-3">
        <el-button @click="showPanel = !showPanel" type="primary" plain>
          {{ showPanel ? (isEn ? 'Collapse' : '收起配置') : (isEn ? 'Expand' : '展开配置') }}
        </el-button>
      </div>
      <div v-if="showPanel" class="space-y-4 mt-3">
        <el-form label-position="top" :inline="false">
          <el-form-item :label="isEn ? 'Display Text' : '显示文字'">
            <el-input v-model="params.text" :placeholder="isEn ? 'Enter scrolling text' : '输入要播放的文字'" clearable />
          </el-form-item>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <el-form-item :label="isEn ? 'Text Color' : '文字颜色'">
              <el-color-picker v-model="params.color" @change="normalizeColor('color')" />
              <el-input v-model="params.color" class="ml-2" style="width: 140px" @blur="normalizeColor('color')" />
            </el-form-item>

            <el-form-item :label="isEn ? 'Background Color' : '背景颜色'">
              <el-color-picker v-model="params.bg" @change="normalizeColor('bg')" />
              <el-input v-model="params.bg" class="ml-2" style="width: 140px" @blur="normalizeColor('bg')" />
            </el-form-item>

            <el-form-item :label="isEn ? `Font Size (${params.size}px)` : `字号 (${params.size}px)`">
              <el-slider v-model="params.size" :min="20" :max="500" :step="1" show-input />
            </el-form-item>

            <el-form-item :label="isEn ? `Scroll Speed (${params.speed}s/cycle)` : `滚动速度 (${params.speed}s/周期)`">
              <el-slider v-model="params.speed" :min="5" :max="60" :step="1" show-input />
            </el-form-item>
          </div>

          <el-form-item :label="isEn ? 'Style Options' : '样式选项'">
            <el-checkbox v-model="params.bold">{{ isEn ? 'Bold' : '粗体' }}</el-checkbox>
            <el-checkbox v-model="params.border">{{ isEn ? 'Border' : '边框' }}</el-checkbox>
            <el-checkbox v-model="params.glow">{{ isEn ? 'Glow' : '发光' }}</el-checkbox>
            <el-checkbox v-model="params.dot">{{ isEn ? 'Dot Matrix' : '点阵背景' }}</el-checkbox>
          </el-form-item>

          <el-form-item>
            <el-button type="primary" @click="copyUrl">{{ isEn ? 'Copy Share URL' : '复制分享 URL' }}</el-button>
          </el-form-item>
        </el-form>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text v-if="isEn">
        <p>Simulate an LED scrolling marquee in your browser with customizable text, colors, font size, speed, glow, and dot-matrix effects. All settings sync to the URL for easy sharing.</p>
      </el-text>
      <el-text v-else>
        <p>LED 显示屏工具，在线模拟 LED 走马灯文字效果，支持自定义文字内容、颜色、字号、滚动速度和 LED 风格。</p>
        <h4 class="mt-3 font-bold">URL 参数</h4>
        <ul class="list-disc pl-6 space-y-1">
          <li><code>text</code>：显示文字（默认：欢迎使用 LED 显示屏）</li>
          <li><code>color</code>：文字颜色 hex（默认：#ff0000）</li>
          <li><code>bg</code>：背景颜色 hex（默认：#000000）</li>
          <li><code>size</code>：字号 px，范围 20-500（默认：120）</li>
          <li><code>speed</code>：滚动周期秒，范围 5-60（默认：20）</li>
          <li><code>bold</code>=<code>1</code>：粗体（默认开）</li>
          <li><code>border</code>=<code>1</code>：显示边框（默认开）</li>
          <li><code>glow</code>=<code>1</code>：文字发光（默认开）</li>
          <li><code>dot</code>=<code>1</code>：点阵背景（默认关）</li>
        </ul>
        <h4 class="mt-3 font-bold">使用场景</h4>
        <ul class="list-disc pl-6 space-y-1">
          <li>活动现场 LED 走马灯模拟演示</li>
          <li>店铺招牌效果预览</li>
          <li>社交媒体 GIF 录制</li>
          <li>礼物特效文字</li>
        </ul>
        <h4 class="mt-3 font-bold">示例 URL</h4>
        <p class="text-caption break-all bg-gray-100 p-2 rounded">
          /led-display/?text=欢迎光临&color=%23ff0000&bg=%23000000&size=120&speed=15&glow=1
        </p>
        <p class="text-gray-500 text-caption mt-2">提示：URL 中的 # 字符需编码为 %23</p>
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
@keyframes led-scroll {
  0%   { transform: translateX(0); }
  100% { transform: translateX(-100%); }
}

.led-screen {
  position: relative;
  height: 35vh;
  min-height: 360px;
  display: flex;
  align-items: center;
  overflow: hidden;
  background-color: var(--bg);
  border: 4px solid #333;
  border-radius: 8px;
  box-shadow:
    0 0 30px var(--color),
    inset 0 0 30px rgba(0, 0, 0, 0.5);
}

.led-text {
  color: var(--color);
  font-size: var(--size);
  font-weight: var(--font-weight);
  white-space: nowrap;
  display: inline-block;
  /* padding-left: 100% 相对屏幕容器宽度，让文字从右缘外一点点起步（此前 100vw 起步要等近半圈才见字）；
     translateX(-100%) 的百分比含 padding，恰好把「文字+让位」整体移出左缘 */
  flex-shrink: 0;
  padding-left: 100%;
  animation: led-scroll var(--speed) linear infinite;
  will-change: transform;
}

.led-screen.no-border {
  border: none;
  box-shadow: inset 0 0 30px rgba(0, 0, 0, 0.5);
}

.led-text.no-glow {
  text-shadow: none;
}

.led-text:not(.no-glow) {
  text-shadow: 0 0 10px var(--color), 0 0 20px var(--color);
}

/* 走马灯是页面的主要内容，不能被全局减弱动效规则压成一次性动画。 */
@media (prefers-reduced-motion: reduce) {
  .led-text {
    animation-duration: var(--speed) !important;
    animation-iteration-count: infinite !important;
  }
}

.led-screen.dot::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image: radial-gradient(circle, rgba(255, 255, 255, 0.08) 1px, transparent 1px);
  background-size: 8px 8px;
  pointer-events: none;
  border-radius: 6px;
}

.led-screen:fullscreen {
  width: 100vw;
  height: 100vh;
  border: none;
  border-radius: 0;
  box-shadow: inset 0 0 30px rgba(0, 0, 0, 0.5);
}
</style>
