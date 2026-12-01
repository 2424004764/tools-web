/**
 * 全局中间件 — 统一处理 CORS 与基础安全头
 *
 * 职责：
 *  0. IP 封禁拦截（ip_bans 表命中即 403；/api/admin/* 豁免，见 utils/ip-ban.js）
 *  1. 对受保护路径（/api/*、OAuth 回调、短链接）注入白名单 CORS 头
 *  2. OPTIONS 预检统一走 cors.js 的 handleCORSPreflight
 *  3. 给所有响应添加 X-Content-Type-Options / X-Frame-Options / Referrer-Policy
 *  4. 统一捕获 /api/* 的失败响应（status >= 400）并落库到 api_error_logs
 *  5. 兜底捕获 /api/* 里未捕获异常（异常会从 context.next() 抛上来，不会变成失败响应）：
 *     落库（带异常堆栈）+ 返回统一 JSON 500
 *
 * 设计说明：
 *  - 中间件不会向同源请求（无 Origin 头）注入 CORS 头，避免污染响应
 *  - 端点无需再手写 Access-Control-Allow-Origin；middleware 会统一覆盖
 *  - 端点应继续保留 Content-Type / Cache-Control 等业务相关头
 */

import { getCORSHeaders, handleCORSPreflight } from './utils/cors.js'
import { logApiError, UPSTREAM_ERROR_KEY } from './utils/error-log.js'
import { isIpBanned } from './utils/ip-ban.js'
import { verifyAssetTicket, parseCookieHeader, ASSET_TICKET_COOKIE } from './utils/asset-ticket.js'
import { extractUidFromRequest } from './api/_lib/model-resolver.js'
import PAGE_META, { siteOrigin, appTitle } from './_page-meta.js'
import { getToolSwitchView } from './utils/tool-switch.js'

// 需要走 CORS 处理的路径前缀
const CORS_PROTECTED_PREFIXES = [
  '/api/',
  '/google-auth',
  '/github-auth',
  '/gitee-auth',
  '/qq-auth',
  '/linuxdo-auth',
  '/s/',
]

// OAuth2 公开协议端点：供任意子站跨源调用（客户端凭据即认证，无 cookie 会话），
// 不做白名单 CORS 覆盖，由端点自带 Access-Control-Allow-Origin: *
const OAUTH_PUBLIC_PREFIXES = ['/api/oauth/token', '/api/oauth/userinfo', '/api/oauth/storage-quota', '/api/oauth/revoke', '/api/oauth/storage-upload-credential']

function needsCORS(path) {
  return CORS_PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(p))
}

// Admin 后台页面 chunk：路由懒加载按页切出的 js/<releaseId>-AdminXxx-<hash>.js
// （AdminUsers / AdminCredits 等 20 个，见 src/components/Admin/）。chunk 内含
// 后台完整 UI 与 /api/admin 请求结构，匿名下载等于公开后台攻击面地图，必须凭
// adm_assets 票据放行（签发见 /api/admin/asset-ticket，续期见 api/admin/_middleware.js）。
// 注意：admin 页面间共享的中性命名 chunk（如 api/admin/user.ts → -user-、
// site-config）不含页面 UI，属既有公开面，本门禁不覆盖。
// releaseId 生产为 32 位 hex，本地 wrangler dev 构建为 'dev'（一并纳入门禁，
// 便于本地验证）。
const ADMIN_CHUNK_RE = /^\/js\/(?:(?:[a-f0-9]{32}|dev)-)?[^/]*admin[^/]*\.js$/i

function isOAuthPublicPath(path) {
  return OAUTH_PUBLIC_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))
}

// 错误日志自身相关的路径不记录，避免日志页故障时自我循环放大
const ERROR_LOG_EXCLUDED = ['/api/admin/error-logs', '/api/notes-share']

function shouldLogError(path, status) {
  if (status < 400) return false
  if (!path.startsWith('/api/')) return false
  return !ERROR_LOG_EXCLUDED.some((p) => path === p || path.startsWith(`${p}/`))
}

// 剥离错误响应体里的 detail 字段：业务方通过 ApiResponse.error(..., detail)
// 传的 error.stack 仅供 captureApiError 落库排障，不允许出站给客户端
//（否则 500 响应体携带完整堆栈，泄露文件路径与内部结构）。
async function stripErrorDetail(response) {
  try {
    const contentType = response.headers.get('Content-Type') || ''
    if (!contentType.includes('application/json')) return response
    // body 流是一次性的：读出后无论是否命中 detail 都必须用读出的文本重建响应
    const text = await response.text()
    const rebuild = (body) => {
      const headers = new Headers(response.headers)
      headers.delete('Content-Length') // body 已变，交给运行时按实际长度生成
      return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      })
    }
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      return rebuild(text)
    }
    if (!parsed || typeof parsed !== 'object' || parsed.detail === undefined) {
      return rebuild(text)
    }
    delete parsed.detail
    return rebuild(JSON.stringify(parsed))
  } catch {
    return response
  }
}

/**
 * 从失败响应中提取错误信息并落库。
 *
 * ⚠️ 关键：必须用 response.clone() 读取 body。
 * Response body 是一次性流，直接 .text() 会消费掉它，
 * 导致后续返回给客户端的响应变成空体。
 *
 * overrides：未捕获异常场景下，合成响应体里只有笼统文案，
 * 调用方通过它传入真实的 errorMessage / errorStack。
 *
 * 返回 Promise，由调用方交给 context.waitUntil()，不阻塞响应返回。
 */
async function captureApiError(context, response, path, startedAt, overrides = {}) {
  const { request, env } = context

  let errorMessage = null
  let errorStack = null
  try {
    const contentType = response.headers.get('Content-Type') || ''
    if (contentType.includes('application/json')) {
      const text = await response.clone().text()
      if (text) {
        try {
          const parsed = JSON.parse(text)
          // 项目里两种错误响应外壳：{ error } 与 { success:false, error }
          errorMessage = parsed?.error || parsed?.message || null
          // ApiResponse.error(..., detail) 会写入 detail 字段；
          // 业务 catch 抛真异常时把 error.message + stack 放这里，便于排障。
          if (typeof parsed?.detail === 'string' && parsed.detail) {
            errorStack = parsed.detail
          }
        } catch {
          errorMessage = text
        }
      }
    }
  } catch (e) {
    console.error('captureApiError: read body failed:', e)
  }

  // 未捕获异常场景：用真实异常信息覆盖从合成响应体里读到的笼统文案
  if (overrides.errorMessage != null) errorMessage = overrides.errorMessage
  if (overrides.errorStack != null) errorStack = overrides.errorStack

  // 业务代码通过 attachUpstreamError() 挂上来的上游细节（中间件自身看不到）
  const detail = (context.data && context.data[UPSTREAM_ERROR_KEY]) || {}

  let extra = detail.extra || null
  if (path === '/api/ai-proxy') {
    try {
      const requestUrl = new URL(request.url)
      const referrer = request.headers.get('Referer')
      if (referrer) {
        const sourceUrl = new URL(referrer)
        if (sourceUrl.origin === requestUrl.origin) {
          const existingExtra = extra && typeof extra === 'object' && !Array.isArray(extra)
            ? extra
            : extra ? { context: extra } : {}
          extra = { ...existingExtra, toolPath: sourceUrl.pathname }
        }
      }
    } catch {
      // Ignore malformed or unavailable referrers.
    }
  }

  let uid = null
  try {
    uid = await extractUidFromRequest(request, env)
  } catch {
    uid = null
  }

  // 地理位置：从 request.cf 一次性取出所有字段
  // CF Pages Functions 在生产环境下 context.request.cf 一定有值；
  // 本地 wrangler 启动后 context.request.cf 为 undefined，需要兜底
  const cf = request.cf || {}
  const country = cf.country || null
  const region = cf.region || null
  const city = cf.city || null
  const timezone = cf.timezone || null
  const colo = cf.colo || null

  await logApiError(env, {
    path,
    method: request.method,
    status: response.status,
    errorMessage,
    errorStack,
    stage: detail.stage || null,
    upstreamName: detail.upstreamName || null,
    upstreamStatus: detail.upstreamStatus ?? null,
    upstreamBody: detail.upstreamBody || null,
    uid,
    clientIp: request.headers.get('CF-Connecting-IP') || null,
    country,
    region,
    city,
    timezone,
    colo,
    userAgent: request.headers.get('User-Agent') || null,
    durationMs: Date.now() - startedAt,
    extra,
  })
}

// 给任意响应附加基础安全头
function withSecurityHeaders(response) {
  const headers = new Headers(response.headers)
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('X-Frame-Options', 'DENY')
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

// ============ 页面 SEO meta 改写 ============
// 本站是 Vue SPA：服务器返回的初始 HTML 全站共用一份（全局标题 + 空 #app），
// 每页的标题/描述原本要等 JS 跑起来才填。不执行 JS 的爬虫（百度等）抓到的
// 就是千页一面的壳。这里按路径查 _page-meta.js 映射，在边缘把初始 HTML 的
// <title> / description / keywords / og:* / twitter:* 改写成对应工具的文案；
// 正文内容则由构建期预渲染（vite-plugin-seo-prerender）产出静态 HTML 补齐。

function escapeHtmlAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// 按 name/property 定位单个 <meta> 标签并替换其 content 属性；标签不存在则原样返回
// （普通 meta 用 name="..."，Open Graph 系用 property="..."）
function replaceMetaContent(html, name, value) {
  return html.replace(new RegExp(`<meta\\b[^>]*\\b(?:name|property)=["']${name}["'][^>]*>`, 'i'), (tag) =>
    tag.replace(/\bcontent=["'][^"']*["']/i, `content="${escapeHtmlAttr(value)}"`)
  )
}

// /json/ 与 /json 视为同一路由（生成器里路径统一不带尾斜杠）
function normalizePagePath(p) {
  return p !== '/' && p.endsWith('/') ? p.slice(0, -1) : p
}

// 博客详情页动态 meta + 正文 SEO 注入：/blog/<slug> 不在静态 PAGE_META 里（动态路由），
// 这里按 slug 查库取标题/摘要/标签/正文，在边缘直接注入 meta、Article JSON-LD 和语义化
// <article> 供不执行 JS 的爬虫抓取（Vue 挂载后自动接管 #app）。
// 任何失败都返回 null 走默认 meta，绝不影响页面本身。
async function getBlogPostMeta(env, path) {
  try {
    if (!env || !env.DB) return null
    const m = normalizePagePath(path).match(/^\/blog\/([a-z0-9-]+)$/i)
    if (!m) return null
    const slug = m[1].toLowerCase()
    const row = await env.DB
      .prepare(
        `SELECT title, summary, content, tags, cover, author_name, published_at, updated_at
         FROM blog_posts
         WHERE slug = ? AND status = 'published'`,
      )
      .bind(slug)
      .first()
    if (!row) return null
    const title = String(row.title || '').trim()
    if (!title) return null
    const summary = String(row.summary || '').trim() || title
    return {
      title: `${title} | ${appTitle}`,
      description: summary,
      keywords: String(row.tags || '').trim(),
      ogUrl: `${siteOrigin}/blog/${slug}/`,
      article: {
        rawTitle: title,
        summary,
        content: String(row.content || ''),
        authorName: String(row.author_name || appTitle).trim(),
        publishedAt: row.published_at || row.updated_at || '',
        updatedAt: row.updated_at || row.published_at || '',
        cover: String(row.cover || '').trim(),
      },
    }
  } catch (e) {
    console.error('[middleware] blog meta query failed:', e)
    return null
  }
}

function renderBlogSeoFallbackHtml(article) {
  const esc = (s) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  // 去掉常见 Markdown 语法符号，按空行分段，确保纯文本干净且无 XSS 风险
  const paragraphs = article.content
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[a-z0-9_-]*\n?/gi, '').trim())
    .split(/\n{2,}/)
    .map((p) => p.replace(/^#+\s*/gm, '').trim())
    .filter(Boolean)
    .slice(0, 120)
    .map((p) => `<p>${esc(p)}</p>`)
    .join('\n')
  return `<main><article><h1>${esc(article.rawTitle)}</h1><p>${esc(article.summary)}</p>${paragraphs}</article></main>`
}

// ---- 工具开关拦截：后台关闭的工具，前台页面直达也一并拦下 ----
// 后台「工具开关」把某个工具（或其所属分类）关掉后，首页列表虽已不展示，
// 但 SPA 路由是全量静态注册的，深链 / 收藏夹直达仍能打开页面，构建期
// 预渲染的 HTML 还会把工具内容喂给爬虫。这里在返回页面前检查停用集合：
// 命中 → 302 跳 /404。用临时重定向而非 404/301：
// 工具重新开启后立即恢复访问与收录，不留下永久除名副作用。
// 精确匹配工具 url，不做前缀匹配：/notes/share/:token 等挂在工具路径下
// 的公开子页不受影响。开关数据走 utils/tool-switch.js 的 isolate 级
// TTL 缓存（防逐请求查库的放大面），查询失败放行（fail-open），
// 前端路由守卫还有一层同样的拦截。
async function isToolPageDisabled(env, path) {
  try {
    const db = env?.DB
    if (!db) return false
    // 防编码/重复斜杠变体绕过：Pages 静态层可能把 %75（'u'）、// 等
    // 规范化后命中预渲染资产，若按原始字符串比对就会漏拦。这里按同样
    // 口径归一（解码失败如非法 % 序列则保留原样，按原样比对）。
    let norm = path !== '/' && path.endsWith('/') ? path.slice(0, -1) : path
    try {
      norm = decodeURIComponent(norm)
    } catch {
      /* 保留原样 */
    }
    norm = norm.replace(/\/+/g, '/')
    // 预渲染资产形态：顶部静态资源分支的扩展名清单不含 .html，而
    // dist/<route>/index.html 是真实存在的文件，Pages 按字面路径直接
    // 下发——不剥后缀的话 /<停用工具>/index.html 可原样取回预渲染页面。
    norm = norm.replace(/(?:\/index)?\.html$/i, '')
    if (norm === '/404' || norm === '' || norm.startsWith('/admin')) return false
    const view = await getToolSwitchView(db)
    if (!view) return false
    // vue-router 大小写不敏感匹配（/USERINFO/TODOS 也能进工具页），
    // has() 内部按「去尾斜杠 + 小写」归一比对，堵住大写变体绕过
    return view.has(norm)
  } catch (e) {
    console.error('[middleware] tool switch check failed:', e)
    return false
  }
}

async function maybeRewritePageMeta(request, path, response, env) {
  try {
    if (request.method !== 'GET') return response
    const contentType = response.headers.get('Content-Type') || ''
    if (response.status !== 200 || !contentType.includes('text/html')) return response

    const normPath = normalizePagePath(path)
    let meta = PAGE_META[normPath]
    if (!meta) {
      // 博客详情页（动态路由）查库兜底
      meta = await getBlogPostMeta(env, path)
    }

    const html = await response.text()
    let out = html

    // ---- canonical：所有经过中间件的 200 HTML 都改写为路径自引用。
    // 基础模板里的 canonical 指向首页，若工具页不改写，会被搜索引擎当作首页重复
    const canonicalUrl = normPath === '/' ? `${siteOrigin}/` : `${siteOrigin}${normPath}/`
    const canonicalTag = `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}">`
    if (out.includes('rel="canonical"')) {
      out = out.replace(/<link\s+rel="canonical"[^>]*>/i, canonicalTag)
    } else {
      out = out.replace(/<\/head>/i, `${canonicalTag}\n  </head>`)
    }

    if (meta) {
      out = out.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(meta.title)}</title>`)
      out = replaceMetaContent(out, 'description', meta.description)
      out = replaceMetaContent(out, 'keywords', meta.keywords)
      out = replaceMetaContent(out, 'og:title', meta.title)
      out = replaceMetaContent(out, 'og:description', meta.description)
      out = replaceMetaContent(out, 'og:url', meta.ogUrl)
      out = replaceMetaContent(out, 'twitter:title', meta.title)
      out = replaceMetaContent(out, 'twitter:description', meta.description)

      // ---- 工具页结构化数据：SoftwareApplication，争取搜索富摘要。
      // 仅静态收录的工具页注入；博客详情走 og:url 的 canonical 即可
      if (PAGE_META[normPath]) {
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
        const graph = normPath !== '/'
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
        // `<` 转义为 unicode，防止文本里出现 </script> 提前闭合标签
        const ldJson = JSON.stringify(graph).replace(/</g, '\\u003c')
        out = out.replace(/<\/head>/i, `  <script type="application/ld+json">${ldJson}</script>\n  </head>`)
      } else if (meta.article) {
        const ld = {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: meta.article.rawTitle,
          description: meta.article.summary,
          url: meta.ogUrl,
          author: { '@type': 'Person', name: meta.article.authorName },
          ...(meta.article.publishedAt ? { datePublished: meta.article.publishedAt } : {}),
          ...(meta.article.updatedAt ? { dateModified: meta.article.updatedAt } : {}),
          ...(meta.article.cover ? { image: meta.article.cover } : {}),
        }
        const ldJson = JSON.stringify(ld).replace(/</g, '\\u003c')
        out = out.replace(/<\/head>/i, `  <script type="application/ld+json">${ldJson}</script>\n  </head>`)
        // 往空 #app 壳里注入语义化 <article> 正文，让不执行 JS 的爬虫直接抓到文章内容；
        // 浏览器端 Vue 挂载后会无缝接管 #app
        out = out.replace(/<div\s+id=["']app["']\s*><\/div>/i, `<div id="app">${renderBlogSeoFallbackHtml(meta.article)}</div>`)
      }
    } else if (normPath !== '/') {
      // 无专属 meta 且非首页：登录页 / 个人中心 / admin 后台 / 404 及
      // 未收录进 _page-meta.js 的路径。这些页面会 fallback 成首页的
      // title/keywords/description，被搜索引擎当作"一批首页重复页"收录；
      // 统一注入 noindex 让其退出索引（首页、工具页、博客详情不受影响）。
      const robotsTag = '<meta name="robots" content="noindex">'
      if (/<meta\s+name=["']robots["']/i.test(out)) {
        out = out.replace(/<meta\s+name=["']robots["'][^>]*>/i, robotsTag)
      } else {
        out = out.replace(/<\/head>/i, `  ${robotsTag}\n  </head>`)
      }
    }

    const headers = new Headers(response.headers)
    headers.delete('Content-Length') // body 已变，交给运行时按实际长度生成

    // ---- 路径级 CSP 放宽：天地图 SDK 4.1.x 的内联脚本（2026-11 旅游地图点位不显示事故）----
    // 天地图 JS API（请求 v=4.0 实际返回 4.1.6）运行时会注入多段「内容随机」的内联
    // <script>（T.Label 等 UI 组件渲染依赖），hash 每次加载都不同，无法用 hash 白名单。
    // 全站放开 'unsafe-inline' 会废掉 hash 加固，所以只对旅游地图相关页面改写 script-src：
    // 去掉页面 hash、加 'unsafe-inline'（注意 CSP 规则：hash 与 unsafe-inline 并存时
    // 后者会被忽略，因此改写时必须把 hash 一并去掉）。其余指令原样保留。
    if (normPath === '/travel-map' || normPath.startsWith('/travel-map/')) {
      const csp = headers.get('Content-Security-Policy')
      if (csp) {
        headers.set(
          'Content-Security-Policy',
          csp.replace(
            /script-src[^;]*/i,
            `script-src 'self' 'unsafe-eval' 'unsafe-inline' https://static.cloudflareinsights.com https://accounts.google.com https://giscus.app https://api.tianditu.gov.cn`
          )
        )
      }
    }

    // ---- 页面 HTML 一律 no-store（2026-10 深链白屏二次事故）----
    // _headers 只能按请求路径匹配：/ 与 /index.html 有 no-store 规则，
    // 但工具页深链（/skill-poster/ 等全部页面路由）经本
    // 中间件返回，只拿到 Pages 默认的 max-age=0 —— 实测该形式会被 zone 的
    // Browser Cache TTL 改写成 max-age=14400，浏览器 4 小时内不再回源。
    // 发版后旧 HTML 引用的旧 hash chunk 已删 → 白屏；index.html 的 inline
    // 版本守卫会探测到并 reload，但普通导航仍命中同一份缓存，耗尽 2 次预算
    // 后停在白屏，手动 F5（强制回源）才恢复。no-store 形式不会被 TTL 改写
    // （与 _headers 的 / 规则同一结论）。HTML 只有 ~7KB 且 cf-cache-status
    // 本就是 DYNAMIC，不回源到边缘缓存，重复回源成本可忽略。
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
    headers.set('Pragma', 'no-cache')
    headers.set('Expires', '0')
    headers.set('X-Page-Meta', 'rewritten')
    return new Response(out, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  } catch (e) {
    // 改写失败绝不能影响页面本身可用：原样返回
    console.error('[middleware] rewrite page meta failed:', e)
    return response
  }
}

// 被封禁 IP 看到的 HTML 提示页（页面请求）；API 请求返回 JSON 403
const BANNED_HTML = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>访问受限</title></head><body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;color:#333;background:#f5f6f7"><div style="text-align:center"><div style="font-size:40px">🚫</div><h1 style="font-size:18px;margin:12px 0 8px">访问受限</h1><p style="color:#777;font-size:14px;margin:0">您的网络对本站的访问已被限制，如有疑问请联系站长。</p></div></body></html>`

export async function onRequest(context) {
  const { request, env } = context
  const path = new URL(request.url).pathname
  const startedAt = Date.now()

  // Static assets bypass IP-ban lookups and response wrapping. Missing code assets must never receive HTML.
  if (/\.(js|css|png|jpg|svg|ico|woff2?|ttf|webp|json|xml|txt)$/.test(path)) {
    // ---- Admin chunk 鉴权门禁：无有效票据一律 403（不返回 HTML，与下方 404 兜底同一原则）----
    if (ADMIN_CHUNK_RE.test(path)) {
      const ticket = parseCookieHeader(request.headers.get('Cookie'))[ASSET_TICKET_COOKIE]
      const ticketUid = await verifyAssetTicket(ticket, env?.JWT_SECRET)
      if (!ticketUid) {
        return new Response('Forbidden', {
          status: 403,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      }
    }
    const response = await context.next()
    const contentType = response.headers.get('Content-Type') || ''
    const expectedType = path.startsWith('/js/')
      ? /(?:java|ecma)script/i
      : path.startsWith('/css/') ? /text\/css/i : null
    if (expectedType && (response.status !== 200 && response.status !== 304 || (response.status === 200 && !expectedType.test(contentType)))) {
      return new Response(null, {
        status: 404,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
        },
      })
    }
    // admin chunk 走鉴权下发，缓存属性必须从公共 immutable 收敛为 private：
    // 不允许被共享缓存层按 URL 留存后泄露给无票据的后续请求
    if (ADMIN_CHUNK_RE.test(path)) {
      const headers = new Headers(response.headers)
      headers.set('Cache-Control', 'private, max-age=31536000, immutable')
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      })
    }
    return response
  }

  // ---- IP 封禁拦截（ip_bans 表，后台「工具使用记录」页管理）----
  // 管理端点豁免：若管理员 IP 被误封（如与滥用者同一出口 IP），仍能进后台解封；
  // /api/admin/* 本身有 JWT + is_admin 鉴权，豁免不构成暴露面。
  // /admin 页面壳同样豁免：SPA 的 HTML 都进不来则后台永远打不开，解封后门名存实亡
  // （壳本身无敏感数据，真正的数据接口全部在 /api/admin/* 的鉴权后面）
  if (!path.startsWith('/api/admin') && !path.startsWith('/admin')) {
    const clientIp = request.headers.get('CF-Connecting-IP')
    if (clientIp && (await isIpBanned(env?.DB, clientIp))) {
      if ((request.headers.get('Accept') || '').includes('text/html')) {
        return new Response(BANNED_HTML, {
          status: 403,
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        })
      }
      return new Response(JSON.stringify({ success: false, error: '您的访问已被限制' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      })
    }
  }

  // ---- Supabase Realtime WebSocket 代理（functions/sb/[[path]].js）----
  // 101 升级响应绝不能被本中间件用 new Response() 重包装（构造 101 状态的
  // Response 会直接抛异常），必须原样透传；IP 封禁已在上方先行拦截。
  // /sb/rest/* 无需特判：普通 JSON 响应走下方常规安全头包装即可。
  if (path.startsWith('/sb/realtime/')) {
    return await context.next()
  }

  const origin = request.headers.get('Origin')

  // 非受保护路径直接走原逻辑（页面 HTML 顺带按路径改写 SEO meta）
  if (!needsCORS(path)) {
    // 后台已关闭的工具页：302 跳 /404。必须在 context.next() 之前拦，
    // 否则预渲染的页面 HTML（含工具正文）会先漏出去。
    // Location 用固定相对路径：不反射 request.url 的 Host（哪怕边缘
    // 层将来放行非常规 Host 头也无从构造跨源跳转），无开放重定向面。
    if ((request.method === 'GET' || request.method === 'HEAD') && (await isToolPageDisabled(env, path))) {
      return withSecurityHeaders(
        new Response(null, {
          status: 302,
          headers: {
            Location: '/404',
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            'X-Robots-Tag': 'noindex',
          },
        }),
      )
    }
    const resp = await context.next()
    const rewritten = await maybeRewritePageMeta(request, path, resp, context.env)
    const secured = withSecurityHeaders(rewritten)
    if (path.startsWith('/notes/share/')) {
      secured.headers.set('Referrer-Policy', 'no-referrer')
      secured.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive')
    }
    return secured
  }

  // OAuth2 公开端点：保留错误日志与安全头，但不再强制覆盖 CORS（端点自带 *）
  const oauthPublic = isOAuthPublicPath(path)

  // OPTIONS 预检：OAuth 公开端点允许任意来源；其余走白名单
  if (request.method === 'OPTIONS') {
    if (oauthPublic) {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, DPoP',
          'Access-Control-Max-Age': '86400',
        },
      })
    }
    return handleCORSPreflight(origin)
  }

  // 统一响应出口：同源不注入 CORS 只加安全头；跨源用白名单覆盖 CORS 头
  const finalize = (resp) => {
    if (!origin || oauthPublic) return withSecurityHeaders(resp)
    const corsHeaders = getCORSHeaders(origin)
    const headers = new Headers(resp.headers)
    for (const [k, v] of Object.entries(corsHeaders)) {
      headers.set(k, v)
    }
    // 兜底覆盖：无论端点是否手写了 CORS 头，middleware 都强制走白名单
    headers.set('X-Content-Type-Options', 'nosniff')
    headers.set('X-Frame-Options', 'DENY')
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    return new Response(resp.body, {
      status: resp.status,
      statusText: resp.statusText,
      headers,
    })
  }

  // 把错误日志任务交给 waitUntil（内部已吞掉所有异常，失败只记控制台）
  const scheduleErrorLog = (task) => {
    if (typeof context.waitUntil === 'function') {
      context.waitUntil(task)
    } else {
      // 本地 wrangler 某些版本无 waitUntil，兜底静默处理
      task.catch(() => {})
    }
  }

  let response
  try {
    response = await context.next()
  } catch (err) {
    // ⚠️ 未捕获异常不会走「失败响应」路径：异常会从 context.next() 直接抛上来
    // 穿透本中间件，由平台错误处理器返回 500 —— 必须在这里兜住：
    // 1) 落库到 api_error_logs（带真实异常堆栈）
    // 2) 返回统一的 JSON 500，不让平台默认错误页直接暴露给前端
    console.error(`[middleware] uncaught error on ${request.method} ${path}:`, err)
    response = new Response(
      JSON.stringify({ success: false, error: '服务器内部错误' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
    if (shouldLogError(path, 500)) {
      const task = captureApiError(context, response, path, startedAt, {
        errorMessage: err?.message || String(err),
        errorStack: err?.stack || null,
        stage: 'uncaught-exception',
      })
      scheduleErrorLog(task)
    }
    return finalize(response)
  }

  // 失败请求统一落库（异步，不阻塞响应；内部已吞掉所有异常）
  if (shouldLogError(path, response.status)) {
    scheduleErrorLog(captureApiError(context, response, path, startedAt))
  }

  // detail 字段（error.stack）只落库不出站：落库任务已在上面拿到完整 body 克隆，
  // 这里重建的响应剔除 detail 后才返回客户端
  if (response.status >= 400) {
    response = await stripErrorDetail(response)
  }

  return finalize(response)
}