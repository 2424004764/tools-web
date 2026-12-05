<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import GenerationHistoryDialog from './GenerationHistoryDialog.vue'
import CreationPickerDialog from './CreationPickerDialog.vue'
import UserPromptLibraryDialog from '@/components/Common/UserPromptLibraryDialog.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { autoDown } from '@/utils/file'
import { fetchToolModels, type PublicToolModel } from '@/api/tool-models'
import { fetchMyGenerationRecordImage } from '@/api/me'
import type { AiCreationImage } from '@/api/ai-creations'
import { useUserStore } from '@/store/modules/user'
import { useCachedRef } from './composables/useCachedRef'
import { useSlotVisuals, type ResultSlot } from './composables/useSlotVisuals'
import { useViewer } from './composables/useViewer'
import { useUpload, MAX_IMAGES } from './composables/useUpload'
import { useSaveToCreations } from './composables/useSaveToCreations'
import { useGenerate } from './composables/useGenerate'
import { usePromptVars } from './composables/usePromptVars'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const info = reactive({
  title: 'AI图片编辑',
  desc: 'AI智能图片编辑，支持图片生成（文生图）、图片编辑（图生图）。上传图片+输入文字描述，AI帮你一键生成新图片。',
})

// ============ 模型 / 尺寸 / 并发配置 ============
// 模型列表（从后台 tool_models 拉取）
const modelList = ref<PublicToolModel[]>([])
const modelLoaded = ref(false)
// 记住上次选择的模型（localStorage）；列表加载后若缓存项已被下架则回退默认项。
// selectedModel 存的是 model 行 id（字符串化）：后台允许同工具下重复 model_key
// （同一模型的静图 / 动图等变体各自成行），下拉框靠行 id 区分；
// 老版本缓存的是 model_key，加载后按键回退匹配
const selectedModel = useCachedRef<string>(
  'ai-image-edit:model',
  '',
  (val) => typeof val === 'string' && val.length > 0,
)
const currentModel = computed(
  () =>
    modelList.value.find((x) => String(x.id) === selectedModel.value) ||
    modelList.value.find((x) => x.model_key === selectedModel.value),
)
const currentModelCost = computed(() => currentModel.value?.credit_cost ?? 0)
// 本次生成总消耗 = 单张积分 × 并发数。
// 注意：当前只算"成功发起请求"的并发数；实际上传上游后失败的部分会按上游规则
// 退还（详见后端 generateImage 实现），但下单时按 N 张扣，前端展示按这个数提示。
const totalCost = computed(() => currentModelCost.value * selectedConcurrency.value)

// 尺寸选项（按宽高比显示；value 保留像素值发给上游 bafang.me）
const sizeOptions = [
  { value: 'auto', label: '自动（推荐）', labelEn: 'Auto (Recommended)' },
  { value: '1024x1024', label: '1:1 正方形', labelEn: '1:1 Square' },
  { value: '1024x1792', label: '9:16 竖版', labelEn: '9:16 Portrait' },
  { value: '1792x1024', label: '16:9 横版', labelEn: '16:9 Landscape' },
  { value: '2048x1024', label: '2:1 宽屏', labelEn: '2:1 Widescreen' },
]

// 并发数：1-5，默认 1。N 个变体并发请求，每张独立结果/扣费/失败重试
const concurrencyOptions = [1, 2, 3, 4, 5]

// 表单状态（直接从 localStorage 读初值，避免「默认值 → 异步赋值」的中间态）。
// selectedSize / selectedConcurrency 由 useCachedRef 初始化时已读 cache。
const selectedSize = useCachedRef<string>(
  'ai-image-edit:size',
  sizeOptions[0].value,
  (val) => sizeOptions.some((s) => s.value === val),
)
const selectedConcurrency = useCachedRef<number>(
  'ai-image-edit:concurrency',
  1,
  (val) => concurrencyOptions.includes(val),
)

// 拉取后台配置的 model 列表（key/label/cost/is_default）
const fetchModelList = async () => {
  try {
    const list = await fetchToolModels('/ai-image-edit/')
    modelList.value = list
    if (list.length > 0) {
      // 恢复优先级：上次选择（仍在列表中，先按行 id 再按老缓存的 model_key）> is_default > 第一项
      const cached =
        list.find((m) => String(m.id) === selectedModel.value) ||
        list.find((m) => m.model_key === selectedModel.value)
      const def = cached || list.find((m) => m.is_default) || list[0]
      selectedModel.value = String(def.id)
    }
  } catch (err) {
    console.warn('[ai-image-edit] fetchModelList failed', err)
  } finally {
    // 无论成功失败都标记加载完成——失败时 modelList 为空，按钮自动 disabled
    modelLoaded.value = true
  }
}

// ============ 提示词 ============
const prompt = ref('')
const promptTouched = ref(false)
// 提示词缓存 key：刷新页面后自动恢复上次输入
const PROMPT_CACHE_KEY = 'ai-image-edit:prompt'

// 提示词库弹窗 ref（从提示词库选择）
const promptLibraryRef = ref<InstanceType<typeof UserPromptLibraryDialog> | null>(null)
// 当前选中的提示词库 id（保存到「我的 AI 创作」时用作 group 复用键；未选则不传）
const selectedPromptId = ref<string | null>(null)
// 选中提示词库里的某条后，回填到输入框（强制覆盖，保持和「点开 → 选中」的语义一致）
const onPromptSelect = (payload: { id: string; title: string; content: string }) => {
  prompt.value = payload.content
  selectedPromptId.value = payload.id
  ElMessage.success(payload.title
    ? (isEn.value ? `Filled "${payload.title}"` : `已填入「${payload.title}」`)
    : (isEn.value ? 'Prompt filled' : '已填入提示词'))
}

// 清空提示词 + 移除 localStorage 缓存
const clearPrompt = () => {
  prompt.value = ''
  promptTouched.value = false
  selectedPromptId.value = null // 提示词被清空，原 prompt id 失效
  try {
    localStorage.removeItem(PROMPT_CACHE_KEY)
  } catch {
    // 静默忽略
  }
}

// 实时同步提示词到 localStorage
watch(prompt, (val) => {
  try {
    if (val && val.trim()) {
      localStorage.setItem(PROMPT_CACHE_KEY, val)
    } else {
      localStorage.removeItem(PROMPT_CACHE_KEY)
    }
  } catch {
    // 静默忽略
  }
})

// ============ 提示词模板变量 ============
// 提示词里含 {{xxx}} 占位符时，在输入框下方逐个列出填写项；
// 生成 / 保存都用替换后的最终提示词，未填齐的变量在生成入口拦截提示。
const promptVarsApi = usePromptVars(prompt, 'ai-image-edit:prompt-vars')
const promptVars = promptVarsApi.vars
const promptVarValues = promptVarsApi.values
const unfilledPromptVars = promptVarsApi.unfilledVars
const promptHighlightHtml = promptVarsApi.highlightHtml
const resolvedPrompt = computed(() => promptVarsApi.resolve(prompt.value))

// ============ 提示词高亮背板滚动同步 ============
// 有模板变量时 textarea 文字变透明，由下方背板渲染彩色替换结果。
// textarea 是真正的滚动容器，背板隐藏滚动条、被动跟随它的 scrollTop/scrollLeft。
const promptTextareaRef = ref<HTMLTextAreaElement | null>(null)
const promptHighlightRef = ref<HTMLDivElement | null>(null)
const syncHighlightScroll = () => {
  const ta = promptTextareaRef.value
  const bd = promptHighlightRef.value
  if (!ta || !bd) return
  bd.scrollTop = ta.scrollTop
  bd.scrollLeft = ta.scrollLeft
}
// 背板 v-if 重新挂载（变量从无到有）时 scrollTop 从 0 开始，补一次对齐
watch(promptVars, () => {
  void nextTick(syncHighlightScroll)
})

// ============ 用户 store / 路由 ============
// 用户 store（右上角积分 badge 用）
const userStore = useUserStore()
const router = useRouter()
const route = useRoute()

// 历史弹窗 ref
const historyRef = ref<InstanceType<typeof GenerationHistoryDialog> | null>(null)

// 从「我的创作」选择素材弹窗 ref
const creationPickerRef = ref<InstanceType<typeof CreationPickerDialog> | null>(null)

// 已加入上传区的「创作素材 id 列表」：从 uploadedFileNames 解析（handlePickCreationImage
// 生成的文件名格式是 creation-${id}.${ext}，id 是 AiCreationImage.id，number）。
// 传给 CreationPickerDialog 作初始选中态，让「第二次打开弹窗」时已选图保持 ✓。
// 用户主动从上传区移除的图，名字不再在数组里 → 自然从 preselected 里消失。
const preselectedCreationIds = computed<number[]>(() => {
  const ids: number[] = []
  for (const name of uploadedFileNames.value) {
    const m = /^creation-(\d+)(?:-[^.]+)?\.[^.]+$/.exec(name || '')
    if (m) ids.push(Number(m[1]))
  }
  return ids
})

// 选中创作素材（支持多选）→ 后端代理批量拉 blob（R2 公网图不带 CORS 头，
// 浏览器直接 fetch 会被拦）→ 转 File 批量加入上传区（当作普通参考图）。
// 上传区上限 16 张由 useUpload MAX_IMAGES 控制；超出部分 addImageFiles 内部静默丢弃并提示。
//
// 性能优化：拉 thumbnail_url 而不是 media_url。
//   - 原图（media_url）通常几 MB，多张一起拉会很慢，且后续 addImageFiles
//     内部还要同步 FileReader.readAsDataURL → <img src> 解码，多张大图解码吃 CPU。
//   - 缩略图（thumbnail_url）通常 <100KB，是原图的 1/30～1/100，
//     网络/CPU 都快一个数量级。AI 编辑时只要看清主体就够，不需要原图分辨率。
//   - 后端约定 thumbnail_url 缺失时回退 media_url（ai-creations 后端逻辑）；
//     前端先尝试 thumbnail_url，失败再回退 media_url 兜底。
const handlePickCreationImage = async (imgs: AiCreationImage[]) => {
  if (!imgs || imgs.length === 0) return

  isRefillingImage.value = true
  try {
    // 并发拉所有 blob：N 张图同时发 image-proxy 请求，比串行快 N 倍。
    // 单张失败不阻塞其它图，失败的那张单独提示。
    const tasks = imgs.map(async (img) => {
      // 优先缩略图，没有再回退原图
      const targetUrl = img.thumbnail_url || img.media_url
      try {
        const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(targetUrl)}`
        const resp = await fetch(proxyUrl)
        if (!resp.ok) {
          // 缩略图失败兜底：再试一次原图（thumbnail 可能生成失败）
          if (targetUrl !== img.media_url) {
            console.warn('[creation-pick] thumbnail failed, fallback to media', img.id, resp.status)
            const retryResp = await fetch(`/api/image-proxy?url=${encodeURIComponent(img.media_url)}`)
            if (retryResp.ok) {
              const blob = await retryResp.blob()
              return makeFileFromBlob(blob, img.id, img.filename)
            }
          }
          const text = await resp.text().catch(() => '')
          throw new Error(`HTTP ${resp.status}${text ? `: ${text}` : ''}`)
        }
        const blob = await resp.blob()
        return makeFileFromBlob(blob, img.id, img.filename)
      } catch (err) {
        console.error('[creation-pick] fetch failed', img.id, err)
        return null
      }
    })

    const files = (await Promise.all(tasks)).filter((f): f is File => f !== null)
    if (files.length > 0) {
      addImageFiles(files)
    }
    const failed = imgs.length - files.length
    if (failed > 0) {
      ElMessage.warning(isEn.value ? `Failed to load ${failed} image(s), skipped` : `有 ${failed} 张图读取失败，已跳过`)
    }
    // 处理完毕：通知弹窗关闭（弹窗保持在打开 + loading 状态直到这一行执行）
    creationPickerRef.value?.close()
  } catch (err) {
    // 出错时让弹窗恢复可交互，让用户能调整选择重试
    creationPickerRef.value?.cancelSubmitting()
    ElMessage.error((isEn.value ? 'Failed to load creation assets: ' : '读取创作素材失败：') + (err as Error)?.message)
  } finally {
    isRefillingImage.value = false
  }
}

// 从 blob + 创建 Creation File（命名沿用 creation-${id}.${ext} 让父组件 computed 能识别）
function makeFileFromBlob(blob: Blob, id: number, filename?: string): File {
  const type = blob.type || 'image/png'
  const ext = type.includes('jpeg') || type.includes('jpg')
    ? 'jpg'
    : type.includes('webp')
      ? 'webp'
      : type.includes('gif')
        ? 'gif'
        : 'png'
  const originalBase = (filename || '').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
  return new File([blob], `creation-${id}${originalBase ? `-${originalBase}` : ''}.${ext}`, { type })
}

// 响应式：< 640px 视为手机端 → 「我的历史」改走独立页面 /ai-image-edit/history
const isMobile = ref(false)
const MOBILE_BREAKPOINT = 640
const updateIsMobile = () => {
  isMobile.value = typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT
}

const openHistory = () => {
  if (isMobile.value) {
    // 新标签页打开：留在当前页，正在生成的任务不会因路由跳转被中断
    window.open(router.resolve('/ai-image-edit/history').href, '_blank', 'noopener,noreferrer')
  } else {
    historyRef.value?.open()
  }
}

// ============ 共享状态（各 composable 的输入） ============
// 用 reactive 让 slot 内部属性（status/elapsedSeconds 等）变更触发更新
const results = reactive<ResultSlot[]>([])
// 批次级 loading：仅「开始生成」的整批请求期间为 true；
// 单格重试不走它（重试之间互不阻塞），在途重试由 useGenerate 内的 retryingCount 推导
const isBatchLoading = ref(false)

// ============ 组合各功能 composable ============
const slotVisuals = useSlotVisuals()
const viewer = useViewer()
const upload = useUpload()
// 创作记录展示模型名：用显示名称（selectedModel 存的是行 id，直接存会变成数字）
const currentModelName = computed(() => currentModel.value?.model_label || selectedModel.value)
const save = useSaveToCreations({ results, prompt: resolvedPrompt, selectedPromptId, selectedModel: currentModelName })
const gen = useGenerate({
  results,
  isBatchLoading,
  prompt: resolvedPrompt,
  promptTouched,
  modelLoaded,
  modelList,
  selectedModel,
  selectedSize,
  selectedConcurrency,
  currentModelCost,
  imageFiles: upload.imageFiles,
  userStore,
  slotVisuals: {
    createPendingSlot: slotVisuals.createPendingSlot,
    startSlotTimer: slotVisuals.startSlotTimer,
    stopSlotTimer: slotVisuals.stopSlotTimer,
    stopAllSlotVisuals: slotVisuals.stopAllSlotVisuals,
  },
  clearSavedFlags: save.clearSavedFlags,
  // 生成完一张就立刻自动保存到创作（不等整批收尾；saveChecked 为 false 的图自动跳过）
  onSlotSuccess: (slot) => {
    void save.autoSaveSlot(slot)
  },
})

// 解构出模板需要的绑定名（保持与模板一致）
const {
  previewList, previewIndex, previewOpen,
  openPreview, closePreview, restoreBodyScrollLock,
} = viewer
const {
  uploadRef, imageFiles, imagePreviews, uploadedFileNames, imageIds, imageAspectStyles,
  imageGridRef, canAddMore, remainingSlots, isDragOver, isRefillingImage, spinnerRef,
  handleChange, handleExceed, handleUpload, addImageFiles, removeImage, clearAllImages,
  onDragEnter, onDragOver, onDragLeave, onUploadDrop, onSlotDragStart, onNativeFilePick,
} = upload
const {
  savedGroupIds, savedImageCount, successfulResults, autoSaveSlot,
} = save
const {
  btnRef, canGenerate, concurrencyHint, isAnyLoading, retryingCount,
  generateImage, retrySlot, retryAllFailed,
} = gen
const { formatElapsed, phaseText } = slotVisuals

const allResultsFailed = computed(() =>
  results.length > 0 && results.every((slot) => slot.status === 'failed'),
)

// 结果区网格列数：1 全宽，2+ 两列（不搞三列，避免卡片太挤；手机端一律单列）
const resultGridClass = computed(() => {
  const n = results.length
  if (n <= 1) return 'grid-cols-1'
  return 'grid-cols-1 md:grid-cols-2'
})

// ============ 单格操作按钮 ============

// 下载单张 slot 图片：优先走后端代理（绕过第三方图床 CORS）
const downloadSlot = async (slot: ResultSlot) => {
  if (!slot.url) return
  if (slot.recordId) {
    try {
      const { blob, filename } = await fetchMyGenerationRecordImage(slot.recordId)
      const url = URL.createObjectURL(blob)
      autoDown(url, filename)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      window.open(slot.url, '_blank', 'noopener,noreferrer')
    }
    return
  }
  // 无 recordId（极少见）：直接 fetch 试一下，跨域失败再降级
  fetch(slot.url)
    .then((r) => r.blob())
    .then((blob) => {
      const url = URL.createObjectURL(blob)
      autoDown(url, `ai-image-${Date.now()}.png`)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    })
    .catch(() => {
      window.open(slot.url, '_blank', 'noopener,noreferrer')
    })
}

// 在新标签页查看单张 slot
const openSlotInNewTab = (slot: ResultSlot) => {
  if (slot.url) {
    window.open(slot.url, '_blank')
  }
}

// 在新标签页打开「我的 AI 创作」页面，查看完整结果列表
// 用 vue-router 解析路径避免硬编码域名；noopener,noreferrer 是基本卫生
const openMyCreationsInNewTab = () => {
  const target = router.resolve('/my-ai-creations/').href
  window.open(target, '_blank', 'noopener,noreferrer')
}

// 把生成结果发送到上传区作为新的参考图
// 复用 onUploadDrop 中「路径 A」的逻辑：URL+recordId → 后端代理拿 blob → 构造 File → addImageFiles
// 主要用于手机端：触屏 HTML5 拖拽体验差，按钮是更直接的入口
const sendResultToUpload = async (slot: ResultSlot) => {
  if (!slot.url) return
  // 上传中 / 上传区满：避免静默失败，给用户明确反馈
  if (isBatchLoading.value) {
    ElMessage.warning(isEn.value ? 'Generating, cannot send right now' : '生成中，暂不能发送')
    return
  }
  if (!canAddMore.value) {
    ElMessage.warning(isEn.value ? `Reached limit of ${MAX_IMAGES} images. Please remove some first.` : `已达上限 ${MAX_IMAGES} 张，请先移除部分图片`)
    return
  }
  isRefillingImage.value = true
  try {
    let blob: Blob
    let filename = 'generated-result.png'
    if (slot.recordId) {
      // 走后端代理拿 blob，绕开第三方图床 CORS
      const res = await fetchMyGenerationRecordImage(slot.recordId)
      blob = res.blob
      if (res.filename) filename = res.filename
    } else {
      // 兜底：极少数无 recordId 的历史结果
      const resp = await fetch(slot.url)
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      blob = await resp.blob()
    }
    const file = new File([blob], filename, {
      type: blob.type || 'image/png',
    })
    addImageFiles([file])
    // addImageFiles 内部已经会 ElMessage.success('图片已就绪')，
    // 等待 Vue 把新缩略图渲染完，再平滑滚到上传区让用户看到结果
    await nextTick()
    // 优先滚到 dropzone 容器（覆盖上传区+缩略图网格），比单纯滚到第一个缩略图更稳
    document.querySelector('.upload-dropzone')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  } catch (err) {
    ElMessage.error((isEn.value ? 'Failed to load generated result: ' : '读取生成结果失败：') + (err as Error)?.message)
  } finally {
    isRefillingImage.value = false
  }
}

// 跳转到「图片切割」工具，把当前生成图作为源图带上
// 路径使用 vue-router 解析，避免硬编码域名；recordId 同步带上以便 ImgCut 走后端代理绕开第三方图床 CORS
const openInImgCut = (slot: ResultSlot) => {
  if (!slot.url && !slot.recordId) return
  const params = new URLSearchParams()
  // 只有「短」的 http(s) URL 才放进 query：data: base64 大图动辄几 MB，
  // 塞进链接会让 window.open 因 URL 过长而静默失败（用户看到的就是"点了没反应"）。
  // data: 图一律靠 recordId 让 ImgCut 走后端代理取（见 ImgCut loadFromUrl）。
  const isShortHttpUrl = /^https?:\/\//i.test(slot.url) && slot.url.length <= 4000
  if (isShortHttpUrl) params.set('url', slot.url)
  if (slot.recordId) params.set('recordId', slot.recordId)
  const target = router.resolve({
    path: '/imgcut/',
    query: Object.fromEntries(params.entries()),
  }).href
  window.open(target, '_blank', 'noopener,noreferrer')
}

// ============ 生命周期编排 ============

// 生成中拦截页面关闭/刷新：AI 生图要 30s~5 分钟，误关会导致请求终止且积分不返还。
// preventDefault + returnValue 让浏览器弹原生确认框（文案由浏览器决定，前端无法自定义）。
const handleBeforeUnload = (e: BeforeUnloadEvent) => {
  if (isAnyLoading.value) {
    e.preventDefault()
    e.returnValue = ''
  }
}

// ============ 生成完成浏览器通知 ============
// 场景：生成要几分钟，用户切到别的标签页等待。页面隐藏且授权过通知时，
// 批次结束弹系统通知；点击通知聚焦回本页。权限在「触发生成」的用户手势里申请。
//
// 只弹一次授权：用户点过「拒绝」后浏览器会把 permission 记成 denied（天然不再弹），
// 但「直接关掉授权框」或弹框失败（iOS 非PWA Safari 等）时 permission 仍是 default，
// 按原逻辑每次生成都会再弹一遍，非常打扰。这里用 localStorage 记住「已问过」，
// 只要申请过一次且没有 granted，之后一律不再申请；用户想恢复可去浏览器站点设置里手动允许。
const NOTIFY_ASKED_KEY = 'ai-image-edit:notify-permission-asked'

const requestNotifyPermission = async () => {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  try {
    // granted/denied 都不会再弹系统授权框，直接返回
    if (Notification.permission !== 'default') return
    let asked = false
    try {
      asked = localStorage.getItem(NOTIFY_ASKED_KEY) === '1'
    } catch {
      // localStorage 不可用（隐私模式等）时退化为只按浏览器 permission 判断
    }
    if (asked) return
    // 无论结果如何都先标记：拒绝 / 关掉弹框 / 抛异常，统统视为「问过了，不再问」
    try {
      localStorage.setItem(NOTIFY_ASKED_KEY, '1')
    } catch {
      // 静默
    }
    await Notification.requestPermission()
  } catch {
    /* 部分浏览器（iOS Safari 等）不支持，静默 */
  }
}

const notifyBatchDone = () => {
  if (typeof document === 'undefined' || !document.hidden) return
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return
  const okCount = results.filter((r) => r.status === 'success').length
  const failCount = results.filter((r) => r.status === 'failed').length
  try {
    const n = new Notification(isEn.value ? 'AI Image Generation Complete' : 'AI 图片生成完成', {
      body: failCount > 0
        ? (isEn.value ? `${okCount} succeeded, ${failCount} failed` : `成功 ${okCount} 张，失败 ${failCount} 张`)
        : (isEn.value ? `${okCount} succeeded` : `成功 ${okCount} 张`),
      tag: 'ai-image-edit-batch', // 同 tag 合并，避免并发多次通知堆叠
    })
    n.onclick = () => {
      window.focus()
      n.close()
    }
  } catch {
    /* 通知失败不影响主流程 */
  }
}

watch(isBatchLoading, (val, oldVal) => {
  // 批次从「进行中」→「结束」（整批收尾）时尝试通知
  if (oldVal && !val) notifyBatchDone()
})

// 单格重试已不走 isBatchLoading：最后一个在途重试收尾时同样尝试通知
watch(retryingCount, (val, oldVal) => {
  if (oldVal > 0 && val === 0) notifyBatchDone()
})

// 统一生成入口：按钮点击 / Ctrl+Enter 都走这里。
// 触发生成时顺手申请通知权限（必须是用户手势内调用才能弹授权框）。
const handleGenerateTrigger = () => {
  if (!canGenerate.value) {
    promptTouched.value = true
    return
  }
  // 提示词模板里有变量没填齐：拦截生成，滚动回变量填写区引导补填
  if (unfilledPromptVars.value.length > 0) {
    promptTouched.value = true
    ElMessage.warning(
      isEn.value
        ? `Please fill in prompt variables first: ${unfilledPromptVars.value.map((v) => v.label).join(', ')}`
        : `请先填写提示词模板变量：${unfilledPromptVars.value.map((v) => v.label).join('、')}`,
    )
    void nextTick(() => {
      document
        .querySelector('.prompt-vars-box')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
    return
  }
  void requestNotifyPermission()
  generateImage()
}

// ============ 输出尺寸联动推荐 ============
// 上传了参考图时，按第一张图的实际宽高比推荐尺寸选项；用户点「采用」一键切换。
// 只推荐不改选择：尺寸偏好已 localStorage 记忆，自动覆盖会打扰。
const sizeSuggestion = computed(() => {
  const first = imageAspectStyles.value[0]?.aspectRatio // 形如 "1024 / 1792"
  if (!first) return null
  const m = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(first)
  if (!m) return null
  const ratio = Number(m[1]) / Number(m[2])
  if (ratio >= 1.85) return { value: '2048x1024', label: isEn.value ? '2:1 Widescreen' : '2:1 宽屏' }
  if (ratio >= 1.35) return { value: '1792x1024', label: isEn.value ? '16:9 Landscape' : '16:9 横版' }
  if (ratio <= 0.55) return { value: '1024x1792', label: isEn.value ? '9:16 Portrait' : '9:16 竖版' }
  if (ratio >= 0.8 && ratio <= 1.25) return { value: '1024x1024', label: isEn.value ? '1:1 Square' : '1:1 正方形' }
  return null
})

const applySizeSuggestion = () => {
  if (sizeSuggestion.value) selectedSize.value = sizeSuggestion.value.value
}

onMounted(() => {
  updateIsMobile()
  window.addEventListener('resize', updateIsMobile)
  window.addEventListener('beforeunload', handleBeforeUnload)
  fetchModelList()
  // URL 带 prompt 参数时优先用它（从 AI 提示词工具跳转过来）
  const urlPrompt = route.query.prompt
  if (typeof urlPrompt === 'string' && urlPrompt.trim()) {
    prompt.value = urlPrompt
    return
  }
  // 恢复上次提交的提示词
  try {
    const cached = localStorage.getItem(PROMPT_CACHE_KEY)
    if (cached) prompt.value = cached
  } catch {
    // localStorage 不可用（隐私模式等），静默忽略
  }
})

onUnmounted(() => {
  window.removeEventListener('resize', updateIsMobile)
  window.removeEventListener('beforeunload', handleBeforeUnload)
  slotVisuals.stopAllSlotVisuals()
  gen.stopBtnAnim()
  // 兜底：预览开着时直接离开页面（路由切换），viewer 随组件卸载不会恢复 body 滚动锁
  restoreBodyScrollLock()
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title">
        <template #right>
          <button
            v-if="userStore.getLoginStatus"
            type="button"
            class="px-3 py-1.5 text-sm rounded-lg border border-accent-300 text-accent-700 hover:bg-accent-50 transition-colors flex items-center gap-1.5"
            @click="openHistory"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {{ isEn ? 'My History' : '我的历史' }}
          </button>
        </template>
      </DetailHeader>

    <div class="p-4 rounded-2xl bg-white">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <!-- 左侧：输入区 -->
        <div class="space-y-6">
          <!-- 图片上传 -->
          <div>
            <label class="block text-body-sm font-medium text-gray-700 mb-2 flex items-center justify-between">
              <span class="flex items-center gap-2">
                {{ isEn ? 'Upload Images (Optional)' : '上传图片（可选）' }}
                <button
                  type="button"
                  @click="creationPickerRef?.open()"
                  class="text-xs font-normal px-2 py-0.5 rounded-full border border-accent-300 text-accent-700 hover:bg-accent-50 transition-colors"
                  :title="isEn ? 'Pick existing generated images from My AI Creations as reference' : '从「我的 AI 创作」里选择已有的生成图作为参考图'"
                >{{ isEn ? 'Pick from Creations' : '从创作结果选择素材' }}</button>
              </span>
              <span v-if="imageFiles.length > 0" class="text-caption text-gray-500 tabular-nums">
                {{ isEn ? `Selected ${imageFiles.length} / ${MAX_IMAGES}` : `已选 ${imageFiles.length} / ${MAX_IMAGES}` }}
              </span>
            </label>
            <div
              class="upload-dropzone"
              :class="{ 'is-dragover': isDragOver }"
              @dragenter.prevent="onDragEnter"
              @dragover.prevent="onDragOver"
              @dragleave.prevent="onDragLeave"
              @drop.capture="onUploadDrop"
            >
              <el-upload
                ref="uploadRef"
                class="w-full"
                drag
                :auto-upload="false"
                :multiple="true"
                :limit="MAX_IMAGES"
                :on-change="handleChange"
                :on-exceed="handleExceed"
                :http-request="handleUpload"
                :show-file-list="false"
                accept="image/*"
              >
                <!-- 空状态：上传提示 -->
                <div
                  v-if="imageFiles.length === 0"
                  class="relative flex flex-col items-center justify-center py-3"
                >
                  <!-- 原生 input 透明铺满整个区域：手指/鼠标直接点到 input 本身，
                       不依赖 el-upload 对隐藏 input 的 JS 合成 click（部分手机 WebView
                       会静默忽略合成 click，表现为点了不弹选图窗）。@click.stop 阻止
                       冒泡到 el-upload 触发器，避免二次调用弹两个窗 -->
                  <input
                    type="file"
                    class="native-file-input"
                    accept="image/*"
                    multiple
                    @change="onNativeFilePick"
                    @click.stop
                  />
                  <svg class="w-8 h-8 text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span class="text-body-sm text-gray-500">{{ isEn ? 'Drag images here, click to upload, or paste with Ctrl+V' : '拖拽图片、点击上传 或 Ctrl+V 粘贴' }}</span>
                  <span class="text-caption text-gray-400 mt-0.5">{{ isEn ? `Supports PNG / JPEG / WebP / GIF · Up to ${MAX_IMAGES} images` : `支持 PNG / JPEG / WebP / GIF · 最多 ${MAX_IMAGES} 张` }}</span>
                  <span v-if="isDragOver" class="text-caption text-blue-500 mt-1">{{ isEn ? 'Drop to add' : '松手即可添加' }}</span>
                </div>
                <!-- 有图状态：缩略图网格 + 末尾「继续添加」位 -->
                <div v-else class="upload-grid-wrapper">
                  <div
                    ref="imageGridRef"
                    class="upload-grid"
                    :class="{ 'is-single': imageFiles.length === 1 }"
                  >
                    <div
                      v-for="(preview, idx) in imagePreviews"
                      :key="imageIds[idx]"
                      class="upload-thumb"
                      :class="{ 'is-single-thumb': imageFiles.length === 1 }"
                      :style="imageAspectStyles[idx]
                        ? {
                            aspectRatio: imageAspectStyles[idx].aspectRatio,
                            gridColumn: `span ${imageAspectStyles[idx].gridColumnSpan}`,
                          }
                        : { aspectRatio: '4 / 3' }"
                      @click.stop
                    >
                      <el-image
                        :src="preview"
                        fit="cover"
                        class="upload-thumb-img"
                        :alt="isEn ? 'Upload preview' : '上传预览'"
                        @click="openPreview(preview, imagePreviews, idx)"
                      />
                      <button
                        type="button"
                        @click.stop="removeImage(idx)"
                        class="upload-thumb-remove"
                        :title="`${isEn ? 'Remove' : '移除'} ${uploadedFileNames[idx] || ''}`"
                        :aria-label="isEn ? 'Remove image' : '移除图片'"
                      >
                        <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                      <span class="upload-thumb-name">{{ uploadedFileNames[idx] }}</span>
                    </div>
                    <!-- 末尾「继续添加」占位（生成中也可继续添加图片） -->
                    <div v-if="canAddMore" class="upload-add-tile relative" :title="isEn ? `${remainingSlots} more allowed` : `还可添加 ${remainingSlots} 张`">
                      <input
                        type="file"
                        class="native-file-input"
                        accept="image/*"
                        multiple
                        @change="onNativeFilePick"
                        @click.stop
                      />
                      <svg class="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 4v16m8-8H4" />
                      </svg>
                      <span class="text-caption text-gray-400 mt-0.5">{{ isEn ? `+${remainingSlots} left` : `还可添加 ${remainingSlots} 张` }}</span>
                    </div>
                  </div>
                  <p class="text-caption text-gray-400 mt-2 text-center">
                    {{ isEn ? 'Click to zoom · Click ✕ to remove · Drag to reorder · Drop or Ctrl+V to add more' : '点击缩略图放大 · 点击 ✕ 移除单张 · 拖拽缩略图调整顺序 · 拖拽新图 或 Ctrl+V 粘贴继续添加' }}
                  </p>
                </div>
              </el-upload>

              <!-- 回填中 loading：JS rAF 驱动的自转 spinner，不依赖任何 CSS 动画规则 -->
              <div v-if="isRefillingImage" class="refill-overlay" role="status" aria-live="polite">
                <div ref="spinnerRef" class="refill-spinner" aria-hidden="true"></div>
                <span class="refill-text">{{ isEn ? 'Loading generated image…' : '正在读取生成结果…' }}</span>
              </div>
            </div>
            <button
              v-if="imageFiles.length > 0"
              @click="clearAllImages"
              class="mt-2 text-body-sm text-red-500 hover:text-red-700 flex items-center"
            >
              <svg class="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" />
              </svg>
              {{ isEn ? 'Clear All Images' : '清空全部图片' }}
            </button>
          </div>

          <!-- 提示词 -->
          <div>
            <label class="block text-body-sm font-medium text-gray-700 mb-2">
              {{ isEn ? 'Prompt' : '提示词' }}<span class="text-red-500">*</span>
              <span class="text-caption text-gray-400 ml-1">{{ isEn ? '(Required)' : '（必填）' }}</span>
              <button
                type="button"
                @click="promptLibraryRef?.open()"
                :title="isEn ? 'Choose from Prompt Library (login required)' : '从提示词库选择（需要登录）'"
                class="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-caption font-medium border border-blue-300 text-blue-700 hover:bg-blue-50 active:bg-blue-100 transition-colors"
              >
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 10h16M4 14h10M4 18h10" />
                </svg>
                {{ isEn ? 'Prompt Library' : '从提示词库选择' }}
              </button>
            </label>
            <div class="relative">
              <!-- 高亮背板：提示词含模板变量时垫在 textarea 下面，把 {{var}} 渲染成
                   填写值 + 彩色标记（同一变量同色）。字体/内边距与 textarea 完全一致，
                   滚动由 syncHighlightScroll 跟随 textarea。 -->
              <div
                v-if="promptVars.length > 0"
                ref="promptHighlightRef"
                class="prompt-highlight-backdrop"
                aria-hidden="true"
              >
                <div class="prompt-highlight-text" v-html="promptHighlightHtml"></div>
              </div>
              <textarea
                ref="promptTextareaRef"
                v-model="prompt"
                :placeholder="isEn ? 'Describe the image you want, e.g. turn the sky into a sunset, add sunglasses to the person, or generate a cat sitting on a sofa...' : '描述你想要的图片效果，例如：把图片中的天空变成日落、让人物戴上墨镜、生成一只坐在沙发上的猫...'"
                maxlength="5000"
                class="w-full p-4 pr-10 pb-7 border rounded-lg focus:ring-2 focus:ring-blue-500 min-h-[120px] resize-y"
                :class="{
                  'border-red-400': promptTouched && !prompt.trim(),
                  'prompt-editor-overlaid': promptVars.length > 0,
                }"
                @blur="promptTouched = true"
                @scroll="syncHighlightScroll"
                @keydown.ctrl.enter.prevent="handleGenerateTrigger"
                @keydown.meta.enter.prevent="handleGenerateTrigger"
              ></textarea>
              <button
                v-if="prompt"
                type="button"
                @click="clearPrompt"
                :title="isEn ? 'Clear prompt (also clears local cache)' : '清空提示词（会同时清空本地缓存）'"
                class="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-full text-gray-400 hover:text-white hover:bg-red-500 transition-colors"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
              <!-- 字符计数：右下角 -->
              <span
                class="absolute bottom-2 right-3 text-caption pointer-events-none tabular-nums"
                :class="prompt.length >= 5000 ? 'text-red-500 font-semibold' : prompt.length >= 4000 ? 'text-amber-500' : 'text-gray-400'"
              >{{ prompt.length }} / 5000</span>
            </div>
            <span v-if="promptTouched && !prompt.trim()" class="text-caption text-red-500 mt-1 block">
              {{ isEn ? 'Please enter a prompt' : '请输入提示词' }}
            </span>
            <span v-else class="text-caption text-gray-400 mt-1 block">
              {{ imageFiles.length > 0
                ? (isEn ? `${imageFiles.length} reference image(s) uploaded + prompt = Image-to-Image; prompt only = Text-to-Image` : `已上传 ${imageFiles.length} 张参考图 + 描述修改效果 = 图生图；仅描述不传图 = 文生图`)
                : (isEn ? 'Enter a text description to generate images with AI' : '输入文字描述，AI为你生成图片') }}
              <span class="ml-1 text-gray-300">|</span>
              <kbd class="inline-block px-1 rounded border border-gray-300 text-gray-400">Ctrl</kbd>+<kbd class="inline-block px-1 rounded border border-gray-300 text-gray-400">Enter</kbd>
              {{ isEn ? 'to generate' : '快速生成' }}
            </span>
            <!-- 提示词模板变量：识别 {{xxx}} 占位符，逐个填写后再生成 -->
            <div
              v-if="promptVars.length > 0"
              class="prompt-vars-box mt-3 rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-3"
            >
              <p class="text-caption text-blue-700 font-medium">
                {{ isEn ? 'Please fill in the template variables below before generating.' : '以下为该提示词模板中的变量，请填写后再制作。' }}
              </p>
              <div v-for="v in promptVars" :key="v.name">
                <label class="block text-body-sm font-medium text-gray-700 mb-1.5">
                  {{ v.label }}
                  <span
                    class="text-caption font-normal ml-1 px-1.5 py-0.5 rounded"
                    :style="{ backgroundColor: v.color.bg, color: v.color.text }"
                  >{{ v.token }}</span>
                </label>
                <input
                  v-model="promptVarValues[v.name]"
                  type="text"
                  :placeholder="isEn ? `Enter ${v.label}` : `请填写${v.label}`"
                  maxlength="500"
                  class="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
                  :class="{ 'border-red-400': promptTouched && !(promptVarValues[v.name] || '').trim() }"
                />
              </div>
            </div>
          </div>

          <!-- 模型独占一行；输出尺寸 + 并发数 并排一行 -->
          <div class="grid grid-cols-1 gap-4">
            <div>
              <label class="block text-body-sm font-medium text-gray-700 mb-2">{{ isEn ? 'Model' : '模型' }}</label>
              <select
                v-model="selectedModel"
                class="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option v-for="m in modelList" :key="m.id" :value="String(m.id)">
                  {{ m.model_label }}{{ m.credit_cost > 0 ? (isEn ? ` (${m.credit_cost} credits)` : `（${m.credit_cost} 积分）`) : '' }}
                </option>
              </select>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-body-sm font-medium text-gray-700 mb-2">{{ isEn ? 'Output Size' : '输出尺寸' }}</label>
<select
                v-model="selectedSize"
                class="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option v-for="s in sizeOptions" :key="s.value" :value="s.value">{{ isEn ? s.labelEn : s.label }}</option>
              </select>
                <!-- 尺寸联动推荐：按第一张参考图的宽高比推荐，点「采用」一键切换（不自动覆盖用户偏好） -->
                <span
                  v-if="sizeSuggestion && selectedSize !== sizeSuggestion.value"
                  class="text-caption mt-1 flex items-center gap-1 text-amber-600"
                >
                  {{ isEn ? `Reference aspect ratio is close to ${sizeSuggestion.label}` : `参考图比例接近 ${sizeSuggestion.label}` }}
                  <button
                    type="button"
                    class="px-1.5 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors"
                    @click="applySizeSuggestion"
                  >{{ isEn ? 'Apply' : '采用' }}</button>
                </span>
              </div>
              <div>
                <label class="block text-body-sm font-medium text-gray-700 mb-2">{{ isEn ? 'Concurrency' : '并发数' }}</label>
<select
                v-model.number="selectedConcurrency"
                class="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option v-for="n in concurrencyOptions" :key="n" :value="n">{{ isEn ? `${n} image${n > 1 ? 's' : ''}` : `${n} 张` }}</option>
              </select>
                <span
                  class="text-caption mt-1 block"
                  :class="concurrencyHint.state === 'insufficient' ? 'text-red-500' : 'text-gray-400'"
                >
                  {{ concurrencyHint.text || (isEn ? `Generate ${selectedConcurrency} variant(s) in parallel` : `同时生成 ${selectedConcurrency} 个变体，可挑最满意的一张`) }}
                </span>
              </div>
            </div>
          </div>

          <!-- 未登录时：在生成按钮上方显示醒目提示 + 去登录按钮 -->
          <div
            v-if="!userStore.getLoginStatus"
            class="rounded-lg border border-accent-300 bg-accent-50 px-3 py-2 flex items-center gap-2 text-sm text-accent-800"
          >
            <span class="flex-1">{{ isEn ? 'Please sign in to use AI Image Edit' : '登录后才能使用 AI 图片编辑' }}</span>
            <button
              type="button"
              class="text-xs px-2.5 py-1 rounded-md bg-accent-500 text-white hover:bg-accent-600 active:scale-95 transition-all"
              @click="router.push('/login?redirect=' + encodeURIComponent(router.currentRoute.value.fullPath))"
            >
              {{ isEn ? 'Sign In' : '去登录' }}
            </button>
          </div>

          <!-- 生成按钮 + 悬浮模式徽章 -->
          <div class="relative group/btn">
            <!-- 模式徽章：悬浮在按钮左上角 + 呼吸光晕 + hover 摆动 -->
            <div
              class="absolute -top-3 -left-2 z-20 pointer-events-none select-none transition-transform duration-300 group-hover/btn:scale-110"
              :class="imageFiles.length > 0 ? 'rotate-[-6deg] group-hover/btn:rotate-[-10deg]' : 'rotate-[6deg] group-hover/btn:rotate-[10deg]'"
            >
              <!-- 呼吸光晕（box-shadow 脉冲） -->
              <div
                class="absolute inset-0 rounded-full mode-badge-aura pointer-events-none"
                :class="imageFiles.length > 0
                  ? 'bg-gradient-to-r from-blue-500 to-cyan-500'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-500'"
              ></div>
              <div
                class="relative px-3 py-1 rounded-full text-xs font-semibold shadow-lg ring-2 ring-white/40 backdrop-blur-sm flex items-center gap-1.5"
                :class="imageFiles.length > 0
                  ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white'"
              >
                <span class="inline-block animate-pulse">{{ imageFiles.length > 0 ? '🖼️' : '✨' }}</span>
                <span>{{ imageFiles.length > 0 ? (isEn ? 'Image Edit' : 'AI 图片编辑') : (isEn ? 'Text to Image' : '文生图') }}</span>
              </div>
            </div>

            <button
              ref="btnRef"
              @click="handleGenerateTrigger"
              :disabled="!canGenerate"
              :title="isAnyLoading ? (isEn ? 'A request or retry is in progress, please wait' : '已有请求或重试在进行中，请等待完成') : (!canGenerate ? (isEn ? 'Please enter a prompt and ensure a model is available' : '请先填写提示词并确保有可用模型') : (unfilledPromptVars.length > 0 ? (isEn ? 'Please fill in the template variables above' : '请先填写上方提示词模板变量') : (isEn ? 'Start Generating' : '开始生成')))"
              class="relative w-full py-4 rounded-xl font-semibold text-white flex items-center justify-center gap-2 overflow-hidden shadow-lg transition-all duration-300 ease-out group"
              :class="canGenerate && !isBatchLoading
                ? 'bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 hover:-translate-y-0.5 hover:shadow-2xl hover:brightness-110 hover:saturate-150 active:translate-y-0 active:scale-[0.99]'
                : 'bg-gray-300 cursor-not-allowed shadow-none'"
            >
              <!-- 扫光层：hover 时扫过 -->
              <span
                v-if="canGenerate && !isBatchLoading"
                aria-hidden="true"
                class="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 bg-white/30 blur-md opacity-0 group-hover:opacity-100"
                style="animation: btn-shine 1.1s ease-in-out infinite;"
              ></span>

              <template v-if="isBatchLoading">
                <span class="relative z-10 flex items-center gap-3">
                  <span class="flex gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                    <span class="w-2.5 h-2.5 rounded-full bg-white animate-pulse" style="animation-delay: 0.15s;" />
                    <span class="w-2.5 h-2.5 rounded-full bg-white animate-pulse" style="animation-delay: 0.3s;" />
                  </span>
                  <span class="text-body-lg tracking-wider">
                    {{ isEn ? 'Generating' : 'AI 生成中' }} <span v-if="results.length > 1" class="text-white/80">{{ isEn ? `(${results.length} parallel)` : `（${results.length} 张并发）` }}</span>
                  </span>
                </span>
              </template>
              <template v-else>
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span v-if="totalCost > 0" class="tabular-nums">
                  {{ isEn ? 'Generate' : '开始生成' }}<span class="mx-1">·</span>{{ currentModelCost }} {{ isEn ? 'credits' : '积分' }}
                  <template v-if="selectedConcurrency > 1">
                    <span class="mx-1">×</span>{{ selectedConcurrency }}
                    <span class="mx-1">=</span>
                    <span class="font-bold">{{ totalCost }} {{ isEn ? 'credits' : '积分' }}</span>
                  </template>
                </span>
                <span v-else>{{ isEn ? 'Generate' : '开始生成' }}</span>
              </template>
            </button>
          </div>

          <!-- 生成/重试进行中警示：勿关闭浏览器 -->
          <div
            v-if="isAnyLoading"
            class="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 text-caption"
          >
            <svg class="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd" />
            </svg>
            <span>
              <strong>{{ isEn ? 'Do not close or refresh this page' : '请勿关闭浏览器或刷新页面' }}</strong>{{ isEn ? ', otherwise requests will be aborted and credits will not be refunded' : '，否则请求将提前终止，已扣积分不会返还' }}
              <span v-if="currentModelCost === 0" class="text-amber-700">{{ isEn ? ' (Currently Free)' : '（当前为免费）' }}</span>
            </span>
          </div>
        </div>

        <!-- 右侧：结果区 -->
        <div class="space-y-4">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <label class="block text-body-sm font-medium text-gray-700">
              {{ isEn ? 'Results' : '生成结果' }}
              <span v-if="results.length > 1" class="text-caption text-gray-400 ml-1">
                {{ isEn ? `(${results.length} parallel)` : `（${results.length} 张并发）` }}
              </span>
            </label>

            <!-- 全部生成均失败时提供批量重试；单格重试仍保留在各失败卡片内 -->
            <button
              v-if="allResultsFailed"
              type="button"
              class="text-caption text-red-600 hover:text-red-700 font-medium inline-flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="isAnyLoading"
              @click="retryAllFailed"
            >
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {{ isEn ? 'Retry All' : '一键重试全部' }}
            </button>
            <!-- 自动保存到我的创作（无需手动、无开关）：生成完一张自动存一张 -->
            <div class="flex items-center gap-2">
              <span
                v-if="successfulResults.length > 0 && savedGroupIds"
                class="text-caption text-green-600 font-medium"
              >
                {{ isEn ? `✓ Saved ${savedImageCount} to My Creations` : `✓ 已保存 ${savedImageCount} 张到我的作品` }}
              </span>
              <!-- 跳转到「我的 AI 创作」：放在标题栏右侧常驻，无论有没有生成都能去管理历史作品 -->
              <button
                type="button"
                class="text-caption text-accent-700 hover:text-accent-800 font-medium inline-flex items-center gap-0.5"
                :title="isEn ? 'Open My AI Creations in a new tab' : '在新标签页打开「我的 AI 创作」查看所有已保存的作品'"
                @click="openMyCreationsInNewTab"
              >
                {{ isEn ? 'My Creations' : '查看我的作品' }}
                <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </button>
            </div>
          </div>

          <!-- 空状态：占位（跳转按钮已合并到上方标题栏右侧） -->
          <div v-if="results.length === 0">
            <div
              class="border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center py-16 text-gray-400"
            >
              <svg class="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span class="text-body-sm">{{ isEn ? 'Click "Generate" to see results' : '点击「开始生成」查看结果' }}</span>
            </div>
          </div>

          <!-- 结果网格：1/2 列自适应（不设 3 列避免拥挤），手机端一律单列 -->
          <div
            v-else
            :class="['grid gap-3', resultGridClass]"
          >
            <div
              v-for="slot in results"
              :key="slot.id"
              class="result-slot"
              :class="`result-slot--${slot.status}`"
            >
              <!-- pending：每格独立 canvas 粒子 + 灯泡图标 + 阶段文案 -->
              <div
                v-if="slot.status === 'pending'"
                class="slot-pending"
                role="status"
                aria-live="polite"
              >
                <canvas :data-slot-canvas="slot.id" class="slot-pending-canvas" aria-hidden="true" />
                <div class="slot-pending-overlay">
                  <div class="slot-pending-bulb">
                    <div class="slot-pending-bulb-aura" />
                    <svg class="slot-pending-bulb-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                  <span class="slot-pending-title">{{ isEn ? 'AI is creating' : 'AI 正在创作' }}</span>
                  <span class="slot-pending-time">
                    {{ formatElapsed(slot.elapsedSeconds) }} · {{ phaseText(slot.elapsedSeconds) }}
                  </span>
                </div>
              </div>

              <!-- success：图片 + 下载/新标签页 -->
              <div v-else-if="slot.status === 'success'" class="slot-success">
                <div
                  class="result-draggable"
                  draggable="true"
                  @dragstart="onSlotDragStart($event, slot)"
                >
                  <el-image
                    :src="slot.url"
                    fit="contain"
                    class="block w-full result-image"
                    style="cursor: zoom-in;"
                    draggable="true"
                    alt="生成结果"
                    @click="openPreview(slot.url, results.map(r => r.url), results.findIndex(r => r.id === slot.id))"
                  >
                    <!-- 加载占位：success 状态瞬间或慢请求场景下避免宽高为 0 -->
                    <template #placeholder>
                      <div class="image-placeholder" role="status" aria-live="polite">
                        <!-- 直接用 Tailwind 的 animate-spin（项目里 TOS/AppsTab/ImageColorCount 等都用过，
                            spin keyframes 一定在产物里），绕开 EP / scoped CSS 任何潜在干扰 -->
                        <svg
                          class="image-placeholder-spinner animate-spin"
                          width="32"
                          height="32"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <circle
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            stroke-width="3"
                            stroke-dasharray="30 20"
                            stroke-linecap="round"
                          />
                        </svg>
                        <span class="image-placeholder-text">{{ isEn ? 'Loading…' : '加载中…' }}</span>
                      </div>
                    </template>
                    <!-- 加载失败占位 -->
                    <template #error>
                      <div class="image-placeholder image-placeholder--error">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4a2 2 0 00-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
                        </svg>
                        <span class="image-placeholder-text">{{ isEn ? 'Failed to load image' : '图片加载失败' }}</span>
                      </div>
                    </template>
                  </el-image>
                </div>
                <!-- 自动保存状态：保存中 / 已保存 / 失败可重试（无需手动也无需勾选，生成完自动全部保存） -->
                <div class="flex items-center gap-2 px-1 mt-1.5 text-caption">
                  <span class="text-gray-500 tabular-nums">{{ isEn ? 'Elapsed' : '耗时' }} {{ formatElapsed(slot.elapsedSeconds) }}</span>
                  <span v-if="slot.saveStatus === 'saving'" class="flex items-center gap-1 text-blue-500 font-medium">
                    <svg class="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle class="opacity-25" cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" />
                      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                    </svg>
                    {{ isEn ? 'Saving…' : '保存中…' }}
                  </span>
                  <span v-else-if="slot.saveStatus === 'saved'" class="text-green-600 font-medium">{{ isEn ? '✓ Saved' : '✓ 已保存' }}</span>
                  <template v-else-if="slot.saveStatus === 'failed'">
                    <span class="text-red-500">{{ isEn ? 'Save failed' : '保存失败' }}</span>
                    <button type="button" @click="autoSaveSlot(slot)" class="text-accent-600 hover:underline">{{ isEn ? 'Retry Save' : '重试保存' }}</button>
                  </template>
                </div>
                <div class="grid grid-cols-2 gap-2 mt-2">
                  <button
                    @click="downloadSlot(slot)"
                    class="py-2 rounded-lg bg-blue-600 text-white text-body-sm font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clip-rule="evenodd" />
                    </svg>
                    {{ isEn ? 'Download' : '下载' }}
                  </button>
                  <button
                    @click="sendResultToUpload(slot)"
                    :disabled="isBatchLoading || !canAddMore || isRefillingImage"
                    class="py-2 rounded-lg border border-accent-300 bg-accent-50 text-accent-700 text-body-sm font-medium hover:bg-accent-100 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-accent-50"
                    :title="isEn ? 'Send this result to the upload area as a new reference image' : '把当前生成结果作为新参考图发送到上传区（手机端专用入口）'"
                    :aria-label="isEn ? 'Send to Upload' : '发送至上传区'"
                  >
                    <template v-if="isRefillingImage">
                      <svg class="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" stroke-opacity=".25" />
                        <path stroke-linecap="round" d="M21 12a9 9 0 0 0-9-9" />
                      </svg>
                      {{ isEn ? 'Sending…' : '正在发送…' }}
                    </template>
                    <template v-else>
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 19V5m0 0l-6 6m6-6l6 6" />
                      </svg>
                      {{ isEn ? 'Use as Reference' : '发送至上传区' }}
                    </template>
                  </button>
                  <button
                    @click="openSlotInNewTab(slot)"
                    class="py-2 rounded-lg border border-gray-300 text-gray-700 text-body-sm font-medium hover:bg-gray-50 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                    {{ isEn ? 'New Tab' : '新标签页' }}
                  </button>
                  <!-- 跳转到「图片切割」工具：把当前生成图作为源图带上（带 recordId 走后端代理绕开第三方图床 CORS） -->
                  <button
                    @click="openInImgCut(slot)"
                    class="py-2 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 text-white text-body-sm font-medium hover:from-purple-600 hover:to-indigo-600 transition-colors flex items-center justify-center gap-1.5"
                    :title="isEn ? 'Open Image Splitter with this image as source' : '打开「图片切割」并把这张图作为源图加载'"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121M12 12l2.879-2.879M12 12L9.121 14.879M21 3v6h-6M3 21v-6h6" />
                    </svg>
                    {{ isEn ? 'Split Image' : '开始分割' }}
                  </button>
                </div>
              </div>

              <!-- failed：错误信息 + 重试按钮 -->
              <div v-else class="slot-failed">
                <div class="slot-failed-icon">
                  <svg class="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                    <path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd" />
                  </svg>
                </div>
                <p class="slot-failed-title">{{ isEn ? 'Generation Failed' : '生成失败' }}</p>
                <p class="text-caption text-gray-500 tabular-nums">{{ isEn ? 'Elapsed' : '耗时' }} {{ formatElapsed(slot.elapsedSeconds) }}</p>
                <p class="slot-failed-msg">{{ slot.errorMsg }}</p>
                <button
                  @click="retrySlot(slot)"
                  class="slot-retry-btn"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  {{ isEn ? 'Retry' : '重试' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <div v-if="isEn" class="space-y-3 text-body-sm text-ink-800">
        <p><strong>Two Modes:</strong></p>
        <ul class="list-disc pl-5 space-y-2">
          <li><strong>Text-to-Image:</strong> Enter a text prompt to generate images from scratch.</li>
          <li><strong>Image-to-Image (Edit):</strong> Upload reference images + enter editing instructions to transform them.</li>
        </ul>
        <p><strong>Concurrency (1-5):</strong> Generate up to 5 variants in parallel. Each slot tracks progress independently and supports individual retry on failure.</p>
        <p><strong>Models:</strong></p>
        <ul class="list-disc pl-5 space-y-2">
          <li v-for="m in modelList" :key="m.id">
            <strong>{{ m.model_label }}</strong>
            <span class="text-ink-500"> ({{ m.credit_cost > 0 ? `${m.credit_cost} credits/image` : 'Free' }})</span><span v-if="m.description">: {{ m.description }}</span>
          </li>
        </ul>
        <p class="text-ink-500">Tip: Detailed prompts generally produce better results.</p>
      </div>
      <div v-else class="space-y-3 text-body-sm text-ink-800">
        <p><strong>两种使用模式：</strong></p>
        <ul class="list-disc pl-5 space-y-2">
          <li><strong>文生图：</strong>仅输入文字描述，AI根据描述生成图片。</li>
          <li><strong>图生图（图片编辑）：</strong>上传参考图片 + 输入编辑描述，AI根据你的指令修改图片。</li>
        </ul>
        <p><strong>并发数（1-5）：</strong>选择「开始生成」后，浏览器会并行发出 N 个相同请求，每张结果独立显示、独立计时，失败的格子可单独「重试」（仅该次扣费）。适合同一提示词多跑几张变体挑选最佳。</p>
        <p><strong>模型说明：</strong></p>
        <ul class="list-disc pl-5 space-y-2">
          <li v-for="m in modelList" :key="m.id">
            <strong>{{ m.model_label }}</strong>
            <span class="text-ink-500">（{{ m.credit_cost > 0 ? `${m.credit_cost} 积分/张` : '免费' }}）</span><span v-if="m.description">：{{ m.description }}</span>
          </li>
        </ul>
        <p class="text-ink-500">提示：生成结果受提示词质量影响，详细的描述通常能得到更好的效果。</p>
      </div>
    </ToolDetail>

    <!-- 用户生成历史弹窗 -->
    <GenerationHistoryDialog ref="historyRef" :on-preview="openPreview" />
    <UserPromptLibraryDialog ref="promptLibraryRef" scene="ai-image-edit" @select="onPromptSelect" />
    <!-- maxSelect = 剩余可用槽位（上传区上限 16 - 已选数量），动态联动：
     上传区已选 3 张 → 弹窗里最多再勾 13 张；上传区满（16）时弹窗里一张都不能选。
     上传区满时把 maxSelect 设为 0 配合子组件 hasLimit 判定，让未选图置灰。
     preselectedIds = 上传区里已加入的创作素材 id 列表（从文件名解析），
     让「再次打开弹窗」时这些图自动处于选中态，跟用户实际操作同步。 -->
<CreationPickerDialog
  ref="creationPickerRef"
  :max-select="Math.max(0, MAX_IMAGES - imageFiles.length)"
  :preselected-ids="preselectedCreationIds"
  @select="handlePickCreationImage"
/>

    <!--
      历史缩略图全屏预览：渲染在 AiImageEdit.vue 根级，跟历史弹窗在同一 DOM 树层级之外，
      弹窗和预览图都在 body 下，由各自 nextZIndex()/显式 z-index 决定层叠，
      不会发生"列表盖住图片"的情况。
    -->
    <el-image-viewer
      v-if="previewOpen && previewList.length > 0"
      :url-list="previewList"
      :initial-index="previewIndex"
      teleported
      :z-index="9999"
      hide-on-click-modal
      :close-on-press-escape="true"
      @close="closePreview"
    />
  </div>
</template>

<style scoped>
.el-upload {
  width: 100%;
}
:deep(.el-upload-dragger) {
  width: 100%;
  border-radius: 12px;
  /* 覆盖 EP 默认 overflow:hidden —— 不然长图会被裁掉只显示上半部分 */
  overflow: visible;
  padding: 12px;
}

/* 上传预览图：完整显示任意比例图片（fit="contain" + 合理 max-height 防止超高图撑爆布局）*/
.upload-preview-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
}
:deep(.upload-preview-image) {
  display: block;
  max-width: 100%;
  max-height: 480px;
  width: auto;
  height: auto;
  margin: 0 auto;
}
:deep(.upload-preview-image img) {
  display: block;
  max-width: 100%;
  max-height: 480px;
  width: auto;
  height: auto;
  object-fit: contain;
  cursor: zoom-in;
}

/* ============ 多图上传：缩略图网格 ============ */
.upload-grid-wrapper {
  width: 100%;
  padding: 4px;
}
/* CSS Grid：列宽下限 140px，span 2 的宽图横展更明显。
   grid-auto-flow: dense 让浏览器智能填充空隙。
   每张缩略图根据自身宽高比决定 gridColumnSpan：宽图（ratio>=1.6）span 2，
   让 2:1 / 16:9 横图能横着展开不被 1fr 等分列压扁成细条。
   aspect-ratio 同步作用：cell 高度按比例自适应，长宽各异都看着自然 */
.upload-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  grid-auto-flow: dense;
  grid-auto-rows: auto;
  gap: 8px;
}
/* 单图时让缩略图占更多横向空间（去掉列数限制，按容器宽度自适应） */
.upload-grid.is-single {
  grid-template-columns: minmax(0, 7fr) auto;
}
/* 单图上传时缩略图被 grid 拉爆问题：
   缩略图默认 width: 100% + 父 grid 是 7fr ≈ 整个上传区，1:1 方形容器会被拉成宽 X 高的细长格，
   里面图片再被 contain 拉成正常比例后整个区域看起来空且错位。
   修法：单图模式强制缩略图固定 160x160 + gridColumnSpan=1，干净小巧。*/
.upload-thumb.is-single-thumb {
  width: 160px;
  height: 160px;
  aspect-ratio: 1 / 1 !important;
  flex: 0 0 auto;
}
.upload-thumb {
  position: relative;
  /* 默认正方形兜底；JS 探测到宽高比后通过 :style="aspectRatio:..." 覆盖 */
  aspect-ratio: 1 / 1;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  cursor: grab;        /* 可拖拽排序（Sortable 延迟 80ms 触发，不与点击放大冲突）*/
  transition: border-color .15s ease, transform .15s ease;
}
.upload-thumb:hover {
  border-color: #93c5fd;
}
.upload-thumb:active {
  cursor: grabbing;
}
/* Sortable.js 拖拽反馈：原位置虚化 + 目标位置高亮 */
:deep(.upload-thumb-ghost) {
  opacity: 0.35;
  border-style: dashed;
  border-color: #3b82f6;
  background: #eff6ff;
}
:deep(.upload-thumb-chosen) {
  border-color: #3b82f6;
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.25);
}
:deep(.upload-thumb-dragging) {
  cursor: grabbing;
  transform: scale(1.04);
}
/* 阻止 el-image 内部 img 在拖拽时被浏览器当成图片拖出（会盖过父 div 的 dragstart）
   注意：不要同时写 pointer-events: none，否则点击缩略图放大也会失效 */
:deep(.upload-thumb-img img),
:deep(.upload-thumb img) {
  -webkit-user-drag: none;
  user-drag: none;
  /* Firefox：draggable=false 也能阻止 img 原生拖拽 */
  pointer-events: auto;
}
:deep(.upload-thumb-img) {
  display: block;
  width: 100%;
  height: 100%;
}
:deep(.upload-thumb-img img) {
  /* contain：9:16 等长图在正方形 / 长方形 cell 内完整显示（不被裁切）。
     cell 的 aspect-ratio 由 JS 根据图片宽高比动态设置，长图 cell 会拉高 */
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.upload-thumb-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity .15s ease, background-color .15s ease, transform .15s ease;
  z-index: 2;
  cursor: pointer;
}
.upload-thumb:hover .upload-thumb-remove,
.upload-thumb-remove:focus-visible {
  opacity: 1;
}
.upload-thumb-remove:hover {
  background: #ef4444;
  transform: scale(1.08);
}
.upload-thumb-remove:disabled {
  cursor: not-allowed;
  opacity: 0.4;
  transform: none;
  background: rgba(0, 0, 0, 0.55);
}
/* 移动端 / 触屏：移除按钮始终可见，避免 hover 才能点 */
@media (hover: none) {
  .upload-thumb-remove {
    opacity: 1;
  }
}
.upload-thumb-name {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 2px 6px;
  font-size: 11px;
  color: #fff;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.65), rgba(0, 0, 0, 0));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
}
.upload-add-tile {
  aspect-ratio: 1 / 1;
  border: 1.5px dashed #d1d5db;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: #fafafa;
  cursor: pointer;
  transition: border-color .15s ease, background-color .15s ease;
  /* 「+」位固定 96×96（flex/grid 模式下都适用） */
  width: 96px;
  height: 96px;
  flex: 0 0 auto;
}
.upload-add-tile:hover {
  border-color: #3b82f6;
  background: #eff6ff;
}

/* 原生 file input 透明铺满父容器（父容器须 position:relative）。
   点击直接命中 input 本身 → 浏览器原生弹出选图窗，绕开一切 JS 合成 click 的兼容性坑。
   不能用 display:none / visibility:hidden —— 部分手机 WebView 会拒绝响应；
   opacity:0 + 铺满点击区在所有浏览器上都等价于「可见可点」。
   不用 inset 简写（老 X5 内核不认），逐边写。 */
.native-file-input {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  z-index: 3;
  margin: 0;
  padding: 0;
  border: 0;
  font-size: 0;
}

/* ============ 拖拽视觉反馈 ============ */
.upload-dropzone {
  position: relative;
  border-radius: 12px;
  transition: background-color .15s ease;
}
.upload-dropzone.is-dragover :deep(.el-upload-dragger) {
  border-color: #3b82f6;
  background-color: rgb(var(--accent-50, 239 246 255));
  box-shadow: 0 0 0 3px rgba(59, 130, 246, .15) inset;
}
.upload-dropzone.is-dragover :deep(.el-upload-dragger) * {
  pointer-events: none;
}

/* 生成结果可拖区域：鼠标拖动时显示 grab 光标 */
.result-draggable {
  border-radius: 8px;
  transition: outline-color .15s ease;
  outline: 2px dashed transparent;
  outline-offset: 4px;
}
.result-draggable:hover {
  outline-color: #93c5fd;
  cursor: grab;
}
.result-draggable:active {
  cursor: grabbing;
  outline-color: #3b82f6;
}
/* 阻止 el-image 内部 img 在拖动时浏览器默认「拖出新标签」预览 */
:deep(.result-draggable img) {
  -webkit-user-drag: element;
  user-drag: element;
}

/* ============ 提示词模板变量高亮 ============
   有变量时 textarea 文字变透明、背景透明，由下方背板渲染彩色替换结果。
   背板必须与 textarea 逐像素对齐：同样式字体继承 + 相同 padding（p-4 pr-10 pb-7）
   + 1px 透明边框抵消 textarea 自身边框的位移。 */
.prompt-editor-overlaid {
  position: relative;
  z-index: 1; /* 让光标/选区画在背板标记之上 */
  color: transparent;
  caret-color: #374151;
  background-color: transparent;
}
.prompt-editor-overlaid::placeholder {
  color: #9ca3af;
}
.prompt-editor-overlaid::selection {
  background: rgba(59, 130, 246, 0.35);
}
.prompt-highlight-backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: auto;
  scrollbar-width: none;
  pointer-events: none;
  border: 1px solid transparent;
  border-radius: 8px;
}
.prompt-highlight-backdrop::-webkit-scrollbar {
  display: none;
}
.prompt-highlight-text {
  min-height: 100%;
  padding: 16px 40px 28px 16px; /* 对应 textarea 的 p-4 pr-10 pb-7 */
  font-family: inherit;
  font-size: inherit;
  line-height: inherit;
  white-space: pre-wrap;
  overflow-wrap: break-word;
}
.prompt-highlight-text :deep(.ph-mark) {
  border-radius: 4px;
  padding: 1px 3px;
  margin: 0 1px;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}
.prompt-highlight-text :deep(.ph-mark--empty) {
  background-color: #fee2e2;
  color: #b91c1c;
}

/* ============ 拖拽回填 loading 遮罩 + 自驱动 spinner ============
   spinner 用 JS requestAnimationFrame 改 transform，
   完全不依赖 CSS 动画 / @keyframes / SVG SMIL，
   避免 prefers-reduced-motion、scoped keyframes、第三方 CSS 注入失败等问题。 */
.refill-overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  pointer-events: none;
}
.refill-spinner {
  display: block;
  width: 28px;
  height: 28px;
  border: 3px solid #e0e7ff;          /* 浅灰蓝底圈 */
  border-top-color: #6366f1;          /* 顶部亮色 = 转的那一段 */
  border-radius: 50%;
  /* 关键：不写 animation；旋转由 JS rAF 直接改 style.transform */
  will-change: transform;
}
.refill-text {
  font-size: 13px;
  color: #4b5563;
  letter-spacing: 0.02em;
}

/* ============ N 路并发生成：每格独立样式 ============ */
.result-slot {
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  background: #fafafa;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
}
.result-slot--success {
  background: #fff;
}
.result-slot--failed {
  background: #fef2f2;
  border-color: #fecaca;
}

/* pending：紫色卡片 + canvas 粒子 + 灯泡图标 + 阶段文案 */
.slot-pending {
  position: relative;
  min-height: 220px;
  overflow: hidden;
  background: linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4c1d95 100%);
  color: #fff;
}
.slot-pending-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
}
.slot-pending-overlay {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  min-height: 220px;
  padding: 24px 16px;
  pointer-events: none;
}
.slot-pending-bulb {
  position: relative;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.slot-pending-bulb-aura {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: rgba(168, 85, 247, 0.25);
  animation: ping-slow 2.4s ease-out infinite;
}
.slot-pending-bulb-icon {
  width: 26px;
  height: 26px;
  color: #d8b4fe;
  position: relative;
  z-index: 1;
}
.slot-pending-title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.05em;
  color: rgba(255,255,255,0.95);
}
.slot-pending-time {
  font-size: 12px;
  color: rgba(255,255,255,0.65);
  font-family: ui-monospace, SFMono-Regular, monospace;
  letter-spacing: 0.02em;
}

/* success：图片自然撑满，操作区紧凑
   min-height 与 .slot-pending 一致——从 pending 切到 success 的瞬间 el-image 还没
   加载完图片，wrapper 默认高度为 0，不锁最小高度会让整个结果区塌陷成宽高=0 */
.slot-success {
  display: flex;
  flex-direction: column;
  min-height: 220px;
}
/* 让 el-image wrapper 铺满宽度，不再强制最小高度 / 加灰底——
   图片未加载完成时由 min-height 兜底，加载后按自身比例撑满，避免底部留大片空白 */
:deep(.slot-success .el-image),
:deep(.result-image) {
  width: 100%;
  display: block;
  border-radius: 10px;
  overflow: hidden;
}
/* contain 模式下：横向占满、纵向按自身比例（不再设固定 min-height / max-height 顶出留白）；
   仅对超高竖图设一个安全上限，避免把下方按钮顶出屏幕——height:auto + max-height 会等比缩小，
   不会产生 letterbox 空白 */
:deep(.slot-success .el-image__inner) {
  width: 100%;
  height: auto;
  max-height: 640px;
  display: block;
  object-fit: contain;
}
/* 图片加载占位：spinner + 文案，与 pending 状态视觉上一致 */
.image-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  min-height: 220px;
  color: #9ca3af;
  font-size: 13px;
}
.image-placeholder-spinner {
  color: #6366f1;
}
.image-placeholder--error {
  color: #f87171;
}

/* ⚠️ prefers-reduced-motion 例外：系统开启「减弱动态效果」（如 Windows 关闭动画效果）时，
   tailwind.css 的全局媒体查询会把所有 CSS 动画冻结成 0.01ms 单次。
   但 loading 指示器不动，用户就感知不到「正在加载/正在生成」——
   这里单独放行这两个加载动画（转圈 + 灯泡光晕），与组件里 refill-spinner 用
   rAF 绕开 prefers-reduced-motion 的意图一致。 */
@media (prefers-reduced-motion: reduce) {
  .image-placeholder-spinner {
    animation-duration: 1s !important;
    animation-iteration-count: infinite !important;
  }
  .slot-pending-bulb-aura {
    animation-duration: 2.4s !important;
    animation-iteration-count: infinite !important;
  }
}

/* failed：错误居中 + 重试按钮 */
.slot-failed {
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px;
  text-align: center;
}
.slot-failed-icon {
  color: #ef4444;
}
.slot-failed-title {
  font-size: 14px;
  font-weight: 600;
  color: #991b1b;
}
.slot-failed-msg {
  font-size: 12px;
  color: #b91c1c;
  word-break: break-word;
  max-width: 100%;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.slot-retry-btn {
  margin-top: 6px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 8px;
  background: #fff;
  border: 1px solid #fca5a5;
  color: #b91c1c;
  font-size: 13px;
  font-weight: 500;
  transition: background-color .15s ease, border-color .15s ease;
}
.slot-retry-btn:hover:not(:disabled) {
  background: #fee2e2;
  border-color: #f87171;
}
.slot-retry-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>

<style>
/* 全局 keyframes */
@keyframes ping-slow {
  0%   { transform: scale(1); opacity: 0.4; }
  50%  { transform: scale(1.8); opacity: 0; }
  100% { transform: scale(1); opacity: 0; }
}
.animate-ping-slow {
  animation: ping-slow 2.5s ease-out infinite;
}

/* 并发生成：每格 loading 小转圈 */
@keyframes slot-spin {
  0%   { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

/* 模式徽章：呼吸光晕（box-shadow 强度脉冲） */
@keyframes mode-aura {
  0%, 100% { transform: scale(1);    opacity: 0.35; filter: blur(2px); }
  50%      { transform: scale(1.18); opacity: 0.65; filter: blur(4px); }
}
.mode-badge-aura {
  animation: mode-aura 2.4s ease-in-out infinite;
  z-index: -1;
}

/* 按钮 hover：彩虹扫光（更炫酷） */
@keyframes btn-shine {
  0%   { transform: translateX(-100%) skewX(-12deg); }
  100% { transform: translateX(220%)  skewX(-12deg); }
}

/* ============ Element Plus 全屏图片预览 ============
   el-image-viewer 默认 canvas 是 100vw × 100vh，img 同时设了 max-width:100% 与 max-height:100%，
   对 9:16 长图：
     - max-width:100vw 让图宽撑满视口
     - max-height:100vh 同时生效，触发等比缩放，宽度再被压回到 (100vh × 9/16) ≈ 56vh
   所以「9:16 长图 + 全屏 viewport」实际渲染宽度 ≈ 56vh（小尺寸屏甚至更窄），
   视觉上像被裁掉了一样（实际上不是被裁，只是等比缩小居中显示，上下大量黑边）。

   EP 2.x 默认行为就是这种「保持比例 + 居中」，并非 bug。但因为我们在上传缩略图上
   用了 cover，长图被裁掉时用户心理预期是「原图能看到全貌」，看到全屏 viewer 不再被裁
   反而觉得奇怪。下面的样式让全屏 viewer 在长图情况下显示更「贴近原图大小」：
     - 不强制拉伸 width:auto + max-width:100vw
     - max-height 减去 viewer 顶部 toolbar / 关闭按钮区域（实际值由 EP 内部 .el-image-viewer__actions 高度决定，约 56px）
     - object-fit:contain 保证不被裁切
   这段全局生效（el-image-viewer 是 teleport 到 body 的，scoped 样式无法触及） */
.el-image-viewer__canvas img,
 .el-image-viewer__img {
  max-width: 100vw !important;
  max-height: calc(100vh - 64px) !important;
  width: auto !important;
  height: auto !important;
  object-fit: contain !important;
}
</style>
