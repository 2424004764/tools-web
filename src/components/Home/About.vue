<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useToolsStore } from '@/store/modules/tools';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useLocale } from '@/i18n';
const { isEn } = useLocale()
const gitUrl = ref(import.meta.env.VITE_GIT_URL || '')
const rawGitUrl = ref(import.meta.env.VITE_RAW_GIT_URL || '')
const appTitle = ref(import.meta.env.VITE_APP_TITLE || '')
const siteAddr = ref(import.meta.env.VITE_MY_SITE_ADDR || '')
const promoVideoUrl = 'https://tool-r2.fologde.com/video/%E4%B8%80%E6%96%B9%E5%B7%A5%E5%85%B7%E7%AE%B1_%E5%AE%A3%E4%BC%A0%E7%89%87_16x9.mp4'
const toolsStore = useToolsStore()

// 计算工具总数
const totalTools = computed(() => {
  let count = 0
  for (const cate of toolsStore.cates) {
    count += cate.list?.length || 0
  }
  return count
})

// 构建时间显示在底部页脚（Floor.vue），所有页面都能看到

onMounted(async () => {
  if (toolsStore.cates.length === 0) {
    await toolsStore.getToolCate()
  }
})

/**
 * 清理缓存并强制刷新（保留登录态）
 *
 * 清理范围：
 *   ① 本项目 /shopping-list/ 作用域的 Service Worker
 *   ② 本项目命名空间（tools-web-pwa-）下的 Cache API 缓存
 *   ③ sessionStorage（仅本次会话的临时数据）
 *
 * 不清理：
 *   ✗ localStorage（包含登录态 / 收藏夹 / 偏好，删了下次要重新登录）
 *   ✗ cookies（同登录态）
 *
 * 之后用 location.replace() 强制刷新 —— 比 reload() 更彻底，
 * 会重新发起新请求而不是从 bfcache 还原。
 */
async function clearCacheAndReload() {
  const messages: string[] = []

  // ① 仅清理本项目 PWA 作用域下的注册
  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations()
      const appRegs = regs.filter(r => {
        const url = new URL(r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || '')
        return url.origin === location.origin && /\/(?:dev-)?sw\.js$/.test(url.pathname)
      })
      await Promise.all(appRegs.map(r => r.unregister()))
      if (appRegs.length) messages.push(`SW ×${appRegs.length}`)
    } catch (e) { /* ignore */ }
  }

  // ② 仅清理 vite-plugin-pwa 为本项目创建的缓存
  if ('caches' in window) {
    try {
      const keys = await caches.keys()
      const appKeys = keys.filter(k => k.startsWith('tools-web-pwa-'))
      await Promise.all(appKeys.map(k => caches.delete(k)))
      if (appKeys.length) messages.push(`Cache ×${appKeys.length}`)
    } catch (e) { /* ignore */ }
  }

  // ③ 清 sessionStorage（可选，主要是清掉一些临时标记）
  try {
    sessionStorage.clear()
    messages.push('sessionStorage')
  } catch (e) { /* ignore */ }

  if (messages.length > 0) {
    ElMessage.success(isEn.value ? `Cleared ${messages.join(' / ')}, reloading…` : `已清理 ${messages.join(' / ')}，正在刷新…`)
  } else {
    ElMessage.success(isEn.value ? 'Nothing to clear, reloading…' : '无可清理项，正在刷新…')
  }

  // 用 replace 而非 reload：replace 不依赖当前内存状态，
  // 强制从服务器重新拉取，避免 bfcache 还原旧页面
  setTimeout(() => {
    window.location.replace(location.pathname + location.search + location.hash)
  }, 500)
}

/**
 * 完全重置 —— 警告：会清掉登录态、收藏夹、所有偏好
 *
 * 在"清理缓存"基础上额外清掉：
 *   ④ localStorage（含登录 token、用户偏好、收藏夹等）
 *
 * 用户确认后才执行，避免误操作。
 */
async function fullReset() {
  try {
    await ElMessageBox.confirm(
      isEn.value
        ? 'This will clear all local data (sign-in session, favorites, preferences, etc.) and force reload. Continue?'
        : '将清除所有本地数据（登录态、收藏夹、偏好设置等），并强制刷新页面。继续？',
      isEn.value ? 'Full Reset' : '完全重置',
      {
        confirmButtonText: isEn.value ? 'Confirm Reset' : '确定重置',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
        type: 'warning',
        confirmButtonClass: 'el-button--danger',
      }
    )
  } catch {
    return // 用户取消
  }

  // 仅清理本项目 PWA 缓存与 /shopping-list/ 作用域的 SW
  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(
        regs
          .filter(r => {
            const url = new URL(r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || '')
            return url.origin === location.origin && /\/(?:dev-)?sw\.js$/.test(url.pathname)
          })
          .map(r => r.unregister()),
      )
    } catch (e) { /* ignore */ }
  }
  if ('caches' in window) {
    try {
      const keys = await caches.keys()
      await Promise.all(keys.filter(k => k.startsWith('tools-web-pwa-')).map(k => caches.delete(k)))
    } catch (e) { /* ignore */ }
  }
  try { sessionStorage.clear() } catch (e) { /* ignore */ }
  // ④ 清 localStorage —— 登录态/收藏等都会丢
  try { localStorage.clear() } catch (e) { /* ignore */ }

  ElMessage.success(isEn.value ? 'Full reset complete, redirecting to home…' : '已完全重置，3 秒后跳到首页…')
  setTimeout(() => {
    // 跳到首页确保清理完整（路由可能已被破坏）
    window.location.replace('/')
  }, 800)
}
</script>

<template>
  <div class="flex flex-col mt-8 flex-1 items-center bg-white rounded-md p-4 md:p-10">
    <div class="p-1 w-full md:p-5 md:w-2/3">
      <h1 class="text-h2 font-bold">{{ isEn ? `About ${appTitle || 'Yifang Tools'} (based on Tools-Web)` : `关于 ${appTitle}（源自：Tools-Web）` }}</h1>
      <p class="mt-6">
        <el-text v-if="!isEn">本站是一个开源免费的工具站，基于（<el-link :href="gitUrl" target="_blank" type="primary">Tools-Web</el-link>）二次开发，部署在Cloudflare上。包含开发、文本、媒体、图表、生活、查询等 <span class="text-primary font-bold">{{ totalTools }}</span> 种实用工具，完全开源免费；如果对您有帮助，请将其分享给您的朋友，并且添加到收藏夹中！顺便再点个⭐️吧（<el-link :href="rawGitUrl" target="_blank" type="primary">Tools-Web源站</el-link>）！因为是纯前端，所以请求外部第三方接口用的Cloudflare 的functions实现。</el-text>
        <el-text v-else>This site is a free, open-source online toolbox built upon <el-link :href="gitUrl" target="_blank" type="primary">Tools-Web</el-link> and deployed on Cloudflare. It includes <span class="text-primary font-bold">{{ totalTools }}</span> practical tools across development, text, media, charts, utilities, and lookups. If you find it helpful, please share it with friends, bookmark it, and give a ⭐️ to <el-link :href="rawGitUrl" target="_blank" type="primary">Tools-Web</el-link>! External API requests are proxied via Cloudflare Functions.</el-text>
      </p>

      <h2 class="text-h2 font-bold mt-6 mb-4">{{ isEn ? 'Promo Video' : '宣传视频' }}</h2>
      <div class="w-full aspect-video rounded-lg overflow-hidden bg-black shadow-sm border border-gray-200">
        <video
          :src="promoVideoUrl"
          controls
          preload="metadata"
          playsinline
          class="w-full h-full object-contain"
        >
          <template v-if="!isEn">您的浏览器不支持视频播放，可<a :href="promoVideoUrl" target="_blank" rel="noopener noreferrer">点击这里下载观看</a>。</template>
          <template v-else>Your browser does not support video playback. <a :href="promoVideoUrl" target="_blank" rel="noopener noreferrer">Click here to download</a>.</template>
        </video>
      </div>

      <h2 class="text-h2 font-bold mt-6 mb-6">{{ isEn ? 'Tech Stack' : '技术' }}</h2>
      <p>
        <el-text v-if="!isEn">主要基于Vite + Vue + ElementPlus + Typescript + TailwindCss + Cloudflare Functions开发，某些工具使用了第三方开源库，您可以在仓库的 <el-link :href="gitUrl + '/blob/master/package.json'" target="_blank" type="primary">package.json</el-link> 文件中找到完整的列表。</el-text>
        <el-text v-else>Built with Vite + Vue + Element Plus + TypeScript + Tailwind CSS + Cloudflare Functions. Some tools use third-party open-source libraries—see the full list in <el-link :href="gitUrl + '/blob/master/package.json'" target="_blank" type="primary">package.json</el-link>.</el-text>
      </p>
        <div>
          {{ isEn ? 'Free AI providers used:' : '本站用到的免费AI：' }}
            <ul class="list-disc list-inside ml-4">
              <li>
                <el-link href="https://pollinations.ai" target="_blank" type="primary">pollinations.ai</el-link>
              </li>
              <li>
                <el-link href="https://platform.aitools.cfd/" target="_blank" type="primary">platform.aitools.cfd</el-link>
              </li>
            </ul>
        </div>
      <h2 class="text-h2 font-bold mt-6 mb-6">{{ isEn ? 'Found a Bug?' : '发现了 Bug？' }}</h2>
      <p>
        <el-text v-if="!isEn">如果您发现了 Bug，或者某些功能未能按预期工作，请在 GitHub 仓库的 <el-link type="primary" target="_blank" :href="gitUrl + '/issues/new'" class="">issues</el-link> 中提交错误报告。</el-text>
        <el-text v-else>If you encounter a bug or something does not work as expected, please submit an issue on <el-link type="primary" target="_blank" :href="gitUrl + '/issues/new'" class="">GitHub issues</el-link>.</el-text>
      </p>
      <h2 class="text-h2 font-bold mt-6 mb-6">{{ isEn ? 'Missing a Tool?' : '没找到想要的工具？' }}</h2>
      <p>
        <el-text v-if="!isEn">如果你发现本站没有你想要的工具，可以在本页面最下方的评论区留言，或者直接添加站长微信提需求，我会认真查看每一条建议！</el-text>
        <el-text v-else>If you need a tool that is not here yet, leave a comment below or reach out via WeChat—every suggestion is read carefully!</el-text>
      </p>
      <p class="mt-2" v-if="siteAddr">
        <el-text class="text-body-sm text-gray-500">{{ isEn ? 'WeChat: Scan the QR code under "Maintainer Info" below to follow and send a message.' : '微信入口：扫描下方「站长信息」中的公众号二维码，关注后留言即可。' }}</el-text>
      </p>
      <template v-if="siteAddr">
      <h2 class="text-h2 font-bold mt-6 mb-6">{{ isEn ? 'Maintainer Info' : '站长信息' }}</h2>
      <p>
          <el-text>{{ isEn ? 'Website: ' : '站长个人网站：' }}<el-link type="primary" target="_blank" :href="siteAddr" class="">{{siteAddr}}</el-link></el-text>
        </p>
         <p class="mt-2">
          <el-text>{{ isEn ? 'WeChat Official Account: ' : '公众号：' }}<el-text type="primary" class="font-medium">《全栈缝合车间》</el-text></el-text>
        </p>
        <div class="mt-3 flex items-center gap-4">
          <img
            src="https://tool-r2.fologde.com/qrcode_for_gh_ab396f4a9554_344.jpg"
            :alt="isEn ? 'WeChat Official Account QR Code' : '公众号《全栈缝合车间》二维码'"
            class="w-36 h-36 rounded-md border border-gray-200 shadow-sm bg-white"
            referrerpolicy="no-referrer"
            loading="lazy"
          />
          <el-text class="text-body-sm text-gray-500 leading-6">
            <template v-if="!isEn">扫码关注<br />获取更多工具更新与开发动态</template>
            <template v-else>Scan to follow<br />for tool updates &amp; dev news</template>
          </el-text>
        </div>
      </template>

      <h2 class="text-h2 font-bold mt-6 mb-6">{{ isEn ? 'Friendly Links' : '友情链接' }}</h2>
      <p>
        <el-text>linux.do：<el-link href="https://linux.do" type="primary" target="_blank">https://linux.do</el-link></el-text>
      </p>
      <p class="mt-2">
        <el-text v-if="!isEn">想互换友链？可在任意页面底部点击「申请友链」提交，审核通过后会展示在全站页脚。</el-text>
        <el-text v-else>Want to exchange links? Click "Apply Link" in the footer on any page to submit a request.</el-text>
      </p>

      <h2 class="text-h2 font-bold mt-6 mb-6">{{ isEn ? 'Cache & Page Management' : '页面管理' }}</h2>
      <div class="space-y-4">
        <p class="text-body-sm text-ink-700" v-if="!isEn">
          如果你遇到 <strong class="text-danger-600">刷新没变化</strong>、<strong class="text-danger-600">看不到新工具</strong>、
          <strong class="text-danger-600">界面显示陈旧</strong> 等问题，可以用下面的按钮清理本地缓存并强制拉取最新版本。
        </p>
        <p class="text-body-sm text-ink-700" v-else>
          If you experience <strong class="text-danger-600">stale pages</strong>, <strong class="text-danger-600">missing new tools</strong>,
          or <strong class="text-danger-600">outdated UI</strong>, use the buttons below to clear local caches and reload the latest version.
        </p>
        <p class="text-body-sm text-ink-700">
          <span class="inline-block w-2 h-2 rounded-full bg-accent-500 mr-1.5 align-middle"></span>
          <template v-if="!isEn"><strong>清理缓存并刷新</strong>：保留你的登录态、收藏夹等数据，只清掉缓存层面的旧资源。</template>
          <template v-else><strong>Clear Cache &amp; Reload</strong>: Keeps your sign-in session and favorites while clearing cached assets.</template>
        </p>
        <p class="text-body-sm text-ink-700">
          <span class="inline-block w-2 h-2 rounded-full bg-danger-500 mr-1.5 align-middle"></span>
          <template v-if="!isEn"><strong>完全重置</strong>：在清理缓存基础上，额外清掉登录态、偏好设置等所有本地数据，刷新后需要重新登录。</template>
          <template v-else><strong>Full Reset</strong>: Clears caches plus all local data (sign-in session, preferences). You will need to sign in again.</template>
        </p>
        <div class="flex flex-wrap gap-3 pt-2">
          <el-button type="primary" size="large" @click="clearCacheAndReload">
            {{ isEn ? '🧹 Clear Cache & Reload' : '🧹 清理缓存并刷新' }}
          </el-button>
          <el-button type="danger" plain size="large" @click="fullReset">
            {{ isEn ? '⚠️ Full Reset (clears login)' : '⚠️ 完全重置（含登录态）' }}
          </el-button>
        </div>
        <el-text size="small" class="text-ink-500 block" v-if="!isEn">
          清理的是浏览器本地的缓存层（磁盘缓存 / Service Worker / Cache API / 内存缓存），
          与服务端无关。如果清理后仍未看到最新版本，请到
          <el-link type="primary" target="_blank" :href="gitUrl + '/issues/new'">GitHub issues</el-link>
          反馈。
        </el-text>
        <el-text size="small" class="text-ink-500 block" v-else>
          This only clears browser-side caches (disk cache / Service Worker / Cache API / memory cache). If you still don't see the latest version, please report on
          <el-link type="primary" target="_blank" :href="gitUrl + '/issues/new'">GitHub issues</el-link>.
        </el-text>
      </div>

    </div>
  </div>
</template>

<style scoped>
/* 友链页面样式，暂时无独立类 */
</style>