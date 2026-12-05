<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import functionsRequest from '@/utils/functionsRequest'
import HabitHeatmap from './HabitHeatmap.vue'
import { useLocale } from '@/i18n'
import {
  formatLocalDate,
  calcStreaks,
  type HabitItem,
  type HabitCheckin,
} from './habitUtils'

const { isEn } = useLocale()

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const errorMsg = ref('')
const shareTitle = ref('')
const viewCount = ref(0)
const habits = ref<HabitItem[]>([])
const checkins = ref<HabitCheckin[]>([])
const selectedHabitId = ref<string>('all')

const todayStr = formatLocalDate()
const monthPrefix = todayStr.slice(0, 7)

const checkinMapByHabit = computed(() => {
  const map = new Map<string, Set<string>>()
  for (const c of checkins.value) {
    if (!map.has(c.habit_id)) map.set(c.habit_id, new Set())
    map.get(c.habit_id)!.add(c.checkin_date)
  }
  return map
})

const totalCheckins = computed(() => checkins.value.length)
const monthCheckins = computed(() =>
  checkins.value.filter((c) => c.checkin_date.startsWith(monthPrefix)).length
)

const bestStreak = computed(() => {
  let max = 0
  for (const h of habits.value) {
    const dates = checkinMapByHabit.value.get(h.id)
    if (dates) {
      const { longest } = calcStreaks(dates)
      if (longest > max) max = longest
    }
  }
  return max
})

const selectedHabit = computed(() =>
  selectedHabitId.value === 'all'
    ? null
    : habits.value.find((h) => h.id === selectedHabitId.value) || null
)

const heatmapCountByDate = computed(() => {
  const map = new Map<string, number>()
  const targetId = selectedHabitId.value
  for (const c of checkins.value) {
    if (targetId !== 'all' && c.habit_id !== targetId) continue
    map.set(c.checkin_date, (map.get(c.checkin_date) || 0) + 1)
  }
  return map
})

const heatmapMaxPossible = computed(() =>
  selectedHabitId.value === 'all' ? Math.max(habits.value.length, 1) : 1
)

const heatmapAccentColor = computed(() => {
  if (selectedHabit.value) return selectedHabit.value.color
  if (habits.value.length === 1) return habits.value[0].color
  return '#10b981'
})

function getHabitStats(habitId: string) {
  const dates = checkinMapByHabit.value.get(habitId) || new Set<string>()
  const { current, longest } = calcStreaks(dates)
  return { current, longest, total: dates.size }
}

onMounted(async () => {
  const code = String(route.params.code || '').trim()
  if (!code) {
    errorMsg.value = isEn.value ? 'Invalid share link' : '无效的分享链接'
    loading.value = false
    return
  }
  try {
    const res = await functionsRequest.get(`/api/habits/public/${encodeURIComponent(code)}`)
    if (res.data?.share) {
      shareTitle.value = res.data.share.title || ''
      viewCount.value = res.data.share.view_count || 0
      habits.value = res.data.habits || []
      checkins.value = res.data.checkins || []
      if (habits.value.length === 1) {
        selectedHabitId.value = habits.value[0].id
      }
    } else {
      errorMsg.value = res.data?.error || res.data?.message || (isEn.value ? 'Shared board not found or revoked' : '分享看板不存在或已取消')
    }
  } catch {
    errorMsg.value = isEn.value ? 'Shared board not found or revoked' : '分享看板不存在或已取消'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="max-w-5xl mx-auto w-full px-3 sm:px-5 py-6 sm:py-10">
    <div v-if="loading" class="py-20 text-center text-gray-400">{{ isEn ? 'Loading habit board...' : '加载打卡看板中...' }}</div>

    <div
      v-else-if="errorMsg"
      class="bg-white rounded-2xl border border-gray-100 shadow-sm py-16 text-center"
    >
      <div class="text-4xl mb-3">🔒</div>
      <div class="text-gray-700 font-medium mb-2">{{ errorMsg }}</div>
      <el-button type="primary" @click="router.push('/habit-tracker/')">{{ isEn ? 'Track My Habits' : '去记录我的习惯' }}</el-button>
    </div>

    <div v-else class="space-y-5">
      <!-- 顶部卡片 -->
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-xl sm:text-2xl font-bold text-gray-900">{{ shareTitle || (isEn ? 'Habit Check-in Board' : '习惯打卡看板') }}</h1>
            <div class="text-xs text-gray-400 mt-1">{{ isEn ? `Public Check-in Board · ${viewCount} views` : `公开打卡看板 · 浏览 ${viewCount} 次` }}</div>
          </div>
          <el-button type="primary" plain @click="router.push('/habit-tracker/')">
            {{ isEn ? 'Track My Own Habits' : '我也要记录习惯' }}
          </el-button>
        </div>

        <div class="grid grid-cols-3 gap-4 mt-5 pt-4 border-t border-gray-100">
          <div>
            <div class="text-xs text-gray-400">{{ isEn ? 'Total (Past Year)' : '近一年总打卡' }}</div>
            <div class="text-2xl font-bold text-gray-800 mt-0.5">{{ totalCheckins }}</div>
          </div>
          <div>
            <div class="text-xs text-gray-400">{{ isEn ? 'This Month' : '本月打卡' }}</div>
            <div class="text-2xl font-bold text-blue-600 mt-0.5">{{ monthCheckins }}</div>
          </div>
          <div>
            <div class="text-xs text-gray-400">{{ isEn ? 'Longest Streak' : '历史最长连续' }}</div>
            <div class="text-2xl font-bold text-emerald-600 mt-0.5">{{ isEn ? `${bestStreak}d` : `${bestStreak} 天` }}</div>
          </div>
        </div>
      </div>

      <!-- 年度热力图 -->
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 class="text-base font-semibold text-gray-800">{{ isEn ? 'Annual Check-in Heatmap' : '年度打卡热力图' }}</h2>
          <div v-if="habits.length > 1" class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs transition"
              :class="selectedHabitId === 'all' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600'"
              @click="selectedHabitId = 'all'"
            >
              {{ isEn ? 'All' : '全部' }}
            </button>
            <button
              v-for="h in habits"
              :key="h.id"
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs transition flex items-center gap-1"
              :class="selectedHabitId === h.id ? 'text-white' : 'bg-gray-100 text-gray-600'"
              :style="selectedHabitId === h.id ? { backgroundColor: h.color } : {}"
              @click="selectedHabitId = h.id"
            >
              <span>{{ h.emoji }}</span>
              <span>{{ h.name }}</span>
            </button>
          </div>
        </div>

        <HabitHeatmap
          :count-by-date="heatmapCountByDate"
          :max-possible="heatmapMaxPossible"
          :accent-color="heatmapAccentColor"
          :interactive="false"
        />
      </div>

      <!-- 习惯统计卡片 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div
          v-for="h in habits"
          :key="h.id"
          class="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center justify-between gap-3"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div
              class="w-11 h-11 rounded-xl flex items-center justify-center text-2xl shrink-0"
              :style="{ backgroundColor: `${h.color}18` }"
            >
              {{ h.emoji }}
            </div>
            <div class="min-w-0">
              <div class="font-semibold text-gray-800 truncate">{{ h.name }}</div>
              <div class="text-xs text-gray-400 truncate mt-0.5">
                {{ h.description || (isEn ? `Weekly goal: ${h.target_days_per_week} day(s)` : `每周目标 ${h.target_days_per_week} 天`) }}
              </div>
            </div>
          </div>
          <div class="text-right shrink-0">
            <div class="text-sm font-semibold text-gray-800">{{ isEn ? `🔥 ${getHabitStats(h.id).current}d` : `🔥 ${getHabitStats(h.id).current} 天` }}</div>
            <div class="text-xs text-gray-400">
              {{ isEn ? `Best ${getHabitStats(h.id).longest} · Total ${getHabitStats(h.id).total}` : `最长 ${getHabitStats(h.id).longest} · 共 ${getHabitStats(h.id).total} 次` }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
