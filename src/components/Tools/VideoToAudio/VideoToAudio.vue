<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import Download from '~icons/ep/download'
import RefreshRight from '~icons/ep/refresh-right'
import UploadFilled from '~icons/ep/upload-filled'
import VideoPlay from '~icons/ep/video-play'
import Headset from '~icons/ep/headset'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { createMp3Encoder, createOggEncoder } from 'wasm-media-encoders'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '视频提取音频',
})

type ExportFormat = 'mp3' | 'wav' | 'ogg'

// —— 视频文件与元数据 ——
const videoFile = ref<File | null>(null)
const videoUrl = ref('')
const videoName = ref('')
const videoSize = ref(0)
const videoResolution = ref('')
const videoEl = ref<HTMLVideoElement | null>(null)

// —— 解码后的音频 ——
const audioBuffer = ref<AudioBuffer | null>(null)
const decoding = ref(false)
const decodeError = ref('')
const duration = computed(() => audioBuffer.value?.duration ?? 0)
const sampleRate = computed(() => audioBuffer.value?.sampleRate ?? 0)
const channelCount = computed(() => audioBuffer.value?.numberOfChannels ?? 0)

// —— 截取范围与音效 ——
const trimStart = ref(0)
const trimEnd = ref(0)
const fadeInSec = ref(0)
const fadeOutSec = ref(0)
const volumeGain = ref(100) // 音量百分比 50% ~ 200%

// —— 导出配置 ——
const format = ref<ExportFormat>('mp3')
const mp3Bitrate = ref<128 | 192 | 256 | 320>(192)
const oggQuality = ref(6)
const monoMix = ref(false)
const exporting = ref(false)
const exportProgress = ref(0)

// —— 导出结果 ——
const resultUrl = ref('')
const resultBytes = ref(0)
const resultDuration = ref(0)
const resultExt = ref<ExportFormat>('mp3')

// —— 波形预览 Canvas ——
const waveCanvas = ref<HTMLCanvasElement | null>(null)

let audioCtx: AudioContext | null = null
const getCtx = (): AudioContext => {
  if (!audioCtx) audioCtx = new AudioContext()
  return audioCtx
}

const formatSize = (bytes: number) => {
  if (!bytes) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

const pad = (n: number) => String(n).padStart(2, '0')

const formatDuration = (sec: number) => {
  const safe = Math.max(0, sec)
  const total = Math.floor(safe)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const ms = Math.floor((safe - total) * 10)
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}.${ms}`
}

const stripExt = (name: string) => name.replace(/\.[^.]+$/, '') || 'audio'

const trimDuration = computed(() => Math.max(0, trimEnd.value - trimStart.value))

const onBeforeUnloadGuard = (e: BeforeUnloadEvent) => {
  e.preventDefault()
  e.returnValue = ''
}

// —— 绘制简易波形预览 ——
const drawWaveform = () => {
  const canvas = waveCanvas.value
  const buf = audioBuffer.value
  if (!canvas || !buf) return

  const dpr = window.devicePixelRatio || 1
  const width = canvas.clientWidth || 600
  const height = canvas.clientHeight || 96
  canvas.width = Math.floor(width * dpr)
  canvas.height = Math.floor(height * dpr)

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(dpr, dpr)
  ctx.clearRect(0, 0, width, height)

  const data = buf.getChannelData(0)
  const bars = Math.max(40, Math.floor(width / 3))
  const step = Math.max(1, Math.floor(data.length / bars))
  const midY = height / 2

  const startRatio = duration.value > 0 ? trimStart.value / duration.value : 0
  const endRatio = duration.value > 0 ? trimEnd.value / duration.value : 1

  // 选中区域背景
  const selX = startRatio * width
  const selW = Math.max(0, (endRatio - startRatio) * width)
  ctx.fillStyle = 'rgba(99, 102, 241, 0.12)'
  ctx.fillRect(selX, 0, selW, height)

  for (let i = 0; i < bars; i++) {
    let peak = 0
    const startIdx = i * step
    const endIdx = Math.min(data.length, startIdx + step)
    for (let j = startIdx; j < endIdx; j += Math.max(1, Math.floor(step / 64))) {
      const abs = Math.abs(data[j])
      if (abs > peak) peak = abs
    }
    const ratio = i / bars
    const inRange = ratio >= startRatio && ratio <= endRatio
    const barH = Math.max(3, peak * (height - 16))
    ctx.fillStyle = inRange ? '#6366f1' : '#cbd5e1'
    ctx.fillRect(i * 3, midY - barH / 2, 2, barH)
  }

  // 起止边界线
  ctx.fillStyle = '#4f46e5'
  ctx.fillRect(Math.max(0, selX - 1), 0, 2, height)
  ctx.fillRect(Math.min(width - 2, selX + selW - 1), 0, 2, height)
}

watch([trimStart, trimEnd, audioBuffer], () => {
  requestAnimationFrame(drawWaveform)
})

const clampRange = () => {
  const dur = duration.value
  if (!dur) return
  trimStart.value = Math.min(Math.max(0, Number(trimStart.value) || 0), dur)
  trimEnd.value = Math.min(Math.max(trimStart.value, Number(trimEnd.value) || dur), dur)
}

const syncStartFromVideo = () => {
  if (!videoEl.value || !duration.value) return
  const t = Number(videoEl.value.currentTime.toFixed(1))
  trimStart.value = Math.min(t, trimEnd.value)
}

const syncEndFromVideo = () => {
  if (!videoEl.value || !duration.value) return
  const t = Number(videoEl.value.currentTime.toFixed(1))
  trimEnd.value = Math.max(t, trimStart.value)
}

const resetRange = () => {
  trimStart.value = 0
  trimEnd.value = Number(duration.value.toFixed(2))
}

// —— 上传并解码视频音轨 ——
const handleFile = async (file: File) => {
  if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov|mkv|m4v|ogv|avi|flv)$/i.test(file.name)) {
    ElMessage.warning(isEn.value ? 'Please select a valid video file' : '请选择有效的视频文件（如 MP4、WebM、MOV）')
    return
  }

  cleanupUrls()
  videoFile.value = file
  videoName.value = file.name
  videoSize.value = file.size
  videoResolution.value = ''
  videoUrl.value = URL.createObjectURL(file)
  audioBuffer.value = null
  decodeError.value = ''
  decoding.value = true

  try {
    const arrayBuffer = await file.arrayBuffer()
    const ctx = getCtx()
    // decodeAudioData 会消耗传入的 ArrayBuffer，直接解码其中的音轨
    const decoded = await ctx.decodeAudioData(arrayBuffer)
    audioBuffer.value = decoded
    trimStart.value = 0
    trimEnd.value = Number(decoded.duration.toFixed(2))
    ElMessage.success(isEn.value ? 'Audio track extracted' : '视频音轨解析成功')
  } catch (err) {
    console.error('[video-to-audio] decode failed:', err)
    decodeError.value = isEn.value
      ? 'Failed to decode audio track. The video may have no audio stream or use an unsupported codec.'
      : '无法解析该视频的音轨，可能该视频不包含音轨或使用了浏览器暂不支持的音频编码（建议使用常见 MP4/WebM/MOV 视频）。'
    ElMessage.error(isEn.value ? 'Audio decode failed' : '音轨解析失败')
  } finally {
    decoding.value = false
  }
}

const onVideoLoadedMetadata = () => {
  const el = videoEl.value
  if (!el) return
  if (el.videoWidth && el.videoHeight) {
    videoResolution.value = `${el.videoWidth} × ${el.videoHeight}`
  }
}

const onUploadChange = (uploadFile: { raw?: File }) => {
  if (uploadFile.raw) handleFile(uploadFile.raw)
}

// —— 构建截取与处理后的 AudioBuffer ——
const buildOutputBuffer = (): AudioBuffer | null => {
  const src = audioBuffer.value
  if (!src) return null

  const sr = src.sampleRate
  const startSample = Math.max(0, Math.floor(trimStart.value * sr))
  const endSample = Math.min(src.length, Math.ceil(trimEnd.value * sr))
  const length = Math.max(1, endSample - startSample)
  const outChannels = monoMix.value ? 1 : Math.min(src.numberOfChannels, 2)

  const ctx = getCtx()
  const out = ctx.createBuffer(outChannels, length, sr)
  const gain = volumeGain.value / 100
  const inSamples = Math.min(Math.floor(fadeInSec.value * sr), length)
  const outSamples = Math.min(Math.floor(fadeOutSec.value * sr), length)

  if (monoMix.value && src.numberOfChannels > 1) {
    const dest = out.getChannelData(0)
    const ch0 = src.getChannelData(0)
    const ch1 = src.getChannelData(1)
    for (let i = 0; i < length; i++) {
      dest[i] = Math.max(-1, Math.min(1, ((ch0[startSample + i] + ch1[startSample + i]) * 0.5) * gain))
    }
  } else {
    for (let c = 0; c < outChannels; c++) {
      const srcData = src.getChannelData(c)
      const dest = out.getChannelData(c)
      for (let i = 0; i < length; i++) {
        dest[i] = Math.max(-1, Math.min(1, srcData[startSample + i] * gain))
      }
    }
  }

  for (let c = 0; c < outChannels; c++) {
    const data = out.getChannelData(c)
    for (let i = 0; i < inSamples; i++) {
      data[i] *= i / inSamples
    }
    for (let i = 0; i < outSamples; i++) {
      data[length - 1 - i] *= i / outSamples
    }
  }

  return out
}

// —— WAV 编码（16-bit PCM）——
const encodeWav = (audio: AudioBuffer): Blob => {
  const channels = audio.numberOfChannels
  const length = audio.length
  const bytesPerSample = 2
  const blockAlign = channels * bytesPerSample
  const dataSize = length * blockAlign
  const view = new DataView(new ArrayBuffer(44 + dataSize))

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channels, true)
  view.setUint32(24, audio.sampleRate, true)
  view.setUint32(28, audio.sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  const chans: Float32Array[] = []
  for (let c = 0; c < channels; c++) chans.push(audio.getChannelData(c))
  let offset = 44
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < channels; c++) {
      const v = Math.min(Math.max(chans[c][i], -1), 1)
      view.setInt16(offset, v < 0 ? v * 0x8000 : v * 0x7fff, true)
      offset += 2
    }
  }
  exportProgress.value = 1
  return new Blob([view.buffer], { type: 'audio/wav' })
}

const yieldToUi = () => new Promise<void>((r) => setTimeout(r, 0))

// —— MP3 / OGG 编码 ——
const encodeCompressed = async (audio: AudioBuffer, fmt: 'mp3' | 'ogg'): Promise<Blob> => {
  const encoder = fmt === 'mp3' ? await createMp3Encoder() : await createOggEncoder()
  const channels = Math.min(audio.numberOfChannels, 2) as 1 | 2
  encoder.configure({
    channels,
    sampleRate: audio.sampleRate,
    ...(fmt === 'mp3' ? { bitrate: mp3Bitrate.value } : { vbrQuality: oggQuality.value }),
  })

  const chanData: Float32Array[] = []
  for (let c = 0; c < channels; c++) chanData.push(audio.getChannelData(c))

  const parts: Uint8Array[] = []
  const total = audio.length
  const chunk = Math.max(4096, Math.floor(audio.sampleRate))
  for (let offset = 0; offset < total; offset += chunk) {
    const frames = Math.min(chunk, total - offset)
    const slice = chanData.map((d) => d.subarray(offset, offset + frames))
    const out = encoder.encode(slice)
    if (out.length > 0) parts.push(new Uint8Array(out))
    exportProgress.value = Math.min(0.99, (offset + frames) / total)
    if ((offset / chunk) % 4 === 3) await yieldToUi()
  }
  const tail = encoder.finalize()
  if (tail.length > 0) parts.push(new Uint8Array(tail))
  exportProgress.value = 1

  return new Blob(parts as BlobPart[], { type: fmt === 'mp3' ? 'audio/mpeg' : 'audio/ogg' })
}

const canExport = computed(() => !!audioBuffer.value && !exporting.value && trimDuration.value > 0.05)

const startExport = async () => {
  if (!canExport.value) return
  exporting.value = true
  exportProgress.value = 0
  window.addEventListener('beforeunload', onBeforeUnloadGuard)

  try {
    const outBuf = buildOutputBuffer()
    if (!outBuf) return
    const blob =
      format.value === 'wav'
        ? await Promise.resolve(encodeWav(outBuf))
        : await encodeCompressed(outBuf, format.value)

    if (resultUrl.value) URL.revokeObjectURL(resultUrl.value)
    resultUrl.value = URL.createObjectURL(blob)
    resultBytes.value = blob.size
    resultDuration.value = outBuf.duration
    resultExt.value = format.value
    ElMessage.success(isEn.value ? 'Audio exported successfully' : '音频提取成功')
  } catch (err) {
    console.error('[video-to-audio] export failed:', err)
    ElMessage.error(
      (isEn.value ? 'Export failed: ' : '导出失败：') +
        (err instanceof Error ? err.message : isEn.value ? 'Unknown error' : '未知错误'),
    )
  } finally {
    exporting.value = false
    window.removeEventListener('beforeunload', onBeforeUnloadGuard)
  }
}

const downloadAudio = () => {
  if (!resultUrl.value) return
  const a = document.createElement('a')
  a.href = resultUrl.value
  a.download = `${stripExt(videoName.value)}.${resultExt.value}`
  a.click()
  ElMessage.success(isEn.value ? 'Download started' : '开始下载音频')
}

const cleanupUrls = () => {
  if (videoUrl.value) {
    URL.revokeObjectURL(videoUrl.value)
    videoUrl.value = ''
  }
  if (resultUrl.value) {
    URL.revokeObjectURL(resultUrl.value)
    resultUrl.value = ''
  }
  resultBytes.value = 0
  resultDuration.value = 0
}

const resetAll = () => {
  cleanupUrls()
  videoFile.value = null
  videoName.value = ''
  videoSize.value = 0
  videoResolution.value = ''
  audioBuffer.value = null
  decodeError.value = ''
  trimStart.value = 0
  trimEnd.value = 0
  fadeInSec.value = 0
  fadeOutSec.value = 0
  volumeGain.value = 100
  monoMix.value = false
  exportProgress.value = 0
}

onBeforeUnmount(() => {
  cleanupUrls()
  window.removeEventListener('beforeunload', onBeforeUnloadGuard)
  if (audioCtx) {
    audioCtx.close().catch(() => {})
    audioCtx = null
  }
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Video to Audio Extractor' : info.title" />

    <div class="p-4 sm:p-6 rounded-2xl bg-white shadow-sm border border-gray-100">
      <!-- 上传区 -->
      <div v-if="!videoFile">
        <el-upload
          drag
          :auto-upload="false"
          :show-file-list="false"
          accept="video/*,.mp4,.webm,.mov,.mkv,.m4v"
          :on-change="onUploadChange"
          class="vta-upload"
        >
          <el-icon class="text-5xl text-indigo-500 mb-3"><UploadFilled /></el-icon>
          <div class="text-base font-medium text-gray-700">
            {{ isEn ? 'Drop a video file here or click to select' : '将视频文件拖到此处，或点击选择视频' }}
          </div>
          <div class="text-xs text-gray-400 mt-2">
            {{
              isEn
                ? 'Supports MP4, WebM, MOV, MKV. Processed 100% locally in your browser.'
                : '支持 MP4、WebM、MOV、MKV 等常见格式，纯前端本地解析不上传服务器'
            }}
          </div>
        </el-upload>
      </div>

      <!-- 工作区 -->
      <div v-else class="space-y-5">
        <!-- 顶部文件信息栏 -->
        <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <el-icon class="text-xl"><VideoPlay /></el-icon>
            </div>
            <div class="min-w-0">
              <div class="font-medium text-gray-800 truncate" :title="videoName">{{ videoName }}</div>
              <div class="text-xs text-gray-500 flex flex-wrap gap-x-3 gap-y-1 mt-0.5">
                <span>{{ isEn ? 'Size' : '大小' }}: {{ formatSize(videoSize) }}</span>
                <span v-if="videoResolution">{{ isEn ? 'Resolution' : '分辨率' }}: {{ videoResolution }}</span>
                <span v-if="duration">{{ isEn ? 'Duration' : '时长' }}: {{ formatDuration(duration) }}</span>
                <span v-if="sampleRate">{{ (sampleRate / 1000).toFixed(1) }} kHz · {{ channelCount }}ch</span>
              </div>
            </div>
          </div>
          <el-button :icon="RefreshRight" @click="resetAll">
            {{ isEn ? 'Change Video' : '更换视频' }}
          </el-button>
        </div>

        <!-- 视频预览 + 音轨状态 -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div class="lg:col-span-5">
            <div class="rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
              <video
                ref="videoEl"
                :src="videoUrl"
                controls
                class="w-full h-full object-contain"
                @loadedmetadata="onVideoLoadedMetadata"
              />
            </div>
            <div v-if="audioBuffer" class="flex flex-wrap gap-2 mt-2.5">
              <el-button size="small" @click="syncStartFromVideo">
                {{ isEn ? 'Set Start = Current' : '以当前进度为起点' }}
              </el-button>
              <el-button size="small" @click="syncEndFromVideo">
                {{ isEn ? 'Set End = Current' : '以当前进度为终点' }}
              </el-button>
              <el-button size="small" text type="primary" @click="resetRange">
                {{ isEn ? 'Full Length' : '还原全片' }}
              </el-button>
            </div>
          </div>

          <div class="lg:col-span-7 flex flex-col justify-between space-y-4">
            <!-- 解析中 / 错误提示 -->
            <div v-if="decoding" class="p-6 rounded-xl bg-indigo-50/60 border border-indigo-100 text-center">
              <div class="text-sm font-medium text-indigo-700 mb-2">
                {{ isEn ? 'Decoding audio track locally...' : '正在本地解析视频音轨，请稍候...' }}
              </div>
              <el-progress :percentage="100" :indeterminate="true" :duration="2" :show-text="false" />
            </div>

            <el-alert v-else-if="decodeError" :title="decodeError" type="error" show-icon :closable="false" />

            <!-- 音轨波形与参数 -->
            <template v-else-if="audioBuffer">
              <!-- 波形预览 -->
              <div class="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <div class="flex items-center justify-between text-xs text-gray-500 mb-2">
                  <span class="flex items-center gap-1 font-medium text-gray-700">
                    <el-icon><Headset /></el-icon>
                    {{ isEn ? 'Audio Waveform Preview' : '音轨波形预览' }}
                  </span>
                  <span>
                    {{ isEn ? 'Selected' : '导出时长' }}:
                    <strong class="text-indigo-600">{{ formatDuration(trimDuration) }}</strong>
                  </span>
                </div>
                <canvas ref="waveCanvas" class="w-full h-24 block rounded-lg bg-white" />
              </div>

              <!-- 截取时间段 -->
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'Start (s)' : '开始时间 (秒)' }}</div>
                  <el-input-number
                    v-model="trimStart"
                    :min="0"
                    :max="duration"
                    :step="0.5"
                    :precision="2"
                    size="small"
                    class="!w-full"
                    @change="clampRange"
                  />
                </div>
                <div>
                  <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'End (s)' : '结束时间 (秒)' }}</div>
                  <el-input-number
                    v-model="trimEnd"
                    :min="0"
                    :max="duration"
                    :step="0.5"
                    :precision="2"
                    size="small"
                    class="!w-full"
                    @change="clampRange"
                  />
                </div>
                <div>
                  <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'Fade In (s)' : '淡入 (秒)' }}</div>
                  <el-input-number
                    v-model="fadeInSec"
                    :min="0"
                    :max="10"
                    :step="0.5"
                    :precision="1"
                    size="small"
                    class="!w-full"
                  />
                </div>
                <div>
                  <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'Fade Out (s)' : '淡出 (秒)' }}</div>
                  <el-input-number
                    v-model="fadeOutSec"
                    :min="0"
                    :max="10"
                    :step="0.5"
                    :precision="1"
                    size="small"
                    class="!w-full"
                  />
                </div>
              </div>

              <!-- 导出格式与参数 -->
              <div class="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
                <div class="flex flex-wrap items-center gap-4">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-medium text-gray-600">{{ isEn ? 'Format' : '导出格式' }}</span>
                    <el-radio-group v-model="format" size="small">
                      <el-radio-button label="mp3">MP3</el-radio-button>
                      <el-radio-button label="wav">WAV (无损)</el-radio-button>
                      <el-radio-button label="ogg">OGG</el-radio-button>
                    </el-radio-group>
                  </div>

                  <div v-if="format === 'mp3'" class="flex items-center gap-2">
                    <span class="text-xs font-medium text-gray-600">{{ isEn ? 'Bitrate' : '比特率' }}</span>
                    <el-select v-model="mp3Bitrate" size="small" class="!w-28">
                      <el-option :value="128" label="128 kbps" />
                      <el-option :value="192" label="192 kbps" />
                      <el-option :value="256" label="256 kbps" />
                      <el-option :value="320" label="320 kbps" />
                    </el-select>
                  </div>

                  <div v-if="format === 'ogg'" class="flex items-center gap-2">
                    <span class="text-xs font-medium text-gray-600">{{ isEn ? 'Quality' : '质量' }}</span>
                    <el-input-number v-model="oggQuality" :min="1" :max="10" size="small" class="!w-24" />
                  </div>

                  <el-checkbox v-model="monoMix" size="small">
                    {{ isEn ? 'Mono' : '合并为单声道' }}
                  </el-checkbox>
                </div>

                <div class="flex items-center gap-3">
                  <span class="text-xs font-medium text-gray-600 shrink-0">
                    {{ isEn ? 'Volume' : '音量调节' }} ({{ volumeGain }}%)
                  </span>
                  <el-slider v-model="volumeGain" :min="20" :max="200" :step="5" class="flex-1 max-w-xs" />
                </div>

                <div class="pt-1 flex flex-wrap items-center gap-3">
                  <el-button type="primary" :loading="exporting" :disabled="!canExport" @click="startExport">
                    {{
                      exporting
                        ? isEn
                          ? `Exporting ${Math.round(exportProgress * 100)}%`
                          : `正在导出 ${Math.round(exportProgress * 100)}%`
                        : isEn
                          ? `Extract as ${format.toUpperCase()}`
                          : `提取并导出 ${format.toUpperCase()}`
                    }}
                  </el-button>
                  <el-progress
                    v-if="exporting"
                    :percentage="Math.round(exportProgress * 100)"
                    class="flex-1 min-w-[140px]"
                  />
                </div>
              </div>
            </template>
          </div>
        </div>

        <!-- 导出结果区 -->
        <div
          v-if="resultUrl"
          class="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center gap-4"
        >
          <div class="flex-1 min-w-0 space-y-2">
            <div class="flex flex-wrap items-center gap-2 text-sm font-medium text-emerald-800">
              <span>{{ isEn ? 'Extracted Audio Ready' : '音频提取完成' }}</span>
              <el-tag size="small" type="success">{{ resultExt.toUpperCase() }}</el-tag>
              <span class="text-xs text-emerald-700 font-normal">
                {{ formatDuration(resultDuration) }} · {{ formatSize(resultBytes) }}
              </span>
            </div>
            <audio :src="resultUrl" controls class="w-full h-10" />
          </div>
          <el-button type="success" :icon="Download" @click="downloadAudio">
            {{ isEn ? 'Download Audio' : '下载音频' }}
          </el-button>
        </div>
      </div>
    </div>

    <ToolDetail
      :title="isEn ? 'About Video to Audio Extractor' : '功能说明'"
      :desc="
        isEn
          ? 'Extract audio tracks from MP4, WebM, MOV and other video files directly in your browser. Supports waveform preview, start/end trimming, volume adjustment, fade-in/out, and exporting to MP3, WAV or OGG. 100% local processing with zero file uploads.'
          : '纯前端本地视频提取音频工具，无需上传服务器即可从 MP4、WebM、MOV 等常见视频中快速分离音轨。支持视频画面同步定位起止时间、音频波形预览、音量增益、淡入淡出与单声道合并，可自由导出为 MP3（128~320kbps）、无损 WAV 或 OGG 格式。'
      "
    />
  </div>
</template>

<style scoped>
.vta-upload :deep(.el-upload-dragger) {
  padding: 48px 20px;
  border-radius: 16px;
  border-color: #c7d2fe;
  background-color: #fafaff;
  transition: border-color 0.2s, background-color 0.2s;
}
.vta-upload :deep(.el-upload-dragger:hover) {
  border-color: #6366f1;
  background-color: #eef2ff;
}
</style>
