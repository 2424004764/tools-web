<script setup lang="ts">
import { onUnmounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { PDFDocument, degrees } from 'pdf-lib'
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker?url'
import JSZip from 'jszip'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

GlobalWorkerOptions.workerSrc = workerUrl

const info = reactive({
  title: 'PDF 合并与拆分',
})

type Mode = 'merge' | 'split' | 'img2pdf'
const activeMode = ref<Mode>('merge')

// ============ 模式 1：PDF 合并与重排 ============
interface PdfPageItem {
  id: string
  fileId: string
  fileName: string
  pageIndex: number // 0-based
  rotation: number // 0, 90, 180, 270
  thumb: string
}

const sourceBuffers = new Map<string, Uint8Array>()
const pages = ref<PdfPageItem[]>([])
const loadingMerge = ref(false)
const exportingMerge = ref(false)

async function renderThumb(pdfDoc: any, pageNum1Based: number): Promise<string> {
  const page = await pdfDoc.getPage(pageNum1Based)
  const vp = page.getViewport({ scale: 0.35 })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(vp.width))
  canvas.height = Math.max(1, Math.floor(vp.height))
  const ctx = canvas.getContext('2d')!
  await page.render({ canvasContext: ctx, viewport: vp }).promise
  return canvas.toDataURL('image/jpeg', 0.75)
}

const handleMergeFiles = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return

  loadingMerge.value = true
  try {
    for (const file of files) {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        ElMessage.warning(isEn.value ? `Skipped non-PDF file: ${file.name}` : `跳过非 PDF 文件：${file.name}`)
        continue
      }
      const bytes = new Uint8Array(await file.arrayBuffer())
      const fileId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      sourceBuffers.set(fileId, bytes)

      const pdfJsDoc = await getDocument({ data: bytes.slice() }).promise
      for (let i = 1; i <= pdfJsDoc.numPages; i++) {
        const thumb = await renderThumb(pdfJsDoc, i)
        pages.value.push({
          id: `${fileId}-${i}`,
          fileId,
          fileName: file.name,
          pageIndex: i - 1,
          rotation: 0,
          thumb,
        })
      }
    }
    ElMessage.success(isEn.value ? `Loaded, ${pages.value.length} pages total` : `已加载，当前共 ${pages.value.length} 页`)
  } catch (err: any) {
    ElMessage.error(
      isEn.value
        ? `Failed to read PDF: ${err?.message || 'File may be encrypted or corrupted'}`
        : `读取 PDF 失败：${err?.message || '文件可能已加密或损坏'}`
    )
  } finally {
    loadingMerge.value = false
  }
}

const rotatePage = (idx: number, delta: number) => {
  pages.value[idx].rotation = (pages.value[idx].rotation + delta + 360) % 360
}

const movePage = (idx: number, delta: number) => {
  const target = idx + delta
  if (target < 0 || target >= pages.value.length) return
  const arr = pages.value
  ;[arr[idx], arr[target]] = [arr[target], arr[idx]]
}

const removePage = (idx: number) => {
  pages.value.splice(idx, 1)
}

const clearMerge = () => {
  pages.value = []
  sourceBuffers.clear()
}

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const exportMergedPdf = async () => {
  if (!pages.value.length) return
  exportingMerge.value = true
  try {
    const outDoc = await PDFDocument.create()
    const loadedCache = new Map<string, PDFDocument>()

    for (const item of pages.value) {
      let srcDoc = loadedCache.get(item.fileId)
      if (!srcDoc) {
        const buf = sourceBuffers.get(item.fileId)
        if (!buf) continue
        srcDoc = await PDFDocument.load(buf, { ignoreEncryption: true })
        loadedCache.set(item.fileId, srcDoc)
      }
      const [copied] = await outDoc.copyPages(srcDoc, [item.pageIndex])
      if (item.rotation !== 0) {
        const prev = copied.getRotation().angle
        copied.setRotation(degrees((prev + item.rotation) % 360))
      }
      outDoc.addPage(copied)
    }

    const outBytes = await outDoc.save()
    downloadBlob(new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }), `merged-${Date.now()}.pdf`)
    ElMessage.success(isEn.value ? 'Merged PDF exported successfully' : '合并 PDF 导出成功')
  } catch (err: any) {
    ElMessage.error(isEn.value ? `Export failed: ${err?.message || err}` : `导出失败：${err?.message || err}`)
  } finally {
    exportingMerge.value = false
  }
}

// ============ 模式 2：PDF 拆分 / 提取 ============
const splitFileName = ref('')
const splitFileBytes = ref<Uint8Array | null>(null)
const splitTotalPages = ref(0)
const splitRange = ref('1-3')
const splitLoading = ref(false)

const handleSplitFile = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
    splitFileBytes.value = bytes
    splitFileName.value = file.name
    splitTotalPages.value = doc.getPageCount()
    splitRange.value = `1-${Math.min(3, doc.getPageCount())}`
    ElMessage.success(
      isEn.value
        ? `Loaded ${file.name} (${doc.getPageCount()} pages)`
        : `已加载 ${file.name}（共 ${doc.getPageCount()} 页）`
    )
  } catch (err: any) {
    ElMessage.error(isEn.value ? `Failed to read PDF: ${err?.message || err}` : `读取 PDF 失败：${err?.message || err}`)
  }
}

function parsePageRange(rangeStr: string, maxPages: number): number[] {
  const result: number[] = []
  const parts = rangeStr
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)

  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-')
      const start = Math.max(1, Number(aStr))
      const end = Math.min(maxPages, Number(bStr))
      if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end) {
        for (let i = start; i <= end; i++) result.push(i - 1)
      }
    } else {
      const num = Number(part)
      if (!Number.isNaN(num) && num >= 1 && num <= maxPages) {
        result.push(num - 1)
      }
    }
  }
  return Array.from(new Set(result))
}

const extractByRange = async () => {
  if (!splitFileBytes.value) return
  const indices = parsePageRange(splitRange.value, splitTotalPages.value)
  if (!indices.length) {
    ElMessage.warning(isEn.value ? 'Please enter a valid page range, e.g., 1-3, 5' : '请输入有效的页码范围，例如：1-3, 5')
    return
  }
  splitLoading.value = true
  try {
    const src = await PDFDocument.load(splitFileBytes.value, { ignoreEncryption: true })
    const out = await PDFDocument.create()
    const copied = await out.copyPages(src, indices)
    copied.forEach((p) => out.addPage(p))
    const bytes = await out.save()
    const base = splitFileName.value.replace(/\.pdf$/i, '')
    downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), `${base}-extract.pdf`)
    ElMessage.success(isEn.value ? `Extracted ${indices.length} pages and exported` : `已提取 ${indices.length} 页并导出`)
  } catch (err: any) {
    ElMessage.error(isEn.value ? `Extraction failed: ${err?.message || err}` : `提取失败：${err?.message || err}`)
  } finally {
    splitLoading.value = false
  }
}

const splitAllToZip = async () => {
  if (!splitFileBytes.value) return
  splitLoading.value = true
  try {
    const src = await PDFDocument.load(splitFileBytes.value, { ignoreEncryption: true })
    const zip = new JSZip()
    const base = splitFileName.value.replace(/\.pdf$/i, '')
    const total = src.getPageCount()
    for (let i = 0; i < total; i++) {
      const single = await PDFDocument.create()
      const [p] = await single.copyPages(src, [i])
      single.addPage(p)
      const bytes = await single.save()
      zip.file(`${base}-page-${String(i + 1).padStart(3, '0')}.pdf`, bytes)
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' })
    downloadBlob(zipBlob, `${base}-split-pages.zip`)
    ElMessage.success(
      isEn.value
        ? `Split all ${total} pages into individual PDFs and downloaded as ZIP`
        : `已将全部 ${total} 页拆分为独立 PDF 并打包下载`
    )
  } catch (err: any) {
    ElMessage.error(isEn.value ? `Split failed: ${err?.message || err}` : `拆分失败：${err?.message || err}`)
  } finally {
    splitLoading.value = false
  }
}

// ============ 模式 3：多图转 PDF ============
interface ImgItem {
  id: string
  name: string
  url: string
  file: File
}

const imgList = ref<ImgItem[]>([])
const imgPageSize = ref<'a4-portrait' | 'a4-landscape' | 'fit'>('a4-portrait')
const imgMargin = ref(24)
const exportingImgPdf = ref(false)

const handleImgFiles = (e: Event) => {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue
    imgList.value.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      url: URL.createObjectURL(file),
      file,
    })
  }
}

const moveImg = (idx: number, delta: number) => {
  const target = idx + delta
  if (target < 0 || target >= imgList.value.length) return
  const arr = imgList.value
  ;[arr[idx], arr[target]] = [arr[target], arr[idx]]
}

const removeImg = (idx: number) => {
  URL.revokeObjectURL(imgList.value[idx].url)
  imgList.value.splice(idx, 1)
}

const clearImgs = () => {
  imgList.value.forEach((i) => URL.revokeObjectURL(i.url))
  imgList.value = []
}

async function fileToPngOrJpgBytes(file: File): Promise<{ bytes: Uint8Array; isPng: boolean }> {
  if (file.type === 'image/png') {
    return { bytes: new Uint8Array(await file.arrayBuffer()), isPng: true }
  }
  if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
    return { bytes: new Uint8Array(await file.arrayBuffer()), isPng: false }
  }
  // 其他格式（WebP 等）通过 Canvas 转成 PNG
  const bmp = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = bmp.width
  canvas.height = bmp.height
  canvas.getContext('2d')!.drawImage(bmp, 0, 0)
  const blob: Blob = await new Promise((res) => canvas.toBlob((b) => res(b!), 'image/png'))
  return { bytes: new Uint8Array(await blob.arrayBuffer()), isPng: true }
}

const exportImagesToPdf = async () => {
  if (!imgList.value.length) return
  exportingImgPdf.value = true
  try {
    const out = await PDFDocument.create()
    for (const item of imgList.value) {
      const { bytes, isPng } = await fileToPngOrJpgBytes(item.file)
      const embedded = isPng ? await out.embedPng(bytes) : await out.embedJpg(bytes)
      const iw = embedded.width
      const ih = embedded.height
      const margin = imgMargin.value

      if (imgPageSize.value === 'fit') {
        const page = out.addPage([iw + margin * 2, ih + margin * 2])
        page.drawImage(embedded, { x: margin, y: margin, width: iw, height: ih })
      } else {
        const [pw, ph] = imgPageSize.value === 'a4-portrait' ? [595.28, 841.89] : [841.89, 595.28]
        const page = out.addPage([pw, ph])
        const maxW = pw - margin * 2
        const maxH = ph - margin * 2
        const scale = Math.min(maxW / iw, maxH / ih, 1)
        const dw = iw * scale
        const dh = ih * scale
        page.drawImage(embedded, {
          x: (pw - dw) / 2,
          y: (ph - dh) / 2,
          width: dw,
          height: dh,
        })
      }
    }
    const outBytes = await out.save()
    downloadBlob(new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }), `images-${Date.now()}.pdf`)
    ElMessage.success(isEn.value ? 'Images combined into PDF successfully' : '图片合成 PDF 成功')
  } catch (err: any) {
    ElMessage.error(isEn.value ? `Failed to create PDF: ${err?.message || err}` : `合成失败：${err?.message || err}`)
  } finally {
    exportingImgPdf.value = false
  }
}

onUnmounted(() => {
  imgList.value.forEach((i) => URL.revokeObjectURL(i.url))
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'PDF Merge & Split' : info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <el-tabs v-model="activeMode">
        <!-- Tab 1: 合并 & 重排 -->
        <el-tab-pane :label="isEn ? 'Merge & Reorder PDF' : 'PDF 合并与页面重排'" name="merge">
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2">
                <label class="el-button el-button--primary el-button--small cursor-pointer">
                  {{ isEn ? 'Select PDF Files (Multiple)' : '选择 PDF 文件（可多选）' }}
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    multiple
                    class="hidden"
                    @change="handleMergeFiles"
                  />
                </label>
                <el-button size="small" :disabled="!pages.length" @click="clearMerge">{{ isEn ? 'Clear All' : '清空全部' }}</el-button>
                <span class="text-xs text-gray-500">{{ isEn ? `${pages.length} pages total` : `当前共 ${pages.length} 页` }}</span>
              </div>
              <el-button
                type="success"
                size="small"
                :loading="exportingMerge"
                :disabled="!pages.length"
                @click="exportMergedPdf"
              >
                {{ isEn ? 'Export Merged PDF' : '导出合并后的 PDF' }}
              </el-button>
            </div>

            <div v-if="loadingMerge" class="py-12 text-center text-sm text-gray-500">
              {{ isEn ? 'Parsing PDF and generating thumbnails...' : '正在解析 PDF 并生成缩略图...' }}
            </div>

            <div
              v-else-if="!pages.length"
              class="py-14 border-2 border-dashed border-gray-200 dark:border-slate-700 rounded-xl text-center text-gray-400 text-sm"
            >
              {{ isEn ? 'Click the button above to add one or more PDF files. Reorder, rotate, or delete any page freely.' : '点击上方按钮添加一个或多个 PDF 文件，可自由排序、旋转或删除任意页面' }}
            </div>

            <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              <div
                v-for="(p, idx) in pages"
                :key="p.id"
                class="p-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 flex flex-col items-center gap-2"
              >
                <div class="w-full h-36 flex items-center justify-center overflow-hidden bg-white dark:bg-slate-900 rounded-lg">
                  <img
                    :src="p.thumb"
                    :style="{ transform: `rotate(${p.rotation}deg)` }"
                    class="max-h-full max-w-full object-contain transition-transform"
                    alt="page preview"
                  />
                </div>
                <div class="w-full text-xs text-center truncate text-gray-600 dark:text-gray-300" :title="p.fileName">
                  #{{ idx + 1 }} · {{ p.fileName }} (P{{ p.pageIndex + 1 }})
                </div>
                <div class="flex flex-wrap justify-center gap-1">
                  <el-button size="small" circle :title="isEn ? 'Move Left' : '前移'" :disabled="idx === 0" @click="movePage(idx, -1)">←</el-button>
                  <el-button size="small" circle :title="isEn ? 'Move Right' : '后移'" :disabled="idx === pages.length - 1" @click="movePage(idx, 1)">→</el-button>
                  <el-button size="small" circle :title="isEn ? 'Rotate 90°' : '旋转90°'" @click="rotatePage(idx, 90)">↻</el-button>
                  <el-button size="small" circle type="danger" :title="isEn ? 'Delete' : '删除'" @click="removePage(idx)">×</el-button>
                </div>
              </div>
            </div>
          </div>
        </el-tab-pane>

        <!-- Tab 2: 拆分 / 提取 -->
        <el-tab-pane :label="isEn ? 'Split & Extract PDF' : 'PDF 拆分与提取'" name="split">
          <div class="space-y-4">
            <div class="flex flex-wrap items-center gap-3">
              <label class="el-button el-button--primary el-button--small cursor-pointer">
                {{ isEn ? 'Select Single PDF File' : '选择单个 PDF 文件' }}
                <input type="file" accept=".pdf,application/pdf" class="hidden" @change="handleSplitFile" />
              </label>
              <span v-if="splitFileName" class="text-sm text-gray-700 dark:text-gray-200">
                {{ isEn ? 'Selected:' : '已选择：' }}<strong>{{ splitFileName }}</strong>{{ isEn ? ` (${splitTotalPages} pages)` : `（共 ${splitTotalPages} 页）` }}
              </span>
            </div>

            <div v-if="splitFileBytes" class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-4">
              <div class="flex flex-wrap items-center gap-3">
                <span class="text-sm text-gray-600 dark:text-gray-300">{{ isEn ? 'Page Range:' : '提取页码范围：' }}</span>
                <el-input
                  v-model="splitRange"
                  size="small"
                  style="width: 240px"
                  :placeholder="isEn ? 'e.g., 1-3, 5, 8-10' : '例如：1-3, 5, 8-10'"
                />
                <el-button type="primary" size="small" :loading="splitLoading" @click="extractByRange">
                  {{ isEn ? 'Extract as New PDF' : '提取为新 PDF' }}
                </el-button>
              </div>
              <div class="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-200 dark:border-slate-700">
                <span class="text-sm text-gray-600 dark:text-gray-300">{{ isEn ? 'Or split every page individually:' : '或按单页全部拆分：' }}</span>
                <el-button type="success" size="small" :loading="splitLoading" @click="splitAllToZip">
                  {{ isEn ? 'Split All Pages & Download ZIP' : '逐页拆分并打包 ZIP 下载' }}
                </el-button>
              </div>
            </div>
          </div>
        </el-tab-pane>

        <!-- Tab 3: 多图转 PDF -->
        <el-tab-pane :label="isEn ? 'Images to PDF' : '多图合成 PDF'" name="img2pdf">
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2">
                <label class="el-button el-button--primary el-button--small cursor-pointer">
                  {{ isEn ? 'Add Images (JPG/PNG/WebP)' : '添加图片（JPG/PNG/WebP）' }}
                  <input type="file" accept="image/*" multiple class="hidden" @change="handleImgFiles" />
                </label>
                <el-select v-model="imgPageSize" size="small" style="width: 150px">
                  <el-option :label="isEn ? 'A4 Portrait' : 'A4 纵向'" value="a4-portrait" />
                  <el-option :label="isEn ? 'A4 Landscape' : 'A4 横向'" value="a4-landscape" />
                  <el-option :label="isEn ? 'Fit to Image' : '自适应图片尺寸'" value="fit" />
                </el-select>
                <div class="flex items-center gap-1.5 text-xs text-gray-500">
                  <span>{{ isEn ? 'Margin' : '边距' }}</span>
                  <el-input-number v-model="imgMargin" :min="0" :max="80" :step="4" size="small" style="width: 90px" />
                </div>
                <el-button size="small" :disabled="!imgList.length" @click="clearImgs">{{ isEn ? 'Clear' : '清空' }}</el-button>
              </div>
              <el-button
                type="success"
                size="small"
                :loading="exportingImgPdf"
                :disabled="!imgList.length"
                @click="exportImagesToPdf"
              >
                {{ isEn ? 'Combine & Export PDF' : '合成并导出 PDF' }}
              </el-button>
            </div>

            <div
              v-if="!imgList.length"
              class="py-14 border-2 border-dashed border-gray-200 dark:border-slate-700 rounded-xl text-center text-gray-400 text-sm"
            >
              {{ isEn ? 'Upload multiple images to combine them in order into a single PDF document' : '上传多张图片，按顺序合成为单个 PDF 文档' }}
            </div>

            <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              <div
                v-for="(img, idx) in imgList"
                :key="img.id"
                class="p-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 flex flex-col items-center gap-2"
              >
                <div class="w-full h-32 flex items-center justify-center overflow-hidden bg-white dark:bg-slate-900 rounded-lg">
                  <img :src="img.url" class="max-h-full max-w-full object-contain" :alt="img.name" />
                </div>
                <div class="w-full text-xs text-center truncate text-gray-600 dark:text-gray-300">
                  #{{ idx + 1 }} · {{ img.name }}
                </div>
                <div class="flex gap-1">
                  <el-button size="small" circle :disabled="idx === 0" @click="moveImg(idx, -1)">←</el-button>
                  <el-button size="small" circle :disabled="idx === imgList.length - 1" @click="moveImg(idx, 1)">→</el-button>
                  <el-button size="small" circle type="danger" @click="removeImg(idx)">×</el-button>
                </div>
              </div>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn ? 'A pure browser-based local PDF toolkit: merge multiple PDFs with page thumbnail previews, rotation, reordering, and deletion; extract pages by range or split every page into a ZIP archive; combine multiple JPG/PNG/WebP images into a single PDF. All files are processed locally and never uploaded.' : '纯浏览器本地运行的 PDF 工具箱：支持多个 PDF 合并、逐页缩略图预览、旋转、调整顺序与删除页面；支持按页码范围提取或逐页拆分打包 ZIP；支持多张 JPG/PNG/WebP 图片一键合成为 PDF。所有文件均在本地处理，不上传服务器。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
