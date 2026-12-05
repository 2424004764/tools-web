<script setup lang="ts">
import { reactive, watch } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { Md5 } from 'ts-md5'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const info = reactive({
  title: "MD5在线加密",
  encryptStr: '',
  encryptUpper32: '',
  encryptLower32: '',
  encryptUpper16: '',
  encryptLower16: '',
})

//加密
const encrypt = () => {
  if (!info.encryptStr) {
    info.encryptUpper32 = ''
    info.encryptLower32 = ''
    info.encryptUpper16 = ''
    info.encryptLower16 = ''
    return
  }
  info.encryptLower32 = Md5.hashStr(info.encryptStr)
  info.encryptUpper32 = info.encryptLower32.toUpperCase()
  info.encryptUpper16 = info.encryptUpper32.substring(8, 24)
  info.encryptLower16 = info.encryptLower32.substring(8, 24)
}

// 清空输入框
const clear = () => {
  info.encryptStr = ''
  encrypt()
}

// copy
const copyRes = async (resStr: string) => {
  copy(resStr)
}

// 监听输入变化，自动加密
watch(() => info.encryptStr, () => {
  encrypt()
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'MD5 Hash Generator' : info.title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white ">
      <div>
        <el-input v-model="info.encryptStr" :rows="5" type="textarea" :placeholder="isEn ? 'Enter text to hash' : '请输入加密内容'"></el-input>
      </div>
      
      <div class="mt-4">
        <el-button type="primary" @click="clear()">{{ isEn ? 'Clear' : '清空输入框' }}</el-button>
      </div>

      <div class="w-[30rem]">
        <el-input :value="info.encryptUpper32" class="mt-4" readonly>
          <template #prepend>
            <el-text>{{ isEn ? '32-bit Upper' : '32位大写' }}</el-text>
          </template>
          <template #append>
            <el-button @click="copyRes(info.encryptUpper32)">{{ isEn ? 'Copy' : '复制' }}</el-button>
          </template>
        </el-input>

        <el-input :value="info.encryptLower32" class="mt-2" readonly>
          <template #prepend>
            <el-text>{{ isEn ? '32-bit Lower' : '32位小写' }}</el-text>
          </template>
          <template #append>
            <el-button @click="copyRes(info.encryptLower32)">{{ isEn ? 'Copy' : '复制' }}</el-button>
          </template>
        </el-input>

        <el-input :value="info.encryptUpper16" class="mt-2" readonly>
          <template #prepend>
            <el-text>{{ isEn ? '16-bit Upper' : '16位大写' }}</el-text>
          </template>
          <template #append>
            <el-button @click="copyRes(info.encryptUpper16)">{{ isEn ? 'Copy' : '复制' }}</el-button>
          </template>
        </el-input>

        <el-input :value="info.encryptLower16" class="mt-2" readonly>
          <template #prepend>
            <el-text>{{ isEn ? '16-bit Lower' : '16位小写' }}</el-text>
          </template>
          <template #append>
            <el-button @click="copyRes(info.encryptLower16)">{{ isEn ? 'Copy' : '复制' }}</el-button>
          </template>
        </el-input>
      </div>
    </div>

    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        {{ isEn ? 'Free online MD5 hash generator supporting 32-bit and 16-bit uppercase and lowercase digests.' : '在线md5加密,md5加密算法,md5加密工具,免费MD5在线加密,可生成32位md5,16位md5' }}
      </el-text> 
    </ToolDetail>

  </div>
</template>

<style scoped>

</style>