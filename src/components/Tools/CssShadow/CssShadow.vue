<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: 'CSS 阴影与玻璃拟态',
})

const mode = ref<'shadow' | 'glass'>('shadow')

// 阴影参数
const shadow = reactive({
  offsetX: 0,
  offsetY: 16,
  blur: 40,
  spread: -6,
  color: '#0f172a',
  opacity: 0.22,
  inset: false,
  radius: 16,
  cardColor: '#ffffff',
})

const shadowPresets = [
  { name: '柔和悬浮', enName: 'Soft Float', offsetX: 0, offsetY: 16, blur: 40, spread: -6, opacity: 0.2, inset: false },
  { name: '精致卡片', enName: 'Subtle Card', offsetX: 0, offsetY: 4, blur: 16, spread: 0, opacity: 0.1, inset: false },
  { name: '硬朗新拟态', enName: 'Hard Brutalist', offsetX: 8, offsetY: 8, blur: 0, spread: 0, opacity: 0.9, inset: false },
  { name: '内凹阴影', enName: 'Inset Shadow', offsetX: 0, offsetY: 4, blur: 14, spread: 0, opacity: 0.2, inset: true },
]

// 玻璃拟态参数
const glass = reactive({
  blur: 14,
  opacity: 0.22,
  borderOpacity: 0.35,
  radius: 18,
  tintColor: '#ffffff',
})

function hexToRgb(hex: string | null | undefined): [number, number, number] {
  if (!hex) return [15, 23, 42]
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const n = parseInt(full, 16)
  if (Number.isNaN(n)) return [15, 23, 42]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const shadowCssValue = computed(() => {
  const [r, g, b] = hexToRgb(shadow.color)
  const insetPrefix = shadow.inset ? 'inset ' : ''
  return `${insetPrefix}${shadow.offsetX}px ${shadow.offsetY}px ${shadow.blur}px ${shadow.spread}px rgba(${r}, ${g}, ${b}, ${shadow.opacity})`
})

const shadowCode = computed(() => {
  return `border-radius: ${shadow.radius}px;\nbackground: ${shadow.cardColor};\nbox-shadow: ${shadowCssValue.value};`
})

const glassStyle = computed(() => {
  const [r, g, b] = hexToRgb(glass.tintColor)
  return {
    background: `rgba(${r}, ${g}, ${b}, ${glass.opacity})`,
    backdropFilter: `blur(${glass.blur}px)`,
    WebkitBackdropFilter: `blur(${glass.blur}px)`,
    borderRadius: `${glass.radius}px`,
    border: `1px solid rgba(${r}, ${g}, ${b}, ${glass.borderOpacity})`,
    boxShadow: '0 8px 32px rgba(15, 23, 42, 0.18)',
  }
})

const glassCode = computed(() => {
  const [r, g, b] = hexToRgb(glass.tintColor)
  return [
    `background: rgba(${r}, ${g}, ${b}, ${glass.opacity});`,
    `backdrop-filter: blur(${glass.blur}px);`,
    `-webkit-backdrop-filter: blur(${glass.blur}px);`,
    `border-radius: ${glass.radius}px;`,
    `border: 1px solid rgba(${r}, ${g}, ${b}, ${glass.borderOpacity});`,
    `box-shadow: 0 8px 32px rgba(15, 23, 42, 0.18);`,
  ].join('\n')
})

const activeCode = computed(() => (mode.value === 'shadow' ? shadowCode.value : glassCode.value))

const applyShadowPreset = (p: (typeof shadowPresets)[number]) => {
  shadow.offsetX = p.offsetX
  shadow.offsetY = p.offsetY
  shadow.blur = p.blur
  shadow.spread = p.spread
  shadow.opacity = p.opacity
  shadow.inset = p.inset
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <el-radio-group v-model="mode" size="small">
          <el-radio-button label="shadow">{{ isEn ? 'Box Shadow' : 'Box Shadow 阴影' }}</el-radio-button>
          <el-radio-button label="glass">{{ isEn ? 'Glassmorphism' : 'Glassmorphism 玻璃拟态' }}</el-radio-button>
        </el-radio-group>

        <div v-if="mode === 'shadow'" class="flex flex-wrap gap-1.5">
          <el-button
            v-for="p in shadowPresets"
            :key="p.name"
            size="small"
            @click="applyShadowPreset(p)"
          >
            {{ isEn ? p.enName : p.name }}
          </el-button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <!-- 左侧调参 -->
        <div v-if="mode === 'shadow'" class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-3 text-xs">
          <div>
            <div class="text-gray-500">{{ isEn ? 'Offset X:' : '水平偏移 X：' }}{{ shadow.offsetX }}px</div>
            <el-slider v-model="shadow.offsetX" :min="-60" :max="60" size="small" />
          </div>
          <div>
            <div class="text-gray-500">{{ isEn ? 'Offset Y:' : '垂直偏移 Y：' }}{{ shadow.offsetY }}px</div>
            <el-slider v-model="shadow.offsetY" :min="-60" :max="60" size="small" />
          </div>
          <div>
            <div class="text-gray-500">{{ isEn ? 'Blur Radius:' : '模糊半径 Blur：' }}{{ shadow.blur }}px</div>
            <el-slider v-model="shadow.blur" :min="0" :max="120" size="small" />
          </div>
          <div>
            <div class="text-gray-500">{{ isEn ? 'Spread Radius:' : '扩散半径 Spread：' }}{{ shadow.spread }}px</div>
            <el-slider v-model="shadow.spread" :min="-40" :max="40" size="small" />
          </div>
          <div>
            <div class="text-gray-500">{{ isEn ? 'Shadow Opacity:' : '阴影透明度：' }}{{ Math.round(shadow.opacity * 100) }}%</div>
            <el-slider v-model="shadow.opacity" :min="0.02" :max="1" :step="0.02" size="small" />
          </div>
          <div>
            <div class="text-gray-500">{{ isEn ? 'Border Radius:' : '圆角：' }}{{ shadow.radius }}px</div>
            <el-slider v-model="shadow.radius" :min="0" :max="48" size="small" />
          </div>
          <div class="flex flex-wrap items-center gap-4 pt-1">
            <div class="flex items-center gap-1.5">
              <span class="text-gray-500">{{ isEn ? 'Shadow Color' : '阴影色' }}</span>
              <el-color-picker v-model="shadow.color" size="small" />
            </div>
            <div class="flex items-center gap-1.5">
              <span class="text-gray-500">{{ isEn ? 'Card Color' : '卡片色' }}</span>
              <el-color-picker v-model="shadow.cardColor" size="small" />
            </div>
            <el-checkbox v-model="shadow.inset" size="small">{{ isEn ? 'Inset Shadow' : '内阴影 (inset)' }}</el-checkbox>
          </div>
        </div>

        <div v-else class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-3 text-xs">
          <div>
            <div class="text-gray-500">{{ isEn ? 'Backdrop Blur:' : '背景模糊 Blur：' }}{{ glass.blur }}px</div>
            <el-slider v-model="glass.blur" :min="0" :max="40" size="small" />
          </div>
          <div>
            <div class="text-gray-500">{{ isEn ? 'Background Opacity:' : '背景透明度：' }}{{ Math.round(glass.opacity * 100) }}%</div>
            <el-slider v-model="glass.opacity" :min="0.02" :max="0.8" :step="0.02" size="small" />
          </div>
          <div>
            <div class="text-gray-500">{{ isEn ? 'Border Highlight Opacity:' : '边框高光透明度：' }}{{ Math.round(glass.borderOpacity * 100) }}%</div>
            <el-slider v-model="glass.borderOpacity" :min="0" :max="1" :step="0.05" size="small" />
          </div>
          <div>
            <div class="text-gray-500">{{ isEn ? 'Border Radius:' : '圆角：' }}{{ glass.radius }}px</div>
            <el-slider v-model="glass.radius" :min="0" :max="48" size="small" />
          </div>
          <div class="flex items-center gap-2">
            <span class="text-gray-500">{{ isEn ? 'Glass Tint' : '玻璃底色' }}</span>
            <el-color-picker v-model="glass.tintColor" size="small" />
          </div>
        </div>

        <!-- 右侧预览 + 代码 -->
        <div class="flex flex-col gap-3">
          <div
            v-if="mode === 'shadow'"
            class="h-64 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center p-6"
          >
            <div
              class="w-48 h-32 flex items-center justify-center text-sm font-medium text-slate-700"
              :style="{
                background: shadow.cardColor,
                borderRadius: `${shadow.radius}px`,
                boxShadow: shadowCssValue,
              }"
            >
              Shadow Preview
            </div>
          </div>

          <div
            v-else
            class="h-64 rounded-xl flex items-center justify-center p-6 relative overflow-hidden"
            style="background: linear-gradient(135deg, #4f46e5 0%, #ec4899 52%, #f59e0b 100%)"
          >
            <div class="w-24 h-24 rounded-full bg-white/30 absolute top-4 left-8" />
            <div class="w-32 h-32 rounded-full bg-cyan-300/35 absolute bottom-2 right-10" />
            <div
              class="w-60 h-36 p-5 flex flex-col justify-between text-white relative z-10"
              :style="glassStyle"
            >
              <div class="text-xs uppercase tracking-widest opacity-80">Glass Card</div>
              <div class="text-lg font-semibold">{{ isEn ? 'Glassmorphism Preview' : '毛玻璃拟态预览' }}</div>
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'CSS Code' : 'CSS 代码' }}</span>
              <el-button size="small" type="primary" @click="copy(activeCode)">{{ isEn ? 'Copy CSS' : '复制 CSS' }}</el-button>
            </div>
            <el-input :model-value="activeCode" type="textarea" :rows="6" readonly class="font-mono text-xs" />
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn
          ? 'Visually tune CSS box-shadow and Glassmorphism effects with built-in presets, live preview, and one-click CSS copy.'
          : '可视化调试 CSS box-shadow 阴影与 Glassmorphism 毛玻璃拟态效果，内置多套常用设计预设，实时预览卡片质感并一键复制标准 CSS 样式代码。'
        }}
      </el-text>
    </ToolDetail>
  </div>
</template>
