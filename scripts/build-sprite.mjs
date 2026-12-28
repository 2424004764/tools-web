/**
 * 构建脚本：把 public/images/logo/ 下所有工具 logo 合并成单张透明 WebP 精灵图
 * 用法：node scripts/build-sprite.mjs
 * 产物：
 *   - public/sprites/tools.webp           (透明 WebP)
 *   - src/components/Tools/sprite-coords.json  (tool.id → { x, y, w, h })
 */

import sharp from 'sharp'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

// === 精灵图参数 ===
const CELL = 80        // 每个 logo 实际像素（Retina @2x 下显示 40×40）
const PAD = 4          // 格子间透明 padding（避免边缘抗锯齿渗色）
const STRIDE = CELL + PAD  // 84
const COLS = 8         // 列数
const SVG_DENSITY = 300 // SVG 栅格化 DPI，越大越清晰但越慢

const SPRITE_OUT = path.join(ROOT, 'src/assets/sprites/tools.webp')
const COORDS_OUT = path.join(ROOT, 'src/components/Tools/sprite-coords.json')
const TOOLS_TS = path.join(ROOT, 'src/components/Tools/tools.ts')
const LOGO_DIR = path.join(ROOT, 'public/images/logo')
// hash 缓存：内容没变时跳过 sharp 全量重绘（deploy 链每次都会跑 sprite:build）
const HASH_CACHE = path.join(ROOT, 'node_modules/.cache/tools-sprite.hash')

// 计算 logo 目录的内容指纹（精灵图来源就是目录本身）
async function computeFingerprint() {
  const hash = crypto.createHash('sha256')
  const files = (await fs.readdir(LOGO_DIR)).sort()
  for (const name of files) {
    const buf = await fs.readFile(path.join(LOGO_DIR, name))
    hash.update(name).update(buf)
  }
  return hash.digest('hex')
}

/** 指纹未变且产物齐全时返回 true（跳过重绘） */
async function shouldSkip(fingerprint) {
  if (process.env.FORCE_SPRITE === '1') return false
  try {
    const [cached, png, coords] = await Promise.all([
      fs.readFile(HASH_CACHE, 'utf8'),
      fs.stat(SPRITE_OUT),
      fs.stat(COORDS_OUT),
    ])
    return cached.trim() === fingerprint && !!png && !!coords
  } catch {
    return false
  }
}

async function parseTools() {
  // 直接扫描 logo 目录：首页工具卡片用的是数据库 tool_features.logo（ migrations 与
  // tools.ts 各自维护、常常不一致——大量工具在 tools.ts 里 logo 为空串导致漏进精灵图，
  // 前端只能逐个回退请求原图）。目录全量入图代价极小（palette PNG 每格可忽略），
  // 坐标按 '/images/logo/<文件名>' 全量覆盖，数据库指向任何存在的文件都能命中。
  let files
  try {
    files = await fs.readdir(LOGO_DIR)
  } catch {
    console.warn(`[sprite] logo 目录不存在: ${LOGO_DIR}`)
    return []
  }
  return files
    .filter((name) => /\.(png|jpe?g|svg|webp)$/i.test(name))
    .sort()
    .map((name) => ({ id: name, logo: `/images/logo/${name}` }))
}

async function loadCell(logoUrl) {
  const filePath = path.join(ROOT, 'public' + logoUrl)
  const ext = path.extname(filePath).toLowerCase()
  const pipeline = ext === '.svg'
    ? sharp(filePath, { density: SVG_DENSITY, failOn: 'none' })
    : sharp(filePath, { failOn: 'none' })
  // 先读 metadata：channels=3 (RGB) 表示没有 alpha，渲染到 sprite 会铺满整格
  // （缩到 80×80 后整格都被原图背景色填满，跟其他透明背景 logo 视觉不一致）
  const meta = await pipeline.metadata()
  if (ext !== '.svg' && meta.channels === 3) {
    console.warn(`[sprite] ⚠ ${logoUrl} 没有 alpha 通道（${meta.channels}ch, ${meta.width}×${meta.height}）。缩到 sprite 后会铺满整格，请导出为带透明的 PNG。`)
  }
  return await pipeline
    .resize(CELL, CELL, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
}

async function main() {
  const fingerprint = await computeFingerprint()
  if (await shouldSkip(fingerprint)) {
    console.log('[sprite] logo 与 tools.ts 未变化，跳过重绘（FORCE_SPRITE=1 可强制）')
    return
  }

  console.log('[sprite] 扫描 logo 目录 …')
  const entries = await parseTools()
  console.log(`[sprite] 解析到 ${entries.length} 个工具条目`)

  // 按 logo URL 去重（保留首次出现顺序），并构建 id → cell 映射
  const logoOrder = []                        // cell index → logo URL
  const logoToCell = new Map()                // logo URL → cell index
  const idToCell = new Map()                  // tool id → cell index
  for (const e of entries) {
    if (!logoToCell.has(e.logo)) {
      logoToCell.set(e.logo, logoOrder.length)
      logoOrder.push(e.logo)
    }
    idToCell.set(e.id, logoToCell.get(e.logo))
  }
  console.log(`[sprite] 唯一 logo: ${logoOrder.length}`)

  // 并行处理每个唯一 logo → 80×80 RGBA buffer
  console.log('[sprite] 处理 logo（并行）…')
  const results = await Promise.allSettled(logoOrder.map(loadCell))
  const cells = []
  let failed = 0
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') {
      cells.push(r.value)
    } else {
      failed++
      console.warn(`[sprite]   ✗ ${logoOrder[i]}: ${r.reason?.message || r.reason}`)
      cells.push(null)
    }
  })
  console.log(`[sprite] 成功 ${cells.length - failed}，失败 ${failed}`)

  // 过滤失败的 logo —— 重算 cell index（只保留成功的）
  const remap = new Map()  // old cell index → new cell index
  const successfulLogos = []
  cells.forEach((c, i) => {
    if (c) {
      remap.set(i, successfulLogos.length)
      successfulLogos.push(logoOrder[i])
    }
  })

  // 拼图
  const total = successfulLogos.length
  const rows = Math.max(1, Math.ceil(total / COLS))
  const W = COLS * STRIDE
  const H = rows * STRIDE
  console.log(`[sprite] 画布: ${W}×${H}（${rows} 行）`)

  const composites = successfulLogos.map((_, newIdx) => {
    const oldIdx = cells.findIndex((c, i) => c && logoOrder[i] === successfulLogos[newIdx])
    const cell = cells[oldIdx]
    const col = newIdx % COLS
    const row = Math.floor(newIdx / COLS)
    return {
      input: cell.data,
      raw: { width: cell.info.width, height: cell.info.height, channels: cell.info.channels },
      left: col * STRIDE,
      top: row * STRIDE,
    }
  })

  await fs.mkdir(path.dirname(SPRITE_OUT), { recursive: true })
  const indexed = await sharp({
    create: {
      width: W,
      height: H,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    // palette 量化：工具 logo 是扁平色块小图，调色板模式体积只有全色 RGBA 的 1/3~1/6
    // （实测 545KB → ~100KB），首页/分类页首屏直接省下这笔流量；坐标 JSON 不受影响
    .png({ palette: true, quality: 90 })
    .toBuffer()
  await sharp(indexed).webp({ lossless: true, effort: 6 })
    .toFile(SPRITE_OUT)

  // 写坐标 JSON —— key 用 logo URL（唯一），不依赖 tools.ts 里质量堪忧的 id
  const coords = {}
  for (const logo of successfulLogos) {
    const newIdx = successfulLogos.indexOf(logo)
    const col = newIdx % COLS
    const row = Math.floor(newIdx / COLS)
    coords[logo] = {
      x: col * STRIDE,
      y: row * STRIDE,
      w: CELL,
      h: CELL,
    }
  }

  await fs.mkdir(path.dirname(COORDS_OUT), { recursive: true })
  await fs.writeFile(COORDS_OUT, JSON.stringify(coords, null, 2) + '\n')

  const stat = await fs.stat(SPRITE_OUT)
  await fs.mkdir(path.dirname(HASH_CACHE), { recursive: true })
  await fs.writeFile(HASH_CACHE, fingerprint)
  console.log(`[sprite] ✓ ${SPRITE_OUT} (${(stat.size / 1024).toFixed(1)} KB, ${W}×${H})`)
  console.log(`[sprite] ✓ ${COORDS_OUT} (${Object.keys(coords).length} 个 logo)`)

  if (failed / logoOrder.length > 0.05) {
    console.error(`[sprite] 失败率 ${(failed / logoOrder.length * 100).toFixed(1)}% 超过 5% 阈值`)
    process.exit(1)
  }
}

main().catch((err) => {
  console.error('[sprite] FAILED:', err)
  process.exit(1)
})