<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '夜空烟花模拟器',
})

type ShapeType = 'random' | 'chrysanthemum' | 'heart' | 'ring' | 'double'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  alpha: number
  decay: number
  color: string
  size: number
}

interface Rocket {
  x: number
  y: number
  tx: number
  ty: number
  vx: number
  vy: number
  color: string
  shape: ShapeType
}

const canvasRef = ref<HTMLCanvasElement | null>(null)
const autoShow = ref(true)
const shape = ref<ShapeType>('random')
const launchedCount = ref(0)

const COLORS = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#a855f7', '#fb7185', '#38bdf8', '#fde047', '#34d399']
const rockets: Rocket[] = []
const particles: Particle[] = []
let rafId = 0
let autoTimer: number | null = null

const pickColor = () => COLORS[Math.floor(Math.random() * COLORS.length)]

const explode = (x: number, y: number, baseColor: string, s: ShapeType) => {
  const actual: ShapeType =
    s === 'random' ? (['chrysanthemum', 'heart', 'ring', 'double'][Math.floor(Math.random() * 4)] as ShapeType) : s

  if (actual === 'heart') {
    const count = 72
    for (let i = 0; i < count; i++) {
      const t = (Math.PI * 2 * i) / count
      const hx = 16 * Math.pow(Math.sin(t), 3)
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
      particles.push({
        x,
        y,
        vx: hx * 0.22,
        vy: hy * 0.22,
        alpha: 1,
        decay: 0.013 + Math.random() * 0.008,
        color: '#fb7185',
        size: 2.6,
      })
    }
    return
  }

  if (actual === 'ring') {
    const count = 60
    const speed = 4.2
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        decay: 0.014,
        color: baseColor,
        size: 2.5,
      })
    }
    return
  }

  const count = actual === 'double' ? 110 : 75
  const color2 = pickColor()
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = actual === 'double' && i % 2 === 0 ? 1.8 + Math.random() * 1.5 : 2 + Math.random() * 4.5
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      alpha: 1,
      decay: 0.012 + Math.random() * 0.012,
      color: actual === 'double' && i % 2 === 0 ? color2 : baseColor,
      size: 1.8 + Math.random() * 1.6,
    })
  }
}

const launch = (tx?: number, ty?: number) => {
  const canvas = canvasRef.value
  if (!canvas) return
  const w = canvas.width
  const h = canvas.height
  const targetX = tx ?? w * (0.15 + Math.random() * 0.7)
  const targetY = ty ?? h * (0.15 + Math.random() * 0.4)
  const startX = w * (0.2 + Math.random() * 0.6)
  const steps = 26
  rockets.push({
    x: startX,
    y: h,
    tx: targetX,
    ty: targetY,
    vx: (targetX - startX) / steps,
    vy: (targetY - h) / steps,
    color: pickColor(),
    shape: shape.value,
  })
  launchedCount.value += 1
}

const onCanvasClick = (e: MouseEvent) => {
  const canvas = canvasRef.value
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  const x = ((e.clientX - rect.left) / rect.width) * canvas.width
  const y = ((e.clientY - rect.top) / rect.height) * canvas.height
  launch(x, y)
}

const loop = () => {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // 拖尾夜空背景
  ctx.fillStyle = 'rgba(7, 11, 24, 0.22)'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i]
    r.x += r.vx
    r.y += r.vy
    ctx.beginPath()
    ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
    if (r.y <= r.ty) {
      explode(r.x, r.y, r.color, r.shape)
      rockets.splice(i, 1)
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]
    p.x += p.vx
    p.y += p.vy
    p.vy += 0.055 // 重力
    p.vx *= 0.985
    p.vy *= 0.985
    p.alpha -= p.decay
    if (p.alpha <= 0) {
      particles.splice(i, 1)
      continue
    }
    ctx.globalAlpha = Math.max(0, p.alpha)
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  rafId = requestAnimationFrame(loop)
}

onMounted(() => {
  loop()
  launch()
  autoTimer = window.setInterval(() => {
    if (autoShow.value) launch()
  }, 950)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
  if (autoTimer) window.clearInterval(autoTimer)
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-sm text-gray-500">{{ isEn ? 'Shape:' : '烟花形状：' }}</span>
          <el-radio-group v-model="shape" size="small">
            <el-radio-button label="random">{{ isEn ? 'Random' : '随机' }}</el-radio-button>
            <el-radio-button label="chrysanthemum">{{ isEn ? 'Chrysanthemum' : '菊花' }}</el-radio-button>
            <el-radio-button label="heart">{{ isEn ? 'Heart' : '心形' }}</el-radio-button>
            <el-radio-button label="ring">{{ isEn ? 'Ring' : '光环' }}</el-radio-button>
            <el-radio-button label="double">{{ isEn ? 'Double Burst' : '双层爆裂' }}</el-radio-button>
          </el-radio-group>
        </div>

        <div class="flex items-center gap-3">
          <el-switch v-model="autoShow" :active-text="isEn ? 'Auto Show' : '自动烟花秀'" />
          <el-button size="small" type="primary" @click="launch()">{{ isEn ? 'Launch' : '发射一枚' }}</el-button>
          <span class="text-xs text-gray-500">{{ isEn ? `Launched: ${launchedCount}` : `已放 ${launchedCount} 枚` }}</span>
        </div>
      </div>

      <canvas
        ref="canvasRef"
        width="900"
        height="480"
        class="w-full rounded-2xl bg-[#070b18] cursor-crosshair block"
        @click="onCanvasClick"
      />
      <p class="text-center text-xs text-gray-400">{{ isEn ? 'Click anywhere in the night sky to launch fireworks — click rapidly for a show!' : '点击夜空任意位置发射烟花，支持连续狂点放烟花秀' }}</p>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn
          ? 'Canvas particle-physics fireworks simulator featuring Chrysanthemum, Heart, Ring, and Double Burst shapes, with manual click-to-launch and auto show modes.'
          : 'Canvas 粒子物理夜空烟花模拟器，支持菊花、心形、光环与双层爆裂四种烟花造型，支持手动点击发射与自动烟花秀模式。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
