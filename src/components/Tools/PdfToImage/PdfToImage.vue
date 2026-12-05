<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { ElMessage } from 'element-plus'
import { Document, Download } from '@element-plus/icons-vue'
import { GlobalWorkerOptions } from "pdfjs-dist"
import worker from "pdfjs-dist/build/pdf.worker?url"
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

// 设置PDF.js worker
GlobalWorkerOptions.workerSrc = worker

// PDF.js 相关
let pdfjsLib: any = null

const info = reactive({
  title: "PDF转图片",
})

// 状态管理
const isLoading = ref(false)
const isDragging = ref(false)
const convertedImages = ref<string[]>([])
const currentPdfName = ref('')
const progressText = ref('')
const currentProgress = ref(0)

// 转换设置
const settings = reactive({
  dpi: 300, // 高分辨率设置
  format: 'png', // 输出格式
  quality: 1.0 // 质量设置
})

// 异步加载 PDF.js
const loadPDFJS = async () => {
  try {
    console.log('开始加载PDF.js...')
    const pdfjs = await import('pdfjs-dist')
    
    pdfjsLib = pdfjs
    console.log('PDF.js 加载成功, version:', pdfjs.version)
    
  } catch (error) {
    console.error('PDF.js 加载失败:', error)
    ElMessage.error(isEn.value ? 'Failed to load PDF.js library, please refresh and try again' : 'PDF.js 库加载失败，请刷新页面重试')
  }
}

// 组件挂载时加载库
onMounted(() => {
  loadPDFJS()
})

// 文件处理
const handleFileSelect = (files: FileList | null) => {
  if (!files || files.length === 0) return
  
  const file = files[0]
  if (file.type !== 'application/pdf') {
    ElMessage.error(isEn.value ? 'Please select a PDF file' : '请选择PDF文件')
    return
  }
  
  console.log('选择的PDF文件:', file.name, '大小:', file.size)
  currentPdfName.value = file.name
  convertPdfToImages(file)
}

// 修复文件选择函数的类型问题
const handleFileChange = (uploadFile: any) => {
  if (!uploadFile?.raw) return
  
  const file = uploadFile.raw as File
  if (file.type !== 'application/pdf') {
    ElMessage.error(isEn.value ? 'Please select a PDF file' : '请选择PDF文件')
    return
  }
  
  console.log('选择的PDF文件:', file.name, '大小:', file.size)
  currentPdfName.value = file.name
  convertPdfToImages(file)
}

// PDF转图片核心功能
const convertPdfToImages = async (file: File) => {
  if (!pdfjsLib) {
    ElMessage.error(isEn.value ? 'PDF.js library is not ready yet, please try again later' : 'PDF.js 库未加载完成，请稍后重试')
    return
  }
  
  isLoading.value = true
  convertedImages.value = []
  progressText.value = isEn.value ? 'Reading PDF file...' : '正在读取PDF文件...'
  currentProgress.value = 0
  
  try {
    console.log('开始转换PDF...', file.name, file.size)
    const arrayBuffer = await file.arrayBuffer()
    console.log('PDF文件读取完成, 大小:', arrayBuffer.byteLength)
    
    progressText.value = isEn.value ? 'Parsing PDF structure...' : '正在解析PDF结构...'
    console.log('开始解析PDF...')
    
    // 使用最简单的配置
    const pdf = await pdfjsLib.getDocument({
      data: arrayBuffer
    }).promise
    
    const numPages = pdf.numPages
    console.log('PDF解析完成, 总页数:', numPages)
    ElMessage.success(isEn.value ? `PDF loaded (${numPages} pages), starting conversion...` : `PDF加载成功，共${numPages}页，开始转换...`)
    
    // 转换每一页
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      progressText.value = isEn.value ? `Converting page ${pageNum}/${numPages}...` : `正在转换第 ${pageNum}/${numPages} 页...`
      currentProgress.value = Math.round((pageNum - 1) / numPages * 100)
      
      console.log(`开始转换第${pageNum}页`)
      
      const page = await pdf.getPage(pageNum)
      console.log(`第${pageNum}页获取成功`)
      
      // 设置分辨率
      const scale = settings.dpi / 72
      const viewport = page.getViewport({ scale })
      console.log(`第${pageNum}页视窗尺寸:`, viewport.width, 'x', viewport.height)
      
      // 创建canvas
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')!
      canvas.height = viewport.height
      canvas.width = viewport.width

      if (settings.format === 'jpeg') {
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, canvas.width, canvas.height)
      }
      
      console.log(`开始渲染第${pageNum}页到canvas`)
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise
      console.log(`第${pageNum}页渲染完成`)
      
      // 转换为图片
      const imageDataUrl = canvas.toDataURL(`image/${settings.format}`, settings.quality)
      convertedImages.value.push(imageDataUrl)
      console.log(`第${pageNum}页转换为图片完成`)
      
      // 更新进度
      currentProgress.value = Math.round(pageNum / numPages * 100)
      
      // 让UI有机会更新
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    
    progressText.value = isEn.value ? 'Conversion complete!' : '转换完成！'
    console.log('所有页面转换完成')
    ElMessage.success(isEn.value ? `Done! Generated ${numPages} images` : `转换完成！共生成${numPages}张图片`)
    
  } catch (error) {
    console.error('PDF转换失败:', error)
    progressText.value = isEn.value ? 'Conversion failed' : '转换失败'
    
    // 修复TypeScript错误：添加类型检查
    const errorMessage = error instanceof Error ? error.message : (isEn.value ? 'Unknown error' : '未知错误')
    ElMessage.error(isEn.value ? `PDF conversion failed: ${errorMessage}` : `PDF转换失败: ${errorMessage}`)
  } finally {
    isLoading.value = false
    currentProgress.value = 0
    progressText.value = ''
  }
}

// 下载图片
const downloadImage = (imageDataUrl: string, index: number) => {
  const link = document.createElement('a')
  link.href = imageDataUrl
  link.download = `${currentPdfName.value.replace('.pdf', '')}_第${index + 1}页.${settings.format}`
  link.click()
}

// 下载所有图片
const downloadAllImages = () => {
  convertedImages.value.forEach((imageDataUrl, index) => {
    setTimeout(() => {
      downloadImage(imageDataUrl, index)
    }, index * 100)
  })
}

// 拖拽处理
const handleDrop = (e: DragEvent) => {
  e.preventDefault()
  isDragging.value = false
  
  const files = e.dataTransfer?.files
  if (files) {
    handleFileSelect(files)
  }
}

const handleDragOver = (e: DragEvent) => {
  e.preventDefault()
  isDragging.value = true
}

const handleDragLeave = () => {
  isDragging.value = false
}

// 清除结果
const clearResults = () => {
  convertedImages.value = []
  currentPdfName.value = ''
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'PDF to Image' : info.title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white space-y-4">
      
      <!-- 转换设置 -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
        <div>
          <label class="block text-body-sm font-medium text-gray-700 mb-2">{{ isEn ? 'Resolution (DPI)' : '分辨率 (DPI)' }}</label>
          <el-select v-model="settings.dpi" class="w-full">
            <el-option :label="isEn ? '150 DPI (Standard)' : '150 DPI (标准)'" :value="150" />
            <el-option :label="isEn ? '300 DPI (HD)' : '300 DPI (高清)'" :value="300" />
            <el-option :label="isEn ? '600 DPI (Ultra HD)' : '600 DPI (超高清)'" :value="600" />
          </el-select>
        </div>
        <div>
          <label class="block text-body-sm font-medium text-gray-700 mb-2">{{ isEn ? 'Output Format' : '输出格式' }}</label>
          <el-select v-model="settings.format" class="w-full">
            <el-option :label="isEn ? 'PNG (Recommended)' : 'PNG (推荐)'" value="png" />
            <el-option label="JPG" value="jpeg" />
          </el-select>
        </div>
        <div>
          <label class="block text-body-sm font-medium text-gray-700 mb-2">{{ isEn ? 'Image Quality' : '图片质量' }}</label>
          <el-select v-model="settings.quality" class="w-full">
            <el-option :label="isEn ? 'High Quality' : '高质量'" :value="1.0" />
            <el-option :label="isEn ? 'Medium Quality' : '中等质量'" :value="0.8" />
            <el-option :label="isEn ? 'Compressed' : '压缩质量'" :value="0.6" />
          </el-select>
        </div>
      </div>

      <!-- 文件上传区域 -->
      <div 
        class="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center transition-colors"
        :class="{ 'border-blue-500 bg-blue-50': isDragging }"
        @drop="handleDrop"
        @dragover="handleDragOver"
        @dragleave="handleDragLeave"
      >
        <div class="flex flex-col items-center space-y-4">
          <el-icon class="text-6xl text-gray-400">
            <Document />
          </el-icon>
          <div>
            <p class="text-body-lg text-gray-600 mb-2">{{ isEn ? 'Drag & drop a PDF file here, or click to select' : '拖拽PDF文件到此处，或点击选择文件' }}</p>
            <p class="text-body-sm text-gray-400">{{ isEn ? 'Supports a single PDF file and automatically converts all pages' : '支持单个PDF文件，自动转换所有页面' }}</p>
          </div>
          <el-upload
            class="upload-demo"
            :before-upload="() => false"
            :on-change="handleFileChange"
            :show-file-list="false"
            accept=".pdf"
            :disabled="isLoading"
          >
            <el-button type="primary" :loading="isLoading">{{ isEn ? 'Select PDF File' : '选择PDF文件' }}</el-button>
          </el-upload>
        </div>
      </div>

      <!-- 转换进度 -->
      <div v-if="isLoading" class="text-center py-8">
        <el-progress 
          :percentage="currentProgress" 
          :indeterminate="currentProgress === 0"
          :stroke-width="8"
          class="mb-4"
        />
        <p class="mt-2 text-gray-600">{{ progressText }}</p>
        <p class="text-body-sm text-gray-400 mt-1">{{ isEn ? 'First conversion may take a bit longer to load...' : '首次转换可能需要较长时间加载...' }}</p>
      </div>

      <!-- 当前PDF信息 -->
      <div v-if="currentPdfName && !isLoading" class="p-3 bg-blue-50 rounded-lg">
        <p class="text-body-sm text-blue-800">{{ isEn ? 'Current file:' : '当前文件:' }} {{ currentPdfName }}</p>
      </div>

      <!-- 转换结果 -->
      <div v-if="convertedImages.length > 0" class="space-y-4">
        <div class="flex justify-between items-center">
          <h3 class="text-body-lg font-semibold">{{ isEn ? `Results (${convertedImages.length} images)` : `转换结果 (${convertedImages.length}张图片)` }}</h3>
          <div class="space-x-2">
            <el-button @click="downloadAllImages" type="primary">
              <el-icon><Download /></el-icon>
              {{ isEn ? 'Download All' : '下载全部' }}
            </el-button>
            <el-button @click="clearResults">{{ isEn ? 'Clear Results' : '清除结果' }}</el-button>
          </div>
        </div>
        
        <!-- 图片列表 - 添加v-viewer指令 -->
        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          <div 
            v-for="(imageUrl, index) in convertedImages" 
            :key="index"
            class="border rounded-lg overflow-hidden hover:shadow-lg transition-shadow"
          >
            <div class="aspect-[3/4] bg-gray-100 cursor-pointer">
              <img 
                :src="imageUrl" 
                :alt="isEn ? `Page ${index + 1}` : `第${index + 1}页`"
                class="w-full h-full object-contain hover:opacity-90 transition-opacity"
                :title="isEn ? `Click to view page ${index + 1}` : `点击查看第${index + 1}页大图`"
              />
            </div>
            <div class="p-2 bg-white">
              <p class="text-caption text-gray-600 mb-2">{{ isEn ? `Page ${index + 1}` : `第 ${index + 1} 页` }}</p>
              <el-button 
                @click="downloadImage(imageUrl, index)" 
                size="small" 
                type="primary" 
                class="w-full text-caption"
              >
                <el-icon class="text-caption"><Download /></el-icon>
                {{ isEn ? 'Download' : '下载' }}
              </el-button>
            </div>
          </div>
        </div>
      </div>

    </div>

    <!-- 工具说明 -->
    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        <ul class="space-y-2 text-gray-700">
          <li>• <strong>{{ isEn ? 'HD Conversion' : '高清转换' }}</strong>{{ isEn ? ': Supports 150–600 DPI resolution for crisp image output' : '：支持150-600 DPI分辨率，确保图片清晰度' }}</li>
          <li>• <strong>{{ isEn ? 'Multi-Page Processing' : '多页处理' }}</strong>{{ isEn ? ': Automatically converts every page in the PDF' : '：自动转换PDF中的所有页面' }}</li>
          <li>• <strong>{{ isEn ? 'Format Options' : '格式选择' }}</strong>{{ isEn ? ': Export as PNG or JPG' : '：支持PNG和JPG格式输出' }}</li>
          <li>• <strong>{{ isEn ? 'Quality Control' : '质量控制' }}</strong>{{ isEn ? ': Adjust image quality to balance file size and clarity' : '：可调节图片质量，平衡文件大小和清晰度' }}</li>
          <li>• <strong>{{ isEn ? 'Image Preview' : '图片预览' }}</strong>{{ isEn ? ': Click any image to preview, zoom, and view fullscreen' : '：点击图片可放大预览，支持缩放和全屏查看' }}</li>
          <li>• <strong>{{ isEn ? 'Batch Download' : '批量下载' }}</strong>{{ isEn ? ': Download individual pages or all images at once' : '：支持单页下载和批量下载' }}</li>
          <li>• <strong>{{ isEn ? 'Local Processing' : '本地处理' }}</strong>{{ isEn ? ': All conversions happen locally in your browser to protect privacy' : '：所有转换在浏览器本地完成，保护文件隐私' }}</li>
        </ul>
      </el-text>
    </ToolDetail>

    <ToolDetail :title="isEn ? 'How to Use' : '使用说明'">
      <el-text>
        <ol class="space-y-2 text-gray-700">
          <li>{{ isEn ? '1. Choose conversion settings (resolution, format, quality)' : '1. 选择转换设置（分辨率、格式、质量）' }}</li>
          <li>{{ isEn ? '2. Drag and drop or click to upload a PDF file' : '2. 拖拽或点击上传PDF文件' }}</li>
          <li>{{ isEn ? '3. Wait for automatic conversion to finish' : '3. 等待自动转换完成' }}</li>
          <li>{{ isEn ? '4. Click an image to preview or download directly' : '4. 点击图片放大预览或直接下载' }}</li>
          <li>{{ isEn ? '5. Download single pages or all images in batch' : '5. 下载单页图片或批量下载所有图片' }}</li>
        </ol>
      </el-text>
    </ToolDetail>

    <ToolDetail :title="isEn ? 'Notes' : '注意事项'">
      <el-text>
        <ul class="space-y-1 text-gray-600 text-body-sm">
          <li>• {{ isEn ? 'First use loads the PDF.js library and may take a few seconds' : '首次使用需要加载PDF.js库，可能需要等待几秒' }}</li>
          <li>• {{ isEn ? 'Large files or high DPI settings take longer to convert; please be patient' : '大文件或高分辨率转换需要较长时间，请耐心等待' }}</li>
          <li>• {{ isEn ? 'Password-protected PDF files are not currently supported' : '暂不支持密码保护的PDF文件' }}</li>
          <li>• {{ isEn ? 'A modern browser is recommended for the best experience' : '建议使用现代浏览器以获得最佳体验' }}</li>
        </ul>
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
.upload-demo :deep(.el-upload) {
  border: none;
}

.upload-demo :deep(.el-upload-dragger) {
  border: none;
  background: transparent;
  width: auto;
  height: auto;
}
</style>
