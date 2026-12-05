<script setup lang="ts">
import { reactive,ref,onMounted } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import figlet from 'figlet';
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const info = reactive({
  title: "ASCII字形生成器",
})
figlet.defaults({ fontPath: '//unpkg.com/figlet@1.6.0/fonts' });

const content = ref('Tools-Web')
const contentRes = ref('')
const fontStyle = ref('Big')
const loading = ref(false)
const maxWidth = ref(120)
const options = ref([
  {
    value: 'Alpha',
    label: 'Alpha',
  },
  {
    value: 'Avatar',
    label: 'Avatar',
  },
  {
    value: 'Banner',
    label: 'Banner',
  },
  {
    value: 'Banner3-D',
    label: 'Banner3-D',
  },
  {
    value: 'Basic',
    label: 'Basic',
  },
  {
    value: 'Bear',
    label: 'Bear',
  },
  {
    value: 'Big Money-ne',
    label: 'Big Money-ne',
  },
  {
    value: 'Big',
    label: 'Big',
  },
  {
    value: 'Block',
    label: 'Block',
  },
  {
    value: 'Epic',
    label: 'Epic',
  },
  {
    value: 'Ghost',
    label: 'Ghost',
  },
  {
    value: 'Knob',
    label: 'Knob',
  },
  {
    value: 'Linux',
    label: 'Linux',
  },
  {
    value: 'Mini',
    label: 'Mini',
  },
  {
    value: 'Mirror',
    label: 'Mirror',
  },
  {
    value: 'Peaks',
    label: 'Peaks',
  },
  {
    value: 'Slant',
    label: 'Slant',
  },
  {
    value: 'Small',
    label: 'Small',
  },
  {
    value: 'Stellar',
    label: 'Stellar',
  },
  {
    value: 'Thin',
    label: 'Thin',
  },
  {
    value: 'Wow',
    label: 'Wow',
  },
])

const gen = () => {
  loading.value = true
  figlet(content.value, 
  {
    font: fontStyle.value,
    width: maxWidth.value,
    horizontalLayout: "default",
    verticalLayout: "default",
    whitespaceBreak: true,
  }, 
  function (err, data) {
    loading.value = false
    if (err) {
      console.log(';----', err)
      return;
    }
    contentRes.value = data
  })
}

//清空输入框
const clear = () => {
  content.value = ''
  contentRes.value = ''
}

onMounted(() => {
  gen()
})

</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white ">
      <div class="mb-6">
        <el-input v-model="content" :rows="4" type="textarea" :placeholder="isEn ? 'Enter text to generate ASCII art' : '请输入内容'"></el-input>
        <div class="mt-3 flex items-center">
          <div class="flex items-center mr-3 w-48">
            <div class="w-10">
              <el-text class="">{{ isEn ? 'Font' : '风格' }}</el-text>
            </div>
            <el-select
              v-model="fontStyle"
              size="default"
              class="ml-2"
              @change="gen"
            >
              <el-option
                v-for="item in options"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </div>
          
          <div class="flex items-center mr-3 w-48">
            <div class="w-14">
              <el-text class="">{{ isEn ? 'Max Width' : '最大宽度' }}</el-text>
            </div>
            <el-input-number
              v-model="maxWidth"
              :min="1"
              :max="1000"
              size="default"
              class="ml-2 flex-1"
              @change="gen"
            />
          </div>
          
          <el-button type="primary" @click="gen()" :loading="loading">{{ isEn ? 'Generate' : '生成' }}</el-button>
          <el-button type="primary" @click="copy(contentRes)">{{ isEn ? 'Copy Result' : '复制结果' }}</el-button>
          <el-button type="primary" @click="clear">{{ isEn ? 'Clear' : '清除' }}</el-button>
        </div>
      </div>

      <div>
        <div v-if="loading" class="flex justify-center items-center py-8">
          <el-icon class="is-loading mr-2"><Loading /></el-icon>
          <span>{{ isEn ? 'Generating ASCII art...' : '正在生成ASCII字形...' }}</span>
        </div>
        <pre v-else tabindex="0"><code>{{ contentRes }}</code></pre>
      </div>

    </div>
  
    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        {{ isEn ? 'An easy-to-use ASCII art generator. Enter letters to generate stylized ASCII text with multiple font styles and customizable max width (Chinese characters are not supported yet).' : '好用的ASCII字形生成器，输入框中输入需要生成的字母；提供多种风格选择，可设置输出最大宽度，暂不支持中文' }}
      </el-text> 
    </ToolDetail>
  
  </div>
</template>

<style scoped>

</style>