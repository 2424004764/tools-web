<script setup lang="ts">
import { reactive, ref, onMounted, onUnmounted, computed } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: computed(() => isEn.value ? 'Memory Match' : '记忆力翻牌'),
})

// 游戏状态
const gameState = reactive({
  isPlaying: false,
  score: 0,
  highScore: 0,
  isNewRecord: false,
  gameOver: false,
  moves: 0,
  time: 0,
})

// 格子数选项（仅偶数阶网格可两两配对）
const gridSizeOptions = [
  { label: '4×4', value: 4 },
  { label: '6×6', value: 6 },
  { label: '8×8', value: 8 },
]

// 游戏配置
const config = reactive({
  gridSize: window.innerWidth < 768 ? 4 : 6, // 移动端4x4，桌面端6x6
  cardSize: window.innerWidth < 768 ? 60 : 80,
  flipDuration: 500,
  matchDelay: 1000,
})

// 当前选择的格子数
const selectedGridSize = ref(6)

// 检测是否为移动端
const isMobile = ref(false)

// 获取可用的格子数选项（移动端只显示4×4）
const availableGridSizeOptions = computed(() => {
  if (isMobile.value) {
    return [{ label: '4×4', value: 4 }]
  }
  return gridSizeOptions
})

// 检测设备类型
const detectDevice = () => {
  isMobile.value = window.innerWidth < 768
  if (isMobile.value) {
    selectedGridSize.value = 4
  }
}

// 卡片数据
const cards = ref<Array<{
  id: number
  value: string
  isFlipped: boolean
  isMatched: boolean
  isLocked: boolean
}>>([])

// 当前翻开的卡片
const flippedCards = ref<number[]>([])
let gameTimer: ReturnType<typeof setInterval> | null = null
let flipTimer: ReturnType<typeof setTimeout> | null = null

const clearFlipTimer = () => {
  if (flipTimer) {
    clearTimeout(flipTimer)
    flipTimer = null
  }
}

// 卡片符号（至少 32 个不重复符号以支持 8×8）
const cardSymbols = [
  '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼',
  '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔',
  '🐧', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴',
  '🦄', '🐝', '🐛', '🦋', '🐜', '🐢', '🐙', '🐬',
  '🐳', '🦒', '🦓', '🦩',
]

// 初始化游戏
const initGame = () => {
  const totalCards = selectedGridSize.value * selectedGridSize.value
  const symbols = cardSymbols.slice(0, totalCards / 2)
  const gameCards: Array<{
    id: number
    value: string
    isFlipped: boolean
    isMatched: boolean
    isLocked: boolean
  }> = []
  
  // 创建配对卡片
  for (let i = 0; i < symbols.length; i++) {
    gameCards.push(
      { id: i * 2, value: symbols[i], isFlipped: false, isMatched: false, isLocked: false },
      { id: i * 2 + 1, value: symbols[i], isFlipped: false, isMatched: false, isLocked: false }
    )
  }
  
  // 随机打乱卡片
  cards.value = gameCards.sort(() => Math.random() - 0.5)
}

// 开始游戏
const startGame = () => {
  clearFlipTimer()
  if (gameTimer) {
    clearInterval(gameTimer)
    gameTimer = null
  }
  gameState.isPlaying = true
  gameState.gameOver = false
  gameState.isNewRecord = false
  gameState.score = 0
  gameState.moves = 0
  gameState.time = 0
  flippedCards.value = []
  
  initGame()
  
  // 开始计时
  gameTimer = setInterval(() => {
    if (gameState.isPlaying) {
      gameState.time++
    }
  }, 1000)
}

// 翻牌
const flipCard = (index: number) => {
  if (!gameState.isPlaying || cards.value[index].isLocked || cards.value[index].isMatched) {
    return
  }
  
  // 如果已经翻开了两张卡片，不能再翻
  if (flippedCards.value.length >= 2) {
    return
  }
  
  // 如果这张卡片已经翻开，不能再翻
  if (cards.value[index].isFlipped) {
    return
  }
  
  // 翻开卡片
  cards.value[index].isFlipped = true
  flippedCards.value.push(index)
  
  // 如果翻开了两张卡片，检查是否匹配
  if (flippedCards.value.length === 2) {
    gameState.moves++
    const [index1, index2] = flippedCards.value
    const card1 = cards.value[index1]
    const card2 = cards.value[index2]
    
    if (card1.value === card2.value) {
      // 匹配成功
      card1.isMatched = true
      card2.isMatched = true
      gameState.score += 10
      flippedCards.value = []
      
      // 检查游戏是否结束
      if (cards.value.every(card => card.isMatched)) {
        gameOver()
      }
    } else {
      // 匹配失败，延迟后翻回
      clearFlipTimer()
      flipTimer = setTimeout(() => {
        card1.isFlipped = false
        card2.isFlipped = false
        flippedCards.value = []
        flipTimer = null
      }, config.matchDelay)
    }
  }
}

// 游戏结束
const gameOver = () => {
  gameState.isPlaying = false
  gameState.gameOver = true
  
  if (gameTimer) {
    clearInterval(gameTimer)
    gameTimer = null
  }
  
  // 计算最终得分（基于时间、步数等）
  const timeBonus = Math.max(0, 100 - gameState.time * 2)
  const moveBonus = Math.max(0, 50 - gameState.moves * 2)
  gameState.score += timeBonus + moveBonus
  
  if (gameState.score > gameState.highScore) {
    gameState.isNewRecord = true
    gameState.highScore = gameState.score
  } else {
    gameState.isNewRecord = false
  }
}

// 重新开始
const restartGame = () => {
  clearFlipTimer()
  if (gameTimer) {
    clearInterval(gameTimer)
    gameTimer = null
  }
  startGame()
}

// 重置游戏（不保存当前进度）
const resetGame = () => {
  clearFlipTimer()
  if (gameTimer) {
    clearInterval(gameTimer)
    gameTimer = null
  }
  gameState.isPlaying = false
  gameState.gameOver = false
  gameState.isNewRecord = false
  gameState.score = 0
  gameState.moves = 0
  gameState.time = 0
  flippedCards.value = []
  cards.value = []
}

// 格式化时间
const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

// 生命周期
onMounted(() => {
  // 检测设备类型
  detectDevice()
  
  // 监听窗口大小变化
  window.addEventListener('resize', detectDevice)
  
  // 从localStorage加载最高分
  const savedHighScore = localStorage.getItem('memoryHighScore')
  if (savedHighScore) {
    gameState.highScore = parseInt(savedHighScore)
  }
})

onUnmounted(() => {
  clearFlipTimer()
  if (gameTimer) {
    clearInterval(gameTimer)
    gameTimer = null
  }
  // 移除事件监听器
  window.removeEventListener('resize', detectDevice)
  // 保存最高分
  localStorage.setItem('memoryHighScore', gameState.highScore.toString())
})
</script>

<template>
  <div class="flex flex-col mt-3 ml-4 flex-1 mr-3">
    <DetailHeader :title="info.title"></DetailHeader>

    <div class="p-6 rounded-2xl bg-white shadow-sm border border-gray-200">
      <div class="max-w-2xl mx-auto">
        <!-- 游戏信息 -->
        <div class="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div class="text-center bg-blue-50 p-3 rounded-lg border border-blue-200">
            <h3 class="text-sm font-medium text-blue-900">{{ isEn ? 'Score' : '得分' }}</h3>
            <p class="text-xl font-bold text-blue-600">{{ gameState.score }}</p>
          </div>
          <div class="text-center bg-green-50 p-3 rounded-lg border border-green-200">
            <h3 class="text-sm font-medium text-green-900">{{ isEn ? 'Best Score' : '最高分' }}</h3>
            <p class="text-xl font-bold text-green-600">{{ gameState.highScore }}</p>
          </div>
          <div class="text-center bg-purple-50 p-3 rounded-lg border border-purple-200">
            <h3 class="text-sm font-medium text-purple-900">{{ isEn ? 'Moves' : '步数' }}</h3>
            <p class="text-xl font-bold text-purple-600">{{ gameState.moves }}</p>
          </div>
          <div class="text-center bg-orange-50 p-3 rounded-lg border border-orange-200">
            <h3 class="text-sm font-medium text-orange-900">{{ isEn ? 'Time' : '时间' }}</h3>
            <p class="text-xl font-bold text-orange-600">{{ formatTime(gameState.time) }}</p>
          </div>
          <div class="text-center bg-indigo-50 p-3 rounded-lg border border-indigo-200">
            <h3 class="text-sm font-medium text-indigo-900">{{ isEn ? 'Grid Size' : '格子数' }}</h3>
            <p class="text-xl font-bold text-indigo-600">{{ selectedGridSize }}×{{ selectedGridSize }}</p>
          </div>
        </div>

        <!-- 格子数选择 -->
        <div v-if="!isMobile" class="flex justify-center mb-6">
          <div class="bg-gray-50 p-4 rounded-lg border border-gray-200">
            <h3 class="text-sm font-medium text-gray-700 mb-3 text-center">{{ isEn ? 'Select Grid Size' : '选择格子数' }}</h3>
            <div class="flex gap-2">
              <el-button
                v-for="option in availableGridSizeOptions"
                :key="option.value"
                :type="selectedGridSize === option.value ? 'primary' : 'default'"
                :disabled="gameState.isPlaying"
                @click="selectedGridSize = option.value"
                class="min-w-[60px]"
              >
                {{ option.label }}
              </el-button>
            </div>
          </div>
        </div>

        <!-- 游戏控制 -->
        <div class="flex justify-center mb-6 gap-4">
          <el-button 
            v-if="!gameState.isPlaying && !gameState.gameOver"
            @click="startGame" 
            type="primary"
            class="bg-blue-500 hover:bg-blue-600 border-blue-600"
          >
            {{ isEn ? 'Start Game' : '开始游戏' }}
          </el-button>
          <el-button 
            v-if="gameState.isPlaying"
            @click="restartGame" 
            type="warning"
            class="bg-orange-500 hover:bg-orange-600 border-orange-600"
          >
            {{ isEn ? 'Restart' : '重新开始' }}
          </el-button>
          <el-button 
            v-if="gameState.gameOver"
            @click="restartGame" 
            type="success"
            class="bg-green-500 hover:bg-green-600 border-green-600"
          >
            {{ isEn ? 'Play Again' : '再来一局' }}
          </el-button>
          <el-button 
            v-if="gameState.isPlaying || gameState.gameOver"
            @click="resetGame" 
            type="info"
            class="bg-gray-500 hover:bg-gray-600 border-gray-600"
          >
            {{ isEn ? 'Reset Game' : '重置游戏' }}
          </el-button>
        </div>

        <!-- 游戏区域 -->
        <div class="flex justify-center mb-6">
          <div 
            class="bg-gray-100 p-4 rounded-lg shadow-lg"
            :style="{
              display: 'grid',
              gridTemplateColumns: `repeat(${selectedGridSize}, ${config.cardSize}px)`,
              gap: '8px'
            }"
          >
            <div
              v-for="(card, index) in cards"
              :key="card.id"
              class="relative cursor-pointer transition-all duration-300 transform hover:scale-105"
              :class="{
                'rotate-y-180': card.isFlipped || card.isMatched,
                'opacity-50': card.isMatched
              }"
              @click="flipCard(index)"
              :style="{
                width: config.cardSize + 'px',
                height: config.cardSize + 'px'
              }"
            >
              <!-- 卡片背面 -->
              <div
                v-if="!card.isFlipped && !card.isMatched"
                class="absolute inset-0 bg-gradient-to-br from-blue-400 to-blue-600 rounded-lg shadow-md flex items-center justify-center text-white text-2xl font-bold"
              >
                ?
              </div>
              
              <!-- 卡片正面 -->
              <div
                v-if="card.isFlipped || card.isMatched"
                class="absolute inset-0 bg-white rounded-lg shadow-md flex items-center justify-center text-4xl"
                :class="{
                  'bg-green-100 border-2 border-green-400': card.isMatched
                }"
              >
                {{ card.value }}
              </div>
            </div>
          </div>
        </div>

        <!-- 游戏结束提示 -->
        <div v-if="gameState.gameOver" class="text-center mb-6">
          <div class="bg-green-50 border-2 border-green-300 rounded-lg p-4 shadow-md">
            <h3 class="text-lg font-medium text-green-900 mb-2">{{ isEn ? 'Congratulations!' : '恭喜完成！' }}</h3>
            <p class="text-green-600">{{ isEn ? 'Final Score:' : '最终得分:' }} {{ gameState.score }}</p>
            <p class="text-green-600">{{ isEn ? 'Time:' : '用时:' }} {{ formatTime(gameState.time) }}</p>
            <p class="text-green-600">{{ isEn ? 'Moves:' : '步数:' }} {{ gameState.moves }}</p>
            <p v-if="gameState.isNewRecord" class="text-yellow-600 font-medium mt-2">
              {{ isEn ? 'New Record! You set a new high score!' : '新纪录！恭喜你创造了新的最高分！' }}
            </p>
          </div>
        </div>

        <!-- 游戏说明 -->
        <div class="bg-gray-50 rounded-lg p-4 border-2 border-gray-200 shadow-sm">
          <h3 class="text-lg font-medium text-gray-900 mb-3">{{ isEn ? 'How to Play' : '游戏说明' }}</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
            <div class="bg-white p-3 rounded border border-gray-200">
              <p><strong class="text-blue-600">{{ isEn ? 'Goal:' : '游戏目标：' }}</strong>{{ isEn ? 'Find all matching pairs of cards' : '找到所有相同的卡片配对' }}</p>
              <p><strong class="text-blue-600">{{ isEn ? 'Controls:' : '操作方式：' }}</strong>{{ isEn ? 'Click cards to flip them over and match identical pairs' : '点击卡片翻开，找到相同的两张卡片' }}</p>
            </div>
            <div class="bg-white p-3 rounded border border-gray-200">
              <p><strong class="text-green-600">{{ isEn ? 'Scoring:' : '得分规则：' }}</strong>{{ isEn ? '+10 points per match; faster completion earns a higher bonus' : '每对匹配+10分，时间越短得分越高' }}</p>
              <p><strong class="text-red-600">{{ isEn ? 'Challenge:' : '挑战：' }}</strong>{{ isEn ? 'Finish the board in the fewest moves and shortest time' : '用最少的步数和时间完成游戏' }}</p>
            </div>
          </div>
        </div>

        <!-- 底部说明 -->
        <div class="mt-6 bg-blue-50 rounded-lg p-4 border border-blue-200">
          <h3 class="text-sm font-medium text-blue-900 mb-2">{{ isEn ? 'Device Compatibility' : '设备适配说明' }}</h3>
          <div class="text-xs text-blue-700 space-y-1">
            <p><strong>{{ isEn ? 'Mobile (Phone/Tablet):' : '移动端（手机/平板）：' }}</strong>{{ isEn ? 'Automatically adapts to a 4×4 grid for the best experience' : '自动适配为4×4格子，确保最佳游戏体验' }}</p>
            <p><strong>{{ isEn ? 'Desktop:' : '桌面端（电脑）：' }}</strong>{{ isEn ? 'Supports multiple grid sizes (4×4, 6×6, 8×8) for different difficulty levels' : '支持6×6到9×9多种格子数，可根据难度选择' }}</p>
            <p><strong>{{ isEn ? 'Controls:' : '操作提示：' }}</strong>{{ isEn ? 'Tap cards on mobile or click with a mouse on desktop' : '移动端点击卡片，桌面端支持鼠标点击' }}</p>
            <p><strong>{{ isEn ? 'Performance:' : '性能优化：' }}</strong>{{ isEn ? 'Larger grids are recommended on higher-performance devices' : '大格子数游戏建议在性能较好的设备上运行' }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- 工具详情 -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text v-if="isEn">
        A classic memory card matching game to test and train your memory:<br><br>
        Features: Classic card-flipping gameplay, cute emoji symbols, and real-time score tracking<br>
        Controls: Click cards to flip them and find matching pairs<br>
        Goal: Match all pairs in the fewest moves and shortest time<br>
        Benefits: Improves memory, observation, and reaction speed<br><br>
        Suitable for all ages as a fun brain-training puzzle game.
      </el-text>
      <el-text v-else>
        记忆力翻牌配对游戏，考验你的记忆力：<br><br>
        
        游戏特色：经典翻牌配对玩法，多种可爱表情符号，实时得分统计<br>
        操作方式：点击卡片翻开，找到相同的两张卡片进行配对<br>
        游戏目标：用最少的步数和时间找到所有卡片配对<br>
        训练效果：锻炼记忆力、观察力和反应速度<br><br>
        
        适合所有年龄段，是训练大脑记忆能力的益智游戏。
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
/* 卡片翻转动画 */
.rotate-y-180 {
  transform: rotateY(180deg);
}

/* 卡片悬停效果 */
.card-hover {
  transition: all 0.3s ease;
}

.card-hover:hover {
  transform: scale(1.05);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
}

/* 匹配成功的卡片动画 */
@keyframes matchPulse {
  0%, 100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.1);
  }
}

.matched {
  animation: matchPulse 0.5s ease-in-out;
}
</style> 