<script setup lang="ts">
import { shallowRef, ref, reactive, computed, onUnmounted, onMounted } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

// 先尝试动态导入Compressor.js，避免导入问题
const Compressor = shallowRef<typeof import("compressorjs").default>()

// 异步加载Compressor.js
const loadCompressor = async () => {
  try {
    const module = await import('compressorjs')
    Compressor.value = module.default
    console.log('Compressor.js 加载成功:', Compressor)
  } catch (error) {
    console.error('Compressor.js 加载失败:', error)
    alert(isEn.value ? 'Failed to load image compression library, please refresh and retry' : '图片压缩库加载失败，请刷新页面重试')
  }
}

// 组件挂载时加载库
onMounted(() => {
  loadCompressor()
})

// 修改压缩配置，移除尺寸限制
const compressionConfig = reactive({
  quality: 0.6, // 降低默认质量，确保有压缩效果
  convertSize: 1000000,
  format: 'original',
  retainExif: false,
  smartCompression: true,
})

// 状态
const isDragging = ref(false)
const isCompressing = ref(false)
const fileInput = ref<HTMLInputElement>()
const originalImages = ref<File[]>([])
const compressedImages = ref<CompressedImage[]>([])
const debugInfo = ref<string[]>([]) // 添加调试信息

// 文件处理
const handleFileSelect = (files: FileList | null) => {
  if (!files) return
  
  const imageFiles = Array.from(files).filter(file => 
    ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)
  )
  
  if (imageFiles.length === 0) {
    alert(isEn.value ? 'Please select image files' : '请选择图片文件')
    return
  }
  
  originalImages.value = [...originalImages.value, ...imageFiles]
  addDebugInfo(isEn.value ? `Added ${imageFiles.length} image(s)` : `添加了 ${imageFiles.length} 张图片`)
}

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

const handleDragLeave = (e: DragEvent) => {
  e.preventDefault()
  isDragging.value = false
}

// 添加调试信息
const addDebugInfo = (message: string) => {
  const timestamp = new Date().toLocaleTimeString()
  debugInfo.value.push(`[${timestamp}] ${message}`)
  console.log(message)
}

// 压缩图片
const compressImages = async () => {
  if (originalImages.value.length === 0) return
  
  if (!Compressor.value) {
    alert(isEn.value ? 'Compression library not loaded, please refresh and retry' : '图片压缩库未加载，请刷新页面重试')
    return
  }
  
  isCompressing.value = true
  compressedImages.value.forEach(image => {
    URL.revokeObjectURL(image.url)
  })
  compressedImages.value = []
  addDebugInfo(isEn.value ? 'Starting image compression...' : '开始压缩图片...')
  
  try {
    for (const file of originalImages.value) {
      await compressSingleImage(file)
    }
  } catch (error) {
    console.error('压缩失败:', error)
    addDebugInfo(isEn.value ? `Compression failed: ${error}` : `压缩失败: ${error}`)
    alert(error instanceof Error ? error.message : String(error))
  } finally {
    isCompressing.value = false
    addDebugInfo(isEn.value ? 'Compression finished' : '压缩完成')
  }
}

// 修改压缩函数，移除尺寸调整逻辑
const compressSingleImage = (file: File): Promise<void> => {
  return new Promise((resolve, reject) => {
    addDebugInfo(isEn.value ? `Compressing: ${file.name} (${formatFileSize(file.size)})` : `开始压缩: ${file.name} (${formatFileSize(file.size)})`)
    
    // 获取图片原始尺寸
    const img = new Image()
    const previewUrl = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(previewUrl)
      addDebugInfo(isEn.value ? `Original dimensions: ${img.width}×${img.height}` : `原图尺寸: ${img.width}×${img.height}`)
      
      // 智能压缩参数调整
      let quality = compressionConfig.quality
      
      if (compressionConfig.smartCompression) {
        // 根据文件大小调整质量
        const sizeMB = file.size / (1024 * 1024)
        if (sizeMB > 5) {
          quality = Math.min(quality, 0.5)
        } else if (sizeMB > 2) {
          quality = Math.min(quality, 0.6)
        }
        addDebugInfo(isEn.value ? `Adjusted quality: ${Math.round(quality * 100)}%` : `调整后质量: ${Math.round(quality * 100)}%`)
      }
      
      addDebugInfo(isEn.value ? `Params: quality=${Math.round(quality * 100)}%, keep original dimensions` : `压缩参数: 质量=${Math.round(quality * 100)}%, 保持原尺寸`)
      
      // 执行压缩，不设置尺寸限制
      const webp = compressionConfig.format === 'webp' ||
        (compressionConfig.format === 'auto' && file.size > compressionConfig.convertSize)
      const Encoder = Compressor.value!
      new Encoder(file, {
        quality: quality,
        mimeType: webp ? 'image/webp' : file.type,
        convertSize: Infinity,
        convertTypes: [],
        retainExif: compressionConfig.retainExif,
        success: (result: Blob) => {
          if (result.type !== (webp ? 'image/webp' : file.type)) {
            reject(new Error(isEn.value ? 'Output format unsupported' : '浏览器不支持所选输出格式，请更换格式后重试'))
            return
          }
          const compressionRatio = ((file.size - result.size) / file.size * 100)
          addDebugInfo(isEn.value ? `Done: ${file.name} -> ${formatFileSize(result.size)} (saved: ${compressionRatio.toFixed(1)}%)` : `压缩完成: ${file.name} -> ${formatFileSize(result.size)} (压缩率: ${compressionRatio.toFixed(1)}%)`)
          
          const compressedImage: CompressedImage = {
            id: Date.now().toString() + Math.random(),
            originalFile: file,
            compressedFile: result,
            originalSize: file.size,
            compressedSize: result.size,
            compressionRatio: compressionRatio,
            url: URL.createObjectURL(result),
            actualQuality: quality,
            actualMaxWidth: img.width, // 显示原图尺寸
            actualMaxHeight: img.height
          }
          
          compressedImages.value.push(compressedImage)
          resolve()
        },
        error: (error: any) => {
          addDebugInfo(isEn.value ? `Failed: ${file.name} - ${error.message || error}` : `压缩失败: ${file.name} - ${error.message || error}`)
          console.error('压缩失败:', error)
          reject(error)
        }
      })
    }
    
    img.onerror = () => {
      URL.revokeObjectURL(previewUrl)
      addDebugInfo(isEn.value ? `Cannot read image: ${file.name}` : `无法读取图片: ${file.name}`)
      reject(new Error(isEn.value ? 'Cannot read image' : '无法读取图片'))
    }
    
    img.src = previewUrl
  })
}

// 修改接口定义，移除尺寸相关字段
interface CompressedImage {
  id: string
  originalFile: File
  compressedFile: Blob
  originalSize: number
  compressedSize: number
  compressionRatio: number
  url: string
  actualQuality?: number
  actualMaxWidth?: number // 改为显示原图尺寸
  actualMaxHeight?: number
}

const info = computed(() => ({
  title: isEn.value ? 'Image Compressor' : '图片压缩',
}))

// 下载压缩后的图片
const downloadImage = (image: CompressedImage) => {
  const link = document.createElement('a')
  link.href = image.url
  const origName = image.originalFile.name
  const extension = image.compressedFile.type.split('/')[1].replace(/^jpeg$/, 'jpg')
  link.download = 'compressed_' + origName.replace(/\.[^.]+$/, '') + '.' + extension
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

// 批量下载
const downloadAll = () => {
  compressedImages.value.forEach(image => {
    downloadImage(image)
  })
}

// 清空所有图片
const clearAll = () => {
  originalImages.value = []
  compressedImages.value.forEach(image => {
    URL.revokeObjectURL(image.url)
  })
  compressedImages.value = []
  debugInfo.value = []
}

// 移除单张图片
const removeImage = (index: number) => {
  const image = originalImages.value[index]
  originalImages.value.splice(index, 1)
  
  // 同时移除对应的压缩结果
  const compressedIndex = compressedImages.value.findIndex(
    comp => comp.originalFile === image
  )
  if (compressedIndex !== -1) {
    const compressed = compressedImages.value[compressedIndex]
    URL.revokeObjectURL(compressed.url)
    compressedImages.value.splice(compressedIndex, 1)
  }
}

// 格式化文件大小
const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// 获取压缩建议
const getCompressionSuggestion = (file: File) => {
  const sizeMB = file.size / (1024 * 1024)
  if (sizeMB > 5) {
    return isEn.value ? 'Tip: For large files, quality ≤ 0.5 and max 1200×800 is recommended' : '建议：大文件推荐质量0.5以下，最大尺寸1200×800'
  } else if (sizeMB > 2) {
    return isEn.value ? 'Tip: For medium files, quality ≤ 0.6 and max 1200×800 is recommended' : '建议：中等文件推荐质量0.6以下，最大尺寸1200×800'
  } else if (sizeMB > 1) {
    return isEn.value ? 'Tip: For small files, quality ≤ 0.7 and max 1200×800 is recommended' : '建议：小文件推荐质量0.7以下，最大尺寸1200×800'
  } else {
    return isEn.value ? 'Tip: Small files can keep higher quality; disabling EXIF retention is recommended' : '建议：小文件可以保持较高质量，但建议关闭EXIF保留'
  }
}

// 组件卸载时清理URL
onUnmounted(() => {
  compressedImages.value.forEach(image => {
    URL.revokeObjectURL(image.url)
  })
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white">
      <!-- 文件上传区域 -->
      <div class="mb-6">
        <div
          @click.self="fileInput?.click()"
          @drop="handleDrop"
          @dragover="handleDragOver"
          @dragleave="handleDragLeave"
          :class="[
            'border-2 border-dashed rounded-lg p-8 text-center transition-colors',
            isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
          ]"
        >
          <p class="pointer-events-none text-body-lg font-medium text-gray-700 mb-2">{{ isEn ? 'Drop images here or click to select' : '拖拽图片到此处或点击选择' }}</p>
          <p class="pointer-events-none text-body-sm text-gray-500 mb-4">{{ isEn ? 'Supports JPG, PNG, WebP, GIF and more' : '支持 JPG、PNG、WebP' }}</p>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif"
            @change="(e) => handleFileSelect((e.target as HTMLInputElement).files)"
            class="hidden"
            id="fileInput" ref="fileInput"
          />
          <label
            for="fileInput"
            class="inline-block px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 cursor-pointer transition-colors"
          >
            {{ isEn ? 'Select Images' : '选择图片' }}
          </label>
        </div>
      </div>

      <!-- 压缩配置 -->
      <div class="mb-6">
        <h3 class="text-body-lg font-semibold mb-4">{{ isEn ? 'Compression Settings' : '压缩设置' }}</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <!-- 智能压缩开关 -->
          <div class="flex items-center col-span-full">
            <input
              v-model="compressionConfig.smartCompression"
              type="checkbox"
              id="smartCompression"
              class="mr-2"
            />
            <label for="smartCompression" class="text-body-sm font-medium text-gray-700">
              {{ isEn ? 'Smart compression (auto-optimize quality based on file size)' : '智能压缩（根据文件大小自动优化质量参数）' }}
            </label>
          </div>
          
          <div>
            <label class="block text-body-sm font-medium text-gray-700 mb-2">{{ isEn ? 'Quality' : '压缩质量' }}</label>
            <div class="flex items-center space-x-2">
              <input
                v-model.number="compressionConfig.quality"
                type="range"
                min="0.1"
                max="1"
                step="0.1"
                class="flex-1"
              />
              <span class="text-body-sm text-gray-600 w-12">{{ Math.round(compressionConfig.quality * 100) }}%</span>
            </div>
            <p class="text-caption text-gray-600 mt-1">
              {{ isEn ? 'Original dimensions are preserved; only quality is adjusted' : '图片将保持原始尺寸，仅调整压缩质量' }}
            </p>
          </div>
          
          <label class="block">
            {{ isEn ? 'Output format' : '输出格式' }}
            <select v-model="compressionConfig.format" class="block w-full border rounded-lg p-2 bg-white dark:bg-surface-0">
              <option value="original">{{ isEn ? 'Original' : '保留原格式' }}</option>
              <option value="webp">{{ isEn ? 'Convert to WebP' : '转换为 WebP' }}</option>
              <option value="auto">{{ isEn ? 'WebP above threshold' : '超过指定大小转 WebP' }}</option>
            </select>
          </label>
          <div v-if="compressionConfig.format === 'auto'">
            <label class="block text-body-sm font-medium text-gray-700 mb-2">
              {{ isEn ? 'Convert Threshold' : '转换阈值' }}
              <span class="text-caption text-gray-500 ml-1">{{ isEn ? '(Auto-convert to WebP above this size)' : '(超过此大小的图片自动转换为WebP格式)' }}</span>
            </label>
            <div class="space-y-2">
              <input
                v-model.number="compressionConfig.convertSize"
                type="range"
                min="100000"
                max="10000000"
                step="100000"
                class="w-full"
              />
              <div class="flex justify-between text-caption text-gray-500">
                <span>100KB</span>
                <span>{{ formatFileSize(compressionConfig.convertSize) }}</span>
                <span>10MB</span>
              </div>
              <p class="text-caption text-gray-600">
                {{ isEn ? `Current: images over ${formatFileSize(compressionConfig.convertSize)} will auto-convert to WebP for better compression` : `当前设置：当图片超过 ${formatFileSize(compressionConfig.convertSize)} 时，自动转换为WebP格式以获得更好的压缩效果` }}
              </p>
            </div>
          </div>
          
          <div class="flex items-center">
            <input
              v-model="compressionConfig.retainExif"
              type="checkbox"
              id="retainExif"
              class="mr-2"
            />
            <label for="retainExif" class="text-body-sm font-medium text-gray-700">{{ isEn ? 'Retain EXIF metadata' : '保留EXIF信息' }}</label>
          </div>
        </div>
      </div>

      <!-- 调试信息 -->
      <details v-if="debugInfo.length > 0" class="mb-6 p-4 bg-gray-100 rounded-lg">
        <summary class="font-medium mb-2">{{ isEn ? 'Debug Log:' : '调试信息:' }}</summary>
        <div class="text-caption text-gray-600 max-h-32 overflow-y-auto">
          <div v-for="(info, index) in debugInfo" :key="index" class="mb-1">
            {{ info }}
          </div>
        </div>
      </details>
      <!-- 原始图片列表 -->
      <div v-if="originalImages.length > 0" class="mb-6">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-body-lg font-semibold">{{ isEn ? 'Queued Images' : '待压缩图片' }} ({{ originalImages.length }})</h3>
          <button
            @click="compressImages"
            :disabled="isCompressing || !Compressor"
            class="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <span v-if="!isCompressing">{{ isEn ? 'Start Compression' : '开始压缩' }}</span>
            <span v-else class="flex items-center">
              <div class="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              {{ isEn ? 'Compressing...' : '压缩中...' }}
            </span>
          </button>
        </div>
        
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div
            v-for="(file, index) in originalImages"
            :key="index"
            class="border rounded-lg p-4 relative"
          >
            <div class="flex items-center justify-between mb-2">
              <span class="text-body-sm font-medium text-gray-700 truncate">{{ file.name }}</span>
              <button
                @click="removeImage(index)"
                class="text-red-500 hover:text-red-700 text-body-lg"
              >
                ×
              </button>
            </div>
            <div class="text-caption text-gray-500 mb-2">{{ formatFileSize(file.size) }}</div>
            <div class="text-caption text-gray-500 mb-2">{{ file.type }}</div>
            <!-- 压缩建议 -->
            <div class="text-caption text-blue-600 bg-blue-50 p-2 rounded">
              {{ getCompressionSuggestion(file) }}
            </div>
          </div>
        </div>
      </div>

      <!-- 压缩结果 -->
      <div v-if="compressedImages.length > 0" class="mb-6">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-body-lg font-semibold">{{ isEn ? 'Compressed Results' : '压缩结果' }} ({{ compressedImages.length }})</h3>
          <button
            @click="downloadAll"
            class="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            {{ isEn ? 'Download All' : '批量下载' }}
          </button>
        </div>
        
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div
            v-for="image in compressedImages"
            :key="image.id"
            class="border rounded-lg p-4"
          >
            <div class="mb-3">
              <img
                :src="image.url"
                :alt="image.originalFile.name"
                class="w-full h-32 object-cover rounded border"
              />
            </div>
            
            <div class="space-y-2 text-body-sm">
              <div class="flex justify-between">
                <span class="text-gray-600">{{ isEn ? 'Original:' : '原始大小:' }}</span>
                <span class="font-medium">{{ formatFileSize(image.originalSize) }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-600">{{ isEn ? 'Compressed:' : '压缩后:' }}</span>
                <span class="font-medium">{{ image.compressedFile.type.split("/")[1].toUpperCase() }} · {{ formatFileSize(image.compressedSize) }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-600">{{ isEn ? 'Saved:' : '压缩率:' }}</span>
                <span class="font-medium text-green-600">{{ image.compressionRatio.toFixed(1) }}%</span>
              </div>
            </div>
            
            <!-- 显示实际使用的压缩参数 -->
            <div v-if="image.actualQuality" class="text-caption text-gray-500 border-t pt-2 mt-2">
              <div>{{ isEn ? 'Actual quality:' : '实际质量:' }} {{ Math.round(image.actualQuality * 100) }}%</div>
              <div>{{ isEn ? 'Dimensions:' : '图片尺寸:' }} {{ image.actualMaxWidth }}×{{ image.actualMaxHeight }}</div>
            </div>
            
            <button
              @click="downloadImage(image)"
              class="w-full mt-3 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
            >
              {{ isEn ? 'Download' : '下载' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="flex justify-end space-x-3">
        <button
          @click="clearAll"
          class="px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
        >
          {{ isEn ? 'Clear All' : '清空所有' }}
        </button>
      </div>
    </div>

    <!-- 描述 -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        <template v-if="isEn">
          This online image compressor powered by Compressor.js supports multiple image formats. Adjust compression quality and options to reduce file size while preserving visual quality. Supports batch processing for web optimization, email attachments, and more.
        </template>
        <template v-else>
          图片压缩工具使用先进的Compressor.js库，支持多种图片格式的在线压缩。
          可以调节压缩质量与输出格式，在保持图片质量的同时有效减小文件大小。
          支持批量处理，适合网站优化、邮件发送等场景。
        </template>
      </el-text> 
    </ToolDetail>

    <ToolDetail :title="isEn ? 'Features' : '功能特点'">
      <ul v-if="isEn" class="list-disc list-inside space-y-2 text-gray-700">
        <li>Multiple formats: JPG, PNG, WebP, GIF, etc.</li>
        <li>Adjustable quality: 0.1–1.0 to balance file size and clarity</li>
        <li>Smart conversion: auto-convert large files to WebP</li>
        <li>EXIF option: choose whether to keep image metadata</li>
        <li>Batch processing: compress multiple images at once</li>
        <li>Live comparison: view before/after sizes and compression ratio</li>
        <li>Drag and drop upload support</li>
        <li>Preserves original width and height</li>
      </ul>
      <ul v-else class="list-disc list-inside space-y-2 text-gray-700">
        <li>支持多种格式：JPG、PNG、WebP、GIF等</li>
        <li>可调节压缩质量：0.1-1.0，平衡文件大小和质量</li>
        <li>可选转换：保留原格式、统一转 WebP 或仅转换大文件</li>
        <li>保留EXIF：可选择保留图片的元数据信息</li>
        <li>批量处理：支持多张图片同时压缩</li>
        <li>实时预览：压缩前后对比，显示压缩率</li>
        <li>拖拽上传：支持拖拽文件到页面</li>
        <li>保持原尺寸：图片压缩后保持原始宽度和高度</li>
      </ul>
    </ToolDetail>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <ol v-if="isEn" class="list-decimal list-inside space-y-2 text-gray-700">
        <li>Configure quality and conversion settings</li>
        <li>Drag and drop or click to select image files</li>
        <li>Click Start Compression</li>
        <li>Review compressed sizes and savings ratio</li>
        <li>Download individual images or download all at once</li>
      </ol>
      <ol v-else class="list-decimal list-inside space-y-2 text-gray-700">
        <li>调整压缩参数：设置质量、尺寸等参数</li>
        <li>上传图片：拖拽或点击选择图片文件</li>
        <li>开始压缩：点击"开始压缩"按钮</li>
        <li>查看结果：对比压缩前后的文件大小和压缩率</li>
        <li>下载图片：单张下载或批量下载压缩后的图片</li>
      </ol>
    </ToolDetail>

    <ToolDetail :title="isEn ? 'Why do some images get larger after compression?' : '为什么有的图片越压缩越大？'">
      <div v-if="isEn" class="space-y-3 text-gray-700">
        <p class="text-body-sm leading-relaxed">
          It is common for a compressed image to occasionally become larger. Main reasons include:
        </p>
        <div class="space-y-2">
          <h4 class="font-medium text-gray-800">1. Quality set too high</h4>
          <p class="pointer-events-none text-body-sm text-gray-600 pl-4">
            Setting quality to 1.0 (100%) performs virtually no compression and may increase size due to re-encoding.
          </p>
          <h4 class="font-medium text-gray-800">2. Improper dimension settings</h4>
          <p class="pointer-events-none text-body-sm text-gray-600 pl-4">
            If target dimensions exceed the original size, re-encoding without downscaling can increase file size.
          </p>
          <h4 class="font-medium text-gray-800">3. Format conversion</h4>
          <p class="pointer-events-none text-body-sm text-gray-600 pl-4">
            Converting certain formats (e.g., PNG with flat graphics to JPG) may produce a larger file.
          </p>
          <h4 class="font-medium text-gray-800">4. Retaining EXIF metadata</h4>
          <p class="pointer-events-none text-body-sm text-gray-600 pl-4">
            Keeping camera/GPS EXIF data adds overhead; turn it off for smaller files.
          </p>
          <h4 class="font-medium text-gray-800">5. Already heavily compressed</h4>
          <p class="pointer-events-none text-body-sm text-gray-600 pl-4">
            Images already saved as low-quality JPGs have little room for further compression.
          </p>
        </div>
        <div class="bg-blue-50 p-3 rounded-lg">
          <h4 class="font-medium text-blue-800 mb-2">💡 Tips</h4>
          <ul class="text-body-sm text-blue-700 space-y-1">
            <li>• Large files (&gt;5MB): quality ≤ 0.5</li>
            <li>• Medium files (2–5MB): quality ≤ 0.6</li>
            <li>• Small files (&lt;2MB): quality ≤ 0.7, disable EXIF retention</li>
            <li>• Enable Smart Compression for automatic optimization</li>
            <li>• Convert PNG images to WebP for better savings</li>
          </ul>
        </div>
        <div class="bg-yellow-50 p-3 rounded-lg">
          <h4 class="font-medium text-yellow-800 mb-2">⚠️ Notes</h4>
          <ul class="text-body-sm text-yellow-700 space-y-1">
            <li>• Lower quality means smaller files but reduced visual fidelity</li>
            <li>• Test with a few images first before batch processing</li>
          </ul>
        </div>
      </div>
      <div v-else class="space-y-3 text-gray-700">
        <p class="text-body-sm leading-relaxed">
          图片压缩后文件变大是一个常见现象，主要原因如下：
        </p>
        
        <div class="space-y-2">
          <h4 class="font-medium text-gray-800">1. 压缩质量设置过高</h4>
          <p class="pointer-events-none text-body-sm text-gray-600 pl-4">
            如果压缩质量设置为1.0（100%），实际上没有进行任何压缩，反而可能因为格式转换导致文件变大。
          </p>
          
          <h4 class="font-medium text-gray-800">2. 尺寸限制设置不当</h4>
          <p class="pointer-events-none text-body-sm text-gray-600 pl-4">
            如果设置的最大宽度/高度比原图尺寸还大，图片不会被缩小，反而可能因为重新编码而增大。
          </p>
          
          <h4 class="font-medium text-gray-800">3. 格式转换问题</h4>
          <p class="pointer-events-none text-body-sm text-gray-600 pl-4">
            某些格式转换（如PNG转JPG）可能会增加文件大小，特别是当原图包含大量透明区域或简单图形时。
          </p>
          
          <h4 class="font-medium text-gray-800">4. EXIF信息保留</h4>
          <p class="pointer-events-none text-body-sm text-gray-600 pl-4">
            保留EXIF信息（相机参数、GPS位置等）会增加文件大小，建议关闭此选项以获得更好的压缩效果。
          </p>
          
          <h4 class="font-medium text-gray-800">5. 原图已经高度压缩</h4>
          <p class="pointer-events-none text-body-sm text-gray-600 pl-4">
            如果原图已经是高度压缩的格式（如低质量JPG），再次压缩可能无法获得更好的效果。
          </p>
        </div>
        
        <div class="bg-blue-50 p-3 rounded-lg">
          <h4 class="font-medium text-blue-800 mb-2">💡 压缩建议</h4>
          <ul class="text-body-sm text-blue-700 space-y-1">
            <li>• 大文件（>5MB）：质量0.5以下，最大尺寸1200×800</li>
            <li>• 中等文件（2-5MB）：质量0.6以下，最大尺寸1200×800</li>
            <li>• 小文件（<2MB）：质量0.7以下，关闭EXIF保留</li>
            <li>• 开启"智能压缩"选项，让工具自动优化参数</li>
            <li>• 对于PNG图片，考虑转换为WebP格式以获得更好的压缩效果</li>
          </ul>
        </div>
        
        <div class="bg-yellow-50 p-3 rounded-lg">
          <h4 class="font-medium text-yellow-800 mb-2">⚠️ 注意事项</h4>
          <ul class="text-body-sm text-yellow-700 space-y-1">
            <li>• 压缩质量越低，文件越小，但图片质量也越差</li>
            <li>• 尺寸压缩会改变图片分辨率，影响显示效果</li>
            <li>• 某些特殊格式的图片可能不适合压缩</li>
            <li>• 建议先压缩少量图片测试效果，再批量处理</li>
          </ul>
        </div>
      </div>
    </ToolDetail>
  </div>
</template>

<style scoped>
/* 自定义滚动条样式：标准属性优先，webkit 伪元素仅在老浏览器兜底 */
.overflow-y-auto {
  scrollbar-width: thin;
  scrollbar-color: #c1c1c1 #f1f1f1;
}

@supports not (scrollbar-color: auto) {
  .overflow-y-auto::-webkit-scrollbar {
    width: 6px;
  }

  .overflow-y-auto::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 3px;
  }

  .overflow-y-auto::-webkit-scrollbar-thumb {
    background: #c1c1c1;
    border-radius: 3px;
  }

  .overflow-y-auto::-webkit-scrollbar-thumb:hover {
    background: #a8a8a8;
  }
}

/* 自定义旋转动画 */
@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.animate-spin {
  animation: spin 1s linear infinite;
}
</style>
