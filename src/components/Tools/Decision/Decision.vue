<script setup lang="ts">
import { reactive, onMounted, onBeforeUnmount, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
// import { copy } from '@/utils/string'
const info = reactive({
  title: "帮我决定",
  scope: '', //多个用`,`隔开
  randomVal: '',
  checked: '0',
  food: '沙县,烧腊,小炒肉,兰州拉面,汤饭,黄焖鸡,卤肉饭,蛋炒饭,羊肉粉,螺蛳粉,猪脚饭,白切鸡,肯德基,火锅,烧烤,泡面,西北风,煎饼果子',
  foodEn: 'Pizza,Burger,Sushi,Ramen,Tacos,Pasta,Salad,Fried Rice,BBQ,Hotpot,Curry,Sandwiches,Noodles,Steak',
  subject: '电影,听音乐,游戏,逛街,看电视,睡觉,吃饭,清洁,锻炼,学习,发呆,散步,购物,回家,唱歌',
  subjectEn: 'Watch a Movie,Listen to Music,Play Games,Shopping,Nap,Exercise,Study,Take a Walk,Read a Book,Cook,Sing',
})

const chooseStatus = ref(false)

const changeCheckBox = (val: any) => {
  switch(val) {
    case '0': 
      info.scope = isEn.value ? info.foodEn : info.food
      break;
    case '1': 
      info.scope = isEn.value ? info.subjectEn : info.subject
      break;
    default:
      info.scope = ''
      break;
  }
}

const init = () => {
  changeCheckBox(info.checked)
}

let chooseInterval: ReturnType<typeof setInterval> | null = null

const stopChooseInterval = () => {
  if (chooseInterval !== null) {
    clearInterval(chooseInterval)
    chooseInterval = null
  }
  chooseStatus.value = false
}

//选择
const choose = () => {
  stopChooseInterval()
  chooseStatus.value = true
  let count = 0
  let scopeList = info.scope.split(',')
  chooseInterval = setInterval(() => {
      const randomNum = Math.floor(Math.random() * scopeList.length); 
      info.randomVal = scopeList[randomNum]
      count++
      if (count > 10) {
        stopChooseInterval()
      }
  }, 50)
}

//clear
const clear = () => {
  stopChooseInterval()
  info.scope = ''
  info.checked = ''
  info.randomVal = ''
}

onMounted(() => {
  init()
})

onBeforeUnmount(() => {
  stopChooseInterval()
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white">
      <div>
        <el-radio-group v-model="info.checked" @change="changeCheckBox">
          <el-radio label="0" size="large">{{ isEn ? 'What to Eat' : '吃什么' }}</el-radio>
          <el-radio label="1" size="large">{{ isEn ? 'What to Do' : '干什么' }}</el-radio>
        </el-radio-group>
      </div>

      <div>
        <el-input type="textarea" v-model="info.scope" :rows="5"></el-input>
      </div>

      <div class="text-5xl h-24 leading-[6rem]" v-if="info.randomVal != ''">
        {{ info.randomVal }}
        <!-- <el-text class=""></el-text> -->
      </div>

      <div class="mt-3">
        <el-button @click="choose" v-if="!chooseStatus" type="primary">{{ isEn ? 'Decide for Me' : '帮我决定' }}</el-button>
        <el-button @click="choose" type="primary" disabled v-else>{{ isEn ? 'Deciding...' : '决定中...' }}</el-button>
        <el-button @click="clear">{{ isEn ? 'Clear' : '清空' }}</el-button>
      </div>
    </div>

    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        {{ isEn
          ? 'Can\'t decide? Customize your comma-separated options and let this tool pick one at random.'
          : '选择困难症患者的福音！由我来帮你决定，可自定义决定内容，随机选择决定'
        }}
      </el-text> 
    </ToolDetail>

  </div>
</template>

<style scoped>

</style>