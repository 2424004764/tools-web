#!/usr/bin/env node
/**
 * 生产构建后的 SEO 预渲染（并发版）：
 *   pnpm build:pro → vite build → node scripts/prerender.mjs → sync:functions
 *
 * 用一个 Chrome 实例开 N 个标签页并行渲染 dist 里的每个路由，产出
 * dist/<route>/index.html —— 爬虫（含不执行 JS 的百度）直接拿到带完整
 * 标题/描述/正文的静态 HTML。
 *
 * 为什么是全量渲染、不能只渲染改动的页面：
 *   每个预渲染 HTML 都内嵌本次构建的带 hash 资源（/js/index-xxx.js），
 *   而入口 chunk 每次构建 hash 必变（vite.config 注入了 __BUILD_TIME__，
 *   线上版本守卫依赖它），所以任何一次部署后所有页面的 HTML 都必须重写。
 *   提速手段是并发，而不是增量。
 *
 * 环境变量：
 *   PRERENDER=0            跳过预渲染（页面 meta 仍由线上中间件兜底）
 *   PRERENDER_OPTIONAL=1   恢复"跳过不阻塞构建"的旧行为；默认情况下
 *                          preview/Chrome 起不来或 0 页产出会让构建失败（exit 1），
 *                          避免 SEO 预渲染静默失效、线上全是空壳而构建全绿
 *   PRERENDER_CONCURRENCY  并发标签页数，默认 6
 *   PRERENDER_DELAY        每页渲染后等待毫秒数（等 SPA 挂载），默认 800
 *
 * 单页失败只记警告不影响整体（该页退回 SPA 壳 + 中间件 meta 兜底）；
 * 浏览器起不来或 0 页产出默认使构建失败（除非 PRERENDER_OPTIONAL=1）。
 */

import { exec } from 'node:child_process'
import os from 'node:os'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import puppeteer from 'puppeteer'
// 构建前由 generate-page-meta.mjs 生成的路由 meta 表
import pageMeta, { siteOrigin, appTitle } from '../functions/_page-meta.js'

const root = process.cwd()
const distDir = path.join(root, 'dist')

if (process.env.PRERENDER === '0') {
  console.log('[prerender] PRERENDER=0，跳过预渲染（线上中间件会按路径改写页面 meta）')
  process.exit(0)
}

// 预渲染链路整体失效时退出：默认 fail-fast 让构建红掉（曾发生 preview/Chrome
// 起不来导致连续多次部署 0 页产出、线上全是 SPA 空壳而构建全绿的事故）；
// PRERENDER_OPTIONAL=1 恢复旧的"跳过不阻塞"行为
const PRERENDER_OPTIONAL = process.env.PRERENDER_OPTIONAL === '1'
const bail = (msg) => {
  if (PRERENDER_OPTIONAL) {
    console.warn(`[prerender] ⚠️ ${msg}（PRERENDER_OPTIONAL=1，跳过预渲染，不阻塞构建）`)
    process.exit(0)
  }
  console.error(`[prerender] ✗ ${msg}。预渲染未产出任何页面；如确要跳过，请显式设置 PRERENDER_OPTIONAL=1。`)
  process.exit(1)
}

const routes = Object.keys(pageMeta)
if (routes.length === 0) {
  // 路由表由构建前 generate-page-meta.mjs 生成；为空说明上游已异常，同样属于 0 页产出
  bail('路由表为空（functions/_page-meta.js 无路由，请检查 generate-page-meta.mjs 是否执行）')
}

// 博客详情页（/blog/<slug>）已改由 functions/_middleware.js 在边缘直接查 D1 注入
// title / meta / BlogPosting JSON-LD 与语义化 <article> 正文：
//   - 发布新文章即刻生效，无需重新部署
//   - 文章增长到几百/几千篇时构建耗时恒为 0，不再在打包期拉取线上接口或开 Chrome 渲染

// 默认并发按 CPU 核数自适应（渲染是 CPU 密集，核多时 6 个标签页吃不满机器）；
// 仍可用 PRERENDER_CONCURRENCY 显式覆盖，硬上限 12 防止低配机内存吃紧
const CONCURRENCY = Math.max(
  1,
  Math.min(12, Number(process.env.PRERENDER_CONCURRENCY) || Math.max(6, os.cpus().length - 2)),
)
// 渲染就绪后的额外稳定窗口；主门控是下方 waitForFunction 的 DOM 就绪判断
const rawDelay = process.env.PRERENDER_DELAY
const SETTLE_MS =
  rawDelay !== undefined && rawDelay !== '' && Number.isFinite(Number(rawDelay))
    ? Math.max(0, Number(rawDelay))
    : 80

// ---- meta 注入（与 functions/_middleware.js 的改写逻辑保持一致）----

function escapeHtmlAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// 普通 meta 用 name="..."，Open Graph 系用 property="..."
function replaceMetaContent(html, name, value) {
  return html.replace(new RegExp(`<meta\\b[^>]*\\b(?:name|property)=["']${name}["'][^>]*>`, 'i'), (tag) =>
    tag.replace(/\bcontent=["'][^"']*["']/i, `content="${escapeHtmlAttr(value)}"`)
  )
}

function injectPageMeta(html, route) {
  const norm = route !== '/' && route.endsWith('/') ? route.slice(0, -1) : route
  const canonicalUrl = norm === '/' ? `${siteOrigin}/` : `${siteOrigin}${norm}/`
  const canonicalTag = `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}">`
  let out = html
  if (out.includes('rel="canonical"')) {
    out = out.replace(/<link\s+rel="canonical"[^>]*>/i, canonicalTag)
  } else {
    out = out.replace(/<\/head>/i, `  ${canonicalTag}\n  </head>`)
  }
  const meta = pageMeta[norm]
  if (!meta) return out
  out = out.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(meta.title)}</title>`)
  out = replaceMetaContent(out, 'description', meta.description)
  out = replaceMetaContent(out, 'keywords', meta.keywords)
  out = replaceMetaContent(out, 'og:title', meta.title)
  out = replaceMetaContent(out, 'og:description', meta.description)
  out = replaceMetaContent(out, 'og:url', meta.ogUrl)
  out = replaceMetaContent(out, 'twitter:title', meta.title)
  out = replaceMetaContent(out, 'twitter:description', meta.description)

  // 工具页结构化数据（SoftwareApplication + BreadcrumbList）在构建期一并固化，
  // 线上 _middleware.js 无需再读取几百 KB 的 HTML 做正则注入，可直接零拷贝流式透传。
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: meta.title,
    description: meta.description,
    url: meta.ogUrl,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Web',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' },
  }
  const graph = norm !== '/'
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          ld,
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: appTitle, item: `${siteOrigin}/` },
              { '@type': 'ListItem', position: 2, name: meta.title, item: meta.ogUrl },
            ],
          },
        ],
      }
    : ld
  const ldJson = JSON.stringify(graph).replace(/</g, '\\u003c')
  if (!out.includes('"@type":"SoftwareApplication"')) {
    out = out.replace(/<\/head>/i, `  <script type="application/ld+json">${ldJson}</script>\n  </head>`)
  }
  return out
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---- 起 vite preview（随机空闲端口），从 stdout 抓 Local 地址 ----

function startPreview() {
  return new Promise((resolve, reject) => {
    const child = exec('pnpm exec vite preview --port 0', { cwd: root }, (err) => {
      if (err) console.error('[prerender] preview 进程退出:', err.code ?? err.message)
    })
    let local = ''
    const timer = setTimeout(() => {
      if (!local) {
        child.kill()
        reject(new Error('vite preview 30s 内未输出地址'))
      }
    }, 30_000)
    child.stdout.on('data', (chunk) => {
      if (local) return
      const m = String(chunk).match(/http:\/\/(.*?)\//g)
      if (m && m.length) {
        local = m[0].replace(/\x1B\[\d+m/g, '').slice(0, -1)
        clearTimeout(timer)
        console.log('[prerender] preview:', local)
        resolve({ child, local })
      }
    })
    child.on('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
  })
}

// ---- 并发渲染 ----

async function renderRoute(page, local, route) {
  const file = path.join(distDir, route, 'index.html')
  // 先删旧产物：preview 对不存在的路径走 SPA 壳 fallback。否则上一轮构建的
  // 预渲染 HTML（引用旧 hash 资源、内容可能已过期）会被 waitForFunction
  // 直接判定就绪、原样快照落盘 —— 对内容会变的博客详情尤其致命
  rmSync(file, { force: true })
  // 带尾斜杠确保命中 dist/<route>/index.html；文件已被删除，preview 走 SPA
  // fallback 返回壳 HTML，SPA 挂载后同样渲染出目标页，二者等价。
  // 用 domcontentloaded 而不是 load：后面有严格的 waitForFunction 等待 #app 挂载与骨架屏消失，
  // 无需苦等图片/外部资源 load 事件。
  await page.goto(`${local}${route}/`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
  await page.waitForSelector('body', { timeout: 15_000 })
  // 等 SPA 真正渲染出内容再快照：并发标签页会争抢 CPU，固定延时不可靠
  // （上一版固定 800ms 在 6 并发下工具组件没挂载完，快照只剩布局壳）。
  // 就绪标准：#app 挂载出足够节点且有可见文本（布局侧栏 + 工具界面远超此值）
  try {
    await page.waitForFunction(
      () => {
        const el = document.querySelector('#app')
        if (!el || el.querySelectorAll('*').length <= 50 || (el.innerText || '').trim().length <= 100) {
          return false
        }
        // 等待 <main> 里的异步工具组件挂载完成，避免把骨架屏（aria-busy / .skel-block）快照落盘
        const main = el.querySelector('main')
        if (main && main.querySelector('[aria-busy="true"], .skel-block')) {
          return false
        }
        return true
      },
      { timeout: 15_000, polling: 80 }
    )
  } catch {
    console.warn(`[prerender] ${route}: 等待渲染超时，按当前 DOM 快照落盘`)
  }
  await sleep(SETTLE_MS)
  await page.evaluate(() => {
    // 清理挂载在 body 下的 Element Plus 瞬态浮层（如预渲染时接口被拦截触发的「网络连接失败」toast），
    // 避免被静态固化进 HTML 导致用户首屏常驻且无法关闭
    document
      .querySelectorAll('.el-message, .el-notification, .el-overlay, [id^="el-popper-container-"]')
      .forEach((el) => el.remove())
  })
  let html = await page.content()
  // 把序列化时补全的本地 origin 去掉，资源路径恢复为根相对（/js/...）
  html = html.split(local).join('')
  html = injectPageMeta(html, route)
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, html)
}

async function main() {
  const started = Date.now()
  let preview
  try {
    preview = await startPreview()
  } catch (e) {
    bail(`vite preview 启动失败（${e.message}）`)
  }
  const { child, local } = preview

  let browser
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
    })
  } catch (e) {
    child.kill()
    bail(`Chrome 启动失败（${e.message}）。可检查 puppeteer 浏览器缓存，或 PRERENDER=0 显式跳过。`)
  }

  // 埋点请求计数：预渲染是给爬虫"拍照"，不是真实使用。埋点走 functionsRequest
  // 的绝对地址（VITE_SITE_URL）会打到生产 API——不拦截的话每次部署都会给线上
  // 灌进上百条"匿名 + 构建机出口 IP"的假工具使用 / PV 记录，后台看起来像爬虫扫站
  let blockedTracking = 0

  // 每个标签页都挂请求拦截：渲染博客详情时，用预取的线上数据应答
  // /api/blog/posts/<slug>（vite preview 没挂 functions，不拦截拿不到正文）
  async function newRenderPage() {
    const page = await browser.newPage()
    await page.setRequestInterception(true)
    page.on('request', (req) => {
      const url = req.url()
      // 掐断埋点：工具使用上报 + 站点 PV（详见上方 blockedTracking 注释）
      if (url.includes('/api/me/tool-usage') || url.includes('/api/me/site-visit')) {
        blockedTracking++
        req.abort().catch(() => {})
        return
      }
      // /api/ip 同理要掐：Ip.vue 挂载即查本机 IP，不拦会把构建机出口 IP
      // 烤进 /ip/ 的预渲染 HTML，访客首屏闪现别人的 IP
      if (url.includes('/api/ip')) {
        req.abort().catch(() => {})
        return
      }
      // 预渲染只抓 DOM，跳过图片/字体/媒体和外部第三方请求，大幅提速且不影响 HTML 产物
      const resourceType = req.resourceType()
      if (resourceType === 'image' || resourceType === 'media' || resourceType === 'font') {
        req.abort().catch(() => {})
        return
      }
      if (!url.startsWith(local) && !url.startsWith('data:') && !url.startsWith('blob:')) {
        req.abort().catch(() => {})
        return
      }
      req.continue().catch(() => {})
    })
    return page
  }

  const pages = []
  for (let i = 0; i < CONCURRENCY; i++) pages.push(await newRenderPage())

  let next = 0
  const okRoutes = []
  const failedRoutes = []

  async function worker(page) {
    while (true) {
      const i = next++
      if (i >= routes.length) return
      const route = routes[i]
      try {
        await renderRoute(page, local, route)
        okRoutes.push(route)
      } catch (e) {
        // 换一个全新标签页重试一次（原页面可能已被上一轮导航污染）
        try {
          await page.close()
        } catch { /* 忽略 */ }
        try {
          const fresh = await newRenderPage()
          pages[pages.indexOf(page)] = fresh
          page = fresh
          await renderRoute(page, local, route)
          okRoutes.push(route)
          console.log(`[prerender] ${route} ✓（重试成功：${e.message}）`)
          continue
        } catch (e2) {
          failedRoutes.push(route)
          console.error(`[prerender] ✗ ${route}: ${e2.message}`)
        }
      }
    }
  }

  await Promise.all(pages.map((p) => worker(p)))

  await browser.close()
  child.kill()

  const secs = ((Date.now() - started) / 1000).toFixed(1)
  console.log(`[prerender] 完成：${okRoutes.length}/${routes.length} 页，耗时 ${secs}s，并发 ${CONCURRENCY}`)
  console.log(`[prerender] 已拦截 ${blockedTracking} 条埋点请求（工具使用/PV 未污染线上统计）`)
  if (failedRoutes.length) {
    // 单页 Puppeteer 超时时，仍以根壳 HTML 注入完整 SEO meta + JSON-LD 落盘，
    // 保证线上 _middleware.js 对所有 SEO_PATHS 均可放心零拷贝透传
    try {
      const shellHtml = readFileSync(path.join(distDir, 'index.html'), 'utf-8')
      for (const route of failedRoutes) {
        const fallbackFile = path.join(distDir, route, 'index.html')
        mkdirSync(path.dirname(fallbackFile), { recursive: true })
        writeFileSync(fallbackFile, injectPageMeta(shellHtml, route))
      }
    } catch (e) {
      console.warn('[prerender] 写入失败路由静态 meta 兜底异常:', e?.message || e)
    }
    console.error(`[prerender] ⚠️ ${failedRoutes.length} 页渲染失败（已写入静态 SEO 壳兜底）: ${failedRoutes.join(', ')}`)
  }
  // 全军覆没 = 预渲染完全失效，绝不能静默绿灯上线
  if (okRoutes.length === 0 && routes.length > 0) {
    bail(`0/${routes.length} 页渲染成功`)
  }
  process.exit(0)
}

main()
