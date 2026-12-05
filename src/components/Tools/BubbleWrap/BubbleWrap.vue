<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { useLocale } from '@/i18n'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'

const { isEn } = useLocale()

const info = reactive({
  title: '无限捏泡泡纸（Bubble Wrap）',
})

const TOTAL = 64
const bubbles = ref<boolean[]>(Array(TOTAL).fill(false))
const totalPopped = ref(0)
const sheetCount = ref(1)
const soundOn = ref(true)
const theme = ref<'blue' | 'pink' | 'mint' | 'amber'>('blue')
let isDragging = false
let audioCtx: AudioContext | null = null

const poppedInSheet = computed(() => bubbles.value.filter(Boolean).length)

const themeMap = {
  blue: { bg: 'from-sky-100 to-blue-200', border: 'border-sky-300', popped: 'bg-sky-100/40' },
  pink: { bg: 'from-pink-100 to-rose-200', border: 'border-pink-300', popped: 'bg-pink-100/40' },
  mint: { bg: 'from-emerald-100 to-teal-200', border: 'border-emerald-300', popped: 'bg-emerald-100/40' },
  amber: { bg: 'from-amber-100 to-orange-200', border: 'border-amber-300', popped: 'bg-amber-100/40' },
}

const playPop = () => {
  if (!soundOn.value) return
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      audioCtx = new Ctx()
    }
    if (audioCtx.state === 'suspended') audioCtx.resume()
    const now = audioCtx.currentTime

    // 清脆「啵」爆破声：短促噪声爆裂 + 快速上挑/下坠气泡共鸣
    const len = Math.floor(audioCtx.sampleRate * 0.018)
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.2))
    }
    const noise = audioCtx.createBufferSource()
    noise.buffer = buf
    const bp = audioCtx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1400 + Math.random() * 600
    bp.Q.value = 1.8
    const ng = audioCtx.createGain()
    ng.gain.value = 0.85
    noise.connect(bp)
    bp.connect(ng)
    ng.connect(audioCtx.destination)
    noise.start(now)

    const osc = audioCtx.createOscillator()
    const og = audioCtx.createGain()
    osc.type = 'sine'
    const base = 320 + Math.random() * 140
    osc.frequency.setValueAtTime(base, now)
    osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.025)
    og.gain.setValueAtTime(0.28, now)
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.035)
    osc.connect(og)
    og.connect(audioCtx.destination)
    osc.start(now)
    osc.stop(now + 0.04)
  } catch {}
}

const pop = (index: number) => {
  if (bubbles.value[index]) return
  bubbles.value[index] = true
  totalPopped.value += 1
  playPop()
  if (navigator.vibrate) navigator.vibrate(12)

  // 整张捏完自动换一张新膜
  if (poppedInSheet.value === TOTAL) {
    setTimeout(() => {
      newSheet()
    }, 350)
  }
}

const newSheet = () => {
  bubbles.value = Array(TOTAL).fill(false)
  sheetCount.value += 1
}

const onPointerDown = (index: number) => {
  isDragging = true
  pop(index)
}
const onPointerEnter = (index: number) => {
  if (isDragging) pop(index)
}
const onPointerUp = () => {
  isDragging = false
}

window.addEventListener('pointerup', onPointerUp)
onBeforeUnmount(() => {
  window.removeEventListener('pointerup', onPointerUp)
  if (audioCtx) audioCtx.close().catch(() => {})
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white space-y-4">
      <!-- 顶部状态与控制 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-4 text-sm">
          <span v-if="isEn">Sheet <strong class="text-blue-600">#{{ sheetCount }}</strong></span>
          <span v-else>第 <strong class="text-blue-600">{{ sheetCount }}</strong> 张</span>
          <span>{{ isEn ? 'Progress: ' : '本张进度：' }}<strong>{{ poppedInSheet }} / {{ TOTAL }}</strong></span>
          <span>{{ isEn ? 'Total popped: ' : '累计捏破：' }}<strong class="text-emerald-600">{{ totalPopped }}</strong>{{ isEn ? '' : ' 个' }}</span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <el-radio-group v-model="theme" size="small">
            <el-radio-button label="blue">{{ isEn ? 'Ice Blue' : '冰蓝' }}</el-radio-button>
            <el-radio-button label="pink">{{ isEn ? 'Sakura Pink' : '樱粉' }}</el-radio-button>
            <el-radio-button label="mint">{{ isEn ? 'Mint' : '薄荷' }}</el-radio-button>
            <el-radio-button label="amber">{{ isEn ? 'Warm Amber' : '暖橘' }}</el-radio-button>
          </el-radio-group>
          <el-switch v-model="soundOn" :active-text="isEn ? 'Sound' : '音效'" />
          <el-button size="small" type="primary" @click="newSheet">{{ isEn ? 'New Sheet' : '换一张新膜' }}</el-button>
        </div>
      </div>

      <!-- 气泡膜网格 -->
      <div
        class="mx-auto max-w-2xl rounded-2xl p-4 bg-gradient-to-br border shadow-inner select-none touch-none"
        :class="[themeMap[theme].bg, themeMap[theme].border]"
      >
        <div class="grid grid-cols-8 gap-2.5 sm:gap-3">
          <button
            v-for="(popped, idx) in bubbles"
            :key="idx"
            type="button"
            class="aspect-square rounded-full transition-all duration-100 relative flex items-center justify-center"
            :class="
              popped
                ? 'scale-90 opacity-45 shadow-inner border border-dashed border-gray-400/60 ' + themeMap[theme].popped
                : 'bg-white/75 shadow-[inset_-3px_-4px_8px_rgba(0,0,0,0.12),inset_3px_3px_6px_rgba(255,255,255,0.9),0_3px_6px_rgba(0,0,0,0.1)] hover:scale-105 active:scale-90 cursor-pointer'
            "
            @pointerdown="onPointerDown(idx)"
            @pointerenter="onPointerEnter(idx)"
          >
            <span v-if="!popped" class="w-2.5 h-1.5 rounded-full bg-white/90 absolute top-2 left-2.5 -rotate-45" />
            <span v-else class="text-[10px] text-gray-400">✕</span>
          </button>
        </div>
      </div>

      <p class="text-center text-xs text-gray-400">
        {{ isEn ? 'Click or drag continuously to pop bubbles. A fresh sheet appears automatically when finished.' : '支持点击或按住鼠标/手指连续滑动捏破，整张捏完自动换新膜' }}
      </p>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn
          ? 'Endless stress-relief virtual bubble wrap. Tap or drag to pop bubbles with crisp popping sound effects and haptic feedback on mobile. Automatically refreshes with a new sheet once all bubbles are popped.'
          : '无限解压电子泡泡纸，支持点击与滑动连捏，内置清脆爆破音效与手机触感震动，整张捏完自动刷新下一张。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
