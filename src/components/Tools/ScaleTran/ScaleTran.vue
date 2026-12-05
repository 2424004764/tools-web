<script setup lang="ts">
import { reactive, watch, onMounted } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { ElMessage } from 'element-plus'
import { copy } from '@/utils/string'
import { isBinary, isOctal, isDecimal, isHexadecimal } from '@/utils/verify'
import InfoFilled from '~icons/ep/infoFilled'
import { scale58ToBase, scale62ToBase, scale64ToBase, baseToScale58, baseToScale62, baseToScale64 } from '@/utils/math'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const getScaleLabel = (value: string) => isEn.value ? `Base-${value}` : `${value}进制`
const getScaleDesc = (value: string) => {
  switch (value) {
    case '32':
      return isEn.value ? 'Digits + uppercase letters, excluding I, L, O, U' : '数字 + 大写字母，不包含 ILOU 字符'
    case '58':
      return isEn.value ? 'Digits + upper/lowercase letters, excluding 0, O, l, I' : '数字 + 大小写字母，不包含 0OlI 字符'
    case '62':
      return isEn.value ? 'Digits + upper/lowercase letters' : '数字 + 大小写字母'
    case '64':
      return isEn.value ? 'Digits + upper/lowercase letters and +/' : '数字 + 大小写字母以及两个特殊字符 +/'
    default:
      return ''
  }
}

const info = reactive({
  title: "常用进制转换",
  content: '10',
  chooseTranOptions: '10',
  tranOptions: [
    {
      value: '2',
      label: '2进制',
      tranValue: '',
      desc: '',
    },
    {
      value: '8',
      label: '8进制',
      tranValue: '',
      desc: '',
    },
    {
      value: '10',
      label: '10进制',
      tranValue: '',
      desc: '',
    },
    {
      value: '16',
      label: '16进制',
      tranValue: '',
      desc: '',
    },
    {
      value: '32',
      label: '32进制',
      tranValue: '',
      desc: '数字 + 大写字母，不包含 ILOU 字符',
    },
    {
      value: '58',
      label: '58进制',
      tranValue: '',
      desc: '数字 + 大小写字母，不包含 0OlI 字符',
    },
    {
      value: '62',
      label: '62进制',
      tranValue: '',
      desc: '数字 + 大小写字母',
    },
    {
      value: '64',
      label: '64进制',
      tranValue: '',
      desc: '数字 + 大小写字母以及两个特殊字符 +/',
    },
  ]
})

const BASE32_CHARS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const BASE58_CHARS = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const BASE62_CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
const BASE64_CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ+/'

const scale32ToBase = (content: string): number => {
  let result = 0
  for (let i = 0; i < content.length; i++) {
    result = result * 32 + BASE32_CHARS.indexOf(content[i])
  }
  return result
}

const baseToScale32 = (num: number): string => {
  if (num === 0) return '0'
  let result = ''
  let n = num
  while (n > 0) {
    result = BASE32_CHARS[n % 32] + result
    n = Math.floor(n / 32)
  }
  return result
}

const isInCharset = (value: string, charset: string) =>
  value.length > 0 && Array.from(value).every(ch => charset.includes(ch))

//高进制转换10进制 - int
const tailScaleToBase = (content: string, scale: number): number => {
  let res = 0
  switch(scale) {
    case 32:
      res = scale32ToBase(content)
      break;
    case 58:
      res = scale58ToBase(content)
      break;
    case 62:
      res = scale62ToBase(content)
      break;
    case 64:
      res = scale64ToBase(content)
      break;
    default:
      ElMessage({
        message: isEn.value ? 'Invalid parameter' : '参数错误',
        type: "warning",
        duration: 1500
      })
  }
  return res
}

//10进制转换高进制
const baseToTailScale = (num: number, scale: number): string => {
  let res = ''
  switch(scale) {
    case 32:
      res = baseToScale32(num)
      break;
    case 58:
      res = baseToScale58(num)
      break;
    case 62:
      res = baseToScale62(num)
      break;
    case 64:
      res = baseToScale64(num)
      break;
    default:
      ElMessage({
        message: isEn.value ? 'Invalid parameter' : '参数错误',
        type: "warning",
        duration: 1500
      })
  }
  return res
}

//转换前 - check（silent=true 时不弹提示，用于自动转换）
const tranCheck = (silent = false) => {
  if (!info.content) {
    if (!silent) ElMessage({ message: isEn.value ? 'Please enter a value to convert' : '请输入转换数值', type: "warning", duration: 1500 })
    return false
  }

  if (info.chooseTranOptions == '2' && isBinary(info.content) == false) {
    if (!silent) ElMessage({ message: isEn.value ? 'Not a valid binary value' : '不是二进制值', type: "warning", duration: 1500 })
    return false
  }

  if (info.chooseTranOptions == '8' && isOctal(info.content) == false) {
    if (!silent) ElMessage({ message: isEn.value ? 'Not a valid octal value' : '不是八进制值', type: "warning", duration: 1500 })
    return false
  }

  if (info.chooseTranOptions == '10' && isDecimal(info.content) == false) {
    if (!silent) ElMessage({ message: isEn.value ? 'Not a valid decimal value' : '不是十进制值', type: "warning", duration: 1500 })
    return false
  }

  if (info.chooseTranOptions == '16' && isHexadecimal(info.content) == false) {
    if (!silent) ElMessage({ message: isEn.value ? 'Not a valid hexadecimal value' : '不是十六进制值', type: "warning", duration: 1500 })
    return false
  }

  if (info.chooseTranOptions == '32' && !isInCharset(info.content, BASE32_CHARS)) {
    if (!silent) ElMessage({ message: isEn.value ? 'Not a valid Base-32 value (digits + uppercase letters, excluding ILOU)' : '不是32进制值（数字 + 大写字母，不含 ILOU）', type: "warning", duration: 1500 })
    return false
  }

  if (info.chooseTranOptions == '58' && !isInCharset(info.content, BASE58_CHARS)) {
    if (!silent) ElMessage({ message: isEn.value ? 'Not a valid Base-58 value' : '不是58进制值', type: "warning", duration: 1500 })
    return false
  }

  if (info.chooseTranOptions == '62' && !isInCharset(info.content, BASE62_CHARS)) {
    if (!silent) ElMessage({ message: isEn.value ? 'Not a valid Base-62 value' : '不是62进制值', type: "warning", duration: 1500 })
    return false
  }

  if (info.chooseTranOptions == '64' && !isInCharset(info.content, BASE64_CHARS)) {
    if (!silent) ElMessage({ message: isEn.value ? 'Not a valid Base-64 value' : '不是64进制值', type: "warning", duration: 1500 })
    return false
  }

  return true
}

//转换（silent=true 时静默校验，不弹提示）
const tran = (silent = false) => {
  if (!tranCheck(silent)) {
    if (silent) info.tranOptions.forEach(item => item.tranValue = '')
    return
  }
  if (!silent) ElMessage({ message: isEn.value ? 'Converted successfully' : '转换成功', type: "success", duration: 1500 })

  //当前输入的内容转换成10进制
  let tranContent
  let chooseTranInt = parseInt(info.chooseTranOptions, 10)
  if (chooseTranInt < 32) {
    tranContent = parseInt(info.content, chooseTranInt)
  } else {
    tranContent = tailScaleToBase(info.content, chooseTranInt)
  }
  
  //用上面转换的10进制内容转换对应进制
  for (let index in info.tranOptions) {
    let valueInt = parseInt(info.tranOptions[index].value, 10)
    if (valueInt < 32) {
      info.tranOptions[index].tranValue = tranContent.toString(valueInt)
    } else {
      info.tranOptions[index].tranValue = baseToTailScale(tranContent, valueInt)
    }
  }
}

// 输入内容或进制变化时自动转换
watch(() => [info.content, info.chooseTranOptions], () => {
  tran(true)
})

onMounted(() => {
  tran()
})

//copy
const copyRes = async (index: any) => {
  copy(info.tranOptions[index].tranValue)
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1 ">
    <DetailHeader :title="isEn ? 'Base Converter' : info.title"></DetailHeader>
    <div class="p-4 rounded-2xl bg-white">
      <div class="flex">
        <div class="mr-2 w-full">
          <el-input v-model="info.content">
            <template #prepend>
              <el-select v-model="info.chooseTranOptions" :placeholder="isEn ? 'Select' : '选择进制'"  class="choosetranoptions-select">
                <el-option
                  v-for="item in info.tranOptions"
                  :key="item.value"
                  :label="getScaleLabel(item.value)"
                  :value="item.value"
                />
              </el-select>
            </template>
          </el-input>
        </div>
        
        <el-button type="primary" @click="tran()">{{ isEn ? 'Convert' : '转换' }}</el-button>
      </div>

      <div class="mt-3 min-h-md bg-gray-100 p-3 mb-3 flex flex-col">
        <el-table :data="info.tranOptions" border style="width: 100%">
          <el-table-column prop="label" :label="isEn ? 'Base' : '进制'" width="120">
            <template #default="scope">
              <div class="flex items-center">
                <span class="mr-1">{{ getScaleLabel(scope.row.value) }}</span>
                <el-tooltip
                  v-if="scope.row.desc != ''"
                  class="box-item"
                  effect="dark"
                  :content="getScaleDesc(scope.row.value)"
                  placement="top-start"
                ><el-icon ><InfoFilled /></el-icon></el-tooltip>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="tranValue" :label="isEn ? 'Result' : '结果'"/>
          <el-table-column prop="" :label="isEn ? 'Action' : '操作'" width="70">
            <template #default="scope">
              <el-button
                link
                type="primary"
                size="small"
                @click.prevent="copyRes(scope.$index)"
              >
                {{ isEn ? 'Copy' : '复制' }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>
    
    <!-- desc -->
    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text v-if="!isEn">
        <p>进位制是一种记数方式，也称为进位记数法/位值计数法，可以用有限的数字符号代表所有的数值。可使用数字符号的数目称为基数（radix），基数为n即称n进制。</p>

        <p class="mt-3 font-bold">常见进制说明：</p>
        <ul class="list-disc pl-6 mt-1 space-y-1">
          <li><strong>二进制（Base-2）</strong>：使用 0、1 两个数字，是计算机底层的基础，所有数据最终都以二进制形式存储和运算。</li>
          <li><strong>八进制（Base-8）</strong>：使用 0~7 共8个数字，常用于 Unix/Linux 文件权限表示，如 <code>chmod 755</code>。</li>
          <li><strong>十进制（Base-10）</strong>：使用 0~9 共10个数字，日常生活中最常用的计数方式。</li>
          <li><strong>十六进制（Base-16）</strong>：使用 0~9 和 A~F，广泛用于颜色值（如 <code>#FF5733</code>）、内存地址、MAC地址等场景。</li>
          <li><strong>三十二进制（Base-32）</strong>：使用数字 + 大写字母，去除了易混淆的 I、L、O、U 字符，常用于编码和序列号生成。</li>
          <li><strong>五十八进制（Base-58）</strong>：使用数字 + 大小写字母，去除了 0、O、l、I 等易混淆字符，广泛应用于比特币地址、IPFS 哈希等。</li>
          <li><strong>六十二进制（Base-62）</strong>：使用 0~9、a~z、A~Z 共62个字符，常用于短链接生成、唯一ID编码等场景。</li>
          <li><strong>六十四进制（Base-64）</strong>：使用数字 + 大小写字母 + <code>+/</code> 两个特殊字符，广泛用于数据编码传输，如邮件附件、图片Base64编码等。</li>
        </ul>

        <p class="mt-3 font-bold">常见转换方法：</p>
        <ul class="list-disc pl-6 mt-1 space-y-1">
          <li><strong>十进制 → 二进制</strong>：除2取余法，将十进制数不断除以2，取余数从下往上排列。例如：10 ÷ 2 = 5…0，5 ÷ 2 = 2…1，2 ÷ 2 = 1…0，1 ÷ 2 = 0…1，结果为 <code>1010</code>。</li>
          <li><strong>二进制 → 十进制</strong>：按权展开法，从右到左每一位乘以 2 的对应次方后求和。例如：<code>1010</code> = 1×2³ + 0×2² + 1×2¹ + 0×2⁰ = 8 + 0 + 2 + 0 = <code>10</code>。</li>
          <li><strong>十进制 → 十六进制</strong>：除16取余法，类似二进制转换，余数大于9时用 A~F 表示。例如：255 = <code>FF</code>。</li>
          <li><strong>二进制 → 十六进制</strong>：每4位二进制为一组，分别转换为对应的十六进制数字。例如：<code>1010 1111</code> = <code>AF</code>。</li>
          <li><strong>二进制 → 八进制</strong>：每3位二进制为一组，分别转换为对应的八进制数字。例如：<code>001 010</code> = <code>12</code>。</li>
        </ul>
      </el-text>
      <el-text v-else>
        <p>A positional numeral system represents all numbers using a finite set of symbols. The number of unique symbols is called the radix (or base); a system with radix n is called Base-n.</p>

        <p class="mt-3 font-bold">Common Bases:</p>
        <ul class="list-disc pl-6 mt-1 space-y-1">
          <li><strong>Binary (Base-2)</strong>: Uses digits 0 and 1; the foundation of all computer storage and computation.</li>
          <li><strong>Octal (Base-8)</strong>: Uses digits 0–7; commonly used for Unix/Linux file permissions such as <code>chmod 755</code>.</li>
          <li><strong>Decimal (Base-10)</strong>: Uses digits 0–9; the standard everyday numbering system.</li>
          <li><strong>Hexadecimal (Base-16)</strong>: Uses 0–9 and A–F; widely used for color codes (e.g. <code>#FF5733</code>), memory addresses, and MAC addresses.</li>
          <li><strong>Base-32</strong>: Uses digits + uppercase letters, excluding easily confused characters I, L, O, U; often used in encoding and serial numbers.</li>
          <li><strong>Base-58</strong>: Uses digits + upper/lowercase letters, excluding 0, O, l, I; widely used in Bitcoin addresses and IPFS hashes.</li>
          <li><strong>Base-62</strong>: Uses 0–9, a–z, A–Z (62 characters); commonly used for URL shorteners and unique ID encoding.</li>
          <li><strong>Base-64</strong>: Uses digits + upper/lowercase letters + <code>+/</code>; widely used for data transmission such as email attachments and inline images.</li>
        </ul>

        <p class="mt-3 font-bold">Common Conversion Methods:</p>
        <ul class="list-disc pl-6 mt-1 space-y-1">
          <li><strong>Decimal → Binary</strong>: Repeatedly divide by 2 and read the remainders from bottom to top. Example: 10 → <code>1010</code>.</li>
          <li><strong>Binary → Decimal</strong>: Multiply each bit by its corresponding power of 2 and sum them up. Example: <code>1010</code> = 1×2³ + 0×2² + 1×2¹ + 0×2⁰ = <code>10</code>.</li>
          <li><strong>Decimal → Hexadecimal</strong>: Repeatedly divide by 16, representing remainders 10–15 as A–F. Example: 255 = <code>FF</code>.</li>
          <li><strong>Binary → Hexadecimal</strong>: Group every 4 bits and convert each group to a hex digit. Example: <code>1010 1111</code> = <code>AF</code>.</li>
          <li><strong>Binary → Octal</strong>: Group every 3 bits and convert each group to an octal digit. Example: <code>001 010</code> = <code>12</code>.</li>
        </ul>
      </el-text>
    </ToolDetail>

  </div>
</template>

<style scoped>
.choosetranoptions-select{
  @apply w-24
}
</style>