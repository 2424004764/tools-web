import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { onRequest as middlewareOnRequest } from '../functions/_middleware.js'
import { mintAssetTicket, assetTicketCookie, ASSET_TICKET_COOKIE } from '../functions/utils/asset-ticket.js'
import { hitMemoryLimit } from '../functions/utils/rate-limit.js'
import { onRequest as toolsOnRequest, invalidatePublicToolsCache } from '../functions/api/tools.js'
import { onRequest as siteConfigOnRequest, invalidateSiteConfigCache } from '../functions/api/site-config.js'
import { onRequest as commentsOnRequest } from '../functions/api/comments.js'
import { getActiveBanKeys, invalidateBanCache } from '../functions/utils/ip-ban.js'

test('public/_routes.json stays well below Cloudflare 100-rule limit and keeps admin-js protected', () => {
  const routes = JSON.parse(readFileSync(path.resolve('public/_routes.json'), 'utf-8'))
  assert.equal(routes.version, 1)
  assert.deepEqual(routes.include, ['/*'])
  assert.ok(routes.exclude.includes('/js/*'))
  assert.ok(routes.exclude.includes('/css/*'))
  assert.ok(routes.exclude.includes('/assets/*'))
  assert.ok(routes.exclude.includes('/images/*'))
  assert.ok(!routes.exclude.some((rule) => rule.includes('admin-js')))
  assert.ok(!routes.exclude.includes('/sitemap-blog.xml'))
  assert.ok(routes.include.length + routes.exclude.length <= 100)
})

test('middleware gates /admin-js/* chunks with asset ticket and marks authorized responses private', async () => {
  const secret = 'test-jwt-secret-key-for-admin-chunks'
  const unauthCtx = {
    request: new Request('https://tool.fologde.com/admin-js/AdminUsers-deadbeef.js'),
    env: { JWT_SECRET: secret },
    next: async () => new Response('export default {}', {
      status: 200,
      headers: { 'Content-Type': 'application/javascript' },
    }),
  }
  const denied = await middlewareOnRequest(unauthCtx)
  assert.equal(denied.status, 403)

  const ticket = await mintAssetTicket('admin-uid-1', secret)
  assert.match(assetTicketCookie(ticket), /Path=\/admin-js\b/)
  const authCtx = {
    request: new Request('https://tool.fologde.com/admin-js/AdminUsers-deadbeef.js', {
      headers: { Cookie: `${ASSET_TICKET_COOKIE}=${ticket}` },
    }),
    env: { JWT_SECRET: secret },
    next: async () => new Response('export default {}', {
      status: 200,
      headers: {
        'Content-Type': 'application/javascript',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    }),
  }
  const allowed = await middlewareOnRequest(authCtx)
  assert.equal(allowed.status, 200)
  assert.equal(allowed.headers.get('Cache-Control'), 'private, max-age=31536000, immutable')
})

test('middleware streams prerendered SEO tool pages zero-copy and preserves travel-map CSP override', async () => {
  const html = '<!doctype html><html><head><title>Prerendered</title></head><body>ok</body></html>'
  const ctx = {
    request: new Request('https://tool.fologde.com/travel-map/'),
    env: {},
    next: async () => new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': "default-src 'self'; script-src 'self' 'sha256-abc='; style-src 'self'",
      },
    }),
  }
  const resp = await middlewareOnRequest(ctx)
  assert.equal(resp.status, 200)
  assert.equal(resp.headers.get('X-Page-Meta'), 'prerendered')
  assert.match(resp.headers.get('Cache-Control') || '', /no-store/)
  assert.match(resp.headers.get('Content-Security-Policy') || '', /'unsafe-inline'/)
  assert.equal(await resp.text(), html)
})

test('public /api/tools and /api/site-config serve from isolate cache and respect invalidation', async () => {
  invalidatePublicToolsCache()
  let toolsQueries = 0
  const db = {
    prepare(sql) {
      return {
        all: async () => {
          if (sql.includes('WHERE t.is_enabled = 1')) {
            toolsQueries += 1
            return {
              results: [
                { id: 'json', title: 'JSON', url: '/json/', category_id: 2, category_name: '开发', description: 'desc', logo: '', sort_order: 1 },
              ],
            }
          }
          if (sql.includes('FROM site_config')) {
            toolsQueries += 1
            return {
              results: [{ key: 'comment_system', value: 'custom' }],
            }
          }
          return { results: [] }
        },
      }
    },
  }

  const r1 = await toolsOnRequest({ request: new Request('https://tool.fologde.com/api/tools'), env: { DB: db } })
  const r2 = await toolsOnRequest({ request: new Request('https://tool.fologde.com/api/tools'), env: { DB: db } })
  assert.equal(r1.status, 200)
  assert.equal(r2.status, 200)
  assert.equal(toolsQueries, 1)
  assert.match(r2.headers.get('Cache-Control') || '', /max-age=30/)

  invalidatePublicToolsCache()
  await toolsOnRequest({ request: new Request('https://tool.fologde.com/api/tools'), env: { DB: db } })
  assert.equal(toolsQueries, 2)

  invalidateSiteConfigCache()
  let configQueries = 0
  const cfgDb = {
    prepare() {
      return {
        all: async () => {
          configQueries += 1
          return { results: [{ key: 'comment_system', value: 'custom' }] }
        },
      }
    },
  }
  await siteConfigOnRequest({ request: new Request('https://tool.fologde.com/api/site-config?config_key=comment_system'), env: { DB: cfgDb } })
  await siteConfigOnRequest({ request: new Request('https://tool.fologde.com/api/site-config?config_key=products'), env: { DB: cfgDb } })
  assert.equal(configQueries, 1)
})

test('comments GET skips list query when total is 0 and ip-ban deduplicates concurrent loads', async () => {
  let commentSqlCount = 0
  const commentDb = {
    prepare() {
      const runCount = () => {
        commentSqlCount += 1
        return Promise.resolve({ c: 0 })
      }
      return {
        bind() {
          return {
            first: runCount,
            all: async () => {
              commentSqlCount += 1
              return { results: [] }
            },
          }
        },
      }
    },
  }
  const cResp = await commentsOnRequest({
    request: new Request('https://tool.fologde.com/api/comments?path=/json'),
    env: { DB: commentDb },
  })
  assert.equal(cResp.status, 200)
  assert.equal(commentSqlCount, 1)

  invalidateBanCache()
  let banLoads = 0
  const banDb = {
    prepare() {
      return {
        all: async () => {
          banLoads += 1
          await new Promise((r) => setTimeout(r, 10))
          return { results: [{ ip: '203.0.113.9' }] }
        },
      }
    },
  }
  const [s1, s2, s3] = await Promise.all([getActiveBanKeys(banDb), getActiveBanKeys(banDb), getActiveBanKeys(banDb)])
  assert.equal(banLoads, 1)
  assert.equal(s1.has('203.0.113.9'), true)
  assert.equal(s2, s3)

  assert.equal(hitMemoryLimit('test-ip', 2, 60).allowed, true)
  assert.equal(hitMemoryLimit('test-ip', 2, 60).allowed, true)
  assert.equal(hitMemoryLimit('test-ip', 2, 60).allowed, false)
})
