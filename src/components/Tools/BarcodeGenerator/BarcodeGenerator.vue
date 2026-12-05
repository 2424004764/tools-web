<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import JsBarcode from 'jsbarcode'
import JSZip from 'jszip'
import { useLocale } from '@/i18n'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'

const { isEn } = useLocale()

const info = reactive({
  title: '条形码生成器',
})

const mode = ref<'single' | 'batch'>('single')
const singleCode = ref('TOOL-2026-8888')
const batchInput = ref('SKU-2026-0001\nSKU-2026-0002\nSKU-2026-0003\nSKU-2026-0004')

const config = reactive({
  format: 'CODE128',
  width: 2,
  height: 80,
  displayValue: true,
  fontSize: 16,
  margin: 12,
  lineColor: '#111827',
  background: '#FFFFFF',
})

const formatOptions = computed(() => [
  { value: 'CODE128', label: isEn.value ? 'CODE128 (General Alphanumeric)' : 'CODE128（通用字母数字）', sample: 'TOOL-2026-8888' },
  { value: 'EAN13', label: isEn.value ? 'EAN-13 (13-digit Product Code)' : 'EAN-13（13位商品码）', sample: '6901234567892' },
  { value: 'EAN8', label: isEn.value ? 'EAN-8 (8-digit Product Code)' : 'EAN-8（8位商品码）', sample: '96385074' },
  { value: 'UPC', label: isEn.value ? 'UPC-A (12-digit North America)' : 'UPC-A（12位北美商品码）', sample: '123456789012' },
  { value: 'CODE39', label: isEn.value ? 'CODE39 (Uppercase Alphanumeric)' : 'CODE39（大写字母数字）', sample: 'CODE39-123' },
  { value: 'ITF14', label: isEn.value ? 'ITF-14 (14-digit Logistics Code)' : 'ITF-14（14位物流箱码）', sample: '10012345678902' },
])

const singleSvgRef = ref<SVGSVGElement | null>(null)
const singleError = ref('')

const renderSingle = () => {
  if (!singleSvgRef.value) return
  const val = singleCode.value.trim()
  if (!val) {
    singleSvgRef.value.innerHTML = ''
    singleError.value = ''
    return
  }
  try {
    JsBarcode(singleSvgRef.value, val, {
      format: config.format,
      width: config.width,
      height: config.height,
      displayValue: config.displayValue,
      fontSize: config.fontSize,
      margin: config.margin,
      lineColor: config.lineColor,
      background: config.background,
    })
    singleError.value = ''
  } catch (e: any) {
    singleSvgRef.value.innerHTML = ''
    singleError.value = isEn.value
      ? `Barcode content does not match ${config.format} specification: ${e?.message || e}`
      : `条形码内容不符合 ${config.format} 规范：${e?.message || e}`
  }
}

watch([singleCode, config], () => {
  if (mode.value === 'single') renderSingle()
})

watch(mode, async (m) => {
  if (m === 'single') {
    await nextTick()
    renderSingle()
  }
})

onMounted(() => {
  renderSingle()
})

const applyFormatSample = () => {
  const found = formatOptions.value.find((f) => f.value === config.format)
  if (found) singleCode.value = found.sample
}

const downloadSingleSvg = () => {
  if (!singleSvgRef.value || singleError.value) return
  const xml = new XMLSerializer().serializeToString(singleSvgRef.value)
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `barcode-${singleCode.value.trim()}.svg`
  a.click()
  URL.revokeObjectURL(url)
}

const renderToPngBlob = (value: string): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas')
    try {
      JsBarcode(canvas, value, {
        format: config.format,
        width: config.width,
        height: config.height,
        displayValue: config.displayValue,
        fontSize: config.fontSize,
        margin: config.margin,
        lineColor: config.lineColor,
        background: config.background,
      })
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error(isEn.value ? 'Failed to generate PNG' : 'PNG 生成失败'))
      }, 'image/png')
    } catch (e) {
      reject(e)
    }
  })
}

const downloadSinglePng = async () => {
  if (!singleCode.value.trim() || singleError.value) return
  try {
    const blob = await renderToPngBlob(singleCode.value.trim())
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `barcode-${singleCode.value.trim()}.png`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success(isEn.value ? 'PNG downloaded' : 'PNG 下载成功')
  } catch (e: any) {
    ElMessage.error(e?.message || (isEn.value ? 'Export failed' : '导出失败'))
  }
}

// 批量生成
interface BatchResult {
  code: string
  dataUrl: string
  error?: string
}

const batchResults = ref<BatchResult[]>([])
const batchGenerating = ref(false)

const generateBatch = () => {
  const lines = batchInput.value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 100)

  if (!lines.length) {
    ElMessage.warning(isEn.value ? 'Please enter at least one line of barcode content' : '请至少输入一行条形码内容')
    return
  }

  batchResults.value = lines.map((line) => {
    const canvas = document.createElement('canvas')
    try {
      JsBarcode(canvas, line, {
        format: config.format,
        width: config.width,
        height: config.height,
        displayValue: config.displayValue,
        fontSize: config.fontSize,
        margin: config.margin,
        lineColor: config.lineColor,
        background: config.background,
      })
      return { code: line, dataUrl: canvas.toDataURL('image/png') }
    } catch (e: any) {
      return { code: line, dataUrl: '', error: e?.message || (isEn.value ? 'Invalid format' : '格式不符合要求') }
    }
  })
  const okCount = batchResults.value.filter((i) => !i.error).length
  ElMessage.success(
    isEn.value ? `Generated ${okCount} / ${lines.length} barcodes` : `已生成 ${okCount} / ${lines.length} 个条形码`,
  )
}

const downloadBatchZip = async () => {
  const valid = batchResults.value.filter((i) => !i.error && i.dataUrl)
  if (!valid.length) return
  batchGenerating.value = true
  try {
    const zip = new JSZip()
    for (let i = 0; i < valid.length; i++) {
      const item = valid[i]
      const base64 = item.dataUrl.split(',')[1]
      const safeName = item.code.replace(/[^a-zA-Z0-9_-]/g, '_')
      zip.file(`${String(i + 1).padStart(3, '0')}-${safeName}.png`, base64, { base64: true })
    }
    const blob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `barcodes-${Date.now()}.zip`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success(isEn.value ? 'Batch barcode ZIP downloaded' : '批量条形码 ZIP 打包下载成功')
  } finally {
    batchGenerating.value = false
  }
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <!-- 模式与样式配置 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <el-radio-group v-model="mode" size="small">
          <el-radio-button label="single">{{ isEn ? 'Single' : '单条生成' }}</el-radio-button>
          <el-radio-button label="batch">{{ isEn ? 'Batch ZIP' : '批量生成打包' }}</el-radio-button>
        </el-radio-group>

        <div class="flex flex-wrap items-center gap-2">
          <el-select v-model="config.format" size="small" style="width: 220px" @change="applyFormatSample">
            <el-option v-for="f in formatOptions" :key="f.value" :label="f.label" :value="f.value" />
          </el-select>
          <el-checkbox v-model="config.displayValue" size="small">{{ isEn ? 'Show text' : '显示文字' }}</el-checkbox>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3 rounded-xl bg-gray-50 dark:bg-slate-800 text-xs">
        <div class="flex flex-col gap-1">
          <span class="text-gray-500">{{ isEn ? 'Bar Width' : '条宽' }} ({{ config.width }})</span>
          <el-slider v-model="config.width" :min="1" :max="4" :step="0.5" size="small" />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-gray-500">{{ isEn ? 'Height' : '高度' }} ({{ config.height }}px)</span>
          <el-slider v-model="config.height" :min="40" :max="160" :step="5" size="small" />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-gray-500">{{ isEn ? 'Font Size' : '字号' }} ({{ config.fontSize }}px)</span>
          <el-slider v-model="config.fontSize" :min="10" :max="28" size="small" />
        </div>
        <div class="flex items-center gap-2">
          <span class="text-gray-500">{{ isEn ? 'Bar Color' : '条码色' }}</span>
          <el-color-picker v-model="config.lineColor" size="small" />
        </div>
        <div class="flex items-center gap-2">
          <span class="text-gray-500">{{ isEn ? 'Background' : '背景色' }}</span>
          <el-color-picker v-model="config.background" size="small" />
        </div>
      </div>

      <!-- 单条模式 -->
      <div v-if="mode === 'single'" class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <el-input
            v-model="singleCode"
            :placeholder="isEn ? 'Enter barcode content...' : '输入条形码内容...'"
            style="max-width: 360px"
            clearable
          />
          <el-button type="primary" :disabled="!!singleError || !singleCode.trim()" @click="downloadSinglePng">
            {{ isEn ? 'Download PNG' : '下载 PNG' }}
          </el-button>
          <el-button :disabled="!!singleError || !singleCode.trim()" @click="downloadSingleSvg">
            {{ isEn ? 'Download SVG' : '下载 SVG' }}
          </el-button>
        </div>

        <el-alert v-if="singleError" :title="singleError" type="error" :closable="false" show-icon />

        <div class="p-6 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 flex items-center justify-center min-h-[180px] overflow-x-auto">
          <svg ref="singleSvgRef" />
        </div>
      </div>

      <!-- 批量模式 -->
      <div v-else class="space-y-4">
        <div class="flex flex-col gap-2">
          <span class="text-sm text-gray-600 dark:text-gray-300">{{ isEn ? 'Enter one code per line (up to 100):' : '每行输入一个编码（最多 100 条）：' }}</span>
          <el-input v-model="batchInput" type="textarea" :rows="6" class="font-mono text-sm" />
          <div class="flex gap-2">
            <el-button type="primary" size="small" @click="generateBatch">{{ isEn ? 'Generate Batch' : '立即批量生成' }}</el-button>
            <el-button
              type="success"
              size="small"
              :loading="batchGenerating"
              :disabled="!batchResults.some((i) => !i.error)"
              @click="downloadBatchZip"
            >
              {{ isEn ? 'Download All PNGs (ZIP)' : '打包下载全部 PNG (ZIP)' }}
            </el-button>
          </div>
        </div>

        <div v-if="batchResults.length" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div
            v-for="(item, idx) in batchResults"
            :key="idx"
            class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex flex-col items-center justify-center gap-2"
          >
            <img v-if="item.dataUrl" :src="item.dataUrl" class="max-w-full" :alt="item.code" />
            <span v-else class="text-xs text-red-500">{{ item.code }}：{{ item.error }}</span>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn
          ? 'Supports generating standard barcodes including CODE128, EAN-13, EAN-8, UPC-A, CODE39, and ITF-14. Customize size, colors, and text display, export single PNG/SVG files, or batch-generate up to 100 barcodes and download as a ZIP archive.'
          : '支持 CODE128、EAN-13、EAN-8、UPC-A、CODE39、ITF-14 等常见国际标准条形码生成，可自定义尺寸、颜色与文字显示，支持单条导出 PNG/SVG 以及最多 100 条批量生成并打包 ZIP 下载。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
