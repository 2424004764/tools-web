<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted } from "vue"
import { useLocale } from '@/i18n'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { UploadProps, UploadInstance, UploadRawFile, genFileId } from 'element-plus'
import { ElMessage } from 'element-plus'

const { isEn } = useLocale()

const upload = ref<UploadInstance>()
const videoFile = ref<File | null>(null)
const videoUrl = ref<string>('')
const videoElement = ref<HTMLVideoElement>()
const isVideoLoaded = ref(false)
const isGenerating = ref(false)
const generatedGifUrl = ref<string>('')
const generatedGifBlob = ref<Blob | null>(null)
const progress = ref(0)

const videoSettings = reactive({
  startTime: 0,
  endTime: 5,
  fps: 8,
  width: 320,
})

const currentTime = ref(0)
const videoDuration = ref(0)
const isDragging = ref(false)
const dropZone = ref<HTMLElement>()

const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

const isVideoFile = (file: File) => {
  if (file.type.startsWith('video/')) return true
  // 部分系统复制/拖入文件时不带 MIME，按扩展名兜底
  return /\.(mp4|webm|mov|avi|mkv|m4v|ogv|mpeg|mpg|3gp|wmv)$/i.test(file.name)
}

const pickVideoFile = (files: FileList | File[] | null | undefined): File | null => {
  if (!files || files.length === 0) return null
  return Array.from(files).find(isVideoFile) || null
}

const applyVideoFile = (file: File) => {
  if (!isVideoFile(file)) {
    ElMessage.warning(isEn.value ? 'Please select a video file' : '请选择视频文件')
    return
  }

  if (file.size > 50 * 1024 * 1024) {
    ElMessage.warning(isEn.value ? 'Video file must not exceed 50MB' : '视频文件不能超过50MB')
    return
  }

  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value)
  if (generatedGifUrl.value) URL.revokeObjectURL(generatedGifUrl.value)

  videoFile.value = file
  videoUrl.value = URL.createObjectURL(file)
  generatedGifUrl.value = ''
  generatedGifBlob.value = null
  isVideoLoaded.value = false
  videoDuration.value = 0
}

const uploadChange: UploadProps['onChange'] = (file) => {
  const rawFile = file.raw
  if (!rawFile) return
  applyVideoFile(rawFile)
}

const triggerFileSelect = () => {
  const input = upload.value?.$el?.querySelector('input[type=file]') as HTMLInputElement | undefined
  input?.click()
}

const handleDrop = (e: DragEvent) => {
  e.preventDefault()
  e.stopPropagation()
  isDragging.value = false
  const file = pickVideoFile(e.dataTransfer?.files)
  if (!file) {
    ElMessage.warning(isEn.value ? 'Please drop a video file' : '请拖入视频文件')
    return
  }
  applyVideoFile(file)
}

const handleDragOver = (e: DragEvent) => {
  e.preventDefault()
  e.stopPropagation()
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
  isDragging.value = true
}

const handleDragLeave = (e: DragEvent) => {
  e.preventDefault()
  const related = e.relatedTarget as Node | null
  if (related && dropZone.value?.contains(related)) return
  isDragging.value = false
}

const onPaste = (e: ClipboardEvent) => {
  const target = e.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
    return
  }

  const fromFiles = pickVideoFile(e.clipboardData?.files)
  if (fromFiles) {
    e.preventDefault()
    applyVideoFile(fromFiles)
    return
  }

  const items = e.clipboardData?.items
  if (!items) return
  const pasted: File[] = []
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    if (item.kind !== 'file') continue
    const file = item.getAsFile()
    if (file) pasted.push(file)
  }
  const file = pickVideoFile(pasted)
  if (file) {
    e.preventDefault()
    applyVideoFile(file)
  }
}

onMounted(() => {
  document.addEventListener('paste', onPaste)
})

onUnmounted(() => {
  document.removeEventListener('paste', onPaste)
  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value)
  if (generatedGifUrl.value) URL.revokeObjectURL(generatedGifUrl.value)
})

const uploadExceed: UploadProps['onExceed'] = (files) => {
  upload.value!.clearFiles()
  const file = files[0] as UploadRawFile
  file.uid = genFileId()
  upload.value!.handleStart(file)
}

const onVideoLoaded = () => {
  if (videoElement.value) {
    videoDuration.value = videoElement.value.duration
    videoSettings.endTime = Math.min(5, videoDuration.value)
    videoSettings.startTime = 0
    isVideoLoaded.value = true
    ElMessage.success(isEn.value ? 'Video loaded successfully' : '视频加载成功')
  }
}

const onTimeUpdate = () => {
  if (videoElement.value) {
    currentTime.value = videoElement.value.currentTime
  }
}

const seekTo = (time: number) => {
  if (videoElement.value) {
    videoElement.value.currentTime = time
  }
}

// 加载 gif.js 库（GIF 编码器，使用本地文件）。
// 之前用的是 gifshot（用 blob URL 创建 worker，受限于 CSP worker-src 策略容易在
// 严格 CSP 站点上被拦截）。gif.js 用普通 script worker（/lib/gif.worker.js），
// 只要 worker-src 'self' 就能跑，跟业务代码本身的 'self' 同源，兼容性更好。
const loadGifjs = async (): Promise<any> => {
  if ((window as any).GIF) {
    return (window as any).GIF
  }

  // 先尝试本地文件
  const localUrl = '/lib/gif.js'

  try {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = localUrl
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('Local file failed'))
      document.head.appendChild(script)
    })
    if ((window as any).GIF) {
      console.log('Using local gif.js')
      return (window as any).GIF
    }
  } catch (e) {
    console.warn('Local file failed, trying CDN...')
  }

  // 备用 CDN（jsDelivr 是 workerScript 路径友好的 CDN）
  const cdnUrls = [
    'https://cdn.jsdelivr.net/npm/gif.js@0.2.0/dist/gif.js',
    'https://cdn.bootcdn.net/ajax/libs/gif.js/0.2.0/gif.js',
  ]

  for (const url of cdnUrls) {
    try {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script')
        script.src = url
        script.onload = () => resolve()
        script.onerror = () => reject(new Error(`Failed: ${url}`))
        document.head.appendChild(script)
      })
      if ((window as any).GIF) {
        console.log('Loaded from:', url)
        return (window as any).GIF
      }
    } catch (e) {
      console.warn(`Failed ${url}`)
    }
  }

  throw new Error(isEn.value ? 'Failed to load GIF library' : '无法加载GIF库')
}

const generateGif = async () => {
  if (!videoUrl.value || !videoElement.value) {
    ElMessage.warning(isEn.value ? 'Please upload a video first' : '请先上传视频')
    return
  }

  const video = videoElement.value
  const duration = videoSettings.endTime - videoSettings.startTime

  if (duration <= 0) {
    ElMessage.warning(isEn.value ? 'End time must be greater than start time' : '结束时间必须大于开始时间')
    return
  }

  if (!video.videoWidth || !video.videoHeight) {
    ElMessage.warning(isEn.value ? 'Cannot read video dimensions; please ensure the file has a valid video track' : '无法获取视频画面尺寸，请确认文件包含有效视频轨道')
    return
  }

  isGenerating.value = true
  progress.value = 0

  try {
    // 加载库（gif.js 用法比 gifshot 直接：构造实例 → addFrame → render，
    // worker 是普通 script worker，跟业务代码同源，避开 blob worker 的 CSP 限制）
    ElMessage.info(isEn.value ? 'Loading GIF library...' : '正在加载GIF库...')
    const GIF = await loadGifjs()
    progress.value = 5

    video.pause()

    const numFrames = Math.max(1, Math.floor(duration * videoSettings.fps))
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    const height = Math.floor(videoSettings.width * (video.videoHeight / video.videoWidth))
    canvas.width = videoSettings.width
    canvas.height = height

    // 构造 GIF 编码器。
    // workerScript 必须指向 /lib/gif.worker.js（同源），CSP worker-src 'self' 即放行。
    // workers: 2 利用多核 CPU 并行编码帧。
    // quality: 10（默认），值越小越慢画质越好，10 是平衡点。
    // delay 单位 ms（gifshot 的 interval 单位 s，这里换算）。
    const gif = new GIF({
      workers: 2,
      quality: 10,
      width: videoSettings.width,
      height,
      workerScript: '/lib/gif.worker.js',
      repeat: 0, // 0 = 永久循环
    })

    // 编码进度：worker 完成一帧就触发一次，0..1 → 10%~95%
    gif.on('progress', (p: number) => {
      progress.value = Math.floor(10 + p * 85)
    })

    // 抽帧：和原来一样用 seeked 事件等视频跳到目标时间，再 drawImage 到 canvas。
    // 不再生成 dataURL（避免大帧在主线程里来回序列化），直接把 canvas 传给 addFrame。
    // copy: true 让 gif.js 在 addFrame 时立刻把像素数据拷进 frame.data，
    // 后面我们继续改 ctx 不会污染已加入的帧。
    for (let i = 0; i < numFrames; i++) {
      const time = videoSettings.startTime + (i / videoSettings.fps)

      if (Math.abs(video.currentTime - time) >= 0.001) {
        await new Promise<void>((resolve, reject) => {
          const cleanup = () => {
            video.removeEventListener('seeked', onSeeked)
            video.removeEventListener('error', onError)
            clearTimeout(timeoutId)
          }
          const onSeeked = () => {
            cleanup()
            resolve()
          }
          const onError = () => {
            cleanup()
            reject(new Error(isEn.value ? 'Failed to seek video frame' : '视频跳帧失败'))
          }
          const timeoutId = window.setTimeout(() => {
            cleanup()
            resolve()
          }, 3000)
          video.addEventListener('seeked', onSeeked)
          video.addEventListener('error', onError)
          video.currentTime = time
        })
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      gif.addFrame(canvas, {
        copy: true,
        delay: Math.round(1000 / videoSettings.fps),
      })
      // 抽帧进度：占 5%~10%
      progress.value = 5 + Math.floor((i + 1) / numFrames * 5)
    }

    // 编码 + 渲染：worker 跑完后 finished 回调直接拿到 Blob
    ElMessage.info(isEn.value ? 'Generating GIF...' : '正在生成GIF...')
    await new Promise<void>((resolve, reject) => {
      gif.on('finished', (blob: Blob) => {
        progress.value = 100
        generatedGifBlob.value = blob
        if (generatedGifUrl.value) {
          URL.revokeObjectURL(generatedGifUrl.value)
        }
        generatedGifUrl.value = URL.createObjectURL(blob)
        ElMessage.success(isEn.value ? 'GIF generated successfully!' : 'GIF生成成功！')
        resolve()
      })
      gif.on('abort', () => {
        reject(new Error(isEn.value ? 'GIF generation aborted' : 'GIF 生成被取消'))
      })
      gif.render()
    })

    video.currentTime = videoSettings.startTime

  } catch (error: any) {
    ElMessage.error((isEn.value ? 'Error: ' : '错误: ') + error.message)
    console.error(error)
  } finally {
    isGenerating.value = false
  }
}

const downloadGif = () => {
  if (!generatedGifBlob.value) return

  const url = URL.createObjectURL(generatedGifBlob.value)
  const a = document.createElement('a')
  a.href = url
  a.download = `video-to-gif-${Date.now()}.gif`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  ElMessage.success(isEn.value ? 'Downloaded successfully' : '下载成功')
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Video to GIF Converter' : '视频转GIF动图'"></DetailHeader>

    <div class="flex flex-col gap-4">
      <div class="bg-white rounded-2xl p-4">
        <div class="flex justify-between items-center mb-4">
          <h3 class="text-body-lg font-semibold text-gray-700">{{ isEn ? '1. Upload Video' : '1. 上传视频' }}</h3>
          <el-upload
            ref="upload"
            :limit="1"
            @exceed="uploadExceed"
            accept="video/*"
            @change="uploadChange"
            :auto-upload="false"
            :show-file-list="false"
          >
            <template #trigger>
              <el-button type="primary">
                <template v-if="!videoFile">{{ isEn ? 'Select Video' : '选择视频' }}</template>
                <template v-else>{{ isEn ? 'Reselect' : '重新选择' }}</template>
              </el-button>
            </template>
          </el-upload>
        </div>

        <div
          ref="dropZone"
          @drop="handleDrop"
          @dragover="handleDragOver"
          @dragenter.prevent="isDragging = true"
          @dragleave="handleDragLeave"
          @click="!videoUrl && triggerFileSelect()"
          :class="[
            'border-2 border-dashed rounded-xl p-6 text-center transition-colors',
            isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400',
            !videoUrl ? 'cursor-pointer' : '',
          ]"
        >
          <template v-if="!videoUrl">
            <div class="text-4xl mb-3">🎬</div>
            <p class="text-body-lg font-medium text-gray-700 mb-1">{{ isEn ? 'Drag video here / Click to select / Ctrl+V to paste' : '拖拽视频到此处 / 点击选择 / Ctrl+V 粘贴' }}</p>
            <p class="text-body-sm text-gray-500">{{ isEn ? 'Supports MP4, WebM, MOV, etc. Recommended under 50MB' : '支持 mp4、webm、mov 等格式，建议不超过 50MB' }}</p>
          </template>
          <div v-else class="video-container">
            <div class="relative bg-black rounded-lg overflow-hidden">
              <video
                ref="videoElement"
                :src="videoUrl"
                class="w-full max-h-64 mx-auto"
                controls
                @loadedmetadata="onVideoLoaded"
                @timeupdate="onTimeUpdate"
                crossorigin="anonymous"
              ></video>
            </div>
            <div class="mt-2 text-body-sm text-gray-500 text-center">
              {{ videoFile?.name }} · {{ isEn ? 'Duration' : '时长' }}: {{ formatTime(videoDuration) }} | {{ isEn ? 'Current' : '当前' }}: {{ formatTime(currentTime) }}
            </div>
            <p class="mt-2 text-caption text-gray-400">{{ isEn ? 'Drop or paste a new video to replace' : '可继续拖入或粘贴新视频替换' }}</p>
          </div>
        </div>
      </div>

      <div v-if="isVideoLoaded" class="bg-white rounded-2xl p-4">
        <h3 class="text-body-lg font-semibold text-gray-700 mb-4">{{ isEn ? '2. Settings' : '2. 设置参数' }}</h3>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="space-y-4">
            <h4 class="font-medium text-gray-600">{{ isEn ? 'Time Range (seconds)' : '时间范围（秒）' }}</h4>

            <div class="space-y-3">
              <div>
                <div class="flex justify-between text-body-sm text-gray-500 mb-1">
                  <span>{{ isEn ? 'Start Time' : '开始时间' }}</span>
                  <span>{{ videoSettings.startTime.toFixed(1) }}s</span>
                </div>
                <el-slider
                  v-model="videoSettings.startTime"
                  :min="0"
                  :max="Math.max(0, videoSettings.endTime - 0.5, videoDuration - 0.5)"
                  :step="0.1"
                  @input="seekTo(videoSettings.startTime)"
                ></el-slider>
              </div>

              <div>
                <div class="flex justify-between text-body-sm text-gray-500 mb-1">
                  <span>{{ isEn ? 'End Time' : '结束时间' }}</span>
                  <span>{{ videoSettings.endTime.toFixed(1) }}s</span>
                </div>
                <el-slider
                  v-model="videoSettings.endTime"
                  :min="Math.min(videoSettings.startTime + 0.5, videoDuration)"
                  :max="videoDuration"
                  :step="0.1"
                ></el-slider>
              </div>

              <div class="p-3 bg-gray-50 rounded-lg">
                <div class="flex justify-between items-center">
                  <span class="text-body-sm text-gray-600">{{ isEn ? 'Selected Duration:' : '选取时长:' }}</span>
                  <span class="text-body-lg font-semibold text-blue-600">
                    {{ (videoSettings.endTime - videoSettings.startTime).toFixed(1) }}{{ isEn ? 's' : '秒' }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div class="space-y-4">
            <h4 class="font-medium text-gray-600">{{ isEn ? 'GIF Parameters' : 'GIF参数' }}</h4>

            <div class="space-y-3">
              <div>
                <div class="flex justify-between text-body-sm text-gray-500 mb-1">
                  <span>{{ isEn ? 'Width' : '宽度' }}</span>
                  <span>{{ videoSettings.width }}px</span>
                </div>
                <el-slider
                  v-model="videoSettings.width"
                  :min="100"
                  :max="640"
                  :step="10"
                ></el-slider>
              </div>

              <div>
                <div class="flex justify-between text-body-sm text-gray-500 mb-1">
                  <span>{{ isEn ? 'Frame Rate (FPS)' : '帧率 (FPS)' }}</span>
                  <span>{{ videoSettings.fps }}</span>
                </div>
                <el-slider
                  v-model="videoSettings.fps"
                  :min="5"
                  :max="12"
                  :step="1"
                ></el-slider>
                <div class="text-caption text-gray-400 mt-1">{{ isEn ? 'Recommended: 5-8 FPS' : '建议5-8帧' }}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-6 flex justify-center">
          <el-button
            type="primary"
            size="large"
            :loading="isGenerating"
            @click="generateGif"
          >
            <template v-if="!isGenerating">
              <span class="mr-2">🎬</span> {{ isEn ? 'Generate GIF' : '生成GIF' }}
            </template>
            <template v-else>
              {{ isEn ? 'Generating...' : '生成中...' }} {{ progress }}%
            </template>
          </el-button>
        </div>

        <div v-if="isGenerating" class="mt-4">
          <el-progress
            :percentage="progress"
            :stroke-width="20"
            status="success"
          ></el-progress>
          <div class="text-body-sm text-gray-500 mt-2 text-center">
            {{ isEn ? 'Loading library and generating GIF, please wait...' : '正在加载库并生成GIF，请稍候...' }}
          </div>
        </div>
      </div>

      <div v-if="generatedGifUrl" class="bg-white rounded-2xl p-4">
        <h3 class="text-body-lg font-semibold text-gray-700 mb-4">{{ isEn ? '3. Preview & Download' : '3. 预览与下载' }}</h3>

        <div class="flex flex-col items-center">
          <div class="border-2 border-dashed border-gray-300 rounded-lg p-4 bg-gray-50">
            <img
              :src="generatedGifUrl"
              :alt="isEn ? 'Generated GIF' : '生成的GIF'"
              class="max-w-full rounded shadow-md"
            />
          </div>

          <div v-if="generatedGifBlob" class="mt-4 text-center">
            <p class="text-body-sm text-gray-500 mb-3">
              {{ isEn ? 'File Size' : '文件大小' }}: {{ (generatedGifBlob.size / 1024).toFixed(2) }} KB
            </p>
            <el-button type="success" size="large" @click="downloadGif">
              <span class="mr-2">⬇️</span> {{ isEn ? 'Download GIF' : '下载GIF' }}
            </el-button>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <div class="space-y-3 text-gray-600">
        <p><strong>{{ isEn ? 'Features:' : '功能特点：' }}</strong></p>
        <ul class="list-disc list-inside space-y-1">
          <li>{{ isEn ? 'Pure client-side processing; videos are never uploaded to any server' : '纯前端处理，视频不上传服务器' }}</li>
          <li>{{ isEn ? 'Supports click to select, drag & drop, and Ctrl+V paste' : '支持点击选择、拖拽上传、Ctrl+V 粘贴视频' }}</li>
          <li>{{ isEn ? 'Customizable video clip time range' : '支持自定义视频片段选择' }}</li>
          <li>{{ isEn ? 'Adjustable GIF width and frame rate' : '可调节GIF宽度和帧率' }}</li>
        </ul>
        <p class="mt-3"><strong>{{ isEn ? 'Tips:' : '使用提示：' }}</strong></p>
        <ul class="list-disc list-inside space-y-1">
          <li>{{ isEn ? 'Recommended video file size under 50MB' : '视频文件建议不超过50MB' }}</li>
          <li>{{ isEn ? 'Recommended GIF duration within 5 seconds' : '建议GIF时长控制在5秒以内' }}</li>
        </ul>
      </div>
    </ToolDetail>
  </div>
</template>

<style scoped>
.video-container video {
  display: block;
}
</style>
