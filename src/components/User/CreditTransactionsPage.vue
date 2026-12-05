<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/store/modules/user'
import CreditTransactionsView from './CreditTransactionsView.vue'
import StorageQuotaCard from './StorageQuotaCard.vue'
import ArrowLeft from '~icons/ep/arrowLeft'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const router = useRouter()
const userStore = useUserStore()

onMounted(() => {
  if (!userStore.isLoggedIn) {
    router.replace(
      `/login?redirect=${encodeURIComponent(router.currentRoute.value.fullPath)}`,
    )
  }
})

const goBack = () => {
  if (window.history.length > 1) router.back()
  else router.push('/')
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <div class="flex items-center gap-3 rounded-2xl bg-white border border-border-subtle p-4 mb-3">
      <button
        type="button"
        @click="goBack"
        class="flex items-center gap-2 text-ink-700 hover:text-accent-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-accent-50"
        :aria-label="isEn ? 'Back' : '返回'"
      >
        <el-icon :size="20"><ArrowLeft /></el-icon>
        <span class="text-body-sm font-medium">{{ isEn ? 'Back' : '返回' }}</span>
      </button>
      <h1 class="text-h3 font-semibold text-ink-900 flex-1 min-w-0 truncate">
        {{ isEn ? 'Credits & Storage' : '积分与存储空间' }}
      </h1>
    </div>

    <div class="p-4 rounded-2xl bg-white mb-3">
      <StorageQuotaCard />
    </div>

    <div class="p-4 rounded-2xl bg-white">
      <CreditTransactionsView />
    </div>
  </div>
</template>