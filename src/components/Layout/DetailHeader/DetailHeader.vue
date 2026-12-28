<script setup lang="ts">
import ArrowLeft from '~icons/ep/arrowLeft'
import { onMounted, computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router'
import { useToolsStore } from '@/store/modules/tools'
import { useComponentStore } from '@/store/modules/component'
import { useUserStore } from '@/store/modules/user'
import { rtrim } from '@/utils/string'
import { ElMessage } from 'element-plus'
import QrcodeVue3 from 'qrcode-vue3'
import IconStarFilled from '~icons/ep/star-filled'
import IconStar from '~icons/ep/star'
import {
  fetchFavoriteToolUrls,
  addFavoriteTool,
  removeFavoriteTool,
} from '@/api/favorite-tools'
import { useI18n } from 'vue-i18n'
import { useLocale } from '@/i18n'
import { localizeToolTitle } from '@/i18n/tools'

const { t } = useI18n()
const { isEn } = useLocale()
const props = defineProps({
  title: String,
  id: Number
})
const displayTitle = computed(() => localizeToolTitle(route.path, props.title || ''))
const route = useRoute()
const router = useRouter()
//store
const toolsStore = useToolsStore()
const componentStore = useComponentStore()
const userStore = useUserStore()
// 保存工具所属的分类ID
const toolCateId = ref<number>(0)

const pathMatchesTool = (toolUrl: string, currentPath: string) => {
  const toolPath = rtrim(toolUrl || '', '/')
  if (!toolPath) return false
  return toolPath === currentPath || currentPath.startsWith(toolPath + '/')
}

//根据路由查找工具所属的分类ID
const findToolCateId = () => {
  const currentPath = rtrim(route.path, '/')

  for (const cate of toolsStore.cates) {
    const tool = (cate.list || []).find((t: any) => pathMatchesTool(t.url, currentPath))
    if (tool) {
      toolCateId.value = cate.id
      return
    }
  }

  const fallback = toolsStore.list.find((t: any) => pathMatchesTool(t.url, currentPath))
  if (fallback?.cateId) {
    toolCateId.value = fallback.cateId
    return
  }
}

const ensureToolCateId = async () => {
  if (toolCateId.value > 0) return toolCateId.value
  if (toolsStore.cates.length === 0) {
    try {
      await toolsStore.getToolCate()
    } catch {
      // store 内部会回退到本地 tools.ts
    }
  }
  findToolCateId()
  return toolCateId.value
}

// 返回到工具对应的分类
const goBack = async () => {
  const cateId = await ensureToolCateId()
  if (cateId > 0) {
    // 与侧边栏点分类同一条路径：首页按锚点滚到对应分区，
    // 而不是恢复离开首页前的滚动位置（那会停在热门资讯顶部）。
    componentStore.setAnchorNavFromMenu(true)
    componentStore.setNavClickLockUntil(Date.now() + 1600)
    await router.push({
      path: '/',
      query: { value: `cate_${cateId}` },
    })
    return
  }
  await router.push('/')
}

const moreActions = ref(false)
const showQrcode = ref(false)
const toolLink = computed(() => window.location.href)

// ============ 收藏当前工具 ============
// 以当前路由路径作为收藏标识（与 tools.ts 的 url 对齐，统一去尾部斜杠）
const currentToolUrl = computed(() => rtrim(route.path, '/'))
const favorited = ref(false)
const favoriteSubmitting = ref(false)

const loadFavoriteState = async () => {
  if (!userStore.getLoginStatus) return
  try {
    const urls = await fetchFavoriteToolUrls()
    favorited.value = urls.includes(currentToolUrl.value)
  } catch {
    // 静默：收藏状态加载失败不影响页面
  }
}

const toggleFavorite = async () => {
  if (!userStore.getLoginStatus) {
    ElMessage.warning('登录后即可收藏工具')
    return
  }
  if (favoriteSubmitting.value) return
  favoriteSubmitting.value = true
  const next = !favorited.value
  // 乐观更新，失败回滚
  favorited.value = next
  try {
    if (next) {
      await addFavoriteTool(currentToolUrl.value)
      ElMessage.success('已收藏')
    } else {
      await removeFavoriteTool(currentToolUrl.value)
      ElMessage.success('已取消收藏')
    }
  } catch {
    favorited.value = !next
  } finally {
    favoriteSubmitting.value = false
  }
}

const toggleQrcode = () => {
  showQrcode.value = !showQrcode.value
}

const shareText = computed(() => {
  return `推荐一个好用的工具：${props.title}，快来试试吧！\n${toolLink.value}`
})

const copyShareText = async () => {
  try {
    await navigator.clipboard.writeText(shareText.value)
    ElMessage.success('分享文本已复制到剪贴板')
  } catch {
    ElMessage.error('复制失败')
  }
}

const toggleSidebar = (value: string | number | boolean) => {
  const boolValue = Boolean(value)
  componentStore.setHideAllUI(boolValue)

  // 同步到 URL 参数
  const query = { ...route.query }
  if (boolValue) {
    query.focus = '1'
    ElMessage.success('已进入专注模式')
  } else {
    delete query.focus
    ElMessage.success('已退出专注模式')
  }
  router.replace({ query })
}

onMounted(() => {
  void ensureToolCateId()
  loadFavoriteState()

  // 从 URL 恢复专注模式
  if (route.query.focus === '1') {
    componentStore.setHideAllUI(true)
  }
})

watch(() => toolsStore.cates.length, (len) => {
  if (len > 0 && toolCateId.value === 0) findToolCateId()
})

// 路由变化（不同工具页之间切换）时刷新收藏状态
watch(() => route.path, () => {
  favorited.value = false
  findToolCateId()
  loadFavoriteState()
})

</script>

<template>
  <div class="flex flex-wrap sm:flex-nowrap items-center rounded-2xl c-xs:p-2 c-xs:gap-1 c-xs:my-2 bg-white dark:bg-surface-0 border border-border-subtle p-4 mt-5 mb-5 gap-3">
    <!-- 返回按钮 -->
    <button
      @click="goBack"
      class="flex items-center gap-2 text-ink-700 hover:text-accent-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-accent-50"
    >
      <el-icon :size="20">
        <ArrowLeft />
      </el-icon>
      <span class="sr-only sm:not-sr-only text-body-sm font-medium">{{ t('common.back') }}</span>
    </button>

    <!-- 标题 -->
    <h1 class="text-h3 font-semibold text-ink-900 flex-1 min-w-0 truncate">
      {{ displayTitle }}
    </h1>

    <div class="contents sm:flex sm:items-center sm:gap-2">
      <!-- 自定义右侧内容（slot：例如用户积分 badge） -->
      <slot name="right" />

      <!-- 收藏当前工具 -->
      <button
        @click="toggleFavorite"
        :disabled="favoriteSubmitting"
        class="flex items-center gap-1 transition-colors duration-200 px-3 py-2 rounded-lg"
        :class="favorited
          ? 'text-accent-600 bg-accent-50'
          : 'text-ink-700 hover:text-accent-600 hover:bg-accent-50'"
        :title="userStore.getLoginStatus
          ? (favorited ? '取消收藏' : '收藏此工具')
          : '登录后可用'"
        :aria-label="favorited ? '取消收藏当前工具' : '收藏当前工具'"
      >
        <IconStarFilled v-if="favorited" class="w-[18px] h-[18px]" />
        <IconStar v-else class="w-[18px] h-[18px]" />
        <span class="hidden sm:inline text-body-sm font-medium">{{ favorited ? t('toolDetail.favorited') : t('toolDetail.favorite') }}</span>
      </button>

      <button type="button" class="sm:hidden w-10 h-10" :aria-expanded="moreActions" aria-label="更多操作" @click="moreActions = !moreActions">•••</button>
      <div class="w-full sm:w-auto sm:flex items-center flex-wrap" :class="moreActions ? 'flex' : 'hidden'">
      <!-- 专注模式开关 -->
      <div class="flex items-center gap-2 px-3 py-2">
        <span class="text-body-sm font-medium text-ink-700">{{ isEn ? 'Focus' : '专注模式' }}</span>
        <el-switch
          v-model="componentStore.hideAllUI"
          @change="toggleSidebar"
          size="default"
        />
      </div>

      <!-- 扫码访问/分享按钮 -->
      <button
        @click="toggleQrcode"
        class="flex items-center gap-1 text-ink-700 hover:text-accent-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-accent-50"
        :title="isEn ? 'Scan QR / Share' : '扫码访问/分享当前工具'"
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="3" width="6" height="6" rx="1" />
          <rect x="15" y="3" width="6" height="6" rx="1" />
          <rect x="3" y="15" width="6" height="6" rx="1" />
          <path d="M15 15h2v2h-2z" />
          <path d="M19 19h2v2h-2z" />
        </svg>
        <span class="text-body-sm font-medium">{{ isEn ? 'Share / QR' : '扫码访问/分享' }}</span>
      </button>
    </div>
  </div>

  </div>

  <div v-if="showQrcode" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50" @click="toggleQrcode">
    <div class="bg-white dark:bg-surface-0 rounded-2xl p-5 max-w-sm w-full mx-4" @click.stop>
      <div class="flex justify-between items-center mb-4">
        <div>
          <div class="text-body-lg font-semibold">{{ isEn ? 'Scan to Open' : '扫码访问' }}</div>
          <div class="text-body-sm text-ink-500">{{ isEn ? 'Current tool link' : '当前工具链接' }}</div>
        </div>
        <el-button text size="small" @click="toggleQrcode">{{ t('common.close') }}</el-button>
      </div>
      <div class="flex flex-col items-center gap-4">
        <div class="bg-white dark:bg-surface-0 p-4 rounded-2xl border border-border-default">
          <QrcodeVue3 :value="toolLink" :size="200" :margin="2" :level="'M'" />
        </div>
        <div class="w-full bg-surface-1 rounded-2xl border border-border-default p-4 text-body-sm text-ink-700 break-words whitespace-pre-wrap">
          {{ isEn ? `Check out this useful tool: ${displayTitle}` : `推荐一个好用的工具：${displayTitle}，快来试试吧！` }}
          <br />
          {{ toolLink }}
        </div>
        <el-button type="primary" size="small" @click="copyShareText">{{ isEn ? 'Copy Share Text' : '复制分享文本' }}</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>

</style>