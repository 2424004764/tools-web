<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted, computed, watch } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { ElMessage } from 'element-plus'
import {
  fetchAiMediaWorks,
  fetchAiMediaCategories,
  fetchAiMediaWork,
  fetchAiMediaCounts,
  type AiMediaWork,
  type AiMediaCategory,
} from '@/api/ai-media-works'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const info = reactive({ title: 'AI 媒体作品' })

// ============ 状态 ============
const loading = ref(false)
const list = ref<AiMediaWork[]>([])
const loadedCoverIds = reactive(new Set<number>())
const categories = ref<AiMediaCategory[]>([])
// 全局视频/图片总数（与当前筛选无关，挂在 tab 行展示）
const totalCounts = ref<{ total: number; video: number; image: number }>({
  total: 0,
  video: 0,
  image: 0,
})

// 当前筛选：null = 全部
const activeCategory = ref<string>('') // 空串 = 全部
const activeType = ref<'' | 'image' | 'video'>('') // 用 type 切换 tab

const pagination = ref({
  total: 0,
  page: 1,
  pageSize: 24,
  totalPages: 0,
  hasNext: false,
  hasPrev: false,
})

// ============ 详情弹窗 ============
const detailVisible = ref(false)
const selected = ref<AiMediaWork | null>(null)
const detailLoading = ref(false)

// 声音偏好：用户在详情弹窗里手动取消过静音后，本次会话内再打开视频自动带声音
const soundEnabled = ref(false)

// 原生控制条上的静音按钮/音量条会触发 volumechange，据此记录用户偏好
const onDetailVolumeChange = (e: Event) => {
  const v = e.target as HTMLVideoElement
  soundEnabled.value = !v.muted && v.volume > 0
}

// 详情视频起播：按声音偏好自动播放；带声音的自动播放被浏览器策略
// 拦截时（尚无用户交互），退回静音自动播放
const onDetailVideoReady = (e: Event) => {
  const v = e.target as HTMLVideoElement
  v.muted = !soundEnabled.value
  v.play().catch(() => {
    if (v.muted) return
    v.muted = true
    v.play().catch(() => {})
  })
}

let detailRequestId = 0

const openDetail = async (row: AiMediaWork) => {
  const reqId = ++detailRequestId
  selected.value = row // 先用列表数据即时显示
  detailVisible.value = true
  detailLoading.value = true
  try {
    const full = await fetchAiMediaWork(row.id)
    if (reqId === detailRequestId && detailVisible.value) {
      selected.value = full
    }
  } catch (e) {
    // 失败保持列表数据
  } finally {
    if (reqId === detailRequestId) {
      detailLoading.value = false
    }
  }
}

const closeDetail = () => {
  detailRequestId++
  detailVisible.value = false
  detailLoading.value = false
  selected.value = null
}

// ============ 加载 ============
const loadCategories = async () => {
  try {
    // 分类计数跟随当前类型筛选，避免"图片 tab 下分类显示 707 但列表为空"的误导
    categories.value = await fetchAiMediaCategories(activeType.value || undefined)
  } catch (e) {
    // 失败不阻塞
  }
}

// 拉取全局视频/图片总数（用于顶部 tab 旁的展示）
const loadTotalCounts = async () => {
  try {
    totalCounts.value = await fetchAiMediaCounts()
  } catch (e) {
    // 失败不阻塞，保持 0
  }
}

const loadList = async () => {
  loading.value = true
  try {
    const result = await fetchAiMediaWorks({
      page: pagination.value.page,
      pageSize: pagination.value.pageSize,
      category: activeCategory.value || undefined,
      type: activeType.value || undefined,
    })
    loadedCoverIds.clear()
    failedCoverIds.clear()
    list.value = result.list
    pagination.value = result.pagination
  } catch (e) {
    console.error('load ai-media-works fail', e)
  } finally {
    loading.value = false
  }
}

const handleCategoryChange = (name: string) => {
  activeCategory.value = name
  pagination.value.page = 1
  loadList()
}

const handleTypeChange = (t: '' | 'image' | 'video') => {
  activeType.value = t
  pagination.value.page = 1
  loadList()
  loadCategories() // 类型变了，分类计数同步刷新
}

// 清空筛选并落到指定类型（默认回到全部）
const resetFilters = (type: '' | 'image' | 'video' = '') => {
  activeCategory.value = ''
  activeType.value = type
  pagination.value.page = 1
  loadCategories()
  loadList()
}

const handlePageChange = (p: number) => {
  pagination.value.page = p
  loadList()
  // 滚到顶部
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// ============ 展示辅助 ============
const formatTime = (s: string) => {
  if (!s) return ''
  const d = new Date(s.replace(' ', 'T') + 'Z')
  if (Number.isNaN(d.getTime())) return s
  const now = Date.now()
  const diff = now - d.getTime()
  if (diff < 60_000) return isEn.value ? 'Just now' : '刚刚'
  if (diff < 3_600_000) return isEn.value ? `${Math.floor(diff / 60_000)}m ago` : `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return isEn.value ? `${Math.floor(diff / 3_600_000)}h ago` : `${Math.floor(diff / 3_600_000)} 小时前`
  if (diff < 7 * 86_400_000) return isEn.value ? `${Math.floor(diff / 86_400_000)}d ago` : `${Math.floor(diff / 86_400_000)} 天前`
  return d.toLocaleDateString(isEn.value ? 'en-US' : 'zh-CN')
}

const formatDuration = (sec: number | null) => {
  if (!sec || sec <= 0) return ''
  if (sec < 60) return `${sec}s`
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return s > 0 ? `${m}m${s}s` : `${m}m`
}

const markCoverLoaded = (id: number) => {
  loadedCoverIds.add(id)
}

// 是否支持真实 hover（触屏设备为 false，避免移动端触发 hover 播放）
const canHover = ref(true)

// 响应式：< 640px 视为手机端。手机端分页要简化（去掉 jumper、缩小按钮、限制页码按钮数），
// 否则页码太长会撑破容器出现整页横向滚动条。
const isMobile = ref(false)
const MOBILE_BREAKPOINT = 640
const updateIsMobile = () => {
  isMobile.value = typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT
}

// 视频封面 src：加 #t=0.1 让浏览器直接渲染视频首帧作为静态封面，
// 这样没有 thumbnail_url 的视频也能正常显示画面（而不是 CSS 占位）。
const videoCoverSrc = (item: AiMediaWork) => {
  if (!item.media_url || item.media_url.includes('#')) return item.media_url
  return `${item.media_url}#t=0.1`
}

// 悬浮播放中的视频 id（触屏设备不会进入，悬浮进度层只在这些视频上显示）
const hoverVideoIds = reactive(new Set<number>())
// 每个视频的实时播放进度：已播秒数 / 总秒数
const videoProgress = reactive<Record<number, { current: number; duration: number }>>({})

const handleVideoEnter = (item: AiMediaWork, e: Event) => {
  if (!canHover.value) return
  hoverVideoIds.add(item.id)
  ;(e.target as HTMLVideoElement).play().catch(() => {})
}

const handleVideoLeave = (item: AiMediaWork, e: Event) => {
  if (!canHover.value) return
  hoverVideoIds.delete(item.id)
  const v = e.target as HTMLVideoElement
  v.pause()
  v.currentTime = 0
  if (videoProgress[item.id]) videoProgress[item.id].current = 0
}

const onVideoTimeUpdate = (item: AiMediaWork, e: Event) => {
  const v = e.target as HTMLVideoElement
  if (!Number.isFinite(v.duration) || v.duration <= 0) return
  videoProgress[item.id] = { current: v.currentTime, duration: v.duration }
}

const videoProgressText = (id: number) => {
  const p = videoProgress[id]
  if (!p || !p.duration) return ''
  return `${p.current.toFixed(1)}s / ${p.duration.toFixed(1)}s`
}

const videoProgressPercent = (id: number) => {
  const p = videoProgress[id]
  if (!p || !p.duration) return 0
  return Math.min(100, (p.current / p.duration) * 100)
}

// 视频 src 真的彻底失败时（外链失效、iOS 黑屏等），用独立的失败集合触发 CSS 占位
const failedCoverIds = reactive(new Set<number>())

const onCoverError = (_e: Event, id: number) => {
  failedCoverIds.add(id)
  markCoverLoaded(id) // 让骨架消失
}

// 给图片做兜底（外链失效时显示占位）
const onImageError = (e: Event, coverId?: number) => {
  const img = e.target as HTMLImageElement
  if (img.dataset.fallback) return
  img.dataset.fallback = '1'
  if (coverId) markCoverLoaded(coverId)
  img.src =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#f3f4f6"/><text x="200" y="155" font-size="18" fill="#9ca3af" text-anchor="middle" font-family="sans-serif">图片加载失败</text></svg>',
    )
}

// 类型切换时的标签
const typeTabs: { value: '' | 'image' | 'video'; label: string; labelEn: string; icon: string }[] = [
  { value: '', label: '全部', labelEn: 'All', icon: '✦' },
  { value: 'image', label: '图片', labelEn: 'Images', icon: '🖼' },
  { value: 'video', label: '视频', labelEn: 'Videos', icon: '🎬' },
]

// 每个 tab 上直接展示该类型的作品总数，一眼看出某类型有没有数据
const tabCount = (t: '' | 'image' | 'video') => {
  if (t === '') return totalCounts.value.total
  return t === 'image' ? totalCounts.value.image : totalCounts.value.video
}

// 空状态文案：优先解释"某类型整体为空"的情况
const emptyText = computed(() => {
  if (activeType.value === 'image') {
    return totalCounts.value.image === 0
      ? (isEn.value ? 'No image works yet — all current works are videos' : '暂无图片作品，当前全部为视频作品')
      : (isEn.value ? 'No image works in this category' : '该分类下暂无图片作品')
  }
  if (activeType.value === 'video') {
    return totalCounts.value.video === 0
      ? (isEn.value ? 'No video works yet — all current works are images' : '暂无视频作品，当前全部为图片作品')
      : (isEn.value ? 'No video works in this category' : '该分类下暂无视频作品')
  }
  return activeCategory.value
    ? (isEn.value ? 'No works in this category' : '该分类下暂无作品')
    : (isEn.value ? 'No works yet' : '暂无作品')
})

// 空状态按钮：当前类型整体为空而另一类型有数据时，一键切过去
const emptyActionText = computed(() => {
  if (activeType.value === 'image' && totalCounts.value.image === 0 && totalCounts.value.video > 0)
    return isEn.value ? 'View Videos' : '查看视频作品'
  if (activeType.value === 'video' && totalCounts.value.video === 0 && totalCounts.value.image > 0)
    return isEn.value ? 'View Images' : '查看图片作品'
  return isEn.value ? 'View All Works' : '查看全部作品'
})

const handleEmptyAction = () => {
  if (activeType.value === 'image' && totalCounts.value.image === 0 && totalCounts.value.video > 0) {
    resetFilters('video')
  } else if (
    activeType.value === 'video' &&
    totalCounts.value.video === 0 &&
    totalCounts.value.image > 0
  ) {
    resetFilters('image')
  } else {
    resetFilters('')
  }
}

const currentCategoryName = computed(() => {
  if (!activeCategory.value) return isEn.value ? 'All Categories' : '全部分类'
  const c = categories.value.find((c) => c.name === activeCategory.value)
  return c ? c.name : activeCategory.value
})

// 开启弹窗时 body 锁滚动
watch(detailVisible, (v) => {
  if (typeof window.document === 'undefined') return
  window.document.body.style.overflow = v ? 'hidden' : ''
})

onMounted(() => {
  if (typeof window.matchMedia === 'function') {
    canHover.value = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  }
  updateIsMobile()
  window.addEventListener('resize', updateIsMobile)
  loadCategories()
  loadTotalCounts()
  loadList()
})

onUnmounted(() => {
  window.removeEventListener('resize', updateIsMobile)
  if (typeof window.document !== 'undefined') {
    window.document.body.style.overflow = ''
  }
})

function copyLink(item: any) {
  navigator.clipboard?.writeText(item.media_url)
  ElMessage.success(isEn.value ? 'Link copied' : '已复制链接')
}

function openOriginal(item: any) {
  const a = document.createElement('a')
  a.href = item.media_url
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  a.click()
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <!-- 顶部说明卡 -->
    <div class="px-4">
      <div class="rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 p-4 border border-indigo-100">
        <div class="flex items-center gap-2 mb-1">
          <span class="text-2xl">🎨</span>
          <h2 class="text-base font-semibold text-gray-800">{{ isEn ? 'AI Media Gallery' : 'AI 媒体作品画廊' }}</h2>
        </div>
        <p class="text-sm text-gray-600 leading-relaxed">
          {{ isEn ? 'A curated gallery of AI-generated images and videos, updated daily. Click any item to inspect its full prompt and original media.' : '汇集由免费 AI 工具（Agnes 等）生成的作品，每天定时更新。点击任意作品查看完整提示词与原图。' }}
        </p>
      </div>
    </div>

    <!-- 类型切换 -->
    <div class="px-4 mt-3">
      <div class="rounded-2xl bg-white p-3">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-sm text-gray-500 mr-2">{{ isEn ? 'Type' : '类型' }}</span>
          <button
            v-for="t in typeTabs"
            :key="t.value"
            class="px-3 py-1.5 rounded-lg text-sm transition-all"
            :class="
              activeType === t.value
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            "
            @click="handleTypeChange(t.value)"
          >
            <span class="mr-1">{{ t.icon }}</span>{{ isEn ? t.labelEn : t.label }}
            <span class="opacity-70 ml-0.5 tabular-nums">{{ tabCount(t.value) }}</span>
          </button>

          <span class="ml-auto text-xs text-gray-400">
            {{ isEn ? `${totalCounts.total} total · ` : `共 ${totalCounts.total} 个作品 · ` }}
            <span class="text-indigo-500">🎬 {{ isEn ? 'Videos' : '视频' }} {{ totalCounts.video }}</span>
            ·
            <span class="text-emerald-500">🖼 {{ isEn ? 'Images' : '图片' }} {{ totalCounts.image }}</span>
          </span>
        </div>
      </div>
    </div>

    <!-- 分类筛选 -->
    <div v-if="categories.length > 0" class="px-4 mt-3">
      <div class="rounded-2xl bg-white p-3">
        <div class="flex items-center gap-2 mb-2">
          <span class="text-sm text-gray-500">{{ isEn ? 'Category' : '分类' }}</span>
          <span class="text-xs text-gray-400">{{ isEn ? 'Current:' : '当前：' }} {{ currentCategoryName }}</span>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            class="px-3 py-1 rounded-full text-xs transition-all"
            :class="
              !activeCategory
                ? 'bg-gray-800 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            "
            @click="handleCategoryChange('')"
          >
            {{ isEn ? 'All' : '全部' }}
          </button>
          <button
            v-for="c in categories"
            :key="c.name"
            class="px-3 py-1 rounded-full text-xs transition-all"
            :class="
              activeCategory === c.name
                ? 'bg-gray-800 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            "
            @click="handleCategoryChange(c.name)"
          >
            {{ c.name }}
            <span class="opacity-60 ml-1">{{ c.count }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 列表 -->
    <div class="px-4 mt-3">
      <div v-loading="loading" class="rounded-2xl bg-white p-4">
        <div
          v-if="list.length === 0 && !loading"
          class="py-16 text-center text-gray-400"
        >
          <div class="text-5xl mb-2">📭</div>
          <p>{{ emptyText }}</p>
          <button
            v-if="activeType || activeCategory"
            class="mt-4 px-4 py-1.5 rounded-lg text-sm bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors"
            @click="handleEmptyAction"
          >
            {{ emptyActionText }}
          </button>
        </div>

        <div
          v-else
          class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3"
        >
          <div
            v-for="item in list"
            :key="item.id"
            class="group cursor-pointer rounded-xl overflow-hidden border border-gray-100 hover:border-indigo-300 hover:shadow-lg transition-all"
            @click="openDetail(item)"
          >
            <!-- 媒体预览 -->
            <div class="relative aspect-square bg-gray-100 overflow-hidden">
              <!-- 图片：<img> 标签 -->
              <img
                v-if="item.media_type === 'image'"
                :src="item.thumbnail_url || item.media_url"
                :alt="item.prompt"
                loading="lazy"
                class="w-full h-full object-cover group-hover:scale-105 transition-[transform,opacity] duration-300"
                :class="loadedCoverIds.has(item.id) ? 'opacity-100' : 'opacity-0'"
                @load="markCoverLoaded(item.id)"
                @error="onImageError($event, item.id)"
              />

              <!-- 视频：<video> 标签做静态封面（#t=0.1 让浏览器渲染首帧），
                   hover 时循环播放，离开时暂停回 0，hover-leave 仍能看到首帧 -->
              <video
                v-else
                :src="videoCoverSrc(item)"
                :poster="item.thumbnail_url || undefined"
                class="w-full h-full object-cover transition-opacity duration-300"
                :class="loadedCoverIds.has(item.id) ? 'opacity-100' : 'opacity-0'"
                muted
                loop
                playsinline
                webkit-playsinline
                disablepictureinpicture
                preload="metadata"
                @loadedmetadata="markCoverLoaded(item.id)"
                @loadeddata="markCoverLoaded(item.id)"
                @error="onCoverError($event, item.id)"
                @timeupdate="onVideoTimeUpdate(item, $event)"
                @mouseenter="handleVideoEnter(item, $event)"
                @mouseleave="handleVideoLeave(item, $event)"
              />

              <!-- 悬浮播放进度：已播放秒数/总秒数 + 进度条（pointer-events-none
                   避免挡住 video 的 mouseenter/mouseleave） -->
              <div
                v-if="hoverVideoIds.has(item.id) && videoProgress[item.id]"
                class="absolute inset-x-0 bottom-0 z-10 pointer-events-none bg-gradient-to-t from-black/70 via-black/35 to-transparent px-2 pt-4 pb-1.5"
              >
                <div class="h-0.5 rounded-full bg-white/25 overflow-hidden">
                  <div
                    class="h-full rounded-full bg-white/90"
                    :style="{ width: videoProgressPercent(item.id) + '%' }"
                  ></div>
                </div>
                <div class="mt-1 text-[10px] leading-none font-mono text-white/95 tabular-nums">
                  {{ videoProgressText(item.id) }}
                </div>
              </div>

              <!-- 视频 src 彻底失败时的 CSS 占位兜底 -->
              <div
                v-if="item.media_type === 'video' && failedCoverIds.has(item.id)"
                class="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900"
              >
                <div
                  class="w-14 h-14 rounded-full bg-white/15 backdrop-blur flex items-center justify-center mb-2 shadow-lg ring-1 ring-white/10"
                >
                  <svg viewBox="0 0 24 24" width="28" height="28" fill="white" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
                <span class="text-[10px] tracking-[0.2em] text-white/60">VIDEO</span>
              </div>

              <!-- 加载骨架（资源还没回来的时候显示） -->
              <div
                v-if="!loadedCoverIds.has(item.id)"
                class="cover-skeleton absolute inset-0 flex items-center justify-center pointer-events-none"
                aria-hidden="true"
              >
                <span class="cover-loading-dot"></span>
                <span class="ml-2 text-xs font-medium text-gray-400">{{ isEn ? 'Loading cover' : '封面加载中' }}</span>
              </div>

              <!-- 视频时长角标 -->
              <div
                v-if="item.media_type === 'video'"
                class="absolute top-2 left-2 bg-black/60 text-white text-xs px-1.5 py-0.5 rounded"
              >
                ▶ {{ formatDuration(item.duration) || (isEn ? 'Video' : '视频') }}
              </div>
              <!-- 分类角标 -->
              <div
                class="absolute top-2 right-2 bg-white/90 text-gray-700 text-xs px-1.5 py-0.5 rounded"
              >
                {{ item.category }}
              </div>
            </div>

            <!-- 文字信息 -->
            <div class="p-2">
              <p
                class="text-xs text-gray-700 line-clamp-2 leading-snug"
                :title="item.prompt"
              >
                {{ item.prompt }}
              </p>
              <div class="flex items-center justify-between mt-1.5">
                <span class="text-xs text-gray-400">{{ formatTime(item.created_at) }}</span>
                <span v-if="item.model_name" class="text-xs text-indigo-500 truncate ml-2 max-w-[60%]">
                  {{ item.model_name }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- 分页：移动端简化布局（去掉 jumper、缩小按钮、限制页码按钮数到 5），
             并用 overflow-x-auto 兜底，避免页码过多时把整个页面撑出横向滚动条 -->
        <div v-if="pagination.totalPages > 1" class="mt-6 px-1 overflow-x-auto">
          <div class="flex justify-center min-w-fit">
            <el-pagination
              :current-page="pagination.page"
              :page-size="pagination.pageSize"
              :total="pagination.total"
              :page-count="pagination.totalPages"
              :pager-count="5"
              :layout="isMobile ? 'prev, pager, next' : 'prev, pager, next, jumper'"
              :small="isMobile"
              :background="true"
              @current-change="handlePageChange"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- 详情弹窗：居中弹窗，媒体大图在上占满，说明放到下方 -->
    <el-dialog
      v-model="detailVisible"
      :show-close="false"
      width="min(1100px, 94vw)"
      align-center
      destroy-on-close
      class="aimw-dialog"
      @close="closeDetail"
    >
      <div
        v-if="selected"
        v-loading="detailLoading"
        class="relative flex flex-col h-[82vh] md:h-[86vh] overflow-hidden bg-white"
      >
        <!-- 媒体区：占满剩余全部空间，图片/视频 object-contain 尽量大 -->
        <div class="flex-1 min-h-0 bg-black flex items-center justify-center relative">
          <!-- 关闭按钮悬浮在媒体区右上角 -->
          <button type="button" class="aimw-close" :aria-label="isEn ? 'Close' : '关闭'" @click="closeDetail">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6L6 18"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
              />
            </svg>
          </button>

          <img
            v-if="selected.media_type === 'image'"
            :src="selected.media_url"
            :alt="selected.prompt"
            class="w-full h-full object-contain"
            @error="onImageError"
          />
          <video
            v-else
            :src="selected.media_url"
            :poster="selected.thumbnail_url || undefined"
            controls
            :muted="!soundEnabled"
            loop
            playsinline
            webkit-playsinline
            @loadeddata="onDetailVideoReady"
            @volumechange="onDetailVolumeChange"
            class="w-full h-full object-contain"
          />
        </div>

        <!-- 说明区：固定在媒体下方，最多占 1/3 左右高度，内部滚动 -->
        <div
          class="shrink-0 border-t border-gray-100 bg-white flex flex-col max-h-[42vh] md:max-h-[34vh]"
        >
          <!-- 滚动正文 -->
          <div class="flex-1 min-h-0 overflow-y-auto p-4 md:p-5">
            <div class="flex flex-wrap items-center gap-2 mb-2">
              <el-tag size="small" type="primary" effect="plain">{{ selected.category }}</el-tag>
              <el-tag v-if="selected.media_type === 'video'" size="small" type="warning" effect="plain">
                🎬 {{ isEn ? 'Video' : '视频' }}
              </el-tag>
              <el-tag v-else size="small" type="success" effect="plain">🖼 {{ isEn ? 'Image' : '图片' }}</el-tag>
              <span v-if="selected.model_name" class="text-xs text-indigo-500">
                {{ selected.model_name }}
              </span>
            </div>

            <h3 class="text-xs font-semibold text-gray-500 mb-1.5">{{ isEn ? 'Prompt' : '提示词（Prompt）' }}</h3>
            <div
              class="text-sm text-gray-700 leading-relaxed bg-gray-50 rounded-lg p-3 mb-3 whitespace-pre-wrap break-words"
            >
              {{ selected.prompt }}
            </div>

            <el-descriptions :column="isMobile ? 1 : 3" border size="small">
              <el-descriptions-item v-if="selected.model_name" :label="isEn ? 'Model' : '模型'">
                {{ selected.model_name }}
              </el-descriptions-item>
              <el-descriptions-item :label="isEn ? 'Category' : '分类'">
                {{ selected.category }}
              </el-descriptions-item>
              <el-descriptions-item v-if="selected.width && selected.height" :label="isEn ? 'Size' : '尺寸'">
                {{ selected.width }} × {{ selected.height }}
              </el-descriptions-item>
              <el-descriptions-item v-if="selected.duration" :label="isEn ? 'Duration' : '时长'">
                {{ formatDuration(selected.duration) }}
              </el-descriptions-item>
              <el-descriptions-item :label="isEn ? 'Views' : '浏览'">
                {{ isEn ? selected.view_count : `${selected.view_count} 次` }}
              </el-descriptions-item>
              <el-descriptions-item :label="isEn ? 'Time' : '时间'">
                {{ formatTime(selected.created_at) }}
              </el-descriptions-item>
            </el-descriptions>
          </div>

          <!-- 固定操作栏：始终位于说明区底部，不随正文滚动 -->
          <div class="shrink-0 border-t border-gray-100 px-4 md:px-5 py-3 bg-white">
            <div class="flex items-center gap-2">
              <el-button type="primary" size="small" @click="copyLink(selected)">
                {{ isEn ? 'Copy Link' : '复制链接' }}
              </el-button>
              <el-button size="small" @click="openOriginal(selected)">
                {{ isEn ? 'Open Original' : '打开原图' }}
              </el-button>
              <span class="ml-auto text-xs text-gray-400 hidden md:inline">{{ isEn ? 'Press ESC to close' : '按 ESC 关闭' }}</span>
              <el-button size="small" class="md:!hidden" @click="closeDetail">
                {{ isEn ? 'Close' : '关闭' }}
              </el-button>
            </div>
          </div>
        </div>
      </div>
    </el-dialog>

    <ToolDetail :title="isEn ? 'About' : '关于'">
      <el-text>
        {{ isEn ? 'This gallery showcases AI-generated images and videos updated daily. All metadata is stored in Cloudflare D1. For feedback, please reach out via the footer contact link.' : '本页面展示由免费 AI 模型（如 Agnes 等）自动生成的图片与视频。作品由后台定时任务每日推送，所有数据存储在 Cloudflare D1 中。如对作品有意见，请通过页脚联系方式反馈。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.cover-skeleton {
  background: linear-gradient(110deg, #f3f4f6 25%, #e5e7eb 42%, #f3f4f6 58%);
  background-size: 200% 100%;
  animation: cover-shimmer 1.4s ease-in-out infinite;
}

/* 详情弹窗关闭按钮：悬浮在媒体区右上角，移动端也必然可见 */
.aimw-close {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 20;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  color: #fff;
  background: rgba(0, 0, 0, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(4px);
  cursor: pointer;
  transition: background-color 0.2s;
}

.aimw-close:hover {
  background: rgba(0, 0, 0, 0.78);
}

.cover-loading-dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 9999px;
  background-color: #a5b4fc;
  animation: cover-pulse 1s ease-in-out infinite;
}

@keyframes cover-shimmer {
  to {
    background-position-x: -200%;
  }
}

@keyframes cover-pulse {
  50% {
    transform: scale(1.35);
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cover-skeleton,
  .cover-loading-dot {
    animation: none;
  }
}
</style>

<!-- el-dialog 的根节点在 body 上，需要非 scoped 样式 -->
<style>
.aimw-dialog {
  --el-dialog-padding-primary: 0;
  border-radius: 16px;
  overflow: hidden;
}

.aimw-dialog .el-dialog__header {
  display: none;
}

.aimw-dialog .el-dialog__body {
  padding: 0;
}
</style>
