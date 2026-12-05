<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import functionsRequest from '@/utils/functionsRequest'
import { getLocalToken } from '@/utils/user'
import HabitHeatmap from './HabitHeatmap.vue'
import { useLocale } from '@/i18n'
import {
  PRESET_EMOJIS,
  PRESET_COLORS,
  formatLocalDate,
  getLast7Days,
  calcStreaks,
  type HabitItem,
  type HabitCheckin,
  type HabitShare,
} from './habitUtils'

const { isEn } = useLocale()

const LOCAL_STORAGE_KEY = 'yifang_habit_tracker_v1'

const isLoggedIn = ref(Boolean(getLocalToken()))
const loading = ref(false)
const exportingImage = ref(false)
const exportAreaRef = ref<HTMLElement | null>(null)
const habits = ref<HabitItem[]>([])
const checkins = ref<HabitCheckin[]>([])
const shares = ref<HabitShare[]>([])

// 热力图筛选：'all' 或具体 habit.id
const selectedHabitId = ref<string>('all')

// 新建/编辑习惯弹窗
const habitDialogVisible = ref(false)
const editingHabitId = ref<string | null>(null)
const savingHabit = ref(false)
const habitForm = ref({
  name: '',
  emoji: '🏃',
  color: '#10b981',
  description: '',
  target_days_per_week: 7,
})

// 分享管理弹窗
const shareDialogVisible = ref(false)
const shareLoading = ref(false)
const creatingShare = ref(false)
const shareForm = ref({
  habit_id: '' as string, // '' 表示全部习惯
  title: isEn.value ? 'My Habit Check-in Board' : '我的习惯打卡看板',
  show_notes: false,
})

const todayStr = formatLocalDate()
const last7Days = getLast7Days()

// 按 habit_id 建日期集合，方便 O(1) 查询
const checkinMapByHabit = computed(() => {
  const map = new Map<string, Set<string>>()
  for (const c of checkins.value) {
    if (!map.has(c.habit_id)) map.set(c.habit_id, new Set())
    map.get(c.habit_id)!.add(c.checkin_date)
  }
  return map
})

const todayDoneCount = computed(() => {
  let count = 0
  for (const h of habits.value) {
    if (checkinMapByHabit.value.get(h.id)?.has(todayStr)) count++
  }
  return count
})

const todayProgress = computed(() => {
  if (!habits.value.length) return 0
  return Math.round((todayDoneCount.value / habits.value.length) * 100)
})

const monthPrefix = todayStr.slice(0, 7)
const monthTotalCheckins = computed(() =>
  checkins.value.filter((c) => c.checkin_date.startsWith(monthPrefix)).length
)

const bestCurrentStreak = computed(() => {
  let max = 0
  for (const h of habits.value) {
    const dates = checkinMapByHabit.value.get(h.id)
    if (dates) {
      const { current } = calcStreaks(dates)
      if (current > max) max = current
    }
  }
  return max
})

const selectedHabit = computed(() =>
  selectedHabitId.value === 'all'
    ? null
    : habits.value.find((h) => h.id === selectedHabitId.value) || null
)

// 热力图数据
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

const heatmapAccentColor = computed(() => selectedHabit.value?.color || '#10b981')

function isChecked(habitId: string, date: string): boolean {
  return Boolean(checkinMapByHabit.value.get(habitId)?.has(date))
}

function getHabitStats(habitId: string) {
  const dates = checkinMapByHabit.value.get(habitId) || new Set<string>()
  const { current, longest } = calcStreaks(dates)
  const weekCount = last7Days.filter((d) => dates.has(d.date)).length
  return { current, longest, total: dates.size, weekCount }
}

// 本地存储读写（未登录兜底）
function loadFromLocal() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    habits.value = Array.isArray(parsed.habits) ? parsed.habits : []
    checkins.value = Array.isArray(parsed.checkins) ? parsed.checkins : []
  } catch {
    habits.value = []
    checkins.value = []
  }
}

function saveToLocal() {
  try {
    localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify({ habits: habits.value, checkins: checkins.value })
    )
  } catch {
    // ignore quota error
  }
}

async function fetchData() {
  isLoggedIn.value = Boolean(getLocalToken())
  if (!isLoggedIn.value) {
    loadFromLocal()
    return
  }
  loading.value = true
  try {
    const res = await functionsRequest.get('/api/habits')
    if (res.data) {
      habits.value = res.data.habits || []
      checkins.value = res.data.checkins || []
    }
  } finally {
    loading.value = false
  }
}

function openCreateDialog() {
  editingHabitId.value = null
  habitForm.value = {
    name: '',
    emoji: PRESET_EMOJIS[habits.value.length % PRESET_EMOJIS.length],
    color: PRESET_COLORS[habits.value.length % PRESET_COLORS.length],
    description: '',
    target_days_per_week: 7,
  }
  habitDialogVisible.value = true
}

function openEditDialog(habit: HabitItem) {
  editingHabitId.value = habit.id
  habitForm.value = {
    name: habit.name,
    emoji: habit.emoji,
    color: habit.color,
    description: habit.description || '',
    target_days_per_week: habit.target_days_per_week || 7,
  }
  habitDialogVisible.value = true
}

async function submitHabit() {
  const name = habitForm.value.name.trim()
  if (!name) {
    ElMessage.warning(isEn.value ? 'Please enter a habit name' : '请输入习惯名称')
    return
  }

  if (!isLoggedIn.value) {
    if (editingHabitId.value) {
      const idx = habits.value.findIndex((h) => h.id === editingHabitId.value)
      if (idx !== -1) {
        habits.value[idx] = { ...habits.value[idx], ...habitForm.value, name }
      }
    } else {
      habits.value.push({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...habitForm.value,
        name,
        created_at: new Date().toISOString(),
      })
    }
    saveToLocal()
    habitDialogVisible.value = false
    ElMessage.success(editingHabitId.value ? (isEn.value ? 'Habit updated' : '已更新习惯') : (isEn.value ? 'Habit created' : '已创建习惯'))
    return
  }

  savingHabit.value = true
  try {
    if (editingHabitId.value) {
      const res = await functionsRequest.put(`/api/habits/${editingHabitId.value}`, {
        ...habitForm.value,
        name,
      })
      if (res.data?.habit) {
        const idx = habits.value.findIndex((h) => h.id === editingHabitId.value)
        if (idx !== -1) habits.value[idx] = res.data.habit
        habitDialogVisible.value = false
        ElMessage.success(isEn.value ? 'Habit updated' : '已更新习惯')
      }
    } else {
      const res = await functionsRequest.post('/api/habits', {
        ...habitForm.value,
        name,
      })
      if (res.data?.habit) {
        habits.value.push(res.data.habit)
        habitDialogVisible.value = false
        ElMessage.success(isEn.value ? 'Habit created' : '已创建习惯')
      }
    }
  } finally {
    savingHabit.value = false
  }
}

async function deleteHabit(habit: HabitItem) {
  try {
    await ElMessageBox.confirm(
      isEn.value
        ? `Delete habit “${habit.name}” and all its check-in records?`
        : `确定删除习惯「${habit.name}」及其所有打卡记录吗？`,
      isEn.value ? 'Confirm Delete' : '删除确认',
      {
        type: 'warning',
        confirmButtonText: isEn.value ? 'Delete' : '删除',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
      }
    )
  } catch {
    return
  }

  if (!isLoggedIn.value) {
    habits.value = habits.value.filter((h) => h.id !== habit.id)
    checkins.value = checkins.value.filter((c) => c.habit_id !== habit.id)
    if (selectedHabitId.value === habit.id) selectedHabitId.value = 'all'
    saveToLocal()
    ElMessage.success(isEn.value ? 'Deleted' : '已删除')
    return
  }

  const res = await functionsRequest.delete(`/api/habits/${habit.id}`)
  if (res.data?.deleted) {
    habits.value = habits.value.filter((h) => h.id !== habit.id)
    checkins.value = checkins.value.filter((c) => c.habit_id !== habit.id)
    if (selectedHabitId.value === habit.id) selectedHabitId.value = 'all'
    ElMessage.success(isEn.value ? 'Deleted' : '已删除')
  }
}

async function toggleCheckin(habitId: string, date: string = todayStr) {
  const already = isChecked(habitId, date)

  // 乐观更新
  if (already) {
    checkins.value = checkins.value.filter(
      (c) => !(c.habit_id === habitId && c.checkin_date === date)
    )
  } else {
    checkins.value.push({
      habit_id: habitId,
      checkin_date: date,
      note: '',
      created_at: new Date().toISOString(),
    })
  }

  if (!isLoggedIn.value) {
    saveToLocal()
    return
  }

  try {
    const res = await functionsRequest.post('/api/habits/checkin', {
      habit_id: habitId,
      date,
    })
    if (res.data?.checked === undefined) {
      await fetchData()
    }
  } catch {
    await fetchData()
  }
}

function onHeatmapSelectDate(date: string) {
  if (selectedHabitId.value === 'all') {
    ElMessage.info(isEn.value ? 'Select a specific habit above first, then click a heatmap cell to toggle check-in' : '请先在上方选择一个具体习惯，再点击热力图格子进行补卡')
    return
  }
  toggleCheckin(selectedHabitId.value, date)
}

// 分享管理
async function openShareDialog() {
  if (!isLoggedIn.value) {
    ElMessage.warning(isEn.value ? 'Please sign in first to sync data and create public share links' : '请先登录账号，即可同步数据并生成公开分享链接')
    return
  }
  shareDialogVisible.value = true
  shareLoading.value = true
  try {
    const res = await functionsRequest.get('/api/habits/share')
    if (res.data) {
      shares.value = res.data.shares || []
    }
  } finally {
    shareLoading.value = false
  }
}

function buildShareUrl(code: string) {
  return `${window.location.origin}/habit-tracker/share/${code}`
}

async function createOrUpdateShare() {
  creatingShare.value = true
  try {
    const res = await functionsRequest.post('/api/habits/share', {
      habit_id: shareForm.value.habit_id || null,
      title: shareForm.value.title.trim() || (isEn.value ? 'My Habit Check-in Board' : '我的习惯打卡看板'),
      show_notes: shareForm.value.show_notes,
    })
    if (res.data?.share) {
      const share: HabitShare = res.data.share
      const url = buildShareUrl(share.share_code)
      await copyText(url)
      ElMessage.success(isEn.value ? 'Share link created and copied to clipboard' : '分享链接已生成并复制到剪贴板')
      const listRes = await functionsRequest.get('/api/habits/share')
      if (listRes.data) shares.value = listRes.data.shares || []
    }
  } finally {
    creatingShare.value = false
  }
}

async function revokeShare(id: string) {
  const res = await functionsRequest.delete(`/api/habits/share?id=${encodeURIComponent(id)}`)
  if (res.data?.deleted) {
    shares.value = shares.value.filter((s) => s.id !== id)
    ElMessage.success(isEn.value ? 'Share link revoked' : '已撤销该分享链接')
  }
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const input = document.createElement('input')
    input.value = text
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
  }
}

async function copyShareLink(code: string) {
  await copyText(buildShareUrl(code))
  ElMessage.success(isEn.value ? 'Share link copied' : '已复制分享链接')
}

async function exportAsImage() {
  if (!exportAreaRef.value || exportingImage.value) return
  exportingImage.value = true
  try {
    const { default: html2canvas } = await import('html2canvas')
    const canvas = await html2canvas(exportAreaRef.value, {
      scale: 2,
      backgroundColor: '#f8fafc',
      useCORS: true,
      logging: false,
      onclone: (clonedDoc, clonedEl) => {
        const style = clonedDoc.createElement('style')
        style.textContent = `
          .habit-export-root,
          .habit-export-root * {
            font-family: 'PingFang SC', 'Microsoft YaHei', 'Hiragino Sans GB', Arial, sans-serif !important;
          }
          .habit-export-root .truncate {
            overflow: visible !important;
            text-overflow: clip !important;
            line-height: 1.5 !important;
          }
        `
        clonedDoc.head.appendChild(style)
        clonedEl.classList.add('habit-export-root')

        // html2canvas 绘制按钮内中文时基线偏下约 4~5px，用相对定位上移补偿使其垂直居中
        clonedEl.querySelectorAll('button').forEach((btn) => {
          if (btn.hasAttribute('data-html2canvas-ignore')) return
          const wrapper = clonedDoc.createElement('span')
          wrapper.style.position = 'relative'
          wrapper.style.top = '-4px'
          wrapper.style.display = 'inline-flex'
          wrapper.style.alignItems = 'center'
          wrapper.style.gap = '4px'
          wrapper.innerHTML = btn.innerHTML
          btn.innerHTML = ''
          btn.appendChild(wrapper)
        })
      },
    })
    const link = document.createElement('a')
    const suffix = selectedHabit.value ? `${selectedHabit.value.name}-` : ''
    link.download = `${isEn.value ? 'habit-tracker' : '习惯打卡'}-${suffix}${todayStr}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
    ElMessage.success(isEn.value ? 'Check-in image exported' : '已导出打卡图片')
  } catch (err) {
    console.error('Export habit image error:', err)
    ElMessage.error(isEn.value ? 'Failed to export image, please try again' : '导出图片失败，请重试')
  } finally {
    exportingImage.value = false
  }
}

onMounted(() => {
  fetchData()
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1 max-w-6xl mx-auto w-full px-2 sm:px-4 pb-10">
    <DetailHeader :title="isEn ? 'Habit Tracker' : '习惯打卡'" />

    <!-- 未登录提示条 -->
    <div
      v-if="!isLoggedIn"
      class="mb-4 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex flex-wrap items-center justify-between gap-2"
    >
      <span>{{ isEn ? 'Local trial mode (data is saved in this browser only). Sign in to sync across devices and create public share boards.' : '当前为本地试用模式（数据仅保存在本机浏览器）。登录后可多端云同步，并生成公开分享看板。' }}</span>
    </div>

    <!-- 导出图片区域 -->
    <div ref="exportAreaRef" class="p-2 -m-2 rounded-2xl">
    <!-- 顶部总览与操作栏 -->
    <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 mb-4">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="grid grid-cols-3 gap-4 sm:gap-8">
          <div>
            <div class="text-xs text-gray-400">{{ isEn ? 'Today' : '今日进度' }}</div>
            <div class="text-2xl font-bold text-gray-800 mt-0.5">
              {{ todayDoneCount }}<span class="text-sm font-normal text-gray-400"> / {{ habits.length }}</span>
            </div>
          </div>
          <div>
            <div class="text-xs text-gray-400">{{ isEn ? 'Best Streak' : '最长连续' }}</div>
            <div class="text-2xl font-bold text-emerald-600 mt-0.5">
              {{ bestCurrentStreak }}<span class="text-sm font-normal text-gray-400">{{ isEn ? ' d' : ' 天' }}</span>
            </div>
          </div>
          <div>
            <div class="text-xs text-gray-400">{{ isEn ? 'This Month' : '本月打卡' }}</div>
            <div class="text-2xl font-bold text-blue-600 mt-0.5">
              {{ monthTotalCheckins }}<span class="text-sm font-normal text-gray-400">{{ isEn ? '' : ' 次' }}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2" data-html2canvas-ignore>
          <el-button type="primary" @click="openCreateDialog">{{ isEn ? '+ New Habit' : '+ 新建习惯' }}</el-button>
          <el-button :loading="exportingImage" @click="exportAsImage">{{ isEn ? 'Export Image' : '导出图片' }}</el-button>
          <el-button @click="openShareDialog">{{ isEn ? 'Share Board' : '分享看板' }}</el-button>
        </div>
      </div>

      <!-- 今日进度条 -->
      <div v-if="habits.length" class="mt-4">
        <div class="flex justify-between text-xs text-gray-400 mb-1">
          <span>{{ isEn ? `${todayStr} Daily Progress` : `${todayStr} 今日完成度` }}</span>
          <span>{{ todayProgress }}%</span>
        </div>
        <div class="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            class="h-full bg-emerald-500 rounded-full transition-all duration-300"
            :style="{ width: `${todayProgress}%` }"
          />
        </div>
      </div>
    </div>

    <!-- 年度打卡热力图 -->
    <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 mb-4">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div class="flex items-center gap-2">
          <h2 class="text-base font-semibold text-gray-800">{{ isEn ? 'Annual Check-in Heatmap' : '年度打卡热力图' }}</h2>
          <span class="text-xs text-gray-400">
            {{ selectedHabit ? (isEn ? `Viewing: ${selectedHabit.emoji} ${selectedHabit.name} (click cells to toggle)` : `当前查看：${selectedHabit.emoji} ${selectedHabit.name}（点击格子可补卡）`) : (isEn ? 'All habits summary' : '全部习惯汇总') }}
          </span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="px-2.5 py-1 rounded-lg text-xs transition"
            :class="selectedHabitId === 'all' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'"
            @click="selectedHabitId = 'all'"
          >
            {{ isEn ? 'All' : '全部' }}
          </button>
          <button
            v-for="h in habits"
            :key="h.id"
            type="button"
            class="px-2.5 py-1 rounded-lg text-xs transition flex items-center gap-1"
            :class="selectedHabitId === h.id ? 'text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'"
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
        :interactive="selectedHabitId !== 'all'"
        @select-date="onHeatmapSelectDate"
      />
    </div>

    <!-- 习惯卡片列表 -->
    <div v-if="loading" class="py-12 text-center text-gray-400 text-sm">{{ isEn ? 'Loading...' : '加载中...' }}</div>

    <div
      v-else-if="!habits.length"
      class="bg-white rounded-2xl border border-dashed border-gray-200 py-14 text-center"
    >
      <div class="text-4xl mb-2">🌱</div>
      <div class="text-gray-600 font-medium mb-1">{{ isEn ? 'No habits yet' : '还没有建立任何习惯' }}</div>
      <div class="text-xs text-gray-400 mb-4">{{ isEn ? 'e.g., Sleep early, Drink water, Study vocabulary, Run 30 mins' : '比如「早睡」「每天喝水」「背单词」「跑步 30 分钟」' }}</div>
      <el-button type="primary" @click="openCreateDialog">{{ isEn ? 'Create First Habit' : '创建第一个习惯' }}</el-button>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div
        v-for="habit in habits"
        :key="habit.id"
        class="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-col justify-between gap-3 hover:shadow-md transition"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div
              class="w-11 h-11 rounded-xl flex items-center justify-center text-2xl shrink-0"
              :style="{ backgroundColor: `${habit.color}18` }"
            >
              {{ habit.emoji }}
            </div>
            <div class="min-w-0">
              <div class="font-semibold text-gray-800 truncate">{{ habit.name }}</div>
              <div class="text-xs text-gray-400 truncate mt-0.5">
                {{ habit.description || (isEn ? `Weekly goal: ${habit.target_days_per_week} day(s)` : `每周目标 ${habit.target_days_per_week} 天`) }}
              </div>
            </div>
          </div>

          <button
            type="button"
            class="px-3.5 py-2 rounded-xl text-sm font-medium transition shrink-0 cursor-pointer"
            :style="
              isChecked(habit.id, todayStr)
                ? { backgroundColor: habit.color, color: '#fff' }
                : { backgroundColor: `${habit.color}15`, color: habit.color }
            "
            @click="toggleCheckin(habit.id, todayStr)"
          >
            {{ isChecked(habit.id, todayStr) ? (isEn ? '✓ Done' : '✓ 已打卡') : (isEn ? 'Check In' : '今日打卡') }}
          </button>
        </div>

        <!-- 近 7 天快速补卡 -->
        <div class="flex items-center justify-between gap-1 pt-2 border-t border-gray-50">
          <div class="flex items-center gap-1.5">
            <button
              v-for="d in last7Days"
              :key="d.date"
              type="button"
              :title="isEn ? `${d.date} (click to toggle)` : `${d.date}（点击打卡/取消）`"
              class="w-7 h-7 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center justify-center"
              :style="
                isChecked(habit.id, d.date)
                  ? { backgroundColor: habit.color, color: '#fff' }
                  : {}
              "
              :class="
                isChecked(habit.id, d.date)
                  ? ''
                  : d.isToday
                    ? 'bg-gray-100 text-gray-700 ring-1 ring-gray-300'
                    : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
              "
              @click="toggleCheckin(habit.id, d.date)"
            >
              {{ d.shortDay }}
            </button>
          </div>

          <div class="flex items-center gap-3 text-xs text-gray-500">
            <span :title="isEn ? 'Current streak' : '当前连续打卡'">🔥 {{ isEn ? `${getHabitStats(habit.id).current}d` : `${getHabitStats(habit.id).current}天` }}</span>
            <span :title="isEn ? 'Total check-ins' : '累计打卡次数'">{{ isEn ? `Total ${getHabitStats(habit.id).total}` : `累计 ${getHabitStats(habit.id).total}` }}</span>
            <button
              type="button"
              class="text-gray-400 hover:text-gray-700 cursor-pointer"
              data-html2canvas-ignore
              @click="openEditDialog(habit)"
            >
              {{ isEn ? 'Edit' : '编辑' }}
            </button>
            <button
              type="button"
              class="text-gray-400 hover:text-red-500 cursor-pointer"
              data-html2canvas-ignore
              @click="deleteHabit(habit)"
            >
              {{ isEn ? 'Delete' : '删除' }}
            </button>
          </div>
        </div>
      </div>
    </div>
    </div>

    <!-- 新建/编辑习惯弹窗 -->
    <el-dialog
      v-model="habitDialogVisible"
      :title="editingHabitId ? (isEn ? 'Edit Habit' : '编辑习惯') : (isEn ? 'New Habit' : '新建习惯')"
      width="440px"
    >
      <el-form label-position="top">
        <el-form-item :label="isEn ? 'Habit Name' : '习惯名称'">
          <el-input v-model="habitForm.name" maxlength="40" :placeholder="isEn ? 'e.g., Sleep early, Study vocabulary, Run 30 mins' : '例如：早睡、背单词、跑步 30 分钟'" />
        </el-form-item>

        <el-form-item :label="isEn ? 'Icon' : '图标'">
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="e in PRESET_EMOJIS"
              :key="e"
              type="button"
              class="w-9 h-9 rounded-lg text-lg flex items-center justify-center border cursor-pointer"
              :class="habitForm.emoji === e ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 hover:bg-gray-50'"
              @click="habitForm.emoji = e"
            >
              {{ e }}
            </button>
          </div>
        </el-form-item>

        <el-form-item :label="isEn ? 'Theme Color' : '主题色'">
          <div class="flex flex-wrap gap-2">
            <button
              v-for="c in PRESET_COLORS"
              :key="c"
              type="button"
              class="w-7 h-7 rounded-full cursor-pointer transition"
              :style="{ backgroundColor: c }"
              :class="habitForm.color === c ? 'ring-2 ring-offset-2 ring-gray-700 scale-110' : ''"
              @click="habitForm.color = c"
            />
          </div>
        </el-form-item>

        <el-form-item :label="isEn ? 'Weekly Goal (Days)' : '每周目标天数'">
          <el-slider v-model="habitForm.target_days_per_week" :min="1" :max="7" show-stops />
        </el-form-item>

        <el-form-item :label="isEn ? 'Short Description (Optional)' : '简短描述（可选）'">
          <el-input v-model="habitForm.description" maxlength="100" :placeholder="isEn ? 'e.g., Put phone away before 23:30' : '例如：23:30 前放下手机'" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="habitDialogVisible = false">{{ isEn ? 'Cancel' : '取消' }}</el-button>
        <el-button type="primary" :loading="savingHabit" @click="submitHabit">{{ isEn ? 'Save' : '保存' }}</el-button>
      </template>
    </el-dialog>

    <!-- 分享看板弹窗 -->
    <el-dialog v-model="shareDialogVisible" :title="isEn ? 'Share Habit Board' : '分享习惯打卡看板'" width="520px">
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-gray-50 space-y-3">
          <div class="text-sm font-medium text-gray-700">{{ isEn ? 'Create a public share link (viewable without signing in)' : '生成公开分享链接（无需登录即可查看）' }}</div>
          <el-form label-position="top" size="default">
            <el-form-item :label="isEn ? 'Share Scope' : '分享范围'">
              <el-select v-model="shareForm.habit_id" class="w-full">
                <el-option :label="isEn ? 'All Habits Summary Board' : '全部习惯汇总看板'" value="" />
                <el-option
                  v-for="h in habits"
                  :key="h.id"
                  :label="isEn ? `${h.emoji} Only “${h.name}”` : `${h.emoji} 仅分享「${h.name}」`"
                  :value="h.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="isEn ? 'Board Title' : '看板标题'">
              <el-input v-model="shareForm.title" maxlength="60" :placeholder="isEn ? 'e.g., My 2026 Habit Check-in Board' : '例如：我的 2026 习惯打卡记录'" />
            </el-form-item>
          </el-form>
          <el-button type="primary" :loading="creatingShare" @click="createOrUpdateShare">
            {{ isEn ? 'Create & Copy Share Link' : '生成并复制分享链接' }}
          </el-button>
        </div>

        <div>
          <div class="text-sm font-medium text-gray-700 mb-2">{{ isEn ? 'Active Share Links' : '已开启的分享链接' }}</div>
          <div v-if="shareLoading" class="text-xs text-gray-400 py-4 text-center">{{ isEn ? 'Loading...' : '加载中...' }}</div>
          <div v-else-if="!shares.length" class="text-xs text-gray-400 py-4 text-center">
            {{ isEn ? 'No active shares yet' : '暂无已开启的分享' }}
          </div>
          <div v-else class="space-y-2">
            <div
              v-for="s in shares"
              :key="s.id"
              class="p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-2"
            >
              <div class="min-w-0">
                <div class="text-sm font-medium text-gray-800 truncate">{{ s.title }}</div>
                <div class="text-xs text-gray-400 mt-0.5">
                  {{ s.habit_id ? `${s.habit_emoji || ''} ${s.habit_name || (isEn ? 'Single Habit' : '单习惯')}` : (isEn ? 'All Habits' : '全部习惯') }}
                  · {{ isEn ? `${s.view_count || 0} views` : `浏览 ${s.view_count || 0} 次` }}
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <el-button size="small" @click="copyShareLink(s.share_code)">{{ isEn ? 'Copy Link' : '复制链接' }}</el-button>
                <el-button size="small" type="danger" plain @click="revokeShare(s.id)">{{ isEn ? 'Revoke' : '撤销' }}</el-button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>
