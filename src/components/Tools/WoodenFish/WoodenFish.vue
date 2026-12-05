<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const title = computed(() => (isEn.value ? 'Cyber Wooden Fish (Merit Clicker)' : '电子木鱼（赛博积功德）'))

const STORAGE_KEY = 'tools_web_wooden_fish_v1'

interface FloatText {
  id: number
  text: string
  x: number
  y: number
  crit: boolean
}

const presetTexts = computed(() =>
  isEn.value
    ? ['Merit +1', 'Bug -1', 'Wealth +1', 'Stress -1', 'Scope -1', 'Luck +1', 'No Retrograde', 'Stay Calm']
    : ['功德 +1', 'Bug -1', '财运 +1', '烦恼 -1', '需求 -1', '暴富 +1', '水逆退散', '心静自然凉']
)

const totalCount = ref(0)
const todayCount = ref(0)
const combo = ref(0)
const soundType = ref<'wood' | 'bell' | 'mute'>('wood')
const customText = ref(isEn.value ? 'Merit +1' : '功德 +1')
const autoMode = ref(false)
const autoIntervalMs = ref(600)
const isKnocking = ref(false)
const floats = ref<FloatText[]>([])

let floatSeq = 0
let autoTimer: number | null = null
let comboTimer: number | null = null
let audioCtx: AudioContext | null = null
let woodBuffer: AudioBuffer | null = null

const ensureAudioCtx = () => {
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    audioCtx = new Ctx()
  }
  if (audioCtx.state === 'suspended') audioCtx.resume()
  return audioCtx
}

const preloadWoodAudio = async () => {
  try {
    const res = await fetch('/audio/wooden-fish.mp3')
    if (!res.ok) return
    const arr = await res.arrayBuffer()
    const ctx = ensureAudioCtx()
    woodBuffer = await ctx.decodeAudioData(arr)
  } catch {}
}

const getTodayKey = () => new Date().toISOString().slice(0, 10)

const loadState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    totalCount.value = Number(parsed.totalCount) || 0
    if (parsed.date === getTodayKey()) {
      todayCount.value = Number(parsed.todayCount) || 0
    } else {
      todayCount.value = 0
    }
    if (parsed.customText) customText.value = String(parsed.customText)
  } catch {}
}

const saveState = () => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        totalCount: totalCount.value,
        todayCount: todayCount.value,
        date: getTodayKey(),
        customText: customText.value,
      })
    )
  } catch {}
}

const playSound = (crit: boolean) => {
  if (soundType.value === 'mute') return
  try {
    const ctx = ensureAudioCtx()
    const now = ctx.currentTime

    if (soundType.value === 'wood') {
      if (woodBuffer) {
        const src = ctx.createBufferSource()
        src.buffer = woodBuffer
        src.playbackRate.value = crit ? 1.06 : 0.98 + Math.random() * 0.04
        const gain = ctx.createGain()
        gain.gain.value = crit ? 1.15 : 0.95
        src.connect(gain)
        gain.connect(ctx.destination)
        src.start(now)
        return
      }
      // 尚未加载完时的轻量 fallback
      preloadWoodAudio()
      const audio = new Audio('/audio/wooden-fish.mp3')
      audio.play().catch(() => {})
    } else {
      // 颂钵/铜磬音效：柔和基频 + 轻微拍频泛音
      const osc1 = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      const osc3 = ctx.createOscillator()
      const gain = ctx.createGain()
      osc1.type = 'sine'
      osc2.type = 'sine'
      osc3.type = 'sine'
      const base = crit ? 528 : 432
      osc1.frequency.setValueAtTime(base, now)
      osc2.frequency.setValueAtTime(base * 2.003, now)
      osc3.frequency.setValueAtTime(base * 3.01, now)

      gain.gain.setValueAtTime(0.001, now)
      gain.gain.linearRampToValueAtTime(0.3, now + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 1.5)

      osc1.connect(gain)
      osc2.connect(gain)
      osc3.connect(gain)
      gain.connect(ctx.destination)
      osc1.start(now)
      osc2.start(now)
      osc3.start(now)
      osc1.stop(now + 1.55)
      osc2.stop(now + 1.55)
      osc3.stop(now + 1.55)
    }
  } catch {}
}

const knock = () => {
  const isCrit = Math.random() < 0.08
  const add = isCrit ? 10 : 1
  totalCount.value += add
  todayCount.value += add
  combo.value += 1
  saveState()

  isKnocking.value = false
  requestAnimationFrame(() => {
    isKnocking.value = true
    setTimeout(() => {
      isKnocking.value = false
    }, 110)
  })

  if (comboTimer) window.clearTimeout(comboTimer)
  comboTimer = window.setTimeout(() => {
    combo.value = 0
  }, 1500)

  playSound(isCrit)

  const id = ++floatSeq
  const fallback = isEn.value ? 'Merit +1' : '功德 +1'
  const text = isCrit
    ? isEn.value
      ? `✨ CRIT! ${(customText.value || fallback).replace(/\+1$/, '+10')} ✨`
      : `✨ 暴击！${(customText.value || fallback).replace(/\+1$/, '+10')} ✨`
    : customText.value || fallback
  floats.value.push({
    id,
    text,
    x: 42 + Math.random() * 16,
    y: 28 + Math.random() * 8,
    crit: isCrit,
  })
  setTimeout(() => {
    floats.value = floats.value.filter((f) => f.id !== id)
  }, 950)
}

const resetCount = () => {
  totalCount.value = 0
  todayCount.value = 0
  combo.value = 0
  saveState()
}

const syncAutoTimer = () => {
  if (autoTimer) {
    window.clearInterval(autoTimer)
    autoTimer = null
  }
  if (autoMode.value) {
    autoTimer = window.setInterval(() => knock(), autoIntervalMs.value)
  }
}

watch([autoMode, autoIntervalMs], syncAutoTimer)
watch(customText, saveState)

const handleKeyDown = (e: KeyboardEvent) => {
  if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
    e.preventDefault()
    knock()
  }
}

onMounted(() => {
  loadState()
  preloadWoodAudio()
  window.addEventListener('keydown', handleKeyDown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown)
  if (autoTimer) window.clearInterval(autoTimer)
  if (comboTimer) window.clearTimeout(comboTimer)
  if (audioCtx) audioCtx.close().catch(() => {})
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="title" />

    <div class="p-4 rounded-2xl bg-white space-y-5">
      <!-- 顶部统计 -->
      <div class="grid grid-cols-3 gap-3">
        <div class="rounded-xl bg-amber-50 border border-amber-200 p-3 text-center">
          <div class="text-xs text-amber-700">{{ isEn ? 'Today' : '今日功德' }}</div>
          <div class="text-2xl font-bold text-amber-600 tabular-nums mt-0.5">{{ todayCount }}</div>
        </div>
        <div class="rounded-xl bg-orange-50 border border-orange-200 p-3 text-center">
          <div class="text-xs text-orange-700">{{ isEn ? 'Total Merit' : '累计功德' }}</div>
          <div class="text-2xl font-bold text-orange-600 tabular-nums mt-0.5">{{ totalCount }}</div>
        </div>
        <div class="rounded-xl bg-purple-50 border border-purple-200 p-3 text-center">
          <div class="text-xs text-purple-700">{{ isEn ? 'Combo' : '当前连击' }}</div>
          <div class="text-2xl font-bold text-purple-600 tabular-nums mt-0.5">{{ combo }}x</div>
        </div>
      </div>

      <!-- 主敲击舞台 -->
      <div
        class="relative flex flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 py-14 px-4 select-none overflow-hidden cursor-pointer"
        @click="knock"
      >
        <!-- 飘字层 -->
        <div class="pointer-events-none absolute inset-0 overflow-hidden">
          <span
            v-for="f in floats"
            :key="f.id"
            class="float-text absolute font-bold whitespace-nowrap"
            :class="f.crit ? 'text-amber-300 text-lg' : 'text-amber-100 text-base'"
            :style="{ left: `${f.x}%`, top: `${f.y}%` }"
          >
            {{ f.text }}
          </span>
        </div>

        <!-- 木鱼 + 木槌 -->
        <div class="relative flex items-center justify-center">
          <!-- 撞击金色涟漪光波 -->
          <span
            v-if="isKnocking"
            class="ripple-ring pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 w-24 h-24 rounded-full border-2 border-amber-300/80"
          />

          <div
            class="transition-transform duration-100"
            :class="isKnocking ? 'scale-95 translate-y-1' : 'scale-100 hover:scale-105'"
          >
            <svg width="200" height="170" viewBox="0 0 200 170" fill="none" xmlns="http://www.w3.org/2000/svg">
              <ellipse cx="100" cy="148" rx="68" ry="12" fill="#000" opacity="0.35" />
              <path
                d="M36 92C36 52 65 26 105 26C146 26 172 52 172 88C172 122 145 144 102 144C62 144 36 126 36 92Z"
                fill="url(#woodGrad)"
                stroke="#78350F"
                stroke-width="4"
              />
              <path d="M40 94C64 90 95 92 126 98" stroke="#451A03" stroke-width="8" stroke-linecap="round" />
              <circle cx="132" cy="99" r="9" fill="#451A03" />
              <path d="M68 46C88 38 118 38 140 50" stroke="#FDE68A" stroke-width="3" stroke-linecap="round" opacity="0.45" />
              <defs>
                <radialGradient id="woodGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(88 64) rotate(45) scale(110)">
                  <stop stop-color="#F59E0B" />
                  <stop offset="0.6" stop-color="#B45309" />
                  <stop offset="1" stop-color="#78350F" />
                </radialGradient>
              </defs>
            </svg>
          </div>

          <!-- 木槌（木柄）：仅在敲击时出现并挥下 -->
          <div
            class="mallet pointer-events-none absolute -top-6 -right-14 transition-all duration-100 ease-out"
            :class="isKnocking ? 'mallet-hit opacity-100' : 'mallet-idle opacity-0'"
          >
            <svg width="130" height="90" viewBox="0 0 130 90" fill="none" xmlns="http://www.w3.org/2000/svg">
              <!-- 木柄 -->
              <path d="M28 24 L118 70" stroke="url(#handleGrad)" stroke-width="10" stroke-linecap="round" />
              <path d="M28 24 L118 70" stroke="#78350F" stroke-width="2" stroke-linecap="round" opacity="0.4" />
              <!-- 槌头 -->
              <circle cx="24" cy="22" r="15" fill="url(#headGrad)" stroke="#78350F" stroke-width="2.5" />
              <circle cx="19" cy="17" r="4" fill="#FEF3C7" opacity="0.55" />
              <defs>
                <linearGradient id="handleGrad" x1="28" y1="24" x2="118" y2="70" gradientUnits="userSpaceOnUse">
                  <stop stop-color="#D97706" />
                  <stop offset="1" stop-color="#78350F" />
                </linearGradient>
                <radialGradient id="headGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(20 18) rotate(45) scale(22)">
                  <stop stop-color="#FCD34D" />
                  <stop offset="0.65" stop-color="#B45309" />
                  <stop offset="1" stop-color="#78350F" />
                </radialGradient>
              </defs>
            </svg>
          </div>
        </div>

        <p class="mt-4 text-xs text-slate-400">
          {{ isEn ? 'Click the wooden fish or press ' : '点击木鱼或按 ' }}<kbd class="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200">Space</kbd>{{ isEn ? ' to gain merit (8% chance for 10x crit)' : ' 积攒功德（8% 概率触发 10 倍暴击）' }}
        </p>
      </div>

      <!-- 控制区 -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div class="space-y-2">
          <div class="text-sm font-medium text-gray-700">{{ isEn ? 'Floating Text' : '自定义飘字' }}</div>
          <el-input v-model="customText" maxlength="16" :placeholder="isEn ? 'e.g., Merit +1 / Bug -1' : '如：功德 +1 / Bug -1'" />
          <div class="flex flex-wrap gap-1.5">
            <el-tag
              v-for="t in presetTexts"
              :key="t"
              size="small"
              class="cursor-pointer"
              :type="customText === t ? 'warning' : 'info'"
              @click="customText = t"
            >
              {{ t }}
            </el-tag>
          </div>
        </div>

        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700">{{ isEn ? 'Sound Mode' : '音效模式' }}</span>
            <el-radio-group v-model="soundType" size="small">
              <el-radio-button label="wood">{{ isEn ? 'Wooden Fish' : '木鱼声' }}</el-radio-button>
              <el-radio-button label="bell">{{ isEn ? 'Singing Bowl' : '颂钵声' }}</el-radio-button>
              <el-radio-button label="mute">{{ isEn ? 'Mute' : '静音' }}</el-radio-button>
            </el-radio-group>
          </div>

          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700">{{ isEn ? 'Auto Knock' : '自动挂机敲击' }}</span>
            <div class="flex items-center gap-3">
              <el-slider v-model="autoIntervalMs" :min="150" :max="1500" :step="50" style="width: 120px" :disabled="!autoMode" />
              <el-switch v-model="autoMode" />
            </div>
          </div>

          <div class="flex justify-end">
            <el-button size="small" type="danger" plain @click="resetCount">{{ isEn ? 'Reset Count' : '清零功德' }}</el-button>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn ? 'A stress-relief cyber wooden fish tool with synthesized wooden fish and singing bowl sounds. Supports custom floating text, Spacebar knocking, auto-knock mode, and local progress saving.' : '赛博电子木鱼解压工具，基于中空木腔双共振 + 木槌瞬态噪声建模实时合成清脆木鱼声与颂钵声，支持自定义飘字、空格键敲击、自动挂机与本地进度保存。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
.mallet {
  transform-origin: 90% 80%;
}

.mallet-idle {
  transform: rotate(16deg);
}

.mallet-hit {
  transform: rotate(-22deg) translate(-6px, 8px);
}

.ripple-ring {
  animation: rippleOut 0.35s ease-out forwards;
}

@keyframes rippleOut {
  0% {
    opacity: 0.9;
    transform: translate(-50%, 0) scale(0.5);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, 0) scale(1.6);
  }
}

.float-text {
  transform: translate(-50%, 0);
  animation: floatUp 0.95s ease-out forwards;
}

@keyframes floatUp {
  0% {
    opacity: 1;
    transform: translate(-50%, 0) scale(0.95);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -85px) scale(1.1);
  }
}
</style>
