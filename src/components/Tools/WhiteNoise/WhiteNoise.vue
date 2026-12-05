<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const info = computed(() => ({
  title: isEn.value ? 'Focus White Noise Mixer' : '专注白噪音混音台',
}))

interface TrackDef {
  id: string
  name: string
  nameEn: string
  icon: string
  desc: string
  descEn: string
  type: 'rain' | 'ocean' | 'wind' | 'fire' | 'pink' | 'drone'
  volume: number
  active: boolean
}

const tracks = reactive<TrackDef[]>([
  { id: 'rain', name: '细雨绵绵', nameEn: 'Gentle Rain', icon: '🌧️', desc: '柔和雨幕底噪 + 随机雨滴敲窗', descEn: 'Soft rain curtain + random raindrops', type: 'rain', volume: 55, active: false },
  { id: 'ocean', name: '深海波浪', nameEn: 'Ocean Waves', icon: '🌊', desc: '周期性涌起与退潮的海浪拍岸', descEn: 'Periodic rolling waves and receding tide', type: 'ocean', volume: 55, active: false },
  { id: 'wind', name: '林间微风', nameEn: 'Forest Wind', icon: '🍃', desc: '缓慢扫频的松林清风呼啸声', descEn: 'Slow-sweeping breeze through pine trees', type: 'wind', volume: 45, active: false },
  { id: 'fire', name: '壁炉篝火', nameEn: 'Crackling Fire', icon: '🔥', desc: '温暖低鸣 + 柴火噼啪爆裂声', descEn: 'Warm rumble + crackling firewood pops', type: 'fire', volume: 55, active: false },
  { id: 'pink', name: '柔和粉噪', nameEn: 'Warm Pink Noise', icon: '🎧', desc: '低通滤波温暖粉噪，屏蔽环境杂音', descEn: 'Low-pass filtered pink noise to mask distractions', type: 'pink', volume: 40, active: false },
  { id: 'meditate', name: '冥想空灵', nameEn: 'Meditation Drone', icon: '🧘', desc: '呼吸感柔和五度和弦嗡鸣', descEn: 'Breathing soft fifth-chord ambient drone', type: 'drone', volume: 40, active: false },
])

const PRESETS = computed(() => [
  { name: isEn.value ? 'Late Night Coding' : '深夜写代码', config: { rain: 60, fire: 45 } },
  { name: isEn.value ? 'Rainy Reading' : '雨天看书', config: { rain: 70, wind: 35 } },
  { name: isEn.value ? 'Seaside Chill' : '海边放空', config: { ocean: 75, wind: 30 } },
  { name: isEn.value ? 'Deep Meditation' : '深度冥想', config: { meditate: 50, ocean: 40 } },
])

const masterVolume = ref(80)
const timerMinutes = ref(0)
const remainingSec = ref(0)
let countdownTimer: number | null = null

let audioCtx: AudioContext | null = null
let masterGain: GainNode | null = null
const activeNodes = new Map<string, { gain: GainNode; stop: () => void }>()

const ensureAudio = () => {
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    audioCtx = new Ctx()
    masterGain = audioCtx.createGain()
    masterGain.gain.value = masterVolume.value / 100
    masterGain.connect(audioCtx.destination)
  }
  if (audioCtx.state === 'suspended') audioCtx.resume()
}

const createNoiseBuffer = (ctx: AudioContext, kind: 'pink' | 'brown') => {
  const bufferSize = ctx.sampleRate * 4
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  if (kind === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.96900 * b2 + white * 0.1538520
      b3 = 0.86650 * b3 + white * 0.3104856
      b4 = 0.55000 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.0168980
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055
      b6 = white * 0.115926
    }
  } else {
    let lastOut = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      data[i] = (lastOut + 0.02 * white) / 1.02
      lastOut = data[i]
      data[i] *= 2.4
    }
  }
  return buffer
}

const startTrack = (track: TrackDef) => {
  ensureAudio()
  if (!audioCtx || !masterGain) return
  stopTrack(track.id)

  const ctx = audioCtx
  const gain = ctx.createGain()
  gain.gain.value = (track.volume / 100) * 0.75
  gain.connect(masterGain)

  if (track.type === 'ocean') {
    // 海浪：布朗噪声 + 0.12Hz LFO 同步调制低通截止频率与音量，模拟潮起潮落
    const src = ctx.createBufferSource()
    src.buffer = createNoiseBuffer(ctx, 'brown')
    src.loop = true

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 380

    const waveGain = ctx.createGain()
    waveGain.gain.value = 0.55

    const lfo = ctx.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.value = 0.12 // 约 8.3 秒一个海浪周期

    const lfoFreqGain = ctx.createGain()
    lfoFreqGain.gain.value = 260
    lfo.connect(lfoFreqGain)
    lfoFreqGain.connect(filter.frequency)

    const lfoAmpGain = ctx.createGain()
    lfoAmpGain.gain.value = 0.32
    lfo.connect(lfoAmpGain)
    lfoAmpGain.connect(waveGain.gain)

    src.connect(filter)
    filter.connect(waveGain)
    waveGain.connect(gain)
    src.start()
    lfo.start()

    activeNodes.set(track.id, {
      gain,
      stop: () => {
        src.stop()
        lfo.stop()
        gain.disconnect()
      },
    })
    return
  }

  if (track.type === 'wind') {
    // 微风：粉红噪声 + 带通滤波器频率慢速摆动
    const src = ctx.createBufferSource()
    src.buffer = createNoiseBuffer(ctx, 'pink')
    src.loop = true

    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 460
    bp.Q.value = 2.8

    const lfo = ctx.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.value = 0.16
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 210
    lfo.connect(lfoGain)
    lfoGain.connect(bp.frequency)

    src.connect(bp)
    bp.connect(gain)
    src.start()
    lfo.start()

    activeNodes.set(track.id, {
      gain,
      stop: () => {
        src.stop()
        lfo.stop()
        gain.disconnect()
      },
    })
    return
  }

  if (track.type === 'fire') {
    // 篝火：低沉燃烧轰鸣 + 定时随机柴火噼啪声
    const src = ctx.createBufferSource()
    src.buffer = createNoiseBuffer(ctx, 'brown')
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 220
    src.connect(lp)
    lp.connect(gain)
    src.start()

    const crackleTimer = window.setInterval(() => {
      if (Math.random() > 0.55) return
      const now = ctx.currentTime
      const len = Math.floor(ctx.sampleRate * 0.012)
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25))
      const pop = ctx.createBufferSource()
      pop.buffer = buf
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1800 + Math.random() * 2800
      bp.Q.value = 3
      const pg = ctx.createGain()
      pg.gain.value = 0.25 + Math.random() * 0.4
      pop.connect(bp)
      bp.connect(pg)
      pg.connect(gain)
      pop.start(now)
    }, 180)

    activeNodes.set(track.id, {
      gain,
      stop: () => {
        window.clearInterval(crackleTimer)
        src.stop()
        gain.disconnect()
      },
    })
    return
  }

  if (track.type === 'rain') {
    // 细雨：柔和带通雨幕 + 随机细微雨滴敲打声
    const src = ctx.createBufferSource()
    src.buffer = createNoiseBuffer(ctx, 'pink')
    src.loop = true
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 350
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 2200
    src.connect(hp)
    hp.connect(lp)
    lp.connect(gain)
    src.start()

    const dropTimer = window.setInterval(() => {
      if (Math.random() > 0.65) return
      const now = ctx.currentTime
      const osc = ctx.createOscillator()
      const dg = ctx.createGain()
      osc.type = 'sine'
      const f = 900 + Math.random() * 1400
      osc.frequency.setValueAtTime(f, now)
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, now + 0.025)
      dg.gain.setValueAtTime(0.001, now)
      dg.gain.linearRampToValueAtTime(0.05 + Math.random() * 0.06, now + 0.003)
      dg.gain.exponentialRampToValueAtTime(0.0005, now + 0.03)
      osc.connect(dg)
      dg.connect(gain)
      osc.start(now)
      osc.stop(now + 0.035)
    }, 95)

    activeNodes.set(track.id, {
      gain,
      stop: () => {
        window.clearInterval(dropTimer)
        src.stop()
        gain.disconnect()
      },
    })
    return
  }

  if (track.type === 'drone') {
    // 冥想空灵：柔和五度和弦 + 呼吸感音量起伏
    const freqs = [196, 293.66, 392]
    const oscs = freqs.map((f) => {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      return o
    })
    const breathGain = ctx.createGain()
    breathGain.gain.value = 0.16
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.1
    const lfoG = ctx.createGain()
    lfoG.gain.value = 0.05
    lfo.connect(lfoG)
    lfoG.connect(breathGain.gain)

    oscs.forEach((o) => {
      o.connect(breathGain)
      o.start()
    })
    breathGain.connect(gain)
    lfo.start()

    activeNodes.set(track.id, {
      gain,
      stop: () => {
        oscs.forEach((o) => o.stop())
        lfo.stop()
        gain.disconnect()
      },
    })
    return
  }

  // 柔和粉噪
  const src = ctx.createBufferSource()
  src.buffer = createNoiseBuffer(ctx, 'pink')
  src.loop = true
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 950
  src.connect(lp)
  lp.connect(gain)
  src.start()

  activeNodes.set(track.id, {
    gain,
    stop: () => {
      src.stop()
      gain.disconnect()
    },
  })
}

const stopTrack = (id: string) => {
  const node = activeNodes.get(id)
  if (node) {
    try {
      node.stop()
    } catch {}
    activeNodes.delete(id)
  }
}

const toggleTrack = (track: TrackDef) => {
  track.active = !track.active
  if (track.active) startTrack(track)
  else stopTrack(track.id)
}

const updateTrackVolume = (track: TrackDef) => {
  const node = activeNodes.get(track.id)
  if (node && audioCtx) {
    node.gain.gain.setTargetAtTime((track.volume / 100) * 0.75, audioCtx.currentTime, 0.05)
  }
}

const updateMasterVolume = () => {
  if (masterGain && audioCtx) {
    masterGain.gain.setTargetAtTime(masterVolume.value / 100, audioCtx.currentTime, 0.05)
  }
}

const stopAll = () => {
  tracks.forEach((t) => {
    t.active = false
    stopTrack(t.id)
  })
}

const applyPreset = (config: Record<string, number | undefined>) => {
  stopAll()
  tracks.forEach((t) => {
    const vol = config[t.id]
    if (vol !== undefined) {
      t.volume = vol
      t.active = true
      startTrack(t)
    }
  })
}

const startTimer = (mins: number) => {
  if (countdownTimer) {
    window.clearInterval(countdownTimer)
    countdownTimer = null
  }
  timerMinutes.value = mins
  if (mins <= 0) {
    remainingSec.value = 0
    return
  }
  remainingSec.value = mins * 60
  countdownTimer = window.setInterval(() => {
    remainingSec.value -= 1
    if (remainingSec.value <= 0) {
      stopAll()
      timerMinutes.value = 0
      if (countdownTimer) window.clearInterval(countdownTimer)
      countdownTimer = null
    }
  }, 1000)
}

const formatRemain = (sec: number) => {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

onBeforeUnmount(() => {
  stopAll()
  if (countdownTimer) window.clearInterval(countdownTimer)
  if (audioCtx) audioCtx.close().catch(() => {})
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white space-y-5">
      <!-- 预设与全局控制 -->
      <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-sm text-gray-500">{{ isEn ? 'Presets:' : '场景预设：' }}</span>
          <el-button v-for="p in PRESETS" :key="p.name" size="small" round @click="applyPreset(p.config)">
            {{ p.name }}
          </el-button>
          <el-button size="small" type="danger" plain round @click="stopAll">{{ isEn ? 'Stop All' : '全部停止' }}</el-button>
        </div>

        <div class="flex items-center gap-3">
          <span class="text-sm text-gray-500">{{ isEn ? 'Master' : '总音量' }}</span>
          <el-slider v-model="masterVolume" :min="0" :max="100" style="width: 110px" @input="updateMasterVolume" />
        </div>
      </div>

      <!-- 音轨卡片 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div
          v-for="track in tracks"
          :key="track.id"
          class="rounded-xl border p-4 transition-all"
          :class="track.active ? 'border-emerald-400 bg-emerald-50/50 shadow-sm' : 'border-gray-200 bg-gray-50/40'"
        >
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5 cursor-pointer" @click="toggleTrack(track)">
              <span class="text-2xl">{{ track.icon }}</span>
              <div>
                <div class="font-semibold text-gray-800">{{ isEn ? track.nameEn : track.name }}</div>
                <div class="text-xs text-gray-500">{{ isEn ? track.descEn : track.desc }}</div>
              </div>
            </div>
            <el-switch :model-value="track.active" @change="toggleTrack(track)" />
          </div>
          <div class="mt-3 flex items-center gap-2">
            <span class="text-xs text-gray-400 w-8">{{ track.volume }}%</span>
            <el-slider v-model="track.volume" :min="0" :max="100" :disabled="!track.active" @input="updateTrackVolume(track)" />
          </div>
        </div>
      </div>

      <!-- 定时关闭 -->
      <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
        <span class="text-sm text-gray-500">{{ isEn ? 'Sleep Timer:' : '定时关闭：' }}</span>
        <el-button
          v-for="m in [0, 15, 30, 45, 60]"
          :key="m"
          size="small"
          :type="timerMinutes === m ? 'primary' : 'default'"
          @click="startTimer(m)"
        >
          {{ m === 0 ? (isEn ? 'Off' : '不定时') : (isEn ? `${m} min` : `${m} 分钟`) }}
        </el-button>
        <span v-if="remainingSec > 0" class="ml-2 text-sm font-mono text-emerald-600">
          {{ isEn ? 'Remaining ' : '剩余 ' }}{{ formatRemain(remainingSec) }}
        </span>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn ? 'All ambient sounds are dynamically synthesized in your browser via Web Audio API (LFO ocean tides, bandpass wind sweeps, raindrop grains, and crackling fire), consuming zero bandwidth with multi-track mixing and a sleep timer.' : '全部环境音均通过浏览器 Web Audio API 动态建模合成（海浪 LFO 潮汐起伏、微风带通扫频、雨滴颗粒与篝火噼啪爆裂），零流量消耗，支持多轨混音与定时关闭。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
