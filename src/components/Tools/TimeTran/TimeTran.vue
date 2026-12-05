<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive } from 'vue'
import VideoPause from '~icons/ep/videoPause'
import VideoPlay from '~icons/ep/videoPlay'
import CopyDocument from '~icons/ep/copyDocument'
import Refresh from '~icons/ep/refresh'
import { Jh_getTimeStamp,Jh_timeStampToTime,Jh_convertTimeStamp,Jh_getUtcISO8601 } from '@/utils/time'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const tranOptions = computed(() => [
  {
    value: '0',
    label: isEn.value ? 'ms' : '毫秒(ms)'
  },
  {
    value: '1',
    label: isEn.value ? 's' : '秒(s)'
  }
])

const info = reactive({
  title: "时间戳转换",
  nowTime: Jh_getTimeStamp(),
  nowUtcTime: Jh_getUtcISO8601(), // 新增UTC时间
  isPlay: true,
  waitTimeStamp: Jh_getTimeStamp() as number | string,//待转换的时间戳
  tranTimeStamp: '' as number | string, //转换后的时间戳
  waitDate: Jh_timeStampToTime(Jh_getTimeStamp(), '{y}-{m}-{d} {h}:{i}:{s}'),  //待转换时间
  tranDate: '', //转换后时间
  chooseTranStampOption: '0',
  chooseTranDateOption: '0',
  tranOptions: [
    {
      value: '0',
      label: '毫秒(ms)'
    },
    {
      value: '1',
      label: '秒(s)'
    }
  ]
})
let timer: any

//开始定时任务
const start = () => {
  if (!timer) {
    timer = setInterval(() => {
      info.nowTime = Jh_getTimeStamp()
      info.nowUtcTime = Jh_getUtcISO8601() // 更新UTC时间
    }, 1000)
  }
}

//停止定时任务
const stop = () => {
  clearInterval(timer)
  timer = null
}

//进入
onMounted(() => {
  start()
})

//消亡
onUnmounted(() => {
  stop()
})


const isPlayChange = () => {
  if (info.isPlay == true) {
    info.isPlay = false
    stop()
  } else {
    info.isPlay = true
    start()

  }
}

//时间日期相互转换
const timeTran = (type: string) => {
  if (type == 'toStamp') {
    info.tranTimeStamp = info.chooseTranStampOption == '0' ? Jh_convertTimeStamp(info.waitDate) : Jh_convertTimeStamp(info.waitDate) / 1000
  } else {
    //转换number类型并校验有效性
    const raw = String(info.waitTimeStamp ?? '').trim()
    const ts = raw === '' ? NaN : Number(raw)
    if (!Number.isFinite(ts)) {
      info.tranDate = ''
      return
    }
    info.waitTimeStamp = ts
    info.tranDate = Jh_timeStampToTime(ts, '{y}-{m}-{d} {h}:{i}:{s}')
  }
}

//复制时间戳
const copyRes = async () => {
  copy('' + info.nowTime)
}

//同步当前时间戳
const syncNow = () => {
  info.waitTimeStamp = Jh_getTimeStamp()
  timeTran('toDate')
}

//复制UTC时间
const copyUtcTime = async () => {
  copy(info.nowUtcTime)
}
</script>

<template>
  <div class="flex flex-col mt-3 ml-4 flex-1">
    <DetailHeader :title="isEn ? 'Timestamp Converter' : '时间戳转换'"></DetailHeader>
    <div class="flex flex-col p-4 rounded-2xl bg-white">
      <div class="flex flex-direction">
        <el-text class="mr-2 w-12">{{ isEn ? 'Now' : '现在' }}</el-text>
        <el-button class="mr-3" link @click="copyRes()">{{ info.nowTime }} <el-icon class="ml-1 mr-1"><CopyDocument /></el-icon></el-button>
        <el-button v-if="info.isPlay" type="danger" link class="flex items-center" @click="isPlayChange()"><el-icon class="mr-1" size="16"><VideoPause/></el-icon>{{ isEn ? 'Stop' : '停止' }}</el-button>
        <el-button v-else type="primary" link class="flex items-center" @click="isPlayChange()"><el-icon class="mr-1" size="16"><VideoPlay /></el-icon>{{ isEn ? 'Start' : '开始' }}</el-button>
      </div>

      <!-- 新增UTC时间显示 -->
      <div class="flex flex-direction mt-2">
        <el-text class="mr-2 w-12">UTC</el-text>
        <el-button class="mr-3" link @click="copyUtcTime()">{{ info.nowUtcTime }} <el-icon class="ml-1 mr-1"><CopyDocument /></el-icon></el-button>
        <el-text class="text-gray-500 text-body-sm flex items-center">{{ isEn ? 'ISO 8601 Standard Format' : 'ISO 8601 标准格式' }}</el-text>
      </div>

      <div class="flex flex-direction mt-4 justify-start">
        <el-text class="mr-2 w-12">{{ isEn ? 'Stamp' : '时间戳' }}</el-text>
        <el-input v-model="info.waitTimeStamp" class="h-8 mr-2 w-60 max-w-[30%]" :placeholder="isEn ? 'ms / s' : '毫秒/秒'">
          <template #append>
            <el-button @click="syncNow"><el-icon class="mr-1"><Refresh /></el-icon>{{ isEn ? 'Now' : '现在' }}</el-button>
          </template>
        </el-input> 
        <el-button class="mr-2 max-w-[25%]" @click="timeTran('toDate')">{{ isEn ? 'Convert' : '转换' }}</el-button>
        <el-input v-model="info.tranDate" class="h-8 w-72 mr-2 max-w-[30%]" :placeholder="isEn ? 'Local Time' : '北京时间'"></el-input>
      </div>

      <div class="flex flex-direction mt-4 justify-start">
        <el-text class="mr-2 w-12">{{ isEn ? 'Time' : '时间' }}</el-text>
        <el-input v-model="info.waitDate" class="h-8 mr-2 w-60 max-w-[30%]"></el-input> 
        <el-button class="mr-2 max-w-[25%]" @click="timeTran('toStamp')">{{ isEn ? 'Convert' : '转换' }}</el-button>
        <el-input v-model="info.tranTimeStamp" class="h-8 w-72 mr-2 max-w-[30%]" :placeholder="isEn ? 'Timestamp' : '时间戳'">
          <template #prepend>
            <el-select v-model="info.chooseTranStampOption" placeholder="Select"  class="trantimestamp-select">
              <el-option
                v-for="item in tranOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </template>
        </el-input>
      </div>
    </div>

    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        {{ isEn ? 'A Unix timestamp is the number of seconds elapsed since January 1, 1970 (UTC/GMT midnight). This tool converts Unix timestamps (ms or s) to human-readable date/time and vice versa.' : '时间戳，是从1970年1月1日（UTC/GMT的午夜）开始所经过的秒数（不考虑闰秒），用于表示一个时间点。然而，这种格式对于人类阅读并不友好，因此需要转换成可读的日期和时间格式。这个工具能够将时间戳快速转换为人类可读的日期时间格式，同时也支持反向转换，即将日期时间转换为时间戳。' }}<br>
        <br>
        {{ isEn ? 'Also displays current UTC time in ISO 8601 format, commonly used in international applications and APIs.' : '现在还支持显示UTC时间的ISO 8601标准格式（YYYYMMDD\'T\'HHMMSS\'Z\'），这种格式常用于国际化应用和API接口中。' }}
      </el-text> 
    </ToolDetail>

  </div>
</template>

<style scoped>
.trantimestamp-select{
  @apply w-24
}
</style>