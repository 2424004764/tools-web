<script setup lang="ts">
import { computed, reactive, onMounted } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

// 单位选项
const units = computed(() => [
  { label: isEn.value ? 'Byte (B)' : '字节 (B)', value: 'B', key: 'bytes', color: 'bg-blue-50 border-blue-200' },
  { label: isEn.value ? 'Kilobyte (KB)' : '千字节 (KB)', value: 'KB', key: 'kb', color: 'bg-green-50 border-green-200' },
  { label: isEn.value ? 'Megabyte (MB)' : '兆字节 (MB)', value: 'MB', key: 'mb', color: 'bg-purple-50 border-purple-200' },
  { label: isEn.value ? 'Gigabyte (GB)' : '吉字节 (GB)', value: 'GB', key: 'gb', color: 'bg-orange-50 border-orange-200' },
  { label: isEn.value ? 'Terabyte (TB)' : '太字节 (TB)', value: 'TB', key: 'tb', color: 'bg-red-50 border-red-200' },
  { label: isEn.value ? 'Petabyte (PB)' : '拍字节 (PB)', value: 'PB', key: 'pb', color: 'bg-indigo-50 border-indigo-200' },
  { label: isEn.value ? 'Exabyte (EB)' : '艾字节 (EB)', value: 'EB', key: 'eb', color: 'bg-pink-50 border-pink-200' },
  { label: isEn.value ? 'Zettabyte (ZB)' : '泽字节 (ZB)', value: 'ZB', key: 'zb', color: 'bg-yellow-50 border-yellow-200' },
  { label: isEn.value ? 'Yottabyte (YB)' : '尧字节 (YB)', value: 'YB', key: 'yb', color: 'bg-teal-50 border-teal-200' },
])

// 单位转换系数（以字节为基准）
const unitFactors = {
  'B': 1,
  'KB': 1024,
  'MB': 1024 * 1024,
  'GB': 1024 * 1024 * 1024,
  'TB': 1024 * 1024 * 1024 * 1024,
  'PB': 1024 * 1024 * 1024 * 1024 * 1024,
  'EB': 1024 * 1024 * 1024 * 1024 * 1024 * 1024,
  'ZB': 1024 * 1024 * 1024 * 1024 * 1024 * 1024 * 1024,
  'YB': 1024 * 1024 * 1024 * 1024 * 1024 * 1024 * 1024 * 1024,
}

const info = reactive({
  title: "文件大小转换",
  // 每个单位对应的输入值，MB默认为1
  bytes: '',
  kb: '',
  mb: '1',
  gb: '',
  tb: '',
  pb: '',
  eb: '',
  zb: '',
  yb: '',
})

// 监听所有输入框的变化
const handleInputChange = (field: string, value: string) => {
  if (!value || isNaN(Number(value))) {
    // 清空所有输入框
    Object.keys(info).forEach(key => {
      if (key !== 'title') {
        info[key as keyof typeof info] = ''
      }
    })
    return
  }

  const inputNum = parseFloat(value)
  const unit = units.value.find(u => u.key === field)?.value || 'B'
  const bytes = inputNum * unitFactors[unit as keyof typeof unitFactors]

  // 计算其他单位的值
  units.value.forEach(unit => {
    if (unit.key !== field) {
      const result = bytes / unitFactors[unit.value as keyof typeof unitFactors]
      info[unit.key as keyof typeof info] = result.toFixed(6).replace(/\.?0+$/, '')
    }
  })
}

// 清空所有输入框
const clearAll = () => {
  units.value.forEach(unit => {
    info[unit.key as keyof typeof info] = ''
  })
}

// 组件挂载时计算初始值
onMounted(() => {
  // 以1MB为基准计算其他单位的值
  const bytes = 1 * unitFactors['MB']
  
  units.value.forEach(unit => {
    if (unit.key !== 'mb') {
      const result = bytes / unitFactors[unit.value as keyof typeof unitFactors]
      info[unit.key as keyof typeof info] = result.toFixed(6).replace(/\.?0+$/, '')
    }
  })
})
</script>

<template>
  <div class="flex flex-col mt-3 ml-4 flex-1 mr-3">
    <DetailHeader :title="info.title"></DetailHeader>

    <div class="p-6 rounded-2xl bg-white shadow-sm">
      <div class="max-w-6xl mx-auto">
        <!-- 输入区域 -->
        <div class="space-y-6">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <div 
              v-for="unit in units" 
              :key="unit.key"
              :class="`${unit.color} p-4 rounded-lg border-2 transition-all duration-200 hover:shadow-md`"
            >
              <label class="text-body-sm font-medium text-gray-700 mb-2 block">
                {{ unit.label }}
              </label>
              <el-input
                v-model="info[unit.key as keyof typeof info]"
                @input="(value) => handleInputChange(unit.key, value)"
                placeholder="0"
                type="number"
                class="w-full"
                clearable
              />
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="flex justify-center">
            <el-button @click="clearAll" type="info">
              {{ isEn ? 'Clear All' : '清空所有' }}
            </el-button>
          </div>
        </div>

        <!-- 常用转换示例 -->
        <div class="mt-8 border-t pt-6">
          <h3 class="text-body-lg font-medium text-gray-900 mb-4">{{ isEn ? 'Common Conversion Examples' : '常用转换示例' }}</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div class="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <h4 class="font-medium text-blue-900 mb-2">1 MB = 1024 KB</h4>
              <p class="text-body-sm text-blue-600">{{ isEn ? 'Enter 1 in MB to see 1024 in KB' : '在MB输入框输入1，KB会自动显示1024' }}</p>
            </div>
            <div class="bg-green-50 p-4 rounded-lg border border-green-200">
              <h4 class="font-medium text-green-900 mb-2">1 GB = 1024 MB</h4>
              <p class="text-body-sm text-green-600">{{ isEn ? 'Enter 1 in GB to see 1024 in MB' : '在GB输入框输入1，MB会自动显示1024' }}</p>
            </div>
            <div class="bg-purple-50 p-4 rounded-lg border border-purple-200">
              <h4 class="font-medium text-purple-900 mb-2">1 TB = 1024 GB</h4>
              <p class="text-body-sm text-purple-600">{{ isEn ? 'Enter 1 in TB to see 1024 in GB' : '在TB输入框输入1，GB会自动显示1024' }}</p>
            </div>
            <div class="bg-orange-50 p-4 rounded-lg border border-orange-200">
              <h4 class="font-medium text-orange-900 mb-2">1 PB = 1024 TB</h4>
              <p class="text-body-sm text-orange-600">{{ isEn ? 'Enter 1 in PB to see 1024 in TB' : '在PB输入框输入1，TB会自动显示1024' }}</p>
            </div>
            <div class="bg-red-50 p-4 rounded-lg border border-red-200">
              <h4 class="font-medium text-red-900 mb-2">1 EB = 1024 PB</h4>
              <p class="text-body-sm text-red-600">{{ isEn ? 'Enter 1 in EB to see 1024 in PB' : '在EB输入框输入1，PB会自动显示1024' }}</p>
            </div>
            <div class="bg-indigo-50 p-4 rounded-lg border border-indigo-200">
              <h4 class="font-medium text-indigo-900 mb-2">1 ZB = 1024 EB</h4>
              <p class="text-body-sm text-indigo-600">{{ isEn ? 'Enter 1 in ZB to see 1024 in EB' : '在ZB输入框输入1，EB会自动显示1024' }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 工具详情 -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text v-if="isEn">
        File size unit converter supporting real-time conversion across storage units:<br><br>
        Supported units: Byte (B), Kilobyte (KB), Megabyte (MB), Gigabyte (GB), Terabyte (TB), Petabyte (PB), Exabyte (EB), Zettabyte (ZB), Yottabyte (YB)<br>
        Real-time conversion: Enter a value in any field and all other units update automatically<br>
        Precision: Up to 6 decimal places with trailing zeros stripped<br>
        Quick clear: Clear all input fields in one click<br><br>
        Ideal for file size calculation, storage capacity planning, and data transfer estimation.
      </el-text>
      <el-text v-else>
        文件大小单位转换工具，支持多种存储单位之间的实时转换：<br><br>
        
        支持单位：字节(B)、千字节(KB)、兆字节(MB)、吉字节(GB)、太字节(TB)、拍字节(PB)、艾字节(EB)、泽字节(ZB)、尧字节(YB)<br>
        实时转换：在任意输入框输入数值，其他单位会自动计算并显示对应值<br>
        转换精度：保留6位小数，自动去除末尾的0<br>
        便捷功能：支持清空所有输入框<br><br>
        
        适用于文件大小计算、存储容量规划、数据传输估算等场景。
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
/* 自定义样式 */
.el-input .el-input__inner {
  background-color: white;
}
</style> 