<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { consumeTransfer } from '@/utils/tool-transfer'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: 'JSON 转代码类型',
})

type TargetLang = 'ts-interface' | 'ts-type' | 'go' | 'java' | 'python' | 'zod'

const SAMPLE_JSON = `{
  "code": 200,
  "message": "success",
  "data": {
    "id": 10086,
    "username": "antigravity",
    "email": "dev@example.com",
    "isActive": true,
    "score": 98.5,
    "avatar": null,
    "roles": ["admin", "editor"],
    "profile": {
      "nickname": "一方开发者",
      "age": 28,
      "socialLinks": [
        { "platform": "github", "url": "https://github.com/example" }
      ]
    }
  }
}`

const jsonInput = ref(SAMPLE_JSON)
const targetLang = ref<TargetLang>('ts-interface')
const rootName = ref('Root')
const optionalFields = ref(false)
const goOmitEmpty = ref(false)
const parseError = ref('')

const langOptions: { value: TargetLang; label: string; ext: string }[] = [
  { value: 'ts-interface', label: 'TypeScript Interface', ext: 'ts' },
  { value: 'ts-type', label: 'TypeScript Type', ext: 'ts' },
  { value: 'go', label: 'Go Struct', ext: 'go' },
  { value: 'java', label: 'Java Class', ext: 'java' },
  { value: 'python', label: 'Python Dataclass', ext: 'py' },
  { value: 'zod', label: 'Zod Schema', ext: 'ts' },
]

function toPascalCase(str: string): string {
  const cleaned = str.replace(/[^a-zA-Z0-9]+/g, ' ').trim()
  if (!cleaned) return 'Item'
  return cleaned
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
}

function toCamelCase(str: string): string {
  const p = toPascalCase(str)
  return p.charAt(0).toLowerCase() + p.slice(1)
}

function toSnakeCase(str: string): string {
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase() || 'field'
}

function singularize(name: string): string {
  if (name.endsWith('ies') && name.length > 3) return name.slice(0, -3) + 'y'
  if (name.endsWith('s') && !name.endsWith('ss') && name.length > 2) return name.slice(0, -1)
  return name + 'Item'
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function mergeObjectArray(arr: Record<string, unknown>[]): Record<string, unknown> {
  const merged: Record<string, unknown> = {}
  for (const item of arr) {
    for (const [k, v] of Object.entries(item)) {
      if (!(k in merged) || merged[k] === null || merged[k] === undefined) {
        merged[k] = v
      }
    }
  }
  return merged
}

// TypeScript 生成器
function generateTS(data: unknown, name: string, useType: boolean, optional: boolean): string {
  const defs: string[] = []
  const usedNames = new Set<string>()

  const uniqueName = (base: string) => {
    let n = toPascalCase(base)
    if (!usedNames.has(n)) {
      usedNames.add(n)
      return n
    }
    let idx = 2
    while (usedNames.has(`${n}${idx}`)) idx++
    const finalName = `${n}${idx}`
    usedNames.add(finalName)
    return finalName
  }

  const inferType = (val: unknown, hint: string): string => {
    if (val === null) return 'null'
    if (val === undefined) return 'unknown'
    if (typeof val === 'string') return 'string'
    if (typeof val === 'number') return 'number'
    if (typeof val === 'boolean') return 'boolean'
    if (Array.isArray(val)) {
      if (val.length === 0) return 'unknown[]'
      const objItems = val.filter(isPlainObject)
      if (objItems.length === val.length) {
        const merged = mergeObjectArray(objItems)
        const itemType = inferObject(merged, singularize(hint))
        return `${itemType}[]`
      }
      const types = Array.from(new Set(val.map((item) => inferType(item, singularize(hint)))))
      return types.length === 1 ? `${types[0]}[]` : `(${types.join(' | ')})[]`
    }
    if (isPlainObject(val)) {
      return inferObject(val, hint)
    }
    return 'unknown'
  }

  const inferObject = (obj: Record<string, unknown>, hint: string): string => {
    const typeName = uniqueName(hint)
    const lines = Object.entries(obj).map(([k, v]) => {
      const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : JSON.stringify(k)
      const t = inferType(v, k)
      const opt = optional || v === null ? '?' : ''
      return `  ${safeKey}${opt}: ${t};`
    })
    if (useType) {
      defs.push(`export type ${typeName} = {\n${lines.join('\n')}\n};`)
    } else {
      defs.push(`export interface ${typeName} {\n${lines.join('\n')}\n}`)
    }
    return typeName
  }

  const rootTypeName = toPascalCase(name || 'Root')
  if (isPlainObject(data)) {
    inferObject(data, rootTypeName)
  } else {
    const t = inferType(data, rootTypeName)
    defs.push(`export type ${rootTypeName} = ${t};`)
  }
  return defs.reverse().join('\n\n')
}

// Go Struct 生成器
function generateGo(data: unknown, name: string, omitEmpty: boolean): string {
  const defs: string[] = []
  const usedNames = new Set<string>()

  const uniqueName = (base: string) => {
    let n = toPascalCase(base)
    if (!usedNames.has(n)) {
      usedNames.add(n)
      return n
    }
    let idx = 2
    while (usedNames.has(`${n}${idx}`)) idx++
    const finalName = `${n}${idx}`
    usedNames.add(finalName)
    return finalName
  }

  const inferType = (val: unknown, hint: string): string => {
    if (val === null || val === undefined) return 'any'
    if (typeof val === 'string') return 'string'
    if (typeof val === 'boolean') return 'bool'
    if (typeof val === 'number') return Number.isInteger(val) ? 'int64' : 'float64'
    if (Array.isArray(val)) {
      if (val.length === 0) return '[]any'
      const objItems = val.filter(isPlainObject)
      if (objItems.length === val.length) {
        return `[]${inferStruct(mergeObjectArray(objItems), singularize(hint))}`
      }
      const types = Array.from(new Set(val.map((item) => inferType(item, singularize(hint)))))
      return `[]${types.length === 1 ? types[0] : 'any'}`
    }
    if (isPlainObject(val)) {
      return inferStruct(val, hint)
    }
    return 'any'
  }

  const inferStruct = (obj: Record<string, unknown>, hint: string): string => {
    const structName = uniqueName(hint)
    const lines = Object.entries(obj).map(([k, v]) => {
      const fieldName = toPascalCase(k)
      const t = inferType(v, k)
      const tagSuffix = omitEmpty ? ',omitempty' : ''
      return `\t${fieldName} ${t} \`json:"${k}${tagSuffix}"\``
    })
    defs.push(`type ${structName} struct {\n${lines.join('\n')}\n}`)
    return structName
  }

  const rootTypeName = toPascalCase(name || 'Root')
  if (isPlainObject(data)) {
    inferStruct(data, rootTypeName)
  } else {
    defs.push(`type ${rootTypeName} ${inferType(data, rootTypeName)}`)
  }
  return defs.reverse().join('\n\n')
}

// Java Class 生成器
function generateJava(data: unknown, name: string): string {
  const defs: string[] = []
  const usedNames = new Set<string>()

  const uniqueName = (base: string) => {
    let n = toPascalCase(base)
    if (!usedNames.has(n)) {
      usedNames.add(n)
      return n
    }
    let idx = 2
    while (usedNames.has(`${n}${idx}`)) idx++
    const finalName = `${n}${idx}`
    usedNames.add(finalName)
    return finalName
  }

  const inferType = (val: unknown, hint: string): string => {
    if (val === null || val === undefined) return 'Object'
    if (typeof val === 'string') return 'String'
    if (typeof val === 'boolean') return 'Boolean'
    if (typeof val === 'number') return Number.isInteger(val) ? 'Long' : 'Double'
    if (Array.isArray(val)) {
      if (val.length === 0) return 'List<Object>'
      const objItems = val.filter(isPlainObject)
      if (objItems.length === val.length) {
        return `List<${inferClass(mergeObjectArray(objItems), singularize(hint))}>`
      }
      const types = Array.from(new Set(val.map((item) => inferType(item, singularize(hint)))))
      return `List<${types.length === 1 ? types[0] : 'Object'}>`
    }
    if (isPlainObject(val)) {
      return inferClass(val, hint)
    }
    return 'Object'
  }

  const inferClass = (obj: Record<string, unknown>, hint: string): string => {
    const className = uniqueName(hint)
    const lines = Object.entries(obj).map(([k, v]) => {
      const fieldName = toCamelCase(k)
      const t = inferType(v, k)
      return `    private ${t} ${fieldName};`
    })
    defs.push(`public class ${className} {\n${lines.join('\n')}\n}`)
    return className
  }

  const rootTypeName = toPascalCase(name || 'Root')
  if (isPlainObject(data)) {
    inferClass(data, rootTypeName)
  } else {
    defs.push(`// Top-level type: ${inferType(data, rootTypeName)}`)
  }
  return `import java.util.List;\n\n` + defs.reverse().join('\n\n')
}

// Python Dataclass 生成器
function generatePython(data: unknown, name: string): string {
  const defs: string[] = []
  const usedNames = new Set<string>()

  const uniqueName = (base: string) => {
    let n = toPascalCase(base)
    if (!usedNames.has(n)) {
      usedNames.add(n)
      return n
    }
    let idx = 2
    while (usedNames.has(`${n}${idx}`)) idx++
    const finalName = `${n}${idx}`
    usedNames.add(finalName)
    return finalName
  }

  const inferType = (val: unknown, hint: string): string => {
    if (val === null || val === undefined) return 'Optional[Any]'
    if (typeof val === 'string') return 'str'
    if (typeof val === 'boolean') return 'bool'
    if (typeof val === 'number') return Number.isInteger(val) ? 'int' : 'float'
    if (Array.isArray(val)) {
      if (val.length === 0) return 'List[Any]'
      const objItems = val.filter(isPlainObject)
      if (objItems.length === val.length) {
        return `List[${inferClass(mergeObjectArray(objItems), singularize(hint))}]`
      }
      const types = Array.from(new Set(val.map((item) => inferType(item, singularize(hint)))))
      return `List[${types.length === 1 ? types[0] : 'Any'}]`
    }
    if (isPlainObject(val)) {
      return inferClass(val, hint)
    }
    return 'Any'
  }

  const inferClass = (obj: Record<string, unknown>, hint: string): string => {
    const className = uniqueName(hint)
    const entries = Object.entries(obj)
    const lines = entries.length
      ? entries.map(([k, v]) => `    ${toSnakeCase(k)}: ${inferType(v, k)}`)
      : ['    pass']
    defs.push(`@dataclass\nclass ${className}:\n${lines.join('\n')}`)
    return className
  }

  const rootTypeName = toPascalCase(name || 'Root')
  if (isPlainObject(data)) {
    inferClass(data, rootTypeName)
  } else {
    defs.push(`${rootTypeName} = ${inferType(data, rootTypeName)}`)
  }
  return `from dataclasses import dataclass\nfrom typing import Any, List, Optional\n\n` + defs.join('\n\n')
}

// Zod Schema 生成器
function generateZod(data: unknown, name: string, optional: boolean): string {
  const inferSchema = (val: unknown, indent: string): string => {
    if (val === null) return 'z.null()'
    if (val === undefined) return 'z.unknown()'
    if (typeof val === 'string') return 'z.string()'
    if (typeof val === 'number') return 'z.number()'
    if (typeof val === 'boolean') return 'z.boolean()'
    if (Array.isArray(val)) {
      if (val.length === 0) return 'z.array(z.unknown())'
      const objItems = val.filter(isPlainObject)
      if (objItems.length === val.length) {
        return `z.array(${inferSchema(mergeObjectArray(objItems), indent)})`
      }
      const first = inferSchema(val[0], indent)
      return `z.array(${first})`
    }
    if (isPlainObject(val)) {
      const nextIndent = indent + '  '
      const entries = Object.entries(val).map(([k, v]) => {
        const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : JSON.stringify(k)
        let expr = inferSchema(v, nextIndent)
        if (optional || v === null) expr += '.optional()'
        return `${nextIndent}${safeKey}: ${expr},`
      })
      return `z.object({\n${entries.join('\n')}\n${indent}})`
    }
    return 'z.unknown()'
  }

  const schemaName = `${toCamelCase(name || 'Root')}Schema`
  const typeName = toPascalCase(name || 'Root')
  const body = inferSchema(data, '')
  return `import { z } from 'zod';\n\nexport const ${schemaName} = ${body};\n\nexport type ${typeName} = z.infer<typeof ${schemaName}>;`
}

const outputCode = computed(() => {
  const raw = jsonInput.value.trim()
  if (!raw) {
    parseError.value = ''
    return ''
  }
  try {
    const parsed = JSON.parse(raw)
    parseError.value = ''
    switch (targetLang.value) {
      case 'ts-interface':
        return generateTS(parsed, rootName.value, false, optionalFields.value)
      case 'ts-type':
        return generateTS(parsed, rootName.value, true, optionalFields.value)
      case 'go':
        return generateGo(parsed, rootName.value, goOmitEmpty.value)
      case 'java':
        return generateJava(parsed, rootName.value)
      case 'python':
        return generatePython(parsed, rootName.value)
      case 'zod':
        return generateZod(parsed, rootName.value, optionalFields.value)
    }
  } catch (e: any) {
    parseError.value = isEn.value ? `JSON parse failed: ${e?.message || e}` : `JSON 解析失败：${e?.message || e}`
    return ''
  }
})

const formatJson = () => {
  try {
    const parsed = JSON.parse(jsonInput.value)
    jsonInput.value = JSON.stringify(parsed, null, 2)
    ElMessage.success(isEn.value ? 'JSON formatted' : '已格式化 JSON')
  } catch {
    ElMessage.error(isEn.value ? 'Please enter valid JSON' : '请输入有效的 JSON')
  }
}

const loadSample = () => {
  jsonInput.value = SAMPLE_JSON
}

const copyOutput = () => {
  if (!outputCode.value) return
  copy(outputCode.value)
}

const downloadOutput = () => {
  if (!outputCode.value) return
  const ext = langOptions.find((l) => l.value === targetLang.value)?.ext || 'txt'
  const blob = new Blob([outputCode.value], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${toPascalCase(rootName.value || 'Root')}.${ext}`
  a.click()
  URL.revokeObjectURL(url)
}

onMounted(() => {
  const incoming = consumeTransfer('/json-to-types')
  if (incoming?.text) {
    jsonInput.value = incoming.text
    ElMessage.success(isEn.value ? `Received JSON from “${incoming.from || 'upstream tool'}”` : `已接收来自「${incoming.from || '上游工具'}」的 JSON 数据`)
  }
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'JSON to Types' : info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <!-- 顶部控制栏 -->
      <div class="flex flex-wrap items-center gap-3 justify-between">
        <div class="flex flex-wrap items-center gap-2">
          <el-radio-group v-model="targetLang" size="small">
            <el-radio-button v-for="lang in langOptions" :key="lang.value" :label="lang.value">
              {{ lang.label }}
            </el-radio-button>
          </el-radio-group>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-1.5 text-sm">
            <span class="text-gray-500">{{ isEn ? 'Root Name:' : '根类型名:' }}</span>
            <el-input v-model="rootName" size="small" style="width: 120px" placeholder="Root" />
          </div>
          <el-checkbox
            v-if="targetLang === 'ts-interface' || targetLang === 'ts-type' || targetLang === 'zod'"
            v-model="optionalFields"
            size="small"
          >
            {{ isEn ? 'All fields optional' : '字段全部可选' }}
          </el-checkbox>
          <el-checkbox v-if="targetLang === 'go'" v-model="goOmitEmpty" size="small">
            {{ isEn ? 'Add omitempty' : '添加 omitempty' }}
          </el-checkbox>
        </div>
      </div>

      <!-- 双栏编辑区 -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Input JSON' : '输入 JSON' }}</span>
            <div class="flex gap-2">
              <el-button size="small" @click="formatJson">{{ isEn ? 'Format' : '格式化' }}</el-button>
              <el-button size="small" @click="loadSample">{{ isEn ? 'Load Sample' : '加载示例' }}</el-button>
              <el-button size="small" @click="jsonInput = ''">{{ isEn ? 'Clear' : '清空' }}</el-button>
            </div>
          </div>
          <el-input
            v-model="jsonInput"
            type="textarea"
            :rows="18"
            :placeholder="isEn ? 'Paste JSON data here...' : '在此粘贴 JSON 数据...'"
            class="font-mono text-sm"
          />
          <el-alert v-if="parseError" :title="parseError" type="error" :closable="false" show-icon />
        </div>

        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Generated Code' : '生成结果' }}</span>
            <div class="flex gap-2">
              <el-button size="small" type="primary" :disabled="!outputCode" @click="copyOutput">
                {{ isEn ? 'Copy Code' : '复制代码' }}
              </el-button>
              <el-button size="small" :disabled="!outputCode" @click="downloadOutput">
                {{ isEn ? 'Download' : '下载文件' }}
              </el-button>
            </div>
          </div>
          <el-input
            :model-value="outputCode"
            type="textarea"
            :rows="18"
            readonly
            :placeholder="isEn ? 'Generated type definitions will appear here...' : '生成的代码类型将显示在这里...'"
            class="font-mono text-sm"
          />
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn ? 'Paste any JSON payload to recursively infer nested objects and arrays and generate TypeScript Interface/Type, Go Struct, Java Class, Python Dataclass, or Zod Schema. Runs 100% locally in your browser.' : '粘贴任意接口返回的 JSON 数据，自动递归推断嵌套对象与数组结构，一键生成 TypeScript Interface/Type、Go Struct、Java Class、Python Dataclass 以及 Zod Schema。纯前端本地解析，数据不上传服务器。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
