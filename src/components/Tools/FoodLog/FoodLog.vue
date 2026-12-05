<script setup lang="ts">
// 今日吃啥 - 食物记录
// 极简单用户工具：录入 → 列表 → 删行 → 历史(最近 7/14/30 天)
// 不做 member / chart,聚焦「今天吃了什么」

import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import FoodLogItemRow from './FoodLogItemRow.vue'
import {
  fetchFoodLog,
  createFoodLog,
  updateFoodLog,
  deleteFoodLog,
  MEAL_LABELS,
  CATEGORY_LABELS,
  todayRange,
  type FoodLogItem,
  type FoodMeal,
  type FoodCategory,
} from '@/api/food-log'
import { useUserStore } from '@/store/modules/user'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const MEAL_LABELS_EN: Record<FoodMeal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
}

const CATEGORY_LABELS_EN: Record<FoodCategory, string> = {
  staple: 'Staple',
  meat: 'Meat & Eggs',
  vegetable: 'Vegetables',
  fruit: 'Fruit',
  dairy: 'Dairy',
  drink: 'Drink',
  dessert: 'Dessert',
  snack: 'Snack',
  other: 'Other',
}

const mealLabel = (meal: FoodMeal) => (isEn.value ? MEAL_LABELS_EN[meal] : MEAL_LABELS[meal])
const categoryOptions = computed(() =>
  (Object.keys(CATEGORY_LABELS) as FoodCategory[]).map((value) => ({
    value,
    label: isEn.value ? CATEGORY_LABELS_EN[value] : CATEGORY_LABELS[value],
  }))
)

const userStore = useUserStore()

// ============ 数据 ============
const list = ref<FoodLogItem[]>([])
const summary = ref({
  count: 0,
  totalCalories: 0,
  byMeal: { breakfast: 0, lunch: 0, dinner: 0, snack: 0 },
  rangeStart: 0,
  rangeEnd: 0,
})
const loading = ref(false)
const submitting = ref(false)

// ============ 表单 ============
const form = ref({
  name: '',
  meal: 'breakfast' as FoodMeal,
  category: 'staple' as FoodCategory,
  quantity: '',
  calories: undefined as number | undefined,
  note: '',
})
// 弹窗：移动端友好
const formVisible = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingId = ref<string | null>(null)
const isMobile = ref(false)
const updateIsMobile = () => {
  isMobile.value = typeof window !== 'undefined' && window.innerWidth < 768
}

function resetForm() {
  form.value = {
    name: '',
    meal: inferMealByTime(),
    category: 'staple',
    quantity: '',
    calories: undefined,
    note: '',
  }
  editingId.value = null
  formMode.value = 'create'
}

// 根据本地时间推断默认时段（早 5-10 / 中 11-14 / 晚 17-21 / 其余 加餐）
function inferMealByTime(): FoodMeal {
  const h = new Date().getHours()
  if (h >= 5 && h < 10) return 'breakfast'
  if (h >= 11 && h < 14) return 'lunch'
  if (h >= 17 && h < 21) return 'dinner'
  return 'snack'
}

// ============ 加载 ============
async function load() {
  if (!userStore.getLoginStatus) {
    ElMessage.warning(isEn.value ? 'Please sign in to log food' : '请先登录后再记录')
    return
  }
  loading.value = true
  try {
    const { startAt, endAt } = todayRange()
    const res = await fetchFoodLog({ startAt, endAt })
    list.value = res.items
    summary.value = res.summary
  } catch (err: any) {
    console.error('[food-log] load error', err)
    ElMessage.error(err?.response?.data?.error || (isEn.value ? 'Failed to load' : '加载失败'))
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  updateIsMobile()
  window.addEventListener('resize', updateIsMobile)
  load()
  loadHistory()
})

onUnmounted(() => {
  window.removeEventListener('resize', updateIsMobile)
})

// 增删改后今日列表与历史记录一起刷新
async function reloadAll() {
  await Promise.all([load(), loadHistory()])
}

// ============ 提交 ============
function openCreate() {
  resetForm()
  formVisible.value = true
}

function openEdit(item: FoodLogItem) {
  formMode.value = 'edit'
  editingId.value = item.id
  form.value = {
    name: item.name,
    meal: item.meal,
    category: item.category,
    quantity: item.quantity || '',
    calories: item.calories ?? undefined,
    note: item.note || '',
  }
  formVisible.value = true
}

async function submit() {
  const name = form.value.name.trim()
  if (!name) {
    ElMessage.warning(isEn.value ? 'Please enter a food name' : '请输入食物名称')
    return
  }
  if (form.value.calories != null && (form.value.calories < 0 || form.value.calories > 100000)) {
    ElMessage.warning(isEn.value ? 'Calories must be between 0 and 100,000' : '卡路里应在 0-100000 之间')
    return
  }
  submitting.value = true
  try {
    const payload = {
      name,
      meal: form.value.meal,
      category: form.value.category,
      quantity: form.value.quantity.trim() || undefined,
      calories: form.value.calories,
      note: form.value.note.trim() || undefined,
    }
    if (formMode.value === 'edit' && editingId.value) {
      await updateFoodLog(editingId.value, payload)
      ElMessage.success(isEn.value ? 'Updated' : '已更新')
    } else {
      await createFoodLog(payload)
      ElMessage.success(isEn.value ? 'Logged' : '已记录')
    }
    formVisible.value = false
    await reloadAll()
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.error || (isEn.value ? 'Failed to save' : '保存失败'))
  } finally {
    submitting.value = false
  }
}

// ============ 删除 ============
async function onDelete(item: FoodLogItem) {
  try {
    await ElMessageBox.confirm(
      isEn.value ? `Delete “${item.name}”?` : `确认删除「${item.name}」？`,
      isEn.value ? 'Delete Entry' : '删除记录',
      {
        type: 'warning',
        confirmButtonText: isEn.value ? 'Delete' : '删除',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
      },
    )
  } catch {
    return
  }
  try {
    await deleteFoodLog(item.id)
    ElMessage.success(isEn.value ? 'Deleted' : '已删除')
    await reloadAll()
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.error || (isEn.value ? 'Failed to delete' : '删除失败'))
  }
}

// ============ 派生:按时段分组的展示顺序 ============
const mealOrder: FoodMeal[] = ['breakfast', 'lunch', 'dinner', 'snack']
const groupedByMeal = computed(() => {
  const map: Record<FoodMeal, FoodLogItem[]> = {
    breakfast: [], lunch: [], dinner: [], snack: [],
  }
  for (const it of list.value) {
    if (map[it.meal]) map[it.meal].push(it)
  }
  return mealOrder
    .filter((m) => map[m].length > 0)
    .map((m) => ({ meal: m, items: map[m] }))
})

// ============ 历史记录（最近 7/14/30 天） ============
const historyDays = ref<7 | 14 | 30>(7)
const historyLoading = ref(false)
const historyList = ref<FoodLogItem[]>([])

async function loadHistory() {
  if (!userStore.getLoginStatus) return
  historyLoading.value = true
  try {
    // 含今天在内的最近 N 天
    const now = new Date()
    const today0 = Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 1000)
    const res = await fetchFoodLog({
      startAt: today0 - (historyDays.value - 1) * 86400,
      endAt: today0 + 86400,
    })
    // 后端按 eatenAt 倒序返回
    historyList.value = res.items
  } catch (err: any) {
    console.error('[food-log] history load error', err)
    ElMessage.error(err?.response?.data?.error || (isEn.value ? 'Failed to load history' : '历史记录加载失败'))
  } finally {
    historyLoading.value = false
  }
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const WEEKDAY_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_LABELS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

interface HistoryGroup {
  key: string
  label: string
  items: FoodLogItem[]
  count: number
  totalCalories: number
}

// 按日期分组（今天/昨天/8月28日 周五），日期倒序
const historyGroups = computed<HistoryGroup[]>(() => {
  const groups: HistoryGroup[] = []
  const indexByKey = new Map<string, number>()
  const today0 = (() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  })()
  for (const it of historyList.value) {
    const d = new Date(it.eatenAt * 1000)
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    let gi = indexByKey.get(key)
    if (gi === undefined) {
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
      const dayOffset = Math.round((today0 - dayStart) / 86400000)
      const label = dayOffset === 0
        ? (isEn.value ? 'Today' : '今天')
        : dayOffset === 1
          ? (isEn.value ? 'Yesterday' : '昨天')
          : isEn.value
            ? `${MONTH_LABELS_EN[d.getMonth()]} ${d.getDate()}, ${WEEKDAY_LABELS_EN[d.getDay()]}`
            : `${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAY_LABELS[d.getDay()]}`
      groups.push({ key, label, items: [], count: 0, totalCalories: 0 })
      gi = groups.length - 1
      indexByKey.set(key, gi)
    }
    const g = groups[gi]
    g.items.push(it)
    g.count++
    g.totalCalories += it.calories || 0
  }
  return groups
})

// ============ 展示工具 ============
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Food Log' : '今日吃啥'">
      <template #right>
        <button
          v-if="userStore.getLoginStatus"
          type="button"
          class="px-3 py-1.5 text-sm rounded-lg border border-accent-300 text-accent-700 hover:bg-accent-50 transition-colors flex items-center gap-1.5"
          @click="openCreate"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          {{ isEn ? 'Add Entry' : '记录一条' }}
        </button>
      </template>
    </DetailHeader>

    <!-- 概览 -->
    <div v-if="userStore.getLoginStatus" class="mt-4 grid grid-cols-2 md:grid-cols-5 gap-3">
      <div class="rounded-xl bg-white p-4 border border-border-default">
        <div class="text-caption text-ink-500">{{ isEn ? 'Today Entries' : '今日总条数' }}</div>
        <div class="mt-1 text-2xl font-semibold text-ink-900 tabular-nums">{{ summary.count }}</div>
      </div>
      <div class="rounded-xl bg-white p-4 border border-border-default">
        <div class="text-caption text-ink-500">{{ isEn ? 'Total Calories' : '总卡路里' }}</div>
        <div class="mt-1 text-2xl font-semibold text-accent-700 tabular-nums">
          {{ summary.totalCalories }}
          <span class="text-caption text-ink-500 font-normal">kcal</span>
        </div>
      </div>
      <div class="rounded-xl bg-white p-4 border border-border-default">
        <div class="text-caption text-ink-500">{{ isEn ? 'Breakfast' : '早餐' }}</div>
        <div class="mt-1 text-xl font-semibold text-ink-900 tabular-nums">{{ summary.byMeal.breakfast }}</div>
      </div>
      <div class="rounded-xl bg-white p-4 border border-border-default">
        <div class="text-caption text-ink-500">{{ isEn ? 'Lunch' : '午餐' }}</div>
        <div class="mt-1 text-xl font-semibold text-ink-900 tabular-nums">{{ summary.byMeal.lunch }}</div>
      </div>
      <div class="rounded-xl bg-white p-4 border border-border-default">
        <div class="text-caption text-ink-500">{{ isEn ? 'Dinner' : '晚餐' }}</div>
        <div class="mt-1 text-xl font-semibold text-ink-900 tabular-nums">{{ summary.byMeal.dinner }}</div>
      </div>
    </div>

    <!-- 列表（按 meal 分组） -->
    <div v-loading="loading" class="mt-4 space-y-3">
      <div v-if="!userStore.getLoginStatus" class="rounded-xl bg-white p-8 text-center text-ink-500 border border-border-default">
        {{ isEn ? 'Please sign in to log food' : '请先登录后再记录' }}
      </div>
      <div v-else-if="list.length === 0" class="rounded-xl bg-white p-8 text-center text-ink-500 border border-border-default">
        {{ isEn ? 'No entries yet. Click “Add Entry” in the top-right to start.' : '还没有记录，点击右上角「记录一条」开始' }}
      </div>
      <section
        v-for="group in groupedByMeal"
        :key="group.meal"
        class="rounded-xl bg-white p-4 border border-border-default"
      >
        <header class="flex items-center justify-between mb-3">
          <h3 class="text-body font-semibold text-ink-900 flex items-center gap-2">
            <span class="inline-block w-1.5 h-4 rounded-full bg-accent-500"></span>
            {{ mealLabel(group.meal) }}
          </h3>
          <span class="text-caption text-ink-500">{{ isEn ? `${group.items.length} items` : `${group.items.length} 条` }}</span>
        </header>
        <ul class="divide-y divide-border-subtle">
          <FoodLogItemRow
            v-for="item in group.items"
            :key="item.id"
            :item="item"
            @edit="openEdit"
            @delete="onDelete"
          />
        </ul>
      </section>
    </div>

    <!-- 历史记录（最近 7/14/30 天，按日期倒序分组） -->
    <div v-if="userStore.getLoginStatus" class="mt-8">
      <div class="flex items-center justify-between flex-wrap gap-2 mb-3">
        <h3 class="text-body font-semibold text-ink-900 flex items-center gap-2">
          <span class="inline-block w-1.5 h-4 rounded-full bg-accent-500"></span>
          {{ isEn ? 'History' : '历史记录' }}
        </h3>
        <el-radio-group v-model="historyDays" size="small" @change="loadHistory">
          <el-radio-button :value="7">{{ isEn ? 'Last 7 days' : '最近7天' }}</el-radio-button>
          <el-radio-button :value="14">{{ isEn ? 'Last 14 days' : '最近14天' }}</el-radio-button>
          <el-radio-button :value="30">{{ isEn ? 'Last 30 days' : '最近30天' }}</el-radio-button>
        </el-radio-group>
      </div>
      <div v-loading="historyLoading" class="space-y-3">
        <div
          v-if="!historyLoading && historyGroups.length === 0"
          class="rounded-xl bg-white p-8 text-center text-ink-500 border border-border-default"
        >
          {{ isEn ? `No entries in the last ${historyDays} days` : `最近 ${historyDays} 天还没有记录` }}
        </div>
        <section
          v-for="g in historyGroups"
          :key="g.key"
          class="rounded-xl bg-white p-4 border border-border-default"
        >
          <header class="flex items-center justify-between mb-3">
            <h4 class="text-body-sm font-semibold text-ink-900">{{ g.label }}</h4>
            <span class="text-caption text-ink-500">
              {{ isEn ? `${g.count} items` : `${g.count} 条` }}<template v-if="g.totalCalories > 0"> · {{ g.totalCalories }} kcal</template>
            </span>
          </header>
          <ul class="divide-y divide-border-subtle">
            <FoodLogItemRow
              v-for="item in g.items"
              :key="item.id"
              :item="item"
              @edit="openEdit"
              @delete="onDelete"
            />
          </ul>
        </section>
      </div>
    </div>

    <!-- 新增 / 编辑弹窗 -->
    <el-dialog
      v-model="formVisible"
      :title="formMode === 'edit' ? (isEn ? 'Edit Entry' : '编辑记录') : (isEn ? 'Add Entry' : '记录一条')"
      :width="isMobile ? '92vw' : '520px'"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
    >
      <el-form label-width="80px" class="!mt-2">
        <el-form-item :label="isEn ? 'Name' : '名称'" required>
          <el-input
            v-model="form.name"
            :placeholder="isEn ? 'e.g. Rice / Chicken / Apple' : '如：白米饭 / 炸鸡腿 / 苹果'"
            maxlength="50"
            show-word-limit
            clearable
          />
        </el-form-item>
        <el-form-item :label="isEn ? 'Meal' : '时段'">
          <el-radio-group v-model="form.meal">
            <el-radio-button value="breakfast">{{ isEn ? 'Breakfast' : '早餐' }}</el-radio-button>
            <el-radio-button value="lunch">{{ isEn ? 'Lunch' : '午餐' }}</el-radio-button>
            <el-radio-button value="dinner">{{ isEn ? 'Dinner' : '晚餐' }}</el-radio-button>
            <el-radio-button value="snack">{{ isEn ? 'Snack' : '加餐' }}</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="isEn ? 'Category' : '分类'">
          <el-select v-model="form.category" class="!w-full">
            <el-option
              v-for="opt in categoryOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="isEn ? 'Quantity' : '数量'">
          <el-input
            v-model="form.quantity"
            :placeholder="isEn ? 'Optional, e.g. 1 bowl / 200g / 2 pcs' : '可选，如 1 碗 / 200g / 2 个'"
            maxlength="30"
            clearable
          />
        </el-form-item>
        <el-form-item :label="isEn ? 'Calories' : '卡路里'">
          <el-input-number
            v-model="form.calories"
            :min="0"
            :max="100000"
            :step="10"
            controls-position="right"
            class="!w-full"
            :placeholder="isEn ? 'Est. kcal, optional' : '估算 kcal，可选'"
          />
        </el-form-item>
        <el-form-item :label="isEn ? 'Note' : '备注'">
          <el-input
            v-model="form.note"
            type="textarea"
            :rows="2"
            :placeholder="isEn ? 'Optional' : '可选'"
            maxlength="200"
            show-word-limit
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <div :class="isMobile ? 'flex flex-col gap-2 w-full' : 'flex justify-end gap-2'">
          <el-button
            @click="formVisible = false"
            :class="isMobile ? '!w-full !order-2' : '!order-1'"
          >{{ isEn ? 'Cancel' : '取消' }}</el-button>
          <el-button
            type="primary"
            :loading="submitting"
            @click="submit"
            :class="isMobile ? '!w-full !order-1' : '!order-2'"
          >{{ formMode === 'edit' ? (isEn ? 'Save Changes' : '保存修改') : (isEn ? 'Save' : '保存') }}</el-button>
        </div>
      </template>
    </el-dialog>

    <ToolDetail :title="isEn ? 'About' : '功能说明'">
      <div class="space-y-3 text-body-sm text-ink-800">
        <p>
          <strong>{{ isEn ? 'Purpose: ' : '用途：' }}</strong>
          {{ isEn
            ? 'Quickly log what you eat today, grouped by breakfast / lunch / dinner / snack, with optional estimated calories and automatic daily totals. The History section below shows the last 7 days by default, with options for 14 or 30 days.'
            : '快速记录今天吃了什么，按早 / 中 / 晚 / 加餐分组，可选填入估算卡路里，每天自动统计条数与总卡路里。下方「历史记录」默认展示最近 7 天，可切换最近 14 天 / 30 天查看更早的记录。' }}
        </p>
        <p>
          <strong>{{ isEn ? 'Tips: ' : '使用建议：' }}</strong>
          {{ isEn
            ? 'No need to measure to the exact gram—rough estimates are fine. Log items right after eating so you do not forget later.'
            : '不需要精确到克，只需大致估算。吃过的随手记一条就行，避免最后补记遗漏。' }}
        </p>
        <p>
          <strong>{{ isEn ? 'Privacy: ' : '隐私：' }}</strong>
          {{ isEn
            ? 'All entries are private to your account and stored persistently in Cloudflare D1. Deleting an item does not affect other records.'
            : '所有记录仅本人可见，存储在 Cloudflare D1 持久化数据中。删除单条不影响其他数据。' }}
        </p>
      </div>
    </ToolDetail>
  </div>
</template>