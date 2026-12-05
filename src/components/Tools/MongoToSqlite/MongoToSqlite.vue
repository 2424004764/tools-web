<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import { watchDebounced } from '@vueuse/core'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { ElMessage } from 'element-plus'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

type InputFormat = 'jsonArray' | 'ndjson'
type SqliteType = 'TEXT' | 'INTEGER' | 'REAL'

interface ColumnDef {
  name: string
  originalName: string
  type: SqliteType
  isPrimaryKey: boolean
  included: boolean
}

const info = reactive({ title: computed(() => isEn.value ? 'MongoDB JSON to SQLite SQL' : 'MongoDB JSON 转 SQLite SQL') })

const inputFormat = ref<InputFormat>('jsonArray')
const tableName = ref('data')
const inputJSON = ref('')
const options = reactive({
  flattenObjects: false,
  storeComplexAsJson: true,
  addIdAsPrimaryKey: true,
})

const schemaPreview = ref<ColumnDef[]>([])
const errorMessage = ref('')
const statusMessage = ref('')
const rowStats = ref({ total: 0, columns: 0 })
const outputSQL = ref('')

const allFieldsSelected = computed({
  get: () => schemaPreview.value.length > 0 && schemaPreview.value.every(c => c.included),
  set: (val: boolean) => { schemaPreview.value.forEach(c => c.included = val) },
})

const includedColumns = computed(() => schemaPreview.value.filter(c => c.included))

// --- Parse MongoDB JSON ---
function parseMongoJSON(input: string, format: InputFormat): object[] {
  const trimmed = input.trim()
  if (!trimmed) return []

  if (format === 'jsonArray') {
    const parsed = JSON.parse(trimmed)
    if (!Array.isArray(parsed)) throw new Error(isEn.value ? 'JSON Array format requires an array input' : 'JSON 数组格式需要输入一个数组')
    return parsed.filter((doc: any) => doc && typeof doc === 'object' && !Array.isArray(doc))
  }

  const lines = trimmed.split('\n').filter(line => line.trim())
  const docs: object[] = []
  for (let i = 0; i < lines.length; i++) {
    try {
      const doc = JSON.parse(lines[i].trim())
      if (doc && typeof doc === 'object' && !Array.isArray(doc)) {
        docs.push(doc)
      }
    } catch (e: any) {
      throw new Error(isEn.value ? `Line ${i + 1} parse error: ${e.message}` : `第 ${i + 1} 行解析失败: ${e.message}`)
    }
  }
  return docs
}

// --- Normalize MongoDB Extended JSON ---
function normalizeMongoExtendedJSON(value: any): any {
  if (value === null || value === undefined) return null
  if (typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(normalizeMongoExtendedJSON)

  if (value.$oid) return value.$oid
  if (value.$date) {
    if (typeof value.$date === 'string') return value.$date
    if (value.$date.$numberLong) return new Date(Number(value.$date.$numberLong)).toISOString()
    return String(value.$date)
  }
  if (value.$numberInt) return parseInt(value.$numberInt, 10)
  if (value.$numberLong) return Number(value.$numberLong)
  if (value.$numberDouble) return parseFloat(value.$numberDouble)
  if (value.$numberDecimal) return parseFloat(value.$numberDecimal)
  if (value.$binary) return value.$binary
  if (value.$regex) return value.$regex
  if (value.$timestamp) return String(value.$timestamp)
  if (value.$uuid) return value.$uuid
  if (value.$undefined !== undefined) return null

  const result: Record<string, any> = {}
  for (const [k, v] of Object.entries(value)) {
    result[k] = normalizeMongoExtendedJSON(v)
  }
  return result
}

// --- Flatten nested objects ---
function flattenObject(obj: any, prefix: string = ''): Record<string, any> {
  const result: Record<string, any> = {}
  for (const [key, value] of Object.entries(obj)) {
    const newKey = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value, newKey))
    } else {
      result[newKey] = value
    }
  }
  return result
}

// --- Sanitize column name ---
function sanitizeColumnName(name: string): string {
  let sanitized = name.replace(/\./g, '_').replace(/[^a-zA-Z0-9_]/g, '_')
  if (/^\d/.test(sanitized)) sanitized = '_' + sanitized
  return sanitized
}

// --- Escape SQL string ---
function escapeSQL(value: any): string {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'boolean') return value ? '1' : '0'
  if (typeof value === 'number') return String(value)
  const str = String(value)
  return "'" + str.replace(/'/g, "''") + "'"
}

// --- Infer SQLite schema ---
function inferSchema(docs: object[], opts: { flattenObjects: boolean; addIdAsPrimaryKey: boolean }): ColumnDef[] {
  const columnMap = new Map<string, Set<SqliteType>>()

  for (const doc of docs) {
    const flatDoc = opts.flattenObjects ? flattenObject(doc) : doc
    for (const [key, value] of Object.entries(flatDoc as Record<string, any>)) {
      if (!columnMap.has(key)) columnMap.set(key, new Set())
      const types = columnMap.get(key)!

      if (value === null || value === undefined) continue
      if (typeof value === 'boolean') types.add('INTEGER')
      else if (typeof value === 'number') types.add(Number.isInteger(value) ? 'INTEGER' : 'REAL')
      else if (typeof value === 'string') types.add('TEXT')
      else if (Array.isArray(value)) types.add('TEXT')
      else if (typeof value === 'object') types.add('TEXT')
    }
  }

  const columns: ColumnDef[] = []
  for (const [name, types] of columnMap) {
    let resolvedType: SqliteType = 'TEXT'
    if (types.has('TEXT')) resolvedType = 'TEXT'
    else if (types.has('REAL')) resolvedType = 'REAL'
    else if (types.has('INTEGER')) resolvedType = 'INTEGER'

    columns.push({
      name,
      originalName: name,
      type: resolvedType,
      isPrimaryKey: opts.addIdAsPrimaryKey && name === '_id',
      included: true,
    })
  }

  return columns
}

// --- Generate SQL statements ---
function generateSQL(
  docs: object[],
  tblName: string,
  columns: ColumnDef[],
  opts: { flattenObjects: boolean; storeComplexAsJson: boolean }
): string {
  const safeTableName = tblName.replace(/[^a-zA-Z0-9_]/g, '_') || 'data'
  const lines: string[] = []

  // CREATE TABLE
  const colDefs = columns.map(c => {
    const colName = sanitizeColumnName(c.name)
    const pk = c.isPrimaryKey ? ' PRIMARY KEY' : ''
    return `  "${colName}" ${c.type}${pk}`
  }).join(',\n')
  lines.push(`CREATE TABLE IF NOT EXISTS "${safeTableName}" (\n${colDefs}\n);`)
  lines.push('')

  // INSERT statements
  const colNames = columns.map(c => `"${sanitizeColumnName(c.name)}"`).join(', ')
  for (const doc of docs) {
    const flatDoc = opts.flattenObjects ? flattenObject(doc) : doc
    const values = columns.map(col => {
      let value = (flatDoc as Record<string, any>)[col.originalName]
      value = normalizeMongoExtendedJSON(value)

      if (value === null || value === undefined) return 'NULL'
      if (typeof value === 'boolean') return value ? '1' : '0'
      if (typeof value === 'number') return String(value)
      if (Array.isArray(value)) {
        const str = opts.storeComplexAsJson ? JSON.stringify(value) : String(value)
        return escapeSQL(str)
      }
      if (typeof value === 'object') {
        const str = opts.storeComplexAsJson ? JSON.stringify(value) : String(value)
        return escapeSQL(str)
      }
      return escapeSQL(value)
    }).join(', ')
    lines.push(`INSERT INTO "${safeTableName}" (${colNames}) VALUES (${values});`)
  }

  return lines.join('\n')
}

// --- Update schema preview ---
function updateSchemaPreview() {
  if (!inputJSON.value.trim()) {
    schemaPreview.value = []
    rowStats.value = { total: 0, columns: 0 }
    errorMessage.value = ''
    return
  }
  try {
    const docs = parseMongoJSON(inputJSON.value, inputFormat.value)
    const normalized = docs.map(d => normalizeMongoExtendedJSON(d))
    const cols = inferSchema(normalized, {
      flattenObjects: options.flattenObjects,
      addIdAsPrimaryKey: options.addIdAsPrimaryKey,
    })
    schemaPreview.value = cols
    rowStats.value = { total: docs.length, columns: cols.length }
    errorMessage.value = ''
  } catch (e: any) {
    errorMessage.value = e.message
    schemaPreview.value = []
    rowStats.value = { total: 0, columns: 0 }
  }
}

// --- Schema preview (debounced) ---
watchDebounced(
  [inputJSON, inputFormat],
  () => updateSchemaPreview(),
  { debounce: 500 }
)

watchDebounced(
  [() => options.flattenObjects, () => options.addIdAsPrimaryKey],
  () => updateSchemaPreview(),
  { debounce: 300 }
)

// --- Main convert ---
function convert() {
  if (!inputJSON.value.trim()) {
    ElMessage.warning(isEn.value ? 'Please enter MongoDB JSON data' : '请输入 MongoDB JSON 数据')
    return
  }

  const selectedCols = includedColumns.value
  if (selectedCols.length === 0) {
    ElMessage.warning(isEn.value ? 'Please select at least one field' : '请至少选择一个字段')
    return
  }

  try {
    const docs = parseMongoJSON(inputJSON.value, inputFormat.value)
    if (docs.length === 0) {
      ElMessage.warning(isEn.value ? 'No valid records parsed' : '未解析到有效数据')
      return
    }

    const normalized = docs.map(d => normalizeMongoExtendedJSON(d))
    const sql = generateSQL(normalized, tableName.value, selectedCols, options)
    outputSQL.value = sql
    statusMessage.value = isEn.value ? `Generated SQL: CREATE TABLE + ${docs.length} INSERT statements` : `已生成 SQL：CREATE TABLE + ${docs.length} 条 INSERT 语句`
    ElMessage.success(isEn.value ? `Converted ${docs.length} record(s)` : `成功转换 ${docs.length} 条记录`)
  } catch (e: any) {
    errorMessage.value = e.message || (isEn.value ? 'Conversion failed' : '转换失败')
    ElMessage.error(errorMessage.value)
  }
}

function downloadSQL() {
  if (!outputSQL.value) {
    ElMessage.warning(isEn.value ? 'Please convert to SQL first' : '请先转换生成 SQL')
    return
  }
  const blob = new Blob([outputSQL.value], { type: 'text/sql;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${tableName.value || 'data'}.sql`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function copyResult() {
  if (!outputSQL.value) {
    ElMessage.warning(isEn.value ? 'Please convert to SQL first' : '请先转换生成 SQL')
    return
  }
  copy(outputSQL.value)
}

// --- Example data ---
const exampleJSONArray = `[
  {"_id": {"$oid": "6507a1f8e4b0a1"}, "name": "Alice", "age": 30, "address": {"city": "Beijing", "district": "Haidian"}, "tags": ["engineer", "golang"], "score": 95.5, "active": true},
  {"_id": {"$oid": "6507a1f8e4b0a2"}, "name": "Bob", "age": 25, "address": {"city": "Shanghai", "district": "Pudong"}, "tags": ["designer"], "score": 88.0, "active": false},
  {"_id": {"$oid": "6507a1f8e4b0a3"}, "name": "Charlie", "age": 35, "address": {"city": "Shenzhen"}, "score": 92.3, "active": true}
]`

const exampleNDJSON = `{"_id": {"$oid": "6507a1f8e4b0b1"}, "name": "Alice", "age": 30, "address": {"city": "Beijing", "district": "Haidian"}, "tags": ["engineer", "golang"], "score": 95.5, "active": true}
{"_id": {"$oid": "6507a1f8e4b0b2"}, "name": "Bob", "age": 25, "address": {"city": "Shanghai", "district": "Pudong"}, "tags": ["designer"], "score": 88.0, "active": false}
{"_id": {"$oid": "6507a1f8e4b0b3"}, "name": "Charlie", "age": 35, "address": {"city": "Shenzhen"}, "score": 92.3, "active": true}`

function loadExample(format: InputFormat) {
  inputFormat.value = format
  inputJSON.value = format === 'jsonArray' ? exampleJSONArray : exampleNDJSON
}

function clearAll() {
  inputJSON.value = ''
  outputSQL.value = ''
  schemaPreview.value = []
  rowStats.value = { total: 0, columns: 0 }
  errorMessage.value = ''
  statusMessage.value = ''
}

function autoDetectFormat(input: string): InputFormat {
  const trimmed = input.trim()
  if (trimmed.startsWith('[')) return 'jsonArray'
  const firstLine = trimmed.split('\n')[0]?.trim()
  if (firstLine?.startsWith('{')) return 'ndjson'
  return 'jsonArray'
}

function onPaste(e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text') || ''
  if (text.trim()) {
    inputFormat.value = autoDetectFormat(text)
  }
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white">
      <!-- Top controls -->
      <div class="flex flex-wrap items-center gap-3">
        <el-radio-group v-model="inputFormat">
          <el-radio-button label="jsonArray">{{ isEn ? 'JSON Array' : 'JSON 数组' }}</el-radio-button>
          <el-radio-button label="ndjson">{{ isEn ? 'NDJSON (1 per line)' : 'NDJSON (每行一个)' }}</el-radio-button>
        </el-radio-group>

        <div class="flex items-center gap-2">
          <span class="text-body-sm text-gray-600">{{ isEn ? 'Table:' : '表名：' }}</span>
          <el-input v-model="tableName" placeholder="data" style="width: 160px" />
        </div>

        <el-button type="primary" @click="convert">{{ isEn ? 'Convert' : '转换' }}</el-button>
        <el-button @click="copyResult" :disabled="!outputSQL">{{ isEn ? 'Copy SQL' : '复制 SQL' }}</el-button>
        <el-button @click="downloadSQL" :disabled="!outputSQL">{{ isEn ? 'Download .sql' : '下载 .sql' }}</el-button>
        <el-button @click="clearAll">{{ isEn ? 'Clear' : '清空' }}</el-button>
      </div>

      <!-- Options -->
      <div class="flex flex-wrap items-center gap-4 mt-3">
        <el-switch v-model="options.flattenObjects" :active-text="isEn ? 'Flatten nested objects' : '展开嵌套对象'" :inactive-text="isEn ? 'Store nested as JSON' : '嵌套对象存为JSON'" />
        <el-switch v-model="options.storeComplexAsJson" :active-text="isEn ? 'Arrays/Objects as JSON' : '数组/对象存为JSON'" :inactive-text="isEn ? 'Arrays/Objects as string' : '数组/对象转字符串'" />
        <el-switch v-model="options.addIdAsPrimaryKey" :active-text="isEn ? '_id as PRIMARY KEY' : '_id 为主键'" :inactive-text="isEn ? 'No primary key' : '无主键'" />
      </div>

      <!-- Example links -->
      <div class="mt-3 text-body-sm text-gray-500">
        {{ isEn ? 'Examples:' : '示例：' }}
        <el-link type="primary" @click="loadExample('jsonArray')">{{ isEn ? 'JSON Array' : 'JSON 数组' }}</el-link>
        <span class="mx-1">/</span>
        <el-link type="primary" @click="loadExample('ndjson')">NDJSON</el-link>
      </div>

      <!-- Input & Schema Preview -->
      <div class="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <!-- Left: Input -->
        <div>
          <div class="mb-2 text-body-sm text-gray-600">
            {{ isEn ? 'MongoDB JSON Input' : 'MongoDB JSON 输入' }}
            <span v-if="rowStats.total > 0" class="ml-2 text-green-600">
              ({{ isEn ? `${rowStats.total} records` : `${rowStats.total} 条记录` }})
            </span>
          </div>
          <el-input
            type="textarea"
            :rows="16"
            v-model="inputJSON"
            :placeholder="isEn ? 'Paste MongoDB exported JSON, e.g. [{name: Alice}, {name: Bob}]' : '粘贴 MongoDB 导出的 JSON 数据，如：[{name: Alice}, {name: Bob}]'"
            class="font-mono text-body-sm"
            @paste="onPaste"
          />
        </div>

        <!-- Right: Schema Preview with field selection -->
        <div>
          <div class="mb-2 flex items-center justify-between">
            <div class="text-body-sm text-gray-600">
              {{ isEn ? 'Fields & Schema Preview' : '字段选择 & 表结构预览' }}
              <span v-if="schemaPreview.length > 0" class="ml-2 text-green-600">
                ({{ isEn ? `Selected ${includedColumns.length}/${schemaPreview.length}` : `已选 ${includedColumns.length}/${schemaPreview.length}` }})
              </span>
            </div>
            <el-checkbox
              v-if="schemaPreview.length > 0"
              v-model="allFieldsSelected"
              size="small"
              class="!mr-0"
            >{{ isEn ? 'Select All' : '全选' }}</el-checkbox>
          </div>
          <div class="border rounded-lg p-3 bg-gray-50 font-mono text-body-sm h-[356px] overflow-auto">
            <div v-if="schemaPreview.length === 0 && !errorMessage" class="text-gray-400">
              {{ isEn ? 'Enter JSON data to auto-preview schema and select fields to export...' : '输入 JSON 数据后自动预览表结构，可勾选需要导出的字段...' }}
            </div>
            <div v-if="errorMessage" class="text-red-500">{{ errorMessage }}</div>
            <div v-if="schemaPreview.length > 0">
              <div class="text-caption text-gray-500 mb-2">
                CREATE TABLE "{{ tableName || 'data' }}" (
              </div>
              <div v-for="(col, i) in schemaPreview" :key="col.originalName" class="ml-2 flex items-center gap-1">
                <el-checkbox v-model="col.included" size="small" class="!mr-0" />
                <span class="text-gray-500">"</span>
                <el-input
                  v-model="col.name"
                  size="small"
                  :class="['inline-edit', col.included ? 'text-blue-600' : 'text-gray-400']"
                />
                <span class="text-gray-500">"</span>
                <span :class="col.included ? 'text-orange-600' : 'text-gray-400'">{{ col.type }}</span>
                <span v-if="col.isPrimaryKey" class="text-red-600 ml-1">PRIMARY KEY</span>
                <span v-if="i < schemaPreview.length - 1" :class="col.included ? '' : 'text-gray-300'">,</span>
              </div>
              <div class="text-caption text-gray-500 mt-2">);</div>
            </div>
          </div>
        </div>
      </div>

      <!-- SQL Output -->
      <div v-if="outputSQL" class="mt-4">
        <div class="mb-2 flex items-center justify-between">
          <div class="text-body-sm text-gray-600">
            {{ isEn ? 'Generated SQL' : '生成的 SQL 语句' }}
            <span class="ml-2 text-green-600">{{ statusMessage }}</span>
          </div>
        </div>
        <el-input
          type="textarea"
          :rows="12"
          v-model="outputSQL"
          class="font-mono text-body-sm"
          readonly
        />
      </div>
    </div>

    <!-- Description -->
    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <div class="space-y-2 text-body-sm leading-7">
        <p class="font-bold">{{ isEn ? 'Features' : '功能说明' }}</p>
        <p>{{ isEn ? 'Convert MongoDB exported JSON into SQLite SQL statements (CREATE TABLE + INSERT). Runs entirely in your browser with no data uploaded.' : '将 MongoDB 导出的 JSON 数据转换为 SQLite SQL 语句（CREATE TABLE + INSERT），纯浏览器端处理，数据不上传服务器。生成的 SQL 可直接在 SQLite 中执行。' }}</p>
        <ul class="list-disc ml-5">
          <li><strong>{{ isEn ? 'JSON Array' : 'JSON 数组格式' }}</strong>{{ isEn ? ': Supports JSON arrays exported via mongoexport --jsonArray' : '：支持 mongoexport --jsonArray 导出的 JSON 数组' }}</li>
          <li><strong>{{ isEn ? 'NDJSON' : 'NDJSON 格式' }}</strong>{{ isEn ? ': Supports default mongoexport newline-delimited JSON' : '：支持 mongoexport 默认导出的每行一个 JSON 格式' }}</li>
          <li><strong>{{ isEn ? 'Auto Schema Inference' : '自动推断表结构' }}</strong>{{ isEn ? ': Infers SQLite column types (TEXT / INTEGER / REAL) automatically' : '：根据数据自动推断字段类型（TEXT / INTEGER / REAL）' }}</li>
          <li><strong>{{ isEn ? 'Field Selection' : '字段选择' }}</strong>{{ isEn ? ': Check or uncheck fields to include in the export' : '：可勾选需要导出的字段，排除不需要的字段' }}</li>
          <li><strong>{{ isEn ? 'MongoDB Extended JSON' : 'MongoDB 扩展 JSON' }}</strong>{{ isEn ? ': Automatically normalizes $oid, $date, $numberInt, etc.' : '：支持 $oid、$date、$numberInt 等扩展类型的自动转换' }}</li>
          <li><strong>{{ isEn ? 'Flatten Nested Objects' : '嵌套对象展开' }}</strong>{{ isEn ? ': Optionally flatten nested objects into columns (e.g. address_city)' : '：可将嵌套对象展开为扁平列（如 address_city）' }}</li>
          <li><strong>{{ isEn ? 'Complex Types' : '复杂类型处理' }}</strong>{{ isEn ? ': Store arrays and objects as JSON text' : '：数组和嵌套对象可存为 JSON 文本' }}</li>
          <li><strong>{{ isEn ? 'Custom Table Name' : '自定义表名' }}</strong>{{ isEn ? ': Specify the target SQLite table name' : '：可指定生成的 SQLite 表名' }}</li>
          <li><strong>{{ isEn ? 'Auto Format Detection' : '自动检测格式' }}</strong>{{ isEn ? ': Detects JSON Array or NDJSON automatically on paste' : '：粘贴数据时自动识别 JSON 数组或 NDJSON 格式' }}</li>
          <li><strong>{{ isEn ? 'Export Options' : '导出方式' }}</strong>{{ isEn ? ': Copy SQL to clipboard or download as a .sql file' : '：支持复制 SQL 到剪贴板或下载为 .sql 文件' }}</li>
        </ul>
        <br />
        <p class="font-bold">{{ isEn ? 'Use Cases' : '使用场景' }}</p>
        <ul class="list-disc ml-5">
          <li>{{ isEn ? 'Export MongoDB data as SQLite SQL scripts for easy import' : '将 MongoDB 数据导出为 SQLite SQL 脚本，方便导入到任何 SQLite 环境' }}</li>
          <li>{{ isEn ? 'Data migration from MongoDB to SQLite' : '数据迁移：从 MongoDB 迁移数据到 SQLite' }}</li>
          <li>{{ isEn ? 'Backup MongoDB collections as portable SQL scripts' : '数据备份：生成 SQL 脚本备份 MongoDB 数据' }}</li>
          <li>{{ isEn ? 'Query MongoDB exports using SQLite tools' : '数据分析：在 SQLite 工具中执行 SQL 脚本查询 MongoDB 数据' }}</li>
        </ul>
      </div>
    </ToolDetail>
  </div>
</template>

<style scoped>
.inline-edit {
  display: inline-flex;
  width: auto;
  min-width: 60px;
  max-width: 260px;
  vertical-align: baseline;
}
.inline-edit :deep(.el-input__wrapper) {
  background: transparent;
  box-shadow: none;
  padding: 0 2px;
  border-bottom: 1px dashed #c0c4cc;
  border-radius: 0;
}
.inline-edit :deep(.el-input__wrapper:hover) {
  border-bottom-color: #409eff;
}
.inline-edit :deep(.el-input__wrapper.is-focus) {
  border-bottom-color: #409eff;
}
.inline-edit :deep(.el-input__inner) {
  font-family: inherit;
  font-size: inherit;
  padding: 0;
  height: 24px;
  line-height: 24px;
}
</style>
