<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useLocale } from '@/i18n'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'

const { isEn } = useLocale()

const videoRef = ref<HTMLVideoElement | null>(null)
const previewWrapRef = ref<HTMLDivElement | null>(null)

const videoUrl = ref('')
const videoName = ref('')
const videoSize = ref(0)
const duration = ref(0)
const currentTime = ref(0)
const videoWidth = ref(0)
const videoHeight = ref(0)
const isPlaying = ref(false)
const loopSelection = ref(true)

// 时间裁剪（秒）
const trimStart = ref(0)
const trimEnd = ref(0)

// 画面裁剪（归一化 0..1）
const cropEnabled = ref(true)
const aspectPreset = ref<'free' | '16:9' | '9:16' | '1:1' | '4:3' | '3:4'>('free')
const crop = reactive({
  x: 0,
  y: 0,
  w: 1,
  h: 1,
})

// 导出选项
const keepAudio = ref(true)
const bitrateMbps = ref(4)
const exportFormat = ref('')
const isExporting = ref(false)
const exportProgress = ref(0)
const exportedUrl = ref('')
const exportedSize = ref(0)
const exportedExt = ref('webm')

let exportAbort = false
let activeRecorder: MediaRecorder | null = null
let activeAudioCtx: AudioContext | null = null

interface FormatOption {
  label: string
  mime: string
  ext: string
}

const supportedFormats = computed<FormatOption[]>(() => {
  if (typeof MediaRecorder === 'undefined') return []
  const candidates: FormatOption[] = [
    { label: 'MP4 (H.264)', mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { label: 'MP4', mime: 'video/mp4', ext: 'mp4' },
    { label: 'WebM (VP9)', mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { label: 'WebM (VP8)', mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { label: 'WebM', mime: 'video/webm', ext: 'webm' },
  ]
  return candidates.filter((c) => {
    try {
      return MediaRecorder.isTypeSupported(c.mime)
    } catch {
      return false
    }
  })
})

watch(
  supportedFormats,
  (list) => {
    if (list.length && !exportFormat.value) {
      exportFormat.value = list[0].mime
    }
  },
  { immediate: true },
)

const clipDuration = computed(() => Math.max(0, trimEnd.value - trimStart.value))

const outputPixelSize = computed(() => {
  if (!videoWidth.value || !videoHeight.value) return { w: 0, h: 0 }
  const w = cropEnabled.value ? Math.round(videoWidth.value * crop.w) : videoWidth.value
  const h = cropEnabled.value ? Math.round(videoHeight.value * crop.h) : videoHeight.value
  // 保证偶数分辨率，兼容多数视频编码器
  return {
    w: Math.max(2, w - (w % 2)),
    h: Math.max(2, h - (h % 2)),
  }
})

const formatTime = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return '00:00.00'
  const m = Math.floor(s / 60)
  const sec = (s % 60).toFixed(2).padStart(5, '0')
  return `${String(m).padStart(2, '0')}:${sec}`
}

const formatBytes = (bytes: number) => {
  if (!bytes) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const resetCrop = () => {
  crop.x = 0
  crop.y = 0
  crop.w = 1
  crop.h = 1
  aspectPreset.value = 'free'
}

const applyAspectPreset = (preset: 'free' | '16:9' | '9:16' | '1:1' | '4:3' | '3:4') => {
  aspectPreset.value = preset
  if (preset === 'free' || !videoWidth.value || !videoHeight.value) return
  const [rw, rh] = preset.split(':').map(Number)
  const targetRatio = rw / rh
  const videoRatio = videoWidth.value / videoHeight.value
  let w = 1
  let h = 1
  if (videoRatio > targetRatio) {
    // 视频更宽，以高度为基准
    h = 1
    w = targetRatio / videoRatio
  } else {
    // 视频更高，以宽度为基准
    w = 1
    h = videoRatio / targetRatio
  }
  crop.w = Math.min(1, Math.max(0.05, w))
  crop.h = Math.min(1, Math.max(0.05, h))
  crop.x = (1 - crop.w) / 2
  crop.y = (1 - crop.h) / 2
  cropEnabled.value = true
}

const loadFile = (file: File) => {
  if (!file.type.startsWith('video/')) {
    ElMessage.warning(isEn.value ? 'Please select a video file' : '请选择视频文件')
    return
  }
  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value)
  if (exportedUrl.value) {
    URL.revokeObjectURL(exportedUrl.value)
    exportedUrl.value = ''
    exportedSize.value = 0
  }
  videoUrl.value = URL.createObjectURL(file)
  videoName.value = file.name
  videoSize.value = file.size
  isPlaying.value = false
  resetCrop()
}

const handleFileInput = (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) loadFile(file)
}

const handleDrop = (e: DragEvent) => {
  const file = e.dataTransfer?.files?.[0]
  if (file) loadFile(file)
}

const onLoadedMeta = () => {
  const v = videoRef.value
  if (!v) return
  duration.value = v.duration || 0
  videoWidth.value = v.videoWidth
  videoHeight.value = v.videoHeight
  trimStart.value = 0
  trimEnd.value = Number(duration.value.toFixed(2))
  currentTime.value = 0
}

const onTimeUpdate = () => {
  const v = videoRef.value
  if (!v) return
  currentTime.value = v.currentTime
  if (loopSelection.value && isPlaying.value && trimEnd.value > trimStart.value && v.currentTime >= trimEnd.value) {
    v.currentTime = trimStart.value
  }
}

const togglePlay = () => {
  const v = videoRef.value
  if (!v) return
  if (v.paused) {
    if (v.currentTime < trimStart.value || v.currentTime >= trimEnd.value) {
      v.currentTime = trimStart.value
    }
    v.play()
    isPlaying.value = true
  } else {
    v.pause()
    isPlaying.value = false
  }
}

const seekTo = (t: number) => {
  const v = videoRef.value
  if (!v) return
  const clamped = Math.max(0, Math.min(duration.value, t))
  v.currentTime = clamped
  currentTime.value = clamped
}

const stepTime = (delta: number) => {
  const v = videoRef.value
  if (!v) return
  v.pause()
  isPlaying.value = false
  seekTo(v.currentTime + delta)
}

const setStartHere = () => {
  const t = Number(currentTime.value.toFixed(2))
  trimStart.value = Math.min(t, Math.max(0, trimEnd.value - 0.1))
}

const setEndHere = () => {
  const t = Number(currentTime.value.toFixed(2))
  trimEnd.value = Math.max(t, Math.min(duration.value, trimStart.value + 0.1))
}

const onTrimRangeChange = (val: number | number[]) => {
  if (!Array.isArray(val) || val.length !== 2) return
  trimStart.value = val[0]
  trimEnd.value = val[1]
}

// 画面裁剪框拖拽/缩放交互
type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | null
let dragMode: DragMode = null
let dragStartClientX = 0
let dragStartClientY = 0
let dragInitCrop = { x: 0, y: 0, w: 1, h: 1 }

const getVideoRenderRect = () => {
  const el = videoRef.value
  if (!el || !videoWidth.value || !videoHeight.value) return null
  const rect = el.getBoundingClientRect()
  const elemRatio = rect.width / rect.height
  const vidRatio = videoWidth.value / videoHeight.value
  let renderW = rect.width
  let renderH = rect.height
  let offsetX = 0
  let offsetY = 0
  if (elemRatio > vidRatio) {
    renderW = rect.height * vidRatio
    offsetX = (rect.width - renderW) / 2
  } else {
    renderH = rect.width / vidRatio
    offsetY = (rect.height - renderH) / 2
  }
  return { left: rect.left + offsetX, top: rect.top + offsetY, width: renderW, height: renderH }
}

const startCropDrag = (mode: DragMode, e: PointerEvent) => {
  if (!cropEnabled.value) return
  e.preventDefault()
  e.stopPropagation()
  dragMode = mode
  dragStartClientX = e.clientX
  dragStartClientY = e.clientY
  dragInitCrop = { x: crop.x, y: crop.y, w: crop.w, h: crop.h }
  window.addEventListener('pointermove', onCropDragMove)
  window.addEventListener('pointerup', stopCropDrag)
}

const onCropDragMove = (e: PointerEvent) => {
  if (!dragMode) return
  const rect = getVideoRenderRect()
  if (!rect || rect.width <= 0 || rect.height <= 0) return
  const dx = (e.clientX - dragStartClientX) / rect.width
  const dy = (e.clientY - dragStartClientY) / rect.height
  const minSize = 0.08

  if (dragMode === 'move') {
    crop.x = Math.max(0, Math.min(1 - dragInitCrop.w, dragInitCrop.x + dx))
    crop.y = Math.max(0, Math.min(1 - dragInitCrop.h, dragInitCrop.y + dy))
    return
  }

  let x = dragInitCrop.x
  let y = dragInitCrop.y
  let w = dragInitCrop.w
  let h = dragInitCrop.h

  if (dragMode === 'se') {
    w = Math.max(minSize, Math.min(1 - x, dragInitCrop.w + dx))
    h = Math.max(minSize, Math.min(1 - y, dragInitCrop.h + dy))
  } else if (dragMode === 'sw') {
    const newX = Math.max(0, Math.min(dragInitCrop.x + dragInitCrop.w - minSize, dragInitCrop.x + dx))
    w = dragInitCrop.x + dragInitCrop.w - newX
    x = newX
    h = Math.max(minSize, Math.min(1 - y, dragInitCrop.h + dy))
  } else if (dragMode === 'ne') {
    w = Math.max(minSize, Math.min(1 - x, dragInitCrop.w + dx))
    const newY = Math.max(0, Math.min(dragInitCrop.y + dragInitCrop.h - minSize, dragInitCrop.y + dy))
    h = dragInitCrop.y + dragInitCrop.h - newY
    y = newY
  } else if (dragMode === 'nw') {
    const newX = Math.max(0, Math.min(dragInitCrop.x + dragInitCrop.w - minSize, dragInitCrop.x + dx))
    const newY = Math.max(0, Math.min(dragInitCrop.y + dragInitCrop.h - minSize, dragInitCrop.y + dy))
    w = dragInitCrop.x + dragInitCrop.w - newX
    h = dragInitCrop.y + dragInitCrop.h - newY
    x = newX
    y = newY
  }

  // 若锁定了比例，则按比例约束高度
  if (aspectPreset.value !== 'free' && videoWidth.value && videoHeight.value) {
    const [rw, rh] = aspectPreset.value.split(':').map(Number)
    const targetRatio = rw / rh
    const videoRatio = videoWidth.value / videoHeight.value
    const desiredH = (w * videoRatio) / targetRatio
    if (y + desiredH <= 1 && desiredH >= minSize) {
      h = desiredH
    } else {
      const maxH = 1 - y
      h = Math.max(minSize, maxH)
      w = Math.min(1 - x, (h * targetRatio) / videoRatio)
    }
  }

  crop.x = x
  crop.y = y
  crop.w = w
  crop.h = h
}

const stopCropDrag = () => {
  dragMode = null
  window.removeEventListener('pointermove', onCropDragMove)
  window.removeEventListener('pointerup', stopCropDrag)
}

// 导出裁剪后的视频
const cancelExport = () => {
  exportAbort = true
  try {
    activeRecorder?.stop()
  } catch {
    // ignore
  }
}

const exportVideo = async () => {
  if (!videoUrl.value || !videoWidth.value || !videoHeight.value) {
    ElMessage.warning(isEn.value ? 'Please load a video first' : '请先加载视频')
    return
  }
  if (clipDuration.value < 0.1) {
    ElMessage.warning(isEn.value ? 'Clip duration must be at least 0.1s' : '裁剪片段时长至少需要 0.1 秒')
    return
  }
  if (!supportedFormats.value.length) {
    ElMessage.error(isEn.value ? 'Your browser does not support MediaRecorder' : '当前浏览器不支持 MediaRecorder 视频导出')
    return
  }

  // 暂停预览播放器
  if (videoRef.value && !videoRef.value.paused) {
    videoRef.value.pause()
    isPlaying.value = false
  }

  isExporting.value = true
  exportProgress.value = 0
  exportAbort = false
  if (exportedUrl.value) {
    URL.revokeObjectURL(exportedUrl.value)
    exportedUrl.value = ''
    exportedSize.value = 0
  }

  const fmt = supportedFormats.value.find((f) => f.mime === exportFormat.value) || supportedFormats.value[0]
  exportedExt.value = fmt.ext

  const outW = outputPixelSize.value.w
  const outH = outputPixelSize.value.h
  const sx = cropEnabled.value ? Math.round(crop.x * videoWidth.value) : 0
  const sy = cropEnabled.value ? Math.round(crop.y * videoHeight.value) : 0
  const sw = cropEnabled.value ? Math.round(crop.w * videoWidth.value) : videoWidth.value
  const sh = cropEnabled.value ? Math.round(crop.h * videoHeight.value) : videoHeight.value

  const offVideo = document.createElement('video')
  offVideo.src = videoUrl.value
  offVideo.crossOrigin = 'anonymous'
  offVideo.playsInline = true
  offVideo.muted = false
  offVideo.volume = 1

  try {
    await new Promise<void>((resolve, reject) => {
      offVideo.onloadedmetadata = () => resolve()
      offVideo.onerror = () => reject(new Error('Video load error'))
    })

    offVideo.currentTime = trimStart.value
    await new Promise<void>((resolve) => {
      offVideo.onseeked = () => resolve()
    })

    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    const ctx = canvas.getContext('2d')!

    const canvasStream = canvas.captureStream(30)
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()]

    if (keepAudio.value) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        activeAudioCtx = new AudioCtx()
        const source = activeAudioCtx.createMediaElementSource(offVideo)
        const dest = activeAudioCtx.createMediaStreamDestination()
        source.connect(dest)
        // 不连到扬声器，避免导出时吵闹
        const audioTracks = dest.stream.getAudioTracks()
        tracks.push(...audioTracks)
      } catch {
        // 无音轨或浏览器不支持时静默跳过
      }
    } else {
      offVideo.muted = true
    }

    const combinedStream = new MediaStream(tracks)
    const chunks: BlobPart[] = []
    const recorder = new MediaRecorder(combinedStream, {
      mimeType: fmt.mime,
      videoBitsPerSecond: bitrateMbps.value * 1_000_000,
    })
    activeRecorder = recorder

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data)
    }

    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve()
    })

    recorder.start(200)
    await offVideo.play()

    let rafId = 0
    const drawLoop = () => {
      if (exportAbort || offVideo.paused || offVideo.ended || offVideo.currentTime >= trimEnd.value) {
        offVideo.pause()
        if (recorder.state !== 'inactive') recorder.stop()
        return
      }
      ctx.drawImage(offVideo, sx, sy, sw, sh, 0, 0, outW, outH)
      const pct = Math.min(99, Math.max(0, Math.round(((offVideo.currentTime - trimStart.value) / clipDuration.value) * 100)))
      exportProgress.value = pct
      rafId = requestAnimationFrame(drawLoop)
    }
    rafId = requestAnimationFrame(drawLoop)

    await stopped
    cancelAnimationFrame(rafId)
    offVideo.pause()
    combinedStream.getTracks().forEach((t) => t.stop())
    if (activeAudioCtx) {
      await activeAudioCtx.close().catch(() => {})
      activeAudioCtx = null
    }
    activeRecorder = null

    if (exportAbort) {
      ElMessage.info(isEn.value ? 'Export cancelled' : '已取消导出')
      return
    }

    const blob = new Blob(chunks, { type: fmt.mime })
    exportedUrl.value = URL.createObjectURL(blob)
    exportedSize.value = blob.size
    exportProgress.value = 100
    ElMessage.success(isEn.value ? 'Video cropped successfully' : '视频裁剪完成，可预览或下载')
  } catch (err) {
    console.error(err)
    ElMessage.error(isEn.value ? 'Failed to export video' : '视频导出失败，请尝试切换格式或缩短片段')
  } finally {
    isExporting.value = false
    offVideo.src = ''
  }
}

const downloadExported = () => {
  if (!exportedUrl.value) return
  const base = (videoName.value || 'video').replace(/\.[^.]+$/, '')
  const a = document.createElement('a')
  a.href = exportedUrl.value
  a.download = `${base}-cropped.${exportedExt.value}`
  a.click()
}

onBeforeUnmount(() => {
  stopCropDrag()
  cancelExport()
  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value)
  if (exportedUrl.value) URL.revokeObjectURL(exportedUrl.value)
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Online Video Cropper' : '在线视频裁剪'" />

    <div class="p-4 md:p-5 rounded-2xl bg-white shadow-sm space-y-5">
      <!-- 上传区 -->
      <div
        v-if="!videoUrl"
        class="border-2 border-dashed border-gray-300 hover:border-blue-400 rounded-2xl p-10 text-center transition-colors bg-gray-50/60"
        @dragover.prevent
        @drop.prevent="handleDrop"
      >
        <div class="text-4xl mb-3">🎬</div>
        <div class="text-base font-medium text-gray-800 mb-1">
          {{ isEn ? 'Drop a local video here or click to select' : '拖拽本地视频到此处，或点击选择视频' }}
        </div>
        <div class="text-xs text-gray-500 mb-4">
          {{ isEn ? 'Supports MP4 / WebM / MOV · 100% local browser processing, never uploaded' : '支持 MP4 / WebM / MOV 等常见格式 · 纯前端本地处理，视频不上传服务器' }}
        </div>
        <label class="inline-flex items-center px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer transition-colors">
          {{ isEn ? 'Select Video' : '选择本地视频' }}
          <input type="file" accept="video/*" class="hidden" @change="handleFileInput" />
        </label>
      </div>

      <!-- 主工作区 -->
      <template v-else>
        <!-- 顶部信息栏 -->
        <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div class="flex flex-wrap items-center gap-3 text-sm text-gray-600">
            <span class="font-medium text-gray-900 truncate max-w-[240px]" :title="videoName">{{ videoName }}</span>
            <span class="px-2 py-0.5 rounded bg-gray-100 text-xs">{{ videoWidth }}×{{ videoHeight }}</span>
            <span class="px-2 py-0.5 rounded bg-gray-100 text-xs">{{ formatTime(duration) }}</span>
            <span class="px-2 py-0.5 rounded bg-gray-100 text-xs">{{ formatBytes(videoSize) }}</span>
          </div>
          <label class="inline-flex items-center px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-medium text-gray-700 cursor-pointer">
            {{ isEn ? 'Change Video' : '更换视频' }}
            <input type="file" accept="video/*" class="hidden" @change="handleFileInput" />
          </label>
        </div>

        <!-- 视频预览 + 画面裁剪框 -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div class="lg:col-span-2 space-y-3">
            <div ref="previewWrapRef" class="relative bg-black rounded-xl overflow-hidden flex items-center justify-center select-none" style="min-height: 320px; max-height: 520px;">
              <video
                ref="videoRef"
                :src="videoUrl"
                class="max-h-[520px] max-w-full block"
                playsinline
                @loadedmetadata="onLoadedMeta"
                @timeupdate="onTimeUpdate"
                @ended="isPlaying = false"
              />
              <!-- 画面裁剪叠层 -->
              <div
                v-if="cropEnabled && videoWidth > 0"
                class="absolute inset-0 pointer-events-none flex items-center justify-center"
              >
                <div
                  class="relative"
                  :style="{
                    aspectRatio: `${videoWidth} / ${videoHeight}`,
                    height: '100%',
                    maxWidth: '100%',
                  }"
                >
                  <!-- 裁剪选框 -->
                  <div
                    class="absolute border-2 border-blue-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.48)] pointer-events-auto cursor-move"
                    :style="{
                      left: `${crop.x * 100}%`,
                      top: `${crop.y * 100}%`,
                      width: `${crop.w * 100}%`,
                      height: `${crop.h * 100}%`,
                    }"
                    @pointerdown="startCropDrag('move', $event)"
                  >
                    <!-- 三分辅助线 -->
                    <div class="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-40">
                      <div v-for="i in 9" :key="i" class="border border-white/50"></div>
                    </div>
                    <!-- 四角缩放手柄 -->
                    <div class="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-500 rounded-sm cursor-nwse-resize" @pointerdown="startCropDrag('nw', $event)" />
                    <div class="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-500 rounded-sm cursor-nesw-resize" @pointerdown="startCropDrag('ne', $event)" />
                    <div class="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-500 rounded-sm cursor-nesw-resize" @pointerdown="startCropDrag('sw', $event)" />
                    <div class="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-500 rounded-sm cursor-nwse-resize" @pointerdown="startCropDrag('se', $event)" />
                  </div>
                </div>
              </div>
            </div>

            <!-- 播放与时间轴控制 -->
            <div class="p-3.5 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <el-button type="primary" size="small" @click="togglePlay">
                    {{ isPlaying ? (isEn ? 'Pause' : '暂停') : (isEn ? 'Play' : '播放') }}
                  </el-button>
                  <el-button size="small" @click="stepTime(-1)">-1s</el-button>
                  <el-button size="small" @click="stepTime(-0.1)">-0.1s</el-button>
                  <el-button size="small" @click="stepTime(0.1)">+0.1s</el-button>
                  <el-button size="small" @click="stepTime(1)">+1s</el-button>
                </div>
                <div class="flex items-center gap-3 text-xs text-gray-600">
                  <el-checkbox v-model="loopSelection" size="small">
                    {{ isEn ? 'Loop selection' : '循环播放选区' }}
                  </el-checkbox>
                  <span class="font-mono text-gray-800">{{ formatTime(currentTime) }} / {{ formatTime(duration) }}</span>
                </div>
              </div>

              <!-- 片段范围滑块 -->
              <div class="px-1">
                <el-slider
                  :model-value="[trimStart, trimEnd]"
                  range
                  :min="0"
                  :max="Math.max(0.1, Number(duration.toFixed(2)))"
                  :step="0.05"
                  :format-tooltip="(v: number) => formatTime(v)"
                  @update:model-value="onTrimRangeChange"
                />
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-gray-500">{{ isEn ? 'Start' : '起点' }}:</span>
                  <el-input-number v-model="trimStart" :min="0" :max="Math.max(0, trimEnd - 0.1)" :step="0.1" :precision="2" size="small" style="width: 110px" />
                  <el-button size="small" link type="primary" @click="setStartHere">{{ isEn ? 'Set here' : '设为当前' }}</el-button>

                  <span class="text-gray-500 ml-2">{{ isEn ? 'End' : '终点' }}:</span>
                  <el-input-number v-model="trimEnd" :min="Math.min(duration, trimStart + 0.1)" :max="duration" :step="0.1" :precision="2" size="small" style="width: 110px" />
                  <el-button size="small" link type="primary" @click="setEndHere">{{ isEn ? 'Set here' : '设为当前' }}</el-button>
                </div>
                <div class="text-gray-700 font-medium">
                  {{ isEn ? 'Clip' : '裁剪时长' }}: <span class="font-mono text-blue-600">{{ formatTime(clipDuration) }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 右侧参数与导出面板 -->
          <div class="space-y-4">
            <!-- 画面裁剪设置 -->
            <div class="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-sm font-semibold text-gray-800">{{ isEn ? 'Frame Crop' : '画面裁剪' }}</span>
                <el-switch v-model="cropEnabled" size="small" />
              </div>

              <div class="flex flex-wrap gap-1.5">
                <el-button
                  v-for="p in (['free', '16:9', '9:16', '1:1', '4:3', '3:4'] as const)"
                  :key="p"
                  size="small"
                  :type="aspectPreset === p ? 'primary' : 'default'"
                  :disabled="!cropEnabled"
                  @click="applyAspectPreset(p)"
                >
                  {{ p === 'free' ? (isEn ? 'Free' : '自由') : p }}
                </el-button>
              </div>

              <div class="flex items-center justify-between text-xs text-gray-600 pt-1">
                <span>{{ isEn ? 'Output Resolution' : '输出分辨率' }}</span>
                <span class="font-mono font-medium text-gray-900">{{ outputPixelSize.w }} × {{ outputPixelSize.h }}</span>
              </div>

              <el-button size="small" class="w-full" @click="resetCrop">
                {{ isEn ? 'Reset Full Frame' : '重置为完整画面' }}
              </el-button>
            </div>

            <!-- 导出设置 -->
            <div class="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
              <div class="text-sm font-semibold text-gray-800">{{ isEn ? 'Export Settings' : '导出设置' }}</div>

              <div class="space-y-1">
                <div class="text-xs text-gray-500">{{ isEn ? 'Format' : '输出格式' }}</div>
                <el-select v-model="exportFormat" size="small" class="w-full">
                  <el-option v-for="f in supportedFormats" :key="f.mime" :label="f.label" :value="f.mime" />
                </el-select>
              </div>

              <div class="space-y-1">
                <div class="text-xs text-gray-500">{{ isEn ? 'Video Bitrate' : '视频码率（画质）' }}</div>
                <el-radio-group v-model="bitrateMbps" size="small" class="w-full">
                  <el-radio-button :value="2">{{ isEn ? 'Compact (2M)' : '紧凑 2M' }}</el-radio-button>
                  <el-radio-button :value="4">{{ isEn ? 'Standard (4M)' : '标准 4M' }}</el-radio-button>
                  <el-radio-button :value="8">{{ isEn ? 'High (8M)' : '高清 8M' }}</el-radio-button>
                </el-radio-group>
              </div>

              <div class="flex items-center justify-between pt-1">
                <span class="text-xs text-gray-600">{{ isEn ? 'Keep Audio Track' : '保留原视频声音' }}</span>
                <el-switch v-model="keepAudio" size="small" />
              </div>

              <div v-if="isExporting" class="space-y-2 pt-2">
                <el-progress :percentage="exportProgress" :stroke-width="8" />
                <div class="flex items-center justify-between text-xs text-gray-500">
                  <span>{{ isEn ? 'Rendering locally in real-time...' : '正在本地实时渲染导出...' }}</span>
                  <el-button size="small" type="danger" link @click="cancelExport">{{ isEn ? 'Cancel' : '取消' }}</el-button>
                </div>
              </div>

              <el-button
                type="primary"
                class="w-full"
                :loading="isExporting"
                :disabled="isExporting"
                @click="exportVideo"
              >
                {{ isExporting ? (isEn ? 'Exporting...' : '正在导出...') : (isEn ? 'Crop & Export Video' : '开始裁剪并导出') }}
              </el-button>
            </div>
          </div>
        </div>

        <!-- 导出结果预览 -->
        <div v-if="exportedUrl" class="p-4 rounded-xl bg-green-50/70 border border-green-200 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-sm font-semibold text-green-800">
              {{ isEn ? 'Cropped Video Ready' : '裁剪完成' }} · {{ formatBytes(exportedSize) }}
            </div>
            <el-button type="success" size="small" @click="downloadExported">
              {{ isEn ? 'Download Video' : '下载裁剪后的视频' }}
            </el-button>
          </div>
          <video :src="exportedUrl" controls class="max-h-[360px] rounded-lg bg-black mx-auto" />
        </div>
      </template>
    </div>

    <ToolDetail :title="isEn ? 'About Online Video Cropper' : '工具说明'">
      <div class="text-sm text-gray-600 leading-7 space-y-2">
        <template v-if="isEn">
          <p><strong>Online Video Cropper</strong> runs 100% locally in your browser — your video files are never uploaded to any server.</p>
          <ul class="list-disc pl-5 space-y-1">
            <li><strong>Timeline Trim:</strong> Drag the range slider or enter exact start/end seconds to cut out unwanted intro/outro clips, with ±0.1s / ±1s fine stepping and loop preview.</li>
            <li><strong>Frame Area Crop:</strong> Drag and resize the crop box directly on the video preview with rule-of-thirds guides, supporting Free, 16:9, 9:16, 1:1, 4:3, and 3:4 aspect ratio presets.</li>
            <li><strong>Flexible Export:</strong> Choose browser-supported MP4 or WebM formats, adjust video bitrate (2M / 4M / 8M), and keep or mute the original audio track.</li>
          </ul>
        </template>
        <template v-else>
          <p><strong>在线视频裁剪</strong>是一款纯前端本地运行的视频剪辑工具，所有视频解码、画面裁剪与重新编码均在浏览器本地完成，视频文件绝不上传服务器，充分保护隐私。</p>
          <ul class="list-disc pl-5 space-y-1">
            <li><strong>时间轴片段剪切：</strong>支持双滑块拖拽或精确输入起止秒数（去头去尾/截取精华片段），提供 ±0.1s / ±1s 逐帧微调、一键「设为当前」及选区循环预览。</li>
            <li><strong>画面区域裁剪：</strong>直接在视频预览画面上拖拽移动与四角缩放裁剪框（附三分构图辅助线），支持自由比例以及 16:9、9:16、1:1、4:3、3:4 常用比例预设，实时显示输出分辨率。</li>
            <li><strong>自定义导出：</strong>自动适配浏览器支持的 MP4 / WebM 编码格式，可选 2M / 4M / 8M 视频码率，支持保留原音轨或一键静音导出。</li>
          </ul>
        </template>
      </div>
    </ToolDetail>
  </div>
</template>
