<script setup lang="ts">
// 分类工具列表页（设计稿2）：顶部大图标 + 分类名 + 搜索，下方网格卡片
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import IconSearch from '~icons/ep/search'
import IconArrowRight from '~icons/ep/arrow-right'
import IconStarFilled from '~icons/ep/star-filled'
import IconStar from '~icons/ep/star'
import IconRank from '~icons/ep/rank'
import IconLoading from '~icons/ep/loading'
import { useToolsStore } from '@/store/modules/tools'
import { useUserStore } from '@/store/modules/user'
import { getCateIcon } from './cateIcons'
import { useSpriteLogo } from '@/components/Tools/useSpriteLogo'
import { useHotSort } from '@/composables/useHotSort'
import {
  fetchFavoriteToolUrls,
  addFavoriteTool,
  removeFavoriteTool,
  normalizeToolUrl,
} from '@/api/favorite-tools'
import { ElMessage } from 'element-plus'
import { useLocale } from '@/i18n'
import { localizeCategoryName, localizeToolTitle, localizeToolDesc } from '@/i18n/tools'

const { isEn } = useLocale()

const route = useRoute()
const router = useRouter()
const toolsStore = useToolsStore()
const userStore = useUserStore()
// 按使用热度排序（数据由接口在服务端排好序，前端只重排展示）
const { hotLoading, isHot, toggleHot, applyHotSort } = useHotSort()

const keyword = ref('')

const cate = computed(() => {
  const id = Number(route.params.id)
  return toolsStore.cates.find((c) => c.id === id) || null
})

const cateTitle = computed(() =>
  localizeCategoryName(cate.value?.id, cate.value?.title || (isEn.value ? 'Category' : '分类')),
)
const CateIcon = computed(() => getCateIcon(cate.value?.title || '分类'))

// 先按当前排序方式（默认 / 热度）取出基础列表，再做关键词过滤
const sortedList = computed(() => applyHotSort(cate.value?.id ?? 0, cate.value?.list || []))

const filteredList = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  if (!k) return sortedList.value
  return sortedList.value.filter((t) => {
    const title = localizeToolTitle(t.url, t.title || '').toLowerCase()
    const desc = localizeToolDesc(t.url, t.desc || '').toLowerCase()
    return (
      title.includes(k) ||
      desc.includes(k) ||
      (t.title || '').toLowerCase().includes(k) ||
      (t.desc || '').toLowerCase().includes(k)
    )
  })
})

// ===== 收藏（与 Home.vue 同源逻辑） =====
const favoriteUrls = ref<Set<string>>(new Set())

const isFavorited = (toolUrl: string) =>
  favoriteUrls.value.has(normalizeToolUrl(toolUrl))

const ensureFavoritesLoaded = async () => {
  if (!userStore.getLoginStatus) {
    favoriteUrls.value = new Set()
    return
  }
  try {
    favoriteUrls.value = new Set(await fetchFavoriteToolUrls())
  } catch {
    // 静默失败：收藏条不阻塞主内容
  }
}

const toggleFavorite = async (rawUrl: string) => {
  if (!userStore.getLoginStatus) {
    ElMessage.warning(isEn.value ? 'Sign in to favorite tools' : '登录后即可收藏工具')
    return
  }
  const toolUrl = normalizeToolUrl(rawUrl)
  const favorited = favoriteUrls.value.has(toolUrl)
  if (favorited) favoriteUrls.value.delete(toolUrl)
  else favoriteUrls.value.add(toolUrl)
  try {
    if (favorited) {
      await removeFavoriteTool(toolUrl)
      ElMessage.success(isEn.value ? 'Removed from favorites' : '已取消收藏')
    } else {
      await addFavoriteTool(toolUrl)
      ElMessage.success(isEn.value ? 'Added to favorites' : '已收藏')
    }
  } catch {
    if (favorited) favoriteUrls.value.add(toolUrl)
    else favoriteUrls.value.delete(toolUrl)
  }
}

// 挂载后把浏览器标题换成具体分类名（SEO meta 仍是通用的「分类工具」）
onMounted(async () => {
  if (toolsStore.cates.length === 0) {
    try {
      await toolsStore.getToolCate()
    } catch {
      // store 内部已有本地兜底
    }
  }
  if (cate.value) document.title = `${cateTitle.value}-${import.meta.env.VITE_APP_TITLE || '一方工具箱'}`
  ensureFavoritesLoaded()
})

const goHome = () => router.push('/')
</script>

<template>
  <div class="md:mr-6 c-xs:mr-0">
    <!-- 页头：渐变圆角图标 + 分类名 + 右侧搜索 -->
    <header class="flex items-center gap-4 mt-8 mb-6 flex-wrap">
      <div
        class="w-14 h-14 rounded-2xl bg-brand-gradient flex items-center justify-center text-white shadow-md shadow-accent-500/25 shrink-0"
      >
        <component :is="CateIcon" class="w-7 h-7" aria-hidden="true" />
      </div>
      <h1 class="text-h2 font-bold m-0 text-ink-900">{{ cateTitle }}</h1>
      <!-- 按使用热度排序：点击切换 热度序 / 默认序（接口返回序） -->
      <button
        type="button"
        class="h-8 px-3.5 rounded-full text-xs flex items-center gap-1 border cursor-pointer bg-transparent transition-colors shrink-0"
        :class="
          isHot(cate?.id ?? 0)
            ? 'text-accent-600 border-accent-300 bg-accent-500/10'
            : 'text-ink-500 border-border-default hover:text-accent-600 hover:border-accent-300'
        "
        :disabled="hotLoading && !isHot(cate?.id ?? 0)"
        :title="
          isHot(cate?.id ?? 0)
            ? isEn
              ? 'Sorted by usage count (high to low). Click to restore default order'
              : '已按使用次数从多到少排序，点击恢复默认排序'
            : isEn
              ? 'Sort by usage count (high to low)'
              : '按使用次数从多到少排序'
        "
        :aria-pressed="isHot(cate?.id ?? 0)"
        @click="toggleHot(cate?.id ?? 0)"
      >
        <IconLoading v-if="hotLoading && !isHot(cate?.id ?? 0)" class="w-3.5 h-3.5 animate-spin" />
        <IconRank v-else class="w-3.5 h-3.5" aria-hidden="true" />
        {{ isHot(cate?.id ?? 0) ? (isEn ? 'Default Sort' : '默认排序') : (isEn ? 'Sort by Popularity' : '按使用热度排序') }}
      </button>

      <div class="ml-auto relative w-full sm:w-64">
        <IconSearch
          class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400 pointer-events-none"
          aria-hidden="true"
        />
        <input
          v-model="keyword"
          type="search"
          :placeholder="isEn ? 'Search tools...' : '搜索工具...'"
          :aria-label="isEn ? 'Search tools in this category' : '在当前分类中搜索工具'"
          class="w-full h-11 pl-10 pr-4 rounded-full bg-white dark:bg-surface-0 border border-border-default text-sm text-ink-900 placeholder:text-ink-400 outline-none transition-shadow focus:ring-2 focus:ring-accent-500/40"
        />
      </div>
    </header>

    <!-- 工具网格 -->
    <div
      v-if="filteredList.length > 0"
      class="grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
    >
      <router-link
        v-for="item in filteredList"
        :key="item.id"
        :to="item.url"
        class="group block"
        :aria-label="localizeToolTitle(item.url, item.title)"
      >
        <!-- 悬浮效果挂在固定不动的内层卡片上：外层链接是静止热区，
             避免卡片上移后鼠标滑出热区造成悬浮/失焦循环抖动 -->
        <div
          class="relative rounded-2xl p-5 bg-white dark:bg-surface-0 ring-1 ring-transparent group-hover:ring-accent-300/70 dark:group-hover:ring-accent-500/40 shadow-sm shadow-ink-950/5 group-hover:shadow-[0_12px_32px_-10px_rgb(var(--accent-500)/0.35)] group-hover:bg-gradient-to-br group-hover:from-accent-100 group-hover:via-accent-50 group-hover:to-violet-100 dark:group-hover:from-accent-500/15 dark:group-hover:via-surface-0 dark:group-hover:to-violet-500/15 group-hover:-translate-y-1 transition-all duration-200"
        >
        <!-- 箭头角标：悬停时以白色圆标形式显示 -->
        <span
          class="absolute top-4 right-4 w-6 h-6 rounded-full bg-surface-2 text-ink-400 flex items-center justify-center opacity-0 group-hover:opacity-100 group-hover:bg-white/90 group-hover:text-accent-600 group-hover:shadow-sm transition-all duration-200"
          aria-hidden="true"
        >
          <IconArrowRight class="w-3.5 h-3.5" />
        </span>
        <!-- 收藏星标 -->
        <button
          type="button"
          class="absolute top-3.5 right-11 z-10 w-7 h-7 rounded-full flex items-center justify-center transition-colors duration-150"
          :class="
            isFavorited(item.url)
              ? 'text-accent-500'
              : 'text-ink-300 hover:text-accent-400'
          "
          :title="
            userStore.getLoginStatus
              ? isFavorited(item.url)
                ? isEn ? 'Remove favorite' : '取消收藏'
                : isEn ? 'Favorite tool' : '收藏工具'
              : isEn ? 'Sign in to favorite' : '登录后可用'
          "
          :aria-label="
            userStore.getLoginStatus
              ? isFavorited(item.url)
                ? isEn ? `Remove ${localizeToolTitle(item.url, item.title)} from favorites` : `取消收藏 ${item.title}`
                : isEn ? `Favorite ${localizeToolTitle(item.url, item.title)}` : `收藏 ${item.title}`
              : isEn ? `Sign in to favorite ${localizeToolTitle(item.url, item.title)}` : `登录后可收藏 ${item.title}`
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
            {{ (localizeToolTitle(item.url, item.title) || '?').charAt(0) }}
          </div>
          <img
            v-else-if="!useSpriteLogo(item, 44).style"
            :src="item.logo"
            loading="lazy"
            class="w-11 h-11 min-h-[2.75rem] min-w-[2.75rem] object-contain rounded-xl"
            :alt="localizeToolTitle(item.url, item.title)"
          >
          <div
            v-else
            class="w-11 h-11 min-h-[2.75rem] min-w-[2.75rem] rounded-xl"
            :style="useSpriteLogo(item, 44).style"
            role="img"
            :aria-label="localizeToolTitle(item.url, item.title)"
          ></div>
          <div class="min-w-0 pr-8">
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

    <!-- 空 / 未找到 -->
    <div v-else class="py-24 text-center">
      <p class="text-ink-500 mb-4">
        {{
          keyword
            ? isEn
              ? `No tools matching "${keyword}"`
              : `没有找到与「${keyword}」匹配的工具`
            : isEn
              ? 'No tools in this category yet'
              : '该分类下暂无工具'
        }}
      </p>
      <button
        type="button"
        class="px-6 h-10 rounded-full bg-brand-gradient text-white text-sm font-medium border-0 cursor-pointer"
        @click="keyword ? (keyword = '') : goHome()"
      >
        {{ keyword ? (isEn ? 'Clear search' : '清除搜索') : (isEn ? 'Back to Home' : '返回首页') }}
      </button>
    </div>
  </div>
</template>
