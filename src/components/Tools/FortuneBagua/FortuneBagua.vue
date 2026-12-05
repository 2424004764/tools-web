<script setup lang="ts">
import { computed, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

type FortuneResult = {
  zodiac: string
  zodiacDesc: string
  bagua: string
  baguaDesc: string
  element: string
  luckyColor: string
  luckyDirection: string
  advice: string
}

const title = computed(() => (isEn.value ? 'Fortune & Bagua Tool' : '命理八卦工具'))
const birthDate = ref('')
const gender = ref<'male' | 'female'>('male')
const errorMessage = ref('')
const fortuneResult = ref<FortuneResult | null>(null)

const zodiacList = [
  { name: '鼠', enName: 'Rat', element: '水', enElement: 'Water', desc: '机敏灵活，具有良好的适应力和直觉判断。', enDesc: 'Quick-witted and adaptable, with strong intuition and sharp judgment.' },
  { name: '牛', enName: 'Ox', element: '土', enElement: 'Earth', desc: '稳重可靠，勤奋踏实，适合扎实耕耘和守成。', enDesc: 'Steady, reliable, and diligent—well suited for long-term cultivation and stability.' },
  { name: '虎', enName: 'Tiger', element: '木', enElement: 'Wood', desc: '勇猛果敢，充满活力，擅长开拓与迎接挑战。', enDesc: 'Bold, decisive, and energetic—excels at pioneering and taking on challenges.' },
  { name: '兔', enName: 'Rabbit', element: '木', enElement: 'Wood', desc: '温柔细腻，心思细腻，适合用心经营人际关系。', enDesc: 'Gentle and perceptive—great at nurturing harmonious relationships.' },
  { name: '龙', enName: 'Dragon', element: '土', enElement: 'Earth', desc: '气场强大，自信大方，适合承担重要任务与目标。', enDesc: 'Charismatic and confident—naturally suited for major responsibilities and ambitious goals.' },
  { name: '蛇', enName: 'Snake', element: '火', enElement: 'Fire', desc: '沉稳睿智，洞察力强，擅长深度思考与谋划。', enDesc: 'Calm, wise, and insightful—excels at deep thinking and strategic planning.' },
  { name: '马', enName: 'Horse', element: '火', enElement: 'Fire', desc: '热情奔放，行动力强，适合追求自由与快速进展。', enDesc: 'Passionate and action-oriented—thrives on freedom and swift momentum.' },
  { name: '羊', enName: 'Goat', element: '土', enElement: 'Earth', desc: '温和包容，富于同理心，适合营造稳定的情感氛围。', enDesc: 'Warm, empathetic, and inclusive—creates calm and supportive environments.' },
  { name: '猴', enName: 'Monkey', element: '金', enElement: 'Metal', desc: '机智灵活，善于变通，适合解决复杂问题与创新。', enDesc: 'Clever and versatile—skilled at creative problem-solving and innovation.' },
  { name: '鸡', enName: 'Rooster', element: '金', enElement: 'Metal', desc: '细致谨慎，追求完美，适合计划与执行细节工作。', enDesc: 'Meticulous and conscientious—excels at planning and detail-oriented execution.' },
  { name: '狗', enName: 'Dog', element: '土', enElement: 'Earth', desc: '忠诚务实，责任感强，适合稳定合作与长期发展。', enDesc: 'Loyal, practical, and responsible—ideal for steady partnerships and lasting growth.' },
  { name: '猪', enName: 'Pig', element: '水', enElement: 'Water', desc: '坦诚宽厚，心态平和，适合人际和谐与积累福气。', enDesc: 'Sincere, generous, and easygoing—attracts harmony and steady good fortune.' },
]

const baguaList = [
  {
    name: '乾',
    enName: 'Qian (Heaven)',
    desc: '乾为天，象征自强不息与开拓精神。适合担当、创新与领袖角色。',
    enDesc: 'Qian represents Heaven, symbolizing perseverance and pioneering spirit. Ideal for leadership and innovation.',
    luckyColor: '金色',
    enLuckyColor: 'Gold',
    luckyDirection: '西北',
    enLuckyDirection: 'Northwest'
  },
  {
    name: '坤',
    enName: 'Kun (Earth)',
    desc: '坤为地，象征厚德载物与稳健守成。适合积蓄能量、稳步推进与照顾他人。',
    enDesc: 'Kun represents Earth, symbolizing virtue, stability, and nurturing. Ideal for steady progress and support.',
    luckyColor: '黄色',
    enLuckyColor: 'Yellow',
    luckyDirection: '西南',
    enLuckyDirection: 'Southwest'
  },
  {
    name: '震',
    enName: 'Zhen (Thunder)',
    desc: '震为雷，象征行动力与快速变化。适合主动出击与打破僵局。',
    enDesc: 'Zhen represents Thunder, symbolizing initiative and swift change. Ideal for taking action and breakthroughs.',
    luckyColor: '绿色',
    enLuckyColor: 'Green',
    luckyDirection: '东方',
    enLuckyDirection: 'East'
  },
  {
    name: '巽',
    enName: 'Xun (Wind)',
    desc: '巽为风，象征沟通与灵活应变。适合拓展关系、传播影响与创造机会。',
    enDesc: 'Xun represents Wind, symbolizing communication and adaptability. Ideal for networking and creating opportunities.',
    luckyColor: '青色',
    enLuckyColor: 'Cyan',
    luckyDirection: '东南',
    enLuckyDirection: 'Southeast'
  },
  {
    name: '坎',
    enName: 'Kan (Water)',
    desc: '坎为水，象征智慧与应对风险。适合沉着应对挑战、稳健转机。',
    enDesc: 'Kan represents Water, symbolizing wisdom and resilience. Ideal for navigating challenges calmly.',
    luckyColor: '黑色',
    enLuckyColor: 'Black',
    luckyDirection: '北方',
    enLuckyDirection: 'North'
  },
  {
    name: '离',
    enName: 'Li (Fire)',
    desc: '离为火，象征热情与表达力。适合展示自我、激发创意与追求光明目标。',
    enDesc: 'Li represents Fire, symbolizing passion and expression. Ideal for creativity and pursuing bright goals.',
    luckyColor: '红色',
    enLuckyColor: 'Red',
    luckyDirection: '南方',
    enLuckyDirection: 'South'
  },
  {
    name: '艮',
    enName: 'Gen (Mountain)',
    desc: '艮为山，象征静止与守望。适合沉淀修身、磨练意志与做好内在准备。',
    enDesc: 'Gen represents Mountain, symbolizing stillness and reflection. Ideal for self-cultivation and preparation.',
    luckyColor: '棕色',
    enLuckyColor: 'Brown',
    luckyDirection: '东北',
    enLuckyDirection: 'Northeast'
  },
  {
    name: '兑',
    enName: 'Dui (Lake)',
    desc: '兑为泽，象征喜悦与人际。适合协调关系、享受轻松氛围与传播欢乐。',
    enDesc: 'Dui represents Lake, symbolizing joy and harmony. Ideal for social connection and spreading positivity.',
    luckyColor: '白色',
    enLuckyColor: 'White',
    luckyDirection: '西方',
    enLuckyDirection: 'West'
  },
]

const getChineseZodiac = (year: number) => {
  const index = (year - 4) % 12
  return zodiacList[index < 0 ? index + 12 : index]
}

const getBagua = (year: number, month: number, day: number) => {
  const index = (year + month + day) % baguaList.length
  return baguaList[index]
}

const queryFortune = () => {
  if (!birthDate.value) {
    errorMessage.value = isEn.value ? 'Please select a birth date first.' : '请先选择出生日期。'
    fortuneResult.value = null
    return
  }

  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(birthDate.value.trim())
  if (!match) {
    errorMessage.value = isEn.value ? 'Invalid birth date format. Please select again.' : '出生日期格式不正确，请重新选择。'
    fortuneResult.value = null
    return
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() + 1 !== month ||
    date.getDate() !== day
  ) {
    errorMessage.value = isEn.value ? 'Invalid birth date format. Please select again.' : '出生日期格式不正确，请重新选择。'
    fortuneResult.value = null
    return
  }
  const zodiac = getChineseZodiac(year)
  const bagua = getBagua(year, month, day)

  fortuneResult.value = isEn.value
    ? {
        zodiac: `${year} (${zodiac.enName})`,
        zodiacDesc: zodiac.enDesc,
        bagua: bagua.enName,
        baguaDesc: bagua.enDesc,
        element: zodiac.enElement,
        luckyColor: bagua.enLuckyColor,
        luckyDirection: bagua.enLuckyDirection,
        advice: `Your profile favors steady progress. Combine the ${zodiac.enElement} nature of the ${zodiac.enName} with the traits of ${bagua.enName} when planning your routine and goals.`
      }
    : {
        zodiac: `${year}年（${zodiac.name}）`,
        zodiacDesc: zodiac.desc,
        bagua: bagua.name,
        baguaDesc: bagua.desc,
        element: zodiac.element,
        luckyColor: bagua.luckyColor,
        luckyDirection: bagua.luckyDirection,
        advice: `你的八字命理适合稳中求进，建议结合${zodiac.name}生肖的${zodiac.element}属性，结合${bagua.name}卦的特质来制定计划和调整作息。`
      }
  errorMessage.value = ''
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="title" />

    <div class="p-4 rounded-2xl bg-white shadow-sm border border-slate-200">
      <div class="mb-4">
        <div class="text-h2 font-semibold">{{ isEn ? 'Fortune & Bagua Tool' : '命理八卦工具' }}</div>
        <div class="mt-1 text-body-sm text-slate-500">{{ isEn ? 'Enter your birth date to generate Chinese zodiac, Bagua trigram, Five Elements, and fortune insights.' : '输入出生日期，系统会根据生肖与八卦生成命理结果，给出性格、五行与运势建议。' }}</div>
      </div>

      <div class="space-y-4">
        <el-row :gutter="16">
          <el-col :xs="24" :sm="12">
            <el-form-item :label="isEn ? 'Birth Date' : '出生日期'">
              <el-date-picker v-model="birthDate" type="date" :placeholder="isEn ? 'Select birth date' : '请选择出生日期'" value-format="YYYY-MM-DD" class="w-full" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item :label="isEn ? 'Gender (Optional)' : '性别（可选）'">
              <el-radio-group v-model="gender" class="flex gap-4">
                <el-radio label="male">{{ isEn ? 'Male' : '男' }}</el-radio>
                <el-radio label="female">{{ isEn ? 'Female' : '女' }}</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>

        <div class="flex flex-wrap gap-3 items-center">
          <el-button type="primary" @click="queryFortune">{{ isEn ? 'Generate Reading' : '生成命理结果' }}</el-button>
          <span class="text-body-sm text-slate-500">{{ isEn ? 'Generates zodiac, Bagua trigram, lucky color, and lucky direction based on your birth date.' : '根据出生年月日生成生肖命理和八卦卦象，提供吉祥色与吉位方向参考。' }}</span>
        </div>

        <el-alert v-if="errorMessage" :title="errorMessage" type="warning" show-icon />

        <div v-if="fortuneResult" class="space-y-4">
          <el-card class="border border-slate-200">
            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <div class="text-body-sm text-slate-500">{{ isEn ? 'Chinese Zodiac' : '生肖命理' }}</div>
                <div class="text-h3 font-semibold">{{ fortuneResult.zodiac }}</div>
              </div>
              <div>
                <div class="text-body-sm text-slate-500">{{ isEn ? 'Bagua Trigram' : '八卦卦象' }}</div>
                <div class="text-h3 font-semibold">{{ fortuneResult.bagua }}</div>
              </div>
              <div>
                <div class="text-body-sm text-slate-500">{{ isEn ? 'Five Element' : '五行属性' }}</div>
                <div class="text-h3 font-semibold">{{ fortuneResult.element }}</div>
              </div>
              <div>
                <div class="text-body-sm text-slate-500">{{ isEn ? 'Lucky Color' : '吉祥颜色' }}</div>
                <div class="text-h3 font-semibold">{{ fortuneResult.luckyColor }}</div>
              </div>
              <div>
                <div class="text-body-sm text-slate-500">{{ isEn ? 'Lucky Direction' : '吉位方向' }}</div>
                <div class="text-h3 font-semibold">{{ fortuneResult.luckyDirection }}</div>
              </div>
            </div>
          </el-card>

          <el-card class="border border-slate-200">
            <div class="text-body-sm text-slate-500">{{ isEn ? 'Reading Details' : '命理解析' }}</div>
            <div class="mt-3 space-y-4 text-body text-slate-700">
              <div>{{ fortuneResult.zodiacDesc }}</div>
              <div>{{ fortuneResult.baguaDesc }}</div>
              <div>{{ fortuneResult.advice }}</div>
            </div>
          </el-card>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn ? 'This Fortune & Bagua tool generates your Chinese zodiac and Bagua trigram from your birth date, showing your Five Element, lucky color, lucky direction, and general guidance for personality and daily reference.' : '命理八卦工具基于出生日期自动生成生肖和八卦卦象，输出五行属性、吉祥颜色、吉位方向和命理建议。适合用于快速了解个人性格趋势与日常运势参考。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
