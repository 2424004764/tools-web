<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useLocale } from '@/i18n'
import { ElMessage } from 'element-plus'
import JSZip from 'jszip'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'

const { isEn } = useLocale()

const videoRef = ref<HTMLVideoElement | null>(null)
const videoUrl = ref('')
const videoName = ref('')
const duration = ref(0)
const currentTime = ref(0)
const videoWidth = ref(0)
const videoHeight = ref(0)
const format = ref<'png' | 'jpeg'>('png')
const quality = ref(0.92)

interface CapturedFrame {
  id: string
  time: number
  dataUrl: string
  ext: string
}

const frames = ref<CapturedFrame[]>([])

const handleFile = (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value)
  videoUrl.value = URL.createObjectURL(file)
  videoName.value = file.name
  frames.value = []
}

const onLoadedMeta = () => {
  const v = videoRef.value
  if (!v) return
  duration.value = v.duration || 0
  videoWidth.value = v.videoWidth
  videoHeight.value = v.videoHeight
  currentTime.value = 0
}

const onTimeUpdate = () => {
  if (videoRef.value) currentTime.value = videoRef.value.currentTime
}

const seekTo = (t: number) => {
  const v = videoRef.value
  if (!v) return
  const clamped = Math.max(0, Math.min(duration.value, t))
  v.currentTime = clamped
  currentTime.value = clamped
}

const stepTime = (delta: number) => {
  if (!videoRef.value) return
  videoRef.value.pause()
  seekTo(videoRef.value.currentTime + delta)
}

const formatSec = (s: number) => {
  const m = Math.floor(s / 60)
  const sec = (s % 60).toFixed(2).padStart(5, '0')
  return `${String(m).padStart(2, '0')}:${sec}`
}

const captureFrame = () => {
  const v = videoRef.value
  if (!v || !v.videoWidth) {
    ElMessage.warning(isEn.value ? 'Please load a video first' : '请先加载视频')
    return
  }
  const canvas = document.createElement('canvas')
  canvas.width = v.videoWidth
  canvas.height = v.videoHeight
  canvas.getContext('2d')!.drawImage(v, 0, 0, canvas.width, canvas.height)
  const mime = format.value === 'png' ? 'image/png' : 'image/jpeg'
  const dataUrl = canvas.toDataURL(mime, quality.value)
  frames.value.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: v.currentTime,
    dataUrl,
    ext: format.value === 'png' ? 'png' : 'jpg',
  })
  ElMessage.success(isEn.value ? `Captured frame at ${formatSec(v.currentTime)} (${canvas.width}×${canvas.height})` : `已截取 ${formatSec(v.currentTime)} 画面 (${canvas.width}×${canvas.height})`)
}

const downloadOne = (f: CapturedFrame) => {
  const a = document.createElement('a')
  a.href = f.dataUrl
  const base = (videoName.value || 'video').replace(/\.[^.]+$/, '')
  a.download = `${base}-${f.time.toFixed(2)}s.${f.ext}`
  a.click()
}

const downloadAllZip = async () => {
  if (!frames.value.length) return
  const zip = new JSZip()
  const base = (videoName.value || 'video').replace(/\.[^.]+$/, '')
  frames.value.forEach((f, idx) => {
    const b64 = f.dataUrl.split(',')[1]
    zip.file(`${String(idx + 1).padStart(2, '0')}-${base}-${f.time.toFixed(2)}s.${f.ext}`, b64, { base64: true })
  })
  const blob = await zip.generateAsync({ type: 'blob' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${base}-frames.zip`
  a.click()
  URL.revokeObjectURL(url)
}

onBeforeUnmount(() => {
  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value)
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'HD Video Frame Capture' : '视频帧高清截取'" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <label class="el-button el-button--primary el-button--small cursor-pointer">
            {{ isEn ? 'Select Local Video (MP4 / WebM / MOV)' : '选择本地视频（MP4 / WebM / MOV）' }}
            <input type="file" accept="video/*" class="hidden" @change="handleFile" />
          </label>
          <span v-if="videoName" class="text-xs text-gray-500">
            {{ videoName }} · {{ videoWidth }}×{{ videoHeight }} · {{ formatSec(duration) }}
          </span>
        </div>

        <div class="flex items-center gap-2">
          <el-radio-group v-model="format" size="small">
            <el-radio-button label="png">{{ isEn ? 'Lossless PNG' : '无损 PNG' }}</el-radio-button>
            <el-radio-button label="jpeg">{{ isEn ? 'HD JPG' : '高清 JPG' }}</el-radio-button>
          </el-radio-group>
        </div>
      </div>

      <div v-if="!videoUrl" class="py-16 border-2 border-dashed border-gray-200 dark:border-slate-700 rounded-xl text-center text-gray-400 text-sm">
        {{ isEn ? 'Upload a local video to capture original-resolution HD frames at any moment (processed locally in browser, never uploaded)' : '上传本地视频文件，精准定位任意瞬间截取原画质高清封面（纯浏览器处理，不上传服务器）' }}
      </div>

      <div v-else class="space-y-3">
        <div class="rounded-xl overflow-hidden bg-black flex items-center justify-center max-h-[440px]">
          <video
            ref="videoRef"
            :src="videoUrl"
            controls
            class="max-h-[440px] w-full"
            @loadedmetadata="onLoadedMeta"
            @timeupdate="onTimeUpdate"
          />
        </div>

        <!-- 精准定位与截帧栏 -->
        <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-2">
          <div class="flex items-center gap-3">
            <span class="text-xs font-mono text-gray-500 w-16">{{ formatSec(currentTime) }}</span>
            <el-slider
              :model-value="currentTime"
              :min="0"
              :max="duration || 1"
              :step="0.04"
              :show-tooltip="false"
              class="flex-1"
              @update:model-value="(v: number | number[]) => seekTo(Array.isArray(v) ? v[0] : v)"
            />
            <span class="text-xs font-mono text-gray-500 w-16 text-right">{{ formatSec(duration) }}</span>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1.5">
              <el-button size="small" @click="stepTime(-1)">-1s</el-button>
              <el-button size="small" @click="stepTime(-0.04)">{{ isEn ? '-1 Frame' : '-1 帧' }}</el-button>
              <el-button size="small" @click="stepTime(0.04)">{{ isEn ? '+1 Frame' : '+1 帧' }}</el-button>
              <el-button size="small" @click="stepTime(1)">+1s</el-button>
            </div>
            <el-button type="primary" size="small" @click="captureFrame">{{ isEn ? 'Capture Current HD Frame' : '截取当前高清帧' }}</el-button>
          </div>
        </div>
      </div>

      <!-- 已截取列表 -->
      <div v-if="frames.length" class="space-y-3 pt-2">
        <div class="flex items-center justify-between">
          <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? `Captured Frames (${frames.length})` : `已截取画面（${frames.length} 张）` }}</span>
          <div class="flex gap-2">
            <el-button size="small" type="success" @click="downloadAllZip">{{ isEn ? 'Download All as ZIP' : '打包 ZIP 下载全部' }}</el-button>
            <el-button size="small" @click="frames = []">{{ isEn ? 'Clear' : '清空' }}</el-button>
          </div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <div
            v-for="(f, idx) in frames"
            :key="f.id"
            class="p-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 space-y-2"
          >
            <img :src="f.dataUrl" class="w-full h-28 object-cover rounded-lg" alt="captured frame" />
            <div class="flex items-center justify-between text-xs">
              <span class="font-mono text-gray-500">{{ formatSec(f.time) }}</span>
              <div class="flex gap-1.5">
                <el-button link type="primary" size="small" @click="downloadOne(f)">{{ isEn ? 'Download' : '下载' }}</el-button>
                <el-button link type="danger" size="small" @click="frames.splice(idx, 1)">{{ isEn ? 'Del' : '删' }}</el-button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn ? 'Local video cover and HD frame capture tool: supports browser-playable formats such as MP4/WebM/MOV, timeline scrubbing and frame-by-frame (±0.04s / ±1s) fine tuning, lossless PNG or HD JPG export at original resolution, and batch ZIP download.' : '本地视频封面与高清帧截取工具：支持 MP4/WebM/MOV 等浏览器可播格式，提供时间轴拖动与逐帧（±0.04s / ±1s）微调，按原始视频分辨率导出无损 PNG 或高清 JPG，并支持多帧打包 ZIP 下载。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
