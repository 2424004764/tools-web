<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { colord } from 'colord'
import { useLocale } from '@/i18n'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'

const { isEn } = useLocale()

const info = reactive({
  title: 'WCAG 颜色对比度',
})

const fgColor = ref('#1E293B')
const bgColor = ref('#FFFFFF')

const presets = computed(() => [
  { name: isEn.value ? 'Classic B&W' : '经典黑白', fg: '#111827', bg: '#FFFFFF' },
  { name: isEn.value ? 'Dark Slate' : '暗夜蓝白', fg: '#F8FAFC', bg: '#0F172A' },
  { name: isEn.value ? 'Primary Button' : '主色按钮', fg: '#FFFFFF', bg: '#2563EB' },
  { name: isEn.value ? 'Low-Contrast Gray' : '浅灰低对比', fg: '#94A3B8', bg: '#F8FAFC' },
  { name: isEn.value ? 'Warm Eye-Care' : '暖色护眼', fg: '#3F2E1E', bg: '#FEF3C7' },
])

function relativeLuminance(hex: string): number {
  const c = colord(hex)
  const { r, g, b } = c.toRgb()
  const toLinear = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
}

const ratio = computed(() => {
  const l1 = relativeLuminance(fgColor.value)
  const l2 = relativeLuminance(bgColor.value)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2))
})

const levels = computed(() => [
  { label: isEn.value ? 'WCAG AA Normal Text (≥ 4.5:1)' : 'WCAG AA 常规正文 (≥ 4.5:1)', pass: ratio.value >= 4.5 },
  { label: isEn.value ? 'WCAG AA Large Text / UI (≥ 3.0:1)' : 'WCAG AA 大号文字 / UI 组件 (≥ 3.0:1)', pass: ratio.value >= 3.0 },
  { label: isEn.value ? 'WCAG AAA Normal Text (≥ 7.0:1)' : 'WCAG AAA 常规正文 (≥ 7.0:1)', pass: ratio.value >= 7.0 },
  { label: isEn.value ? 'WCAG AAA Large Text (≥ 4.5:1)' : 'WCAG AAA 大号文字 (≥ 4.5:1)', pass: ratio.value >= 4.5 },
])

const ratingLabel = computed(() => {
  if (ratio.value >= 7) return { text: isEn.value ? 'Excellent (AAA)' : '极佳 (AAA)', type: 'success' as const }
  if (ratio.value >= 4.5) return { text: isEn.value ? 'Good (AA)' : '良好 (AA)', type: 'success' as const }
  if (ratio.value >= 3) return { text: isEn.value ? 'Large Text Only' : '仅大字可用', type: 'warning' as const }
  return { text: isEn.value ? 'Fail' : '不达标', type: 'danger' as const }
})

const swapColors = () => {
  const tmp = fgColor.value
  fgColor.value = bgColor.value
  bgColor.value = tmp
}

const copyCss = () => {
  copy(`color: ${fgColor.value};\nbackground-color: ${bgColor.value}; /* Contrast ${ratio.value}:1 */`)
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-1.5">
          <el-button
            v-for="p in presets"
            :key="p.name"
            size="small"
            @click="fgColor = p.fg; bgColor = p.bg"
          >
            {{ p.name }}
          </el-button>
        </div>
        <div class="flex gap-2">
          <el-button size="small" @click="swapColors">{{ isEn ? 'Swap Colors' : '互换前景/背景' }}</el-button>
          <el-button size="small" type="primary" @click="copyCss">{{ isEn ? 'Copy CSS' : '复制 CSS' }}</el-button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-2">
          <div class="text-xs text-gray-500">{{ isEn ? 'Text / Foreground' : '文字 / 前景色' }}</div>
          <div class="flex items-center gap-2">
            <el-color-picker v-model="fgColor" />
            <el-input v-model="fgColor" size="small" class="font-mono" />
          </div>
        </div>

        <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-2">
          <div class="text-xs text-gray-500">{{ isEn ? 'Background' : '背景色' }}</div>
          <div class="flex items-center gap-2">
            <el-color-picker v-model="bgColor" />
            <el-input v-model="bgColor" size="small" class="font-mono" />
          </div>
        </div>

        <div class="p-4 rounded-xl border border-gray-200 dark:border-slate-700 text-center space-y-1">
          <div class="text-xs text-gray-500">{{ isEn ? 'Contrast Ratio' : '对比度比值' }}</div>
          <div class="text-3xl font-mono font-bold text-gray-900 dark:text-white">{{ ratio }} : 1</div>
          <el-tag :type="ratingLabel.type" size="small">{{ ratingLabel.text }}</el-tag>
        </div>
      </div>

      <!-- 实时排版预览 -->
      <div
        class="p-6 rounded-xl border border-gray-200 dark:border-slate-700 space-y-3 transition-colors"
        :style="{ color: fgColor, backgroundColor: bgColor }"
      >
        <div class="text-2xl font-bold">{{ isEn ? 'Large Heading Sample (24px Bold)' : '大号标题示例 Large Heading (24px Bold)' }}</div>
        <div class="text-base leading-relaxed">
          {{ isEn
            ? 'This is a normal body text preview. Strong color contrast greatly improves readability on web and mobile apps in bright sunlight, dim environments, and for users with visual impairments, following W3C WCAG 2.1 accessibility guidelines.'
            : '这是一段常规正文排版预览。良好的色彩对比度可以显著提升网页与移动应用在强光、暗光及视障场景下的可读性，符合 W3C WCAG 2.1 无障碍设计规范。' }}
        </div>
        <div class="text-xs opacity-90">{{ isEn ? 'Small Caption Text (12px)' : '小号辅助说明文字 Caption Text (12px)' }}</div>
      </div>

      <!-- 标准校验清单 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          v-for="item in levels"
          :key="item.label"
          class="p-3 rounded-xl border flex items-center justify-between text-sm"
          :class="
            item.pass
              ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30'
              : 'border-rose-200 bg-rose-50/60 dark:border-rose-800 dark:bg-rose-950/30'
          "
        >
          <span>{{ item.label }}</span>
          <el-tag :type="item.pass ? 'success' : 'danger'" size="small">
            {{ item.pass ? (isEn ? 'PASS' : '通过 PASS') : (isEn ? 'FAIL' : '未通过 FAIL') }}
          </el-tag>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn
          ? 'Calculates relative luminance and contrast ratio between foreground and background colors per W3C WCAG 2.1, checking AA and AAA compliance in real time with a live typography preview.'
          : '依据 W3C WCAG 2.1 标准计算前景色与背景色的相对亮度与对比度比值，实时校验 AA / AAA 无障碍规范达标情况并提供正文与大号标题直观预览。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
