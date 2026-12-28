//通过vue-router插件实现模板路由配置
import { createRouter, createWebHistory } from 'vue-router'
import { constantRoute } from './router'
// 每条路由的 SEO 优化标题（构建脚本 generate-page-meta.mjs 也读这份，两端同源）
import seoTitles from './seo-titles.js'
import { guardStaleVersion } from '@/utils/version-guard'
import { useUserStore } from '@/store/modules/user'
import { useToolsStore } from '@/store/modules/tools'
import { ensureAdminAssetTicket } from '@/utils/adminAssets'
import { matchToolByPath, recordToolUsage } from '@/utils/tool-usage'
import { recordSiteVisit, shouldTrackSiteVisit } from '@/utils/site-visit'
import { watch } from 'vue'
import i18n, { isEnglish } from '@/i18n'
import { localizeToolTitle } from '@/i18n/tools'

// 记录用户正在导航到的目标路径，供 onError 硬刷时使用
const TARGET_PATH_KEY = '__nav_target_path__'

// chunk 加载失败硬刷防循环：会话内累计计数，到达上限后停止硬刷，
// 避免 旧 SW / CDN 异常 / 旧 chunk 仍可访问 时反复 reload。
const CHUNK_ERROR_KEY = '__chunk_error_count__'
const MAX_CHUNK_ERRORS = 2

// 当前工具页归零任务的导航代际；新导航开始时令旧 RAF 失效，
// 避免快速连续跳转时旧目标继续改写新页面的滚动位置。
let scrollPinGeneration = 0
let scrollPinFrame: number | null = null
const cancelScrollPin = () => {
  scrollPinGeneration += 1
  if (scrollPinFrame !== null) {
    window.cancelAnimationFrame(scrollPinFrame)
    scrollPinFrame = null
  }
}

//创建路由器
const router = createRouter({
  history: createWebHistory(),
  routes: constantRoute,
  scrollBehavior(to, from, savedPosition) {
    // 工具页导航的滚动由当前导航统一负责；如果 Router 的异步 scrollBehavior
    // 在新导航之后才落地，则放弃旧结果，避免把新页面再次滚到旧位置。
    if (to.fullPath !== router.currentRoute.value.fullPath) return false
    // 首页：浏览器返回时恢复精确位置；其余进入方式交给 Home 组件内
    // 的恢复逻辑（精确位置 sessionStorage / 菜单锚点）
    if (to.path === '/') {
      if (savedPosition) return savedPosition
      return false
    }
    // 工具页：进入时不做任何滚动恢复，一律回到顶部
    // （afterEach 里还会在渲染后补一次归零，双保险）
    if (to.path === from.path) return false
    return { left: 0, top: 0 }
  },
})

// 接管浏览器滚动恢复：交由应用内机制管理（首页精确恢复 / 锚点 / 工具页归零），
// 避免浏览器在异步渲染后自动恢复历史滚动位置、与路由滚动行为竞争
window.history.scrollRestoration = 'manual'

// SEO meta 数据源：每个路由的 meta 字段（见 router.ts）
// - keywords / description / og:* 等由 index.html 静态 + Vite 构建时注入（首页）+ 路由 meta 三层共同决定
// - 运行时（SPA 内部导航）只更新 document.title 即可；爬虫读静态 HTML，不执行 JS，
//   所以 querySelector 改 keywords/description 对 SEO 无意义，且会触发布局抖动。

const APP_TITLE = import.meta.env.VITE_APP_TITLE as string
const APP_DESC = import.meta.env.VITE_APP_DESC as string

function updateDocumentTitle(to: { path: string; meta?: Record<string, any> }) {
  const titlePath = to.path !== '/' && to.path.endsWith('/') ? to.path.slice(0, -1) : to.path
  if (isEnglish()) {
    const enSiteName = i18n.global.t('common.siteName')
    const enSiteSubtitle = i18n.global.t('common.siteSubtitle')
    if (titlePath === '/') {
      document.title = `${enSiteName} - ${enSiteSubtitle}`
      return
    }
    const metaTitle = (to.meta?.title as string) || ''
    const enToolTitle = localizeToolTitle(titlePath, metaTitle)
    document.title = enToolTitle ? `${enToolTitle} | ${enSiteName}` : `${enSiteName} - ${enSiteSubtitle}`
    return
  }
  const titleBase = (
    seoTitles[titlePath] ?? (to.meta?.title ? `${to.meta.title as string} | ${APP_TITLE}` : `${APP_TITLE}-${APP_DESC}`)
  ).replace(/\{SITE\}/g, APP_TITLE)
  document.title = titleBase
}

watch(
  () => i18n.global.locale.value,
  () => {
    const current = router.currentRoute.value
    if (current) updateDocumentTitle(current)
  },
)

router.beforeEach(async (to, _from, next) => {
  // 任何新导航都会使上一条工具页归零任务失效；Home 自身的生命周期任务
  // 也会在路由离开时取消，双层保护共享的 window 滚动状态。
  cancelScrollPin()
  // Permissions-Policy follows the HTML document across SPA transitions.
  const devicePage = (path: string) => /^\/(qrcode-scan|screen-recorder)\/?$/i.test(path)
  if (_from.matched.length && to.path !== _from.path && (devicePage(to.path) || devicePage(_from.path))) {
    window.location.assign(router.resolve(to).href)
    return
  }
  if (to.path === '/') void useToolsStore().getToolCate()
  // 记录目标路径，供 onError 硬刷时使用（避免 currentRoute 还指向旧路由）
  sessionStorage.setItem(TARGET_PATH_KEY, to.path.startsWith('/notes/share/') ? '/notes/share/' : to.fullPath)

  // 版本过期检查（后台非阻塞）：导航立即放行、点击零延迟。
  // 探测由 version-guard 内部做单飞 + TTL 限频（成功后 5 分钟内不重复探测）；
  // 发现服务端有新版本时直接硬刷到最新目标 URL。
  // 「chunk 在探测返回前就 404」的竞态由下方 router.onError 兜底硬刷。
  guardStaleVersion(to.fullPath || '/')

  // ===== Admin 后台鉴权 =====
  // 前端守卫仅改善体验；真正拦截由后端 _middleware.js 二次把关。
  // 鉴权失败规则：
  //   - 未登录：跳 /login?redirect=原路径
  //   - 已登录但非管理员：跳首页
  if (to.path.startsWith('/admin')) {
    const userStore = useUserStore()
    userStore.initUserState()
    if (!userStore.getLoginStatus) {
      return next({
        path: '/login',
        query: { redirect: to.fullPath },
      })
    }
    if (!userStore.getIsAdmin) {
      return next({ path: '/' })
    }
    // admin chunk 由边缘网关按 HttpOnly 票据 cookie 鉴权下发，dynamic import
    // 不带 Authorization 头，必须先换票再放行（详见 src/utils/adminAssets.ts）。
    // 换票失败（如网络抖动）不阻断导航：chunk 加载失败由 router.onError 兜底硬刷。
    try {
      await ensureAdminAssetTicket()
    } catch {
      // ignore
    }
  }

  // ===== 博客写作/投稿需登录 =====
  if (to.path === '/blog/write') {
    const userStore = useUserStore()
    userStore.initUserState()
    if (!userStore.getLoginStatus) {
      return next({
        path: '/login',
        query: { redirect: to.fullPath },
      })
    }
  }

  // ===== 工具开关：后台已关闭的工具，前台直达也跳 404 =====
  // 仅对 tools.ts 注册过的工具页校验（首页/登录/博客等非工具页零开销放行）；
  // 开关权威数据来自 /api/tools（未加载时补拉一次，与首页共用在途去重）。
  // fallback 模式（迁移未跑/接口失败）不知道开关状态 → 放行，
  // 深链/整页加载由 _middleware.js 在服务端再拦一道。开关在会话中被后台
  // 修改时，本会话的旧列表要到下次拉取 /api/tools 后才生效，可接受。
  // 路径先转小写：vue-router 默认大小写不敏感（sensitive:false），
  // /USERINFO/TODOS 同样能进工具页，而注册表与停用列表都是小写——
  // 不归一的话大写变体会绕过这里的注册表命中检查
  const toolPath = to.path.toLowerCase()
  if (matchToolByPath(toolPath)) {
    const toolsStore = useToolsStore()
    if (!toolsStore.authoritative) {
      await toolsStore.loadToolsFromApi().catch(() => {})
    }
    if (toolsStore.authoritative && toolsStore.isToolDisabled(toolPath)) {
      return next({ path: '/404' })
    }
  }

  next()
})

// 兜底：动态路由 chunk 加载失败。
// 之前用单独的 flag 在 beforeEach 顶部清空，flag 永远抓不到 → 硬刷永远重来。
// 改为在 afterEach 导航成功后才清零；onError 用累加计数限制重试次数，
// 超过后渲染不依赖任何路由 chunk 的静态错误提示，避免 /404 组件也加载失败形成新循环。
router.onError((error) => {
  console.warn('[router] chunk load failed:', error)
  const errCount = parseInt(sessionStorage.getItem(CHUNK_ERROR_KEY) || '0', 10) + 1
  sessionStorage.setItem(CHUNK_ERROR_KEY, String(errCount))
  if (errCount > MAX_CHUNK_ERRORS) {
    // 多次重试仍失败：直接渲染静态错误提示，不依赖 SPA 路由
    // 提供两个按钮：
    //   ① 「强制刷新」：带 cache-bust 参数跳回原路径，绕开任何 SW / 内存缓存
    //   ② 「清理缓存」：仅清理本项目 PWA 注册 + tools-web-pwa-* Cache API + sessionStorage
    //
    // 注意：不要把 JS 字符串拼接进 onclick="" 属性 —— JSON.stringify 路径里的双引号会
    // 提前闭合属性，HTML 解析器会把按钮元素本身吃掉（只剩标题/正文，按钮消失）。
    // 这里改用 createElement + addEventListener，绕开转义问题。
    sessionStorage.removeItem(CHUNK_ERROR_KEY)
    const currentPath = (sessionStorage.getItem(TARGET_PATH_KEY) || router.currentRoute.value.fullPath || '/')
    const search = currentPath.startsWith('/notes/share/') ? '' : (location.search || '')

    // 把错误对象的关键信息提取出来（name / message / 部分 stack），
    // 直接渲染到错误卡片上方便本地排查。dev 环境有 vite 错误页兜底；
    // 本兜底只是补充 — 至少让用户知道 chunk 为何拒绝加载。
    const errName: string = (error && (error as any).name) || 'ChunkLoadError'
    const errMsg: string =
      (error && (error as any).message) || String(error || '未知错误')
    const isDev = !!import.meta.env.DEV

    /**
     * 构造带 cache-bust 的同源 URL。
     *
     * 修复背景：之前直接 `currentPath + search + '&_cb=...'` 拼接会出 bug：
     *   - 当 currentPath 不含 query 时 → `/path&_cb=...`（少了 ?，路由 404）
     *   - 当 currentPath 含 query 时（如 /foo?id=1）→ 同时又有 search (?id=1)
     *     → 拼成 `/foo?id=1?id=1&_cb=...`（query 重复，404）
     *
     * currentPath 来自 sessionStorage / router.currentRoute.value.fullPath，
     * Vue Router 的 fullPath 已经带上了 query 和 hash，这里统一剥掉，
     * 再合并 location.search（去掉重复），最后用 URLSearchParams 加 _cb。
     */
    const buildReloadUrl = (): string => {
      const pathOnly = currentPath.split('?')[0].split('#')[0] || '/'
      const params = new URLSearchParams(search) // 自动忽略前面的 ?、处理 & 拼接
      params.set('_cb', String(Date.now()))
      return pathOnly + (params.toString() ? '?' + params.toString() : '')
    }

    const wrap = document.createElement('div')
    wrap.style.cssText =
      'display:flex;align-items:center;justify-content:center;min-height:100vh;' +
      'font-family:-apple-system,BlinkMacSystemFont,sans-serif;color:#666;padding:24px'

    const card = document.createElement('div')
    card.style.cssText = 'text-align:center;max-width:420px'

    const icon = document.createElement('div')
    icon.style.cssText = 'font-size:48px;margin-bottom:12px'
    icon.textContent = '⚠️'

    const title = document.createElement('h2')
    title.style.cssText = 'font-size:18px;margin:0 0 8px;color:#18181b'
    title.textContent = '页面加载失败'

    const desc = document.createElement('p')
    desc.style.cssText = 'font-size:14px;margin:0 0 20px;line-height:1.6'
    desc.textContent = '资源加载多次失败，可能是浏览器缓存了过期的 JS。请点击下方按钮一键恢复：'

    const btnRow = document.createElement('div')
    btnRow.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap'

    const reloadBtn = document.createElement('button')
    reloadBtn.style.cssText =
      'padding:10px 20px;border-radius:8px;border:none;background:#409EFF;color:#fff;' +
      'font-size:14px;cursor:pointer;font-weight:500'
    reloadBtn.textContent = '🔄 强制刷新'
    reloadBtn.addEventListener('click', () => {
      location.replace(buildReloadUrl())
    })

    const cleanBtn = document.createElement('button')
    cleanBtn.style.cssText =
      'padding:10px 20px;border-radius:8px;border:1px solid #dcdfe6;background:#fff;color:#409EFF;' +
      'font-size:14px;cursor:pointer;font-weight:500'
    cleanBtn.textContent = '🧹 清理缓存并刷新'
    cleanBtn.addEventListener('click', async () => {
      cleanBtn.disabled = true
      try {
        if ('serviceWorker' in navigator) {
          const registrations = await navigator.serviceWorker.getRegistrations()
          await Promise.all(registrations.map(async (registration) => {
            const scriptURL = registration.active?.scriptURL || registration.installing?.scriptURL || registration.waiting?.scriptURL
            if (!scriptURL) return
            const url = new URL(scriptURL)
            if (url.origin === location.origin && /\/(?:dev-)?sw\.js$/.test(url.pathname)) {
              await registration.unregister()
            }
          }))
        }
        if ('caches' in window) {
          const keys = await caches.keys()
          await Promise.all(keys.filter((key) => key.startsWith('tools-web-pwa-')).map((key) => caches.delete(key)))
        }
        sessionStorage.clear()
      } finally {
        location.replace(buildReloadUrl())
      }
    })

    const tip = document.createElement('p')
    tip.style.cssText = 'font-size:12px;margin:16px 0 0;color:#999'
    tip.textContent = '如果都试过仍然不行，请检查网络或换个网络环境'

    btnRow.appendChild(reloadBtn)
    btnRow.appendChild(cleanBtn)

    // ===== 错误详情块 =====
    // dev 环境把具体错误信息高亮展示，方便本地直接看到语法错误 / import 解析失败等真实原因
    const detailWrap = document.createElement('div')
    detailWrap.style.cssText =
      'margin:20px 0 0;text-align:left;background:' +
      (isDev ? '#fef2f2' : '#f8fafc') +
      ';border:1px solid ' + (isDev ? '#fecaca' : '#e2e8f0') +
      ';border-radius:8px;padding:12px 14px;max-width:560px'

    const detailTitle = document.createElement('div')
    detailTitle.style.cssText =
      'font-size:12px;font-weight:600;color:' + (isDev ? '#b91c1c' : '#475569') +
      ';margin-bottom:6px;letter-spacing:0.04em;text-transform:uppercase'
    detailTitle.textContent = isDev ? '⚠ 本地错误详情（dev）' : '错误详情'
    detailWrap.appendChild(detailTitle)

    const detailName = document.createElement('div')
    detailName.style.cssText =
      'font-size:12px;color:#0f172a;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;' +
      'font-weight:600;margin-bottom:4px;word-break:break-all'
    detailName.textContent = errName
    detailWrap.appendChild(detailName)

    const detailMsg = document.createElement('div')
    detailMsg.style.cssText =
      'font-size:12px;color:#334155;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;' +
      'line-height:1.55;white-space:pre-wrap;word-break:break-word;max-height:240px;overflow:auto'
    detailMsg.textContent = errMsg
    detailWrap.appendChild(detailMsg)

    // dev 环境再补一段 stack，方便调试
    if (isDev && (error as any)?.stack) {
      const stackEl = document.createElement('pre')
      stackEl.style.cssText =
        'margin:8px 0 0;padding:8px;background:#fff;border-radius:4px;' +
        'font-size:11px;color:#64748b;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;' +
        'line-height:1.5;max-height:160px;overflow:auto;border:1px solid #e2e8f0'
      stackEl.textContent = String((error as any).stack).slice(0, 1500)
      detailWrap.appendChild(stackEl)
    }

    card.appendChild(icon)
    card.appendChild(title)
    card.appendChild(desc)
    card.appendChild(btnRow)
    card.appendChild(detailWrap)
    card.appendChild(tip)
    wrap.appendChild(card)

    // 整体替换 body，绕开 SPA 的 #app 节点
    document.body.innerHTML = ''
    document.body.appendChild(wrap)
    return
  }
  // 第一次/第二次失败：硬刷到目标 URL（保留 query），由 afterEach 在成功后清零
  const targetPath = sessionStorage.getItem(TARGET_PATH_KEY) || router.currentRoute.value.fullPath || '/'
  window.location.replace(targetPath)
})

// 路由后置：仅更新 document.title（SPA 内部导航的用户体验优化）
// 同时清除动态 chunk 错误计数（导航成功说明目标 chunk 已加载完毕）
router.afterEach((to, _from, failure) => {
  // 失败/取消的导航不能启动新的滚动任务，也不能把标题和埋点写成未落地的目标页。
  if (failure) return

  if (sessionStorage.getItem(CHUNK_ERROR_KEY)) {
    sessionStorage.removeItem(CHUNK_ERROR_KEY)
  }
  // 标题优先取 SEO 优化标题（与预渲染/中间件写入初始 HTML 的标题同源，
  // 见 seo-titles.js），保证爬虫看到的和用户标签页里的一致；
  // {SITE} 是站名占位 token（该文件 Node/浏览器共用，不能引 import.meta.env）
  updateDocumentTitle(to)

  // 工具页（非首页）进入时强制回到顶部，不做任何滚动恢复：
  // - 首页有自身的滚动恢复机制（浏览器返回恢复精确位置 / 菜单点击走锚点），不受影响
  // - SPA 共用 document，页面切换的过渡/异步渲染存在时序竞争，
  //   用带导航代际校验的 RAF 短暂钉住，避免旧导航回写新页面
  if (to.path !== '/') {
    const generation = scrollPinGeneration
    let frames = 0
    const pinTop = () => {
      if (generation !== scrollPinGeneration || router.currentRoute.value.fullPath !== to.fullPath) return
      window.scrollTo(0, 0)
      if (++frames < 10) {
        scrollPinFrame = window.requestAnimationFrame(pinTop)
      } else {
        scrollPinFrame = null
      }
    }
    pinTop()
  }

  // 工具使用埋点：所有用户进入工具页都打点（登录用户带 uid，未登录 uid 留空）
  // 排除 /admin（后台不算工具使用）和 /login（登录页本身不是工具）
  try {
    if (!to.path.startsWith('/admin') && to.path !== '/login' && !to.path.startsWith('/notes/share/')) {
      const tool = matchToolByPath(to.path)
      if (tool) recordToolUsage(tool.url, tool.title)
    }
  } catch (err) {
    console.warn('[router] tool-usage tracking failed:', (err as Error)?.message || err)
  }

  // 网站访问埋点（站点级 PV）：任意页面每次成功导航都记一条（重复刷新也算一次）。
  // 排除 /admin、/login 等（见 shouldTrackSiteVisit），避免后台自己刷自己污染数据
  try {
    if (shouldTrackSiteVisit(to.path) && !to.path.startsWith('/notes/share/')) recordSiteVisit(to.path)
  } catch (err) {
    console.warn('[router] site-visit tracking failed:', (err as Error)?.message || err)
  }
})

export default router
