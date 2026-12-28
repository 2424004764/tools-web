import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { onRequest } from '../functions/_middleware.js'
import { invalidateToolSwitchCache } from '../functions/utils/tool-switch.js'

const policy = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8')
  .match(/Permissions-Policy: (.+)/)[1]

function page(path, body = '', env = {}) {
  return onRequest({
    request: new Request('https://tool.fologde.com' + path),
    env,
    next: async () => new Response(body, {
      headers: { 'content-type': 'text/html', 'permissions-policy': policy },
    }),
  })
}

test('device access is scoped to the required document', async () => {
  for (const [path, device] of [
    ['/qrcode-scan/', 'camera'],
    ['/screen-recorder/', 'microphone'],
    ['/json/', null],
  ]) {
    const res = await page(path)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('permissions-policy'),
      device ? policy.replace(device + '=()', device + '=(self)') : policy)
  }
})

test('public indexes follow the same tool switches as direct navigation', async () => {
  const { exclude } = JSON.parse(readFileSync(new URL('../public/_routes.json', import.meta.url)))
  const env = { DB: { prepare: () => ({ all: async () => ({ results: [{ url: '/json/' }] }) }) } }
  invalidateToolSwitchCache()
  try {
    for (const path of ['/sitemap.xml', '/llms.txt']) {
      assert.ok(!exclude.includes(path))
      const body = readFileSync(new URL('../public' + path, import.meta.url), 'utf8')
      assert.match(body, /fologde\.com\/json\//)
      const filtered = await (await page(path, body, env)).text()
      assert.doesNotMatch(filtered, /fologde\.com\/json\//)
      assert.match(filtered, /fologde\.com\/qrcode\//)
    }
  } finally {
    invalidateToolSwitchCache()
  }
})

test('device links without the trailing slash redirect with their query intact', async () => {
  for (const path of ['/qrcode-scan', '/screen-recorder', '/json']) {
    const res = await page(path + '?example=1')
    assert.equal(res.status, 301)
    assert.equal(res.headers.get('location'), path + '/?example=1')
  }
})

test('retired rename tool URLs return Gone before rendering the SPA', async () => {
  for (const path of ['/batch-rename', '/batch-rename/', '/batch-rename/index.html', '/images/logo/batch-rename.svg']) {
    const res = await page(path)
    assert.equal(res.status, 410)
    assert.equal(res.headers.get('x-robots-tag'), 'noindex')
  }
})

test('retired OCR URLs return Gone before rendering the SPA', async () => {
  for (const path of ['/image-ocr', '/image-ocr/', '/image-ocr/index.html', '/images/logo/image-ocr.svg']) {
    const res = await page(path)
    assert.equal(res.status, 410)
    assert.equal(res.headers.get('x-robots-tag'), 'noindex')
  }
})
