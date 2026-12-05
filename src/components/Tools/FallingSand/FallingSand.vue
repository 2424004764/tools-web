<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '落沙物理沙盒（Falling Sand）',
})

// 元素类型
const EMPTY = 0
const SAND = 1
const WATER = 2
const WOOD = 3
const FIRE = 4
const ACID = 5
const STONE = 6
const STEAM = 7

const ELEMENTS = computed(() => [
  { id: SAND, name: isEn.value ? 'Sand' : '沙子', color: '#EAB308', desc: isEn.value ? 'Falls and piles up, immune to fire and acid' : '自由下落堆积，不怕火和酸' },
  { id: WATER, name: isEn.value ? 'Water' : '水流', color: '#38BDF8', desc: isEn.value ? 'Flows downward and extinguishes fire' : '向低处流动并灭火' },
  { id: WOOD, name: isEn.value ? 'Wood' : '木头', color: '#92400E', desc: isEn.value ? 'Solid barrier, burns in fire, corrodes in acid' : '固体障碍，遇火燃烧、遇酸腐蚀' },
  { id: FIRE, name: isEn.value ? 'Fire' : '火焰', color: '#F97316', desc: isEn.value ? 'Rises upward, ignites wood only' : '向上跳动，仅点燃木头' },
  { id: ACID, name: isEn.value ? 'Acid' : '酸液', color: '#84CC16', desc: isEn.value ? 'Corrodes wood only, does not melt sand or stone' : '仅腐蚀木头，不融化沙子和岩石' },
  { id: STONE, name: isEn.value ? 'Stone' : '岩石', color: '#64748B', desc: isEn.value ? 'Indestructible solid wall' : '坚固不可破坏墙体' },
  { id: EMPTY, name: isEn.value ? 'Eraser' : '橡皮擦', color: '#1E293B', desc: isEn.value ? 'Erases canvas elements' : '擦除画布元素' },
])

const W = 180
const H = 110

const canvasRef = ref<HTMLCanvasElement | null>(null)
const currentEl = ref(SAND)
const brushSize = ref(4)
const paused = ref(false)
const particleCount = ref(0)

const grid = new Uint8Array(W * H)
const life = new Uint8Array(W * H)
const flowDir = new Int8Array(W * H) // 记录水流方向，避免水面反复左右抖动
const ember = new Uint8Array(W * H) // 表面火焰特效层（点在沙子/岩石上时显示火苗但不破坏原物质）
let isDrawing = false
let rafId = 0

const idx = (x: number, y: number) => y * W + x
const inBounds = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < H

const clearAll = () => {
  grid.fill(EMPTY)
  life.fill(0)
  flowDir.fill(0)
  ember.fill(0)
  particleCount.value = 0
}

const seedDemo = () => {
  clearAll()
  // 画一个木头漏斗 + 沙子 + 岩石底座
  for (let x = 40; x <= 75; x++) {
    const y = Math.floor(35 + (x - 40) * 0.5)
    for (let t = 0; t < 3; t++) grid[idx(x, y + t)] = WOOD
  }
  for (let x = 105; x <= 140; x++) {
    const y = Math.floor(35 + (140 - x) * 0.5)
    for (let t = 0; t < 3; t++) grid[idx(x, y + t)] = WOOD
  }
  for (let y = 10; y < 30; y++) {
    for (let x = 60; x < 120; x++) {
      if (Math.random() < 0.7) grid[idx(x, y)] = SAND
    }
  }
  for (let x = 30; x < 150; x++) {
    for (let y = 95; y < 100; y++) grid[idx(x, y)] = STONE
  }
}

const paintAt = (clientX: number, clientY: number) => {
  const canvas = canvasRef.value
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  const gx = Math.floor(((clientX - rect.left) / rect.width) * W)
  const gy = Math.floor(((clientY - rect.top) / rect.height) * H)
  const r = brushSize.value
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue
      const nx = gx + dx
      const ny = gy + dy
      if (!inBounds(nx, ny)) continue
      const i = idx(nx, ny)
      if (currentEl.value === EMPTY) {
        grid[i] = EMPTY
        life[i] = 0
        flowDir[i] = 0
      } else if (currentEl.value === WOOD || currentEl.value === STONE) {
        // 固体墙体仅覆盖空气或液体，不覆盖已有固体
        if (grid[i] === EMPTY || grid[i] === WATER || grid[i] === FIRE) {
          grid[i] = currentEl.value
          life[i] = 0
        }
      } else {
        // 沙子、水、火、酸仅绘制到空白处，避免直接覆盖抹掉沙子和岩石
        if (grid[i] === EMPTY && Math.random() < 0.65) {
          grid[i] = currentEl.value
          life[i] = currentEl.value === FIRE ? 18 + Math.floor(Math.random() * 20) : 0
          flowDir[i] = Math.random() < 0.5 ? -1 : 1
        } else if (currentEl.value === FIRE && (grid[i] === SAND || grid[i] === STONE) && Math.random() < 0.6) {
          // 火焰点在沙子/岩石上：只叠加表面火苗特效，不破坏沙子和岩石
          ember[i] = 16 + Math.floor(Math.random() * 14)
        } else if (currentEl.value === FIRE && grid[i] === WOOD && Math.random() < 0.35) {
          // 火焰直接点在木头上：点燃木头
          grid[i] = FIRE
          life[i] = 28 + Math.floor(Math.random() * 20)
        } else if (currentEl.value === FIRE && grid[i] === WATER && Math.random() < 0.4) {
          // 持续用火烤水：给水加热蓄温，达到沸点后蒸发为水蒸气
          life[i] = Math.min(255, life[i] + 1)
          if (life[i] >= 12) {
            grid[i] = STEAM
            life[i] = 28 + Math.floor(Math.random() * 22)
          }
        }
      }
    }
  }
}

const step = () => {
  // 更新表面火焰特效层（衰减并在上方空白处冒出火星）
  for (let i = 0; i < W * H; i++) {
    if (ember[i] > 0) {
      ember[i] -= 1
      if (grid[i] === WATER || grid[i] === EMPTY) {
        ember[i] = 0
      } else if (ember[i] > 6 && i >= W && grid[i - W] === EMPTY && Math.random() < 0.25) {
        grid[i - W] = FIRE
        life[i - W] = 10 + Math.floor(Math.random() * 12)
      }
    }
  }

  const updated = new Uint8Array(W * H)
  for (let y = H - 1; y >= 0; y--) {
    const leftToRight = Math.random() < 0.5
    for (let i = 0; i < W; i++) {
      const x = leftToRight ? i : W - 1 - i
      const curIdx = idx(x, y)
      const cell = grid[curIdx]
      if (cell === EMPTY || cell === WOOD || cell === STONE || updated[curIdx]) continue

      if (cell === SAND) {
        const down = idx(x, y + 1)
        if (y + 1 < H && (grid[down] === EMPTY || grid[down] === WATER)) {
          const tmp = grid[down]
          grid[down] = SAND
          grid[curIdx] = tmp
          updated[down] = 1
        } else {
          const dir = Math.random() < 0.5 ? -1 : 1
          for (const d of [dir, -dir]) {
            if (inBounds(x + d, y + 1)) {
              const diag = idx(x + d, y + 1)
              if (grid[diag] === EMPTY || grid[diag] === WATER) {
                const tmp = grid[diag]
                grid[diag] = SAND
                grid[curIdx] = tmp
                updated[diag] = 1
                break
              }
            }
          }
        }
      } else if (cell === WATER || cell === ACID) {
        // 水离开火源后会缓慢自然冷却
        if (cell === WATER && life[curIdx] > 0 && Math.random() < 0.02) {
          life[curIdx] -= 1
        }
        // 酸液仅腐蚀木头，不融化沙子和岩石
        if (cell === ACID) {
          const dirs = [[0, 1], [1, 0], [-1, 0], [0, -1]]
          let corroded = false
          for (const [dx, dy] of dirs) {
            if (!inBounds(x + dx, y + dy)) continue
            const nIdx = idx(x + dx, y + dy)
            if (grid[nIdx] === WOOD && Math.random() < 0.14) {
              grid[nIdx] = EMPTY
              if (Math.random() < 0.5) grid[curIdx] = EMPTY
              corroded = true
              break
            }
          }
          if (corroded) continue
        }

        if (y + 1 < H && grid[idx(x, y + 1)] === EMPTY) {
          const down = idx(x, y + 1)
          grid[down] = cell
          flowDir[down] = flowDir[curIdx]
          grid[curIdx] = EMPTY
          updated[down] = 1
        } else {
          const preferred = flowDir[curIdx] || (Math.random() < 0.5 ? -1 : 1)
          let moved = false
          for (const d of [preferred, -preferred]) {
            if (inBounds(x + d, y + 1) && grid[idx(x + d, y + 1)] === EMPTY) {
              const diag = idx(x + d, y + 1)
              grid[diag] = cell
              flowDir[diag] = d
              grid[curIdx] = EMPTY
              updated[diag] = 1
              moved = true
              break
            }
          }
          if (!moved) {
            const leftEmpty = inBounds(x - 1, y) && grid[idx(x - 1, y)] === EMPTY
            const rightEmpty = inBounds(x + 1, y) && grid[idx(x + 1, y)] === EMPTY
            const hasAbovePressure = y > 0 && (grid[idx(x, y - 1)] === cell || grid[idx(x, y - 1)] === SAND)

            if (hasAbovePressure && (leftEmpty || rightEmpty)) {
              // 有上方水压时向两侧铺平
              const d = preferred === -1 && leftEmpty ? -1 : preferred === 1 && rightEmpty ? 1 : leftEmpty ? -1 : 1
              const side = idx(x + d, y)
              grid[side] = cell
              flowDir[side] = d
              grid[curIdx] = EMPTY
              updated[side] = 1
            } else if (y + 1 < H && (leftEmpty || rightEmpty)) {
              // 沿当前水平面左右各自探测整行，寻找最近的低洼落差，实现真实水平面找平且平后完全静止
              let leftDist = Infinity
              if (leftEmpty) {
                for (let nx = x - 1; nx >= 0; nx--) {
                  const c = grid[idx(nx, y)]
                  if (c !== EMPTY && c !== cell) break
                  if (grid[idx(nx, y + 1)] === EMPTY) {
                    leftDist = x - nx
                    break
                  }
                }
              }
              let rightDist = Infinity
              if (rightEmpty) {
                for (let nx = x + 1; nx < W; nx++) {
                  const c = grid[idx(nx, y)]
                  if (c !== EMPTY && c !== cell) break
                  if (grid[idx(nx, y + 1)] === EMPTY) {
                    rightDist = nx - x
                    break
                  }
                }
              }
              let targetDir = 0
              if (leftDist < rightDist) targetDir = -1
              else if (rightDist < leftDist) targetDir = 1
              else if (leftDist !== Infinity) targetDir = preferred

              if (targetDir !== 0 && grid[idx(x + targetDir, y)] === EMPTY) {
                const side = idx(x + targetDir, y)
                grid[side] = cell
                flowDir[side] = targetDir
                grid[curIdx] = EMPTY
                updated[side] = 1
              }
            }
          }
        }
      } else if (cell === FIRE) {
        if (life[curIdx] <= 1) {
          grid[curIdx] = EMPTY
          continue
        }
        life[curIdx] -= 1
        // 火焰仅点燃木头、遇水熄灭，绝不影响沙子和岩石
        const dirs = [[0, -1], [1, 0], [-1, 0], [0, 1]]
        let extinguished = false
        for (const [dx, dy] of dirs) {
          if (!inBounds(x + dx, y + dy)) continue
          const nIdx = idx(x + dx, y + dy)
          if (grid[nIdx] === WATER) {
            // 水灭火的同时吸收热量，持续受热达到沸点后蒸发成水蒸气
            life[nIdx] = Math.min(255, life[nIdx] + 1)
            if (life[nIdx] >= 10) {
              grid[nIdx] = STEAM
              life[nIdx] = 28 + Math.floor(Math.random() * 22)
              updated[nIdx] = 1
            }
            grid[curIdx] = EMPTY
            extinguished = true
            break
          }
          if (grid[nIdx] === WOOD && Math.random() < 0.08) {
            grid[nIdx] = FIRE
            life[nIdx] = 28 + Math.floor(Math.random() * 20)
            updated[nIdx] = 1
          }
        }
        if (extinguished) continue
        const dx = Math.floor(Math.random() * 3) - 1
        if (inBounds(x + dx, y - 1) && grid[idx(x + dx, y - 1)] === EMPTY) {
          const up = idx(x + dx, y - 1)
          grid[up] = FIRE
          life[up] = life[curIdx]
          grid[curIdx] = EMPTY
          updated[up] = 1
        }
      } else if (cell === STEAM) {
        if (life[curIdx] <= 1 || y === 0) {
          grid[curIdx] = EMPTY
          continue
        }
        life[curIdx] -= 1
        const dx = Math.floor(Math.random() * 3) - 1
        if (inBounds(x + dx, y - 1) && grid[idx(x + dx, y - 1)] === EMPTY) {
          const up = idx(x + dx, y - 1)
          grid[up] = STEAM
          life[up] = life[curIdx]
          grid[curIdx] = EMPTY
          updated[up] = 1
        } else if (inBounds(x + dx, y) && grid[idx(x + dx, y)] === EMPTY) {
          const side = idx(x + dx, y)
          grid[side] = STEAM
          life[side] = life[curIdx]
          grid[curIdx] = EMPTY
          updated[side] = 1
        }
      }
    }
  }
}

const render = () => {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const img = ctx.createImageData(W, H)
  const data = img.data
  let count = 0

  for (let i = 0; i < W * H; i++) {
    const cell = grid[i]
    const p = i * 4
    if (cell === EMPTY) {
      data[p] = 15
      data[p + 1] = 23
      data[p + 2] = 42
      if (ember[i] > 0) {
      // 叠加跳动的橙红火焰光泽
      data[p] = 255
      data[p + 1] = 100 + ((ember[i] * 7) % 110)
      data[p + 2] = 20
    }
    data[p + 3] = 255
      continue
    }
    count++
    if (cell === SAND) {
      data[p] = 234; data[p + 1] = 179; data[p + 2] = 8
    } else if (cell === WATER) {
      data[p] = 56; data[p + 1] = 189; data[p + 2] = 248
    } else if (cell === WOOD) {
      data[p] = 146; data[p + 1] = 64; data[p + 2] = 14
    } else if (cell === FIRE) {
      data[p] = 249; data[p + 1] = 115 + (life[i] % 60); data[p + 2] = 22
    } else if (cell === ACID) {
      data[p] = 132; data[p + 1] = 204; data[p + 2] = 22
    } else if (cell === STONE) {
      data[p] = 100; data[p + 1] = 116; data[p + 2] = 139
    } else if (cell === STEAM) {
      const fade = Math.min(230, 140 + life[i] * 2)
      data[p] = fade; data[p + 1] = fade + 10; data[p + 2] = Math.min(255, fade + 20)
    }
    if (ember[i] > 0) {
      // 叠加跳动的橙红火焰光泽
      data[p] = 255
      data[p + 1] = 100 + ((ember[i] * 7) % 110)
      data[p + 2] = 20
    }
    data[p + 3] = 255
  }

  particleCount.value = count
  ctx.putImageData(img, 0, 0)
}

const loop = () => {
  if (!paused.value) step()
  render()
  rafId = requestAnimationFrame(loop)
}

const onPointerDown = (e: PointerEvent) => {
  isDrawing = true
  paintAt(e.clientX, e.clientY)
}
const onPointerMove = (e: PointerEvent) => {
  if (isDrawing) paintAt(e.clientX, e.clientY)
}
const onPointerUp = () => {
  isDrawing = false
}

onMounted(() => {
  seedDemo()
  loop()
  window.addEventListener('pointerup', onPointerUp)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
  window.removeEventListener('pointerup', onPointerUp)
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white space-y-4">
      <!-- 工具栏 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-2">
          <button
            v-for="el in ELEMENTS"
            :key="el.id"
            type="button"
            class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition"
            :class="currentEl === el.id ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm' : 'border-gray-200 hover:bg-gray-50 text-gray-700'"
            @click="currentEl = el.id"
          >
            <span class="w-3 h-3 rounded-full inline-block" :style="{ backgroundColor: el.color }" />
            {{ el.name }}
          </button>
        </div>

        <div class="flex items-center gap-3">
          <span class="text-xs text-gray-500">{{ isEn ? `Brush ${brushSize}` : `画笔 ${brushSize}` }}</span>
          <el-slider v-model="brushSize" :min="1" :max="10" style="width: 90px" />
          <el-button size="small" @click="paused = !paused">{{ paused ? (isEn ? 'Resume' : '继续') : (isEn ? 'Pause' : '暂停') }}</el-button>
          <el-button size="small" @click="seedDemo">{{ isEn ? 'Reset Demo' : '重置示例' }}</el-button>
          <el-button size="small" type="danger" plain @click="clearAll">{{ isEn ? 'Clear' : '清空' }}</el-button>
        </div>
      </div>

      <!-- 画布 -->
      <div class="flex justify-center">
        <canvas
          ref="canvasRef"
          :width="W"
          :height="H"
          class="w-full max-w-3xl rounded-xl border border-slate-700 cursor-crosshair touch-none"
          :style="{ aspectRatio: `${W} / ${H}`, imageRendering: 'pixelated' }"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
        />
      </div>

      <div class="flex items-center justify-between text-xs text-gray-500">
        <span>{{ isEn ? `Particles: ${particleCount}` : `当前粒子数：${particleCount}` }}</span>
        <span>{{ isEn ? 'Rules: Fire only ignites wood, water extinguishes fire, acid only corrodes wood; sand and stone are fire & acid proof' : '规则：火仅点燃木头、水可灭火、酸液仅腐蚀木头，沙子与岩石耐火耐酸' }}</span>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn
          ? 'A 2D cellular-automaton falling sand physics sandbox supporting sand, water, wood, fire, acid, and stone with interactive physics, running 100% locally on Canvas.'
          : '基于元胞自动机的 2D 落沙物理沙盒，支持沙子、水流、木头、火焰、酸液、岩石等元素自由绘制与物理交互，纯 Canvas 本地运算。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
