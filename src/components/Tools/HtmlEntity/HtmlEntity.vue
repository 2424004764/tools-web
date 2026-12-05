<script setup lang="ts">
import { reactive,ref,onMounted,computed } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { escape, unescape } from 'lodash';
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const info = computed(() => ({
  title: isEn.value ? 'HTML Entity Escape' : 'HTML实体转义',
}))

const content = ref('')
const cleanContent = ref('')

const parser = (type: string) => {
  if (type == 'toHTML') {
    //转html
    cleanContent.value = unescape(content.value)
  } else {
    //转实体
    cleanContent.value = escape(content.value)
  }
}

//清空输入框
const clear = () => {
  content.value = ''
  cleanContent.value = ''
}

// 新增：示例与填充方法
const exampleRaw = '<div class="note">Tom & Jerry > Mickey & Minnie © 2025</div>'
const exampleEntity = escape(exampleRaw)
const fillRaw = () => { content.value = exampleRaw; cleanContent.value = '' }
const fillEntity = () => { content.value = exampleEntity; cleanContent.value = '' }


onMounted(() => {
})

</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white ">
      <!-- 输入区：增加提示与示例 -->
      <div class="mb-2 text-gray-500 text-body-sm">
        {{ isEn ? 'Enter HTML source or entity-encoded text below, then click a button to convert.' : '在此输入 HTML 源码或包含实体的文本。点击下方按钮进行转换。' }}
        <el-link type="primary" class="ml-2" @click="copy(content)">{{ isEn ? 'Copy Input' : '复制输入' }}</el-link>
      </div>
      <div class="mb-1 text-caption text-gray-500 break-all">
        {{ isEn ? 'Example:' : '示例：' }}{{ exampleRaw }}
        <el-link type="primary" class="ml-2" @click="fillRaw">{{ isEn ? 'Fill HTML Example' : '填充HTML示例' }}</el-link>
        <el-divider direction="vertical" />
        {{ isEn ? 'Entity Example:' : '实体示例：' }}{{ exampleEntity }}
        <el-link type="primary" class="ml-2" @click="fillEntity">{{ isEn ? 'Fill Entity Example' : '填充实体示例' }}</el-link>
      </div>
      <el-input
        v-model="content"
        :rows="10"
        type="textarea"
        :placeholder="isEn ? 'Enter HTML or entity text, then click a button below to convert' : '输入 HTML 或实体文本，点击下方按钮进行转换'"
        @change="parser"
      />
        <div class="mt-3">
          <el-button type="primary" @click="parser('toEntity')">{{ isEn ? 'HTML to Entity' : 'HTML转实体' }}</el-button>
          <el-button type="primary" @click="parser('toHTML')">{{ isEn ? 'Entity to HTML' : '实体转HTML' }}</el-button>
          <el-button type="primary" @click="copy(cleanContent)">{{ isEn ? 'Copy Result' : '复制结果' }}</el-button>
          <el-button type="primary" @click="clear">{{ isEn ? 'Clear' : '清除' }}</el-button>
        </div>
      </div>

      <!-- 结果区：增加说明与复制链接 -->
      <div class="mt-3 min-h-md bg-gray-100 p-3 mb-3">
        <div class="mb-2 text-gray-500 text-body-sm">
          {{ isEn ? 'Conversion Result' : '转换结果' }}
          <el-link type="primary" class="ml-2" @click="copy(cleanContent)">{{ isEn ? 'Copy Result' : '复制结果' }}</el-link>
        </div>
        <el-input
          v-model="cleanContent"
          :rows="10"
          type="textarea"
        />
      </div>


      <!-- desc（替换原有简短描述） -->
      <ToolDetail :title="isEn ? 'Description' : '描述'">
        <div class="text-body-sm leading-7">
          <p class="font-bold">{{ isEn ? 'How to Use' : '使用方式' }}</p>
          <p>{{ isEn ? '1) Enter HTML source or entity text above, then click “HTML to Entity” or “Entity to HTML” to convert.' : '1) 在上方输入 HTML 源码或实体文本；点击“HTML转实体/实体转HTML”进行转换。' }}</p>
          <p>{{ isEn ? '2) Click “Fill HTML Example” or “Fill Entity Example” to try it quickly.' : '2) 可点击“填充HTML示例/填充实体示例”快速体验。' }}</p>
          <br>
          <p class="font-bold">{{ isEn ? 'Common Character Mappings' : '常见字符映射' }}</p>
          <ul class="list-disc ml-5">
            <li><code>&lt;</code> → <code>&amp;lt;</code></li>
            <li><code>&gt;</code> → <code>&amp;gt;</code></li>
            <li><code>&amp;</code> → <code>&amp;amp;</code></li>
            <li><code>"</code> → <code>&amp;quot;</code></li>
            <li><code>'</code> → <code>&amp;#39;</code></li>
          </ul>
        </div>
      </ToolDetail>
  </div>
</template>

<style scoped>

</style>