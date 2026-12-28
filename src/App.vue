<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted, defineAsyncComponent, defineComponent, h } from 'vue'
import CustomerSupport from '@/components/Common/CustomerSupport.vue'
import LayoutSkeleton from "@/components/Layout/LayoutSkeleton.vue";
import { useComponentStore } from "@/store/modules/component";
// 异步加载：SimilarRecommend + Comments 合并到同一 chunk，省一次 HTTP 请求
const Discuss = defineAsyncComponent({
  loader: () => import('@/components/Layout/Discuss.vue'),
  delay: 100,
})

// 布局组件异步化：减少首屏主 bundle 体积；用骨架占位避免布局抖动
const Header = defineAsyncComponent({
  loader: () => import('@/components/Layout/Header/Header.vue'),
  loadingComponent: defineComponent({ render: () => h(LayoutSkeleton, { variant: 'header' }) }),
  delay: 100, // 100ms 内加载完不闪骨架（local cache 命中）
})
const Left = defineAsyncComponent({
  loader: () => import('@/components/Layout/Left/Left.vue'),
  loadingComponent: defineComponent({ render: () => h(LayoutSkeleton, { variant: 'left' }) }),
  delay: 100,
})
const Floor = defineAsyncComponent({
  loader: () => import('@/components/Layout/Floor/Floor.vue'),
  loadingComponent: defineComponent({ render: () => h(LayoutSkeleton, { variant: 'floor' }) }),
  delay: 100,
})
// 异步加载：最近使用悬浮按钮（fixed 定位，骨架不影响布局）
const RecentToolsFab = defineAsyncComponent({
  loader: () => import('@/components/Common/RecentToolsFab.vue'),
  delay: 100,
})
// 异步加载：命令面板（Ctrl+K 快速搜索 / AI 找工具）与意见反馈弹窗（fixed 定位）
const CommandPalette = defineAsyncComponent({
  loader: () => import('@/components/Common/CommandPalette.vue'),
  delay: 100,
})
const FeedbackDialog = defineAsyncComponent({
  loader: () => import('@/components/Common/FeedbackDialog.vue'),
  delay: 100,
})

import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import Top from '~icons/ep/top'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'

const { t, locale } = useI18n()
const elLocale = ref<any>(zhCn)
watch(
  locale,
  async (val) => {
    if (val === 'en-US') {
      const mod = await import('element-plus/dist/locale/en.mjs')
      elLocale.value = mod.default
    } else {
      elLocale.value = zhCn
    }
  },
  { immediate: true },
)

const showBackTop = ref(false)
const onScroll = () => {
  showBackTop.value = (window.pageYOffset || document.documentElement.scrollTop) > 300
}
const smoothScrollTop = () => {
  const scrollTop = document.documentElement.scrollTop || document.body.scrollTop
  if (scrollTop <= 0) return
  const step = () => {
    const current = document.documentElement.scrollTop || document.body.scrollTop
    if (current <= 0) return
    const distance = Math.max(current / 6, 10)
    document.documentElement.scrollTop = current - distance
    document.body.scrollTop = current - distance
    requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onUnmounted(() => window.removeEventListener('scroll', onScroll))
//store
const componentStore = useComponentStore();
const route = useRoute();
const handleShortcut = (event: KeyboardEvent) => {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' ||
      isAdminPage.value || isOAuthAuthorizePage.value || isOAuthDocsPage.value) return
  event.preventDefault()
  if (componentStore.commandPaletteVisible) componentStore.closeCommandPalette()
  else componentStore.openCommandPalette()
}
onMounted(() => window.addEventListener('keydown', handleShortcut))
onUnmounted(() => window.removeEventListener('keydown', handleShortcut))

// 判断是否为QA查看页面
const isQAViewPage = computed(() => {
  return route.name === 'qa-view';
});

// 判断是否为信件查看页面
const isLetterViewPage = computed(() => {
  return route.name === 'letterView';
});

// 判断是否为产品跳转中间页（纯净出站过渡，不带站点框架）
const isAppJumpPage = computed(() => {
  return route.name === 'app-jump';
});

// 判断是否为特殊页面（需要隐藏导航等元素）
const isSpecialPage = computed(() => {
  return isQAViewPage.value || isLetterViewPage.value || isAppJumpPage.value;
});

// 判断是否为后台管理页面（使用 AdminLayout，跳过默认 Header/Left/Floor）
const isAdminPage = computed(() => {
  return route.path.startsWith('/admin');
});

// 判断是否为 OAuth 独立页（授权页 / 接入文档页，不显示站点菜单/头部/评论等框架）
const isOAuthAuthorizePage = computed(() => {
  return route.name === 'oauthAuthorize';
});

// OAuth 接入文档页：自带左侧目录的文档布局，同样脱离站点框架（无分类栏/搜索/评论）
const isOAuthDocsPage = computed(() => {
  return route.name === 'oauthDocs';
});

// 判断是否为首页
const isHomePage = computed(() => {
  return route.name === 'home' || route.path === '/';
});

// 判断是否为「我的」子页面（如积分明细），需要隐藏底部评论交流
const isMeCreditsPage = computed(() => {
  return route.name === 'me-credits';
});

</script>

<template>
  <el-config-provider :locale="elLocale">
    <!-- 后台管理：AdminLayout 自带 Header/侧栏/Floor；OAuth 授权页/文档页：独立渲染，不带站点框架 -->
    <router-view v-if="isAdminPage || isOAuthAuthorizePage || isOAuthDocsPage" />

    <!-- 正常页面 -->
    <el-container v-else>
    <!-- left -->
    <el-aside
      v-if="!isSpecialPage"
      class="fixed top-0 left-0 h-full z-10 c-md:block c-sm:hidden c-xs:hidden"
      width="240px"
      v-show="!componentStore.leftCom"
    >
      <Left></Left>
    </el-aside>
    <el-drawer
      v-if="!isSpecialPage"
      show-close
      size="240px"
      :with-header="false"
      v-model="componentStore.leftComDrawer"
      direction="ltr"
      :lock-scroll="false"
    >
      <Left></Left>
    </el-drawer>

    <!-- right -->
    <el-container :class="!componentStore.leftCom && !isSpecialPage ? 'c-md:ml-[240px]' : ''">
      <el-header v-if="!isSpecialPage && !componentStore.hideAllUI">
        <Header />
      </el-header>
      <el-main :class="[isSpecialPage ? '' : 'c-xs:pt-16', componentStore.hideAllUI && !isSpecialPage ? 'c-xs:pt-0' : '']">
        <!-- 首帧路由未就绪（app.mount 早于 router.isReady，lazy chunk 尚未解析）时显示骨架屏。
             骨架必须放在 router-view 外面：Transition 的 out-in 模式下「骨架 ↔ 页面组件」的真实 DOM
             类型切换会因 leave 动画挂起而永远停在空注释占位，导致内容区空白（2026-10 首页空白事故）；
             首帧 Component 为空时 transition 的子节点是注释节点，注释的 leave 立即完成，不受影响 -->
        <LayoutSkeleton v-if="!route.matched.length" variant="page" />
        <!-- 路由切换不用 <transition>：out-in 的进度完全依赖 双重RAF + transitionend 回调链，
             任何一环没跑（页面不可见 RAF 冻结 / reduced-motion 竞态）leave 就永久挂起，
             旧页卡在 opacity:0、新页永不挂载 → 内容区空白（2026-10 退出登录后首页空白事故）。
             改用纯 CSS 进入动画：动画只作用于新页首帧渲染，不阻塞 DOM 切换、没有可卡死的 JS 状态，
             最坏情况（帧冻结/减少动效）只是没有动画，内容始终立即可见 -->
        <router-view v-slot="{ Component, route }">
          <component :is="Component" :key="route.path" class="page-enter"></component>
        </router-view>
        <Discuss v-if="!isSpecialPage && !isHomePage && !isMeCreditsPage && !componentStore.hideAllUI" />
      </el-main>
      <el-footer v-if="!isSpecialPage" class="md:mb-6 mt-12 c-xs:mb-12">
        <Floor />
      </el-footer>
    </el-container>

    <!-- 最近使用悬浮按钮 -->
    <RecentToolsFab />
    <CustomerSupport v-if="!isSpecialPage && !componentStore.hideAllUI" />

    <!-- 命令面板（Ctrl+K）与意见反馈弹窗：后台页与 OAuth 独立页不挂载 -->
    <CommandPalette v-if="componentStore.commandPaletteVisible && !isAdminPage && !isOAuthAuthorizePage && !isOAuthDocsPage" />
    <FeedbackDialog v-if="componentStore.feedbackDialogVisible && !isAdminPage && !isOAuthAuthorizePage && !isOAuthDocsPage" />

    <!-- 回到顶部 -->
    <transition name="backtop-fade">
      <button
        v-show="showBackTop && !isHomePage"
        type="button"
        :aria-label="t('common.backTop')"
        :title="t('common.backTop')"
        class="fixed right-[30px] bottom-[60px] z-50 cursor-pointer w-10 h-10 rounded-full bg-white shadow-lg flex items-center justify-center hover:bg-surface-2 transition-colors border border-border-subtle text-ink-700 hover:text-accent-600"
        @click="smoothScrollTop"
      >
        <el-icon :size="20" aria-hidden="true"><Top /></el-icon>
      </button>
    </transition>
  </el-container>
</el-config-provider>
</template>

<style scoped>
/* 站点由 window 统一滚动，el-main 保持 EP 默认的 overflow:auto 会让内部所有
   position:sticky 相对这个永不滚动的容器定位而失效（元素跟着页面滚走），放开裁剪 */
.el-main {
  overflow: visible;
}

/* 回到顶部按钮淡入淡出 */
.backtop-fade-enter-active,
.backtop-fade-leave-active {
  transition: opacity 0.3s ease;
}
.backtop-fade-enter-from,
.backtop-fade-leave-to {
  opacity: 0;
}

/* 手机端header固定后，el-header不占据空间 */
@media (max-width: 640px) {
  .el-container > .el-header {
    display: contents;
  }

  /* 给el-main添加顶部padding，避免被固定的header遮挡 */
  .el-container > .el-main {
    padding-top: 64px !important;
  }
}
</style>
