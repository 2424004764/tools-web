<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '人类极限反应测试',
})

const activeTab = ref<'reaction' | 'aim' | 'audio' | 'cps' | 'memory' | 'color'>('reaction')

// 1. 视觉反应速度
const reactState = ref<'idle' | 'waiting' | 'ready' | 'result' | 'early'>('idle')
const reactStart = ref(0)
const reactMs = ref(0)
const reactHistory = ref<number[]>([])
let reactTimer: number | null = null

const startReaction = () => {
  if (reactTimer) window.clearTimeout(reactTimer)
  reactState.value = 'waiting'
  reactTimer = window.setTimeout(() => {
    reactState.value = 'ready'
    reactStart.value = performance.now()
  }, 1500 + Math.random() * 2800)
}

const clickReactionPad = () => {
  if (reactState.value === 'idle' || reactState.value === 'result' || reactState.value === 'early') {
    startReaction()
  } else if (reactState.value === 'waiting') {
    if (reactTimer) window.clearTimeout(reactTimer)
    reactState.value = 'early'
  } else if (reactState.value === 'ready') {
    const diff = Math.round(performance.now() - reactStart.value)
    reactMs.value = diff
    reactHistory.value = [diff, ...reactHistory.value].slice(0, 5)
    reactState.value = 'result'
  }
}

const avgReaction = computed(() => {
  if (!reactHistory.value.length) return 0
  return Math.round(reactHistory.value.reduce((a, b) => a + b, 0) / reactHistory.value.length)
})

const reactionRank = computed(() => {
  const ms = reactMs.value
  if (!ms) return ''
  if (ms < 180) return isEn.value ? '⚡ Pro Esports Level' : '⚡ 电竞职业级'
  if (ms < 230) return isEn.value ? '🔥 Super Fast' : '🔥 反应超群'
  if (ms < 290) return isEn.value ? '👍 Average Human Speed' : '👍 正常人类平均水平'
  return isEn.value ? '🐢 Maybe grab a coffee!' : '🐢 建议喝杯咖啡提提神'
})

// 2. 打靶瞄准训练 (Aim Trainer)
const AIM_TOTAL = 15
const aimActive = ref(false)
const aimRemain = ref(AIM_TOTAL)
const aimX = ref(50)
const aimY = ref(50)
const aimStart = ref(0)
const aimAvgMs = ref(0)

const moveAimTarget = () => {
  aimX.value = 10 + Math.random() * 80
  aimY.value = 14 + Math.random() * 72
}

const startAim = () => {
  aimActive.value = true
  aimRemain.value = AIM_TOTAL
  aimAvgMs.value = 0
  aimStart.value = performance.now()
  moveAimTarget()
}

const hitAimTarget = () => {
  if (!aimActive.value) return
  aimRemain.value -= 1
  if (aimRemain.value <= 0) {
    aimActive.value = false
    aimAvgMs.value = Math.round((performance.now() - aimStart.value) / AIM_TOTAL)
  } else {
    moveAimTarget()
  }
}

// 3. 听觉反应测试
const audioState = ref<'idle' | 'waiting' | 'ready' | 'result' | 'early'>('idle')
const audioStart = ref(0)
const audioMs = ref(0)
let audioTimer: number | null = null
let audioCtx: AudioContext | null = null

const playBeep = () => {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      audioCtx = new Ctx()
    }
    if (audioCtx.state === 'suspended') audioCtx.resume()
    const osc = audioCtx.createOscillator()
    const g = audioCtx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 880
    g.gain.setValueAtTime(0.35, audioCtx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18)
    osc.connect(g)
    g.connect(audioCtx.destination)
    osc.start()
    osc.stop(audioCtx.currentTime + 0.19)
  } catch {}
}

const clickAudioPad = () => {
  if (audioState.value === 'idle' || audioState.value === 'result' || audioState.value === 'early') {
    if (audioTimer) window.clearTimeout(audioTimer)
    audioState.value = 'waiting'
    audioTimer = window.setTimeout(() => {
      audioState.value = 'ready'
      audioStart.value = performance.now()
      playBeep()
    }, 1500 + Math.random() * 2800)
  } else if (audioState.value === 'waiting') {
    if (audioTimer) window.clearTimeout(audioTimer)
    audioState.value = 'early'
  } else if (audioState.value === 'ready') {
    audioMs.value = Math.round(performance.now() - audioStart.value)
    audioState.value = 'result'
  }
}

// 4. 5秒手速 CPS 测试
const cpsDuration = 5
const cpsState = ref<'idle' | 'running' | 'result'>('idle')
const cpsClicks = ref(0)
const cpsRemain = ref(cpsDuration)
const cpsLastScore = ref(0)
const cpsBest = ref(0)
let cpsTimer: number | null = null

const hitCps = () => {
  if (cpsState.value === 'result') return
  if (cpsState.value === 'idle') {
    cpsState.value = 'running'
    cpsClicks.value = 1
    cpsRemain.value = cpsDuration
    const endAt = performance.now() + cpsDuration * 1000
    cpsTimer = window.setInterval(() => {
      const left = Math.max(0, (endAt - performance.now()) / 1000)
      cpsRemain.value = Number(left.toFixed(1))
      if (left <= 0) {
        cpsState.value = 'result'
        if (cpsTimer) window.clearInterval(cpsTimer)
        const score = Number((cpsClicks.value / cpsDuration).toFixed(2))
        cpsLastScore.value = score
        if (score > cpsBest.value) cpsBest.value = score
      }
    }, 50)
  } else {
    cpsClicks.value += 1
  }
}

const resetCps = () => {
  cpsState.value = 'idle'
  cpsClicks.value = 0
  cpsRemain.value = cpsDuration
}

// 5. 瞬时数字记忆 (Number Memory)
const memState = ref<'idle' | 'show' | 'input' | 'fail'>('idle')
const memLevel = ref(1)
const memBest = ref(0)
const memNumber = ref('')
const memInput = ref('')
let memTimer: number | null = null

const startMemRound = (level: number) => {
  if (memTimer) window.clearTimeout(memTimer)
  memLevel.value = level
  const digits = level + 2 // 第1关3位数
  let num = ''
  for (let i = 0; i < digits; i++) {
    num += i === 0 ? String(1 + Math.floor(Math.random() * 9)) : String(Math.floor(Math.random() * 10))
  }
  memNumber.value = num
  memInput.value = ''
  memState.value = 'show'
  memTimer = window.setTimeout(() => {
    memState.value = 'input'
  }, 1200 + digits * 350)
}

const submitMem = () => {
  if (memInput.value.trim() === memNumber.value) {
    if (memLevel.value > memBest.value) memBest.value = memLevel.value
    startMemRound(memLevel.value + 1)
  } else {
    memState.value = 'fail'
  }
}

// 6. 色觉敏感度（找不同色块）
const colorLevel = ref(1)
const colorBest = ref(0)
const colorGridSize = computed(() => Math.min(7, 2 + Math.floor(colorLevel.value / 3)))
const colorBase = ref('#3b82f6')
const colorDiff = ref('#60a5fa')
const colorTargetIdx = ref(0)

const genColorRound = () => {
  const h = Math.floor(Math.random() * 360)
  const s = 55 + Math.floor(Math.random() * 30)
  const l = 42 + Math.floor(Math.random() * 18)
  const delta = Math.max(3, Math.round(24 - colorLevel.value * 1.4))
  const diffL = l + (Math.random() < 0.5 ? delta : -delta)
  colorBase.value = `hsl(${h}, ${s}%, ${l}%)`
  colorDiff.value = `hsl(${h}, ${s}%, ${Math.max(15, Math.min(85, diffL))}%)`
  const total = colorGridSize.value * colorGridSize.value
  colorTargetIdx.value = Math.floor(Math.random() * total)
}

const pickColorCell = (i: number) => {
  if (i === colorTargetIdx.value) {
    colorLevel.value += 1
    if (colorLevel.value - 1 > colorBest.value) colorBest.value = colorLevel.value - 1
    genColorRound()
  } else {
    colorLevel.value = 1
    genColorRound()
  }
}

genColorRound()

onBeforeUnmount(() => {
  if (reactTimer) window.clearTimeout(reactTimer)
  if (audioTimer) window.clearTimeout(audioTimer)
  if (cpsTimer) window.clearInterval(cpsTimer)
  if (memTimer) window.clearTimeout(memTimer)
  if (audioCtx) audioCtx.close().catch(() => {})
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Human Reaction Test' : info.title" />

    <div class="p-4 rounded-2xl bg-white space-y-4">
      <el-tabs v-model="activeTab">
        <!-- 1. 视觉反应速度 -->
        <el-tab-pane :label="isEn ? '⚡ Visual Reaction' : '⚡ 视觉反应'" name="reaction">
          <div
            class="rounded-2xl py-20 px-6 text-center text-white cursor-pointer select-none transition-colors"
            :class="{
              'bg-blue-600': reactState === 'idle' || reactState === 'result',
              'bg-rose-600': reactState === 'waiting',
              'bg-emerald-500': reactState === 'ready',
              'bg-amber-500': reactState === 'early',
            }"
            @mousedown="clickReactionPad"
          >
            <template v-if="reactState === 'idle'">
              <div class="text-3xl font-bold">{{ isEn ? 'Click to Start' : '点击开始测试' }}</div>
              <p class="mt-2 text-blue-100">{{ isEn ? 'Click as fast as you can when the screen turns green' : '屏幕变绿时，以最快速度点击' }}</p>
            </template>
            <template v-else-if="reactState === 'waiting'">
              <div class="text-3xl font-bold">{{ isEn ? 'Wait for green...' : '等待变绿...' }}</div>
              <p class="mt-2 text-rose-100">{{ isEn ? 'Hold on, not green yet!' : '别急，还没变绿！' }}</p>
            </template>
            <template v-else-if="reactState === 'ready'">
              <div class="text-4xl font-extrabold">{{ isEn ? 'CLICK NOW!' : '现在点击！' }}</div>
            </template>
            <template v-else-if="reactState === 'early'">
              <div class="text-3xl font-bold">{{ isEn ? 'Too Soon!' : '抢跑啦！' }}</div>
              <p class="mt-2 text-amber-100">{{ isEn ? 'Click to try again' : '点击重新开始' }}</p>
            </template>
            <template v-else>
              <div class="text-5xl font-extrabold tabular-nums">{{ reactMs }} ms</div>
              <div class="mt-2 text-lg">{{ reactionRank }}</div>
              <p class="mt-3 text-sm text-blue-100">{{ isEn ? 'Click for next round' : '点击继续下一轮' }}</p>
            </template>
          </div>
          <div v-if="reactHistory.length" class="mt-4 flex flex-wrap items-center justify-between text-sm text-gray-600">
            <div>{{ isEn ? 'Last 5:' : '最近 5 次：' }} {{ reactHistory.map((v) => `${v}ms`).join(' / ') }}</div>
            <div class="font-semibold text-blue-600">{{ isEn ? 'Average:' : '平均：' }} {{ avgReaction }} ms</div>
          </div>
        </el-tab-pane>

        <!-- 2. 打靶瞄准 -->
        <el-tab-pane :label="isEn ? '🎯 Aim Trainer' : '🎯 打靶瞄准'" name="aim">
          <div class="relative rounded-2xl bg-slate-900 h-80 overflow-hidden select-none flex items-center justify-center">
            <template v-if="!aimActive">
              <div class="text-center text-white space-y-3">
                <div class="text-2xl font-bold">
                  {{ aimAvgMs ? (isEn ? `Average Time: ${aimAvgMs} ms / target` : `平均命中耗时：${aimAvgMs} ms / 靶`) : (isEn ? 'FPS Aim Trainer' : 'FPS 打靶瞄准训练') }}
                </div>
                <p class="text-sm text-slate-400">
                  {{ isEn ? `Hit ${AIM_TOTAL} random targets as fast as possible` : `以最快速度连续击中 ${AIM_TOTAL} 个随机靶子` }}
                </p>
                <el-button type="primary" size="large" @click="startAim">
                  {{ aimAvgMs ? (isEn ? 'Play Again' : '再来一局') : (isEn ? 'Start Aiming' : '开始打靶') }}
                </el-button>
              </div>
            </template>
            <template v-else>
              <div class="absolute top-3 left-4 text-xs text-slate-300">
                {{ isEn ? `Remaining: ${aimRemain} / ${AIM_TOTAL}` : `剩余靶子：${aimRemain} / ${AIM_TOTAL}` }}
              </div>
              <button
                type="button"
                class="absolute w-12 h-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500 border-4 border-white shadow-lg flex items-center justify-center cursor-crosshair active:scale-90 transition-transform"
                :style="{ left: `${aimX}%`, top: `${aimY}%` }"
                @mousedown.stop="hitAimTarget"
              >
                <span class="w-3 h-3 rounded-full bg-white" />
              </button>
            </template>
          </div>
        </el-tab-pane>

        <!-- 3. 听觉反应 -->
        <el-tab-pane :label="isEn ? '🔊 Audio Reaction' : '🔊 听觉反应'" name="audio">
          <div
            class="rounded-2xl py-20 px-6 text-center text-white cursor-pointer select-none transition-colors"
            :class="{
              'bg-purple-600': audioState === 'idle' || audioState === 'result',
              'bg-slate-800': audioState === 'waiting',
              'bg-emerald-500': audioState === 'ready',
              'bg-amber-500': audioState === 'early',
            }"
            @mousedown="clickAudioPad"
          >
            <template v-if="audioState === 'idle'">
              <div class="text-3xl font-bold">{{ isEn ? '🔊 Audio Reaction Test' : '🔊 听觉反应测试' }}</div>
              <p class="mt-2 text-purple-100">{{ isEn ? 'Turn on sound and click the moment you hear the beep' : '请打开声音，听到「滴」声瞬间立刻点击' }}</p>
            </template>
            <template v-else-if="audioState === 'waiting'">
              <div class="text-3xl font-bold">{{ isEn ? 'Listen carefully...' : '竖起耳朵听...' }}</div>
            </template>
            <template v-else-if="audioState === 'ready'">
              <div class="text-4xl font-extrabold">{{ isEn ? 'BEEP! CLICK NOW!' : '滴！立刻点击！' }}</div>
            </template>
            <template v-else-if="audioState === 'early'">
              <div class="text-3xl font-bold">{{ isEn ? 'Clicked before the beep!' : '还没响就点啦！' }}</div>
              <p class="mt-2 text-amber-100">{{ isEn ? 'Click to retry' : '点击重试' }}</p>
            </template>
            <template v-else>
              <div class="text-5xl font-extrabold tabular-nums">{{ audioMs }} ms</div>
              <p class="mt-3 text-sm text-purple-100">{{ isEn ? 'Audio reaction is usually 20–40ms faster than visual · Click to retry' : '人类听觉反应通常比视觉快 20~40ms · 点击再来一次' }}</p>
            </template>
          </div>
        </el-tab-pane>

        <!-- 4. 5秒手速 CPS -->
        <el-tab-pane :label="isEn ? '🖱️ 5s CPS Test' : '🖱️ 5秒手速'" name="cps">
          <div
            class="rounded-2xl transition py-16 px-6 text-center text-white select-none"
            :class="cpsState === 'result' ? 'bg-slate-800 cursor-default' : 'bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] cursor-pointer'"
            @mousedown="hitCps"
          >
            <template v-if="cpsState === 'idle'">
              <div class="text-4xl font-extrabold">{{ isEn ? 'Click Here to Start 5s CPS' : '点击这里开始 5 秒狂点' }}</div>
              <div class="mt-3 text-indigo-100">{{ isEn ? `Best: ${cpsBest} CPS (clicks/sec)` : `历史最高：${cpsBest} CPS（次/秒）` }}</div>
            </template>
            <template v-else-if="cpsState === 'running'">
              <div class="text-5xl font-extrabold tabular-nums">{{ isEn ? `${cpsClicks} clicks` : `${cpsClicks} 次` }}</div>
              <div class="mt-3 text-indigo-100">{{ isEn ? `${cpsRemain}s left` : `剩余 ${cpsRemain} 秒` }}</div>
            </template>
            <template v-else>
              <div class="text-sm text-slate-400">{{ isEn ? 'Round Complete' : '本轮结束' }}</div>
              <div class="text-4xl font-extrabold tabular-nums mt-1 text-emerald-400">{{ cpsLastScore }} CPS</div>
              <div class="mt-2 text-slate-300">{{ isEn ? `Total ${cpsClicks} clicks · Best ${cpsBest} CPS` : `共点击 ${cpsClicks} 次 · 历史最高 ${cpsBest} CPS` }}</div>
              <div class="mt-5">
                <el-button type="primary" size="large" @mousedown.stop @click="resetCps">{{ isEn ? 'Try Again' : '再来一轮' }}</el-button>
              </div>
            </template>
          </div>
        </el-tab-pane>

        <!-- 5. 瞬时数字记忆 -->
        <el-tab-pane :label="isEn ? '🔢 Number Memory' : '🔢 数字记忆'" name="memory">
          <div class="rounded-2xl bg-slate-800 text-white py-14 px-6 text-center space-y-4">
            <template v-if="memState === 'idle'">
              <div class="text-2xl font-bold">{{ isEn ? 'Number Memory Challenge' : '瞬时数字记忆挑战' }}</div>
              <p class="text-sm text-slate-300">
                {{ isEn ? `Each level adds 1 digit. Memorize and type it back (Best: Level ${memBest})` : `每关增加 1 位数字，记住后在输入框还原（最高纪录：第 ${memBest} 关）` }}
              </p>
              <el-button type="primary" size="large" @click="startMemRound(1)">{{ isEn ? 'Start Level 1' : '开始第 1 关' }}</el-button>
            </template>
            <template v-else-if="memState === 'show'">
              <div class="text-xs text-slate-400">{{ isEn ? `Level ${memLevel} · Memorize this number` : `第 ${memLevel} 关 · 快速记住下方数字` }}</div>
              <div class="text-5xl font-mono font-bold tracking-widest">{{ memNumber }}</div>
            </template>
            <template v-else-if="memState === 'input'">
              <div class="text-sm text-slate-300">{{ isEn ? `Enter the ${memNumber.length}-digit number you saw` : `请输入刚才看到的 ${memNumber.length} 位数字` }}</div>
              <div class="max-w-xs mx-auto flex gap-2">
                <el-input v-model="memInput" size="large" autofocus @keyup.enter="submitMem" />
                <el-button type="primary" size="large" @click="submitMem">{{ isEn ? 'Submit' : '提交' }}</el-button>
              </div>
            </template>
            <template v-else>
              <div class="text-2xl font-bold text-rose-400">{{ isEn ? `Wrong! Stopped at Level ${memLevel}` : `记错啦！止步第 ${memLevel} 关` }}</div>
              <div class="text-sm text-slate-300">
                {{ isEn ? 'Answer:' : '正确答案：' }}<span class="font-mono text-emerald-400">{{ memNumber }}</span> · {{ isEn ? 'Your input:' : '你的输入：' }}<span class="font-mono text-rose-300">{{ memInput || (isEn ? '(empty)' : '(空)') }}</span>
              </div>
              <el-button type="primary" @click="startMemRound(1)">{{ isEn ? 'Try Again' : '重新挑战' }}</el-button>
            </template>
          </div>
        </el-tab-pane>

        <!-- 6. 色觉敏感度 -->
        <el-tab-pane :label="isEn ? '🎨 Color Vision' : '🎨 色觉找不同'" name="color">
          <div class="flex items-center justify-between mb-3 text-sm">
            <span class="font-medium text-gray-700">
              <template v-if="isEn">Level <strong class="text-blue-600">{{ colorLevel }}</strong></template>
              <template v-else>当前第 <strong class="text-blue-600">{{ colorLevel }}</strong> 关</template>
            </span>
            <span class="text-gray-500">{{ isEn ? `Best: Level ${colorBest}` : `最高通过：${colorBest} 关` }}</span>
          </div>
          <div
            class="mx-auto grid gap-2 max-w-sm aspect-square"
            :style="{ gridTemplateColumns: `repeat(${colorGridSize}, minmax(0, 1fr))` }"
          >
            <button
              v-for="i in colorGridSize * colorGridSize"
              :key="i"
              type="button"
              class="rounded-xl transition-transform active:scale-95"
              :style="{ backgroundColor: i - 1 === colorTargetIdx ? colorDiff : colorBase }"
              @click="pickColorCell(i - 1)"
            />
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn ? '6 classic Human Benchmark reaction and brain challenges: Visual Reaction, FPS Aim Trainer, Audio Reaction, 5s CPS Click Speed, Number Memory, and Color Vision.' : '集合 6 大 Human Benchmark 经典反应与脑力挑战：视觉反应速度、FPS 打靶瞄准、听觉反应、5 秒手速 CPS、瞬时数字记忆与色觉找不同。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
