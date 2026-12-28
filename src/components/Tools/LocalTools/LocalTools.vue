<script setup lang="ts">
import { computed, ref, shallowRef, nextTick, watch, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import ToolPanel from '@/components/Common/ToolPanel.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useExcelCompare } from './useExcelCompare'
import { toolHelp } from './toolHelp'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import { ElMessage } from 'element-plus'

const route = useRoute()
const title = computed(() => String(route.meta.title || ''))
const mode = computed(() => String(route.name))
const help = computed(() => toolHelp[mode.value])
const input = ref('')
const second = ref('')
const status = ref('')
const files = shallowRef<File[]>([])
const { loading: excelLoading, comparing: excelComparing, counts: excelRows, error: excelError,
  output: excelOutput, load: loadExcel, compare: compareExcel } = useExcelCompare()
const comparisonFiles = shallowRef<[File | null, File | null]>([null, null])
function chooseComparison(event: Event, index: 0 | 1) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  const next: [File | null, File | null] = [...comparisonFiles.value]
  next[index] = file
  comparisonFiles.value = next
  loadExcel(next)
  files.value = next.filter((item): item is File => item !== null)
  result.value = ''
  status.value = ''
}
const result = ref('')
const schemaErrors = ref({ input: '', schema: '' })
watch([input, second], () => {
  if (mode.value !== 'json-schema') return
  result.value = ''
  status.value = ''
  schemaErrors.value = { input: '', schema: '' }
})
function parseSchemaField(text: string, label: string) {
  if (!text.trim()) throw new Error('请输入' + label + '，灰色示例仅为提示')
  try { return JSON.parse(text) }
  catch {
    throw new Error(label + '格式不正确，请检查双引号、逗号、括号及内容是否完整')
  }
}
function schemaExample() {
  input.value = JSON.stringify({ name: 'Alice' }, null, 2)
  second.value = JSON.stringify({ type: 'object', required: ['name'], properties: { name: { type: 'string' } } }, null, 2)
}
const busy = ref(false)
const ocrImageUrl = ref('')
let ocrObjectUrl = ''
let ocrVersion = 0
let ocrWorker: import('tesseract.js').Worker | undefined
async function startOcr(file: File) {
  if (!file.type.startsWith('image/')) {
    ElMessage.warning('请拖入或选择图片文件')
    return
  }
  const version = ++ocrVersion
  if (ocrObjectUrl) URL.revokeObjectURL(ocrObjectUrl)
  ocrObjectUrl = URL.createObjectURL(file)
  ocrImageUrl.value = ocrObjectUrl
  const previous = ocrWorker
  ocrWorker = undefined
  void previous?.terminate()
  files.value = [file]
  result.value = ''
  busy.value = true
  status.value = '正在加载本地识别引擎和语言包…'
  let worker: import('tesseract.js').Worker | undefined
  try {
    const { createWorker } = await import('tesseract.js')
    if (version !== ocrVersion) return
    const base = location.origin + '/ocr'
    worker = await createWorker('chi_sim+eng', 1, {
      workerBlobURL: false,
      workerPath: base + '/worker.min.js',
      corePath: base + '/core',
      langPath: base + '/lang',
      logger: message => {
        if (version === ocrVersion && message.status === 'recognizing text') {
          status.value = '正在识别文字 ' + Math.round(message.progress * 100) + '%'
        }
      },
    })
    if (version !== ocrVersion) return
    ocrWorker = worker
    const recognized = await worker.recognize(file)
    if (version !== ocrVersion) return
    result.value = recognized.data.text
    status.value = result.value.trim() ? '识别完成，可以编辑、复制或下载文字' : '未识别到文字，请尝试更清晰的图片'
  } catch {
    if (version === ocrVersion) status.value = '识别失败，请检查图片或网络后重试。首次使用需要下载本地识别资源。'
  } finally {
    await worker?.terminate()
    if (version === ocrVersion) {
      ocrWorker = undefined
      busy.value = false
    }
  }
}
function dropOcr(event: DragEvent) {
  const file = event.dataTransfer?.files[0]
  if (file) void startOcr(file)
}
onBeforeUnmount(() => {
  ocrVersion++
  void ocrWorker?.terminate()
  if (ocrObjectUrl) URL.revokeObjectURL(ocrObjectUrl)
})
const offset = ref(0)
const matchA = ref(1)
const matchB = ref(1)
watch([matchA, matchB], () => { excelOutput.value = undefined })
async function copyExcel() {
  const blob = excelOutput.value?.blob
  if (!blob) return
  if (blob.size > 1024 * 1024) {
    ElMessage.info('结果较大，请下载完整 CSV')
    return
  }
  try {
    await navigator.clipboard.writeText(await blob.text())
    ElMessage.success('完整结果已复制')
  } catch { ElMessage.error('复制失败，请下载 CSV') }
}
const start = ref('')
const end = ref('')
const eventTitle = ref('')
const zone = ref(Intl.DateTimeFormat().resolvedOptions().timeZone)
const canvas = ref<HTMLCanvasElement>()
const imageUrl = ref('')
type MaskStyle = 'solid' | 'pixel' | 'blur'
type MaskMark = { tool: 'rectangle' | 'brush'; style: MaskStyle; size: number; points: number[][] }
const marks = ref<MaskMark[]>([])
const maskTool = ref<'rectangle' | 'brush'>('brush')
const maskStyle = ref<MaskStyle>('pixel')
const brushSize = ref(25)
let image: HTMLImageElement | null = null
let preview: MaskMark | null = null
let objectUrl = ''
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function saveText(text: string, name: string) {
  download(new Blob([text], { type: 'text/plain;charset=utf-8' }), name)
}
function choose(event: Event) {
  const selected = Array.from((event.target as HTMLInputElement).files || [])
  if (!selected.length) return
  if (mode.value === 'image-ocr') {
    void startOcr(selected[0])
    return
  }
  files.value = selected
  status.value = ''
  result.value = ''
  if (mode.value === 'privacy-mask' && files.value[0]) {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
    objectUrl = URL.createObjectURL(files.value[0])
    const next = new Image()
    next.onload = async () => {
      image = next
      imageUrl.value = objectUrl
      marks.value = []
      preview = null
      await nextTick()
      draw()
    }
    next.onerror = () => { status.value = '无法读取图片' }
    next.src = objectUrl
  }
}
function draw() {
  const el = canvas.value
  if (!el || !image) return
  el.width = image.naturalWidth
  el.height = image.naturalHeight
  const ctx = el.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const operations = preview ? [...marks.value, preview] : marks.value
  for (const mark of operations) {
    const layer = document.createElement('canvas')
    layer.width = el.width
    layer.height = el.height
    const brush = layer.getContext('2d')!
    const first = mark.points[0]
    brush.fillStyle = '#151515'
    brush.strokeStyle = '#151515'
    if (mark.tool === 'rectangle') {
      const last = mark.points[mark.points.length - 1]
      brush.fillRect(Math.min(first[0], last[0]), Math.min(first[1], last[1]),
        Math.abs(last[0] - first[0]), Math.abs(last[1] - first[1]))
    } else {
      const scale = el.width / Math.max(1, el.getBoundingClientRect().width)
      brush.lineWidth = mark.size * scale
      brush.lineCap = 'round'
      brush.lineJoin = 'round'
      brush.beginPath()
      brush.arc(first[0], first[1], brush.lineWidth / 2, 0, Math.PI * 2)
      brush.fill()
      brush.beginPath()
      brush.moveTo(first[0], first[1])
      for (const p of mark.points.slice(1)) brush.lineTo(p[0], p[1])
      brush.stroke()
    }
    if (mark.style !== 'solid') {
      brush.globalCompositeOperation = 'source-in'
      if (mark.style === 'pixel') {
        const small = document.createElement('canvas')
        small.width = Math.max(1, Math.ceil(el.width / 14))
        small.height = Math.max(1, Math.ceil(el.height / 14))
        small.getContext('2d')!.drawImage(image, 0, 0, small.width, small.height)
        brush.imageSmoothingEnabled = false
        brush.drawImage(small, 0, 0, el.width, el.height)
      } else {
        brush.filter = 'blur(16px)'
        brush.drawImage(image, 0, 0)
      }
    }
    ctx.drawImage(layer, 0, 0)
  }
}
function point(e: PointerEvent) {
  const el = canvas.value!
  const box = el.getBoundingClientRect()
  return [(e.clientX - box.left) * el.width / box.width, (e.clientY - box.top) * el.height / box.height]
}
function down(e: PointerEvent) {
  if (!image) return
  preview = { tool: maskTool.value, style: maskStyle.value, size: brushSize.value, points: [point(e)] }
  canvas.value?.setPointerCapture(e.pointerId)
  draw()
}
function move(e: PointerEvent) {
  if (!preview) return
  const p = point(e)
  if (preview.tool === 'rectangle') preview.points = [preview.points[0], p]
  else preview.points.push(p)
  draw()
}
function up() {
  if (preview) marks.value.push(preview)
  preview = null
  draw()
}
function exportImage(copy: boolean) {
  canvas.value?.toBlob(async blob => {
    if (!blob) {
      ElMessage.error('生成图片失败，请重试')
      return
    }
    if (copy) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        status.value = '已复制图片'
        ElMessage.success('图片已复制，可直接粘贴使用')
      } catch {
        status.value = '复制失败，请使用下载'
        ElMessage.error('复制失败，请允许剪贴板权限或下载 PNG')
      }
    } else download(blob, 'masked.png')
  }, 'image/png')
}
async function copyResult() {
  try {
    await navigator.clipboard.writeText(result.value)
    ElMessage.success('结果已复制')
  } catch {
    ElMessage.error('复制失败，请允许剪贴板权限或下载结果')
  }
}
async function run() {
  if (mode.value === 'image-ocr') {
    if (files.value[0]) await startOcr(files.value[0])
    return
  }
  if (mode.value === 'excel-compare') {
    compareExcel([matchA.value, matchB.value])
    return
  }
  busy.value = true
  status.value = ''
  try {
    if (mode.value === 'json-schema') {
      result.value = ''
      schemaErrors.value = { input: '', schema: '' }
      const originalInput = input.value
      const originalSchema = second.value
      let data: unknown
      let schema: any
      try { data = parseSchemaField(originalInput, 'JSON 数据') }
      catch (error) { schemaErrors.value.input = (error as Error).message }
      try { schema = parseSchemaField(originalSchema, 'JSON Schema') }
      catch (error) { schemaErrors.value.schema = (error as Error).message }
      if (schemaErrors.value.input || schemaErrors.value.schema) {
        status.value = '未执行校验，请先修正标记的输入项'
        return
      }
      const { default: Ajv } = await import('ajv')
      if (input.value !== originalInput || second.value !== originalSchema) return
      let validate
      try { validate = new Ajv({ allErrors: true }).compile(schema) }
      catch {
        schemaErrors.value.schema = 'JSON Schema 规则无效，请检查 type 等关键字的取值，以及引用或格式是否受支持'
        status.value = '未执行校验，请先修正 Schema 规则'
        return
      }
      const passed = validate(data)
      status.value = passed ? '校验完成，数据符合规则' : '校验未通过，请查看下面的字段问题'
      result.value = passed ? '校验通过' : JSON.stringify(validate.errors?.map(error => ({
        '数据路径': error.instancePath || '根节点',
        '校验规则': error.keyword,
        '问题': error.keyword === 'required' ? '缺少必填字段 ' + error.params.missingProperty
          : error.keyword === 'type' ? '字段类型应为 ' + error.params.type
          : '数据不符合此规则，请检查下方规则参数',
        '规则参数': error.params,
      })), null, 2)
    } else if (mode.value === 'subtitle-timing') {
      const shift = (stamp: string) => {
        const [h,m,s,ms] = stamp.split(/[:,.]/).map(Number)
        const t = Math.max(0, Math.round(((h*3600+m*60+s)*1000+ms)+offset.value*1000))
        const pad = (n: number, len = 2) => String(n).padStart(len,'0')
        return pad(Math.floor(t/3600000))+':'+pad(Math.floor(t/60000)%60)+':'+pad(Math.floor(t/1000)%60)+(stamp.includes(',') ? ',' : '.')+pad(t%1000,3)
      }
      result.value = input.value.replace(/\d{2,}:\d{2}:\d{2}[,.]\d{3}/g, shift)
    } else if (mode.value === 'calendar-ics') {
      if (!eventTitle.value || !start.value || !end.value || end.value <= start.value) throw new Error('请填写活动和有效的起止时间')
      const format = (s: string) => s.replace(/[-:]/g,'')+'00'
      const escape = (s: string) => s.replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,')
      result.value = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Fologde//Calendar//ZH','BEGIN:VEVENT',
        'UID:'+crypto.randomUUID()+'@tool.fologde.com','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),
        'DTSTART;TZID='+zone.value+':'+format(start.value),'DTEND;TZID='+zone.value+':'+format(end.value),
        'SUMMARY:'+escape(eventTitle.value),'END:VEVENT','END:VCALENDAR',''].join('\r\n')
    }
  } catch (e) { status.value = e instanceof Error ? e.message : String(e) }
  finally { busy.value = false }
}
function pasteImage(event: ClipboardEvent) {
  if (mode.value !== 'privacy-mask') return
  const file = Array.from(event.clipboardData?.files || []).find(f => f.type.startsWith('image/'))
  if (!file) return
  event.preventDefault()
  const transfer = new DataTransfer()
  transfer.items.add(file)
  choose({ target: { files: transfer.files } } as unknown as Event)
}
import { onMounted } from 'vue'
onMounted(() => window.addEventListener('paste', pasteImage))
onBeforeUnmount(() => window.removeEventListener('paste', pasteImage))
onBeforeUnmount(() => { if (objectUrl) URL.revokeObjectURL(objectUrl) })
</script>

<template>
  <div class="local-tools">
    <DetailHeader :title="title" />
    <ToolPanel :class="{ 'mask-panel': mode === 'privacy-mask' }">
      <p v-if="mode !== 'privacy-mask'">文件在浏览器中处理，无需上传。</p>
      <div v-else class="mask-heading">
        <div><h2>图片遮挡编辑</h2><p>图片仅在当前浏览器处理</p></div>
      </div>
      <template v-if="mode === 'privacy-mask'">
        <input type="file" :class="{ 'mask-file': mode === 'privacy-mask' }"
          accept="image/*" @change="choose">
      </template>
      <div v-if="mode === 'image-ocr'" class="ocr-drop" @dragover.prevent @drop.prevent="dropOcr">
        <label>拖入图片或选择图片，自动开始识别
          <input type="file" accept="image/*" @change="choose">
        </label>
        <p v-if="files[0]">当前图片：{{ files[0].name }}</p>
        <p>支持中英文。处理中可更换图片，结果以最新图片为准。</p>
      </div>
      <div v-if="mode === 'image-ocr' && ocrImageUrl" class="ocr-workspace">
        <section class="ocr-pane">
          <h3>原图</h3>
          <div class="ocr-image-frame">
            <img :src="ocrImageUrl" :alt="files[0] ? '待识别原图：' + files[0].name : '待识别原图'">
          </div>
        </section>
        <section class="ocr-pane">
          <h3>识别文字</h3>
          <p class="ocr-status" role="status" :class="{ 'is-busy': busy, 'is-error': status.includes('失败') }">
            {{ status || (busy ? '正在识别文字…' : '等待识别') }}
          </p>
          <label class="ocr-text-label">
            <span class="sr-only">识别文字，可编辑后复制或下载</span>
            <textarea v-model="result" :placeholder="busy ? '正在识别文字…' : '识别结果将在这里显示'" :disabled="busy"></textarea>
          </label>
          <div class="tool-actions">
            <button type="button" :disabled="!result.trim() || busy" @click="saveText(result, 'result.txt')">下载文字</button>
            <button type="button" class="secondary" :disabled="!result.trim() || busy" @click="copyResult">复制文字</button>
          </div>
        </section>
      </div>
      <template v-if="mode === 'privacy-mask' && imageUrl">
        <div class="mask-workspace">
        <div class="mask-preview">
          <canvas ref="canvas" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up"></canvas>
        </div>
        <div class="mask-settings">
        <h3>遮挡设置</h3>
        <label>涂抹方式
          <select v-model="maskTool"><option value="brush">自由画笔</option><option value="rectangle">矩形框选</option></select>
        </label>
        <label>打码样式
          <select v-model="maskStyle"><option value="solid">实色遮挡</option><option value="pixel">像素马赛克</option><option value="blur">模糊</option></select>
        </label>
        <label v-if="maskTool === 'brush'">画笔大小 {{ brushSize }} px
          <input v-model.number="brushSize" type="range" min="8" max="120">
        </label>
        <p class="mask-hint">在图片上拖动涂抹。敏感信息建议使用实色遮挡。</p>
        <div class="mask-history">
        <button class="secondary" :disabled="!marks.length" @click="marks.pop(); draw()">撤销</button>
        <button class="secondary" :disabled="!marks.length" @click="marks = []; draw()">清除全部遮挡</button>
        </div>
        <button @click="exportImage(false)">下载 PNG</button>
        <button class="secondary" @click="exportImage(true)">复制图片</button>
        </div>
        </div>
      </template>
      <template v-if="mode === 'excel-compare'">
        <div class="field-grid">
          <label>第一份表格（旧表）
            <input type="file" accept=".xlsx,.xls,.csv" @change="chooseComparison($event, 0)">
            <span v-if="comparisonFiles[0]" class="row-count">{{ excelLoading ? "正在读取行数…" : excelRows.length ? excelRows[0].toLocaleString() + " 行数据（不含表头）" : "" }}</span>
          </label>
          <label>第二份表格（新表）
            <input type="file" accept=".xlsx,.xls,.csv" @change="chooseComparison($event, 1)">
            <span v-if="comparisonFiles[1]" class="row-count">{{ excelLoading ? "正在读取行数…" : excelRows.length ? excelRows[1].toLocaleString() + " 行数据（不含表头）" : "" }}</span>
          </label>
        </div>
        <div class="field-grid">
        <label>第一份表匹配列序号 <input v-model.number="matchA" type="number" min="1"></label>
        <label>第二份表匹配列序号 <input v-model.number="matchB" type="number" min="1"></label>
        </div>
        <p>分别选择旧表和新表，读取各文件的首个工作表，首行为表头。</p>
      </template>
      <template v-if="mode === 'subtitle-timing'">
        <label>字幕文件 <input type="file" accept=".srt,.vtt" @change="async e => { input = await (e.target as HTMLInputElement).files?.[0]?.text() || '' }"></label>
        <label>偏移秒数（负数提前） <input v-model.number="offset" type="number" step="0.1"></label>
        <textarea v-model="input" placeholder="粘贴 SRT 或 VTT"></textarea>
      </template>
      <template v-if="mode === 'json-schema'">
        <div class="tool-actions"><button type="button" class="secondary" @click="schemaExample">载入示例</button></div>
        <p>两个输入框都需要填写。灰色内容为示例提示，点击“载入示例”可填入可用数据。</p>
        <div class="field-grid">
        <label>JSON 数据
          <textarea v-model="input" placeholder='{"name":"Alice"}' :aria-invalid="!!schemaErrors.input" :aria-describedby="schemaErrors.input ? 'schema-input-error' : undefined"></textarea>
          <span v-if="schemaErrors.input" id="schema-input-error" class="field-error" role="alert">{{ schemaErrors.input }}</span>
        </label>
        <label>JSON Schema
          <textarea v-model="second" placeholder='{"type":"object","required":["name"]}' :aria-invalid="!!schemaErrors.schema" :aria-describedby="schemaErrors.schema ? 'schema-rule-error' : undefined"></textarea>
          <span v-if="schemaErrors.schema" id="schema-rule-error" class="field-error" role="alert">{{ schemaErrors.schema }}</span>
        </label>
        </div>
      </template>
      <template v-if="mode === 'calendar-ics'">
        <div class="field-grid">
        <label>活动名称 <input v-model="eventTitle"></label>
        <label>开始 <input v-model="start" type="datetime-local"></label>
        <label>结束 <input v-model="end" type="datetime-local"></label>
        <label>IANA 时区 <input v-model="zone"></label>
        </div>
      </template>
      <button v-if="mode === 'image-ocr' && files.length && !busy" class="secondary" @click="run">重新识别</button>
      <button v-if="['excel-compare','subtitle-timing','json-schema','calendar-ics'].includes(mode)"
        :disabled="busy || (mode === 'excel-compare' && (comparisonFiles.some(file => !file) || excelLoading || excelComparing || excelRows.length !== 2))" @click="run">{{ busy || excelComparing ? '处理中…' : excelLoading ? '正在读取…' : '开始处理' }}</button>
      <p v-if="mode !== 'image-ocr'" role="status">{{ mode === 'excel-compare' ? excelError : status }}</p>
      <div v-if="excelOutput && mode === 'excel-compare'" class="tool-result">
        <p class="excel-summary">差异 {{ (excelOutput.counts.added + excelOutput.counts.removed + excelOutput.counts.changed).toLocaleString() }} 行 · 新增 {{ excelOutput.counts.added.toLocaleString() }} · 删除 {{ excelOutput.counts.removed.toLocaleString() }} · 修改 {{ excelOutput.counts.changed.toLocaleString() }} · 相同 {{ excelOutput.counts.same.toLocaleString() }}</p>
        <p>跳过空匹配值：旧表 {{ excelOutput.skipped[0] }} 行，新表 {{ excelOutput.skipped[1] }} 行。</p>
        <label>结果预览（最多 100 行，每行最多 1000 字符）
          <textarea :value="excelOutput.preview" readonly wrap="off"></textarea>
        </label>
        <div class="tool-actions">
          <button @click="download(excelOutput.blob, 'diff.csv')">下载完整 CSV</button>
          <button class="secondary" :disabled="excelOutput.blob.size > 1024 * 1024" @click="copyExcel">复制完整结果</button>
        </div>
        <p v-if="excelOutput.blob.size > 1024 * 1024">结果超过 1 MB，请下载完整 CSV。</p>
      </div>
      <div v-if="result && mode !== 'image-ocr'" class="tool-result">
        <label>处理结果
        <textarea v-model="result"></textarea>
        </label>
        <div class="tool-actions">
        <button @click="saveText(result, mode === 'calendar-ics' ? 'event.ics' : mode === 'excel-compare' ? 'diff.csv' : mode === 'subtitle-timing' ? (result.startsWith('WEBVTT') ? 'shifted.vtt' : 'shifted.srt') : 'result.txt')">下载结果</button>
        <button class="secondary" @click="copyResult">复制结果</button>
        </div>
      </div>
    </ToolPanel>
    <ToolDetail v-if="help" title="使用说明">
      <div class="tool-help">
        <p>{{ help.description }}</p>
        <h3>操作步骤</h3>
        <ol><li v-for="step in help.steps" :key="step">{{ step }}</li></ol>
        <h3>注意事项</h3>
        <ul><li v-for="note in help.notes" :key="note">{{ note }}</li></ul>
      </div>
    </ToolDetail>
  </div>
</template>

<style scoped>
.row-count { font-size: 13px; color: rgb(var(--ink-500)); font-weight: 400; }
.excel-summary { font-variant-numeric: tabular-nums; }
.local-tools { margin: 12px 12px 24px; }
.ocr-drop { padding: 20px; border: 2px dashed rgb(var(--border-strong)); border-radius: 12px; background: rgb(var(--surface-1)); display: grid; gap: 10px; overflow-wrap: anywhere; }
.ocr-workspace { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; align-items: stretch; }
.ocr-pane { min-width: 0; display: flex; flex-direction: column; gap: 12px; padding: 16px; border: 1px solid rgb(var(--border-default)); border-radius: 12px; background: rgb(var(--surface-0)); }
.ocr-pane h3 { color: rgb(var(--ink-900)); font-size: 16px; font-weight: 600; }
.ocr-image-frame { flex: 1; min-height: 280px; max-height: 620px; display: grid; place-items: center; overflow: auto; border-radius: 8px; background: rgb(var(--surface-1)); }
.ocr-image-frame img { display: block; max-width: 100%; max-height: 600px; object-fit: contain; }
.ocr-text-label { flex: 1; }
.ocr-text-label textarea { height: 100%; min-height: 280px; resize: vertical; }
.ocr-status { min-height: 22px; margin: 0; padding: 8px 10px; border-radius: 8px; background: rgb(var(--surface-1)); color: rgb(var(--ink-500)); overflow-wrap: anywhere; }
.ocr-status.is-busy { color: rgb(var(--accent-700)); background: rgb(var(--accent-50)); }
.ocr-status.is-error { color: rgb(var(--danger-700)); background: rgb(var(--danger-50)); }
@media (max-width: 767px) {
  .ocr-workspace { grid-template-columns: minmax(0, 1fr); }
  .ocr-image-frame { min-height: 180px; max-height: 420px; }
  .ocr-image-frame img { max-height: 400px; }
}
.field-error { color: rgb(var(--danger-600)); font-size: 13px; font-weight: 400; }
.tool-help { display: grid; gap: 12px; color: rgb(var(--ink-600)); font-size: 14px; line-height: 1.8; overflow-wrap: anywhere; }
.tool-help h3 { font-weight: 600; color: rgb(var(--ink-900)); }
.tool-help ol { padding-left: 22px; list-style: decimal; }
.tool-help ul { padding-left: 22px; list-style: disc; }
.tool-help li + li { margin-top: 8px; }
canvas { max-width: 100%; touch-action: none; cursor: crosshair; }

.mask-heading h2 { font-size: 22px; font-weight: 700; color: rgb(var(--ink-900)); }
.mask-heading p, .mask-hint { color: rgb(var(--ink-500)); font-size: 13px; line-height: 1.6; }
.mask-workspace { display: grid; grid-template-columns: minmax(0, 1fr) 260px; gap: 20px; align-items: start; }
.mask-preview { min-height: 220px; padding: 16px; display: grid; place-items: center; border: 1px solid rgb(var(--border-subtle)); border-radius: 14px;
  background-color: rgb(var(--surface-1)); background-image: conic-gradient(rgb(var(--border-subtle)) 25%, transparent 0 50%, rgb(var(--border-subtle)) 0 75%, transparent 0); background-size: 20px 20px; }
.mask-preview canvas { display: block; max-width: 100%; height: auto; box-shadow: 0 3px 12px rgb(0 0 0 / 12%); }
.mask-settings { display: grid; gap: 14px; padding: 16px; border: 1px solid rgb(var(--border-subtle)); border-radius: 14px; }
.mask-settings h3 { font-weight: 650; color: rgb(var(--ink-900)); }
.mask-settings label { font-size: 13px; color: rgb(var(--ink-700)); }
.mask-settings select { background: rgb(var(--surface-0)); width: 100%; }
.mask-settings input[type=range] { padding: 0; accent-color: rgb(var(--accent-600)); }
.mask-settings button { justify-self: stretch; }
.mask-history { display: flex; gap: 8px; flex-wrap: wrap; }

@media (max-width: 850px) {
  .mask-workspace { grid-template-columns: minmax(0, 1fr); }
  .mask-preview { min-height: 140px; padding: 8px; }
}
</style>
