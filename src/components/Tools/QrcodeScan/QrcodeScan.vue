<script setup lang="ts">
import { reactive, ref } from 'vue'
import { QrcodeStream, QrcodeDropZone, QrcodeCapture } from 'qrcode-reader-vue3'
import { ElMessage } from 'element-plus'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import Camera from '~icons/ep/camera'
import Upload from '~icons/ep/upload'
import CopyDocument from '~icons/ep/copyDocument'
import Delete from '~icons/ep/delete'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  scanResult: '',
  isScanning: false,
  activeTab: 'upload', // 改为默认显示图片识别
})

// 识别结果
const scanResult = ref('')
const isScanning = ref(false)

// 识别二维码功能
const handleScan = (result: string) => {
  scanResult.value = result
  ElMessage.success(isEn.value ? 'QR code scanned successfully!' : '二维码识别成功！')
  isScanning.value = false
}

const handleError = (error: any) => {
  console.error('扫描错误:', error)
  ElMessage.error(isEn.value ? 'Scan failed, please try again' : '扫描失败，请重试')
}

const startScan = () => {
  isScanning.value = true
}

const stopScan = () => {
  isScanning.value = false
}

// 复制结果
const copyResult = async () => {
  if (!scanResult.value) {
    ElMessage.warning(isEn.value ? 'No content to copy' : '没有可复制的内容')
    return
  }
  
  try {
    await navigator.clipboard.writeText(scanResult.value)
    ElMessage.success(isEn.value ? 'Copied!' : '复制成功！')
  } catch (error) {
    ElMessage.error(isEn.value ? 'Copy failed, please copy manually' : '复制失败，请手动复制')
  }
}

// 清空结果
const clearResult = () => {
  scanResult.value = ''
  ElMessage.success(isEn.value ? 'Result cleared' : '已清空结果')
}

// 打开链接
const openLink = (url: string) => {
  window.open(url, '_blank')
}
</script>

<template>
  <div class="qrcode-scan-page flex flex-col mt-3 ml-4 flex-1 mr-3 min-w-0">
    <DetailHeader :title="isEn ? 'QR Code Scanner' : '二维码识别'"></DetailHeader>

    <div class="p-6 rounded-2xl bg-white dark:bg-surface-0 border border-transparent dark:border-border-default shadow-sm min-w-0">
      <!-- 识别方式选择 -->
      <el-tabs v-model="info.activeTab" class="mb-6">
        <el-tab-pane :label="isEn ? 'Image Scan' : '图片识别'" name="upload">
          <div class="text-center">
            <h3 class="text-body-lg font-medium text-gray-900 dark:text-ink-900 mb-4">{{ isEn ? 'Image Scan' : '图片识别' }}</h3>
            
            <label class="upload-zone block border-2 border-dashed border-gray-300 dark:border-border-strong rounded-lg p-8 max-w-md mx-auto cursor-pointer">
              <!-- 使用 QrcodeCapture 处理文件上传 -->
              <QrcodeCapture
                class="sr-only"
                @decode="handleScan"
                @error="handleError"
              />
              <div class="text-center py-8">
                  <el-icon class="text-4xl text-gray-400 mb-4">
                    <Upload />
                  </el-icon>
                  <div class="text-gray-500">
                    <p>{{ isEn ? 'Click to select or drag an image here' : '点击选择图片或拖拽图片到此处' }}</p>
                    <p class="text-body-sm">{{ isEn ? 'Supports PNG, JPG, JPEG and other formats' : '支持 PNG、JPG、JPEG 等格式' }}</p>
                  </div>
              </div>
            </label>

            <!-- 拖拽区域 -->
            <QrcodeDropZone
                @decode="handleScan"
                @error="handleError"
                class="drop-zone w-full h-32 mt-4 border-2 border-dashed border-gray-300 dark:border-border-strong rounded-lg flex items-center justify-center"
              >
                <div class="text-center">
                  <p class="text-gray-500 dark:text-ink-500 text-body-sm">{{ isEn ? 'Or drag an image here' : '或拖拽图片到此处' }}</p>
                </div>
              </QrcodeDropZone>
            </div>
        </el-tab-pane>

        <el-tab-pane :label="isEn ? 'Camera Scan' : '摄像头扫描'" name="camera">
          <div class="text-center">
            <h3 class="text-body-lg font-medium text-gray-900 dark:text-ink-900 mb-4">{{ isEn ? 'Camera QR Scanner' : '摄像头扫描识别' }}</h3>
            
            <!-- 扫描区域 -->
            <div class="border-2 border-dashed border-gray-300 rounded-lg p-4 mb-4 max-w-md mx-auto">
              <QrcodeStream
                v-if="isScanning"
                @decode="handleScan"
                @error="handleError"
                class="w-full"
              />
              <div v-else class="text-center py-8">
                <el-icon class="text-4xl text-gray-400 mb-4">
                  <Camera />
                </el-icon>
                <p class="text-gray-500 dark:text-ink-500">{{ isEn ? 'Click Start Scan to recognize a QR code' : '点击开始扫描按钮开始识别二维码' }}</p>
              </div>
            </div>

            <!-- 控制按钮 -->
            <div class="space-x-4">
              <el-button 
                type="primary" 
                @click="startScan"
                :disabled="isScanning"
              >
                {{ isEn ? 'Start Scan' : '开始扫描' }}
              </el-button>
              <el-button 
                @click="stopScan"
                :disabled="!isScanning"
              >
                {{ isEn ? 'Stop Scan' : '停止扫描' }}
              </el-button>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>

      <!-- 识别结果 -->
      <div v-if="scanResult" class="border-t border-border-default pt-6">
        <div class="flex items-center justify-between mb-4">
          <h4 class="text-body-lg font-medium text-gray-900 dark:text-ink-900">{{ isEn ? 'Scan Result:' : '识别结果：' }}</h4>
          <div class="space-x-2">
            <el-button 
              size="small" 
              @click="clearResult"
              type="danger"
            >
              <el-icon><Delete /></el-icon>
              {{ isEn ? 'Clear' : '清空结果' }}
            </el-button>
            <el-button 
              size="small" 
              type="primary"
              @click="copyResult"
            >
              <el-icon><CopyDocument /></el-icon>
              {{ isEn ? 'Copy' : '复制结果' }}
            </el-button>
          </div>
        </div>
        
        <div class="bg-gray-50 dark:bg-surface-1 border border-border-default rounded-lg p-4">
          <p class="text-body-sm text-gray-700 dark:text-ink-800 break-all whitespace-pre-wrap">{{ scanResult }}</p>
        </div>
        
        <!-- 如果是链接，提供打开链接的按钮 -->
        <div v-if="scanResult.startsWith('http')" class="mt-4">
          <el-button 
            type="success" 
            @click="openLink(scanResult)"
          >
            {{ isEn ? 'Open Link' : '打开链接' }}
          </el-button>
        </div>
      </div>
    </div>

    <!-- 工具详情 -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text v-if="!isEn">
        二维码识别工具，支持多种识别方式：<br><br>
        
        摄像头扫描：实时扫描识别二维码，适用于手机、电脑等设备<br>
        图片识别：支持点击上传或拖拽图片进行识别<br><br>
        
        支持识别各种类型的二维码内容，包括网址、文本、联系方式等。识别结果支持复制和直接打开链接。
      </el-text>
      <el-text v-else>
        QR code scanner supporting multiple input methods:<br><br>
        
        Camera Scan: Real-time QR code scanning for mobile phones and computers<br>
        Image Scan: Click to upload or drag and drop an image to decode<br><br>
        
        Supports various QR code contents including URLs, text, and contact info. Results can be copied or opened directly as links.
      </el-text>
    </ToolDetail>
  </div>
</template>

<style>
html.dark .qrcode-scan-page .upload-zone:hover,
html.dark .qrcode-scan-page .drop-zone:hover {
  border-color: rgb(var(--accent-400));
  background-color: rgb(var(--surface-2));
}
html.dark .qrcode-scan-page .upload-zone,
html.dark .qrcode-scan-page .drop-zone {
  color: rgb(var(--ink-800));
}
</style>