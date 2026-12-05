<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '世界时区转换器',
})

interface CityZone {
  id: string
  city: string
  region: string
  tz: string
}

const ALL_ZONES = computed<CityZone[]>(() => [
  { id: 'shanghai', city: isEn.value ? 'Beijing / Shanghai' : '北京 / 上海', region: isEn.value ? 'China' : '中国', tz: 'Asia/Shanghai' },
  { id: 'tokyo', city: isEn.value ? 'Tokyo' : '东京', region: isEn.value ? 'Japan' : '日本', tz: 'Asia/Tokyo' },
  { id: 'singapore', city: isEn.value ? 'Singapore' : '新加坡', region: isEn.value ? 'Singapore' : '新加坡', tz: 'Asia/Singapore' },
  { id: 'hongkong', city: isEn.value ? 'Hong Kong / Taipei' : '香港 / 台北', region: isEn.value ? 'China' : '中国', tz: 'Asia/Hong_Kong' },
  { id: 'seoul', city: isEn.value ? 'Seoul' : '首尔', region: isEn.value ? 'South Korea' : '韩国', tz: 'Asia/Seoul' },
  { id: 'sydney', city: isEn.value ? 'Sydney' : '悉尼', region: isEn.value ? 'Australia' : '澳大利亚', tz: 'Australia/Sydney' },
  { id: 'dubai', city: isEn.value ? 'Dubai' : '迪拜', region: isEn.value ? 'UAE' : '阿联酋', tz: 'Asia/Dubai' },
  { id: 'moscow', city: isEn.value ? 'Moscow' : '莫斯科', region: isEn.value ? 'Russia' : '俄罗斯', tz: 'Europe/Moscow' },
  { id: 'berlin', city: isEn.value ? 'Berlin / Frankfurt' : '柏林 / 法兰克福', region: isEn.value ? 'Germany' : '德国', tz: 'Europe/Berlin' },
  { id: 'paris', city: isEn.value ? 'Paris' : '巴黎', region: isEn.value ? 'France' : '法国', tz: 'Europe/Paris' },
  { id: 'london', city: isEn.value ? 'London' : '伦敦', region: isEn.value ? 'UK' : '英国', tz: 'Europe/London' },
  { id: 'utc', city: isEn.value ? 'UTC Standard Time' : 'UTC 标准时间', region: isEn.value ? 'Global' : '国际', tz: 'UTC' },
  { id: 'newyork', city: isEn.value ? 'New York / Washington' : '纽约 / 华盛顿', region: isEn.value ? 'US East' : '美东', tz: 'America/New_York' },
  { id: 'chicago', city: isEn.value ? 'Chicago' : '芝加哥', region: isEn.value ? 'US Central' : '美中', tz: 'America/Chicago' },
  { id: 'losangeles', city: isEn.value ? 'San Francisco / LA' : '旧金山 / 洛杉矶', region: isEn.value ? 'US West' : '美西', tz: 'America/Los_Angeles' },
  { id: 'vancouver', city: isEn.value ? 'Vancouver' : '温哥华', region: isEn.value ? 'Canada' : '加拿大', tz: 'America/Vancouver' },
  { id: 'saopaulo', city: isEn.value ? 'São Paulo' : '圣保罗', region: isEn.value ? 'Brazil' : '巴西', tz: 'America/Sao_Paulo' },
  { id: 'kolkata', city: isEn.value ? 'Mumbai / New Delhi' : '孟买 / 新德里', region: isEn.value ? 'India' : '印度', tz: 'Asia/Kolkata' },
])

const selectedIds = ref<string[]>([
  'shanghai',
  'tokyo',
  'london',
  'newyork',
  'losangeles',
  'utc',
])

const baseTz = ref('Asia/Shanghai')
const liveMode = ref(true)
const use24Hour = ref(true)
const currentTimestamp = ref(Date.now())
const addZoneId = ref('')
let timer: number | null = null

// 手动模式下的日期与分钟滑块（0 ~ 1439）
const manualDate = ref(new Date().toISOString().slice(0, 10))
const sliderMinutes = ref(new Date().getHours() * 60 + new Date().getMinutes())

function getOffsetMinutes(date: Date, tz: string): number {
  const utcStr = date.toLocaleString('en-US', { timeZone: 'UTC' })
  const tzStr = date.toLocaleString('en-US', { timeZone: tz })
  return Math.round((new Date(tzStr).getTime() - new Date(utcStr).getTime()) / 60000)
}

const activeDate = computed(() => {
  if (liveMode.value) return new Date(currentTimestamp.value)
  // 根据 manualDate + sliderMinutes（视为 baseTz 的本地时间）反推 UTC Date
  const dateStr = manualDate.value || new Date().toISOString().slice(0, 10)
  const [y, m, d] = dateStr.split('-').map(Number)
  const hh = Math.floor(sliderMinutes.value / 60)
  const mm = sliderMinutes.value % 60
  const approxUtc = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, hh, mm, 0))
  const offset = getOffsetMinutes(approxUtc, baseTz.value)
  return new Date(approxUtc.getTime() - offset * 60000)
})

function formatInZone(date: Date, tz: string) {
  const locale = isEn.value ? 'en-US' : 'zh-CN'
  const timeStr = new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    second: liveMode.value ? '2-digit' : undefined,
    hour12: !use24Hour.value,
  }).format(date)

  const dateStr = new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).format(date)

  const hour24 = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(date)
  )

  const offsetMin = getOffsetMinutes(date, tz)
  const sign = offsetMin >= 0 ? '+' : '-'
  const absMin = Math.abs(offsetMin)
  const oh = String(Math.floor(absMin / 60)).padStart(2, '0')
  const om = String(absMin % 60).padStart(2, '0')
  const utcLabel = `UTC${sign}${oh}:${om}`

  // 计算相对于 baseTz 的日期差
  const baseDay = new Intl.DateTimeFormat('en-CA', { timeZone: baseTz.value }).format(date)
  const targetDay = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(date)
  let dayDiff = ''
  if (targetDay > baseDay) dayDiff = isEn.value ? 'Next day (+1d)' : '次日 (+1天)'
  else if (targetDay < baseDay) dayDiff = isEn.value ? 'Prev day (-1d)' : '昨日 (-1天)'

  const isDaytime = hour24 >= 6 && hour24 < 19
  const isWorkHour = hour24 >= 9 && hour24 < 18

  return { timeStr, dateStr, utcLabel, dayDiff, isDaytime, isWorkHour }
}

const displayedZones = computed(() =>
  selectedIds.value
    .map((id) => ALL_ZONES.value.find((z) => z.id === id))
    .filter((z): z is CityZone => Boolean(z))
    .map((z) => ({
      ...z,
      info: formatInZone(activeDate.value, z.tz),
    }))
)

const availableToAdd = computed(() =>
  ALL_ZONES.value.filter((z) => !selectedIds.value.includes(z.id))
)

const addZone = () => {
  if (!addZoneId.value) return
  if (!selectedIds.value.includes(addZoneId.value)) {
    selectedIds.value.push(addZoneId.value)
  }
  addZoneId.value = ''
}

const removeZone = (id: string) => {
  selectedIds.value = selectedIds.value.filter((item) => item !== id)
}

const switchToManual = () => {
  liveMode.value = false
  const now = new Date()
  manualDate.value = new Intl.DateTimeFormat('en-CA', { timeZone: baseTz.value }).format(now)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: baseTz.value,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const h = Number(parts.find((p) => p.type === 'hour')?.value || 0)
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0)
  sliderMinutes.value = h * 60 + m
}

const formatSliderTooltip = (val: number) => {
  const h = String(Math.floor(val / 60)).padStart(2, '0')
  const m = String(val % 60).padStart(2, '0')
  return `${h}:${m}`
}

const copySummary = () => {
  const lines = displayedZones.value.map(
    (z) => `${z.city} (${z.info.utcLabel}): ${z.info.dateStr} ${z.info.timeStr}`
  )
  copy(lines.join('\n'))
}

onMounted(() => {
  timer = window.setInterval(() => {
    if (liveMode.value) currentTimestamp.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'World Timezone Converter' : '世界时区转换器'" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <!-- 控制栏 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <el-radio-group
            :model-value="liveMode ? 'live' : 'manual'"
            size="small"
            @update:model-value="(v: string | number | boolean | undefined) => (v === 'live' ? (liveMode = true) : switchToManual())"
          >
            <el-radio-button label="live">{{ isEn ? 'Live Clock' : '实时时钟' }}</el-radio-button>
            <el-radio-button label="manual">{{ isEn ? 'Custom Time' : '指定时间换算' }}</el-radio-button>
          </el-radio-group>

          <el-switch v-model="use24Hour" :active-text="isEn ? '24h' : '24小时制'" :inactive-text="isEn ? '12h' : '12小时制'" size="small" />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <el-select
            v-model="addZoneId"
            size="small"
            :placeholder="isEn ? 'Add city / timezone' : '添加城市/时区'"
            style="width: 170px"
            filterable
            @change="addZone"
          >
            <el-option
              v-for="z in availableToAdd"
              :key="z.id"
              :label="`${z.city} (${z.region})`"
              :value="z.id"
            />
          </el-select>
          <el-button size="small" type="primary" @click="copySummary">{{ isEn ? 'Copy Summary' : '复制对照表' }}</el-button>
        </div>
      </div>

      <!-- 手动时间调节区 -->
      <div
        v-if="!liveMode"
        class="p-4 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-3"
      >
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-sm text-gray-600 dark:text-gray-300">{{ isEn ? 'Base Timezone:' : '基准时区：' }}</span>
          <el-select v-model="baseTz" size="small" style="width: 200px" filterable>
            <el-option
              v-for="z in ALL_ZONES"
              :key="z.tz"
              :label="`${z.city} (${z.tz})`"
              :value="z.tz"
            />
          </el-select>
          <el-date-picker
            v-model="manualDate"
            type="date"
            value-format="YYYY-MM-DD"
            size="small"
            style="width: 150px"
          />
          <span class="text-sm font-mono font-semibold text-blue-600 dark:text-blue-400">
            {{ formatSliderTooltip(sliderMinutes) }}
          </span>
        </div>
        <div class="px-2">
          <el-slider
            v-model="sliderMinutes"
            :min="0"
            :max="1435"
            :step="15"
            :format-tooltip="formatSliderTooltip"
          />
          <div class="flex justify-between text-xs text-gray-400 font-mono">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>23:45</span>
          </div>
        </div>
      </div>

      <!-- 城市卡片网格 -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        <div
          v-for="item in displayedZones"
          :key="item.id"
          class="p-4 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/70 flex flex-col justify-between gap-2 relative group"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-1.5">
                <span class="text-base" :title="item.info.isDaytime ? (isEn ? 'Daytime' : '白天') : (isEn ? 'Nighttime' : '夜晚')">
                  {{ item.info.isDaytime ? '☀️' : '🌙' }}
                </span>
                <span class="font-semibold text-gray-800 dark:text-gray-100">{{ item.city }}</span>
                <el-tag v-if="item.info.isWorkHour" size="small" type="success">{{ isEn ? 'Work Hours' : '工作时段' }}</el-tag>
              </div>
              <div class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {{ item.region }} · {{ item.info.utcLabel }}
              </div>
            </div>
            <el-button
              v-if="displayedZones.length > 1"
              link
              type="danger"
              size="small"
              @click="removeZone(item.id)"
            >
              {{ isEn ? 'Remove' : '移除' }}
            </el-button>
          </div>

          <div class="mt-1">
            <div class="text-2xl font-mono font-bold tracking-tight text-gray-900 dark:text-white">
              {{ item.info.timeStr }}
            </div>
            <div class="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mt-1">
              <span>{{ item.info.dateStr }}</span>
              <el-tag v-if="item.info.dayDiff" size="small" type="warning">
                {{ item.info.dayDiff }}
              </el-tag>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Feature Description' : '功能说明'">
      <el-text>
        {{ isEn ? 'Powered by the native browser Intl timezone database with automatic Daylight Saving Time (DST) handling. Features live world clocks, a time slider for scheduling cross-timezone meetings, and one-click summary copy.' : '基于浏览器原生 Intl 时区数据库，自动处理全球各地区夏令时（DST）。支持实时多城市世界时钟、滑动时间轴快速换算跨国会议时间，并可一键复制多时区对照表。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
