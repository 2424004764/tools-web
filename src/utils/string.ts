import { ElMessage } from 'element-plus';
import clipboard3 from 'vue-clipboard3'
import { isEnglish } from '@/i18n'

/**
 * 转义特殊字符
 * str: string: 需处理的字符串
 * reg: string: 需转义的特殊字符
 * 
 * @param reg 
 */
export function transferred(str: string, reg: string = "`~!@#$^&*()=|{}':;',\\[\\].<>/?~！@#￥……&*（）;—|【】‘；：”“'。，、？") {
    let pattern = new RegExp("[" + reg + "]");
    let res = '';
    Array.from(str).forEach((char: any) => {
      res += char.replace(pattern, `\\${char}`);
    });
    return res;
}

/**
 * 复制文本
 * @param resStr 文本内容
 * @returns 
 */
export function copy(resStr: string) {
  try {
    //check
    if (resStr == '') {
      ElMessage({
        message: isEnglish() ? 'Nothing to copy' : '无可复制内容',
        type: "warning",
        duration: 1500
      })
      return
    }
    //copy
    const {toClipboard} = clipboard3()
    toClipboard(resStr)
    ElMessage({
      message: isEnglish() ? 'Copied' : '复制成功',
      type: "success",
      duration: 1500
    })
  } catch (error) {
    ElMessage({
      message: isEnglish() ? 'Copy failed' : '复制失败',
      type: "error",
      duration: 1500
    })
  }
}

/**
 * 按指定字符生成随机字符串(场景：生成随机密码)
 * 
 * @param char 
 * @param length 
 * @returns 
 */
export function genRandomStrByChars(chars: string, length: number): string {
  let password = '';  
  for (let i = 0; i < length; i++) {  
    const randomIndex = Math.floor(Math.random() * chars.length);  
    password += chars[randomIndex];  
  }  
  return password;  
}

/**
 * 数字转中文大写金额
 * @param num 
 * @returns 
 */
export function numberToChinese(num: number | string): string {
  const raw = String(num).trim()
  if (!raw || !/^-?\d+(\.\d+)?$/.test(raw)) {
    ElMessage({
      message: '请输入有效的数字金额',
      type: 'warning',
      duration: 1500
    })
    return ''
  }

  const isNegative = raw.startsWith('-')
  const unsigned = isNegative ? raw.slice(1) : raw
  const [intPartRaw, decPartRaw = ''] = unsigned.split('.')
  const intPart = intPartRaw.replace(/^0+/, '') || '0'

  if (intPart.length > 13) {
    ElMessage({
      message: '金额太大无法转换',
      type: 'error',
      duration: 1500
    })
    return ''
  }

  const digits = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖']
  const smallUnits = ['', '拾', '佰', '仟']
  const sectionUnits = ['', '万', '亿', '万亿']

  const convertSection = (sec: string): string => {
    let res = ''
    let zeroFlag = false
    const len = sec.length
    for (let i = 0; i < len; i++) {
      const n = Number(sec[i])
      if (n === 0) {
        zeroFlag = true
      } else {
        if (zeroFlag && res !== '') {
          res += digits[0]
        }
        res += digits[n] + smallUnits[len - 1 - i]
        zeroFlag = false
      }
    }
    return res
  }

  let intChinese = ''
  if (intPart !== '0') {
    const sections: string[] = []
    for (let end = intPart.length; end > 0; end -= 4) {
      sections.unshift(intPart.slice(Math.max(0, end - 4), end))
    }
    let needZero = false
    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i]
      const secStr = convertSection(sec)
      const unit = sectionUnits[sections.length - 1 - i]
      if (secStr === '') {
        needZero = intChinese !== ''
      } else {
        if (intChinese !== '' && (needZero || sec.startsWith('0'))) {
          intChinese += digits[0]
        }
        intChinese += secStr + unit
        needZero = false
      }
    }
  }

  const decPart = decPartRaw.slice(0, 2)
  const jiao = decPart.length >= 1 ? Number(decPart[0]) : 0
  const fen = decPart.length >= 2 ? Number(decPart[1]) : 0

  let result = ''
  if (intPart === '0' && jiao === 0 && fen === 0) {
    result = '零元整'
  } else {
    if (intChinese) {
      result += intChinese + '元'
    }
    if (jiao === 0 && fen === 0) {
      result += '整'
    } else {
      if (jiao > 0) {
        result += digits[jiao] + '角'
      } else if (intChinese) {
        result += '零'
      }
      if (fen > 0) {
        result += digits[fen] + '分'
      }
    }
  }

  return (isNegative && result !== '零元整' ? '负' : '') + result
}

//rtrim: 删除右侧指定字符， 默认删除空格
export function rtrim(str, char = ' ') {
    return str.replace(new RegExp('\\'+char+'+$', 'g'), '');
}

const StringUtils = {
  transferred,
  copy,
  genRandomStrByChars,
  numberToChinese,
  rtrim,
}

export default StringUtils