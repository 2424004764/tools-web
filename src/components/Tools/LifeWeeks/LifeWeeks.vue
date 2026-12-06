<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '人生格子（Life in Weeks）',
})

const birthDate = ref('1998-06-15')
const lifeYears = ref(80)
// 预渲染（Puppeteer webdriver）跳过 4,160 个周格子的静态 HTML 展开，避免产物膨胀至 600KB+；真实浏览器立即渲染
const showWeekMatrix = typeof navigator === 'undefined' ? false : !navigator.webdriver

const stats = computed(() => {
  const birth = new Date(birthDate.value)
  const now = new Date()
  const totalWeeks = lifeYears.value * 52
  const diffMs = Math.max(0, now.getTime() - birth.getTime())
  const livedWeeks = Math.min(totalWeeks, Math.floor(diffMs / (7 * 24 * 3600 * 1000)))
  const leftWeeks = Math.max(0, totalWeeks - livedWeeks)
  const percent = totalWeeks > 0 ? ((livedWeeks / totalWeeks) * 100).toFixed(1) : '0.0'
  const livedDays = Math.floor(diffMs / (24 * 3600 * 1000))
  return { totalWeeks, livedWeeks, leftWeeks, percent, livedDays }
})

const STAGES = computed(() => [
  { name: isEn.value ? 'Childhood (0-12)' : '童年 (0-12岁)', endYear: 12, color: '#60A5FA' },
  { name: isEn.value ? 'Schooling (12-22)' : '求学 (12-22岁)', endYear: 22, color: '#34D399' },
  { name: isEn.value ? 'Career (22-60)' : '奋斗 (22-60岁)', endYear: 60, color: '#F59E0B' },
  { name: isEn.value ? 'Retirement (60+)' : '退休 (60岁+)', endYear: 120, color: '#A78BFA' },
])

const getWeekColor = (weekIndex: number) => {
  if (weekIndex === stats.value.livedWeeks) return '#EF4444'
  if (weekIndex > stats.value.livedWeeks) return '#E5E7EB'
  const year = Math.floor(weekIndex / 52)
  const stage = STAGES.value.find((s) => year < s.endYear) || STAGES.value[STAGES.value.length - 1]
  return stage.color
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Life in Weeks' : info.title" />

    <div class="p-4 rounded-2xl bg-white space-y-5">
      <!-- 参数设置 -->
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600">{{ isEn ? 'Birth Date' : '出生日期' }}</span>
          <el-date-picker v-model="birthDate" type="date" value-format="YYYY-MM-DD" :clearable="false" style="width: 150px" />
        </div>
        <div class="flex items-center gap-2">
          <span class="text-sm text-gray-600">{{ isEn ? 'Life Expectancy' : '预期寿命' }}</span>
          <el-input-number v-model="lifeYears" :min="50" :max="100" :step="5" size="small" />
          <span class="text-sm text-gray-500">{{ isEn ? 'yrs' : '岁' }}</span>
        </div>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div class="rounded-xl bg-blue-50 p-3 text-center">
          <div class="text-xs text-blue-600">{{ isEn ? 'Lived' : '已度过' }}</div>
          <div class="text-xl font-bold text-blue-700 tabular-nums">{{ stats.livedWeeks }} {{ isEn ? 'wks' : '周' }}</div>
          <div class="text-xs text-blue-500">{{ isEn ? `~${stats.livedDays} days` : `约 ${stats.livedDays} 天` }}</div>
        </div>
        <div class="rounded-xl bg-emerald-50 p-3 text-center">
          <div class="text-xs text-emerald-600">{{ isEn ? 'Remaining' : '剩余时间' }}</div>
          <div class="text-xl font-bold text-emerald-700 tabular-nums">{{ stats.leftWeeks }} {{ isEn ? 'wks' : '周' }}</div>
        </div>
        <div class="rounded-xl bg-amber-50 p-3 text-center">
          <div class="text-xs text-amber-600">{{ isEn ? 'Progress' : '人生进度' }}</div>
          <div class="text-xl font-bold text-amber-700 tabular-nums">{{ stats.percent }}%</div>
        </div>
        <div class="rounded-xl bg-purple-50 p-3 text-center">
          <div class="text-xs text-purple-600">{{ isEn ? 'Total Weeks' : '总格子数' }}</div>
          <div class="text-xl font-bold text-purple-700 tabular-nums">{{ stats.totalWeeks }} {{ isEn ? 'wks' : '格' }}</div>
        </div>
      </div>

      <!-- 图例 -->
      <div class="flex flex-wrap items-center gap-4 text-xs text-gray-600">
        <span v-for="s in STAGES" :key="s.name" class="flex items-center gap-1.5">
          <span class="w-3 h-3 rounded-sm inline-block" :style="{ backgroundColor: s.color }" />
          {{ s.name }}
        </span>
        <span class="flex items-center gap-1.5">
          <span class="w-3 h-3 rounded-sm inline-block bg-red-500" />
          {{ isEn ? 'This Week' : '本周' }}
        </span>
        <span class="flex items-center gap-1.5">
          <span class="w-3 h-3 rounded-sm inline-block bg-gray-200" />
          {{ isEn ? 'Future' : '未来' }}
        </span>
      </div>

      <!-- 人生周矩阵：每行 52 周 = 1 年 -->
      <div v-if="showWeekMatrix" class="overflow-x-auto pb-2">
        <div class="min-w-[540px] space-y-1">
          <div v-for="year in lifeYears" :key="year" class="flex items-center gap-1">
            <span class="w-7 text-[10px] text-gray-400 text-right pr-1 tabular-nums">{{ year % 5 === 0 || year === 1 ? (isEn ? `${year}y` : `${year}岁`) : '' }}</span>
            <div class="grid flex-1 gap-[2px]" style="grid-template-columns: repeat(52, minmax(0, 1fr))">
              <div
                v-for="w in 52"
                :key="w"
                class="aspect-square rounded-[2px]"
                :style="{ backgroundColor: getWeekColor((year - 1) * 52 + (w - 1)) }"
                :title="isEn ? `Age ${year} · Week ${w}` : `第 ${year} 岁 · 第 ${w} 周`"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn ? 'Inspired by Tim Urban’s Life in Weeks. Each row represents one year (52 weeks) and each square represents one week of your life.' : '灵感源自 Tim Urban 的《Life in Weeks》。每一行代表 1 年（52 周），每一个小格子代表人生的一周，帮助你直观感受时间的流逝与当下的珍贵。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
