<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = computed(() => ({
  title: isEn.value ? 'SVG Optimizer' : 'SVG 压缩与优化',
}))

const SAMPLE_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: Design Tool 2026 -->
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" fill="none">
  <metadata>Sample icon metadata</metadata>
  <desc>An example SVG icon with redundant attributes</desc>
  <g id="empty-group"></g>
  <rect x="8.0000" y="8.0000" width="112.0000" height="112.0000" rx="24.00" fill="#EFF6FF" />
  <path d="M 36.000 84.000 L 64.000 32.000 L 92.000 84.000 Z" fill="#3B82F6" stroke="#1D4ED8" stroke-width="4.00" stroke-linejoin="round" />
  <circle cx="64.000" cy="68.000" r="8.000" fill="#FFFFFF" />
</svg>`

const svgInput = ref(SAMPLE_SVG)
const previewBg = ref<'checker' | 'light' | 'dark'>('checker')

const opts = reactive({
  removeXmlDecl: true,
  removeComments: true,
  removeMetadata: true,
  removeEmptyGroups: true,
  removeEditorAttrs: true,
  roundNumbers: true,
  precision: 2,
  minifyWhitespace: true,
})

function optimizeSvg(raw: string): { result: string; error: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { result: '', error: '' }

  try {
    let text = trimmed
    if (opts.removeXmlDecl) {
      text = text.replace(/<\?xml[\s\S]*?\?>/gi, '').replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    }
    if (opts.removeComments) {
      text = text.replace(/<!--[\s\S]*?-->/g, '')
    }

    const parser = new DOMParser()
    const doc = parser.parseFromString(text, 'image/svg+xml')
    const parserErr = doc.querySelector('parsererror')
    if (parserErr) {
      return { result: '', error: isEn.value ? 'Failed to parse SVG XML. Please check if tags are properly closed.' : 'SVG XML 解析失败，请检查标签是否闭合。' }
    }

    const svgEl = doc.documentElement
    if (svgEl.tagName.toLowerCase() !== 'svg') {
      return { result: '', error: isEn.value ? 'Root element is not <svg>.' : '根节点不是 <svg> 元素。' }
    }

    if (opts.removeMetadata) {
      doc.querySelectorAll('metadata, title, desc').forEach((n) => n.remove())
    }

    if (opts.removeEditorAttrs) {
      const editorPrefixes = ['inkscape:', 'sodipodi:', 'sketch:', 'xmlns:inkscape', 'xmlns:sodipodi', 'xmlns:sketch', 'data-name']
      const walk = (el: Element) => {
        Array.from(el.attributes).forEach((attr) => {
          if (editorPrefixes.some((p) => attr.name.startsWith(p))) {
            el.removeAttribute(attr.name)
          }
        })
        Array.from(el.children).forEach(walk)
      }
      walk(svgEl)
    }

    if (opts.removeEmptyGroups) {
      let changed = true
      while (changed) {
        changed = false
        doc.querySelectorAll('g, defs').forEach((g) => {
          if (g.children.length === 0 && !g.textContent?.trim()) {
            g.remove()
            changed = true
          }
        })
      }
    }

    if (opts.roundNumbers) {
      const p = Math.max(0, Math.min(4, opts.precision))
      const roundStr = (val: string) =>
        val.replace(/-?\d+\.\d+/g, (m) => {
          const num = Number(m)
          if (Number.isNaN(num)) return m
          return String(Number(num.toFixed(p)))
        })

      const numericAttrs = ['d', 'points', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'stroke-width', 'viewBox']
      const walkNum = (el: Element) => {
        for (const attrName of numericAttrs) {
          const v = el.getAttribute(attrName)
          if (v) el.setAttribute(attrName, roundStr(v))
        }
        Array.from(el.children).forEach(walkNum)
      }
      walkNum(svgEl)
    }

    let serialized = new XMLSerializer().serializeToString(svgEl)
    if (opts.minifyWhitespace) {
      serialized = serialized
        .replace(/>\s+</g, '><')
        .replace(/\s{2,}/g, ' ')
        .trim()
    }
    return { result: serialized, error: '' }
  } catch (e: any) {
    return { result: '', error: e?.message || (isEn.value ? 'Optimization failed' : '优化失败') }
  }
}

const optResult = computed(() => optimizeSvg(svgInput.value))
const optimizedSvg = computed(() => optResult.value.result)

const originalBytes = computed(() => new Blob([svgInput.value]).size)
const optimizedBytes = computed(() => new Blob([optimizedSvg.value]).size)
const savedPercent = computed(() => {
  if (!originalBytes.value || !optimizedBytes.value) return '0.0'
  return (((originalBytes.value - optimizedBytes.value) / originalBytes.value) * 100).toFixed(1)
})

const dataUri = computed(() => {
  if (!optimizedSvg.value) return ''
  return `data:image/svg+xml,${encodeURIComponent(optimizedSvg.value)}`
})

const cssBg = computed(() => (dataUri.value ? `background-image: url("${dataUri.value}");` : ''))

const handleFileUpload = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  svgInput.value = await file.text()
  ElMessage.success(isEn.value ? `Loaded ${file.name}` : `已加载 ${file.name}`)
}

const downloadSvg = () => {
  if (!optimizedSvg.value) return
  const blob = new Blob([optimizedSvg.value], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `optimized-${Date.now()}.svg`
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <!-- 操作与选项 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <label class="el-button el-button--primary el-button--small cursor-pointer">
            {{ isEn ? 'Upload SVG' : '上传 SVG 文件' }}
            <input type="file" accept=".svg,image/svg+xml" class="hidden" @change="handleFileUpload" />
          </label>
          <el-button size="small" @click="svgInput = SAMPLE_SVG">{{ isEn ? 'Sample SVG' : '示例 SVG' }}</el-button>
          <el-button size="small" @click="svgInput = ''">{{ isEn ? 'Clear' : '清空' }}</el-button>
        </div>

        <div class="flex flex-wrap items-center gap-2 text-xs">
          <el-tag type="info">{{ isEn ? 'Original' : '原始' }}: {{ originalBytes }} B</el-tag>
          <el-tag type="success">{{ isEn ? 'Optimized' : '优化后' }}: {{ optimizedBytes }} B ({{ isEn ? 'Saved' : '节省' }} {{ savedPercent }}%)</el-tag>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-4 p-3 rounded-xl bg-gray-50 dark:bg-slate-800 text-xs">
        <el-checkbox v-model="opts.removeXmlDecl" size="small">{{ isEn ? 'Remove XML decl' : '移除 XML 声明' }}</el-checkbox>
        <el-checkbox v-model="opts.removeComments" size="small">{{ isEn ? 'Remove comments' : '移除注释' }}</el-checkbox>
        <el-checkbox v-model="opts.removeMetadata" size="small">{{ isEn ? 'Remove metadata/desc' : '移除 metadata/desc' }}</el-checkbox>
        <el-checkbox v-model="opts.removeEmptyGroups" size="small">{{ isEn ? 'Remove empty groups' : '移除空分组' }}</el-checkbox>
        <el-checkbox v-model="opts.removeEditorAttrs" size="small">{{ isEn ? 'Remove editor attrs' : '移除编辑器冗余属性' }}</el-checkbox>
        <el-checkbox v-model="opts.minifyWhitespace" size="small">{{ isEn ? 'Minify whitespace' : '压缩空白' }}</el-checkbox>
        <div class="flex items-center gap-1.5">
          <el-checkbox v-model="opts.roundNumbers" size="small">{{ isEn ? 'Decimal precision' : '小数精度' }}</el-checkbox>
          <el-input-number v-model="opts.precision" :min="0" :max="4" size="small" style="width: 82px" />
        </div>
      </div>

      <!-- 预览与代码 -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div class="flex flex-col gap-2">
          <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Original SVG Code' : '原始 SVG 代码' }}</span>
          <el-input v-model="svgInput" type="textarea" :rows="14" class="font-mono text-xs" />
          <el-alert v-if="optResult.error" :title="optResult.error" type="error" :closable="false" show-icon />
        </div>

        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Visual Preview' : '可视化预览' }}</span>
            <el-radio-group v-model="previewBg" size="small">
              <el-radio-button label="checker">{{ isEn ? 'Checker' : '透明格' }}</el-radio-button>
              <el-radio-button label="light">{{ isEn ? 'Light' : '浅色' }}</el-radio-button>
              <el-radio-button label="dark">{{ isEn ? 'Dark' : '深色' }}</el-radio-button>
            </el-radio-group>
          </div>
          <div
            class="flex-1 min-h-[300px] rounded-xl border border-gray-200 dark:border-slate-700 flex items-center justify-center p-4 overflow-hidden"
            :class="{
              'svg-checker': previewBg === 'checker',
              'bg-white': previewBg === 'light',
              'bg-slate-900': previewBg === 'dark',
            }"
          >
            <img v-if="dataUri" :src="dataUri" class="max-w-full max-h-64 object-contain" alt="SVG preview" />
            <span v-else class="text-xs text-gray-400">{{ isEn ? 'No preview' : '暂无预览' }}</span>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Optimized SVG' : '优化后 SVG' }}</span>
            <div class="flex gap-1.5">
              <el-button size="small" type="primary" :disabled="!optimizedSvg" @click="copy(optimizedSvg)">
                {{ isEn ? 'Copy SVG' : '复制 SVG' }}
              </el-button>
              <el-button size="small" :disabled="!optimizedSvg" @click="downloadSvg">{{ isEn ? 'Download' : '下载' }}</el-button>
            </div>
          </div>
          <el-input :model-value="optimizedSvg" type="textarea" :rows="10" readonly class="font-mono text-xs" />
          <div class="flex flex-wrap gap-2 mt-1">
            <el-button size="small" :disabled="!dataUri" @click="copy(dataUri)">{{ isEn ? 'Copy Data URI' : '复制 Data URI' }}</el-button>
            <el-button size="small" :disabled="!cssBg" @click="copy(cssBg)">{{ isEn ? 'Copy CSS Background' : '复制 CSS 背景' }}</el-button>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{
          isEn
            ? 'Client-side SVG optimizer and compressor: automatically strips XML declarations, comments, metadata, empty groups, and redundant editor attributes, rounds numeric precision, and minifies whitespace. Compare compression ratio in real time and copy SVG source, Data URI, or CSS background-image in one click.'
            : '纯前端 SVG 精简与压缩工具：自动剔除 XML 声明、注释、元数据、空分组与设计软件冗余属性，压缩坐标小数精度并折叠空白，实时对比压缩率，一键复制 SVG 源码、Data URI 或 CSS background-image 代码。'
        }}
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
.svg-checker {
  background-image: linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
    linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
    linear-gradient(-45deg, transparent 75%, #e5e7eb 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
  background-color: #ffffff;
}
</style>
