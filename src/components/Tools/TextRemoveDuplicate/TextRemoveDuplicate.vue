<script setup lang="ts">
import { reactive, computed } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: "文本去重",
  content: isEn.value ? 'Sample text\nSample text' : '我是文本\n我是文本',
  tranRes: '',
})


//clear
const clear = () => {
  info.content = ''
}


const removeDuplicate = computed(() => {
  let tmpArr = info.content.split('\n')
  let resultSet = new Set(tmpArr)
  let fromResArr = Array.from(resultSet)
  return fromResArr.join("\n")
})

//copy
const copyRes = async () => {
  copy(removeDuplicate.value)
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Remove Duplicate Lines' : '文本去重'"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white">
      <div>
        <el-input type="textarea" :rows="8" v-model="info.content"></el-input>
      </div>

      <div class="mt-4">
        <el-button type="primary" @click="copyRes">{{ isEn ? 'Copy Result' : '复制结果' }}</el-button>
        <el-button type="danger" @click="clear">{{ isEn ? 'Clear' : '清空内容' }}</el-button>
      </div>

      <div class="mt-3 min-h-md bg-gray-100 p-3 mb-3">
        <el-input type="textarea" :rows="8" :model-value="removeDuplicate" readonly></el-input>
      </div>
    </div>

    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        {{ isEn ? 'Remove duplicate lines from text or strings.' : '可以删除或去除文本或字符串中的重复行' }}
      </el-text> 
    </ToolDetail>

  </div>
</template>

<style scoped>
</style>