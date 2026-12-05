<script setup lang="ts">
import { computed, reactive, ref, onMounted, watch } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import {jwtDecode} from 'jwt-decode'
import CryptoJS from 'crypto-js'
import { ElMessage } from 'element-plus'
import randomize from 'randomatic'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

// 添加tab状态
const activeTab = ref('parse')

const info = reactive({
  title: "JWT工具",
  token: '', // 移除硬编码的token
})

// JWT生成相关数据
const generateData = reactive({
  header: JSON.stringify({
    "alg": "HS256",
    "typ": "JWT"
  }, null, 2),
  payload: JSON.stringify({
    "iss": (import.meta.env.VITE_SITE_URL).replace(/^https?:\/\//, ''),
    "sub": "yifang",
    "aud": (import.meta.env.VITE_SITE_URL).replace(/^https?:\/\//, '').split('.')[1],
    "iat": Math.floor(Date.now() / 1000),
    "exp": Math.floor(Date.now() / 1000) + 3600
  }, null, 2),
  secret: 'your-secret-key',
  generatedToken: ''
})

const decodeHeader = ref()
const decodePayload = ref()
const invalidToken = ref(false)
// 添加校验相关的状态
const verifySecret = ref('')
const signatureValid = ref(false)
const signatureInvalid = ref(false)

//解析
const parser = () => {
  if (!info.token || !info.token.trim()) {
    ElMessage.warning(isEn.value ? 'Please enter a JWT token' : '请输入JWT Token')
    return
  }
  try {
    decodePayload.value = JSON.stringify(jwtDecode(info.token), null, '\t')
    decodeHeader.value = JSON.stringify(jwtDecode(info.token, {header: true}), null, '\t')
    invalidToken.value = false
    // 重置校验状态
    signatureValid.value = false
    signatureInvalid.value = false
    ElMessage.success(isEn.value ? 'Decoded successfully' : '解析成功')
  } catch (e) {
    console.log('Invalid token', e)
    invalidToken.value = true
    decodeHeader.value = ''
    decodePayload.value = ''
    signatureValid.value = false
    signatureInvalid.value = false
    ElMessage.error(isEn.value ? 'Invalid token format, please check your input' : 'Token格式无效，请检查输入')
  }
}

// Base64URL 编码工具
const toBase64Url = (base64: string) =>
  base64.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')

const base64UrlEncode = (str: string) =>
  toBase64Url(CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(str)))

const signHS256 = (data: string, secret: string) =>
  toBase64Url(CryptoJS.enc.Base64.stringify(CryptoJS.HmacSHA256(data, secret)))

// 添加JWT签名校验功能
const verifySignature = () => {
  if (!info.token || !verifySecret.value) {
    ElMessage.warning(isEn.value ? 'Please enter a Secret' : '请输入Secret')
    return
  }
  
  try {
    const parts = info.token.trim().split('.')
    if (parts.length !== 3) {
      ElMessage.error(isEn.value ? 'Invalid token format' : 'Token格式不正确')
      return
    }
    
    const [headerPart, payloadPart, signature] = parts
    
    // 使用 HS256 (HMAC-SHA256) 重新计算签名
    const expectedSignature = signHS256(`${headerPart}.${payloadPart}`, verifySecret.value)
    
    if (signature === expectedSignature) {
      signatureValid.value = true
      signatureInvalid.value = false
      ElMessage.success(isEn.value ? 'Signature verified!' : '签名校验成功！')
    } else {
      signatureValid.value = false
      signatureInvalid.value = true
      ElMessage.error(isEn.value ? 'Signature verification failed!' : '签名校验失败！')
    }
  } catch (e) {
    console.log('Verify signature error', e)
    ElMessage.error(isEn.value ? 'An error occurred during verification' : '校验过程中发生错误')
  }
}

//清空输入框
const clear = () => {
  info.token = ''
  decodeHeader.value = ''
  decodePayload.value = ''
  invalidToken.value = false
  verifySecret.value = ''
  signatureValid.value = false
  signatureInvalid.value = false
}

// 生成JWT
const generateJWT = () => {
  try {
    const header = base64UrlEncode(generateData.header)
    const payload = base64UrlEncode(generateData.payload)
    const signature = signHS256(`${header}.${payload}`, generateData.secret)
    
    generateData.generatedToken = `${header}.${payload}.${signature}`
  } catch (e) {
    console.log('Generate JWT error', e)
  }
}

// 清空生成数据
const clearGenerate = () => {
  generateData.header = JSON.stringify({
    "alg": "HS256",
    "typ": "JWT"
  }, null, 2)
  generateData.payload = JSON.stringify({
    "iss": (import.meta.env.VITE_SITE_URL).replace(/^https?:\/\//, ''),
    "sub": "yifang",
    "aud": (import.meta.env.VITE_SITE_URL).replace(/^https?:\/\//, '').split('.')[1],
    "iat": Math.floor(Date.now() / 1000),
    "exp": Math.floor(Date.now() / 1000) + 3600
  }, null, 2)
  generateData.secret = 'your-secret-key'
  generateData.generatedToken = ''
}

// 添加过期时间选项
const expirationOptions = computed(() => [
  { label: isEn.value ? '1 Hour' : '1小时', value: 3600 },
  { label: isEn.value ? '5 Hours' : '5小时', value: 18000 },
  { label: isEn.value ? '1 Day' : '1天', value: 86400 },
  { label: isEn.value ? '3 Days' : '3天', value: 259200 },
  { label: isEn.value ? '7 Days' : '7天', value: 604800 },
  { label: isEn.value ? '15 Days' : '15天', value: 1296000 },
  { label: isEn.value ? '1 Month' : '1个月', value: 2592000 }
])

const selectedExpiration = ref(3600) // 默认1小时

// 更新时间戳
const updateTimestamps = () => {
  try {
    const payload = JSON.parse(generateData.payload)
    payload.iat = Math.floor(Date.now() / 1000)
    payload.exp = Math.floor(Date.now() / 1000) + selectedExpiration.value
    generateData.payload = JSON.stringify(payload, null, 2)
  } catch (e) {
    console.log('Update timestamps error', e)
  }
}

// 复制JWT到剪贴板
const copyJWT = async () => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      // 现代浏览器支持
      await navigator.clipboard.writeText(generateData.generatedToken)
      ElMessage.success(isEn.value ? 'JWT copied to clipboard' : 'JWT已复制到剪贴板')
    } else {
      // 兼容性处理：使用传统方法
      const textArea = document.createElement('textarea')
      textArea.value = generateData.generatedToken
      textArea.style.position = 'fixed'
      textArea.style.left = '-999999px'
      textArea.style.top = '-999999px'
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      
      try {
        document.execCommand('copy')
        ElMessage.success(isEn.value ? 'JWT copied to clipboard' : 'JWT已复制到剪贴板')
      } catch (err) {
        ElMessage.error(isEn.value ? 'Copy failed, please copy manually' : '复制失败，请手动复制')
      } finally {
        document.body.removeChild(textArea)
      }
    }
  } catch (err) {
    console.error('复制失败:', err)
    ElMessage.error(isEn.value ? 'Copy failed, please copy manually' : '复制失败，请手动复制')
  }
}

// 生成随机密钥
const generateRandomSecret = () => {
  // 随机生成20-40位的长度
  const length = Math.floor(Math.random() * (40 - 20 + 1)) + 20
  // 使用 randomatic 生成随机长度的字符串，包含大小写字母、数字和特殊字符
  const secret = randomize('*', length)
  generateData.secret = secret
}

// 复制Secret到剪贴板
const copySecret = () => {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(generateData.secret).then(() => {
      ElMessage.success(isEn.value ? 'Secret copied to clipboard' : 'Secret已复制到剪贴板')
    }).catch(err => {
      console.error('复制失败:', err)
      ElMessage.error(isEn.value ? 'Copy failed, please copy manually' : '复制失败，请手动复制')
    })
  } else {
    const textArea = document.createElement('textarea')
    textArea.value = generateData.secret
    textArea.style.position = 'fixed'
    textArea.style.left = '-999999px'
    textArea.style.top = '-999999px'
    document.body.appendChild(textArea)
    textArea.focus()
    textArea.select()
    
    try {
      document.execCommand('copy')
      ElMessage.success(isEn.value ? 'Secret copied to clipboard' : 'Secret已复制到剪贴板')
    } catch (err) {
      ElMessage.error(isEn.value ? 'Copy failed, please copy manually' : '复制失败，请手动复制')
    } finally {
      document.body.removeChild(textArea)
    }
  }
}

onMounted(() => {
  // 页面加载时自动生成JWT并设置为示例token
  generateJWT()
  // 将生成的token设置为示例token
  info.token = generateData.generatedToken
  parser()
})

// 监听数据变化，自动生成JWT
watch(
  () => [generateData.header, generateData.payload, generateData.secret],
  () => {
    if (generateData.header && generateData.payload && generateData.secret) {
      generateJWT()
    }
  },
  { deep: true }
)

// 监听payload内部字段变化
watch(
  () => generateData.payload,
  (newPayload) => {
    try {
      const payload = JSON.parse(newPayload)
      // 如果payload解析成功且有必要的字段，自动生成JWT
      if (payload.iss && payload.sub && payload.aud) {
        generateJWT()
      }
    } catch (e) {
      // payload格式错误时不生成
      console.log('Payload format error:', e)
    }
  },
  { deep: true }
)
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'JWT Tool' : info.title"></DetailHeader>

    <!-- Tab切换 -->
    <div class="p-4 rounded-2xl bg-white mb-4">
      <el-tabs v-model="activeTab" class="w-full">
        <el-tab-pane :label="isEn ? 'Decode JWT' : 'JWT解析'" name="parse">
          <div class="mb-6">
            <el-input v-model="info.token" :rows="5" type="textarea" :placeholder="isEn ? 'Enter JWT Token' : '请输入Token'" @change="parser"></el-input>
            <el-text type="danger" v-if="invalidToken">Invalid token</el-text>
            <div class="mt-3">
              <el-button type="primary" @click="parser">{{ isEn ? 'Decode' : '解析' }}</el-button>
              <el-button type="primary" @click="clear">{{ isEn ? 'Clear' : '清除' }}</el-button>
            </div>
          </div>

          <!-- Secret校验 -->
          <div class="mb-6">
            <div class="mb-2 font-medium">{{ isEn ? 'Verify Signature' : 'Secret校验' }}</div>
            <div class="flex gap-2">
              <el-input
                v-model="verifySecret"
                :placeholder="isEn ? 'Enter Secret to verify signature' : '请输入用于校验的Secret'"
                :type="verifySecret ? 'text' : 'password'"
              />
              <el-button type="success" @click="verifySignature">{{ isEn ? 'Verify' : '校验签名' }}</el-button>
            </div>
            <!-- 校验结果提示 -->
            <div v-if="signatureValid" class="mt-2">
              <el-text type="success">{{ isEn ? '✓ Signature Valid' : '✓ 签名校验成功' }}</el-text>
            </div>
            <div v-if="signatureInvalid" class="mt-2">
              <el-text type="danger">{{ isEn ? '✗ Invalid Signature' : '✗ 签名校验失败' }}</el-text>
            </div>
          </div>

          <!-- header -->
          <div v-if="decodeHeader">
            <div class="mb-3">{{ isEn ? 'Header' : 'Header(头部)' }}</div>
            <el-input
              v-model="decodeHeader"
              type="textarea"
              :autosize="true"
              class="w-full"
              readonly
            />
          </div>

          <!-- payload -->
          <div v-if="decodePayload">
            <div class="mb-3 mt-3">{{ isEn ? 'Payload' : 'Payload(载荷)' }}</div>
            <el-input
              v-model="decodePayload"
              type="textarea"
              :autosize="true"
              class="w-full"
              readonly
            />
          </div>
        </el-tab-pane>

        <el-tab-pane :label="isEn ? 'Generate JWT' : 'JWT生成'" name="generate">
          <div class="space-y-4">
            <!-- Header -->
            <div>
              <div class="mb-2 font-medium">{{ isEn ? 'Header' : 'Header (头部)' }}</div>
              <el-input
                v-model="generateData.header"
                type="textarea"
                :rows="4"
                :placeholder="isEn ? 'Enter JWT header JSON' : '请输入JWT头部信息'"
              />
            </div>

            <!-- Payload -->
            <div>
              <div class="mb-2 font-medium">{{ isEn ? 'Payload' : 'Payload (载荷)' }}</div>
              <el-input
                v-model="generateData.payload"
                type="textarea"
                :rows="7"
                :placeholder="isEn ? 'Enter JWT payload JSON' : '请输入JWT载荷信息'"
              />
              <div class="mt-2 flex items-center gap-2">
                <el-select v-model="selectedExpiration" :placeholder="isEn ? 'Expiration' : '选择过期时间'" style="width: 120px;">
                  <el-option
                    v-for="option in expirationOptions"
                    :key="option.value"
                    :label="option.label"
                    :value="option.value"
                  />
                </el-select>
                <el-button size="small" @click="updateTimestamps">{{ isEn ? 'Update Timestamps' : '更新时间戳' }}</el-button>
              </div>
            </div>

            <!-- Secret -->
            <div>
              <div class="mb-2 flex items-center justify-between">
                <div class="font-medium">{{ isEn ? 'Secret' : 'Secret (密钥)' }}</div>
                <div class="flex gap-2">
                  <el-button size="small" @click="generateRandomSecret">{{ isEn ? 'Random' : '随机生成' }}</el-button>
                  <el-button size="small" @click="copySecret" :disabled="!generateData.secret">{{ isEn ? 'Copy Secret' : '复制Secret' }}</el-button>
                </div>
              </div>
              <el-input
                v-model="generateData.secret"
                :placeholder="isEn ? 'Enter signing secret' : '请输入签名密钥'"
              />
            </div>

            <!-- 操作按钮 -->
            <div class="flex gap-2">
              <el-button type="primary" @click="generateJWT">{{ isEn ? 'Generate JWT' : '生成JWT' }}</el-button>
              <el-button @click="clearGenerate">{{ isEn ? 'Reset' : '重置' }}</el-button>
            </div>

            <!-- 生成的Token -->
            <div v-if="generateData.generatedToken">
              <div class="mb-2 font-medium">{{ isEn ? 'Generated JWT Token' : '生成的JWT Token' }}</div>
              <el-input
                v-model="generateData.generatedToken"
                type="textarea"
                :rows="3"
                readonly
              />
              <div class="mt-2">
                <el-button size="small" @click="copyJWT">
                  {{ isEn ? 'Copy Token' : '复制Token' }}
                </el-button>
              </div>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text v-if="isEn">
        JWT (JSON Web Token) tool for decoding, verifying, and generating JWT tokens.<br><br>
        <strong>Decode &amp; Verify:</strong> Inspect JWT Header and Payload, validate token structure, and verify HS256 signatures with a secret.<br><br>
        <strong>Generate:</strong> Customize Header and Payload, set expiration presets, generate random secrets, and copy the resulting JWT in one click.
      </el-text>
      <el-text v-else>
        JWT (JSON Web Token) 工具，支持解析和生成JWT令牌。<br>
        <br>
        <strong>JWT解析功能：</strong><br>
        • 解析和解码JSON Web Token并显示其内容<br>
        • 支持Header(头部)和Payload(载荷)的详细查看<br>
        • 提供Secret校验功能，验证JWT签名的有效性<br>
        • 自动检测Token格式的有效性<br>
        <br>
        <strong>JWT生成功能：</strong><br>
        • 自定义Header和Payload内容<br>
        • 支持过期时间快速设置（1小时到15天）<br>
        • 随机生成20-40位长度的安全密钥<br>
        • 一键复制生成的JWT Token和Secret<br>
        • 实时预览生成的JWT结构<br>
        <br>
        <strong>使用场景：</strong><br>
        • 开发调试JWT认证系统<br>
        • 测试和验证JWT令牌<br>
        • 学习和理解JWT结构<br>
        • API接口的Token生成和验证
      </el-text>
    </ToolDetail>

  </div>
</template>

<style scoped>

</style>