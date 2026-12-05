<script setup lang="ts">
import { ref, reactive, computed, watch, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import DownloadIcon from '~icons/ep/download'
import DeleteIcon from '~icons/ep/delete'
import PlusIcon from '~icons/ep/plus'
import RefreshIcon from '~icons/ep/refresh'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import JSZip from 'jszip'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const info = reactive({ title: '图片拼图' })

// 槽位定义：每个槽位对应模板布局中的一个区域
interface Slot {
  id: string
  col: number
  row: number
  colSpan: number
  rowSpan: number
}

interface CardElement {
  /** 引用 slots 中的 slot id */
  slotId: string
  /** 画布 X 位置百分比 0-100（元素中心点 x） */
  x: number
  /** 画布 Y 位置百分比 0-100（元素中心点 y） */
  y: number
  /** 元素宽度百分比 0-100 */
  width: number
  /** 元素高度百分比 0-100 */
  height: number
  /** 旋转角度（度） */
  rotation?: number
  /** 层级，数字越大越上层 */
  zIndex?: number
  /** 边框宽度（px），用于模拟拍立得白边 */
  borderWidth?: number
  /** 边框颜色 */
  borderColor?: string
  /** 是否显示阴影 */
  shadow?: boolean
  /** 从原图裁切的源区域百分比：sx/sy/sw/sh 均为 0-100（不指定则 cover 完整图） */
  crop?: { sx: number; sy: number; sw: number; sh: number }
}

interface Template {
  key: string
  /** 模板类型：grid 网格（默认） / collage 卡片拼贴 */
  type?: 'grid' | 'collage'
  /** 画布列数 */
  gridCols: number
  /** 画布行数 */
  gridRows: number
  /** 自定义行比例（如 '4fr 6fr'），空则使用 repeat(N, 1fr) */
  rowRatio?: string
  /** 自定义列比例（如 '4fr 6fr'），空则使用 repeat(N, 1fr) */
  colRatio?: string
  /** 槽位列表（grid 用 col/row 排布；collage 仍用于上传区，slotId 与 elements 对应） */
  slots: Slot[]
  /** collage 模板专用：卡片元素列表 */
  elements?: CardElement[]
  /** 模板图片形状；未指定时为矩形 */
  shape?: 'rectangle' | 'circle'
  /** 聊天头像模板：绘制左右聊天气泡 */
  chat?: boolean
  /** 自由拼贴模板：空画布，图片数量不限，自由拖动/旋转/缩放/调层级 */
  free?: boolean
}

// ========== 模板生成器 ==========
// 用辅助函数批量生成各槽位数下的多种布局
const buildTemplates = (): Template[] => {
  const result: Template[] = []
  let idCounter = 0
  const s = (col: number, row: number, colSpan = 1, rowSpan = 1): Slot => ({
    id: `s${++idCounter}`, col, row, colSpan, rowSpan,
  })
  const t = (key: string, cols: number, rows: number, slots: Slot[], rowRatio?: string, colRatio?: string): Template => ({
    key, gridCols: cols, gridRows: rows, slots, rowRatio, colRatio,
  })

  // === 2 槽位 ===
  idCounter = 0
  result.push(
    t('split-h', 2, 1, [s(0, 0), s(1, 0)]),
    t('split-v', 1, 2, [s(0, 0), s(0, 1)]),
  )

  // === 3 槽位（10 种）===
  idCounter = 0
  result.push(
    t('three-strip-v', 1, 3, [s(0, 0), s(0, 1), s(0, 2)]),
    t('three-strip-h', 3, 1, [s(0, 0), s(1, 0), s(2, 0)]),
    t('three-2top-1bot', 2, 2, [s(0, 0), s(1, 0), s(0, 1, 2, 1)]),
    t('three-1top-2bot', 2, 2, [s(0, 0, 2, 1), s(0, 1), s(1, 1)]),
    t('three-large-left', 2, 2, [s(0, 0, 1, 2), s(1, 0), s(1, 1)]),
    t('three-large-right', 2, 2, [s(0, 0), s(0, 1), s(1, 0, 1, 2)]),
    t('three-ratio-46', 2, 2, [s(0, 0, 2, 1), s(0, 1), s(1, 1)], '4fr 6fr'),
    t('three-ratio-46-left', 2, 2, [s(0, 0, 1, 2), s(1, 0), s(1, 1)], undefined, '6fr 4fr'),
    t('three-ratio-46-right', 2, 2, [s(0, 0), s(0, 1), s(1, 0, 1, 2)], undefined, '4fr 6fr'),
    t('three-ratio-64', 2, 2, [s(0, 0), s(1, 0), s(0, 1, 2, 1)], '6fr 4fr'),
  )

  // === 4 槽位（11 种）===
  idCounter = 0
  result.push(
    // 等分网格
    t('four-grid-2x2', 2, 2, [s(0, 0), s(1, 0), s(0, 1), s(1, 1)]),
    t('four-strip-h', 4, 1, [s(0, 0), s(1, 0), s(2, 0), s(3, 0)]),
    t('four-strip-v', 1, 4, [s(0, 0), s(0, 1), s(0, 2), s(0, 3)]),
    // 3×2 / 2×3 等分网格
    t('four-3x2', 3, 2, [s(0, 0), s(1, 0), s(2, 0), s(0, 1), s(1, 1), s(2, 1)]),
    t('four-2x3', 2, 3, [s(0, 0), s(1, 0), s(0, 1), s(1, 1), s(0, 2), s(1, 2)]),
    // 1 大 + 3 小（2×3 / 3×2 网格）
    t('four-big-left-3right', 2, 3, [s(0, 0, 1, 3), s(1, 0), s(1, 1), s(1, 2)]),
    t('four-big-right-3left', 2, 3, [s(0, 0), s(0, 1), s(0, 2), s(1, 0, 1, 3)]),
    t('four-big-top-3bot', 3, 2, [s(0, 0, 3, 1), s(0, 1), s(1, 1), s(2, 1)]),
    t('four-3top-big-bot', 3, 2, [s(0, 0), s(1, 0), s(2, 0), s(0, 1, 3, 1)]),
  )

  // === 5 槽位（18 种）===
  idCounter = 0
  result.push(
    // 等分条
    t('five-strip-h', 5, 1, [s(0, 0), s(1, 0), s(2, 0), s(3, 0), s(4, 0)]),
    t('five-strip-v', 1, 5, [s(0, 0), s(0, 1), s(0, 2), s(0, 3), s(0, 4)]),
    // 5×1 / 1×5 已含，上面再加
    // 电影海报（保留）
    t('five-poster', 4, 4, [s(0, 0, 2, 4), s(2, 0, 2, 2), s(2, 2, 1, 2), s(3, 2), s(3, 3)]),
    // 1 大 + 4 小（横版）
    t('five-big-top-4bot', 4, 2, [s(0, 0, 4, 1), s(0, 1), s(1, 1), s(2, 1), s(3, 1)]),
    t('five-4top-big-bot', 4, 2, [s(0, 0), s(1, 0), s(2, 0), s(3, 0), s(0, 1, 4, 1)]),
    // 1 大 + 4 小（竖版）
    t('five-big-left-4right', 2, 4, [s(0, 0, 1, 4), s(1, 0), s(1, 1), s(1, 2), s(1, 3)]),
    t('five-4left-big-right', 2, 4, [s(0, 0), s(0, 1), s(0, 2), s(0, 3), s(1, 0, 1, 4)]),
    // 1 大 + 4 小（2×3）
    t('five-big-tl-2x3', 2, 3, [s(0, 0, 1, 2), s(1, 0), s(1, 1), s(0, 2), s(1, 2)]),
    t('five-big-tr-2x3', 2, 3, [s(0, 0), s(1, 0, 1, 2), s(0, 1), s(0, 2), s(1, 2)]),
  )

  // === 6 槽位（18 种）===
  idCounter = 0
  result.push(
    // 等分网格
    t('six-grid-3x2', 3, 2, Array.from({ length: 6 }, (_, i) => s(i % 3, Math.floor(i / 3)))),
    t('six-grid-2x3', 2, 3, Array.from({ length: 6 }, (_, i) => s(i % 2, Math.floor(i / 2)))),
    t('six-strip-h', 6, 1, Array.from({ length: 6 }, (_, i) => s(i, 0))),
    t('six-strip-v', 1, 6, Array.from({ length: 6 }, (_, i) => s(0, i))),
    // 1 大 + 5 小
    t('six-1big-5small-3x2', 3, 2, [s(0, 0, 1, 2), s(1, 0), s(2, 0), s(1, 1), s(2, 1)]),
    // 实际是5格，调整为6格（加1）
    t('six-1big-5small-tl', 3, 3, [s(0, 0, 2, 2), s(2, 0), s(2, 1), s(0, 2), s(1, 2), s(2, 2)]),
    // 1×6 / 6×1 变体（带分组）
    t('six-3x2-asym-1', 3, 2, [s(0, 0, 2, 1), s(2, 0), s(0, 1), s(1, 1), s(2, 1)]),
    t('six-3x2-asym-2', 3, 2, [s(0, 0), s(1, 0, 2, 1), s(0, 1), s(1, 1), s(2, 1)]),
  )

  // === 7 槽位（15 种）===
  idCounter = 0
  result.push(
    // 等分条
    t('seven-strip-h', 7, 1, Array.from({ length: 7 }, (_, i) => s(i, 0))),
    t('seven-strip-v', 1, 7, Array.from({ length: 7 }, (_, i) => s(0, i))),
    // 1 大 1×3 + 4 小
    t('seven-big-top-1x3-4bot', 3, 3, [s(0, 0, 3, 1), s(0, 1), s(1, 1), s(2, 1), s(0, 2), s(1, 2), s(2, 2)]),
    // 2 大 + 5 小
    t('seven-2big-tl-5small', 3, 3, [s(0, 0, 1, 2), s(1, 0, 1, 2), s(2, 0), s(2, 1), s(0, 2), s(1, 2), s(2, 2)]),
    // 1×4 大 + 3 小（实际是7格，大图占4格 + 3小格 = 7）
    t('seven-big-1x4-3small', 4, 2, [s(0, 0, 4, 1), s(0, 1), s(1, 1), s(2, 1), s(3, 1)]),
  )

  // === 8 槽位（15 种）===
  idCounter = 0
  result.push(
    // 等分网格
    t('eight-grid-4x2', 4, 2, Array.from({ length: 8 }, (_, i) => s(i % 4, Math.floor(i / 4)))),
    t('eight-grid-2x4', 2, 4, Array.from({ length: 8 }, (_, i) => s(i % 2, Math.floor(i / 2)))),
    t('eight-strip-h', 8, 1, Array.from({ length: 8 }, (_, i) => s(i, 0))),
    t('eight-strip-v', 1, 8, Array.from({ length: 8 }, (_, i) => s(0, i))),
    // 1 大 1×4 + 4 小
    t('eight-big-1x4-4bot', 4, 2, [s(0, 0, 4, 1), s(0, 1), s(1, 1), s(2, 1), s(3, 1)]),
    t('eight-4top-big-bot', 4, 2, [s(0, 0), s(1, 0), s(2, 0), s(3, 0), s(0, 1, 4, 1)]),
    // 大图 + 4×2 错位
    t('eight-poster-left', 4, 4, [s(0, 0, 2, 4), s(2, 0), s(3, 0), s(2, 1), s(3, 1), s(2, 2, 2, 1), s(2, 3), s(3, 3)]),
    // 1 大 1×2 + 6 小（竖版）
    t('eight-1big-1x2-6small', 4, 2, [s(0, 0, 1, 2), s(1, 0), s(2, 0), s(3, 0), s(1, 1), s(2, 1), s(3, 1)]),
    // 大图 + 6 小（横版）
    t('eight-big-left-6right', 3, 3, [s(0, 0, 1, 3), s(1, 0), s(2, 0), s(1, 1), s(2, 1), s(1, 2), s(2, 2)]),
  )

  // === 9 槽位（12 种）===
  idCounter = 0
  result.push(
    t('nine-grid-3x3', 3, 3, Array.from({ length: 9 }, (_, i) => s(i % 3, Math.floor(i / 3)))),
    // 大图 + 8 小（横版）
    t('nine-big-left-8right', 3, 3, [s(0, 0, 1, 3), s(1, 0), s(2, 0), s(1, 1), s(2, 1), s(1, 2), s(2, 2)]),
    // 大图 + 8 小（竖版）
    t('nine-big-top-8bot', 3, 3, [s(0, 0, 3, 1), s(0, 1), s(1, 1), s(2, 1), s(0, 2), s(1, 2), s(2, 2)]),
    // 大图 + 8 小（错位）
    t('nine-poster-style', 3, 4, [s(0, 0, 1, 4), s(1, 0), s(2, 0), s(1, 1, 2, 1), s(1, 2), s(2, 2), s(1, 3, 2, 1)]),
    // 朋友圈九图 + 大图
    t('nine-big-tl-8small', 3, 4, [s(0, 0, 2, 2), s(2, 0), s(0, 1), s(1, 1), s(2, 1), s(0, 2), s(1, 2), s(2, 2), s(0, 3, 3, 1)]),
    // 大图右上 + 8 小
    t('nine-big-tr-8small', 3, 4, [s(0, 0), s(1, 0, 2, 2), s(0, 1), s(0, 2), s(1, 2), s(2, 2), s(0, 3, 3, 1)]),
  )

  // === 10 槽位（9 种）===
  idCounter = 0
  result.push(
    t('ten-strip-h', 10, 1, Array.from({ length: 10 }, (_, i) => s(i, 0))),
    t('ten-strip-v', 1, 10, Array.from({ length: 10 }, (_, i) => s(0, i))),
    t('ten-grid-5x2', 5, 2, Array.from({ length: 10 }, (_, i) => s(i % 5, Math.floor(i / 5)))),
    t('ten-grid-2x5', 2, 5, Array.from({ length: 10 }, (_, i) => s(i % 2, Math.floor(i / 2)))),
    // 朋友圈 3+3+3+1
    t('ten-wechat', 3, 4, [s(0, 0), s(1, 0), s(2, 0), s(0, 1), s(1, 1), s(2, 1), s(0, 2), s(1, 2), s(2, 2), s(0, 3, 3, 1)]),
  )

  // === 11 槽位（6 种）===
  idCounter = 0
  result.push(
    t('eleven-strip-h', 11, 1, Array.from({ length: 11 }, (_, i) => s(i, 0))),
    t('eleven-big-top-10bot', 4, 3, [s(0, 0, 4, 1), s(0, 1), s(1, 1), s(2, 1), s(3, 1), s(0, 2), s(1, 2), s(2, 2), s(3, 2)]),
  )

  // === 12 槽位（6 种）===
  idCounter = 0
  result.push(
    t('twelve-grid-4x3', 4, 3, Array.from({ length: 12 }, (_, i) => s(i % 4, Math.floor(i / 4)))),
    t('twelve-grid-3x4', 3, 4, Array.from({ length: 12 }, (_, i) => s(i % 3, Math.floor(i / 3)))),
    t('twelve-strip-h', 12, 1, Array.from({ length: 12 }, (_, i) => s(i, 0))),
    t('twelve-grid-6x2', 6, 2, Array.from({ length: 12 }, (_, i) => s(i % 6, Math.floor(i / 6)))),
    t('twelve-grid-2x6', 2, 6, Array.from({ length: 12 }, (_, i) => s(i % 2, Math.floor(i / 2)))),
  )

  // === 13 槽位（5 种）===
  idCounter = 0
  result.push(
    // 等分条
    t('thirteen-strip-h', 13, 1, Array.from({ length: 13 }, (_, i) => s(i, 0))),
    t('thirteen-strip-v', 1, 13, Array.from({ length: 13 }, (_, i) => s(0, i))),
    // 大图 2×2 + 12 小（4×4 网格）
    t('thirteen-big-tl-12small', 4, 4, [
      s(0, 0, 2, 2),
      s(2, 0), s(3, 0),
      s(2, 1), s(3, 1),
      s(0, 2), s(1, 2), s(2, 2), s(3, 2),
      s(0, 3), s(1, 3), s(2, 3), s(3, 3),
    ]),
  )

  // === 14 槽位（5 种）===
  idCounter = 0
  result.push(
    // 等分条
    t('fourteen-strip-h', 14, 1, Array.from({ length: 14 }, (_, i) => s(i, 0))),
    t('fourteen-strip-v', 1, 14, Array.from({ length: 14 }, (_, i) => s(0, i))),
    // 等分网格
    t('fourteen-grid-7x2', 7, 2, Array.from({ length: 14 }, (_, i) => s(i % 7, Math.floor(i / 7)))),
    t('fourteen-grid-2x7', 2, 7, Array.from({ length: 14 }, (_, i) => s(i % 2, Math.floor(i / 2)))),
  )

  // === 15 槽位（5 种）===
  idCounter = 0
  result.push(
    // 等分条
    t('fifteen-strip-h', 15, 1, Array.from({ length: 15 }, (_, i) => s(i, 0))),
    t('fifteen-strip-v', 1, 15, Array.from({ length: 15 }, (_, i) => s(0, i))),
    // 等分网格
    t('fifteen-grid-5x3', 5, 3, Array.from({ length: 15 }, (_, i) => s(i % 5, Math.floor(i / 5)))),
    t('fifteen-grid-3x5', 3, 5, Array.from({ length: 15 }, (_, i) => s(i % 3, Math.floor(i / 3)))),
  )

  // === 16 槽位 ===
  idCounter = 0
  result.push(
    t('sixteen-grid-4x4', 4, 4, Array.from({ length: 16 }, (_, i) => s(i % 4, Math.floor(i / 4)))),
  )

  // === 拼贴卡片（旋转/叠加/边框/阴影）===
  idCounter = 0
  result.push(
    // 自由拼贴：空画布入口，图片数量不限，上传后自由拖动/旋转/缩放
    {
      key: 'collage-free',
      type: 'collage',
      free: true,
      gridCols: 1,
      gridRows: 1,
      slots: [],
      elements: [],
    },
    // 2 张卡片对角叠加（左上 + 右下，重心居中）
    {
      key: 'collage-2-overlap',
      type: 'collage',
      gridCols: 2,
      gridRows: 1,
      slots: [s(0, 0), s(1, 0)],
      elements: [
        { slotId: 's1', x: 30, y: 30, width: 44, height: 50, rotation: -5, zIndex: 1, borderWidth: 14, borderColor: '#ffffff', shadow: true },
        { slotId: 's2', x: 70, y: 70, width: 44, height: 50, rotation: 6, zIndex: 2, borderWidth: 14, borderColor: '#ffffff', shadow: true },
      ],
    },
    // 3 张卡片对角线错落（左上、中、右下，重心居中）
    {
      key: 'collage-3-staggered',
      type: 'collage',
      gridCols: 3,
      gridRows: 1,
      slots: [s(0, 0), s(1, 0), s(2, 0)],
      elements: [
        { slotId: 's1', x: 25, y: 25, width: 34, height: 42, rotation: -8, zIndex: 1, borderWidth: 12, borderColor: '#ffffff', shadow: true },
        { slotId: 's2', x: 50, y: 50, width: 34, height: 42, rotation: 4, zIndex: 2, borderWidth: 12, borderColor: '#ffffff', shadow: true },
        { slotId: 's3', x: 75, y: 75, width: 34, height: 42, rotation: -3, zIndex: 3, borderWidth: 12, borderColor: '#ffffff', shadow: true },
      ],
    },
    // === 参考图风格：3 张图错位叠加（顶部/中央/底部，重心居中） ===
    {
      key: 'collage-3-cascade',
      type: 'collage',
      gridCols: 3,
      gridRows: 3,
      slots: [s(0, 0), s(1, 0), s(2, 0)],
      elements: [
        // 顶部窄条：水平居中 (50, 18)，宽 56%
        { slotId: 's1', x: 50, y: 18, width: 56, height: 20, rotation: -3, zIndex: 1, shadow: true, borderWidth: 8, borderColor: '#ffffff' },
        // 中央大图：水平居中 (50, 52)，宽 50%
        { slotId: 's2', x: 50, y: 52, width: 50, height: 50, rotation: 2, zIndex: 2, shadow: true, borderWidth: 10, borderColor: '#ffffff' },
        // 底部窄条：水平居中 (50, 82)，宽 56%
        { slotId: 's3', x: 50, y: 82, width: 56, height: 20, rotation: 4, zIndex: 3, shadow: true, borderWidth: 8, borderColor: '#ffffff' },
      ],
    },
    // 4 张卡片对称四宫格（重心居中）
    {
      key: 'collage-4-waterfall',
      type: 'collage',
      gridCols: 4,
      gridRows: 4,
      slots: [s(0, 0), s(1, 0), s(2, 0), s(3, 0)],
      elements: [
        { slotId: 's1', x: 28, y: 28, width: 40, height: 36, rotation: -6, zIndex: 1, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        { slotId: 's2', x: 72, y: 28, width: 40, height: 36, rotation: 6, zIndex: 2, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        { slotId: 's3', x: 28, y: 72, width: 40, height: 36, rotation: 6, zIndex: 3, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        { slotId: 's4', x: 72, y: 72, width: 40, height: 36, rotation: -6, zIndex: 4, borderWidth: 10, borderColor: '#ffffff', shadow: true },
      ],
    },
    // 2 张竖图对称倾斜（左/右，垂直居中）
    {
      key: 'collage-2-tilt',
      type: 'collage',
      gridCols: 2,
      gridRows: 1,
      slots: [s(0, 0), s(1, 0)],
      elements: [
        { slotId: 's1', x: 32, y: 50, width: 38, height: 60, rotation: -8, zIndex: 1, borderWidth: 12, borderColor: '#ffffff', shadow: true },
        { slotId: 's2', x: 68, y: 50, width: 38, height: 60, rotation: 8, zIndex: 2, borderWidth: 12, borderColor: '#ffffff', shadow: true },
      ],
    },
    // === 新增模板 ===
    // 杂志风：1 大图 + 3 张小图环绕（中间大、四周小）
    {
      key: 'collage-magazine-4',
      type: 'collage',
      gridCols: 4,
      gridRows: 4,
      slots: [s(0, 0), s(1, 0), s(2, 0), s(3, 0)],
      elements: [
        // 中间大图（覆盖中心区域）
        { slotId: 's1', x: 50, y: 52, width: 50, height: 50, rotation: 0, zIndex: 2, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        // 左上小图
        { slotId: 's2', x: 22, y: 22, width: 28, height: 28, rotation: -6, zIndex: 1, borderWidth: 8, borderColor: '#ffffff', shadow: true },
        // 右上小图
        { slotId: 's3', x: 78, y: 22, width: 28, height: 28, rotation: 7, zIndex: 1, borderWidth: 8, borderColor: '#ffffff', shadow: true },
        // 左下小图
        { slotId: 's4', x: 22, y: 82, width: 28, height: 28, rotation: 5, zIndex: 1, borderWidth: 8, borderColor: '#ffffff', shadow: true },
      ],
    },
    // L 形：左上 1 大 + 右下堆叠 2 张
    {
      key: 'collage-l-shape',
      type: 'collage',
      gridCols: 3,
      gridRows: 3,
      slots: [s(0, 0), s(1, 0), s(2, 0)],
      elements: [
        // 左上大图（占左上 60%）
        { slotId: 's1', x: 32, y: 32, width: 50, height: 50, rotation: -3, zIndex: 1, borderWidth: 12, borderColor: '#ffffff', shadow: true },
        // 右下小图 1
        { slotId: 's2', x: 70, y: 58, width: 32, height: 32, rotation: 6, zIndex: 2, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        // 右下小图 2（叠在前一个上）
        { slotId: 's3', x: 78, y: 78, width: 32, height: 32, rotation: -4, zIndex: 3, borderWidth: 10, borderColor: '#ffffff', shadow: true },
      ],
    },
    // 三角堆叠：3 张卡片呈三角形分布
    {
      key: 'collage-triangle',
      type: 'collage',
      gridCols: 3,
      gridRows: 3,
      slots: [s(0, 0), s(1, 0), s(2, 0)],
      elements: [
        // 顶部一张
        { slotId: 's1', x: 50, y: 25, width: 40, height: 36, rotation: 0, zIndex: 1, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        // 左下一张
        { slotId: 's2', x: 30, y: 72, width: 40, height: 40, rotation: 5, zIndex: 2, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        // 右下一张
        { slotId: 's3', x: 70, y: 72, width: 40, height: 40, rotation: -5, zIndex: 3, borderWidth: 10, borderColor: '#ffffff', shadow: true },
      ],
    },
    // 横长条 + 2 张竖图（海报风）
    {
      key: 'collage-poster-3',
      type: 'collage',
      gridCols: 3,
      gridRows: 3,
      slots: [s(0, 0), s(1, 0), s(2, 0)],
      elements: [
        // 左侧大竖图（占左半边）
        { slotId: 's1', x: 28, y: 50, width: 40, height: 70, rotation: -2, zIndex: 1, borderWidth: 12, borderColor: '#ffffff', shadow: true },
        // 右上横长条
        { slotId: 's2', x: 72, y: 28, width: 42, height: 24, rotation: 3, zIndex: 2, borderWidth: 8, borderColor: '#ffffff', shadow: true },
        // 右下横长条
        { slotId: 's3', x: 72, y: 72, width: 42, height: 24, rotation: -3, zIndex: 3, borderWidth: 8, borderColor: '#ffffff', shadow: true },
      ],
    },
    // 5 张卡片散布：左上 + 中上 + 右上 + 左下 + 右下
    {
      key: 'collage-5-scatter',
      type: 'collage',
      gridCols: 5,
      gridRows: 5,
      slots: [s(0, 0), s(1, 0), s(2, 0), s(3, 0), s(4, 0)],
      elements: [
        { slotId: 's1', x: 22, y: 22, width: 30, height: 30, rotation: -8, zIndex: 1, borderWidth: 8, borderColor: '#ffffff', shadow: true },
        { slotId: 's2', x: 50, y: 32, width: 28, height: 32, rotation: 5, zIndex: 2, borderWidth: 8, borderColor: '#ffffff', shadow: true },
        { slotId: 's3', x: 78, y: 22, width: 30, height: 30, rotation: 8, zIndex: 3, borderWidth: 8, borderColor: '#ffffff', shadow: true },
        { slotId: 's4', x: 30, y: 72, width: 32, height: 32, rotation: 6, zIndex: 4, borderWidth: 8, borderColor: '#ffffff', shadow: true },
        { slotId: 's5', x: 72, y: 72, width: 30, height: 30, rotation: -5, zIndex: 5, borderWidth: 8, borderColor: '#ffffff', shadow: true },
      ],
    },
    // 顶部窄长条 + 中部中央大图 + 底部窄长条（中心轴对称）
    {
      key: 'collage-axis-3',
      type: 'collage',
      gridCols: 3,
      gridRows: 3,
      slots: [s(0, 0), s(1, 0), s(2, 0)],
      elements: [
        { slotId: 's1', x: 50, y: 15, width: 70, height: 18, rotation: 0, zIndex: 1, borderWidth: 8, borderColor: '#ffffff', shadow: true },
        { slotId: 's2', x: 50, y: 50, width: 46, height: 46, rotation: 0, zIndex: 2, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        { slotId: 's3', x: 50, y: 85, width: 70, height: 18, rotation: 0, zIndex: 3, borderWidth: 8, borderColor: '#ffffff', shadow: true },
      ],
    },
    // 2 张错位倾斜：左上倾斜 -12° 较大 + 右下倾斜 12° 较小
    {
      key: 'collage-2-tilt-big',
      type: 'collage',
      gridCols: 2,
      gridRows: 1,
      slots: [s(0, 0), s(1, 0)],
      elements: [
        { slotId: 's1', x: 32, y: 42, width: 48, height: 56, rotation: -12, zIndex: 1, borderWidth: 12, borderColor: '#ffffff', shadow: true },
        { slotId: 's2', x: 68, y: 60, width: 42, height: 50, rotation: 10, zIndex: 2, borderWidth: 12, borderColor: '#ffffff', shadow: true },
      ],
    },
    // 4 张散布：中央错位十字（X 型）
    {
      key: 'collage-x-shape',
      type: 'collage',
      gridCols: 4,
      gridRows: 4,
      slots: [s(0, 0), s(1, 0), s(2, 0), s(3, 0)],
      elements: [
        { slotId: 's1', x: 28, y: 28, width: 32, height: 32, rotation: -10, zIndex: 1, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        { slotId: 's2', x: 72, y: 28, width: 32, height: 32, rotation: 10, zIndex: 2, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        { slotId: 's3', x: 28, y: 72, width: 32, height: 32, rotation: 10, zIndex: 3, borderWidth: 10, borderColor: '#ffffff', shadow: true },
        { slotId: 's4', x: 72, y: 72, width: 32, height: 32, rotation: -10, zIndex: 4, borderWidth: 10, borderColor: '#ffffff', shadow: true },
      ],
    },
    {
      key: 'chat-avatars',
      type: 'collage',
      shape: 'circle',
      chat: true,
      gridCols: 2,
      gridRows: 1,
      slots: [s(0, 0), s(1, 0)],
      elements: [
        { slotId: 's1', x: 12, y: 28, width: 18, height: 24, zIndex: 2 },
        { slotId: 's2', x: 88, y: 52, width: 18, height: 24, zIndex: 2 },
      ],
    },
  )

  return result
}

const templates: Template[] = buildTemplates()

const currentTemplate = ref<Template>(templates[0])
// 模板分类切换：'grid' 网格（默认） / 'collage' 拼贴卡片
const selectedCategory = ref<'grid' | 'collage'>('grid')
const slotImages = ref<Record<string, string>>({})
const slotPositions = ref<Record<string, { x: number; y: number }>>({})
const gap = ref(8) // 拼图块间隙
const bgColor = ref('#fff7f8')
const chatLeftText = ref('换个情侣头像吗')
const chatRightText = ref('好呀 换上')
const filledCount = computed(() => Object.keys(slotImages.value).length)

const getImageShape = () => currentTemplate.value.shape || 'rectangle'
const getSlotPosition = (slotId: string) => slotPositions.value[slotId] || { x: 50, y: 50 }

// === 上传处理：每个槽位独立 ===
const fileInputs: Record<string, HTMLInputElement | null> = {}
const handleSlotUpload = (slotId: string, e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    ElMessage.warning(isEn.value ? 'Please upload an image file' : '请上传图片文件')
    return
  }
  if (file.size > 20 * 1024 * 1024) {
    ElMessage.warning(isEn.value ? 'Image size must not exceed 20MB' : '图片不能超过 20MB')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    slotImages.value = { ...slotImages.value, [slotId]: reader.result as string }
  }
  reader.readAsDataURL(file)
  input.value = ''
}

const triggerUpload = (slotId: string) => {
  const input = fileInputs[slotId]
  if (input) input.click()
}

const removeSlotImage = (slotId: string) => {
  const next = { ...slotImages.value }
  const nextPos = { ...slotPositions.value }
  delete next[slotId]
  delete nextPos[slotId]
  slotImages.value = next
  slotPositions.value = nextPos
}

// === 拖动调整槽位图片位置 ===
const dragState = reactive({
  activeSlotId: null as string | null,
  startX: 0,
  startY: 0,
  startPosX: 50,
  startPosY: 50,
})

const onImageDragStart = (slotId: string, e: MouseEvent | TouchEvent) => {
  e.preventDefault()
  const point = 'touches' in e ? e.touches[0] : (e as MouseEvent)
  dragState.activeSlotId = slotId
  dragState.startX = point.clientX
  dragState.startY = point.clientY
  const pos = getSlotPosition(slotId)
  dragState.startPosX = pos.x
  dragState.startPosY = pos.y
}

const onImageDragMove = (e: MouseEvent | TouchEvent) => {
  if (!dragState.activeSlotId) return
  const el = document.querySelector(`[data-slot-id="${dragState.activeSlotId}"]`) as HTMLElement | null
  if (!el) return
  const rect = el.getBoundingClientRect()
  const point = 'touches' in e ? e.touches[0] : (e as MouseEvent)
  const dxPercent = ((point.clientX - dragState.startX) / rect.width) * 100
  const dyPercent = ((point.clientY - dragState.startY) / rect.height) * 100
  // 拖动方向：手指向右移动 ⇒ 图片向左移 ⇒ object-position x 减小
  let newX = dragState.startPosX - dxPercent
  let newY = dragState.startPosY - dyPercent
  newX = Math.max(0, Math.min(100, newX))
  newY = Math.max(0, Math.min(100, newY))
  slotPositions.value = {
    ...slotPositions.value,
    [dragState.activeSlotId]: { x: newX, y: newY },
  }
}

const onImageDragEnd = () => {
  if (!dragState.activeSlotId) return
  dragState.activeSlotId = null
}

if (typeof window !== 'undefined') {
  window.addEventListener('mousemove', onImageDragMove)
  window.addEventListener('mouseup', onImageDragEnd)
  window.addEventListener('touchmove', onImageDragMove, { passive: false })
  window.addEventListener('touchend', onImageDragEnd)
}

const resetPosition = (slotId: string) => {
  const nextPos = { ...slotPositions.value }
  delete nextPos[slotId]
  slotPositions.value = nextPos
}

const resetAll = () => {
  slotImages.value = {}
  slotPositions.value = {}
  freeItems.value = []
  selectedFreeId.value = null
}

// ========== 自由拼贴模式：图片数量不限，自由拖动/旋转/缩放 ==========
interface FreeItem {
  id: string
  /** 图片 dataURL */
  src: string
  /** 画布 X 位置百分比 0-100（元素中心点 x） */
  x: number
  /** 画布 Y 位置百分比 0-100（元素中心点 y） */
  y: number
  /** 元素宽度百分比（相对画布宽） */
  width: number
  /** 元素高度百分比（相对画布高） */
  height: number
  /** 旋转角度（度，-180 ~ 180） */
  rotation: number
  /** 层级，数字越大越上层 */
  zIndex: number
  /** 拍立得白边宽度（导出画布 px） */
  borderWidth: number
  borderColor: string
  shadow: boolean
}

const freeItems = ref<FreeItem[]>([])
const selectedFreeId = ref<string | null>(null)
const freeCanvasEl = ref<HTMLElement | null>(null)
const freeFileInput = ref<HTMLInputElement | null>(null)
/** 非空时表示正在替换某张图片而非新增 */
const freeReplaceTarget = ref<string | null>(null)
let freeIdCounter = 0

const isFreeMode = computed(() => !!currentTemplate.value.free)
const selectedFreeItem = computed(() => freeItems.value.find((i) => i.id === selectedFreeId.value) || null)
const sortedFreeItems = computed(() => [...freeItems.value].sort((a, b) => a.zIndex - b.zIndex))

const clampNum = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
const normalizeDeg = (deg: number) => (((deg + 180) % 360) + 360) % 360 - 180

// 旋转后包围盒：rw 占画布宽 %、rh 占画布高 %（ratio 为画布宽/高，非正方形时百分比单位需换算）
const freeBoxOf = (item: FreeItem, ratio: number) => {
  const rad = (item.rotation * Math.PI) / 180
  const cos = Math.abs(Math.cos(rad))
  const sin = Math.abs(Math.sin(rad))
  const wU = item.width
  const hU = item.height / ratio
  return {
    rw: wU * cos + hU * sin,
    rh: (wU * sin + hU * cos) * ratio,
  }
}

// 限制元素中心点，使旋转后的包围盒完整保留在画布内（导出时不被裁切）
const clampFreeCenter = (item: FreeItem, ratio = 1) => {
  const { rw, rh } = freeBoxOf(item, ratio)
  item.x = clampNum(item.x, Math.min(rw / 2, 50), Math.max(100 - rw / 2, 50))
  item.y = clampNum(item.y, Math.min(rh / 2, 50), Math.max(100 - rh / 2, 50))
}

// 包围盒超出画布时等比缩小，保证任意旋转角度下都完整可见
const fitFreeItemInside = (item: FreeItem, ratio: number) => {
  const { rw, rh } = freeBoxOf(item, ratio)
  const f = Math.min(rw > 0 ? 100 / rw : 1, rh > 0 ? 100 / rh : 1, 1)
  if (f < 1) {
    item.width *= f
    item.height *= f
  }
}

const freeCanvasRatio = () => {
  const rect = freeCanvasEl.value?.getBoundingClientRect()
  return rect && rect.width > 0 && rect.height > 0 ? rect.width / rect.height : 1
}

// 窗口尺寸变化后画幅随之改变，重新收紧所有图片
const refitAllFreeItems = () => {
  if (!isFreeMode.value || freeItems.value.length === 0) return
  const ratio = freeCanvasRatio()
  freeItems.value.forEach((item) => {
    fitFreeItemInside(item, ratio)
    clampFreeCenter(item, ratio)
  })
}

// 新图默认居中偏移 + 轻微随机旋转，按原图比例适配到画布（非正方形画幅不变形）
const addFreeImage = (src: string) => {
  const img = new Image()
  img.onload = () => {
    const imgRatio = img.width / img.height || 1
    const rect = freeCanvasEl.value?.getBoundingClientRect()
    const cW = rect?.width || 1000
    const cH = rect?.height || 1000
    // 先按画布宽 42% 定宽，超高则按画布高 52% 定高
    let pxW = 0.42 * cW
    let pxH = pxW / imgRatio
    if (pxH > 0.52 * cH) {
      pxH = 0.52 * cH
      pxW = pxH * imgRatio
    }
    const maxZ = freeItems.value.reduce((m, i) => Math.max(m, i.zIndex), 0)
    freeIdCounter += 1
    const id = `f${freeIdCounter}`
    const it: FreeItem = {
      id,
      src,
      x: 50 + (Math.random() * 16 - 8),
      y: 50 + (Math.random() * 16 - 8),
      width: (pxW / cW) * 100,
      height: (pxH / cH) * 100,
      rotation: Math.round(Math.random() * 16 - 8),
      zIndex: maxZ + 1,
      borderWidth: 10,
      borderColor: '#ffffff',
      shadow: true,
    }
    clampFreeCenter(it, freeCanvasRatio())
    freeItems.value.push(it)
    selectedFreeId.value = id
  }
  img.src = src
}

const replaceFreeImage = (id: string, src: string) => {
  const item = freeItems.value.find((i) => i.id === id)
  if (item) item.src = src
}

const removeFreeItem = (id: string) => {
  freeItems.value = freeItems.value.filter((i) => i.id !== id)
  if (selectedFreeId.value === id) selectedFreeId.value = null
}

const removeSelectedFreeItem = () => {
  if (selectedFreeId.value) removeFreeItem(selectedFreeId.value)
}

const triggerFreeUpload = () => freeFileInput.value?.click()

const triggerFreeReplace = (id: string) => {
  freeReplaceTarget.value = id
  freeFileInput.value?.click()
}

const handleFreeFiles = (files: FileList | File[] | null) => {
  if (!files || !files.length) return
  const target = freeReplaceTarget.value
  freeReplaceTarget.value = null
  Array.from(files).forEach((file, i) => {
    if (!file.type.startsWith('image/')) {
      ElMessage.warning(isEn.value ? 'Please upload an image file' : '请上传图片文件')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      ElMessage.warning(isEn.value ? 'Image size must not exceed 20MB' : '图片不能超过 20MB')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      // 替换模式：第一张塞进目标图片，其余照常新增
      if (i === 0 && target) replaceFreeImage(target, reader.result as string)
      else addFreeImage(reader.result as string)
    }
    reader.readAsDataURL(file)
  })
}

const onFreeInputChange = (e: Event) => {
  const input = e.target as HTMLInputElement
  handleFreeFiles(input.files)
  input.value = ''
}

const onFreeDrop = (e: DragEvent) => {
  handleFreeFiles(e.dataTransfer?.files ?? null)
}

// === 画布内拖动 / 旋转 / 缩放（mouse + touch 统一处理）===
const freeDrag = reactive({
  mode: '' as '' | 'move' | 'rotate' | 'scale',
  id: '',
  startX: 0,
  startY: 0,
  startItemX: 0,
  startItemY: 0,
  startWidth: 0,
  startHeight: 0,
  /** 元素中心点屏幕坐标（旋转/缩放基准） */
  centerClientX: 0,
  centerClientY: 0,
  startPointerAngle: 0,
  startRotation: 0,
  startDist: 1,
})

const getCanvasRect = () => freeCanvasEl.value?.getBoundingClientRect() || null

const onFreeItemPointerDown = (item: FreeItem, e: MouseEvent | TouchEvent) => {
  e.preventDefault()
  const point = 'touches' in e ? e.touches[0] : (e as MouseEvent)
  if (!point) return
  selectedFreeId.value = item.id
  freeDrag.mode = 'move'
  freeDrag.id = item.id
  freeDrag.startX = point.clientX
  freeDrag.startY = point.clientY
  freeDrag.startItemX = item.x
  freeDrag.startItemY = item.y
}

const onFreeRotateDown = (e: MouseEvent | TouchEvent) => {
  const item = selectedFreeItem.value
  const point = 'touches' in e ? e.touches[0] : (e as MouseEvent)
  const rect = getCanvasRect()
  if (!item || !point || !rect) return
  e.preventDefault()
  const cx = rect.left + (item.x / 100) * rect.width
  const cy = rect.top + (item.y / 100) * rect.height
  freeDrag.mode = 'rotate'
  freeDrag.id = item.id
  freeDrag.centerClientX = cx
  freeDrag.centerClientY = cy
  freeDrag.startPointerAngle = Math.atan2(point.clientY - cy, point.clientX - cx)
  freeDrag.startRotation = item.rotation
}

const onFreeScaleDown = (e: MouseEvent | TouchEvent) => {
  const item = selectedFreeItem.value
  const point = 'touches' in e ? e.touches[0] : (e as MouseEvent)
  const rect = getCanvasRect()
  if (!item || !point || !rect) return
  e.preventDefault()
  const cx = rect.left + (item.x / 100) * rect.width
  const cy = rect.top + (item.y / 100) * rect.height
  freeDrag.mode = 'scale'
  freeDrag.id = item.id
  freeDrag.centerClientX = cx
  freeDrag.centerClientY = cy
  freeDrag.startDist = Math.max(1, Math.hypot(point.clientX - cx, point.clientY - cy))
  freeDrag.startWidth = item.width
  freeDrag.startHeight = item.height
}

const onFreeDragMove = (e: MouseEvent | TouchEvent) => {
  if (!freeDrag.mode) return
  const item = freeItems.value.find((i) => i.id === freeDrag.id)
  const rect = getCanvasRect()
  if (!item || !rect) return
  const point = 'touches' in e ? e.touches[0] : (e as MouseEvent)
  if (!point) return
  if ('touches' in e) e.preventDefault()
  const ratio = rect.width / rect.height
  if (freeDrag.mode === 'move') {
    const dxPct = ((point.clientX - freeDrag.startX) / rect.width) * 100
    const dyPct = ((point.clientY - freeDrag.startY) / rect.height) * 100
    item.x = freeDrag.startItemX + dxPct
    item.y = freeDrag.startItemY + dyPct
    clampFreeCenter(item, ratio)
  } else if (freeDrag.mode === 'rotate') {
    const angle = Math.atan2(point.clientY - freeDrag.centerClientY, point.clientX - freeDrag.centerClientX)
    let deg = freeDrag.startRotation + (angle - freeDrag.startPointerAngle) * (180 / Math.PI)
    // 就近吸附到 45° 整数倍，方便摆正；其余角度自由
    const snap = Math.round(deg / 45) * 45
    if (Math.abs(deg - snap) < 4) deg = snap
    item.rotation = Math.round(normalizeDeg(deg) * 10) / 10
    fitFreeItemInside(item, ratio)
    clampFreeCenter(item, ratio)
  } else if (freeDrag.mode === 'scale') {
    const dist = Math.hypot(point.clientX - freeDrag.centerClientX, point.clientY - freeDrag.centerClientY)
    const factor = dist / freeDrag.startDist
    const aspect = freeDrag.startWidth / freeDrag.startHeight || 1
    const w = clampNum(freeDrag.startWidth * factor, 8, 160)
    item.width = w
    item.height = w / aspect
    fitFreeItemInside(item, ratio)
    clampFreeCenter(item, ratio)
  }
}

const onFreeDragEnd = () => {
  freeDrag.mode = ''
  freeDrag.id = ''
}

if (typeof window !== 'undefined') {
  window.addEventListener('mousemove', onFreeDragMove)
  window.addEventListener('mouseup', onFreeDragEnd)
  window.addEventListener('touchmove', onFreeDragMove, { passive: false })
  window.addEventListener('touchend', onFreeDragEnd)
  window.addEventListener('resize', refitAllFreeItems)
}

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('mousemove', onImageDragMove)
    window.removeEventListener('mouseup', onImageDragEnd)
    window.removeEventListener('touchmove', onImageDragMove)
    window.removeEventListener('touchend', onImageDragEnd)
    window.removeEventListener('mousemove', onFreeDragMove)
    window.removeEventListener('mouseup', onFreeDragEnd)
    window.removeEventListener('touchmove', onFreeDragMove)
    window.removeEventListener('touchend', onFreeDragEnd)
    window.removeEventListener('resize', refitAllFreeItems)
  }
})

// === 层级调整：重排顺序后按 1..n 重编号 ===
const freeLayerOp = (id: string, op: 'top' | 'up' | 'down' | 'bottom') => {
  const list = sortedFreeItems.value
  const idx = list.findIndex((i) => i.id === id)
  if (idx < 0) return
  const next = [...list]
  const [it] = next.splice(idx, 1)
  if (op === 'top') next.push(it)
  else if (op === 'bottom') next.unshift(it)
  else if (op === 'up') next.splice(Math.min(next.length, idx + 1), 0, it)
  else next.splice(Math.max(0, idx - 1), 0, it)
  next.forEach((item, i) => {
    item.zIndex = i + 1
  })
}

// === 切模板时清理超出槽位 ===
watch(currentTemplate, () => {
  if (currentTemplate.value.free) return
  const validIds = new Set(currentTemplate.value.slots.map((s) => s.id))
  const next: Record<string, string> = {}
  Object.keys(slotImages.value).forEach((k) => {
    if (validIds.has(k)) next[k] = slotImages.value[k]
  })
  slotImages.value = next
})

// === 切换分类时：若当前模板不属于新分类，自动切到新分类下第一个模板 ===
watch(selectedCategory, (cat) => {
  const cur = currentTemplate.value
  const curIsCollage = cur.type === 'collage'
  const needSwitch = (cat === 'collage' && !curIsCollage) || (cat === 'grid' && curIsCollage)
  if (needSwitch) {
    const first = templates.find((t) => cat === 'collage' ? t.type === 'collage' : t.type !== 'collage')
    if (first) currentTemplate.value = first
  }
})

// === 实时合成画布到 dataURL（不依赖 previewSrc） ===
const renderToDataURL = async (): Promise<string> => {
  const hasContent = isFreeMode.value ? freeItems.value.length > 0 : filledCount.value > 0
  if (!hasContent) return ''
  const tpl = currentTemplate.value
  // 普通拼图保持正方形；聊天模板横向；自由拼贴画幅与预览画布一致（长边 1200），所见即所得
  const L = 1200
  let W = L
  let H = tpl.chat ? 900 : L
  if (isFreeMode.value) {
    const rect = freeCanvasEl.value?.getBoundingClientRect()
    if (rect && rect.width > 0 && rect.height > 0) {
      const s = L / Math.max(rect.width, rect.height)
      W = Math.max(1, Math.round(rect.width * s))
      H = Math.max(1, Math.round(rect.height * s))
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = bgColor.value
  ctx.fillRect(0, 0, W, H)

  if (isFreeMode.value) {
    await renderFreeCollage(ctx, W, H)
  } else if (tpl.type === 'collage' && tpl.elements) {
    await renderCollage(ctx, tpl.elements, W, H)
  } else {
    await renderGrid(ctx, tpl, L)
  }
  return canvas.toDataURL('image/png')
}

// === 自由拼贴渲染：按层级绘制每张图片（旋转/白边/阴影） ===
const renderFreeCollage = async (ctx: CanvasRenderingContext2D, W: number, H: number) => {
  for (const item of sortedFreeItems.value) {
    await new Promise<void>((resolve) => {
      const img = new Image()
      img.onload = () => {
        const cx = (item.x / 100) * W
        const cy = (item.y / 100) * H
        const w = (item.width / 100) * W
        const h = (item.height / 100) * H
        ctx.save()
        ctx.translate(cx, cy)
        if (item.rotation) {
          ctx.rotate((item.rotation * Math.PI) / 180)
        }
        if (item.shadow) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.25)'
          ctx.shadowBlur = 24
          ctx.shadowOffsetX = 6
          ctx.shadowOffsetY = 8
        }
        // 拍立得白边
        if (item.borderWidth && item.borderColor) {
          const bw = item.borderWidth
          ctx.fillStyle = item.borderColor
          ctx.fillRect(-w / 2 - bw, -h / 2 - bw, w + 2 * bw, h + 2 * bw)
        }
        ctx.shadowColor = 'transparent'
        ctx.shadowBlur = 0
        ctx.shadowOffsetX = 0
        ctx.shadowOffsetY = 0
        ctx.drawImage(img, -w / 2, -h / 2, w, h)
        ctx.restore()
        resolve()
      }
      img.onerror = () => resolve()
      img.src = item.src
    })
  }
}

// === 网格模板渲染：按 gridCols/gridRows 等分 cell ===
const renderGrid = async (ctx: CanvasRenderingContext2D, tpl: Template, L: number) => {
  const gapVal = gap.value
  const cw = (L - gapVal * Math.max(0, tpl.gridCols - 1)) / tpl.gridCols
  const ch = (L - gapVal * Math.max(0, tpl.gridRows - 1)) / tpl.gridRows
  const drawPromises: Promise<void>[] = []
  tpl.slots.forEach((slot) => {
    const dataUrl = slotImages.value[slot.id]
    if (!dataUrl) return
    drawPromises.push(
      new Promise<void>((resolve) => {
        const img = new Image()
        img.onload = () => {
          const x = slot.col * (cw + gapVal)
          const y = slot.row * (ch + gapVal)
          const w = cw * slot.colSpan + gapVal * Math.max(0, slot.colSpan - 1)
          const h = ch * slot.rowSpan + gapVal * Math.max(0, slot.rowSpan - 1)
          const pos = getSlotPosition(slot.id)
          if (getImageShape() === 'circle') {
            ctx.save()
            clipEllipse(ctx, x, y, w, h)
            drawImageCover(ctx, img, x, y, w, h, pos.x, pos.y)
            ctx.restore()
          } else {
            drawImageCover(ctx, img, x, y, w, h, pos.x, pos.y)
          }
          resolve()
        }
        img.onerror = () => resolve()
        img.src = dataUrl
      })
    )
  })
  await Promise.all(drawPromises)
}

// === 拼贴模板渲染：按 elements 列表绘制卡片（旋转/边框/阴影/叠加） ===
const renderCollage = async (ctx: CanvasRenderingContext2D, elements: CardElement[], L: number, canvasHeight = L) => {
  const sorted = [...elements].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
  const isChat = currentTemplate.value.chat
  if (isChat) drawChatBubbles(ctx, L, canvasHeight)
  for (const el of sorted) {
    const dataUrl = slotImages.value[el.slotId]
    if (!dataUrl) continue
    await new Promise<void>((resolve) => {
      const img = new Image()
      img.onload = () => {
        const cx = (el.x / 100) * L
        const cy = (el.y / 100) * canvasHeight
        const w = (el.width / 100) * L
        const h = (el.height / 100) * canvasHeight
        ctx.save()
        ctx.translate(cx, cy)
        if (el.rotation) {
          ctx.rotate((el.rotation * Math.PI) / 180)
        }
        if (el.shadow) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.25)'
          ctx.shadowBlur = 24
          ctx.shadowOffsetX = 6
          ctx.shadowOffsetY = 8
        }
        // 拍立得白边（在元素外侧画一圈）
        if (el.borderWidth && el.borderColor) {
          const bw = el.borderWidth
          ctx.fillStyle = el.borderColor
          ctx.fillRect(-w / 2 - bw, -h / 2 - bw, w + 2 * bw, h + 2 * bw)
        }
        // 重置阴影（图片本身不带阴影）
        ctx.shadowColor = 'transparent'
        ctx.shadowBlur = 0
        ctx.shadowOffsetX = 0
        ctx.shadowOffsetY = 0
        const pos = getSlotPosition(el.slotId)
        if (getImageShape() === 'circle') {
          ctx.save()
          clipEllipse(ctx, -w / 2, -h / 2, w, h)
          drawImageCover(ctx, img, -w / 2, -h / 2, w, h, pos.x, pos.y, el.crop)
          ctx.restore()
        } else {
          drawImageCover(ctx, img, -w / 2, -h / 2, w, h, pos.x, pos.y, el.crop)
        }
        ctx.restore()
        resolve()
      }
      img.onerror = () => resolve()
      img.src = dataUrl
    })
  }
}

const clipEllipse = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
  ctx.beginPath()
  ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2)
  ctx.clip()
}

const drawChatBubbles = (ctx: CanvasRenderingContext2D, L: number, canvasHeight: number) => {
  const sx = L / 1200
  const sy = canvasHeight / 900
  ctx.save()
  ctx.fillStyle = '#fff7f8'
  ctx.fillRect(0, 0, L, canvasHeight)
  ctx.fillStyle = 'rgba(236, 72, 153, 0.34)'
  ctx.font = `${36 * sx}px sans-serif`
  ctx.textAlign = 'center'
  ;[
    [110, 120], [1060, 150], [1000, 760], [160, 780], [610, 110],
  ].forEach(([x, y]) => ctx.fillText('♡', x * sx, y * sy))
  ctx.fillStyle = '#f3f4f6'
  roundRect(ctx, 288 * sx, 189 * sy, 480 * sx, 126 * sy, 24 * sx)
  ctx.fill()
  ctx.fillStyle = '#f9a8d4'
  roundRect(ctx, 432 * sx, 405 * sy, 480 * sx, 126 * sy, 24 * sx)
  ctx.fill()
  ctx.fillStyle = '#111827'
  ctx.font = `${30 * sx}px sans-serif`
  ctx.fillText(chatLeftText.value, 528 * sx, 267 * sy)
  ctx.fillText(chatRightText.value, 672 * sx, 483 * sy)
  ctx.restore()
}

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

// === 保持比例的 cover 绘制（支持 object-position 偏移与可选 crop 源区域） ===
const drawImageCover = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  offsetX: number = 50,
  offsetY: number = 50,
  crop?: { sx: number; sy: number; sw: number; sh: number }
) => {
  let sx = 0
  let sy = 0
  let sw = img.width
  let sh = img.height
  if (crop) {
    // 从原图指定区域取（百分比）
    sx = (crop.sx / 100) * img.width
    sy = (crop.sy / 100) * img.height
    sw = (crop.sw / 100) * img.width
    sh = (crop.sh / 100) * img.height
  } else {
    // cover 模式：按比例缩放到刚好填满盒子，多余方向裁掉
    const imgRatio = img.width / img.height
    const boxRatio = w / h
    if (imgRatio > boxRatio) {
      sw = img.height * boxRatio
      const maxSx = img.width - sw
      sx = (offsetX / 100) * maxSx
    } else {
      sh = img.width / boxRatio
      const maxSy = img.height - sh
      sy = (offsetY / 100) * maxSy
    }
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

// 生成文件名时间戳：yyyyMMdd_HHmmss，避免重复下载时文件名冲突
const fileTimestamp = (): string => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}

// === 下载合并图 ===
const downloadMerged = async () => {
  const dataUrl = await renderToDataURL()
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = `puzzle_${currentTemplate.value.key}_${fileTimestamp()}.png`
  link.click()
}

// === 打包下载每张 ===
const downloadZip = async () => {
  const hasContent = isFreeMode.value ? freeItems.value.length > 0 : filledCount.value > 0
  if (!hasContent) {
    ElMessage.warning(isEn.value ? 'Please upload images first' : '请先上传图片')
    return
  }
  const zip = new JSZip()
  const tpl = currentTemplate.value
  const ts = fileTimestamp()
  // 合并图（实时合成，不依赖 previewSrc）
  const mergedDataUrl = await renderToDataURL()
  const base64 = mergedDataUrl.split(',')[1]
  zip.file(`puzzle_${tpl.key}_merged_${ts}.png`, base64, { base64: true })
  // 单图
  const folder = zip.folder('images')
  if (folder) {
    if (isFreeMode.value) {
      freeItems.value.forEach((item, idx) => {
        folder.file(`image_${idx + 1}_${item.id}.png`, item.src.split(',')[1], { base64: true })
      })
    } else {
      Object.keys(slotImages.value).forEach((slotId, idx) => {
        const data = slotImages.value[slotId].split(',')[1]
        folder.file(`slot_${idx + 1}_${slotId}.png`, data, { base64: true })
      })
    }
  }
  const content = await zip.generateAsync({ type: 'blob' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(content)
  link.download = `puzzle_${tpl.key}_${ts}.zip`
  link.click()
  URL.revokeObjectURL(link.href)
}

// === 按 key 前缀分组（保证分组数 = 该前缀的 push 数）===
// 之前按 t.slots.length 分组，导致 four-3x2/four-2x3 这种 push 在 4 段但 slots=6
// 的跑到 6 组，six-* 段和 seven-* 段里也有类似误分类的模板，造成显示数 ≠ push 数。
// collage 类型独立成组，标签显示为"拼贴"。
const KEY_PREFIX_TO_COUNT: Record<string, number> = {
  split: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
}

const groupedTemplates = computed(() => {
  const map = new Map<string, Template[]>()
  const cat = selectedCategory.value
  templates.forEach((t) => {
    if (cat === 'grid') {
      // 网格分类：只看非 collage 模板
      if (t.type === 'collage') return
      const prefix = t.key.split('-')[0]
      const count = KEY_PREFIX_TO_COUNT[prefix]
      if (count === undefined) return
      const key = String(count)
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(t)
    } else {
      // 拼贴分类：只看 collage 模板
      if (t.type !== 'collage') return
      if (!map.has('collage')) map.set('collage', [])
      map.get('collage')!.push(t)
    }
  })
  return Array.from(map.entries())
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([key, list]) => ({
      count: key === 'collage' ? (isEn.value ? 'Collage' : '拼贴') : Number(key),
      list,
    }))
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Image Collage & Puzzle' : info.title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white">
      <!-- 顶部工具条 -->
      <div class="flex flex-wrap items-center gap-3 mb-4">
        <el-button type="warning" plain size="small" @click="resetAll" :disabled="isFreeMode ? freeItems.length === 0 : filledCount === 0">
          <el-icon class="mr-1"><RefreshIcon /></el-icon>
          {{ isEn ? 'Clear All' : '清空全部' }}
        </el-button>
        <div class="flex items-center gap-2 ml-auto">
          <span class="text-xs text-gray-500">{{ isEn ? 'Background' : '背景' }}</span>
          <input type="color" v-model="bgColor" class="w-8 h-8 rounded cursor-pointer" />
        </div>
      </div>

      <!-- 左右分栏 -->
      <div class="flex flex-col lg:flex-row gap-4">
        <!-- 左侧：模板列表（按槽位数量分组） -->
        <div class="lg:w-72 lg:flex-shrink-0">
          <div class="flex items-center justify-between mb-2">
            <div class="text-sm font-medium text-gray-700">{{ isEn ? 'Templates' : '选择模板' }}</div>
            <div class="flex gap-1 text-xs">
              <button
                type="button"
                @click="selectedCategory = 'grid'"
                :class="selectedCategory === 'grid'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'"
                class="px-2.5 py-0.5 rounded transition"
              >{{ isEn ? 'Grid' : '网格' }}</button>
              <button
                type="button"
                @click="selectedCategory = 'collage'"
                :class="selectedCategory === 'collage'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'"
                class="px-2.5 py-0.5 rounded transition"
              >{{ isEn ? 'Collage' : '拼贴' }}</button>
            </div>
          </div>
          <div class="overflow-y-auto pr-1" style="max-height: 70vh;">
            <div
              v-for="group in groupedTemplates"
              :key="group.count"
              class="mb-4"
            >
              <div class="text-base font-semibold text-gray-800 mb-2 px-1">
                {{ group.count }}
              </div>
              <div
                class="grid gap-3 pl-3"
                style="grid-template-columns: repeat(3, minmax(0, 1fr));"
              >
                <div
                  v-for="t in group.list"
                  :key="t.key"
                  class="border rounded-lg p-1.5 cursor-pointer transition-all hover:shadow-md"
                  :class="currentTemplate.key === t.key
                    ? 'border-blue-500 bg-blue-50 shadow-md ring-1 ring-blue-500'
                    : 'border-gray-200 hover:border-blue-300'"
                  @click="currentTemplate = t"
                >
                  <!-- 网格模板：按 grid 布局显示方块 -->
                  <div
                    v-if="t.type !== 'collage'"
                    class="w-full bg-gray-100 rounded overflow-hidden grid gap-[2px]"
                    style="aspect-ratio: 1 / 1;"
                    :style="{
                      gridTemplateColumns: t.colRatio || `repeat(${t.gridCols}, 1fr)`,
                      gridTemplateRows: t.rowRatio || `repeat(${t.gridRows}, 1fr)`,
                    }"
                  >
                    <!-- 按 slot 渲染：一个 slot 一个方块，跨格的 slot 显示为完整方块 -->
                    <div
                      v-for="slot in t.slots"
                      :key="slot.id"
                      class="rounded-sm bg-gray-300"
                      :style="{
                        gridColumn: `${slot.col + 1} / span ${slot.colSpan}`,
                        gridRow: `${slot.row + 1} / span ${slot.rowSpan}`,
                      }"
                    ></div>
                  </div>
                  <!-- 自由拼贴：入口卡片 -->
                  <div
                    v-else-if="t.free"
                    class="w-full rounded border-2 border-dashed flex flex-col items-center justify-center gap-1 transition"
                    :class="currentTemplate.key === t.key
                      ? 'border-blue-400 bg-blue-100/70'
                      : 'border-blue-300 bg-blue-50/50'"
                    style="aspect-ratio: 1 / 1;"
                  >
                    <el-icon class="text-2xl text-blue-400"><PlusIcon /></el-icon>
                    <span class="text-[10px] font-medium text-blue-400">{{ isEn ? 'Free Collage' : '自由拼贴' }}</span>
                  </div>
                  <!-- 拼贴模板：按 elements 绝对定位，旋转/边框/阴影，允许溢出 -->
                  <div
                    v-else
                    class="relative w-full rounded overflow-hidden"
                    :style="{ aspectRatio: t.chat ? '4 / 3' : '1 / 1', backgroundColor: t.chat ? bgColor : '#f3f4f6' }"
                  >
                    <template v-if="t.chat">
                      <div class="absolute left-[24%] top-[28%] w-[40%] h-[18%] -translate-y-1/2 rounded-md bg-gray-300" />
                      <div class="absolute left-[36%] top-[52%] w-[40%] h-[18%] -translate-y-1/2 rounded-md bg-green-300" />
                      <div class="absolute left-[7%] top-[28%] w-[14%] aspect-square -translate-y-1/2 rounded-full bg-gray-400" />
                      <div class="absolute right-[7%] top-[52%] w-[14%] aspect-square -translate-y-1/2 rounded-full bg-gray-400" />
                    </template>
                    <template v-else>
                      <div
                        v-for="(el, idx) in (t.elements || [])"
                        :key="el.slotId"
                        class="absolute bg-gray-300"
                        :class="t.shape === 'circle' ? 'rounded-full' : 'rounded-sm'"
                        :style="{
                          left: `calc(${el.x}% - ${el.width / 2}%)`,
                          top: `calc(${el.y}% - ${el.height / 2}%)`,
                          width: `${el.width}%`,
                          height: `${el.height}%`,
                          transform: el.rotation ? `rotate(${el.rotation}deg)` : 'none',
                          transformOrigin: 'center center',
                          zIndex: el.zIndex ?? idx,
                          boxShadow: el.shadow ? '0 4px 8px rgba(0,0,0,0.18)' : 'none',
                          outline: (el.borderWidth && el.borderColor) ? `${Math.max(1, el.borderWidth / 6)}px solid ${el.borderColor}` : 'none',
                          outlineOffset: el.borderWidth ? `-${Math.max(1, el.borderWidth / 6)}px` : '0',
                        }"
                      ></div>
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 右侧：模板对应的上传区 + 预览 -->
        <div class="flex-1 min-w-0">
          <div class="text-sm font-medium mb-2 text-gray-700 flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-3 flex-wrap">
              <template v-if="isFreeMode">
                <span>{{ isEn ? `Free Collage (${freeItems.length} images)` : `自由拼贴（${freeItems.length} 张图片）` }}</span>
                <span class="text-xs text-gray-500 font-normal">{{ isEn ? 'Drag to move · Top handle to rotate · Bottom-right handle to resize' : '拖动移动 · 顶部手柄旋转 · 右下角手柄缩放' }}</span>
              </template>
              <template v-else>
                <span>{{ isEn ? `Template (${currentTemplate.slots.length} slots)` : `当前模板（${currentTemplate.slots.length} 个槽位）` }}</span>
                <span class="text-xs text-gray-500">{{ isEn ? `Uploaded ${filledCount} / ${currentTemplate.slots.length}` : `已上传 ${filledCount} / ${currentTemplate.slots.length}` }}</span>
              </template>
            </div>
            <div v-if="isFreeMode ? freeItems.length > 0 : filledCount > 0" class="flex gap-2">
              <el-button type="primary" size="small" @click="downloadMerged">
                <el-icon class="mr-1"><DownloadIcon /></el-icon>
                {{ isEn ? 'Download Merged' : '下载合并图' }}
              </el-button>
              <el-button type="success" size="small" @click="downloadZip">
                <el-icon class="mr-1"><DownloadIcon /></el-icon>
                {{ isEn ? 'Download ZIP' : '打包 ZIP 下载' }}
              </el-button>
            </div>
          </div>

          <!-- 槽位上传区：每个槽位一个独立上传位 -->
          <div
            class="rounded-xl p-3 flex justify-center items-center self-stretch transition-colors"
            :style="{ backgroundColor: bgColor }"
          >
            <!-- 自由拼贴：空画布 + 自由拖动/旋转/缩放 -->
            <div v-if="isFreeMode" class="w-full flex flex-col items-center gap-2">
              <div class="w-full flex items-center gap-3 flex-wrap">
                <el-button type="primary" size="small" @click="triggerFreeUpload">
                  <el-icon class="mr-1"><PlusIcon /></el-icon>
                  {{ isEn ? 'Add Images' : '添加图片' }}
                </el-button>
                <span class="text-xs text-gray-500">{{ isEn ? 'Multi-select or drag images onto canvas; click an image to edit' : '支持多选 / 把图片拖进画布；点击图片选中后可编辑' }}</span>
              </div>
              <div
                ref="freeCanvasEl"
                class="relative select-none"
                :style="{
                  width: '100%',
                  height: 'max(calc(100vh - 360px), 320px)',
                }"
                @dragover.prevent
                @drop.prevent="onFreeDrop"
                @mousedown.self="selectedFreeId = null"
                @touchstart.self="selectedFreeId = null"
              >
                <!-- 空画布提示 -->
                <div
                  v-if="freeItems.length === 0"
                  class="absolute inset-0 flex flex-col items-center justify-center gap-1 text-gray-400 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:text-blue-500 hover:border-blue-300 transition"
                  @click="triggerFreeUpload"
                >
                  <el-icon class="text-4xl mb-1"><PlusIcon /></el-icon>
                  <div class="text-sm">{{ isEn ? 'Click to upload images' : '点击上传图片' }}</div>
                  <div class="text-xs text-gray-400">{{ isEn ? 'Multi-select or drag and drop images here' : '支持多选，也可把图片拖进画布' }}</div>
                </div>

                <!-- 图片元素：中心点定位 + 平移 + 旋转 -->
                <div
                  v-for="item in sortedFreeItems"
                  :key="item.id"
                  class="absolute"
                  :style="{
                    left: item.x + '%',
                    top: item.y + '%',
                    width: item.width + '%',
                    height: item.height + '%',
                    transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                    zIndex: item.zIndex,
                    cursor: freeDrag.mode === 'move' && freeDrag.id === item.id ? 'grabbing' : 'move',
                  }"
                  @mousedown="onFreeItemPointerDown(item, $event)"
                  @touchstart="onFreeItemPointerDown(item, $event)"
                >
                  <!-- 拍立得白边 + 阴影 -->
                  <div
                    class="absolute rounded-sm"
                    :style="{
                      inset: `-${Math.max(2, item.borderWidth / 12)}%`,
                      backgroundColor: item.borderColor,
                      boxShadow: item.shadow ? '0 4px 12px rgba(0, 0, 0, 0.25)' : 'none',
                    }"
                  ></div>
                  <img
                    :src="item.src"
                    :alt="`图片 ${item.id}`"
                    class="relative w-full h-full object-cover pointer-events-none select-none rounded-sm"
                    draggable="false"
                  />
                </div>

                <!-- 选中态：虚线框 + 旋转/缩放/删除手柄（跟随旋转） -->
                <div
                  v-if="selectedFreeItem"
                  class="absolute pointer-events-none"
                  :style="{
                    left: selectedFreeItem.x + '%',
                    top: selectedFreeItem.y + '%',
                    width: selectedFreeItem.width + '%',
                    height: selectedFreeItem.height + '%',
                    transform: `translate(-50%, -50%) rotate(${selectedFreeItem.rotation}deg)`,
                    zIndex: 999,
                  }"
                >
                  <div class="absolute inset-0 border-2 border-dashed border-blue-400 rounded-sm"></div>
                  <!-- 连接线 -->
                  <div class="absolute left-1/2 -translate-x-1/2 w-0.5 bg-blue-400" :style="{ top: '-22px', height: '22px' }"></div>
                  <!-- 旋转手柄 -->
                  <div
                    class="absolute left-1/2 -translate-x-1/2 -top-8 w-5 h-5 rounded-full bg-blue-500 border-2 border-white shadow pointer-events-auto cursor-grab flex items-center justify-center"
                    @mousedown.stop.prevent="onFreeRotateDown($event)"
                    @touchstart.stop.prevent="onFreeRotateDown($event)"
                  >
                    <el-icon class="text-white" :size="10"><RefreshIcon /></el-icon>
                  </div>
                  <!-- 缩放手柄 -->
                  <div
                    class="absolute -right-2.5 -bottom-2.5 w-5 h-5 rounded-full bg-white border-2 border-blue-500 shadow pointer-events-auto cursor-nwse-resize"
                    @mousedown.stop.prevent="onFreeScaleDown($event)"
                    @touchstart.stop.prevent="onFreeScaleDown($event)"
                  ></div>
                  <!-- 删除 -->
                  <div
                    class="absolute -right-2.5 -top-2.5 w-5 h-5 rounded-full bg-red-500 text-white shadow pointer-events-auto cursor-pointer flex items-center justify-center"
                    @mousedown.stop.prevent="removeSelectedFreeItem"
                    @touchstart.stop.prevent="removeSelectedFreeItem"
                  >
                    <el-icon :size="10"><DeleteIcon /></el-icon>
                  </div>
                </div>

                <input
                  ref="freeFileInput"
                  type="file"
                  multiple
                  accept="image/*"
                  class="hidden"
                  @change="onFreeInputChange"
                />
              </div>
            </div>
            <!-- 网格模板：按 grid 等分排版 -->
            <div
              v-else-if="currentTemplate.type !== 'collage'"
              class="slot-grid grid gap-2"
              :style="{
                gridTemplateColumns: currentTemplate.colRatio || `repeat(${currentTemplate.gridCols}, minmax(0, 1fr))`,
                gridTemplateRows: currentTemplate.rowRatio || `repeat(${currentTemplate.gridRows}, minmax(0, 1fr))`,
                gap: gap + 'px',
                aspectRatio: '1 / 1',
                width: 'min(100%, calc(100vh - 280px))',
              }"
            >
              <div
                v-for="slot in currentTemplate.slots"
                :key="slot.id"
                :data-slot-id="slot.id"
                class="relative group overflow-hidden border-2 border-dashed border-gray-300 hover:border-blue-400 transition bg-white flex items-center justify-center"
                :class="[slotImages[slot.id] ? 'cursor-move' : '', getImageShape() === 'circle' ? 'rounded-full' : 'rounded-lg']"
                :style="{
                  gridColumn: `${slot.col + 1} / span ${slot.colSpan}`,
                  gridRow: `${slot.row + 1} / span ${slot.rowSpan}`,
                }"
                @mousedown="slotImages[slot.id] && onImageDragStart(slot.id, $event)"
                @touchstart="slotImages[slot.id] && onImageDragStart(slot.id, $event)"
              >
                <template v-if="slotImages[slot.id]">
                  <img
                    :src="slotImages[slot.id]"
                    :alt="`槽位 ${slot.id}`"
                    class="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
                    :style="{
                      objectPosition: `${getSlotPosition(slot.id).x}% ${getSlotPosition(slot.id).y}%`,
                      cursor: dragState.activeSlotId === slot.id ? 'grabbing' : 'move',
                    }"
                    draggable="false"
                  />
                  <div class="absolute top-1 left-1 bg-black/50 text-white text-[10px] px-1.5 py-0.5 rounded pointer-events-none">
                    {{ slot.id.replace('s', '') }}
                  </div>
                  <div
                    v-if="dragState.activeSlotId === slot.id"
                    class="absolute top-1 right-1 bg-blue-500/80 text-white text-[10px] px-1.5 py-0.5 rounded pointer-events-none"
                  >
                    {{ Math.round(getSlotPosition(slot.id).x) }}% · {{ Math.round(getSlotPosition(slot.id).y) }}%
                  </div>
                  <div class="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                    <el-tooltip :content="isEn ? 'Reset position' : '重置位置'" placement="top">
                      <el-button size="small" type="warning" @click.stop="resetPosition(slot.id)" circle>
                        <el-icon><RefreshIcon /></el-icon>
                      </el-button>
                    </el-tooltip>
                    <el-tooltip :content="isEn ? 'Replace image' : '替换图片'" placement="top">
                      <el-button size="small" type="primary" @click.stop="triggerUpload(slot.id)" circle>
                        <el-icon><PlusIcon /></el-icon>
                      </el-button>
                    </el-tooltip>
                    <el-tooltip :content="isEn ? 'Delete' : '删除'" placement="top">
                      <el-button size="small" type="danger" @click.stop="removeSlotImage(slot.id)" circle>
                        <el-icon><DeleteIcon /></el-icon>
                      </el-button>
                    </el-tooltip>
                  </div>
                </template>
                <template v-else>
                  <button
                    type="button"
                    class="w-full h-full flex flex-col items-center justify-center text-gray-400 hover:text-blue-500 transition"
                    @click="triggerUpload(slot.id)"
                  >
                    <el-icon class="text-2xl mb-1"><PlusIcon /></el-icon>
                    <span class="text-xs">{{ isEn ? 'Upload' : '点击上传' }}</span>
                    <span class="text-[10px] mt-0.5 text-gray-400">{{ isEn ? 'Slot ' : '槽位 ' }}{{ slot.id.replace('s', '') }}</span>
                  </button>
                </template>
                <input
                  type="file"
                  :ref="(el) => (fileInputs[slot.id] = el as HTMLInputElement)"
                  accept="image/*"
                  class="hidden"
                  @change="(e) => handleSlotUpload(slot.id, e)"
                />
              </div>
            </div>
            <!-- 拼贴模板：按 elements 自由排版（允许旋转/溢出） -->
            <div
              v-else
              class="slot-canvas relative"
              :style="{
                aspectRatio: currentTemplate.chat ? '4 / 3' : '1 / 1',
                width: 'min(100%, calc(100vh - 280px))',
                alignSelf: 'center',
                backgroundColor: bgColor,
              }"
            >
              <div
                v-if="currentTemplate.chat"
                class="absolute inset-0"
                :style="{ backgroundColor: bgColor }"
              >
                <span class="absolute left-[8%] top-[12%] text-pink-500/70 text-2xl">♡</span>
                <span class="absolute right-[8%] top-[16%] text-pink-500/70 text-2xl">♡</span>
                <span class="absolute right-[12%] bottom-[10%] text-pink-500/70 text-2xl">♡</span>
                <span class="absolute left-[12%] bottom-[8%] text-pink-500/70 text-2xl">♡</span>
                <div class="absolute left-[24%] top-[28%] w-[40%] h-[14%] -translate-y-1/2 rounded-2xl bg-gray-100 flex items-center justify-center text-[3%] text-gray-900">
                  {{ chatLeftText }}
                </div>
                <div class="absolute left-[36%] top-[52%] w-[40%] h-[14%] -translate-y-1/2 rounded-2xl bg-pink-300 flex items-center justify-center text-[3%] text-gray-900">
                  {{ chatRightText }}
                </div>
              </div>
              <div
                v-for="(el, idx) in (currentTemplate.elements || [])"
                :key="el.slotId"
                :data-slot-id="el.slotId"
                class="absolute group overflow-hidden flex items-center justify-center"
                :class="[slotImages[el.slotId] ? 'cursor-move' : '', getImageShape() === 'circle' ? 'rounded-full' : 'rounded-lg']"
                :style="{
                  left: `calc(${el.x}% - ${el.width / 2}%)`,
                  top: `calc(${el.y}% - ${el.height / 2}%)`,
                  width: `${el.width}%`,
                  height: `${el.height}%`,
                  transform: el.rotation ? `rotate(${el.rotation}deg)` : 'none',
                  transformOrigin: 'center center',
                  zIndex: el.zIndex ?? idx,
                  boxShadow: [
                    el.borderWidth && el.borderColor ? `0 0 0 ${el.borderWidth / 12}% ${el.borderColor}` : '',
                    el.shadow ? '0 4px 12px rgba(0, 0, 0, 0.2)' : '',
                  ].filter(Boolean).join(', ') || 'none',
                  backgroundColor: '#ffffff',
                }"
                @mousedown="slotImages[el.slotId] && onImageDragStart(el.slotId, $event)"
                @touchstart="slotImages[el.slotId] && onImageDragStart(el.slotId, $event)"
              >
                <template v-if="slotImages[el.slotId]">
                  <img
                    :src="slotImages[el.slotId]"
                    :alt="`槽位 ${el.slotId}`"
                    class="w-full h-full object-cover pointer-events-none select-none"
                    :style="{
                      objectPosition: `${getSlotPosition(el.slotId).x}% ${getSlotPosition(el.slotId).y}%`,
                      cursor: dragState.activeSlotId === el.slotId ? 'grabbing' : 'move',
                    }"
                    draggable="false"
                  />
                  <div class="absolute top-1 left-1 bg-black/50 text-white text-[10px] px-1.5 py-0.5 rounded pointer-events-none">
                    {{ el.slotId.replace('s', '') }}
                  </div>
                  <div
                    v-if="dragState.activeSlotId === el.slotId"
                    class="absolute top-1 right-1 bg-blue-500/80 text-white text-[10px] px-1.5 py-0.5 rounded pointer-events-none"
                  >
                    {{ Math.round(getSlotPosition(el.slotId).x) }}% · {{ Math.round(getSlotPosition(el.slotId).y) }}%
                  </div>
                </template>
                <template v-else>
                  <button
                    type="button"
                    class="w-full h-full flex flex-col items-center justify-center text-gray-400 hover:text-blue-500 transition"
                    @click="triggerUpload(el.slotId)"
                  >
                    <el-icon class="text-2xl mb-1"><PlusIcon /></el-icon>
                    <span class="text-xs">{{ isEn ? 'Upload' : '点击上传' }}</span>
                    <span class="text-[10px] mt-0.5 text-gray-400">{{ isEn ? 'Slot ' : '槽位 ' }}{{ el.slotId.replace('s', '') }}</span>
                  </button>
                </template>
                <input
                  type="file"
                  :ref="(elRef) => (fileInputs[el.slotId] = elRef as HTMLInputElement)"
                  accept="image/*"
                  class="hidden"
                  @change="(e) => handleSlotUpload(el.slotId, e)"
                />
              </div>
            </div>
          </div>

          <!-- 拼贴模板专用：独立的槽位操作面板（避免被叠加的卡片遮挡 hover 按钮） -->
          <div
            v-if="currentTemplate.chat"
            class="mb-3 grid grid-cols-1 md:grid-cols-2 gap-2"
          >
            <el-input v-model="chatLeftText" :placeholder="isEn ? 'Left message' : '左侧消息'" maxlength="30" show-word-limit />
            <el-input v-model="chatRightText" :placeholder="isEn ? 'Right message' : '右侧消息'" maxlength="30" show-word-limit />
          </div>
          <div
            v-if="!isFreeMode && currentTemplate.type === 'collage' && currentTemplate.elements && currentTemplate.elements.length"
            class="mt-3 bg-white border rounded-xl p-3"
          >
            <div class="text-xs text-gray-500 mb-2">{{ isEn ? 'Slot Controls (separate panel outside the canvas)' : '各槽位操作（画布外的独立面板，不受叠加影响）' }}</div>
            <div class="flex flex-wrap gap-2">
              <div
                v-for="el in currentTemplate.elements"
                :key="el.slotId"
                class="flex items-center gap-2 px-2 py-1.5 border rounded-lg bg-gray-50"
              >
                <span class="text-xs font-medium text-gray-700">
                  {{ isEn ? 'Slot ' : '槽位' }}{{ el.slotId.replace('s', '') }}
                </span>
                <template v-if="slotImages[el.slotId]">
                  <img
                    :src="slotImages[el.slotId]"
                    :alt="`${isEn ? 'Slot' : '槽位'} ${el.slotId}`"
                    class="w-8 h-8 object-cover rounded border"
                    :style="{ objectPosition: `${getSlotPosition(el.slotId).x}% ${getSlotPosition(el.slotId).y}%` }"
                  />
                </template>
                <template v-else>
                  <span class="w-8 h-8 rounded border border-dashed border-gray-300 flex items-center justify-center text-gray-400">
                    <el-icon><PlusIcon /></el-icon>
                  </span>
                </template>
                <el-tooltip :content="isEn ? 'Replace image' : '替换图片'" placement="top">
                  <el-button size="small" type="primary" @click="triggerUpload(el.slotId)" circle>
                    <el-icon><PlusIcon /></el-icon>
                  </el-button>
                </el-tooltip>
                <el-tooltip :content="isEn ? 'Delete' : '删除'" placement="top">
                  <el-button
                    size="small"
                    type="danger"
                    @click="removeSlotImage(el.slotId)"
                    :disabled="!slotImages[el.slotId]"
                    circle
                  >
                    <el-icon><DeleteIcon /></el-icon>
                  </el-button>
                </el-tooltip>
                <el-tooltip :content="isEn ? 'Reset position' : '重置位置'" placement="top">
                  <el-button
                    size="small"
                    type="warning"
                    @click="resetPosition(el.slotId)"
                    :disabled="!slotImages[el.slotId]"
                    circle
                  >
                    <el-icon><RefreshIcon /></el-icon>
                  </el-button>
                </el-tooltip>
              </div>
            </div>
          </div>

          <!-- 自由拼贴：图片列表面板（微调旋转/层级/替换/删除） -->
          <div v-if="isFreeMode && freeItems.length > 0" class="mt-3 bg-white border rounded-xl p-3">
            <div class="text-xs text-gray-500 mb-2">{{ isEn ? 'Image List (click to select, fine-tune rotation and layer order)' : '图片列表（点击选中画布中的图片，可微调旋转角度与层级）' }}</div>
            <div class="flex flex-col gap-2">
              <div
                v-for="(item, idx) in sortedFreeItems"
                :key="item.id"
                class="flex items-center gap-2 px-2 py-1.5 border rounded-lg bg-gray-50 flex-wrap cursor-pointer"
                :class="selectedFreeId === item.id ? 'border-blue-300 ring-1 ring-blue-400' : ''"
                @click="selectedFreeId = item.id"
              >
                <img
                  :src="item.src"
                  :alt="`${isEn ? 'Image' : '图片'} ${idx + 1}`"
                  class="w-8 h-8 object-cover rounded border"
                />
                <span class="text-xs font-medium text-gray-700 w-10">{{ isEn ? `#${idx + 1}` : `图${idx + 1}` }}</span>
                <span class="text-xs text-gray-400">{{ isEn ? 'Rotate' : '旋转' }}</span>
                <div class="flex items-center gap-2" @click.stop>
                  <el-slider
                    v-model="item.rotation"
                    :min="-180"
                    :max="180"
                    :step="1"
                    size="small"
                    class="w-28"
                  />
                  <span class="text-xs text-gray-500 w-11 text-right">{{ Math.round(item.rotation) }}°</span>
                </div>
                <div class="flex items-center gap-1 ml-auto flex-wrap" @click.stop>
                  <el-tooltip :content="isEn ? 'Bring to front' : '置顶'" placement="top">
                    <el-button size="small" text @click="freeLayerOp(item.id, 'top')">{{ isEn ? 'Top' : '置顶' }}</el-button>
                  </el-tooltip>
                  <el-tooltip :content="isEn ? 'Move up' : '上移一层'" placement="top">
                    <el-button size="small" text @click="freeLayerOp(item.id, 'up')">{{ isEn ? 'Up' : '上移' }}</el-button>
                  </el-tooltip>
                  <el-tooltip :content="isEn ? 'Move down' : '下移一层'" placement="top">
                    <el-button size="small" text @click="freeLayerOp(item.id, 'down')">{{ isEn ? 'Down' : '下移' }}</el-button>
                  </el-tooltip>
                  <el-tooltip :content="isEn ? 'Send to back' : '置底'" placement="top">
                    <el-button size="small" text @click="freeLayerOp(item.id, 'bottom')">{{ isEn ? 'Bottom' : '置底' }}</el-button>
                  </el-tooltip>
                  <el-tooltip :content="isEn ? 'Replace image' : '替换图片'" placement="top">
                    <el-button size="small" type="primary" circle @click="triggerFreeReplace(item.id)">
                      <el-icon><PlusIcon /></el-icon>
                    </el-button>
                  </el-tooltip>
                  <el-tooltip :content="isEn ? 'Delete' : '删除'" placement="top">
                    <el-button size="small" type="danger" circle @click="removeFreeItem(item.id)">
                      <el-icon><DeleteIcon /></el-icon>
                    </el-button>
                  </el-tooltip>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text v-if="isEn">
        <strong>Image Collage &amp; Puzzle</strong> uses a two-column layout: pick a template on the left, upload images into each slot on the right, and export a single merged image.<br /><br />
        <strong>How to use:</strong><br />
        1. Choose a grid template (2 to 16 slots) or switch to the Collage category (including <b>Free Collage</b>).<br />
        2. Upload an image into each slot; images auto-fit with cover mode.<br />
        3. Drag images to adjust framing. In Collage mode, use the slot panel below to replace, delete, or reset.<br />
        4. Click Download Merged for the composite PNG, or Download ZIP to include all original images.<br /><br />
        <strong>Free Collage:</strong> Upload unlimited images, drag to move, use the top handle to rotate (snaps to 45°), bottom-right handle to resize, and fine-tune layers below.<br /><br />
        <strong>Local &amp; Free:</strong> Everything runs locally in your browser with no watermarks.
      </el-text>
      <el-text v-else>
        <strong>图片拼图工具</strong>采用左右分栏设计：左侧选择模板，右侧给每个槽位独立上传图片，最终合成一张大图。<br /><br />
        <strong>使用方法：</strong><br />
        1. 在左侧选择一种拼图模板（如四宫格、朋友圈九宫格、电影海报等），或选「拼贴」分类下的<b>自由拼贴</b><br />
        2. 在右侧的每个槽位依次上传对应的图片（每张图片会被自动 cover 填充到槽位，<b>所见即所得</b>）<br />
        3. 上传后<b>可拖动图片调整显示位置</b>；拼贴模式下用下方独立的槽位操作面板进行替换/删除/重置<br />
        4. 点击「下载合并图」一键下载大图，或「打包 ZIP 下载」包含原图<br /><br />
        <strong>自由拼贴：</strong><br />
        图片数量不限，画布自动铺满右侧可用区域（随窗口大小变化，导出图片画幅与画布所见一致），支持多选上传 / 拖拽图片进画布 / 替换已有图片。点击图片选中后：<b>拖动</b>自由移动（图片始终完整保留在画布内，不会被拖出边界）、<b>顶部圆形手柄</b>任意旋转（靠近 45° 整数倍自动吸附摆正）、<b>右下角手柄</b>等比缩放、<b>右上角</b>快速删除；也可以在下方图片列表中微调旋转角度、调整层级（置顶/上移/下移/置底）。<br /><br />
        <strong>模板说明：</strong><br />
        提供两种风格：<b>网格模板</b>（整齐的等分排版，槽位数从 2 到 16 全覆盖，包含双图/三图/四图横竖排、方形网格、大图+小图、电影海报、朋友圈长图等数十种布局）和<b>拼贴卡片</b>（错位叠加、旋转角度、拍立得白边、阴影，部分元素可溢出画布边缘，类似参考图的「不规则排版」效果；第一个「自由拼贴」卡片可完全自定义排版）。<br /><br />
        <strong>纯前端处理：</strong>所有图片处理在浏览器本地完成，不会上传到服务器，保护你的隐私。<br /><br />
        <strong>完全免费：</strong>本工具完全免费使用，导出图片不会带任何水印。
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
.hidden {
  display: none;
}
</style>