<script setup lang="ts">
import { computed } from 'vue'
import { buildHeatmapWeeks, hexToRgba, type HeatmapCell } from './habitUtils'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const props = withDefaults(
  defineProps<{
    countByDate: Map<string, number>
    maxPossible: number
    accentColor?: string
    interactive?: boolean
    weeks?: number
  }>(),
  {
    accentColor: '#10b981',
    interactive: false,
    weeks: 52,
  }
)

const emit = defineEmits<{
  (e: 'select-date', date: string): void
}>()

const columns = computed(() =>
  buildHeatmapWeeks(props.countByDate, props.maxPossible, props.weeks)
)

function cellStyle(cell: HeatmapCell) {
  if (cell.isFuture) return { backgroundColor: 'transparent', borderColor: 'transparent' }
  if (cell.level === 0) return {}
  const alphas = [0, 0.28, 0.5, 0.75, 1]
  return { backgroundColor: hexToRgba(props.accentColor, alphas[cell.level]) }
}

function onCellClick(cell: HeatmapCell) {
  if (!props.interactive || cell.isFuture) return
  emit('select-date', cell.date)
}
</script>

<template>
  <div class="w-full overflow-x-auto pb-1">
    <div class="inline-flex flex-col gap-1 min-w-max">
      <!-- 月份标签 -->
      <div class="flex gap-[3px] pl-7 text-[11px] text-gray-400 h-4">
        <div
          v-for="(col, idx) in columns"
          :key="idx"
          class="w-[12px] shrink-0 whitespace-nowrap"
        >
          {{ col[0]?.monthLabel || '' }}
        </div>
      </div>

      <!-- 主网格 -->
      <div class="flex gap-1.5">
        <!-- 星期标签 -->
        <div class="flex flex-col justify-between text-[10px] text-gray-400 py-[2px] w-5 text-right select-none">
          <span>{{ isEn ? 'Sun' : '日' }}</span>
          <span>{{ isEn ? 'Tue' : '二' }}</span>
          <span>{{ isEn ? 'Thu' : '四' }}</span>
          <span>{{ isEn ? 'Sat' : '六' }}</span>
        </div>

        <!-- 周列 -->
        <div class="flex gap-[3px]">
          <div v-for="(col, wIdx) in columns" :key="wIdx" class="flex flex-col gap-[3px]">
            <button
              v-for="cell in col"
              :key="cell.date"
              type="button"
              :disabled="cell.isFuture || !interactive"
              :title="cell.isFuture ? '' : (isEn ? `${cell.date}: ${cell.count} check-in(s)${interactive ? ' (click to toggle)' : ''}` : `${cell.date}：打卡 ${cell.count} 次${interactive ? '（点击补卡/取消）' : ''}`)"
              :style="cellStyle(cell)"
              class="w-[12px] h-[12px] rounded-[2.5px] transition-transform"
              :class="[
                cell.isFuture ? 'pointer-events-none' : 'bg-gray-100',
                interactive && !cell.isFuture ? 'cursor-pointer hover:scale-125 hover:ring-1 hover:ring-gray-400' : 'cursor-default',
              ]"
              @click="onCellClick(cell)"
            />
          </div>
        </div>
      </div>

      <!-- 图例 -->
      <div class="flex items-center justify-end gap-1.5 text-[11px] text-gray-400 pt-1">
        <span>{{ isEn ? 'Less' : '少' }}</span>
        <span class="w-[11px] h-[11px] rounded-[2px] bg-gray-100 inline-block" />
        <span
          v-for="lv in [1, 2, 3, 4]"
          :key="lv"
          class="w-[11px] h-[11px] rounded-[2px] inline-block"
          :style="{ backgroundColor: hexToRgba(accentColor, [0, 0.28, 0.5, 0.75, 1][lv]) }"
        />
        <span>{{ isEn ? 'More' : '多' }}</span>
      </div>
    </div>
  </div>
</template>
