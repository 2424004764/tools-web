<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolPanel from '@/components/Common/ToolPanel.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { shiftSubtitles } from './subtitleTiming.mjs'

const source = ref('')
const filename = ref('')
const direction = ref(1)
const amount = ref(0)
const page = ref(1)
const fileInput = ref<HTMLInputElement>()
const offset = computed(() => direction.value * Math.abs(amount.value))
const processed = computed(() => {
  try { return { data: shiftSubtitles(source.value, offset.value), error: '' } }
  catch (error) { return { data: null, error: error instanceof Error ? error.message : String(error) } }
})
const rows = computed(() => processed.value.data?.cues.slice((page.value - 1) * 10, page.value * 10) || [])
const pages = computed(() => Math.max(1, Math.ceil((processed.value.data?.cues.length || 0) / 10)))
function resetPage() { page.value = 1 }
async function load(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  try { source.value = await file.text(); filename.value = file.name; page.value = 1 }
  catch { ElMessage.error('读取字幕失败，请重新选择文件') }
}
function example() {
  filename.value = '示例.srt'
  source.value = '1\n00:00:00,500 --> 00:00:02,000\n你好，欢迎使用字幕时间轴调整。\n\n2\n00:00:03,250 --> 00:00:05,750\nHello! 调整时间后可直接核对。\n'
  page.value = 1
}
function download() {
  const data = processed.value.data
  if (!data?.count) return
  const url = URL.createObjectURL(new Blob([data.output], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = (filename.value.replace(/\.[^.]+$/, '') || 'subtitle') + '-shifted.' + data.extension
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
async function copy() {
  try { await navigator.clipboard.writeText(processed.value.data!.output); ElMessage.success('字幕已复制') }
  catch { ElMessage.error('复制失败，请下载字幕文件') }
}
</script>

<template>
  <div class="subtitle-page">
    <DetailHeader title="字幕时间轴调整" />
    <ToolPanel>
      <div class="subtitle-intro">
        <div><h2>让字幕跟上声音</h2><p>整体提前或延后，逐条核对调整后的时间。</p></div>
        <span class="local-note">本机处理 · SRT / VTT</span>
      </div>
      <label class="subtitle-upload">导入字幕文件
        <input ref="fileInput" type="file" accept=".srt,.vtt" @change="load">
      </label>
      <details class="source-editor" :open="!source">
        <summary>粘贴或编辑原字幕 <span v-if="filename">{{ filename }}</span></summary>
        <label class="source-label">字幕原文
          <textarea v-model="source" placeholder="在这里粘贴 SRT 或 VTT 字幕…" @input="resetPage"></textarea>
        </label>
      </details>
      <div v-if="!source" class="tool-actions"><button type="button" class="secondary" @click="example">载入示例</button></div>
      <div class="timing-controls">
        <div class="direction-control">
          <span class="control-label">调整方向</span>
          <div class="tool-actions">
            <button type="button" :class="{ secondary: direction !== -1 }" :aria-pressed="direction === -1" @click="direction = -1">← 提前</button>
            <button type="button" :class="{ secondary: direction !== 1 }" :aria-pressed="direction === 1" @click="direction = 1">延后 →</button>
          </div>
        </div>
        <label class="offset-input">调整秒数
          <input v-model.number="amount" type="number" min="0" max="86400" step="0.1">
        </label>
        <div class="preset-control"><span class="control-label">快捷调整</span>
          <div class="tool-actions"><button v-for="value in [0.5, 1, 2, 5]" :key="value" class="secondary" type="button" @click="amount = value">{{ value }} 秒</button></div>
        </div>
      </div>
      <div class="preview-heading">
        <div><h3>时间对照</h3><p v-if="processed.data?.count" role="status">共 {{ processed.data.count }} 条字幕 · {{ direction === -1 ? '提前' : '延后' }} {{ Math.abs(offset) || 0 }} 秒 · 修改后实时预览</p></div>
        <div class="tool-actions">
          <button type="button" class="secondary" :disabled="!processed.data?.count" @click="copy">复制字幕</button>
          <button type="button" :disabled="!processed.data?.count" @click="download">下载 {{ processed.data?.extension.toUpperCase() || '字幕' }}</button>
        </div>
      </div>
      <p v-if="processed.error" role="alert">{{ processed.error }}</p>
      <p v-if="processed.data?.clipped" class="clip-warning" role="status">{{ processed.data.clipped }} 条字幕早于零秒，已将负时间归零，请核对。</p>
      <div v-if="source && !processed.error" class="cue-list">
        <article v-for="(cue, index) in rows" :key="index" class="cue-row">
          <span class="cue-index">{{ (page - 1) * 10 + index + 1 }}</span>
          <div class="cue-content">
            <div class="cue-times"><span>原时间 <code>{{ cue.start }} → {{ cue.end }}</code></span><span class="new-time">调整后 <code>{{ cue.from }} → {{ cue.to }}</code></span></div>
            <p>{{ cue.text }}</p>
          </div>
        </article>
      </div>
      <p v-else-if="!source" class="empty-preview">导入字幕或载入示例后，在这里查看时间变化。</p>
      <div v-if="processed.data?.count" class="preview-pagination">
        <span>预览前 {{ Math.min(processed.data.count, 100) }} 条，下载和复制包含全部字幕。</span>
        <div class="tool-actions"><button class="secondary" :disabled="page <= 1" @click="page--">上一页</button><span>{{ page }} / {{ pages }}</span><button class="secondary" :disabled="page >= pages" @click="page++">下一页</button></div>
      </div>
    </ToolPanel>
    <ToolDetail title="使用说明"><div class="subtitle-help">
      <p>导入 SRT 或 VTT，或展开“粘贴或编辑原字幕”输入内容。点击载入示例可体验效果。</p>
      <p>选择提前或延后，再输入秒数或选择快捷值。时间对照会实时更新，无需再次提交。例如原时间 00:00:03,250，延后 2 秒变为 00:00:05,250。</p>
      <p>核对后下载或复制字幕。负时间会归零并提示。仅调整时间轴行，保留字幕正文和 VTT 时间轴附加设置，支持 HH:MM:SS 和 VTT 的 MM:SS 格式。</p>
      <p>预览最多 100 条，每页 10 条，长字幕文本会截短展示。导出包含全部内容。工具用于整体时间平移，不修正逐渐累积的不同步。</p>
      <p>文件在浏览器本地处理，刷新页面会清空当前编辑。复制需要剪贴板权限，失败时可下载。</p>
    </div></ToolDetail>
  </div>
</template>

<style scoped>
.subtitle-page { margin: 12px 12px 24px; min-width: 0; }
.subtitle-intro, .preview-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
h2 { font-size: 22px; font-weight: 700; color: rgb(var(--ink-900)); }
h3 { font-size: 16px; font-weight: 600; color: rgb(var(--ink-900)); }
.local-note { color: rgb(var(--ink-500)); font-size: 12px; }
.timing-controls { display: flex; flex-wrap: wrap; align-items: end; gap: 20px; padding: 20px; background: rgb(var(--surface-1)); border: 1px solid rgb(var(--border-subtle)); border-radius: 12px; }
.control-label { display: block; margin-bottom: 8px; color: rgb(var(--ink-700)); font-weight: 500; }
.offset-input { width: 150px; }
.source-editor summary { cursor: pointer; color: rgb(var(--ink-600)); }
.source-editor summary span { font-size: 12px; margin-left: 10px; overflow-wrap: anywhere; }
.source-label { margin-top: 12px; }
.cue-list { border: 1px solid rgb(var(--border-default)); border-radius: 12px; overflow: hidden; }
.cue-row { display: flex; align-items: start; gap: 14px; padding: 16px; }
.cue-row + .cue-row { border-top: 1px solid rgb(var(--border-subtle)); }
.cue-index { font-size: 12px; color: rgb(var(--ink-400)); min-width: 22px; padding-top: 2px; }
.cue-content { min-width: 0; flex: 1; }
.cue-times { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; font-size: 12px; color: rgb(var(--ink-500)); }
.cue-times code { display: block; font-size: 13px; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.new-time { color: rgb(var(--accent-600)); }
.cue-content p { white-space: pre-wrap; overflow-wrap: anywhere; margin-top: 10px; }
.preview-pagination { display: flex; justify-content: space-between; gap: 12px; align-items: center; flex-wrap: wrap; font-size: 12px; color: rgb(var(--ink-500)); }
.preview-pagination .tool-actions { align-items: center; }
.empty-preview { text-align: center; padding: 36px 16px; background: rgb(var(--surface-1)); border-radius: 12px; }
.clip-warning { padding: 10px; border-radius: 8px; background: rgb(var(--warning-50)); color: rgb(var(--warning-700)); }
.subtitle-help { display: grid; gap: 12px; font-size: 14px; line-height: 1.8; color: rgb(var(--ink-600)); }
@media (max-width: 640px) {
  .timing-controls { padding: 12px; gap: 14px; }
  .offset-input { flex: 1; min-width: 110px; }
  .preset-control { width: 100%; }
  .cue-times { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .cue-row { padding: 12px; gap: 8px; }
}
</style>
