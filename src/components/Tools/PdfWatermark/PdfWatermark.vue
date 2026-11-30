<script setup lang="ts">
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { PDFDocument } from 'pdf-lib'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'

const info = reactive({
  title: 'PDF 文字水印',
})

const pdfBytes = ref<Uint8Array | null>(null)
const pdfName = ref('')
const pageCount = ref(0)
const processing = ref(false)

const config = reactive({
  text: '仅用于办理业务使用 · 复印无效',
  fontSize: 24,
  color: '#dc2626',
  opacity: 0.25,
  angle: -30,
  mode: 'tile' as 'tile' | 'center',
  gapX: 220,
  gapY: 160,
})

const presets = [
  '仅用于办理业务使用 · 复印无效',
  '机密文件 · 请勿外传',
  '内部资料 · 仅供参考',
  'SAMPLE · DRAFT',
]

const handleFile = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
    pdfBytes.value = bytes
    pdfName.value = file.name
    pageCount.value = doc.getPageCount()
    ElMessage.success(`已加载 ${file.name}（共 ${doc.getPageCount()} 页）`)
  } catch (err: any) {
    ElMessage.error(`读取 PDF 失败：${err?.message || err}`)
  }
}

// 用 Canvas 生成单块透明水印 PNG（天然支持中文与旋转）
async function createWatermarkPng(): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const scale = 2
  const fontSize = config.fontSize * scale
  const text = config.text.trim() || 'WATERMARK'
  const rad = (config.angle * Math.PI) / 180

  const measureCanvas = document.createElement('canvas')
  const mCtx = measureCanvas.getContext('2d')!
  mCtx.font = `600 ${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`
  const tw = Math.ceil(mCtx.measureText(text).width)
  const th = Math.ceil(fontSize * 1.4)

  const absCos = Math.abs(Math.cos(rad))
  const absSin = Math.abs(Math.sin(rad))
  const cw = Math.ceil(tw * absCos + th * absSin) + 24
  const ch = Math.ceil(tw * absSin + th * absCos) + 24

  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')!
  ctx.translate(cw / 2, ch / 2)
  ctx.rotate(rad)
  ctx.font = `600 ${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`
  ctx.fillStyle = config.color
  ctx.globalAlpha = config.opacity
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 0, 0)

  const blob: Blob = await new Promise((res) => canvas.toBlob((b) => res(b!), 'image/png'))
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    width: cw / scale,
    height: ch / scale,
  }
}

const applyWatermark = async () => {
  if (!pdfBytes.value) {
    ElMessage.warning('请先上传 PDF 文件')
    return
  }
  if (!config.text.trim()) {
    ElMessage.warning('请输入水印文字')
    return
  }
  processing.value = true
  try {
    const doc = await PDFDocument.load(pdfBytes.value, { ignoreEncryption: true })
    const wm = await createWatermarkPng()
    const embedded = await doc.embedPng(wm.bytes)
    const pages = doc.getPages()

    for (const page of pages) {
      const { width, height } = page.getSize()
      if (config.mode === 'center') {
        page.drawImage(embedded, {
          x: (width - wm.width) / 2,
          y: (height - wm.height) / 2,
          width: wm.width,
          height: wm.height,
        })
      } else {
        const stepX = Math.max(80, config.gapX)
        const stepY = Math.max(60, config.gapY)
        for (let y = -wm.height / 2; y < height + wm.height; y += stepY) {
          for (let x = -wm.width / 2; x < width + wm.width; x += stepX) {
            page.drawImage(embedded, {
              x,
              y,
              width: wm.width,
              height: wm.height,
            })
          }
        }
      }
    }

    const outBytes = await doc.save()
    const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${pdfName.value.replace(/\.pdf$/i, '')}-watermarked.pdf`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success(`已为全部 ${pages.length} 页添加水印并导出`)
  } catch (err: any) {
    ElMessage.error(`处理失败：${err?.message || err}`)
  } finally {
    processing.value = false
  }
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <label class="el-button el-button--primary el-button--small cursor-pointer">
            上传 PDF 文件
            <input type="file" accept=".pdf,application/pdf" class="hidden" @change="handleFile" />
          </label>
          <span v-if="pdfName" class="text-sm text-gray-700 dark:text-gray-200">
            <strong>{{ pdfName }}</strong>（{{ pageCount }} 页）
          </span>
          <span v-else class="text-xs text-gray-400">纯浏览器本地处理，文件不会上传至服务器</span>
        </div>

        <el-button
          type="success"
          size="small"
          :loading="processing"
          :disabled="!pdfBytes"
          @click="applyWatermark"
        >
          生成并下载带水印 PDF
        </el-button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <!-- 左侧配置 -->
        <div class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-3 text-sm">
          <div class="space-y-1.5">
            <div class="text-gray-600 dark:text-gray-300 font-medium">水印文字</div>
            <el-input v-model="config.text" placeholder="输入中文或英文水印..." />
            <div class="flex flex-wrap gap-1.5 pt-1">
              <el-tag
                v-for="p in presets"
                :key="p"
                size="small"
                class="cursor-pointer"
                @click="config.text = p"
              >
                {{ p }}
              </el-tag>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-4">
            <div class="flex items-center gap-2">
              <span class="text-gray-500">布局</span>
              <el-radio-group v-model="config.mode" size="small">
                <el-radio-button label="tile">全页平铺</el-radio-button>
                <el-radio-button label="center">居中单条</el-radio-button>
              </el-radio-group>
            </div>
            <div class="flex items-center gap-2">
              <span class="text-gray-500">颜色</span>
              <el-color-picker v-model="config.color" size="small" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <div class="text-xs text-gray-500">字号：{{ config.fontSize }}px</div>
              <el-slider v-model="config.fontSize" :min="12" :max="64" size="small" />
            </div>
            <div>
              <div class="text-xs text-gray-500">透明度：{{ Math.round(config.opacity * 100) }}%</div>
              <el-slider v-model="config.opacity" :min="0.05" :max="0.9" :step="0.05" size="small" />
            </div>
            <div>
              <div class="text-xs text-gray-500">旋转角度：{{ config.angle }}°</div>
              <el-slider v-model="config.angle" :min="-90" :max="90" :step="5" size="small" />
            </div>
            <div v-if="config.mode === 'tile'">
              <div class="text-xs text-gray-500">水平间距：{{ config.gapX }}px</div>
              <el-slider v-model="config.gapX" :min="120" :max="420" :step="10" size="small" />
            </div>
          </div>
        </div>

        <!-- 右侧实时效果模拟 -->
        <div class="flex flex-col gap-2">
          <span class="text-sm font-medium text-gray-700 dark:text-gray-200">水印效果预览（A4 模拟）</span>
          <div class="relative h-[320px] rounded-xl border border-gray-200 dark:border-slate-700 bg-white overflow-hidden select-none flex items-center justify-center">
            <div class="absolute inset-0 p-6 space-y-3 opacity-30 pointer-events-none">
              <div class="h-4 w-2/3 bg-gray-300 rounded" />
              <div class="h-3 w-full bg-gray-200 rounded" />
              <div class="h-3 w-5/6 bg-gray-200 rounded" />
              <div class="h-3 w-4/5 bg-gray-200 rounded" />
              <div class="h-3 w-full bg-gray-200 rounded" />
              <div class="h-3 w-3/4 bg-gray-200 rounded" />
            </div>
            <div
              v-if="config.mode === 'center'"
              class="font-semibold whitespace-nowrap pointer-events-none"
              :style="{
                color: config.color,
                opacity: config.opacity,
                fontSize: `${Math.min(36, config.fontSize)}px`,
                transform: `rotate(${config.angle}deg)`,
              }"
            >
              {{ config.text || 'WATERMARK' }}
            </div>
            <div v-else class="absolute inset-0 grid grid-cols-2 grid-rows-3 place-items-center pointer-events-none">
              <span
                v-for="n in 6"
                :key="n"
                class="font-semibold whitespace-nowrap"
                :style="{
                  color: config.color,
                  opacity: config.opacity,
                  fontSize: `${Math.min(22, config.fontSize * 0.75)}px`,
                  transform: `rotate(${config.angle}deg)`,
                }"
              >
                {{ config.text || 'WATERMARK' }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail title="功能说明">
      <el-text>
        为合同、简历、证件扫描件等 PDF 文件添加防盗中文/英文文字水印，支持全页平铺或居中单条，可自定义旋转角度、透明度、字号与颜色。纯浏览器本地运行，不上传任何文件。
      </el-text>
    </ToolDetail>
  </div>
</template>
