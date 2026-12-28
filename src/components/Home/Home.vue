<script setup lang="ts">
// 首页：热门资讯 + 最近使用 + 我的收藏 + 全部分类工具网格
// 侧边栏点击分类 → 锚点滚动到首页对应分区（?value=cate_X），滚动时同步高亮侧边栏
import { onMounted, onUnmounted, ref, computed, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import IconSearch from '~icons/ep/search'
import { siteIntro } from '@/site-intro.js'
import IconClock from '~icons/ep/clock'
import IconStarFilled from '~icons/ep/star-filled'
import IconStar from '~icons/ep/star'
import IconClose from '~icons/ep/close'
import IconTop from '~icons/ep/top'
import IconRank from '~icons/ep/rank'
import IconLoading from '~icons/ep/loading'
import IconArrowDown from '~icons/ep/arrow-down'
import { useToolsStore } from '@/store/modules/tools'
import { useUserStore } from '@/store/modules/user'
import { useComponentStore } from '@/store/modules/component'
import { useSpriteLogo } from '@/components/Tools/useSpriteLogo'
import { useHotSort } from '@/composables/useHotSort'
import { getCateIcon } from './cateIcons'
import { defineAsyncComponent } from 'vue'
const HotList = defineAsyncComponent(() => import('./HotList.vue'))
const newsDialog = ref<HTMLDialogElement>()
const newsLoaded = ref(false)
function openNews() {
  newsLoaded.value = true
  newsDialog.value?.showModal()
}
import { useI18n } from 'vue-i18n'
import { useLocale } from '@/i18n'
import { localizeCategoryName, localizeToolTitle, localizeToolDesc } from '@/i18n/tools'

const { t } = useI18n()
const { isEn } = useLocale()
const bannerIntro = computed(() => isEn.value ? siteIntro.en : siteIntro.zh)
import { fetchRecentUsedTools } from '@/utils/tool-usage'
import type { RecentTool } from '@/utils/tool-usage'
import {
  fetchFavoriteToolUrls,
  addFavoriteTool,
  removeFavoriteTool,
  normalizeToolUrl,
} from '@/api/favorite-tools'
import { ElMessage } from 'element-plus'

const toolsStore = useToolsStore()
const userStore = useUserStore()
const componentStore = useComponentStore()

// 站点介绍（Google OAuth 应用验证要求首页清晰说明应用用途）：应用名与工具总数
const appTitle = import.meta.env.VITE_APP_TITLE || '一方工具箱'
const totalTools = computed(() => toolsStore.cates.reduce((n, c) => n + (c.list?.length || 0), 0))

// ============ 站点介绍折叠 ============
// 描述默认最多显示两行，超出部分收起，由「查看更多」展开 / 「收起」折叠
const INTRO_CLAMP_CLASS = 'line-clamp-2'
const introBodyRef = ref<HTMLElement | null>(null)
const introExpanded = ref(false)
// 描述是否超出两行（超出才展示展开按钮）：量高后才知道，宽度、工具总数变化都会影响行数
const introOverflowing = ref(false)
let introResizeObserver: ResizeObserver | null = null

// 折叠态下各内核对 line-clamp 元素的 scrollHeight 实现不一，不拿它判断是否溢出；
// 改为在同一任务内同步切到折叠态量一次高度再还原（中途不重绘，不会闪烁）
const measureIntroOverflow = () => {
  const el = introBodyRef.value
  if (!el) return
  const wasClamped = el.classList.contains(INTRO_CLAMP_CLASS)
  el.classList.add(INTRO_CLAMP_CLASS)
  const clampedHeight = el.getBoundingClientRect().height
  el.classList.remove(INTRO_CLAMP_CLASS)
  const fullHeight = el.getBoundingClientRect().height
  if (wasClamped) el.classList.add(INTRO_CLAMP_CLASS)
  introOverflowing.value = fullHeight > clampedHeight + 1
}

// 分类工具「按使用热度排序」（数据由接口在服务端排好序，前端只重排展示）
const { ensureHotOrder, hotLoading, isHot, toggleHot, applyHotSort } = useHotSort()
const route = useRoute()
const router = useRouter()

// 首页直接消费的 toolsStore.cates 必须自己保证已加载，不依赖 Left.vue 的副作用 onMounted
const ensureCatesLoaded = async () => {
  if (toolsStore.cates.length > 0) return
  try {
    await toolsStore.getToolCate()
  } catch (error: any) {
    console.warn('[Home] 工具列表加载失败：', error?.message || error)
  }
}

const showBackTop = ref(false)

// 「最近使用」：仅登录用户可见，最多展示 8 个去重工具
const recentTools = ref<RecentTool[]>([])
const recentLoading = ref(false)

const ensureRecentLoaded = async () => {
  if (!userStore.getLoginStatus) {
    recentTools.value = []
    return
  }
  // 仅短路正在进行的请求；不缓存结果，方便每次回首页拉最新
  if (recentLoading.value) return
  recentLoading.value = true
  try {
    recentTools.value = await fetchRecentUsedTools()
  } catch (err: any) {
    console.warn('[Home] 最近使用加载失败：', err?.message || err)
    recentTools.value = []
  } finally {
    recentLoading.value = false
  }
}

// 把秒级时间戳格式化为「xx 分钟前 / xx 小时前 / xx 天前」
const formatRelativeTime = (sec: number): string => {
  if (!sec || Number.isNaN(sec)) return ''
  const diff = Math.floor(Date.now() / 1000 - sec)
  if (diff < 60) return isEn.value ? 'just now' : '刚刚'
  if (diff < 3600) return isEn.value ? `${Math.floor(diff / 60)}m ago` : `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return isEn.value ? `${Math.floor(diff / 3600)}h ago` : `${Math.floor(diff / 3600)} 小时前`
  if (diff < 86400 * 30) return isEn.value ? `${Math.floor(diff / 86400)}d ago` : `${Math.floor(diff / 86400)} 天前`
  // 超过 30 天显示具体日期
  const d = new Date(sec * 1000)
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`
}

// 把工具 url 投影到 toolsStore.cates 上对应的工具条目（用于渲染 logo / 标题）。
// 收藏 url 在 API 层已去尾斜杠，tools.ts 的 url 大多带尾斜杠，这里两侧都归一后再比较
const lookupToolInfo = (toolUrl: string) => {
  const want = normalizeToolUrl(toolUrl)
  for (const cate of toolsStore.cates) {
    for (const tool of cate.list || []) {
      if (normalizeToolUrl(tool.url) === want) return tool
    }
  }
  return null
}

// Stable launch targets while the public list is loading. The API overrides disabled entries.
const shortcuts = [
  ['/json/', 'JSON 格式化'], ['/image-compress/', '图片压缩'], ['/qrcode/', '二维码生成'],
  ['/pdf-merge-split/', 'PDF 合并拆分'], ['/timetran/', '时间戳转换'], ['/base64/', 'Base64 编解码'],
]
// Apply aggregate ranking on the next visit so targets never move under a pointer.
try {
  const order: string[] = JSON.parse(localStorage.getItem('publicToolOrder') || '[]')
  const rank = new Map(order.map((url, i) => [url, i]))
  shortcuts.sort(([a], [b]) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity))
} catch { /* keep the default order */ }
onMounted(() => {
  window.setTimeout(() => void ensureHotOrder().catch(() => {}), 6000)
})
const quickTools = computed(() => shortcuts.filter(([url]) => !toolsStore.isToolDisabled(url)))


// ============ 我的收藏 ============
// favoriteList 按收藏时间倒序（后端返回顺序），收藏条直接用；
// favoriteUrls 是同数据的 Set，卡片星标 O(1) 判断。未登录两者为空。
const favoriteList = ref<string[]>([])
const favoriteUrls = ref<Set<string>>(new Set())

const isFavorited = (toolUrl: string) =>
  favoriteUrls.value.has(normalizeToolUrl(toolUrl))

const ensureFavoritesLoaded = async () => {
  if (!userStore.getLoginStatus) {
    favoriteList.value = []
    favoriteUrls.value = new Set()
    return
  }
  try {
    const urls = await fetchFavoriteToolUrls()
    favoriteList.value = urls
    favoriteUrls.value = new Set(urls)
  } catch (err: any) {
    console.warn('[Home] 收藏加载失败：', err?.message || err)
  }
}

// 收藏/取消收藏（卡片星标 + 收藏条移除按钮共用）。未登录点击提示「登录后可用」
const toggleFavorite = async (rawUrl: string) => {
  if (!userStore.getLoginStatus) {
    ElMessage.warning('登录后即可收藏工具')
    return
  }
  const toolUrl = normalizeToolUrl(rawUrl)
  const favorited = favoriteUrls.value.has(toolUrl)
  // 乐观更新，失败回滚
  if (favorited) {
    favoriteUrls.value.delete(toolUrl)
    favoriteList.value = favoriteList.value.filter((u) => u !== toolUrl)
  } else {
    favoriteUrls.value.add(toolUrl)
    favoriteList.value = [toolUrl, ...favoriteList.value]
  }
  try {
    if (favorited) {
      await removeFavoriteTool(toolUrl)
      ElMessage.success('已取消收藏')
    } else {
      await addFavoriteTool(toolUrl)
      ElMessage.success('已收藏')
    }
  } catch {
    if (favorited) {
      favoriteUrls.value.add(toolUrl)
      favoriteList.value = [toolUrl, ...favoriteList.value]
    } else {
      favoriteUrls.value.delete(toolUrl)
      favoriteList.value = favoriteList.value.filter((u) => u !== toolUrl)
    }
  }
}

const scrollToTop = () => {
  if (!isHomeScrollActive()) return
  const taskId = beginHomeScrollTask()
  pendingScrollRestore.value = 0
  void router.replace({ path: '/', query: {} })
  const scrollTop = document.documentElement.scrollTop || document.body.scrollTop
  if (scrollTop <= 0) return
  const step = () => {
    if (!isHomeScrollTaskActive(taskId)) return
    const current = document.documentElement.scrollTop || document.body.scrollTop
    if (current <= 0) return
    const distance = Math.max(current / 12, 3)
    document.documentElement.scrollTop = current - distance
    document.body.scrollTop = current - distance
    scheduleScrollFrame(step)
  }
  scheduleScrollFrame(step)
}

// 首页的恢复/锚点滚动可能跨越多个异步帧；离开首页后必须让这些任务整体失效，
// 否则旧 Home 实例会在工具页挂载后继续写 window.scrollTo。
let homeMounted = false
let scrollTaskGeneration = 0
const pendingScrollFrames = new Set<number>()
interface PendingScrollDelay {
  id: number
  resolve: () => void
}
const pendingScrollDelays = new Set<PendingScrollDelay>()
const restoreCancelCleanups = new Set<() => void>()

const isHomeScrollActive = () => homeMounted && route.path === '/'
const isHomeScrollTaskActive = (taskId: number) => isHomeScrollActive() && taskId === scrollTaskGeneration

const scheduleScrollFrame = (callback: () => void) => {
  let frameId = 0
  frameId = window.requestAnimationFrame(() => {
    pendingScrollFrames.delete(frameId)
    callback()
  })
  pendingScrollFrames.add(frameId)
  return frameId
}

const waitForScrollDelay = (ms: number) => new Promise<void>((resolve) => {
  let pending!: PendingScrollDelay
  let settled = false
  const settle = () => {
    if (settled) return
    settled = true
    pendingScrollDelays.delete(pending)
    resolve()
  }
  pending = {
    id: window.setTimeout(settle, ms),
    resolve: settle,
  }
  pendingScrollDelays.add(pending)
})

const clearRestoreCancelListeners = () => {
  for (const cleanup of Array.from(restoreCancelCleanups)) cleanup()
}

const cancelHomeScrollTasks = () => {
  scrollTaskGeneration += 1
  for (const frameId of Array.from(pendingScrollFrames)) {
    window.cancelAnimationFrame(frameId)
    pendingScrollFrames.delete(frameId)
  }
  for (const pending of Array.from(pendingScrollDelays)) {
    window.clearTimeout(pending.id)
    pending.resolve()
  }
  clearRestoreCancelListeners()
  if (scrollTimer !== null) {
    window.cancelAnimationFrame(scrollTimer)
    scrollTimer = null
  }
  isScrollingToAnchor.value = false
  pendingScrollAnchor.value = ''
  // 立即打断可能仍在运行的原生 smooth scroll，但保持离开前的当前位置，
  // 让路由层随后负责把工具页归零。
  if (homeMounted) {
    window.scrollTo({ left: window.scrollX, top: window.scrollY, behavior: 'auto' })
  }
}

const beginHomeScrollTask = () => {
  cancelHomeScrollTasks()
  return scrollTaskGeneration
}

const getAnchorScrollY = (anchor: string) => {
  const el = document.getElementById(anchor)
  if (!el) return null
  const headerOffset = window.matchMedia('(max-width: 768px)').matches ? 64 : 24
  const y = window.scrollY + el.getBoundingClientRect().top - headerOffset
  const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  return Math.max(0, Math.min(Math.round(y), maxY))
}

const jumpToAnchor = (anchor: string) => {
  const y = getAnchorScrollY(anchor)
  if (y == null) return false
  window.scrollTo({ left: 0, top: y, behavior: 'auto' })
  return true
}

const scrollToAnchor = async () => {
  if (!isHomeScrollActive()) return
  const v = route.query?.value as any
  const anchor = Array.isArray(v) ? v[0] : v
  if (typeof anchor !== 'string' || !anchor) return

  // 如果是滚动触发的路由更新，不执行 scrollIntoView，避免循环
  if (isScrollTriggeredUpdate.value) return

  const taskId = beginHomeScrollTask()
  pendingScrollRestore.value = 0

  // 暂时禁用滚动监听（双重门控），避免循环触发
  isScrollListenerActive.value = false
  isScrollingToAnchor.value = true
  pendingScrollAnchor.value = anchor
  componentStore.setActiveCategory(anchor)

  await nextTick()
  if (!isHomeScrollTaskActive(taskId)) return
  // 等待目标锚点元素渲染：cates 是异步加载的，刷新场景下首次调用时元素可能尚未挂载。
  // 最多等 2s，期间每 50ms 重试一次；任务失效后立即停止，不再触碰全局滚动。
  const waitStart = Date.now()
  while (!document.getElementById(anchor) && Date.now() - waitStart < 2000) {
    if (!isHomeScrollTaskActive(taskId)) return
    await waitForScrollDelay(50)
  }

  if (!isHomeScrollTaskActive(taskId)) return
  // 热门资讯 / 最近使用会异步撑开页面高度，只滚一次会停在顶部。
  // 按元素当前位置计算 scrollY，避免 scrollIntoView 在高度变化时滚过头。
  jumpToAnchor(anchor)
  const correctionDelays = [120, 360, 720]
  for (const delay of correctionDelays) {
    await waitForScrollDelay(delay)
    if (!isHomeScrollTaskActive(taskId)) return
    jumpToAnchor(anchor)
  }

  if (!isHomeScrollTaskActive(taskId)) return
  isScrollingToAnchor.value = false
  isScrollListenerActive.value = true
  pendingScrollAnchor.value = ''
  if (componentStore.activeCategory !== anchor) {
    componentStore.setActiveCategory(anchor)
  }
}

// ============ 刷新后精确恢复滚动位置 ============
// 仅 F5 刷新（navigation type === 'reload'）时恢复像素级位置；
// SPA 站内导航（如详情页「返回」跳 /?value=cate_X）仍走锚点定位
const HOME_SCROLL_KEY = 'home_scroll_restore_y'

const isReloadNavigation = () => {
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    return nav ? nav.type === 'reload' : (performance as any).navigation?.type === 1
  } catch {
    return false
  }
}

// >0 表示有待恢复的滚动位置（本次挂载内消费一次）
const pendingScrollRestore = ref(0)

const onPageHide = () => {
  if (route.path !== '/') return
  try {
    sessionStorage.setItem(HOME_SCROLL_KEY, String(window.scrollY))
  } catch {
    // sessionStorage 不可用（隐私模式等）时静默忽略
  }
}

// 等分类列表渲染完成后恢复保存的滚动位置。
// 注意：热门资讯 / 最近使用 / 收藏条都是异步渲染的，恢复后页面高度还会变化把内容顶偏，
// 所以恢复后 2s 内做多次校正回填；期间用户主动滚动（滚轮/触摸/按键）立即交还控制权
const restoreScrollWhenReady = async () => {
  const y = pendingScrollRestore.value
  if (!y || !isHomeScrollActive()) return
  const taskId = beginHomeScrollTask()
  // 取消监听要在等 cates 之前就挂上：用户在任何时刻主动滚动都立即交还控制权
  let cancelled = false
  const removeCancelListeners = () => {
    window.removeEventListener('wheel', onCancel)
    window.removeEventListener('touchmove', onCancel)
    window.removeEventListener('keydown', onCancel)
    restoreCancelCleanups.delete(removeCancelListeners)
  }
  const onCancel = () => {
    cancelled = true
    cancelHomeScrollTasks()
    if (isHomeScrollActive()) {
      pendingScrollRestore.value = 0
      isScrollListenerActive.value = true
      try {
        sessionStorage.removeItem(HOME_SCROLL_KEY)
      } catch {
        // 静默
      }
    }
  }
  window.addEventListener('wheel', onCancel, { once: true, passive: true })
  window.addEventListener('touchmove', onCancel, { once: true, passive: true })
  window.addEventListener('keydown', onCancel, { once: true })
  restoreCancelCleanups.add(removeCancelListeners)

  const finish = () => {
    if (!isHomeScrollTaskActive(taskId)) return
    removeCancelListeners()
    pendingScrollRestore.value = 0
    try {
      sessionStorage.removeItem(HOME_SCROLL_KEY)
    } catch {
      // 静默
    }
    // 校正结束后再激活滚动监听（恢复/校正产生的滚动事件不回写 URL）
    isScrollListenerActive.value = true
  }

  const waitStart = Date.now()
  while (toolsStore.cates.length === 0 && Date.now() - waitStart < 3000) {
    if (!isHomeScrollTaskActive(taskId) || cancelled) return
    await waitForScrollDelay(50)
  }
  if (!isHomeScrollTaskActive(taskId) || cancelled) return
  await nextTick()
  if (!isHomeScrollTaskActive(taskId) || cancelled) return

  scheduleScrollFrame(() => {
    if (!isHomeScrollTaskActive(taskId) || cancelled) return
    window.scrollTo(0, y)
  })
  // 首次恢复后页面高度仍会随异步区块变化，按间隔校正回填
  const correctionDelays = [500, 1100, 1800]
  for (const delay of correctionDelays) {
    await waitForScrollDelay(delay)
    if (!isHomeScrollTaskActive(taskId) || cancelled) return
    window.scrollTo(0, y)
  }
  if (!isHomeScrollTaskActive(taskId) || cancelled) return
  window.scrollTo(0, y)
  finish()
}

// 滚动监听相关
const isScrollListenerActive = ref(false)
// 标记是否是滚动触发的路由更新（避免循环）
const isScrollTriggeredUpdate = ref(false)
// 标记是否正在执行 scrollToAnchor（scrollIntoView 产生的滚动事件不触发 URL 变更）
const isScrollingToAnchor = ref(false)
// 记录正在滚动到的目标锚点，用于 handleScroll 比对以避免在安全期结束后误触发 URL 回写
const pendingScrollAnchor = ref('')

// 滚动监听函数
const handleScroll = () => {
  // Home 卸载后，路由切换/归零产生的 scroll 事件不应再污染首页状态。
  if (!homeMounted || route.path !== '/') return
  showBackTop.value = (window.pageYOffset || document.documentElement.scrollTop) > 300
  try {
    sessionStorage.setItem('home_last_scroll_y', String(window.pageYOffset || document.documentElement.scrollTop || 0))
  } catch { /* 隐私模式等场景静默忽略 */ }
  if (!isScrollListenerActive.value) return
  // 用户刚在侧边栏点击分类（Left 设置的共享锁），暂时跳过滚动监听
  if (componentStore.navClickLockUntil > Date.now()) return
  // scrollToAnchor 产生的平滑滚动事件不触发 URL 变更，避免与版本守卫形成硬刷循环
  if (isScrollingToAnchor.value) return

  const categories = toolsStore.cates
  if (categories.length === 0) return

  // 获取当前滚动位置
  const scrollTop = window.pageYOffset || document.documentElement.scrollTop

  // 查找当前可视区域内的分类
  let activeCategory = ''

  for (const cate of categories) {
    const element = document.getElementById(`cate_${cate.id}`)
    if (element) {
      const rect = element.getBoundingClientRect()
      const elementTop = scrollTop + rect.top

      // 如果分类标题在视窗顶部以下100px范围内，则认为是当前活跃分类
      if (elementTop <= scrollTop + 100) {
        activeCategory = `cate_${cate.id}`
      } else {
        break
      }
    }
  }

  // 滚回顶部（首个分类区之上，检测不到活跃分类）：清掉滚动联动写入的 ?value=cate_X，
  // 否则停留在顶部时刷新，会按残留的旧锚点重新定位而不是回到首页顶部
  if (!activeCategory) {
    if (componentStore.activeCategory) {
      componentStore.setActiveCategory('')
    }
    if (route.query?.value) {
      // 标记为滚动触发的更新，避免被当作菜单导航拉起锚点定位
      isScrollTriggeredUpdate.value = true
      router.replace({ path: '/' }).finally(() => {
        isScrollTriggeredUpdate.value = false
      })
    }
    return
  }

  // 如果检测到的活跃分类与正在滚向的目标一致，跳过 URL 更新
  // 避免残余滚动事件又把 URL 改写成不同值（本组件 scrollToAnchor 或 Left 同锚点直滚时设置）
  const anchorLock = pendingScrollAnchor.value || componentStore.anchorScrollTarget
  if (anchorLock && activeCategory === anchorLock) return

  // 更新活跃分类和URL
  if (activeCategory && activeCategory !== componentStore.activeCategory) {
    componentStore.setActiveCategory(activeCategory)
    // 同步更新URL地址栏
    const currentValue = route.query?.value as string
    if (currentValue !== activeCategory) {
      // 标记这是滚动触发的更新
      isScrollTriggeredUpdate.value = true
      // 使用 replace 避免添加历史记录；finally 确保导航完成后才复位标志位
      router.replace({
        path: "/",
        query: { value: activeCategory }
      }).finally(() => {
        isScrollTriggeredUpdate.value = false
      })
    }
  }
}

// 防抖处理
let scrollTimer: number | null = null
const throttledHandleScroll = () => {
  if (scrollTimer) return
  scrollTimer = window.requestAnimationFrame(() => {
    handleScroll()
    scrollTimer = null
  })
}

// 跳转锚点由 Left.vue 统一处理：改写 ?value=cate_X 后由本组件 watch(route.query.value) → scrollToAnchor 定位

onMounted(async () => {
  homeMounted = true
  await nextTick()

  // 站点介绍折叠：量一次高度，并盯住宽度变化（折叠后的行数随宽度变）
  measureIntroOverflow()
  if (introBodyRef.value && typeof ResizeObserver !== 'undefined') {
    introResizeObserver = new ResizeObserver(measureIntroOverflow)
    introResizeObserver.observe(introBodyRef.value)
  }

  if (!isHomeScrollActive()) return

  // 刷新（F5）：优先精确恢复上次滚动位置，跳过锚点定位
  if (isReloadNavigation()) {
    const saved = parseInt(sessionStorage.getItem(HOME_SCROLL_KEY) || '0', 10)
    if (saved > 0) pendingScrollRestore.value = saved
  }

  // 主动加载工具列表（避免依赖 Left.vue 的副作用）
  ensureCatesLoaded()

  // 「最近使用」「我的收藏」独立加载，与 cates 解耦
  ensureRecentLoaded()
  ensureFavoritesLoaded()

  // 预先添加滚动监听器；handleScroll 通过 isScrollListenerActive / isScrollingToAnchor 双重门控
  window.addEventListener('scroll', throttledHandleScroll)
  window.addEventListener('pagehide', onPageHide)

  // 只在有明确的 query.value 时才滚动到锚点
  if (pendingScrollRestore.value > 0) {
    // 刷新恢复：等 cates 渲染后 restoreScrollWhenReady 内部会激活滚动监听
    void restoreScrollWhenReady()
  } else if (route.query && route.query.value) {
    if (componentStore.anchorNavFromMenu) {
      componentStore.setAnchorNavFromMenu(false)
    }
    // 侧边栏点分类、详情页返回、带 ?value=cate_X 进入首页：都滚到对应分区。
    // 不再用 home_last_scroll_y 覆盖锚点，否则会停在热门资讯顶部。
    void scrollToAnchor()
  } else {
    // 无锚点需求，延迟激活滚动监听；复用可取消延时，避免快速离开后旧实例继续写状态。
    const taskId = scrollTaskGeneration
    void waitForScrollDelay(500).then(() => {
      if (isHomeScrollTaskActive(taskId)) {
        isScrollListenerActive.value = true
      }
    })
  }
})

onUnmounted(() => {
  cancelHomeScrollTasks()
  homeMounted = false
  introResizeObserver?.disconnect()
  introResizeObserver = null
  // 清理滚动监听
  isScrollListenerActive.value = false
  window.removeEventListener('scroll', throttledHandleScroll)
  window.removeEventListener('pagehide', onPageHide)
})

// 监听路由变化
watch(() => route.path, (newPath) => {
  if (newPath === '/') {
    // 回到首页时重新激活滚动监听（scrollToAnchor 会自行管理 isScrollingToAnchor 门控）
    if (!isScrollingToAnchor.value) {
      isScrollListenerActive.value = true
    }
    // 回首页时重新拉取最近使用 / 同步收藏状态
    ensureRecentLoaded()
    ensureFavoritesLoaded()
  } else {
    // Home 可能在 transition 卸载前先收到路由变化；先失效所有旧滚动任务。
    cancelHomeScrollTasks()
    isScrollListenerActive.value = false
  }
})

// 登录态变化：登出清空，登录后立即拉取
watch(
  () => userStore.getLoginStatus,
  (logged) => {
    if (!logged) {
      recentTools.value = []
      favoriteList.value = []
      favoriteUrls.value = new Set()
    } else {
      // 重新登录时强制刷新一次
      recentTools.value = []
      ensureRecentLoaded()
      ensureFavoritesLoaded()
    }
  },
)

watch(() => route.query.value, () => {
  if (route.path !== '/') return
  // 仅侧边栏菜单 / 详情页返回 发起的分类跳转走锚点定位（消费标记）；
  // 滚动联动回写 URL 不在这里滚，避免一边滑一边被拽回分区标题。
  if (componentStore.anchorNavFromMenu) {
    componentStore.setAnchorNavFromMenu(false)
    scrollToAnchor()
  }
})

watch(() => toolsStore.cates.length, (newLen, oldLen) => {
  // 刷新恢复流程中：由 restoreScrollWhenReady 负责定位，不走锚点（避免互相覆盖）
  if (pendingScrollRestore.value > 0) return
  // cates 从无到有首次加载：onMounted 中的 scrollToAnchor 调用时锚点元素可能尚未渲染，
  // 此时需重置标志位强制重新触发滚动，避免被同锚点拦截吞掉。
  if (oldLen === 0 && newLen > 0 && route.query.value) {
    isScrollingToAnchor.value = false
    pendingScrollAnchor.value = ''
    scrollToAnchor()
  }
})

// 工具总数异步到达会改写描述文案（「共收录 N 个实用工具」），行数随之变化
watch(totalTools, () => {
  void nextTick(measureIntroOverflow)
})
</script>

<template>
  <div class="md:mr-6 c-xs:mr-0">
    <section class="mt-4">
      <header class="workbench">
        <div class="bench-content">
          <div class="bench-count"><i></i>{{ totalTools || '200+' }} {{ isEn ? 'tools' : '个在线工具' }}</div>
          <h1>{{ isEn ? t('common.siteName') : appTitle }}</h1>
          <button class="bench-search" type="button" aria-haspopup="dialog" @click="componentStore.openCommandPalette()">
            <IconSearch aria-hidden="true" class="w-4 h-4" />{{ isEn ? 'Find a tool' : '搜索工具名称、功能或拼音' }}<span aria-hidden="true">↗</span>
          </button>
        </div>
        <div class="bench-intro">
          <p class="bench-heading">{{ bannerIntro.heading }}</p>
          <p>{{ bannerIntro.description }}</p>
        </div>
        <div class="bench-art" aria-hidden="true"><i></i><i></i><i>{ }</i></div>
      </header>
      <div class="flex items-center justify-between mt-5 mb-3">
        <h2 class="font-semibold text-ink-900">{{ isEn ? 'Quick access' : '快捷工具' }}</h2>
        <button type="button" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-sm text-accent-600 bg-white dark:bg-surface-0 border border-border-subtle hover:border-accent-300"
          aria-haspopup="dialog" aria-controls="trending-news" @click="openNews">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 17l6-6 4 4 8-9m-7 0h7v7"/>
          </svg>
          {{ isEn ? 'Trending' : '热门资讯' }}
        </button>
      </div>
      <div class="quick-grid grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <router-link v-for="[url, name] in quickTools" :key="url" :to="url"
          class="flex items-center gap-2 p-3 min-h-16 rounded-xl bg-white dark:bg-surface-0 shadow-sm hover:text-accent-600 border border-border-subtle hover:border-accent-300 font-medium text-sm">
          <span class="quick-icon"><span v-if="lookupToolInfo(url)" :style="useSpriteLogo(lookupToolInfo(url)!, 26).style"></span></span>
          {{ localizeToolTitle(url, name) }}
        </router-link>
      </div>
    </section>
    <!-- 最近使用（仅登录用户） -->
    <section
      v-if="userStore.getLoginStatus && recentTools.length > 0"
      class="mt-8"
      aria-label="最近使用的工具"
    >
      <div class="flex items-center gap-2.5 mb-4">
        <span
          class="w-7 h-7 rounded-full bg-brand-gradient text-white flex items-center justify-center shadow-sm shadow-accent-500/30"
          aria-hidden="true"
        >
          <IconClock class="w-4 h-4" />
        </span>
        <h2 class="text-h3 font-bold m-0 text-ink-900">{{ t('nav.recent') }}</h2>
        <span class="text-xs text-ink-400">{{ isEn ? `${recentTools.length} recent` : `最近 ${recentTools.length} 个` }}</span>
      </div>
      <div class="flex overflow-x-auto gap-4 pb-2 -mx-1 px-1 snap-x recent-scroll">
        <router-link
          v-for="item in recentTools"
          :key="item.tool_url"
          :to="item.tool_url"
          class="snap-start shrink-0 w-48 group block rounded-2xl bg-white dark:bg-surface-0 p-3.5 shadow-sm shadow-ink-950/5 hover:shadow-md hover:shadow-accent-500/10 transition-all duration-200"
          :aria-label="`跳转到 ${item.tool_title}`"
        >
          <div class="flex items-center gap-2.5 min-h-[2.5rem]">
            <template v-if="lookupToolInfo(item.tool_url)">
              <div
                v-if="!lookupToolInfo(item.tool_url)!.logo"
                class="w-9 h-9 min-h-[2.25rem] min-w-[2.25rem] rounded-lg bg-brand-gradient-soft flex items-center justify-center text-accent-600 text-sm font-semibold"
                aria-hidden="true"
              >
                {{ (lookupToolInfo(item.tool_url)!.title || '?').charAt(0) }}
              </div>
              <img
                v-else-if="!useSpriteLogo(lookupToolInfo(item.tool_url)!, 36).style"
                :src="lookupToolInfo(item.tool_url)!.logo"
                loading="lazy"
                class="w-9 h-9 min-h-[2.25rem] min-w-[2.25rem] object-contain"
                :alt="item.tool_title"
              >
              <div
                v-else
                class="w-9 h-9 min-h-[2.25rem] min-w-[2.25rem]"
                :style="useSpriteLogo(lookupToolInfo(item.tool_url)!, 36).style"
                role="img"
                :aria-label="item.tool_title"
              ></div>
            </template>
            <div
              v-else
              class="w-9 h-9 rounded-lg bg-brand-gradient-soft flex items-center justify-center text-accent-600 text-sm font-semibold"
              aria-hidden="true"
            >
              {{ (item.tool_title || '?').charAt(0) }}
            </div>
            <div class="flex-1 min-w-0">
              <div class="text-sm font-medium text-ink-900 truncate">{{ localizeToolTitle(item.tool_url, item.tool_title) }}</div>
              <div class="text-[11px] text-ink-400 mt-0.5 flex items-center gap-1">
                <span>{{ formatRelativeTime(item.last_used_at) }}</span>
                <template v-if="item.use_count > 1">
                  <span aria-hidden="true">·</span>
                  <span class="text-accent-600">{{ isEn ? `${item.use_count} uses` : `使用 ${item.use_count} 次` }}</span>
                </template>
              </div>
            </div>
          </div>
        </router-link>
      </div>
    </section>

    <!-- 我的收藏（仅登录且有收藏时展示） -->
    <section
      v-if="userStore.getLoginStatus && favoriteList.length > 0"
      class="mt-8"
      aria-label="我收藏的工具"
    >
      <div class="flex items-center gap-2.5 mb-4">
        <span
          class="w-7 h-7 rounded-full bg-brand-gradient text-white flex items-center justify-center shadow-sm shadow-accent-500/30"
          aria-hidden="true"
        >
          <IconStarFilled class="w-4 h-4" />
        </span>
        <h2 class="text-h3 font-bold m-0 text-ink-900">{{ t('nav.favorites') }}</h2>
        <span class="text-xs text-ink-400">{{ isEn ? `${favoriteList.length} saved` : `收藏 ${favoriteList.length} 个` }}</span>
      </div>
      <div class="flex overflow-x-auto gap-4 pb-2 -mx-1 px-1 snap-x recent-scroll">
        <router-link
          v-for="toolUrl in favoriteList"
          :key="toolUrl"
          :to="toolUrl"
          class="relative snap-start shrink-0 w-48 group block rounded-2xl bg-white dark:bg-surface-0 p-3.5 shadow-sm shadow-ink-950/5 hover:shadow-md hover:shadow-accent-500/10 transition-all duration-200"
          :aria-label="`跳转到 ${lookupToolInfo(toolUrl)?.title || '收藏的工具'}`"
        >
          <!-- 右上角移除收藏：仅从收藏中移除，不跳转 -->
          <button
            type="button"
            class="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-ink-900/35 text-white flex items-center justify-center hover:bg-danger-500 transition-colors duration-150"
            :title="`移除收藏 ${lookupToolInfo(toolUrl)?.title || ''}`"
            :aria-label="`从收藏中移除 ${lookupToolInfo(toolUrl)?.title || '该工具'}`"
            @click.stop.prevent="toggleFavorite(toolUrl)"
          >
            <IconClose class="w-3 h-3" aria-hidden="true" />
          </button>
          <div class="flex items-center gap-2.5 min-h-[2.5rem]">
            <template v-if="lookupToolInfo(toolUrl)">
              <div
                v-if="!lookupToolInfo(toolUrl)!.logo"
                class="w-9 h-9 min-h-[2.25rem] min-w-[2.25rem] rounded-lg bg-brand-gradient-soft flex items-center justify-center text-accent-600 text-sm font-semibold"
                aria-hidden="true"
              >
                {{ (lookupToolInfo(toolUrl)!.title || '?').charAt(0) }}
              </div>
              <img
                v-else-if="!useSpriteLogo(lookupToolInfo(toolUrl)!, 36).style"
                :src="lookupToolInfo(toolUrl)!.logo"
                loading="lazy"
                class="w-9 h-9 min-h-[2.25rem] min-w-[2.25rem] object-contain"
                :alt="lookupToolInfo(toolUrl)!.title"
              >
              <div
                v-else
                class="w-9 h-9 min-h-[2.25rem] min-w-[2.25rem]"
                :style="useSpriteLogo(lookupToolInfo(toolUrl)!, 36).style"
                role="img"
                :aria-label="lookupToolInfo(toolUrl)!.title"
              ></div>
            </template>
            <div
              v-else
              class="w-9 h-9 rounded-lg bg-brand-gradient-soft flex items-center justify-center text-accent-600 text-sm font-semibold"
              aria-hidden="true"
            >
              ?
            </div>
            <div class="flex-1 min-w-0 pr-4">
              <div class="text-sm font-medium text-ink-900 truncate">
                {{ lookupToolInfo(toolUrl) ? localizeToolTitle(toolUrl, lookupToolInfo(toolUrl)!.title) : (isEn ? 'Unavailable tool' : '已下线工具') }}
              </div>
              <div class="text-[11px] text-ink-400 mt-0.5 flex items-center gap-1">
                <IconStarFilled class="w-3 h-3 text-accent-500" aria-hidden="true" />
                <span>{{ t('home.collected') }}</span>
              </div>
            </div>
          </div>
        </router-link>
      </div>
    </section>

    <dialog ref="newsDialog" id="trending-news" class="news-dialog"
      :aria-label="isEn ? 'Trending News' : '热门资讯'" @click.self="newsDialog?.close()">
      <div class="relative bg-white dark:bg-surface-0">
        <button type="button" class="news-close" autofocus :aria-label="isEn ? 'Close' : '关闭热门资讯'" @click="newsDialog?.close()">
          <IconClose class="w-5 h-5" />
        </button>
        <HotList v-if="newsLoaded" />
      </div>
    </dialog>
    <!-- 工具网格加载骨架屏：/api/tools 请求期间占位，避免内容区空白 -->
    <div
      v-if="toolsStore.cates.length === 0"
      aria-busy="true"
      aria-label="工具列表加载中"
    >
      <div v-for="s in 2" :key="s">
        <div class="mt-10 mb-4 flex flex-wrap items-center gap-2.5">
          <span class="skel-block w-7 h-7 rounded-lg shrink-0" aria-hidden="true"></span>
          <span class="skel-block h-5 w-28 rounded" aria-hidden="true"></span>
        </div>
        <div class="catalog-grid grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          <div v-for="i in 5" :key="i" class="skel-block h-36 rounded-2xl" aria-hidden="true"></div>
        </div>
      </div>
    </div>

    <!-- 全部分类工具网格 -->
    <div v-for="cate in toolsStore.cates" :key="cate.id">
      <!-- 分类标题（锚点目标） -->
      <div
        :id="'cate_' + cate.id"
        class="catalog-heading scroll-mt-6 c-xs:scroll-mt-16 mt-10 mb-4 flex flex-wrap items-center gap-2.5"
      >
        <span
          class="w-7 h-7 rounded-lg bg-brand-gradient text-white flex items-center justify-center shadow-sm shadow-accent-500/30 shrink-0"
          aria-hidden="true"
        >
          <component :is="getCateIcon(cate.title)" class="w-4 h-4" />
        </span>
        <h2 class="text-h3 font-bold m-0 text-ink-900">{{ localizeCategoryName(cate.id, cate.title) }}</h2>
        <!-- 按使用热度排序：点击切换 热度序 / 默认序（接口返回序） -->
        <button
          type="button"
          class="h-7 px-3 rounded-full text-xs flex items-center gap-1 border cursor-pointer bg-transparent transition-colors shrink-0"
          :class="
            isHot(cate.id)
              ? 'text-accent-600 border-accent-300 bg-accent-500/10'
              : 'text-ink-500 border-border-default hover:text-accent-600 hover:border-accent-300'
          "
          :disabled="hotLoading && !isHot(cate.id)"
          :title="isHot(cate.id) ? (isEn ? 'Sorted by popularity, click to reset' : '已按使用次数从多到少排序，点击恢复默认排序') : (isEn ? 'Sort by popularity' : '按使用次数从多到少排序')"
          :aria-pressed="isHot(cate.id)"
          @click="toggleHot(cate.id)"
        >
          <IconLoading v-if="hotLoading && !isHot(cate.id)" class="w-3.5 h-3.5 animate-spin" />
          <IconRank v-else class="w-3.5 h-3.5" aria-hidden="true" />
          {{ isHot(cate.id) ? (isEn ? 'Default order' : '默认排序') : (isEn ? 'Sort by popularity' : '按使用热度排序') }}
        </button>
        <span class="text-xs text-ink-400">{{ t('common.toolsCount', { count: cate.list?.length || 0 }) }}</span>
      </div>
      <!-- 工具卡片 -->
      <div class="catalog-grid grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        <router-link
          v-for="item in applyHotSort(cate.id, cate.list)"
          :key="item.id"
          :to="item.url"
          class="tool-card block rounded-2xl bg-white dark:bg-surface-0"
          :aria-label="item.title"
        >
          <div class="relative p-5">
          <!-- 收藏星标：卡片右上角 -->
          <button
            type="button"
            class="absolute top-3 right-3 z-10 w-7 h-7 rounded-full flex items-center justify-center transition-colors duration-150"
            :class="
              isFavorited(item.url)
                ? 'text-accent-500'
                : 'text-ink-300 hover:text-accent-400'
            "
            :title="
              userStore.getLoginStatus
                ? isFavorited(item.url)
                  ? '取消收藏'
                  : '收藏工具'
                : '登录后可用'
            "
            :aria-label="
              userStore.getLoginStatus
                ? isFavorited(item.url)
                  ? `取消收藏 ${item.title}`
                  : `收藏 ${item.title}`
                : `登录后可收藏 ${item.title}`
            "
            @click.stop.prevent="toggleFavorite(item.url)"
          >
            <IconStarFilled v-if="isFavorited(item.url)" class="w-4 h-4" />
            <IconStar v-else class="w-4 h-4" />
          </button>

          <div class="flex items-start gap-3">
            <div
              v-if="!item.logo"
              class="w-11 h-11 min-h-[2.75rem] min-w-[2.75rem] rounded-xl bg-brand-gradient-soft flex items-center justify-center text-accent-600 text-lg font-semibold shrink-0"
              aria-hidden="true"
            >
              {{ (item.title || '?').charAt(0) }}
            </div>
            <img
              v-else-if="!useSpriteLogo(item, 44).style"
              :src="item.logo"
              loading="lazy"
              class="w-11 h-11 min-h-[2.75rem] min-w-[2.75rem] object-contain rounded-xl"
              :alt="item.title"
            >
            <div
              v-else
              class="w-11 h-11 min-h-[2.75rem] min-w-[2.75rem] rounded-xl"
              :style="useSpriteLogo(item, 44).style"
              role="img"
              :aria-label="item.title"
            ></div>
            <div class="min-w-0 pr-8 flex-1">
              <div class="font-semibold text-base text-ink-900 truncate">
                {{ localizeToolTitle(item.url, item.title) }}
              </div>
              <div class="text-xs text-ink-400 mt-0.5">{{ localizeCategoryName(item.cateId ?? item.cate, item.cate) }}</div>
            </div>
          </div>
          <p class="mt-3 mb-0 text-[13px] leading-relaxed text-ink-500 line-clamp-2 min-h-[2.6em]">
            {{ localizeToolDesc(item.url, item.desc) }}
          </p>
          </div>
        </router-link>
      </div>
    </div>

    <!-- 站点介绍：Google OAuth 应用验证要求首页无需登录即可看清「应用是什么、做什么、
         Google 登录用来干什么」，并给出隐私政策/服务条款入口（footer 亦有全站链接）。
         描述默认最多显示两行，超出部分收起：全文始终在 DOM 里（爬虫 / 读屏可读），只是视觉上折叠 -->
    <section class="mt-4" :aria-label="isEn ? `About ${t('common.siteName')}` : `关于${appTitle}`">
      <div class="rounded-2xl bg-white dark:bg-surface-0 p-5 md:p-6 shadow-sm shadow-ink-950/5">
        <h2 class="text-h3 font-bold text-ink-900">
          {{ isEn ? `${t('common.siteName')} — Free Open-Source Online Toolbox` : `${appTitle} — 免费开源的在线工具箱` }}
        </h2>
        <div
          id="site-intro-desc"
          ref="introBodyRef"
          class="text-body-sm leading-relaxed text-ink-500"
          :class="{ [INTRO_CLAMP_CLASS]: !introExpanded }"
        >
          <template v-if="isEn">
            <p class="mt-2.5">
              {{ t('common.siteName') }} (tool.fologde.com) is a no-install online toolbox<template v-if="totalTools > 0"> featuring
              <span class="font-semibold text-accent-600">{{ totalTools }}</span>
              practical utilities</template> across Dev &amp; Ops, Text, Image, Data &amp; Charts, Utilities, Education, and AI. Most tools need no account. Some require sign-in or credits. Sign in to sync favorites, recent history, and cloud notes across devices.
            </p>
            <p class="mt-2">
              "Sign in with Google" is only used to create or match your account (accessing only your email, display name, and avatar) for syncing favorites and recent tools. We never access Gmail, Drive, or other Google services, nor sell or share your data. See our
              <router-link
                to="/privacy/"
                class="text-accent-600 hover:text-accent-700 font-medium"
                :tabindex="introExpanded ? undefined : -1"
              >Privacy Policy</router-link>, <router-link
                to="/terms/"
                class="text-accent-600 hover:text-accent-700 font-medium"
                :tabindex="introExpanded ? undefined : -1"
              >Terms of Service</router-link>, and <router-link
                to="/about/"
                class="text-accent-600 hover:text-accent-700 font-medium"
                :tabindex="introExpanded ? undefined : -1"
              >About</router-link>.
            </p>
            <p class="mt-2">
              Our AI tools (AI drawing, outfit advisor, ID photo maker, etc.) are strictly for lawful creative and everyday use. Generating or processing non-consensual intimate imagery (AI NCII) is strictly prohibited and will result in account suspension.
            </p>
          </template>
          <template v-else>
            <p class="mt-2.5">
              {{ appTitle }}（tool.fologde.com）是一个无需安装的在线工具站，<template v-if="totalTools > 0">共收录
              <span class="font-semibold text-accent-600">{{ totalTools }}</span>
              个实用工具，</template>覆盖开发运维、文本处理、图片处理、数据图表、生活查询、学习教育与
              AI 等分类。所有工具在浏览器中开箱即用，绝大部分无需注册即可直接使用；登录后可使用收藏夹、最近使用、笔记等跨设备同步功能。
            </p>
            <p class="mt-2">
              本站的「使用 Google 登录」仅用于创建或匹配您的本站账号（只获取您的邮箱、昵称与头像），以实现收藏夹与最近使用等数据同步。我们不会读取您的 Gmail
              邮件、云端硬盘等其他 Google 服务数据，不会将您的信息用于广告投放，也不会出售或提供给第三方。详细说明见
              <router-link
                to="/privacy/"
                class="text-accent-600 hover:text-accent-700 font-medium"
                :tabindex="introExpanded ? undefined : -1"
              >隐私政策</router-link>、<router-link
                to="/terms/"
                class="text-accent-600 hover:text-accent-700 font-medium"
                :tabindex="introExpanded ? undefined : -1"
              >服务条款</router-link>与<router-link
                to="/about/"
                class="text-accent-600 hover:text-accent-700 font-medium"
                :tabindex="introExpanded ? undefined : -1"
              >关于本站</router-link>。
            </p>
            <p class="mt-2">
              本站的 AI 类工具（AI 绘画、AI 穿搭建议、证件照制作等）仅面向正常创作与生活场景，严禁用于生成或处理任何未经当事人同意的私密、裸露图像（AI
              NCII），违规账号将被封禁处理。
            </p>
          </template>
        </div>
        <!-- 折叠时描述里的链接看不见，键盘 Tab 不应停进去（见上方 tabindex） -->
        <div v-if="introOverflowing" class="mt-1.5 text-right">
          <button
            type="button"
            class="inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer text-xs font-medium text-accent-600 hover:text-accent-700 transition-colors"
            :aria-expanded="introExpanded"
            aria-controls="site-intro-desc"
            @click="introExpanded = !introExpanded"
          >
            {{ introExpanded ? t('common.collapse') : (isEn ? 'Read more' : '查看更多') }}
            <IconArrowDown
              class="w-3.5 h-3.5 transition-transform duration-200"
              :class="{ 'rotate-180': introExpanded }"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </section>

    <!-- 返回顶部 -->
    <transition name="fade">
      <button
        v-show="showBackTop"
        type="button"
        :aria-label="t('common.backTop')"
        :title="t('common.backTop')"
        class="fixed right-[30px] bottom-[60px] z-50 cursor-pointer w-12 h-12 rounded-full bg-white dark:bg-surface-0 shadow-lg shadow-ink-950/10 border border-border-subtle flex items-center justify-center text-ink-500 hover:text-accent-600 hover:border-accent-300 transition-colors"
        @click="scrollToTop"
      >
        <IconTop class="w-5 h-5" aria-hidden="true" />
      </button>
    </transition>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
/* 「最近使用 / 我的收藏」横滑条：细滚动条；标准属性优先，webkit 伪元素老浏览器兜底 */
.recent-scroll {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--border-default)) transparent;
}
@supports not (scrollbar-color: auto) {
  .recent-scroll::-webkit-scrollbar {
    height: 4px;
  }
  .recent-scroll::-webkit-scrollbar-thumb {
    background: rgb(var(--border-default));
    border-radius: 4px;
  }
}
/* 工具网格骨架块：与 LayoutSkeleton / HotList 同款 shimmer。
   用主题令牌做高对比扫光（旧版两端颜色几乎一致，动画在跑但肉眼看不出），深浅色主题自适应 */
.skel-block {
  display: block;
  background: linear-gradient(
    90deg,
    rgb(var(--border-default) / 0.35) 0%,
    rgb(var(--surface-2)) 50%,
    rgb(var(--border-default) / 0.35) 100%
  );
  background-size: 200% 100%;
  animation: skel-shimmer 1.4s ease-in-out infinite;
}
@keyframes skel-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
</style>

<style scoped>
.workbench {
  display: grid;
  grid-template-columns: min(34%, 440px) minmax(0, 1fr) 22%;
  align-items: center;
  column-gap: clamp(28px, 4vw, 76px);
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: 26px 32px;
  border-radius: 20px;
  color: #effff7;
  background-color: #123731;
  background-image: linear-gradient(95deg, #10352f 7%, transparent 85%),
    linear-gradient(#a1f6cf13 1px, transparent 1px),
    linear-gradient(90deg, #a1f6cf13 1px, transparent 1px),
    radial-gradient(ellipse at 85% 85%, #286650, transparent 65%);
  background-size: auto, 24px 24px, 24px 24px, auto;
}
.bench-content { position: relative; z-index: 1; }
.bench-intro {
  max-width: 37em;
  padding-left: clamp(20px, 2vw, 36px);
  border-left: 1px solid #baf5ce42;
  color: #c7e5d9;
  font-size: clamp(14px, 1vw, 16px);
  line-height: 1.85;
  text-wrap: pretty;
}
.bench-intro p { margin: 0; }
.bench-intro .bench-heading {
  color: #f1fff6;
  font-size: 1.18em;
  font-weight: 600;
  line-height: 1.5;
  margin-bottom: 7px;
}
@media (max-width: 1330px) {
  .workbench { grid-template-columns: 40% 1fr; }
  .workbench .bench-art { display: none; }
}
.bench-count { display: flex; align-items: center; gap: 7px; color: #bef0d6; font-size: 12px; }
.bench-count i { width: 7px; height: 7px; background: #a1ecc8; border-radius: 50%; }
.workbench h1 { font-size: clamp(29px, 3vw, 42px); line-height: 1.22; margin: 6px 0 16px; letter-spacing: -.04em; font-weight: 750; }
.bench-search { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 15px; border: 1px solid #9ac8aa; border-radius: 9px; background: #e5f8eb; color: #204b3a; cursor: pointer; text-align: left; font-size: 14px; }
.bench-search:hover { background: #fff; }
.bench-search span { margin-left: auto; font-size: 19px; }
.bench-art { position: absolute; right: 11%; top: 47%; width: 132px; height: 110px; transform: translateY(-50%); pointer-events: none; }
.bench-art i { position: absolute; inset: 0; transform: rotate(-31deg) skewX(24deg) scaleY(.73); border: 1px solid #94d1b6; border-radius: 15px; background: #245645; box-shadow: -3px 5px 0 #102f27; }
.bench-art i:first-child { top: 24px; bottom: -24px; }
.bench-art i:nth-child(2) { top: 12px; bottom: -12px; background: #50856d; }
.bench-art i:last-child { display: grid; place-items: center; color: #204f3b; background: linear-gradient(135deg,#edffd1,#a3dfc4); font: bold 40px/1 monospace; }
.quick-icon { flex: none; display: grid; place-items: center; width: 39px; height: 39px; border-radius: 11px; background: rgb(var(--quick-tint, 43 143 104) / .12); }
.quick-grid a:nth-child(3n + 2) { --quick-tint: 111 102 211; }
.quick-grid a:nth-child(3n) { --quick-tint: 205 136 45; }
.catalog-heading::after { content: ''; flex: 1; height: 1px; margin-left: 6px; background: rgb(var(--border-default)); }
@media (max-width: 767px) {
  .workbench { display: block; padding: 18px; border-radius: 16px; }
  .bench-intro { padding: 0; border: 0; margin-top: 12px; font-size: 13px; line-height: 1.7; }
  .bench-intro .bench-heading { display: none; }
  .workbench .bench-art { display: block; top: 48px; }
  .bench-content { width: 100%; }
  .workbench h1 { margin-bottom: 13px; }
  .bench-art { transform: translateY(-50%) scale(.42); transform-origin: right center; right: 19px; top: 30%; }
  .quick-grid a { padding: 8px; }
  .quick-icon { width: 32px; height: 34px; }
}
.news-dialog {
  margin: auto;
  padding: 0;
  border: 0;
  border-radius: 20px;
  width: min(1120px, 94vw);
  max-height: 88vh;
  max-height: 88dvh;
  background: rgb(var(--surface-0));
  color: rgb(var(--ink-900));
  box-shadow: 0 18px 64px rgb(0 0 0 / 18%);
  overscroll-behavior: contain;
}
.news-dialog > div { min-height: 180px; }
.news-dialog::backdrop { background: rgb(15 23 42 / 35%); }
:global(html:has(.news-dialog[open])) { overflow: hidden; }
.news-close {
  position: absolute;
  top: 14px;
  right: 12px;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: rgb(var(--ink-600));
  background: transparent;
  border: 0;
  cursor: pointer;
}
.news-close:hover { background: rgb(var(--surface-2)); }
@media (max-width: 767px) {
  .news-close { top: 8px; right: 6px; }
}
.tool-card {
  /* Paint containment clips children, so draw the outline and shadow on the link. */
  color: inherit;
  box-shadow: 0 1px 3px rgb(var(--ink-950) / 6%);
  transition: box-shadow 150ms ease;

  content-visibility: auto;
  contain-intrinsic-block-size: auto 138px;
}
@media (hover: hover) and (pointer: fine) {
  .tool-card:hover {
    box-shadow: 0 0 0 1px rgb(var(--accent-500) / 42%), 0 5px 16px rgb(var(--accent-500) / 10%);
  }
  .tool-card:hover .font-semibold { color: rgb(var(--accent-600)); }
}
.tool-card:focus-visible {
  outline: 2px solid rgb(var(--accent-500));
  outline-offset: 2px;
}
</style>
