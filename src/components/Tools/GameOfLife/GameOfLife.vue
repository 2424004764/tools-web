<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const COLS = 72
const ROWS = 42
const CELL = 10

type StampType = 'pen' | 'glider' | 'lwss' | 'blinker'

const canvasRef = ref<HTMLCanvasElement | null>(null)
const running = ref(true)
const wrapEdges = ref(true)
const speedMs = ref(100)
const generation = ref(0)
const aliveCount = ref(0)
const stamp = ref<StampType>('glider')
const currentDesc = ref(
  isEn.value
    ? 'Glider Gun: fires a glider diagonally every 30 generations!'
    : '「滑翔机枪」：每隔 30 代自动发射一艘向右下方飞行的滑翔机！'
)

// 0=死细胞，>=1 表示活细胞存活代数（用于年龄渐变着色）
let grid = new Uint8Array(COLS * ROWS)
let nextGrid = new Uint8Array(COLS * ROWS)
let timer: number | null = null
let isDrawing = false
let penErase = false

const idx = (x: number, y: number) => ((y + ROWS) % ROWS) * COLS + ((x + COLS) % COLS)

const STAMPS: Record<Exclude<StampType, 'pen'>, [number, number][]> = {
  glider: [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
  lwss: [[1, 0], [4, 0], [0, 1], [0, 2], [4, 2], [0, 3], [1, 3], [2, 3], [3, 3]],
  blinker: [[0, 0], [1, 0], [2, 0]],
}

const render = () => {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = '#090f1e'
  ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL)

  // 微弱网格线
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)'
  ctx.lineWidth = 0.5
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath()
    ctx.moveTo(x * CELL, 0)
    ctx.lineTo(x * CELL, ROWS * CELL)
    ctx.stroke()
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath()
    ctx.moveTo(0, y * CELL)
    ctx.lineTo(COLS * CELL, y * CELL)
    ctx.stroke()
  }

  let count = 0
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const age = grid[y * COLS + x]
      if (!age) continue
      count++
      // 年龄渐变色：新生亮青 -> 稳定翠绿 -> 资深暖金
      if (age <= 2) ctx.fillStyle = '#38bdf8'
      else if (age <= 8) ctx.fillStyle = '#34d399'
      else ctx.fillStyle = '#fbbf24'
      ctx.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2)
    }
  }
  aliveCount.value = count
}

const step = () => {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      let n = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue
          const nx = x + dx
          const ny = y + dy
          if (wrapEdges.value) {
            if (grid[idx(nx, ny)] > 0) n++
          } else if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS) {
            if (grid[ny * COLS + nx] > 0) n++
          }
        }
      }
      const cur = grid[y * COLS + x]
      if (cur > 0) {
        nextGrid[y * COLS + x] = n === 2 || n === 3 ? Math.min(255, cur + 1) : 0
      } else {
        nextGrid[y * COLS + x] = n === 3 ? 1 : 0
      }
    }
  }
  const tmp = grid
  grid = nextGrid
  nextGrid = tmp
  generation.value += 1
  render()
}

const randomize = () => {
  generation.value = 0
  for (let i = 0; i < grid.length; i++) grid[i] = Math.random() < 0.25 ? 1 : 0
  currentDesc.value = isEn.value
    ? 'Random Soup: watch chaos self-organize into stable structures and gliders!'
    : '「随机生态」：观察混乱细胞如何自发演化出稳定结构与飞行器！'
  render()
}

const clearAll = () => {
  grid.fill(0)
  generation.value = 0
  currentDesc.value = isEn.value
    ? 'Canvas cleared: click to drop a Glider/Spaceship or switch to Draw Pen!'
    : '画布已清空：点画布空投「滑翔机/飞船」，或切换「手绘画笔」自由创作！'
  render()
}

const loadPattern = (name: 'gun' | 'pulsar' | 'spaceships') => {
  grid.fill(0)
  generation.value = 0
  const set = (coords: [number, number][], ox: number, oy: number) => {
    coords.forEach(([x, y]) => {
      grid[idx(ox + x, oy + y)] = 1
    })
  }
  if (name === 'gun') {
    currentDesc.value = isEn.value
      ? 'Glider Gun: fires a glider diagonally every 30 generations!'
      : '「滑翔机枪」：每隔 30 代自动发射一艘向右下方飞行的滑翔机！'
    set(
      [
        [0, 4], [0, 5], [1, 4], [1, 5],
        [10, 4], [10, 5], [10, 6], [11, 3], [11, 7], [12, 2], [12, 8], [13, 2], [13, 8],
        [14, 5], [15, 3], [15, 7], [16, 4], [16, 5], [16, 6], [17, 5],
        [20, 2], [20, 3], [20, 4], [21, 2], [21, 3], [21, 4], [22, 1], [22, 5],
        [24, 0], [24, 1], [24, 5], [24, 6],
        [34, 2], [34, 3], [35, 2], [35, 3],
      ],
      6,
      6
    )
  } else if (name === 'pulsar') {
    currentDesc.value = isEn.value
      ? 'Pulsar: classic period-3 symmetric oscillator pulsing like a cosmic heart!'
      : '「脉冲星」：经典 3 周期对称振荡器，像宇宙心脏一样规律搏动！'
    const q: [number, number][] = [
      [2, 0], [3, 0], [4, 0], [0, 2], [0, 3], [0, 4],
      [5, 2], [5, 3], [5, 4], [2, 5], [3, 5], [4, 5],
    ]
    const cx = Math.floor(COLS / 2)
    const cy = Math.floor(ROWS / 2)
    q.forEach(([x, y]) => {
      grid[idx(cx + x, cy + y)] = 1
      grid[idx(cx - x, cy + y)] = 1
      grid[idx(cx + x, cy - y)] = 1
      grid[idx(cx - x, cy - y)] = 1
    })
  } else {
    currentDesc.value = isEn.value
      ? 'Star Fleet: three lightweight spaceships cruising in formation!'
      : '「星际舰队」：三艘轻量级宇宙飞船编队向左巡航！'
    set(STAMPS.lwss, 48, 8)
    set(STAMPS.lwss, 54, 19)
    set(STAMPS.lwss, 48, 30)
  }
  render()
}

const applyAt = (e: PointerEvent, isDown = false) => {
  const canvas = canvasRef.value
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  const gx = Math.floor(((e.clientX - rect.left) / rect.width) * COLS)
  const gy = Math.floor(((e.clientY - rect.top) / rect.height) * ROWS)
  if (gx < 0 || gx >= COLS || gy < 0 || gy >= ROWS) return

  if (stamp.value === 'pen') {
    const cellIdx = gy * COLS + gx
    if (isDown) {
      // 单击已有细胞可擦除，单击空位则绘制
      penErase = grid[cellIdx] > 0
    }
    grid[cellIdx] = penErase ? 0 : 1
  } else {
    STAMPS[stamp.value].forEach(([dx, dy]) => {
      grid[idx(gx + dx, gy + dy)] = 1
    })
  }
  render()
}

const restartTimer = () => {
  if (timer) window.clearInterval(timer)
  timer = window.setInterval(() => {
    if (running.value && !isDrawing) step()
  }, speedMs.value)
}

watch(stamp, (val) => {
  if (val === 'pen' && running.value) {
    running.value = false
    currentDesc.value = isEn.value
      ? 'Draw Pen: paused automatically. Draw freely, then click ▶ Start to watch it evolve!'
      : '「手绘画笔」：已自动暂停演化，自由绘制图案后点击「▶ 开始演化」即可观察！'
  }
})

watch(speedMs, restartTimer)

const onPointerUp = () => {
  isDrawing = false
}

onMounted(() => {
  loadPattern('gun')
  restartTimer()
  window.addEventListener('pointerup', onPointerUp)
})

onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer)
  window.removeEventListener('pointerup', onPointerUp)
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Conway’s Game of Life' : '康威生命游戏（Game of Life）'" />

    <div class="p-4 rounded-2xl bg-white space-y-4">
      <!-- 3秒看懂玩法 -->
      <div class="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 text-xs sm:text-sm text-gray-700 space-y-1">
        <div v-if="isEn">
          <strong class="text-emerald-700">Quick Guide: </strong>
          Each cell is alive or dead. <strong>Click anywhere on the grid</strong> to drop a Glider/Spaceship or draw cells, and watch them evolve by 3 simple rules!
        </div>
        <div v-else>
          <strong class="text-emerald-700">3 秒看懂玩法：</strong>
          每个格子都是一个细胞。<strong>点击下方黑屏任意位置</strong>可以空投「滑翔机/宇宙飞船」或手绘细胞，看它们按 3 条生命法则自动繁衍、飞行、碰撞！
        </div>
        <div class="text-xs text-gray-500 flex flex-wrap gap-x-4 gap-y-1">
          <span>{{ isEn ? '① <2 neighbors: dies of underpopulation' : '① 邻居 <2 个：孤单死亡' }}</span>
          <span>{{ isEn ? '② >3 neighbors: dies of overpopulation' : '② 邻居 >3 个：拥挤死亡' }}</span>
          <span>{{ isEn ? '③ Exactly 3 neighbors: new cell born' : '③ 空位恰好 3 邻居：诞生新细胞' }}</span>
          <span class="flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-sm bg-sky-400 inline-block" />{{ isEn ? 'New' : '新生' }}
            <span class="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block" />{{ isEn ? 'Stable' : '稳定' }}
            <span class="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />{{ isEn ? 'Old' : '长寿' }}
          </span>
        </div>
      </div>

      <!-- 投放印章 & 预设奇观 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs text-gray-500">{{ isEn ? 'Click to Place:' : '点击画布投放：' }}</span>
          <el-radio-group v-model="stamp" size="small">
            <el-radio-button label="glider">{{ isEn ? '✈️ Glider' : '✈️ 滑翔机' }}</el-radio-button>
            <el-radio-button label="lwss">{{ isEn ? '🚀 Spaceship' : '🚀 宇宙飞船' }}</el-radio-button>
            <el-radio-button label="blinker">{{ isEn ? '✨ Blinker' : '✨ 闪烁器' }}</el-radio-button>
            <el-radio-button label="pen">{{ isEn ? '✏️ Draw Pen' : '✏️ 手绘画笔' }}</el-radio-button>
          </el-radio-group>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs text-gray-500">{{ isEn ? 'Presets:' : '经典奇观：' }}</span>
          <el-button size="small" @click="loadPattern('gun')">{{ isEn ? 'Glider Gun' : '滑翔机枪' }}</el-button>
          <el-button size="small" @click="loadPattern('pulsar')">{{ isEn ? 'Pulsar' : '脉冲星' }}</el-button>
          <el-button size="small" @click="loadPattern('spaceships')">{{ isEn ? 'Star Fleet' : '星际舰队' }}</el-button>
          <el-button size="small" @click="randomize">{{ isEn ? 'Random' : '随机生态' }}</el-button>
        </div>
      </div>

      <!-- 播放控制 -->
      <div class="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600">
        <div class="flex items-center gap-2">
          <el-button size="small" type="primary" @click="running = !running">{{ running ? (isEn ? '⏸ Pause' : '⏸ 暂停') : (isEn ? '▶ Start' : '▶ 开始演化') }}</el-button>
          <el-button size="small" :disabled="running" @click="step">{{ isEn ? '⏭ Step' : '⏭ 单步' }}</el-button>
          <el-button size="small" type="danger" plain @click="clearAll">{{ isEn ? 'Clear' : '清空' }}</el-button>
          <span class="ml-2 text-emerald-700 font-medium">{{ currentDesc }}</span>
        </div>

        <div class="flex items-center gap-3">
          <el-checkbox v-model="wrapEdges" size="small">{{ isEn ? 'Wrap Edges' : '环绕边界' }}</el-checkbox>
          <span v-if="isEn">Gen <strong>{{ generation }}</strong></span>
          <span v-else>第 <strong>{{ generation }}</strong> 代</span>
          <span>{{ isEn ? 'Alive' : '存活' }} <strong>{{ aliveCount }}</strong></span>
          <el-slider v-model="speedMs" :min="30" :max="280" :step="10" style="width: 85px" @change="restartTimer" />
        </div>
      </div>

      <canvas
        ref="canvasRef"
        :width="COLS * CELL"
        :height="ROWS * CELL"
        class="w-full rounded-xl cursor-crosshair touch-none block border border-slate-700"
        @pointerdown="(e) => { isDrawing = true; applyAt(e, true) }"
        @pointermove="(e) => { if (isDrawing && stamp === 'pen') applyAt(e, false) }"
      />
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn ? 'Invented by John Conway in 1970, the Game of Life is a zero-player cellular automaton where three simple rules give rise to gliders, spaceships, pulsars, and even Turing-complete systems.' : '约翰·康威（John Conway）在 1970 年发明的零玩家元胞自动机：仅凭极简的三条生存法则，就能涌现出滑翔机、宇宙飞船、脉冲星乃至图灵完备的复杂生命系统。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
