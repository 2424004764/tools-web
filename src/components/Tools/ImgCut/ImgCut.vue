<script setup lang="ts">
import { onMounted, onUnmounted, nextTick, reactive, ref,computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { UploadProps,UploadRawFile,genFileId, ElMessage } from 'element-plus'
import Download from '~icons/ep/download'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import JSZip from 'jszip'
import { fetchMyGenerationRecordImage } from '@/api/me'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: "图片切割",
})

const ROW_NUM_KEY = 'imgcut_rowNum'
const COLUMN_NUM_KEY = 'imgcut_columnNum'
const LEGACY_LINE_NUM_KEY = 'imgcut_lineNum'

const fileList = ref()
const rowNum = ref(3)
const columnNum = ref(3)
const image = ref({} as any)
const cutImg = ref([] as string[])
const dataFileRef = ref()
const splitMode = ref<'grid' | 'horizontal' | 'vertical'>('grid')

//上传
// 返回 Promise，在 <img> onload 后才 resolve，让 await 调用方能准确知道「图真的渲染好了」
// —— 这样跳转带 URL 自动加载时，loading 蒙层可以卡到图片就绪再消失，不闪屏
const updateDataFile = (params): Promise<void> => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onerror = () => reject(reader.error || new Error('FileReader 失败'))
  reader.onload = () => {
    const imageTmp = new Image()
    imageTmp.onload = () => {
      image.value = imageTmp
      cut()
      resolve()
    }
    imageTmp.onerror = () => reject(new Error('图片解码失败'))
    imageTmp.src = reader.result as string
  }
  reader.readAsDataURL(params.file)
})

//当超出限制时，执行的钩子函数
//这里覆盖前一个文件
const handleExceed: UploadProps['onExceed'] = (files) => {
  dataFileRef.value!.clearFiles()
  const file = files[0] as UploadRawFile
  file.uid = genFileId()
  dataFileRef.value!.handleStart(file)
  dataFileRef.value!.submit()
}

//切割
const cut = () => {
  if (!image.value.src) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const img = image.value;

  const results = [] as string[];

  for (let r = 0; r < rowNum.value; r++) {
      const y = Math.floor(r * img.naturalHeight / rowNum.value);
      const nextY = Math.floor((r + 1) * img.naturalHeight / rowNum.value);
      const hpiece = nextY - y;
      for (let c = 0; c < columnNum.value; c++) {
          const x = Math.floor(c * img.naturalWidth / columnNum.value);
          const nextX = Math.floor((c + 1) * img.naturalWidth / columnNum.value);
          const wpiece = nextX - x;
          canvas.width = wpiece;
          canvas.height = hpiece;
          // canvas 在循环里复用，drawImage 是合成不是覆盖：
          // 透明底 PNG 若不清掉上一块，透明区会透出更早画的块，看起来像图片叠加
          ctx?.clearRect(0, 0, wpiece, hpiece);
          ctx?.drawImage(
              img,
              x,
              y,
              wpiece,
              hpiece,
              0,
              0,
              wpiece,
              hpiece
          );
          results.push(canvas.toDataURL());
      }
  }
  cutImg.value = results;
  splitMode.value = 'grid';
}

//水平拆分 - 上下两半（横向切割，从中间分割）
const splitHorizontal = () => {
  if (!image.value.src) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const img = image.value;

  const wpiece = img.naturalWidth;
  const hpiece = Math.floor(img.naturalHeight / 2);
  const results = [] as string[];

  canvas.width = wpiece;
  canvas.height = hpiece;

  // 上半部分
  ctx?.drawImage(img, 0, 0, wpiece, hpiece, 0, 0, wpiece, hpiece);
  results.push(canvas.toDataURL());

  // 清掉上半部分再画下半，避免透明区透出上一块
  ctx?.clearRect(0, 0, wpiece, hpiece);
  // 下半部分
  ctx?.drawImage(img, 0, hpiece, wpiece, hpiece, 0, 0, wpiece, hpiece);
  results.push(canvas.toDataURL());

  cutImg.value = results;
  splitMode.value = 'horizontal';
}

//垂直拆分 - 左右两半（竖向切割，从中间分割）
const splitVertical = () => {
  if (!image.value.src) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const img = image.value;

  const wpiece = Math.floor(img.naturalWidth / 2);
  const hpiece = img.naturalHeight;
  const results = [] as string[];

  canvas.width = wpiece;
  canvas.height = hpiece;

  // 左半部分
  ctx?.drawImage(img, 0, 0, wpiece, hpiece, 0, 0, wpiece, hpiece);
  results.push(canvas.toDataURL());

  // 清掉左半部分再画右半，避免透明区透出上一块
  ctx?.clearRect(0, 0, wpiece, hpiece);
  // 右半部分
  ctx?.drawImage(img, wpiece, 0, wpiece, hpiece, 0, 0, wpiece, hpiece);
  results.push(canvas.toDataURL());

  cutImg.value = results;
  splitMode.value = 'vertical';
}

//计算切割样式（仅控制网格，不再设置固定宽度）
const cutImgStyle = computed(() => {
  if (splitMode.value === 'horizontal') {
    // 水平拆分（上下两半）：2 行 1 列
    return 'grid-template-rows: repeat(2, 1fr); grid-template-columns: 1fr;';
  }
  if (splitMode.value === 'vertical') {
    // 垂直拆分（左右两半）：1 行 2 列
    return 'grid-template-rows: 1fr; grid-template-columns: repeat(2, 1fr);';
  }
  return `grid-template-rows: repeat(${rowNum.value}, 1fr); grid-template-columns: repeat(${columnNum.value}, 1fr);`;
})

//下载单个图片
const downloadSingle = (src: string, index: number) => {
  const link = document.createElement('a');
  link.href = src;
  link.download = `cut_${index + 1}.png`;
  link.click();
}

//下载所有图片
const downloadAll = async () => {
  if (cutImg.value.length === 0) return;

  const zip = new JSZip();
  const folder = zip.folder('cut_images');

  // 如果文件夹创建失败，直接返回
  if (!folder) return;

  // 将所有 base64 图片添加到 zip
  cutImg.value.forEach((src, index) => {
    // 移除 data:image/png;base64, 前缀
    const base64Data = src.split(',')[1];
    folder.file(`cut_${index + 1}.png`, base64Data, { base64: true });
  });

  // 生成 zip 文件并下载
  const content = await zip.generateAsync({ type: 'blob' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(content);
  link.download = 'cut_images.zip';
  link.click();
  URL.revokeObjectURL(link.href);
}

watch([rowNum, columnNum], () => {
  if (image.value.src && splitMode.value === 'grid') cut()
})

watch(rowNum, (val) => {
  try {
    localStorage.setItem(ROW_NUM_KEY, String(val))
  } catch (e) {
    // localStorage 不可用时静默忽略
  }
})

watch(columnNum, (val) => {
  try {
    localStorage.setItem(COLUMN_NUM_KEY, String(val))
  } catch (e) {
    // localStorage 不可用时静默忽略
  }
})


// ============ 从 URL query 自动加载源图（由 AI 图片编辑工具跳转过来） ============
// 第三方图床通常没有 CORS 头，前端直接 fetch 会失败。
// 统一走后端 /api/image-proxy 代理拿 blob：浏览器视角下响应来自同源，没有跨域问题，
// canvas drawImage 也能正常拿到像素数据。后端代理内部做了白名单 + SSRF 防护。
const route = useRoute()
const isLoadingFromUrl = ref(false)

// 加载源图时的自转 spinner —— 用 requestAnimationFrame 直接改 transform，
// 避开 CSS 动画 / prefers-reduced-motion / scoped keyframes 注入失败等问题。
const urlLoadingSpinnerRef = ref<HTMLDivElement | null>(null)
let urlSpinnerRafId = 0
let urlSpinnerAngle = 0
const startUrlSpinner = () => {
  if (!urlLoadingSpinnerRef.value || urlSpinnerRafId) return
  const tick = () => {
    urlSpinnerAngle = (urlSpinnerAngle + 6) % 360
    if (urlLoadingSpinnerRef.value) {
      urlLoadingSpinnerRef.value.style.transform = `rotate(${urlSpinnerAngle}deg)`
    }
    urlSpinnerRafId = requestAnimationFrame(tick)
  }
  tick()
}
const stopUrlSpinner = () => {
  if (urlSpinnerRafId) {
    cancelAnimationFrame(urlSpinnerRafId)
    urlSpinnerRafId = 0
  }
}
watch(isLoadingFromUrl, async (val) => {
  if (val) {
    // 等到 v-if 真的把 spinner div 渲染出来再启动 rAF
    await nextTick()
    startUrlSpinner()
  } else {
    stopUrlSpinner()
  }
})

const loadFromUrl = async () => {
  const url = typeof route.query.url === 'string' ? route.query.url : ''
  const recordId = typeof route.query.recordId === 'string' ? route.query.recordId : ''
  if (!url && !recordId) return

  isLoadingFromUrl.value = true
  try {
    // 优先用 recordId 走「生成记录图片代理」：同源、不受第三方图床 CORS 限制，
    // 且后端能把 data: base64 图也解出来（image-proxy 只认 http/https，data: 图
    // 从 AI 图片编辑跳过来时只能靠这条路）。
    if (recordId) {
      const { blob } = await fetchMyGenerationRecordImage(recordId)
      const file = new File([blob], 'imgcut-source.png', { type: blob.type || 'image/png' })
      // 复用 el-upload 的 http-request 流程：FileReader → Image onload → cut()
      await updateDataFile({ file })
      ElMessage.success(isEn.value ? 'Source image loaded. Adjust rows/columns to split.' : '已加载源图，可调整行/列数开始切割')
      return
    }

    // 无 recordId（极少见的历史/外链场景）：退回通用图片代理
    const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(url)}`
    const resp = await fetch(proxyUrl)
    if (!resp.ok) {
      const text = await resp.text().catch(() => '')
      throw new Error(`HTTP ${resp.status}${text ? `: ${text}` : ''}`)
    }
    const blob = await resp.blob()
    // 优先用上游 Content-Type 给个合理后缀名
    const contentType = resp.headers.get('Content-Type') || 'image/png'
    const ext = contentType.includes('jpeg') || contentType.includes('jpg')
      ? 'jpg'
      : contentType.includes('webp')
        ? 'webp'
        : contentType.includes('gif')
          ? 'gif'
          : 'png'
    const filename = `imgcut-source.${ext}`
    const file = new File([blob], filename, { type: contentType })
    await updateDataFile({ file })
    ElMessage.success(isEn.value ? 'Source image loaded. Adjust rows/columns to split.' : '已加载源图，可调整行/列数开始切割')
  } catch (err) {
    console.error('[imgcut] loadFromUrl failed', err)
    ElMessage.error((isEn.value ? 'Failed to load source image: ' : '加载源图失败：') + ((err as Error)?.message || (isEn.value ? 'Unknown error' : '未知错误')))
  } finally {
    isLoadingFromUrl.value = false
  }
}

onMounted(() => {
  try {
    const readSavedCount = (key: string) => {
      const saved = localStorage.getItem(key)
      if (saved === null) return null
      const parsed = Number(saved)
      return Number.isInteger(parsed) && parsed >= 1 && parsed <= 10 ? parsed : null
    }
    const legacyCount = readSavedCount(LEGACY_LINE_NUM_KEY)
    rowNum.value = readSavedCount(ROW_NUM_KEY) ?? legacyCount ?? 3
    columnNum.value = readSavedCount(COLUMN_NUM_KEY) ?? legacyCount ?? 3
  } catch (e) {
    // localStorage 不可用时静默忽略
  }
  // 如果是从 AI 图片编辑跳转过来的（带 url 参数），自动加载源图
  loadFromUrl()
})

// 卸载时停掉 spinner rAF，避免内存泄漏
onUnmounted(() => {
  stopUrlSpinner()
})
</script>

<template>
  <div class="imgcut-page flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white dark:bg-surface-0">
      <el-upload
        v-model:file-list="fileList"
        class="dataFileRef flex flex-col md:flex-row gap-2 md:gap-3 w-full"
        ref="dataFileRef"
        accept="image/*"
        :http-request="updateDataFile"
        :on-exceed="handleExceed"
        :limit="1"
      >
        <el-button type="primary">{{ isEn ? 'Upload Image to Split' : '请上传需要切割的图片' }}</el-button>
        <span v-if="isLoadingFromUrl" class="self-center text-caption text-gray-500 flex items-center gap-1.5">
          <svg class="w-3.5 h-3.5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 12a8 8 0 018-8M20 12a8 8 0 01-8 8" />
          </svg>
          {{ isEn ? 'Loading source image…' : '正在加载源图…' }}
        </span>
      </el-upload>
      <div class="mt-3 flex flex-wrap items-center gap-3">
        <div class="flex items-center gap-2">
          <el-text>{{ isEn ? 'Rows' : '行数' }}</el-text>
          <el-input-number v-model="rowNum" :min="1" :max="10" />
        </div>
        <div class="flex items-center gap-2">
          <el-text>{{ isEn ? 'Columns' : '列数' }}</el-text>
          <el-input-number v-model="columnNum" :min="1" :max="10" />
        </div>
        <el-button type="success" :disabled="!image.src" @click="splitHorizontal">
          {{ isEn ? 'Split Horizontally' : '水平拆分' }}
        </el-button>
        <el-button type="warning" :disabled="!image.src" @click="splitVertical">
          {{ isEn ? 'Split Vertically' : '垂直拆分' }}
        </el-button>
      </div>


      <!-- 包裹图片预览区域，加载源图时整块覆盖半透明蒙层 + spinner，
           同时兼容「空状态」和「已有图被替换」两种情况 -->
      <div class="relative">
        <div class="mt-3 min-h-md bg-gray-100 p-3 mb-3 flex flex-col md:flex-row gap-4 items-start" v-if="image.src">
          <!-- 预览 -->
          <div class="w-full md:w-1/2">
            <div class="flex justify-between items-center mb-2">
              <el-text>{{ isEn ? 'Preview: (Click image to enlarge)' : '预览: (点击图片查看大图)' }}</el-text>
              <el-button type="primary" size="small" @click="downloadAll" :disabled="cutImg.length === 0">
                <el-icon class="mr-1"><Download /></el-icon>
                {{ isEn ? 'Download All' : '下载所有' }}
              </el-button>
            </div>
            <div :style="cutImgStyle" class="grid gap-2 w-full items-stretch justify-items-center">
              <div v-for="(src,index) in cutImg" :key="index" class="relative min-w-0 w-full flex items-center justify-center overflow-hidden rounded-md bg-white">
                <el-image
                  :src="src"
                  :alt="isEn ? `Slice ${index + 1}` : `切片 ${index + 1}`"
                  :preview-src-list="cutImg"
                  :initial-index="index"
                  preview-teleported
                  fit="contain"
                  class="imgcut-preview-img max-w-full max-h-[320px] cursor-zoom-in hover:opacity-80 transition-opacity"
                />
                <el-button
                  class="!absolute right-2 top-2 z-10"
                  circle
                  size="small"
                  :title="isEn ? 'Download this slice' : '下载此切片'"
                  :aria-label="isEn ? 'Download this slice' : '下载此切片'"
                  @click.stop="downloadSingle(src, index)"
                >
                  <el-icon><Download /></el-icon>
                </el-button>
              </div>
            </div>
          </div>

          <!-- 原图 -->
          <div class="w-full md:w-1/2">
            <el-text>{{ isEn ? 'Original: ' : '原图: ' }}</el-text>
            <div class="w-full">
              <img :src="image.src" :alt="isEn ? 'Original' : '原图'" v-if="image.src" class="max-w-full max-h-[480px] h-auto block rounded-md bg-white"/>
            </div>
          </div>
        </div>
        <div v-else-if="!isLoadingFromUrl">
          <el-empty :image-size="200" :description="isEn ? 'No Preview' : '无预览'"/>
        </div>

        <!-- 加载源图蒙层：覆盖整个图片区，await updateDataFile 解析（即 img.onload）后才隐藏。
             min-h-md 保证「image 还没加载出来」时空状态也有合理高度，蒙层不会塌成 0 -->
        <div
          v-if="isLoadingFromUrl"
          class="absolute inset-0 z-10 min-h-md flex flex-col items-center justify-center gap-3 rounded-lg bg-white/80 dark:bg-surface-0/80 backdrop-blur-sm"
          role="status"
          aria-live="polite"
        >
          <!-- 自转 spinner：JS rAF 驱动，绕开 prefers-reduced-motion -->
          <div ref="urlLoadingSpinnerRef" class="url-loading-spinner" aria-hidden="true"></div>
          <span class="text-body-sm text-gray-600 tracking-wider">{{ isEn ? 'Loading source image…' : '正在加载源图…' }}</span>
        </div>
      </div>
    </div>

    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        <template v-if="isEn">
          Split an image into 4-grid, 9-grid, 16-grid, or any custom rows and columns;<br>
          Also supports horizontal split (top &amp; bottom halves) and vertical split (left &amp; right halves) to quickly divide an image in half.<br>
          Ideal for social media grid posts such as Instagram, WeChat Moments, and Weibo.
        </template>
        <template v-else>
          将图片分割成四宫格、九宫格、十六宫格，支持自定义行与列；<br>
          还支持水平拆分（上下两半）与垂直拆分（左右两半），快速将图片从中间一分为二。<br>
          比如：九宫格切图广泛应用于微信朋友圈，微博等社交媒体。
        </template>
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
:deep(.el-upload-list__item){
  width: 100%;
}
:deep(.el-upload-list__item-name){
  white-space: normal;
  word-break: break-all;
  overflow-wrap: anywhere;
}

:deep(.imgcut-preview-img .el-image__inner) {
  display: block;
  max-width: 100%;
  max-height: 320px;
  width: auto;
  height: auto;
}

/* ============ URL 自动加载源图：自转 spinner ============
   旋转由 JS rAF 直接改 style.transform，不写 animation——
   避开 prefers-reduced-motion / scoped keyframes 注入失败等问题。 */
.url-loading-spinner {
  display: block;
  width: 36px;
  height: 36px;
  border: 3px solid #e0e7ff;
  border-top-color: #6366f1;
  border-radius: 50%;
  will-change: transform;
}
</style>

<style>
/* ============ 暗色适配（html.dark 由 useTheme 切换）============
   参照 Qrcode.vue 的做法：html.dark 特例放非 scoped 块，用页面根类名限作用域 */

/* el-empty 默认插画是白色系（--el-empty-fill-color-0~9 为 #fff→#d5d7de 阶梯），
   在深底上是一块亮斑；这里按表面色阶梯重映射为暗色纸箱配色 */
html.dark .imgcut-page .el-empty {
  --el-empty-fill-color-0: #30323a;
  --el-empty-fill-color-1: #2c2e35;
  --el-empty-fill-color-2: #34363f;
  --el-empty-fill-color-3: #33353e;
  --el-empty-fill-color-4: #3d3f49;
  --el-empty-fill-color-5: #3c3e48;
  --el-empty-fill-color-6: #42444e;
  --el-empty-fill-color-7: #464852;
  --el-empty-fill-color-8: #4a4c56;
  --el-empty-fill-color-9: #525461;
}

/* 加载蒙层里的 spinner：浅色版的描边在深底下偏刺眼，换暗色描边 + 亮一档的顶色 */
html.dark .imgcut-page .url-loading-spinner {
  border-color: rgb(var(--border-strong));
  border-top-color: rgb(var(--accent-400));
}
</style>