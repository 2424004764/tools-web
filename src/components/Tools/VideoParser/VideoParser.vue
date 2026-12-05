<script setup lang="ts">
import { ref, computed } from 'vue'
import { useLocale } from '@/i18n'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { ElMessage } from 'element-plus'

const { isEn } = useLocale()

const videoUrl = ref('')

// 仅线路二可用，其余线路已失效
const parseApi = 'https://jx.m3u8.tv/jiexi/?url='

const isValidUrl = computed(() => {
  return videoUrl.value.trim().length > 0
})

const handleParse = () => {
  const url = videoUrl.value.trim()
  if (!url) {
    ElMessage.warning(isEn.value ? 'Please enter a video URL' : '请输入视频地址')
    return
  }
  if (!url.startsWith('http')) {
    ElMessage.warning(isEn.value ? 'Please enter a valid video URL starting with http:// or https://' : '请输入有效的视频地址（以http://或https://开头）')
    return
  }
  window.open(parseApi + encodeURIComponent(url), '_blank', 'noopener,noreferrer')
}

const handleClear = () => {
  videoUrl.value = ''
}

const videoSites = computed(() => [
  { name: isEn.value ? 'Tencent Video' : '腾讯视频', url: 'https://v.qq.com', color: 'bg-orange-500 hover:bg-orange-600' },
  { name: isEn.value ? 'iQIYI' : '爱奇艺', url: 'https://www.iqiyi.com', color: 'bg-green-500 hover:bg-green-600' },
  { name: isEn.value ? 'Youku' : '优酷', url: 'https://www.youku.com', color: 'bg-blue-500 hover:bg-blue-600' },
  { name: isEn.value ? 'Mango TV' : '芒果TV', url: 'https://www.mgtv.com', color: 'bg-yellow-500 hover:bg-yellow-600' },
  { name: isEn.value ? 'Bilibili' : 'B站', url: 'https://www.bilibili.com', color: 'bg-pink-500 hover:bg-pink-600' },
  { name: isEn.value ? 'Sohu Video' : '搜狐视频', url: 'https://tv.sohu.com', color: 'bg-orange-600 hover:bg-orange-700' },
  { name: 'PPTV', url: 'https://www.pptv.com', color: 'bg-red-500 hover:bg-red-600' },
])
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'VIP Video Parser' : 'VIP视频解析'"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white">
      <!-- 常用视频网站快捷入口 -->
      <div class="mb-4">
        <p class="text-body-sm text-gray-500 mb-2">{{ isEn ? 'Quick jump to video sites:' : '快速跳转到视频网站：' }}</p>
        <div class="flex flex-wrap gap-2">
          <a
            v-for="site in videoSites"
            :key="site.url"
            :href="site.url"
            target="_blank"
            rel="noopener noreferrer"
            class="px-3 py-1.5 text-white text-body-sm rounded-lg transition-colors duration-200"
            :class="site.color"
          >
            {{ site.name }}
          </a>
        </div>
      </div>

      <!-- 输入区域 -->
      <div class="mb-4">
        <el-input
          v-model="videoUrl"
          size="large"
          :placeholder="isEn ? 'Paste video URL, e.g. https://v.qq.com/x/cover/...' : '请粘贴视频播放地址，如：https://v.qq.com/x/cover/...'"
          clearable
          @keyup.enter="handleParse"
        >
          <template #prepend>{{ isEn ? 'Video URL' : '视频地址' }}</template>
        </el-input>
      </div>

      <!-- 操作按钮 -->
      <div class="flex gap-3 mb-4">
        <el-button
          type="primary"
          size="large"
          :disabled="!isValidUrl"
          @click="handleParse"
        >
          {{ isEn ? 'Parse Video' : '开始解析' }}
        </el-button>
        <el-button
          size="large"
          @click="handleClear"
        >
          {{ isEn ? 'Clear' : '清空' }}
        </el-button>
      </div>

      <!-- 默认提示 -->
      <div class="flex flex-col items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl p-4 md:p-8">
        <svg class="w-20 h-20 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path>
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
        </svg>
        <p class="text-gray-500 text-body-lg">{{ isEn ? 'Paste a video URL and click Parse Video to open playback in a new tab' : '粘贴视频地址后点击"开始解析"，将跳转新标签页播放' }}</p>
      </div>
    </div>

    <!-- 使用说明 -->
    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <div class="space-y-3">
        <el-text tag="div" class="block">
          <span class="font-semibold text-gray-700">{{ isEn ? '1. Get video URL: ' : '1. 获取视频地址：' }}</span>
          {{ isEn ? 'Open Tencent Video, iQIYI, Youku, or another video platform, navigate to the video page, and copy the URL from the address bar.' : '打开腾讯视频、爱奇艺、优酷等视频平台，找到想观看的视频页面，复制浏览器地址栏中的链接。' }}
        </el-text>
        <el-text tag="div" class="block">
          <span class="font-semibold text-gray-700">{{ isEn ? '2. Parse & watch: ' : '2. 解析观看：' }}</span>
          {{ isEn ? 'Paste the copied link into the input box above and click Parse Video to open the parsed player in a new tab.' : '将复制的视频链接粘贴到上方输入框中，点击"开始解析"按钮，会在新标签页中打开解析播放页面，即可免费观看VIP内容。' }}
        </el-text>
        <el-text tag="div" class="block">
          <span class="font-semibold text-gray-700">{{ isEn ? '3. Supported platforms: ' : '3. 支持平台：' }}</span>
          {{ isEn ? 'Tencent Video, iQIYI, Youku, Mango TV, PPTV, Sohu Video, and other major platforms.' : '腾讯视频、爱奇艺、优酷、芒果TV、PPTV、搜狐视频等主流视频平台。' }}
        </el-text>
        <el-text tag="div" class="block text-orange-500">
          <span class="font-semibold">{{ isEn ? 'Disclaimer: ' : '温馨提示：' }}</span>
          {{ isEn ? 'This tool is for learning and personal reference only. Parsing is provided by third-party services; do not use for commercial purposes.' : '本工具仅供学习交流使用，解析服务由第三方提供，请勿用于商业用途。' }}
        </el-text>
      </div>
    </ToolDetail>

    <!-- 常见问题 -->
    <ToolDetail :title="isEn ? 'FAQ' : '常见问题'">
      <div class="space-y-3">
        <el-text tag="div" class="block">
          <span class="font-semibold text-gray-700">{{ isEn ? 'Q: What if parsing fails?' : 'Q: 解析失败怎么办？' }}</span>
          <br>{{ isEn ? 'A: Some videos may fail due to copyright restrictions or third-party API updates. Please try another video or try again later.' : 'A: 部分视频可能因为版权或解析接口更新导致无法解析，请尝试其他视频或稍后再试。' }}
        </el-text>
        <el-text tag="div" class="block">
          <span class="font-semibold text-gray-700">{{ isEn ? 'Q: Why are there ads?' : 'Q: 有广告怎么办？' }}</span>
          <br>{{ isEn ? 'A: The parser is a free third-party service and may display ads. Please wait or close the ad popup.' : 'A: 解析接口为第三方免费服务，可能会有广告，请耐心等待或关闭广告弹窗。' }}
        </el-text>
        <el-text tag="div" class="block">
          <span class="font-semibold text-gray-700">{{ isEn ? 'Q: Does it work on mobile?' : 'Q: 手机上能用吗？' }}</span>
          <br>{{ isEn ? 'A: Yes, this tool works on both desktop and mobile devices.' : 'A: 可以的，本工具完美支持PC端和移动端使用。' }}
        </el-text>
      </div>
    </ToolDetail>
  </div>
</template>

<style scoped>
:deep(.el-input-group__prepend) {
  background-color: #f5f7fa;
  font-weight: 500;
}
</style>
