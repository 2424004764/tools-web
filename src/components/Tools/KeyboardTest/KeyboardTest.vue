<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '键盘测试与打字测速',
})

const activeTab = ref<'keyboard' | 'typing'>('keyboard')

// ============ Tab 1: 键盘按键检测 ============
const KEY_ROWS: Array<Array<{ code: string; label: string; w?: string }>> = [
  [
    { code: 'Escape', label: 'Esc' },
    { code: 'Digit1', label: '1' }, { code: 'Digit2', label: '2' }, { code: 'Digit3', label: '3' },
    { code: 'Digit4', label: '4' }, { code: 'Digit5', label: '5' }, { code: 'Digit6', label: '6' },
    { code: 'Digit7', label: '7' }, { code: 'Digit8', label: '8' }, { code: 'Digit9', label: '9' },
    { code: 'Digit0', label: '0' }, { code: 'Minus', label: '-' }, { code: 'Equal', label: '=' },
    { code: 'Backspace', label: 'Backspace', w: 'w-20' },
  ],
  [
    { code: 'Tab', label: 'Tab', w: 'w-14' },
    { code: 'KeyQ', label: 'Q' }, { code: 'KeyW', label: 'W' }, { code: 'KeyE', label: 'E' },
    { code: 'KeyR', label: 'R' }, { code: 'KeyT', label: 'T' }, { code: 'KeyY', label: 'Y' },
    { code: 'KeyU', label: 'U' }, { code: 'KeyI', label: 'I' }, { code: 'KeyO', label: 'O' },
    { code: 'KeyP', label: 'P' }, { code: 'BracketLeft', label: '[' }, { code: 'BracketRight', label: ']' },
    { code: 'Backslash', label: '\\', w: 'w-14' },
  ],
  [
    { code: 'CapsLock', label: 'Caps', w: 'w-16' },
    { code: 'KeyA', label: 'A' }, { code: 'KeyS', label: 'S' }, { code: 'KeyD', label: 'D' },
    { code: 'KeyF', label: 'F' }, { code: 'KeyG', label: 'G' }, { code: 'KeyH', label: 'H' },
    { code: 'KeyJ', label: 'J' }, { code: 'KeyK', label: 'K' }, { code: 'KeyL', label: 'L' },
    { code: 'Semicolon', label: ';' }, { code: 'Quote', label: "'" },
    { code: 'Enter', label: 'Enter', w: 'w-20' },
  ],
  [
    { code: 'ShiftLeft', label: 'Shift', w: 'w-20' },
    { code: 'KeyZ', label: 'Z' }, { code: 'KeyX', label: 'X' }, { code: 'KeyC', label: 'C' },
    { code: 'KeyV', label: 'V' }, { code: 'KeyB', label: 'B' }, { code: 'KeyN', label: 'N' },
    { code: 'KeyM', label: 'M' }, { code: 'Comma', label: ',' }, { code: 'Period', label: '.' },
    { code: 'Slash', label: '/' },
    { code: 'ShiftRight', label: 'Shift', w: 'w-24' },
  ],
  [
    { code: 'ControlLeft', label: 'Ctrl', w: 'w-14' },
    { code: 'MetaLeft', label: 'Win', w: 'w-14' },
    { code: 'AltLeft', label: 'Alt', w: 'w-14' },
    { code: 'Space', label: 'Space', w: 'flex-1 min-w-[180px]' },
    { code: 'AltRight', label: 'Alt', w: 'w-14' },
    { code: 'ControlRight', label: 'Ctrl', w: 'w-14' },
    { code: 'ArrowLeft', label: '←' },
    { code: 'ArrowUp', label: '↑' },
    { code: 'ArrowDown', label: '↓' },
    { code: 'ArrowRight', label: '→' },
  ],
]

const pressedNow = ref<Set<string>>(new Set())
const testedKeys = ref<Set<string>>(new Set())
const maxSimultaneous = ref(0)
const lastEvent = reactive({ key: '-', code: '-', keyCode: 0, repeat: false })
const recentLogs = ref<string[]>([])

const onKeyDown = (e: KeyboardEvent) => {
  if (activeTab.value !== 'keyboard') return
  e.preventDefault()
  const next = new Set(pressedNow.value)
  next.add(e.code)
  pressedNow.value = next

  const tested = new Set(testedKeys.value)
  tested.add(e.code)
  testedKeys.value = tested

  if (next.size > maxSimultaneous.value) maxSimultaneous.value = next.size
  lastEvent.key = e.key === ' ' ? 'Space' : e.key
  lastEvent.code = e.code
  lastEvent.keyCode = e.keyCode
  lastEvent.repeat = e.repeat
  if (!e.repeat) {
    recentLogs.value = [`${e.code} (${lastEvent.key})`, ...recentLogs.value].slice(0, 12)
  }
}

const onKeyUp = (e: KeyboardEvent) => {
  if (activeTab.value !== 'keyboard') return
  const next = new Set(pressedNow.value)
  next.delete(e.code)
  pressedNow.value = next
}

const resetKeyboard = () => {
  pressedNow.value = new Set()
  testedKeys.value = new Set()
  maxSimultaneous.value = 0
  recentLogs.value = []
}

// ============ Tab 2: 打字测速 (WPM) ============
const PASSAGES = {
  en: 'The quick brown fox jumps over the lazy dog. Clean code is simple and direct. Good tools save time every single day and make software engineering joyful.',
  zh: '工欲善其事，必先利其器。优秀的在线工具箱应当简洁高效、即开即用，让日常开发与办公变得轻松顺畅。坚持练习盲打可以大幅提升工作效率。',
}

const typingLang = ref<'en' | 'zh'>('en')
const targetText = computed(() => PASSAGES[typingLang.value])
const typedText = ref('')
const startTime = ref<number | null>(null)
const endTime = ref<number | null>(null)
const nowTick = ref(Date.now())
let tickTimer: number | null = null

const onTypingInput = () => {
  if (!startTime.value && typedText.value.length > 0) {
    startTime.value = Date.now()
  }
  if (typedText.value.length >= targetText.value.length && !endTime.value) {
    endTime.value = Date.now()
  }
}

const resetTyping = () => {
  typedText.value = ''
  startTime.value = null
  endTime.value = null
}

const elapsedSec = computed(() => {
  if (!startTime.value) return 0
  const end = endTime.value || nowTick.value
  return Math.max(0.5, (end - startTime.value) / 1000)
})

const correctChars = computed(() => {
  let ok = 0
  for (let i = 0; i < typedText.value.length; i++) {
    if (typedText.value[i] === targetText.value[i]) ok++
  }
  return ok
})

const accuracy = computed(() => {
  if (!typedText.value.length) return 100
  return Math.round((correctChars.value / typedText.value.length) * 100)
})

const wpm = computed(() => {
  if (!startTime.value || !correctChars.value) return 0
  const mins = elapsedSec.value / 60
  // 英文按 5 字符=1 词，中文按 1 字=1 词
  const words = typingLang.value === 'en' ? correctChars.value / 5 : correctChars.value
  return Math.round(words / mins)
})

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  tickTimer = window.setInterval(() => {
    if (startTime.value && !endTime.value) nowTick.value = Date.now()
  }, 200)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  if (tickTimer) clearInterval(tickTimer)
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Keyboard Test & Typing Speed' : info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <el-tabs v-model="activeTab">
        <!-- Tab 1 -->
        <el-tab-pane :label="isEn ? 'Key & NKRO Test' : '键盘按键 / 全键无冲测试'" name="keyboard">
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-gray-50 dark:bg-slate-800 text-xs">
              <div class="flex flex-wrap gap-4">
                <span>{{ isEn ? 'Tested Keys: ' : '已测按键：' }}<strong class="text-emerald-600 text-sm">{{ testedKeys.size }}</strong></span>
                <span>{{ isEn ? 'Pressed Now: ' : '当前同时按下：' }}<strong class="text-blue-600 text-sm">{{ pressedNow.size }}</strong></span>
                <span>{{ isEn ? 'Max Simultaneous (NKRO): ' : '最大同时按下 (NKRO)：' }}<strong class="text-purple-600 text-sm">{{ maxSimultaneous }}</strong></span>
                <span>{{ isEn ? 'Last Key: ' : '最近键码：' }}<code class="font-mono">{{ lastEvent.code }} ({{ lastEvent.keyCode }})</code></span>
              </div>
              <el-button size="small" @click="resetKeyboard">{{ isEn ? 'Reset' : '重置记录' }}</el-button>
            </div>

            <!-- 键盘可视化 -->
            <div class="overflow-x-auto pb-2">
              <div class="min-w-[680px] p-4 rounded-xl bg-slate-100 dark:bg-slate-800/80 space-y-2 select-none">
                <div v-for="(row, rIdx) in KEY_ROWS" :key="rIdx" class="flex gap-1.5">
                  <div
                    v-for="k in row"
                    :key="k.code"
                    class="h-11 rounded-lg border text-xs font-mono font-semibold flex items-center justify-center transition-all"
                    :class="[
                      k.w || 'w-11',
                      pressedNow.has(k.code)
                        ? 'bg-blue-600 text-white border-blue-700 scale-95 shadow-inner'
                        : testedKeys.has(k.code)
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border-emerald-400'
                          : 'bg-white dark:bg-slate-900 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-slate-700 shadow-sm',
                    ]"
                  >
                    {{ k.label }}
                  </div>
                </div>
              </div>
            </div>

            <div v-if="recentLogs.length" class="flex flex-wrap items-center gap-1.5 text-xs">
              <span class="text-gray-500">{{ isEn ? 'Key History:' : '按键历史：' }}</span>
              <el-tag v-for="(log, i) in recentLogs" :key="i" size="small" type="info">{{ log }}</el-tag>
            </div>
          </div>
        </el-tab-pane>

        <!-- Tab 2 -->
        <el-tab-pane :label="isEn ? 'Typing Speed (WPM)' : '打字速度测试 (WPM)'" name="typing">
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <el-radio-group v-model="typingLang" size="small" @change="resetTyping">
                <el-radio-button label="en">{{ isEn ? 'English' : '英文测速' }}</el-radio-button>
                <el-radio-button label="zh">{{ isEn ? 'Chinese' : '中文测速' }}</el-radio-button>
              </el-radio-group>

              <div class="flex items-center gap-4 text-sm">
                <span>{{ isEn ? 'Speed: ' : '速度：' }}<strong class="text-blue-600 font-mono text-lg">{{ wpm }}</strong> {{ typingLang === 'en' ? 'WPM' : (isEn ? 'CPM' : '字/分') }}</span>
                <span>{{ isEn ? 'Accuracy: ' : '准确率：' }}<strong class="text-emerald-600 font-mono text-lg">{{ accuracy }}%</strong></span>
                <span>{{ isEn ? 'Time: ' : '用时：' }}<strong class="font-mono">{{ elapsedSec.toFixed(1) }}s</strong></span>
                <el-button size="small" @click="resetTyping">{{ isEn ? 'Restart' : '重新开始' }}</el-button>
              </div>
            </div>

            <div class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 font-mono text-base leading-8 tracking-wide select-none">
              <span
                v-for="(ch, idx) in targetText"
                :key="idx"
                :class="
                  idx >= typedText.length
                    ? 'text-gray-400'
                    : typedText[idx] === ch
                      ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30'
                      : 'text-rose-600 bg-rose-100 dark:bg-rose-900/50 underline'
                "
              >{{ ch }}</span>
            </div>

            <el-input
              v-model="typedText"
              type="textarea"
              :rows="4"
              :placeholder="isEn ? 'Start typing the passage above; timer starts on first keystroke...' : '在此处照着上方范文开始输入，首次按键自动计时...'"
              class="font-mono text-base"
              @input="onTypingInput"
            />
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn ? 'Test individual keys on mechanical or laptop keyboards, check N-Key Rollover (NKRO) and live key codes, and practice English or Chinese typing speed (WPM and accuracy).' : '支持机械键盘/笔记本按键逐个触发检测、最大同时按下键数（全键无冲 NKRO）统计与实时键码查看，并内置中英文打字测速（WPM 与准确率统计）。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
