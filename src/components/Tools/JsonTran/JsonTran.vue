<script setup lang="ts">
import { reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { transferred, copy } from '@/utils/string';
import { sendToTool } from '@/utils/tool-transfer'
import Codemirror from "codemirror-editor-vue3";
import "@/utils/codemirror-compat";
import "codemirror/mode/javascript/javascript.js";
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const router = useRouter()

const sample = JSON.stringify({
  "name": "Tools-Web",
  "version": "1.0.0",
  "description": "在线工具箱",
  "features": ["JSON格式化", "压缩", "转义", "去转义"],
  "author": {
    "name": "yifang",
    "site": "https://tool.fologde.com"
  },
  "settings": {
    "theme": "light",
    "language": "zh-CN",
    "autoSave": true
  }
}, null, 2)
const info = reactive({
  title: "JSON 格式化与校验",
  code: '',
  isParseErr: false,
  parseErr: ''
})

const cmOptions = {
  mode: "application/json",
  lineNumbers: true,
  theme: "default",
  indentUnit: 2,
  tabSize: 2,
  lineWrapping: true,
  foldGutter: true,
  gutters: ["CodeMirror-linenumbers", "CodeMirror-foldgutter"]
}

//格式化json
const formatJson = () => {
  try {
    //初始化错误信息
    info.isParseErr = false;
    info.parseErr = ''
    // 1、JSON.parse：把JSON字符串转换为JSON对象
    // 2、JSON.stringify：把JSON对象 转换为 有缩进的 JSON字符串格式
    info.code = JSON.stringify(JSON.parse(info.code), null, '\t');
    ElMessage.success(isEn.value ? 'Formatted successfully' : '格式化成功')
  } catch(error: any) {
    info.isParseErr = true;
    const msg = error?.message || (isEn.value ? 'Unknown error' : '未知错误');
    // 从错误信息中提取位置，如 "position 15"
    const posMatch = msg.match(/position\s+(\d+)/i);
    if (posMatch) {
      const pos = parseInt(posMatch[1]);
      // 计算行列号
      const before = info.code.substring(0, pos);
      const line = before.split('\n').length;
      const col = pos - before.lastIndexOf('\n');
      info.parseErr = isEn.value
        ? `Invalid JSON: ${msg}\nLocation: Line ${line}, Column ${col}`
        : `无效的JSON：${msg}\n错误位置：第 ${line} 行，第 ${col} 列`;
    } else {
      info.parseErr = isEn.value ? `Invalid JSON: ${msg}` : `无效的JSON：${msg}`;
    }
  }
}

//压缩
const compress = () => {
  try {
    info.code = JSON.stringify(JSON.parse(info.code))
    ElMessage.success(isEn.value ? 'Minified successfully' : '压缩成功')
  } catch {
    ElMessage.error(isEn.value ? 'Invalid JSON, cannot minify' : 'JSON格式错误，无法压缩')
  }
}

//转义
const tran = () => {
  info.code = transferred(info.code, "\"")
}

//去转义
const unTransferred = () => {
  info.code = info.code.replace(/[\\]/g, ``)
}

//清空输入框
const clear = () => {
  info.code = ''
  info.isParseErr = false
  info.parseErr = ''
}

const copyRes = async () => {
  copy(info.code)
}

const transferTo = (target: string) => {
  if (!info.code.trim()) {
    ElMessage.warning(isEn.value ? 'Please enter JSON content first' : '请先输入 JSON 内容')
    return
  }
  sendToTool(target, { text: info.code, from: isEn.value ? 'JSON Formatter' : 'JSON 在线转换' })
  router.push(target)
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'JSON Formatter & Converter' : info.title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white">
      
      <div>
        <Codemirror
          v-model:value="info.code"
          :options="cmOptions"
          border
          height="400"
          width="100%"
          :placeholder="isEn ? 'Enter JSON code...' : '请输入JSON代码...'"
        />
      </div>
      
      <div class="mt-4 flex flex-wrap gap-2">
        <el-button type="primary" @click="formatJson">{{ isEn ? 'Validate / Format' : '校验/格式化' }}</el-button>
        <el-button type="primary" @click="copyRes">{{ isEn ? 'Copy' : '复制' }}</el-button>
        <el-button type="primary" @click="clear">{{ isEn ? 'Clear' : '清空' }}</el-button>
        <el-button :disabled="!!info.code" @click="info.code = sample">{{ isEn ? 'Example' : '载入示例' }}</el-button>
        <el-button type="primary" @click="compress">{{ isEn ? 'Minify' : '压缩' }}</el-button>
        <el-button type="success" plain @click="transferTo('/json-to-types')">{{ isEn ? '→ Generate Types' : '→ 生成代码类型' }}</el-button>
        <el-button type="success" plain @click="transferTo('/jsonpath')">{{ isEn ? '→ JSONPath Query' : '→ JSONPath 查询' }}</el-button>
        <el-button type="primary" @click="tran">{{ isEn ? 'Escape' : '转义' }}</el-button>
        <el-button type="primary" @click="unTransferred">{{ isEn ? 'Unescape' : '去转义' }}</el-button>
      </div>

      <div class="mt-3 min-h-md bg-red-100 p-3 mb-3" v-show="info.isParseErr">
        <el-text type="danger">{{ info.parseErr }}</el-text>
      </div>
    </div>

    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        <template v-if="isEn">
          JSON (JavaScript Object Notation) is a lightweight data-interchange format widely used across programming languages and APIs.<br>
          This tool provides live JSON editing, syntax highlighting, validation, formatting, minifying, escaping, and unescaping.
        </template>
        <template v-else>
          JSON（JavaScript Object Notation）是一种轻量级的数据交换格式。它基于JavaScript的一个子集，但与语言无关，因此在多种编程环境中广泛使用。JSON格式易于人阅读和编写，同时也易于机器解析和生成。它通常用于网络应用程序中服务器与客户端之间的数据传输。<br>
          JSON 工具提供实时编辑和预览JSON 数据，语法高亮、校验、格式化、转义，去转义、压缩等功能，可以提高阅读修改的效率和准确性
        </template>
      </el-text> 
    </ToolDetail>
  </div>
</template>

<style scoped>
.el-button + .el-button { margin-left: 0; }
</style>