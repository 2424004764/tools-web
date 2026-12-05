<script setup lang="ts">
import { onBeforeUnmount, reactive } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
// import { copy } from '@/utils/string'
const info = reactive({
  startNum: 1,
  endNum: 100,
  resNum: 0,
  genStatus: false,
})

let genInterval: ReturnType<typeof setInterval> | null = null

const random = () => {
  if (genInterval) {
    clearInterval(genInterval)
    genInterval = null
  }
  if (info.startNum > info.endNum) {
    ;[info.startNum, info.endNum] = [info.endNum, info.startNum]
  }
  info.genStatus = true
  let count = 0
  genInterval = setInterval(() => {
    info.resNum = Math.floor(Math.random() * (info.endNum - info.startNum + 1)) + info.startNum
    count++
    if (count > 10) {
      if (genInterval) {
        clearInterval(genInterval)
        genInterval = null
      }
      info.genStatus = false
    }
  }, 50)
}

onBeforeUnmount(() => {
  if (genInterval) {
    clearInterval(genInterval)
    genInterval = null
  }
})

//copy
// const copyRes = async (resStr: string) => {
//   copy(resStr)
// }
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Random Number Generator' : '生成随机数'"></DetailHeader>

    <div class="flex flex-col items-center p-4 rounded-2xl bg-white">
      <div>
        <el-input-number v-model="info.startNum" :min="0" size="large"/>
        <el-input-number v-model="info.endNum" :min="0" size="large" class="ml-5"/>
      </div>

      <div class="h-60 text-8xl leading-[15rem]">
        {{ info.resNum }}
      </div>

      <div>
        <el-button @click="random" type="primary" size="large" v-if="!info.genStatus">{{ isEn ? 'Generate' : '生成' }}</el-button>
        <el-button @click="random" type="primary" size="large" disabled v-else>{{ isEn ? 'Generating...' : '生成...' }}</el-button>
      </div>
    </div>
    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        {{ isEn ? 'Generate random numbers within a custom range, useful for raffles, roll calls, and more' : '可定制范围内进行随机数字，可用于抽奖、点名等用途' }}
      </el-text> 
    </ToolDetail>

  </div>
</template>

<style scoped>

</style>