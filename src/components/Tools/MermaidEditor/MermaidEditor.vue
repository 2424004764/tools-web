<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import mermaid from 'mermaid'
import DOMPurify from 'dompurify'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: computed(() => isEn.value ? 'Mermaid Diagram Editor' : 'Mermaid 流程图编辑'),
})

type MermaidTheme = 'default' | 'neutral' | 'dark' | 'forest'

const TEMPLATES: Record<string, { label: string; enLabel: string; code: string }> = {
  flowchart: {
    label: '流程图',
    enLabel: 'Flowchart',
    code: `flowchart TD
    A[开始需求评审] --> B{方案是否明确?}
    B -- 是 --> C[技术设计与拆解]
    B -- 否 --> D[补充原型与文档]
    D --> B
    C --> E[并行开发与联调]
    E --> F[测试验收]
    F --> G([正式上线])`,
  },
  sequence: {
    label: '时序图',
    enLabel: 'Sequence',
    code: `sequenceDiagram
    participant U as 用户浏览器
    participant A as API 网关
    participant S as 业务服务
    participant D as 数据库
    U->>A: POST /api/orders
    A->>S: 鉴权并转发请求
    S->>D: 写入订单记录
    D-->>S: 返回订单 ID
    S-->>A: 200 OK
    A-->>U: 返回下单成功`,
  },
  er: {
    label: 'ER 图',
    enLabel: 'ER Diagram',
    code: `erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    USER {
      int id PK
      string name
      string email
    }
    ORDER {
      int id PK
      int user_id FK
      string status
    }`,
  },
  gantt: {
    label: '甘特图',
    enLabel: 'Gantt',
    code: `gantt
    title 项目迭代排期
    dateFormat YYYY-MM-DD
    section 需求与设计
    原型评审 :a1, 2026-12-01, 3d
    接口文档 :after a1, 2d
    section 研发与上线
    前端开发 :2026-12-06, 5d
    后端开发 :2026-12-06, 5d
    联调发布 :2026-12-11, 2d`,
  },
  mindmap: {
    label: '思维导图',
    enLabel: 'Mindmap',
    code: `mindmap
  root((一方工具箱))
    开发运维
      JSON 转换
      cURL 转代码
      正则测试
    文档图表
      PDF 合并拆分
      Mermaid 绘图
    图片处理
      压缩与裁剪
      条形码生成`,
  },
}

const code = ref(TEMPLATES.flowchart.code)
const theme = ref<MermaidTheme>('default')
const zoom = ref(100)
const renderedSvg = ref('')
const renderError = ref('')
let renderSeq = 0
let debounceTimer: number | null = null

async function renderDiagram() {
  const src = code.value.trim()
  if (!src) {
    renderedSvg.value = ''
    renderError.value = ''
    return
  }
  const currentSeq = ++renderSeq
  try {
    mermaid.initialize({
      startOnLoad: false,
      theme: theme.value,
      securityLevel: 'strict',
    })
    const { svg } = await mermaid.render(`mermaid-svg-${currentSeq}`, src)
    if (currentSeq !== renderSeq) return
    renderedSvg.value = DOMPurify.sanitize(svg, {
      USE_PROFILES: { svg: true, svgFilters: true },
      ADD_TAGS: ['foreignObject'],
    })
    renderError.value = ''
  } catch (err: any) {
    if (currentSeq !== renderSeq) return
    renderError.value = err?.message || (isEn.value ? 'Mermaid syntax error, please check your code' : 'Mermaid 语法解析失败，请检查代码')
  }
}

watch([code, theme], () => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = window.setTimeout(renderDiagram, 220)
})

onMounted(() => {
  renderDiagram()
})

onUnmounted(() => {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
})

const applyTemplate = (key: string) => {
  code.value = TEMPLATES[key].code
}

const downloadSvg = () => {
  if (!renderedSvg.value) return
  const blob = new Blob([renderedSvg.value], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `mermaid-diagram-${Date.now()}.svg`
  a.click()
  URL.revokeObjectURL(url)
}

const downloadPng = () => {
  if (!renderedSvg.value) return
  const parser = new DOMParser()
  const doc = parser.parseFromString(renderedSvg.value, 'image/svg+xml')
  const svgEl = doc.documentElement
  const vb = svgEl.getAttribute('viewBox')?.split(/\s+/).map(Number)
  const w = Math.ceil(vb?.[2] || Number(svgEl.getAttribute('width')) || 900)
  const h = Math.ceil(vb?.[3] || Number(svgEl.getAttribute('height')) || 600)
  svgEl.setAttribute('width', String(w))
  svgEl.setAttribute('height', String(h))

  const serialized = new XMLSerializer().serializeToString(svgEl)
  const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(serialized)
  const img = new Image()
  img.onload = () => {
    const scale = 2
    const canvas = document.createElement('canvas')
    canvas.width = w * scale
    canvas.height = h * scale
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = theme.value === 'dark' ? '#1e293b' : '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.scale(scale, scale)
    ctx.drawImage(img, 0, 0, w, h)
    canvas.toBlob((blob) => {
      if (!blob) return
      const u = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = u
      a.download = `mermaid-diagram-${Date.now()}.png`
      a.click()
      URL.revokeObjectURL(u)
      ElMessage.success(isEn.value ? 'HD PNG exported' : '高清 PNG 导出成功')
    }, 'image/png')
  }
  img.onerror = () => {
    ElMessage.error(isEn.value ? 'PNG export failed, please try exporting as SVG' : 'PNG 导出失败，请尝试导出 SVG 格式')
  }
  img.src = svgUrl
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <!-- 顶部工具条 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-xs text-gray-500 mr-1">{{ isEn ? 'Templates:' : '模板：' }}</span>
          <el-button
            v-for="(tpl, key) in TEMPLATES"
            :key="key"
            size="small"
            @click="applyTemplate(key)"
          >
            {{ isEn ? tpl.enLabel : tpl.label }}
          </el-button>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <el-select v-model="theme" size="small" style="width: 115px">
            <el-option :label="isEn ? 'Default' : '默认主题'" value="default" />
            <el-option :label="isEn ? 'Neutral' : '简洁黑白'" value="neutral" />
            <el-option :label="isEn ? 'Forest' : '森林绿'" value="forest" />
            <el-option :label="isEn ? 'Dark' : '深色主题'" value="dark" />
          </el-select>
          <el-button size="small" :disabled="!renderedSvg" @click="copy(code)">{{ isEn ? 'Copy Code' : '复制代码' }}</el-button>
          <el-button size="small" :disabled="!renderedSvg" @click="downloadSvg">{{ isEn ? 'Export SVG' : '导出 SVG' }}</el-button>
          <el-button size="small" type="primary" :disabled="!renderedSvg" @click="downloadPng">
            {{ isEn ? 'Export HD PNG' : '导出高清 PNG' }}
          </el-button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <!-- 左侧源码 -->
        <div class="flex flex-col gap-2">
          <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Mermaid Code' : 'Mermaid 代码' }}</span>
          <el-input
            v-model="code"
            type="textarea"
            :rows="18"
            :placeholder="isEn ? 'Enter Mermaid syntax...' : '输入 Mermaid 语法...'"
            class="font-mono text-sm"
          />
          <el-alert v-if="renderError" :title="renderError" type="error" :closable="false" show-icon />
        </div>

        <!-- 右侧实时预览 -->
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Live Preview' : '实时预览' }}</span>
            <div class="flex items-center gap-1">
              <el-button size="small" @click="zoom = Math.max(50, zoom - 15)">-</el-button>
              <span class="text-xs font-mono w-12 text-center">{{ zoom }}%</span>
              <el-button size="small" @click="zoom = Math.min(200, zoom + 15)">+</el-button>
              <el-button size="small" @click="zoom = 100">{{ isEn ? 'Reset' : '重置' }}</el-button>
            </div>
          </div>
          <div
            class="flex-1 min-h-[380px] overflow-auto rounded-xl border border-gray-200 dark:border-slate-700 p-4 flex items-center justify-center"
            :class="theme === 'dark' ? 'bg-slate-800' : 'bg-gray-50'"
          >
            <div
              v-if="renderedSvg"
              :style="{ transform: `scale(${zoom / 100})`, transformOrigin: 'center top' }"
              class="transition-transform"
              v-html="renderedSvg"
            />
            <span v-else class="text-sm text-gray-400">{{ isEn ? 'Enter Mermaid code on the left to preview the diagram' : '在左侧输入 Mermaid 代码以预览图表' }}</span>
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Description' : '功能说明'">
      <el-text>
        {{ isEn
          ? 'Write and render Mermaid diagrams in real time. Includes built-in templates for flowcharts, sequence diagrams, ER diagrams, Gantt charts, and mindmaps, with theme switching and 2x HD PNG / SVG export — ideal for pasting AI-generated Mermaid code.'
          : '在线编写与实时渲染 Mermaid 图表，内置流程图、时序图、ER 图、甘特图、思维导图模板，支持多主题切换与 2 倍高清 PNG / SVG 导出，适合直接粘贴 AI 生成的 Mermaid 代码出图。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
