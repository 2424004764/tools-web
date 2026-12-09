<script setup lang="ts">
import { computed, ref } from 'vue'
import { colord } from 'colord'
import { useLocale } from '@/i18n'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import {
  FLAT_DESIGN_COLORS,
  HTML_COLOR_GROUPS,
  HTML_NAMED_COLORS,
  MATERIAL_DESIGN_ROWS,
  WEB_PALETTE_PRESETS,
  type HtmlColorItem,
} from './htmlColorsData'

const { isEn } = useLocale()

const pageTitle = computed(() => (isEn.value ? 'HTML Color Chart' : 'HTML 颜色表'))

// HSV 状态（驱动 2D 取色画布和色相滑块）
const hue = ref(217) // 0 - 360
const sat = ref(76) // 0 - 100 (HSV S)
const val = ref(96) // 0 - 100 (HSV V)

const hexInput = ref('#3B82F6')
const searchQuery = ref('')
const activeGroup = ref<string>('all')
const activeChartTab = ref<'named' | 'flat' | 'material' | 'palettes'>('named')
const activeHarmonyTab = ref<'harmonies' | 'shades' | 'tints' | 'tones'>('harmonies')
const viewMode = ref<'grid' | 'list'>('grid')
const recentColors = ref<string[]>(['#3B82F6', '#FF6347', '#1ABC9C', '#9B59B6', '#F1C40F'])

const svPanelRef = ref<HTMLElement | null>(null)
const hueSliderRef = ref<HTMLElement | null>(null)

const currentColor = computed(() => colord({ h: hue.value, s: sat.value, v: val.value }))
const normalizedHex = computed(() => currentColor.value.toHex().toUpperCase())
const rgbObj = computed(() => currentColor.value.toRgb())
const hslObj = computed(() => currentColor.value.toHsl())
const rgbString = computed(() => currentColor.value.toRgbString())
const hslString = computed(() => currentColor.value.toHslString())

const matchedNamedColor = computed(() =>
  HTML_NAMED_COLORS.find((item) => item.hex.toUpperCase() === normalizedHex.value)
)

const isDarkColor = (hex: string) => colord(hex).isDark()

function syncFromHex(hex: string, recordRecent = false) {
  const c = colord(hex)
  if (!c.isValid()) return
  const hsv = c.toHsv()
  hue.value = Math.round(hsv.h)
  sat.value = Math.round(hsv.s)
  val.value = Math.round(hsv.v)
  const upper = c.toHex().toUpperCase()
  hexInput.value = upper
  if (recordRecent) {
    addRecent(upper)
  }
}

function addRecent(hex: string) {
  const upper = hex.toUpperCase()
  recentColors.value = [upper, ...recentColors.value.filter((c) => c !== upper)].slice(0, 12)
}

function handleHexInputChange(v: string) {
  hexInput.value = v
  const trimmed = v.trim()
  const candidate = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(candidate)) {
    syncFromHex(candidate, true)
  }
}

function updateRgbChannel(channel: 'r' | 'g' | 'b', num: number) {
  const clamped = Math.max(0, Math.min(255, Math.round(num || 0)))
  const next = { ...rgbObj.value, [channel]: clamped }
  syncFromHex(colord(next).toHex())
}

// 2D SV 画布拖拽取色
function updateSvFromPointer(e: PointerEvent) {
  const el = svPanelRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left))
  const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top))
  sat.value = Math.round((x / rect.width) * 100)
  val.value = Math.round((1 - y / rect.height) * 100)
  hexInput.value = normalizedHex.value
}

function onSvPointerDown(e: PointerEvent) {
  const el = svPanelRef.value
  if (!el) return
  el.setPointerCapture(e.pointerId)
  updateSvFromPointer(e)
}

function onSvPointerMove(e: PointerEvent) {
  if (e.buttons === 1) {
    updateSvFromPointer(e)
  }
}

function onSvPointerUp() {
  addRecent(normalizedHex.value)
}

// 竖向色相滑块拖拽
function updateHueFromPointer(e: PointerEvent) {
  const el = hueSliderRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top))
  hue.value = Math.round((y / rect.height) * 360) % 360
  hexInput.value = normalizedHex.value
}

function onHuePointerDown(e: PointerEvent) {
  const el = hueSliderRef.value
  if (!el) return
  el.setPointerCapture(e.pointerId)
  updateHueFromPointer(e)
}

function onHuePointerMove(e: PointerEvent) {
  if (e.buttons === 1) {
    updateHueFromPointer(e)
  }
}

function onHuePointerUp() {
  addRecent(normalizedHex.value)
}

function copyValue(text: string, hexForRecent?: string) {
  copy(text)
  if (hexForRecent) {
    addRecent(hexForRecent)
  }
}

function pickRandomColor() {
  const randomH = Math.floor(Math.random() * 360)
  const randomS = 45 + Math.floor(Math.random() * 50) // 45-94 避免过灰
  const randomV = 55 + Math.floor(Math.random() * 42) // 55-96 避免过暗
  const hex = colord({ h: randomH, s: randomS, v: randomV }).toHex().toUpperCase()
  syncFromHex(hex, true)
}

// 色彩和谐方案（参考 htmlcolorcodes.com Color Harmonies）
const harmonies = computed(() => {
  const { h, s, l } = hslObj.value
  const make = (offset: number) =>
    colord({ h: (h + offset + 360) % 360, s, l }).toHex().toUpperCase()
  return [
    {
      title: isEn.value ? 'Complementary' : '互补色',
      colors: [normalizedHex.value, make(180)],
    },
    {
      title: isEn.value ? 'Analogous' : '类似色',
      colors: [make(-30), normalizedHex.value, make(30)],
    },
    {
      title: isEn.value ? 'Triadic' : '三角色',
      colors: [normalizedHex.value, make(120), make(240)],
    },
    {
      title: isEn.value ? 'Tetradic' : '四角色',
      colors: [normalizedHex.value, make(90), make(180), make(270)],
    },
  ]
})

// Shades（逐渐混入黑色）、Tints（逐渐混入白色）、Tones（逐渐降低饱和度）
const shadesList = computed(() => {
  const { h, s, l } = hslObj.value
  return Array.from({ length: 10 }, (_, i) => {
    const nextL = Math.max(4, Math.round(l * (1 - i * 0.1)))
    return colord({ h, s, l: nextL }).toHex().toUpperCase()
  })
})

const tintsList = computed(() => {
  const { h, s, l } = hslObj.value
  return Array.from({ length: 10 }, (_, i) => {
    const nextL = Math.min(98, Math.round(l + (100 - l) * (i * 0.1)))
    return colord({ h, s, l: nextL }).toHex().toUpperCase()
  })
})

const tonesList = computed(() => {
  const { h, s, l } = hslObj.value
  return Array.from({ length: 10 }, (_, i) => {
    const nextS = Math.max(0, Math.round(s * (1 - i * 0.1)))
    return colord({ h, s: nextS, l }).toHex().toUpperCase()
  })
})

const filteredColors = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return HTML_NAMED_COLORS.filter((item) => {
    if (activeGroup.value !== 'all' && item.group !== activeGroup.value) {
      return false
    }
    if (!q) return true
    return (
      item.name.toLowerCase().includes(q) ||
      item.zh.toLowerCase().includes(q) ||
      item.hex.toLowerCase().includes(q)
    )
  })
})

function selectNamedColor(item: HtmlColorItem) {
  syncFromHex(item.hex, true)
}

const pureHueHex = computed(() => colord({ h: hue.value, s: 100, v: 100 }).toHex())
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="pageTitle" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-6">
      <!-- 核心交互式 2D 取色器（对标 htmlcolorcodes.com） -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <!-- 左侧：2D 饱和度/明度画布 + 竖向色相条 -->
        <div class="lg:col-span-7 flex gap-3">
          <div
            ref="svPanelRef"
            class="relative flex-1 h-64 sm:h-72 rounded-2xl overflow-hidden cursor-crosshair select-none touch-none border border-gray-200 dark:border-slate-700"
            :style="{ backgroundColor: pureHueHex }"
            @pointerdown="onSvPointerDown"
            @pointermove="onSvPointerMove"
            @pointerup="onSvPointerUp"
          >
            <div class="absolute inset-0 bg-gradient-to-r from-white to-transparent" />
            <div class="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
            <!-- 取色圆环 -->
            <div
              class="absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.45)] pointer-events-none"
              :style="{
                left: `${sat}%`,
                top: `${100 - val}%`,
                backgroundColor: normalizedHex,
              }"
            />
          </div>

          <!-- 竖向色相滑块 -->
          <div
            ref="hueSliderRef"
            class="relative w-8 sm:w-9 h-64 sm:h-72 rounded-2xl cursor-ns-resize select-none touch-none border border-gray-200 dark:border-slate-700 shrink-0"
            style="background: linear-gradient(to bottom, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)"
            @pointerdown="onHuePointerDown"
            @pointermove="onHuePointerMove"
            @pointerup="onHuePointerUp"
          >
            <div
              class="absolute left-0 right-0 h-2.5 -mt-1.25 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.45)] pointer-events-none"
              :style="{ top: `${(hue / 360) * 100}%`, backgroundColor: pureHueHex }"
            />
          </div>
        </div>

        <!-- 右侧：实时色块 + HEX/RGB/HSL 数值与一键复制 -->
        <div class="lg:col-span-5 flex flex-col justify-between gap-3">
          <!-- 当前颜色预览卡 -->
          <div
            class="rounded-2xl p-4 border border-gray-200 dark:border-slate-700 flex items-center justify-between gap-3 transition-colors"
            :style="{ backgroundColor: normalizedHex, color: isDarkColor(normalizedHex) ? '#FFFFFF' : '#111827' }"
          >
            <div class="min-w-0">
              <div class="text-2xl font-bold font-mono tracking-wide">{{ normalizedHex }}</div>
              <div class="text-xs opacity-85 mt-0.5 truncate">
                <template v-if="matchedNamedColor">
                  {{ matchedNamedColor.name }}
                  <span v-if="!isEn">（{{ matchedNamedColor.zh }}）</span>
                </template>
                <template v-else>
                  {{ rgbString }}
                </template>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-black/15 hover:bg-black/25 transition-colors cursor-pointer"
                @click="pickRandomColor"
              >
                {{ isEn ? 'Random' : '随机颜色' }}
              </button>
              <button
                type="button"
                class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-black/15 hover:bg-black/25 transition-colors cursor-pointer"
                @click="copyValue(normalizedHex, normalizedHex)"
              >
                {{ isEn ? 'Copy HEX' : '复制 HEX' }}
              </button>
            </div>
          </div>

          <!-- HEX 可编辑输入 -->
          <div class="grid grid-cols-1 gap-2">
            <div class="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700/80">
              <span class="text-xs font-semibold text-gray-500 w-10 shrink-0">HEX</span>
              <el-input
                :model-value="hexInput"
                size="small"
                class="font-mono flex-1"
                @update:model-value="handleHexInputChange"
              />
              <el-button size="small" link type="primary" @click="copyValue(normalizedHex, normalizedHex)">
                {{ isEn ? 'Copy' : '复制' }}
              </el-button>
            </div>

            <!-- RGB 可编辑输入 -->
            <div class="flex items-center gap-2 p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700/80">
              <span class="text-xs font-semibold text-gray-500 w-10 shrink-0">RGB</span>
              <div class="grid grid-cols-3 gap-1.5 flex-1">
                <el-input-number
                  :model-value="rgbObj.r"
                  :min="0"
                  :max="255"
                  :controls="false"
                  size="small"
                  class="!w-full"
                  @update:model-value="(v) => updateRgbChannel('r', Number(v))"
                />
                <el-input-number
                  :model-value="rgbObj.g"
                  :min="0"
                  :max="255"
                  :controls="false"
                  size="small"
                  class="!w-full"
                  @update:model-value="(v) => updateRgbChannel('g', Number(v))"
                />
                <el-input-number
                  :model-value="rgbObj.b"
                  :min="0"
                  :max="255"
                  :controls="false"
                  size="small"
                  class="!w-full"
                  @update:model-value="(v) => updateRgbChannel('b', Number(v))"
                />
              </div>
              <el-button size="small" link type="primary" @click="copyValue(rgbString, normalizedHex)">
                {{ isEn ? 'Copy' : '复制' }}
              </el-button>
            </div>

            <!-- HSL 一键复制 -->
            <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700/80">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-xs font-semibold text-gray-500 w-10 shrink-0">HSL</span>
                <span class="text-xs sm:text-sm font-mono text-gray-800 dark:text-gray-100 truncate">{{ hslString }}</span>
              </div>
              <el-button size="small" link type="primary" @click="copyValue(hslString, normalizedHex)">
                {{ isEn ? 'Copy' : '复制' }}
              </el-button>
            </div>

            <!-- HTML / CSS 快捷复制 -->
            <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700/80">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-xs font-semibold text-gray-500 w-10 shrink-0">HTML</span>
                <span class="text-xs font-mono text-gray-700 dark:text-gray-200 truncate">
                  style="color: {{ normalizedHex }};"
                </span>
              </div>
              <el-button
                size="small"
                link
                type="primary"
                @click="copyValue(`style=&quot;color: ${normalizedHex};&quot;`, normalizedHex)"
              >
                {{ isEn ? 'Copy' : '复制' }}
              </el-button>
            </div>
          </div>
        </div>
      </div>

      <!-- 最近使用 -->
      <div v-if="recentColors.length" class="flex flex-wrap items-center gap-2">
        <span class="text-xs text-gray-500 dark:text-gray-400 shrink-0">
          {{ isEn ? 'Recent:' : '最近使用：' }}
        </span>
        <button
          v-for="hex in recentColors"
          :key="hex"
          type="button"
          class="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:border-blue-400 text-xs font-mono text-gray-700 dark:text-gray-200 cursor-pointer transition-colors"
          @click="syncFromHex(hex); copyValue(hex)"
        >
          <span class="w-3.5 h-3.5 rounded-sm border border-black/10" :style="{ backgroundColor: hex }" />
          <span>{{ hex }}</span>
        </button>
      </div>

      <!-- 配色和谐方案 & 明暗/灰度梯度（Harmonies / Shades / Tints / Tones） -->
      <div class="space-y-3 pt-2 border-t border-gray-100 dark:border-slate-800">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-sm font-semibold text-gray-800 dark:text-gray-100">
            {{ isEn ? 'Color Harmonies & Variations' : '智能配色方案与色阶（点击色块选中并复制）' }}
          </div>
          <el-radio-group v-model="activeHarmonyTab" size="small">
            <el-radio-button value="harmonies">{{ isEn ? 'Harmonies' : '配色方案' }}</el-radio-button>
            <el-radio-button value="shades">{{ isEn ? 'Shades' : '暗度 Shades' }}</el-radio-button>
            <el-radio-button value="tints">{{ isEn ? 'Tints' : '明度 Tints' }}</el-radio-button>
            <el-radio-button value="tones">{{ isEn ? 'Tones' : '灰度 Tones' }}</el-radio-button>
          </el-radio-group>
        </div>

        <div v-if="activeHarmonyTab === 'harmonies'" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div
            v-for="h in harmonies"
            :key="h.title"
            class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/80 border border-gray-100 dark:border-slate-700/80 space-y-2"
          >
            <div class="text-xs font-medium text-gray-700 dark:text-gray-200">{{ h.title }}</div>
            <div class="flex rounded-lg overflow-hidden border border-black/10">
              <button
                v-for="hex in h.colors"
                :key="hex"
                type="button"
                class="flex-1 h-12 flex items-end justify-center pb-1 text-[10px] font-mono cursor-pointer transition-opacity hover:opacity-90"
                :style="{ backgroundColor: hex, color: isDarkColor(hex) ? '#FFFFFF' : '#111827' }"
                :title="hex"
                @click="syncFromHex(hex, true); copyValue(hex)"
              >
                <span>{{ hex }}</span>
              </button>
            </div>
          </div>
        </div>

        <div
          v-else
          class="grid grid-cols-5 sm:grid-cols-10 rounded-xl overflow-hidden border border-gray-200 dark:border-slate-700"
        >
          <button
            v-for="hex in activeHarmonyTab === 'shades' ? shadesList : activeHarmonyTab === 'tints' ? tintsList : tonesList"
            :key="hex"
            type="button"
            class="h-14 flex items-end justify-center pb-1.5 text-[10px] font-mono cursor-pointer transition-transform hover:scale-105"
            :style="{ backgroundColor: hex, color: isDarkColor(hex) ? '#FFFFFF' : '#111827' }"
            :title="hex"
            @click="syncFromHex(hex, true); copyValue(hex)"
          >
            <span>{{ hex }}</span>
          </button>
        </div>
      </div>

      <!-- 多套色卡库切换（HTML Color Names / Flat Design / Material Design / Web Palettes） -->
      <div class="space-y-4 pt-2 border-t border-gray-100 dark:border-slate-800">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <el-radio-group v-model="activeChartTab" size="small">
            <el-radio-button value="named">
              {{ isEn ? 'HTML Color Names (140)' : 'HTML 标准色 (140)' }}
            </el-radio-button>
            <el-radio-button value="flat">
              {{ isEn ? 'Flat Design' : '扁平化色卡' }}
            </el-radio-button>
            <el-radio-button value="material">
              {{ isEn ? 'Material Design' : 'Material 色卡' }}
            </el-radio-button>
            <el-radio-button value="palettes">
              {{ isEn ? 'Web Palettes' : '常用网页配色' }}
            </el-radio-button>
          </el-radio-group>

          <div v-if="activeChartTab === 'named'" class="flex items-center gap-2 w-full sm:w-auto">
            <el-input
              v-model="searchQuery"
              clearable
              size="small"
              class="sm:w-64"
              :placeholder="isEn ? 'Search name or #HEX (e.g. coral, #FF)...' : '搜索英文名、中文名或 #HEX（如 coral / 珊瑚）'"
            />
            <el-radio-group v-model="viewMode" size="small" class="shrink-0">
              <el-radio-button value="grid">{{ isEn ? 'Grid' : '色卡' }}</el-radio-button>
              <el-radio-button value="list">{{ isEn ? 'List' : '列表' }}</el-radio-button>
            </el-radio-group>
          </div>
        </div>

        <!-- Tab 1: W3C 140 种标准 HTML 颜色 -->
        <template v-if="activeChartTab === 'named'">
          <div class="flex flex-wrap gap-1.5">
            <el-button
              v-for="g in HTML_COLOR_GROUPS"
              :key="g.key"
              size="small"
              :type="activeGroup === g.key ? 'primary' : 'default'"
              :plain="activeGroup !== g.key"
              @click="activeGroup = g.key"
            >
              {{ isEn ? g.labelEn : g.label }}
            </el-button>
          </div>

          <div
            v-if="viewMode === 'grid'"
            class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5"
          >
            <div
              v-for="item in filteredColors"
              :key="item.name"
              class="rounded-xl overflow-hidden border transition-all cursor-pointer hover:-translate-y-0.5 hover:shadow-md"
              :class="
                normalizedHex === item.hex.toUpperCase()
                  ? 'border-blue-500 ring-2 ring-blue-500/20'
                  : 'border-gray-200 dark:border-slate-700'
              "
              @click="selectNamedColor(item)"
            >
              <div class="h-14 flex items-end justify-end p-1.5" :style="{ backgroundColor: item.hex }">
                <button
                  type="button"
                  class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-black/25 hover:bg-black/40 text-white cursor-pointer"
                  @click.stop="selectNamedColor(item); copyValue(item.hex, item.hex)"
                >
                  {{ item.hex }}
                </button>
              </div>
              <div class="p-2 bg-white dark:bg-slate-800/90">
                <div class="text-xs font-semibold text-gray-800 dark:text-gray-100 truncate" :title="item.name">
                  {{ item.name }}
                </div>
                <div class="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                  {{ isEn ? colord(item.hex).toRgbString() : item.zh }}
                </div>
              </div>
            </div>
          </div>

          <div v-else class="overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-700">
            <table class="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr class="bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-700">
                  <th class="py-2.5 px-3">{{ isEn ? 'Swatch' : '色块' }}</th>
                  <th class="py-2.5 px-3">{{ isEn ? 'HTML Name' : '颜色名' }}</th>
                  <th v-if="!isEn" class="py-2.5 px-3">中文名</th>
                  <th class="py-2.5 px-3">HEX</th>
                  <th class="py-2.5 px-3">RGB</th>
                  <th class="py-2.5 px-3 text-right">{{ isEn ? 'Action' : '操作' }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                <tr
                  v-for="item in filteredColors"
                  :key="item.name"
                  class="hover:bg-gray-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                  @click="selectNamedColor(item)"
                >
                  <td class="py-2 px-3">
                    <span
                      class="inline-block w-8 h-5 rounded border border-black/15 align-middle"
                      :style="{ backgroundColor: item.hex }"
                    />
                  </td>
                  <td class="py-2 px-3 font-mono font-medium text-gray-800 dark:text-gray-100">{{ item.name }}</td>
                  <td v-if="!isEn" class="py-2 px-3 text-gray-600 dark:text-gray-300">{{ item.zh }}</td>
                  <td class="py-2 px-3 font-mono text-gray-700 dark:text-gray-200">{{ item.hex }}</td>
                  <td class="py-2 px-3 font-mono text-gray-500 dark:text-gray-400">{{ colord(item.hex).toRgbString() }}</td>
                  <td class="py-2 px-3 text-right">
                    <el-button
                      size="small"
                      link
                      type="primary"
                      @click.stop="selectNamedColor(item); copyValue(item.hex, item.hex)"
                    >
                      {{ isEn ? 'Copy HEX' : '复制 HEX' }}
                    </el-button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="filteredColors.length === 0" class="py-10 text-center text-sm text-gray-400">
            {{ isEn ? 'No matching colors found.' : '未找到匹配的颜色，请尝试其他关键词' }}
          </div>
        </template>

        <!-- Tab 2: Flat Design 扁平化色卡 -->
        <div
          v-else-if="activeChartTab === 'flat'"
          class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3"
        >
          <button
            v-for="item in FLAT_DESIGN_COLORS"
            :key="item.hex"
            type="button"
            class="h-20 rounded-xl p-3 flex flex-col justify-between text-left transition-transform hover:-translate-y-0.5 cursor-pointer border border-black/10"
            :style="{ backgroundColor: item.hex, color: isDarkColor(item.hex) ? '#FFFFFF' : '#111827' }"
            @click="syncFromHex(item.hex, true); copyValue(item.hex)"
          >
            <span class="text-xs font-semibold">{{ item.name }}</span>
            <span class="text-xs font-mono opacity-85">{{ item.hex }}</span>
          </button>
        </div>

        <!-- Tab 3: Material Design 色卡 -->
        <div v-else-if="activeChartTab === 'material'" class="space-y-2">
          <div
            v-for="row in MATERIAL_DESIGN_ROWS"
            :key="row.name"
            class="flex items-center gap-2"
          >
            <span class="w-20 text-xs font-medium text-gray-600 dark:text-gray-300 shrink-0">{{ row.name }}</span>
            <div class="grid grid-cols-5 sm:grid-cols-10 flex-1 rounded-lg overflow-hidden border border-black/10">
              <button
                v-for="hex in row.shades"
                :key="hex"
                type="button"
                class="h-9 flex items-center justify-center text-[10px] font-mono cursor-pointer transition-transform hover:scale-105"
                :style="{ backgroundColor: hex, color: isDarkColor(hex) ? '#FFFFFF' : '#111827' }"
                :title="hex"
                @click="syncFromHex(hex, true); copyValue(hex)"
              >
                <span class="opacity-0 hover:opacity-100 transition-opacity">{{ hex.slice(1) }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Tab 4: 常用网页配色组合 -->
        <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div
            v-for="palette in WEB_PALETTE_PRESETS"
            :key="palette.name"
            class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/80 border border-gray-100 dark:border-slate-700/80 space-y-2"
          >
            <div class="text-xs font-medium text-gray-700 dark:text-gray-200">
              {{ isEn ? palette.nameEn : palette.name }}
            </div>
            <div class="grid grid-cols-5 rounded-lg overflow-hidden border border-black/10">
              <button
                v-for="hex in palette.colors"
                :key="hex"
                type="button"
                class="h-12 flex items-end justify-center pb-1 text-[10px] font-mono cursor-pointer transition-opacity hover:opacity-90"
                :style="{ backgroundColor: hex, color: isDarkColor(hex) ? '#FFFFFF' : '#111827' }"
                :title="hex"
                @click="syncFromHex(hex, true); copyValue(hex)"
              >
                <span>{{ hex.slice(1) }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail
      :title="isEn ? 'About HTML Colors' : '关于 HTML 颜色表'"
      :desc="
        isEn
          ? 'Interactive HTML color picker with 2D saturation/brightness canvas, hue slider, editable HEX/RGB/HSL values, color harmonies (complementary, analogous, triadic, tetradic), shades/tints/tones, plus 140 standard HTML color names, Flat Design & Material Design charts.'
          : '交互式 HTML 颜色选择器与色卡库，提供 2D 拖拽取色画布、色相滑块、HEX/RGB/HSL 双向编辑、互补/类似/三角/四角配色方案与明暗灰度梯度，内置 W3C 140 种标准 HTML 颜色名、Flat Design 与 Material Design 色卡，一键复制颜色代码。'
      "
    />
  </div>
</template>
