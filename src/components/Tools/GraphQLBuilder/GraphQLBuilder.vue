<script setup lang="ts">
import { computed, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = computed(() => ({
  title: isEn.value ? 'GraphQL Query Builder' : 'GraphQL 查询构建器',
}))

type OperationType = 'query' | 'mutation' | 'subscription'

interface VariableItem {
  name: string
  type: string
  defaultValue: string
}

interface ArgItem {
  key: string
  value: string
}

interface FieldItem {
  name: string
  alias: string
  subFields: string
}

const operationType = ref<OperationType>('query')
const operationName = ref('GetUser')
const rootField = ref('user')
const variables = ref<VariableItem[]>([
  { name: 'id', type: 'ID!', defaultValue: '' },
])
const args = ref<ArgItem[]>([
  { key: 'id', value: '$id' },
])
const fields = ref<FieldItem[]>([
  { name: 'id', alias: '', subFields: '' },
  { name: 'name', alias: '', subFields: '' },
  { name: 'email', alias: '', subFields: '' },
  { name: 'posts', alias: '', subFields: 'id, title, createdAt' },
])
const variablesJson = ref('{\n  "id": "1"\n}')

const addVariable = () => {
  variables.value.push({ name: '', type: 'String', defaultValue: '' })
}
const removeVariable = (index: number) => {
  variables.value.splice(index, 1)
}

const addArg = () => {
  args.value.push({ key: '', value: '' })
}
const removeArg = (index: number) => {
  args.value.splice(index, 1)
}

const addField = () => {
  fields.value.push({ name: '', alias: '', subFields: '' })
}
const removeField = (index: number) => {
  fields.value.splice(index, 1)
}

const generatedQuery = computed(() => {
  const validVars = variables.value.filter((v) => v.name.trim() && v.type.trim())
  const varStr = validVars.length
    ? `(${validVars
        .map((v) => {
          const name = v.name.trim().replace(/^\$/, '')
          const def = v.defaultValue.trim() ? ` = ${v.defaultValue.trim()}` : ''
          return `$${name}: ${v.type.trim()}${def}`
        })
        .join(', ')})`
    : ''

  const opName = operationName.value.trim() ? ` ${operationName.value.trim()}` : ''
  const header = `${operationType.value}${opName}${varStr}`

  const validArgs = args.value.filter((a) => a.key.trim() && a.value.trim())
  const argStr = validArgs.length
    ? `(${validArgs.map((a) => `${a.key.trim()}: ${a.value.trim()}`).join(', ')})`
    : ''

  const fieldLines = fields.value
    .filter((f) => f.name.trim())
    .map((f) => {
      const prefix = f.alias.trim() ? `${f.alias.trim()}: ${f.name.trim()}` : f.name.trim()
      const subs = f.subFields
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean)
      if (!subs.length) {
        return `    ${prefix}`
      }
      return `    ${prefix} {\n${subs.map((s) => `      ${s}`).join('\n')}\n    }`
    })

  const root = rootField.value.trim() || 'data'
  const body = fieldLines.length ? fieldLines.join('\n') : '    id'
  return `${header} {\n  ${root}${argStr} {\n${body}\n  }\n}`
})

const generatedPayload = computed(() => {
  let parsedVars: Record<string, unknown> = {}
  if (variablesJson.value.trim()) {
    try {
      parsedVars = JSON.parse(variablesJson.value)
    } catch {
      parsedVars = {}
    }
  }
  return JSON.stringify(
    {
      query: generatedQuery.value,
      variables: parsedVars,
    },
    null,
    2,
  )
})

const copyQuery = () => copy(generatedQuery.value)
const copyPayload = () => copy(generatedPayload.value)

const resetExample = () => {
  operationType.value = 'query'
  operationName.value = 'GetUser'
  rootField.value = 'user'
  variables.value = [{ name: 'id', type: 'ID!', defaultValue: '' }]
  args.value = [{ key: 'id', value: '$id' }]
  fields.value = [
    { name: 'id', alias: '', subFields: '' },
    { name: 'name', alias: '', subFields: '' },
    { name: 'email', alias: '', subFields: '' },
    { name: 'posts', alias: '', subFields: 'id, title, createdAt' },
  ]
  variablesJson.value = '{\n  "id": "1"\n}'
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white space-y-5">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <div class="text-body-sm text-gray-600 mb-1">{{ isEn ? 'Operation Type' : '操作类型' }}</div>
          <el-select v-model="operationType" class="w-full">
            <el-option label="query" value="query" />
            <el-option label="mutation" value="mutation" />
            <el-option label="subscription" value="subscription" />
          </el-select>
        </div>
        <div>
          <div class="text-body-sm text-gray-600 mb-1">{{ isEn ? 'Operation Name' : '操作名称' }}</div>
          <el-input v-model="operationName" :placeholder="isEn ? 'e.g. GetUser' : '如 GetUser'" />
        </div>
        <div>
          <div class="text-body-sm text-gray-600 mb-1">{{ isEn ? 'Root Field' : '根字段名' }}</div>
          <el-input v-model="rootField" :placeholder="isEn ? 'e.g. user' : '如 user'" />
        </div>
      </div>

      <!-- 变量定义 -->
      <div>
        <div class="flex items-center justify-between mb-2">
          <span class="text-body-sm font-medium text-gray-700">{{ isEn ? 'Variables' : '变量定义 (Variables)' }}</span>
          <el-button size="small" @click="addVariable">{{ isEn ? 'Add Variable' : '添加变量' }}</el-button>
        </div>
        <div v-for="(v, idx) in variables" :key="idx" class="flex gap-2 mb-2">
          <el-input v-model="v.name" :placeholder="isEn ? 'Variable name (without $)' : '变量名（不含 $）'" />
          <el-input v-model="v.type" :placeholder="isEn ? 'Type (e.g. ID!)' : '类型（如 ID!）'" />
          <el-input v-model="v.defaultValue" :placeholder="isEn ? 'Default value (optional)' : '默认值（可选）'" />
          <el-button type="danger" plain @click="removeVariable(idx)">{{ isEn ? 'Delete' : '删除' }}</el-button>
        </div>
      </div>

      <!-- 根字段参数 -->
      <div>
        <div class="flex items-center justify-between mb-2">
          <span class="text-body-sm font-medium text-gray-700">{{ isEn ? 'Arguments' : '字段参数 (Arguments)' }}</span>
          <el-button size="small" @click="addArg">{{ isEn ? 'Add Argument' : '添加参数' }}</el-button>
        </div>
        <div v-for="(a, idx) in args" :key="idx" class="flex gap-2 mb-2">
          <el-input v-model="a.key" :placeholder="isEn ? 'Argument name (e.g. id)' : '参数名（如 id）'" />
          <el-input v-model="a.value" :placeholder="isEn ? 'Value (e.g. $id or “abc”)' : '参数值（如 $id 或 “abc”）'" />
          <el-button type="danger" plain @click="removeArg(idx)">{{ isEn ? 'Delete' : '删除' }}</el-button>
        </div>
      </div>

      <!-- 返回字段 -->
      <div>
        <div class="flex items-center justify-between mb-2">
          <span class="text-body-sm font-medium text-gray-700">{{ isEn ? 'Selection Set' : '返回字段 (Selection Set)' }}</span>
          <el-button size="small" @click="addField">{{ isEn ? 'Add Field' : '添加字段' }}</el-button>
        </div>
        <div v-for="(f, idx) in fields" :key="idx" class="flex gap-2 mb-2">
          <el-input v-model="f.name" :placeholder="isEn ? 'Field name' : '字段名'" />
          <el-input v-model="f.alias" :placeholder="isEn ? 'Alias (optional)' : '别名（可选）'" />
          <el-input v-model="f.subFields" :placeholder="isEn ? 'Sub-fields (comma-separated, optional)' : '子字段（逗号分隔，可选）'" />
          <el-button type="danger" plain @click="removeField(idx)">{{ isEn ? 'Delete' : '删除' }}</el-button>
        </div>
      </div>

      <!-- 变量值 JSON -->
      <div>
        <div class="text-body-sm font-medium text-gray-700 mb-1">Variables JSON</div>
        <el-input v-model="variablesJson" type="textarea" :rows="3" placeholder='{"id": "1"}' />
      </div>

      <!-- 输出结果 -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <div class="flex items-center justify-between mb-2">
            <span class="text-body-sm font-medium text-gray-700">{{ isEn ? 'Generated GraphQL' : '生成的 GraphQL' }}</span>
            <div class="flex gap-2">
              <el-button size="small" @click="resetExample">{{ isEn ? 'Reset Example' : '重置示例' }}</el-button>
              <el-button size="small" type="primary" @click="copyQuery">{{ isEn ? 'Copy Query' : '复制 Query' }}</el-button>
            </div>
          </div>
          <el-input :model-value="generatedQuery" type="textarea" :rows="10" readonly />
        </div>
        <div>
          <div class="flex items-center justify-between mb-2">
            <span class="text-body-sm font-medium text-gray-700">HTTP Request Payload (JSON)</span>
            <el-button size="small" type="primary" @click="copyPayload">{{ isEn ? 'Copy JSON' : '复制 JSON' }}</el-button>
          </div>
          <el-input :model-value="generatedPayload" type="textarea" :rows="10" readonly />
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn
          ? 'Visually build GraphQL query, mutation, and subscription operations with variables, arguments, field aliases, and nested sub-fields, while generating a ready-to-use JSON payload for HTTP POST requests.'
          : '可视化构建 GraphQL query / mutation / subscription 语句，支持变量定义、参数绑定、字段别名与嵌套子字段，并同步生成可直接用于 POST 请求的 JSON Payload。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
