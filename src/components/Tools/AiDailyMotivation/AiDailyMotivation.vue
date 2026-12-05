<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted } from "vue";
import DetailHeader from "@/components/Layout/DetailHeader/DetailHeader.vue";
import ToolDetail from "@/components/Layout/ToolDetail/ToolDetail.vue";
import { chat, generateImage } from "@/components/Tools/AiTextToVideo/api";
import { useLocale } from "@/i18n";

const { isEn } = useLocale();
const info = reactive({
  title: "AI每日励志鸡汤文",
  desc: "AI智能生成每日励志鸡汤文，支持多种风格选择，定时刷新，为你的每一天注入正能量。",
});

// 状态管理
const loading = ref(false);
const refreshing = ref(false);
const autoRefresh = ref(true);
const refreshInterval = ref(1); // 默认1分钟
const selectedStyle = ref("励志");
const generateCount = ref(5); // 新增：生成条数
const lastRefreshTime = ref<Date | null>(null);
const refreshTimer = ref<ReturnType<typeof setInterval> | null>(null);
const retryCount = ref(0); // 新增：重试次数

// 鸡汤文数据
const motivationList = ref<
  Array<{
    id: number;
    content: string;
    style: string;
    timestamp: Date;
  }>
>([]);

// 风格选项
const styleOptions = [
  { value: "励志", label: "励志", labelEn: "Motivation", emoji: "⚡" },
  { value: "情感", label: "情感", labelEn: "Emotion", emoji: "❤️" },
  { value: "成长", label: "成长", labelEn: "Growth", emoji: "⭐" },
  { value: "职场", label: "职场", labelEn: "Career", emoji: "💼" },
  { value: "学习", label: "学习", labelEn: "Study", emoji: "🎓" },
  { value: "生活", label: "生活", labelEn: "Life", emoji: "🏠" },
  { value: "友情", label: "友情", labelEn: "Friendship", emoji: "👫" },
  { value: "爱情", label: "爱情", labelEn: "Love", emoji: "💝" },
];

const getStyleLabel = (val: string) => {
  const found = styleOptions.find((s) => s.value === val);
  return found ? (isEn.value ? found.labelEn : found.label) : val;
};

// 生成条数选项
const countOptions = [
  { value: 1, label: "1条", labelEn: "1 quote" },
  { value: 2, label: "2条", labelEn: "2 quotes" },
  { value: 4, label: "4条", labelEn: "4 quotes" },
  { value: 5, label: "5条", labelEn: "5 quotes" },
  { value: 6, label: "6条", labelEn: "6 quotes" },
  { value: 8, label: "8条", labelEn: "8 quotes" },
  { value: 10, label: "10条", labelEn: "10 quotes" },
];

// 刷新间隔选项
const intervalOptions = [
  { value: 1, label: "1分钟", labelEn: "1 min" },
  { value: 5, label: "5分钟", labelEn: "5 mins" },
  { value: 10, label: "10分钟", labelEn: "10 mins" },
];

// 生成鸡汤文
const generateMotivations = async (isAutoRefresh: boolean = false) => {
  if (loading.value) return;

  loading.value = true;
  retryCount.value = 0;
  const maxRetries = 3;

  while (retryCount.value < maxRetries) {
    try {
      const prompt = `请生成${generateCount.value}条${selectedStyle.value}风格的励志鸡汤文，要求：
1. 每条鸡汤文要简洁有力，字数控制在30-50字之间
2. 内容要积极向上，富有哲理和启发性
3. 风格要符合"${selectedStyle.value}"主题
4. 每条鸡汤文单独一行，不要编号，不要标点符号结尾
5. 只输出鸡汤文内容，不要其他解释文字`;

      // Agnes 免费对话（走 /api/ai-proxy 通用代理）
      const text = await chat("agnes/agnes-2.5-flash", [
        { role: "user", content: prompt }
      ]);

      // 处理返回的文本，分割成多条鸡汤文
      const lines = text
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && line.length <= 100)
        .slice(0, generateCount.value);

      // 验证生成的内容是否有效
      if (lines.length === 0 || lines.some((line) => line.length < 10)) {
        throw new Error("生成的内容无效或过短");
      }

      // 生成新的鸡汤文列表
      const newMotivations = lines.map((content, index) => ({
        id: Date.now() + index,
        content,
        style: selectedStyle.value,
        timestamp: new Date(),
      }));

      // 只有在成功生成后才替换原有内容
      motivationList.value = newMotivations;
      lastRefreshTime.value = new Date();

      // 如果开启了自动刷新，设置定时器
      if (autoRefresh.value) {
        setupAutoRefresh();
      }

      // 成功生成，重置重试次数并跳出重试循环
      retryCount.value = 0;
      break;
    } catch (error) {
      retryCount.value++;
      console.error(`第${retryCount.value}次生成鸡汤文失败:`, error);

      // 如果还有重试机会，等待2秒后重试
      if (retryCount.value < maxRetries) {
        // 显示重试状态，但不清空现有内容
        console.log(`生成失败，2秒后进行第${retryCount.value + 1}次重试...`);
        await new Promise((resolve) => setTimeout(resolve, 2000)); // 等待2秒
        continue;
      }

      // 所有重试都失败了，保持原有内容不变
      console.log("所有重试都失败，保持原有内容");
      
      // 只有在手动刷新时才显示弹窗提示，自动刷新时不显示
      if (!isAutoRefresh) {
        alert(isEn.value ? `AI generation failed after ${maxRetries} retries. Please check your network and try again later. Showing the last generated quotes.` : `AI生成失败，已重试${maxRetries}次。请检查网络连接或稍后重试。当前显示的是上次成功生成的内容。`);
      }
    }
  }

  loading.value = false;
};

// 手动刷新
const refreshMotivations = async () => {
  if (refreshing.value) return;
  refreshing.value = true;
  try {
    await generateMotivations(false); // 手动刷新，传入false
  } finally {
    refreshing.value = false;
  }
};

// 设置自动刷新
const setupAutoRefresh = () => {
  // 先清除之前的定时器
  if (refreshTimer.value) {
    clearInterval(refreshTimer.value);
    refreshTimer.value = null;
  }
  
  // 只有在开启自动刷新时才设置新的定时器
  if (autoRefresh.value) {
    refreshTimer.value = setInterval(() => {
      generateMotivations(true); // 自动刷新，传入true
    }, refreshInterval.value * 60 * 1000);
  }
};

// 切换自动刷新
const toggleAutoRefresh = () => {
  autoRefresh.value = !autoRefresh.value;
  if (autoRefresh.value) {
    setupAutoRefresh();
  } else {
    // 关闭自动刷新时，清除定时器
    if (refreshTimer.value) {
      clearInterval(refreshTimer.value);
      refreshTimer.value = null;
    }
  }
};

// 复制鸡汤文
const copyMotivation = async (content: string) => {
  try {
    await navigator.clipboard.writeText(content);
    // 可以添加一个临时的成功提示
    const element = document.createElement("div");
    element.textContent = isEn.value ? "Copied" : "已复制";
    element.className =
      "fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded shadow-lg z-50";
    document.body.appendChild(element);
    setTimeout(() => {
      document.body.removeChild(element);
    }, 2000);
  } catch (error) {
    console.error("复制失败:", error);
  }
};

// 格式化时间
const formatTime = (date: Date) => {
  return date.toLocaleTimeString(isEn.value ? "en-US" : "zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

// 格式化日期
const formatDate = (date: Date) => {
  return date.toLocaleDateString(isEn.value ? "en-US" : "zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
};

// 新增：封面生成相关状态
// 修改：每条鸡汤文独立的封面生成状态
const generatingCovers = ref<{ [key: number]: boolean }>({});
const showCoverModal = ref(false);
const generatedCoverUrl = ref("");
const currentMotivation = ref("");
const currentMotivationId = ref<number | null>(null);
const abortController = ref<AbortController | null>(null);

// 生成封面
const generateCover = async (motivation: string, motivationId: number) => {
  if (generatingCovers.value[motivationId]) return;

  // 设置当前鸡汤文的生成状态
  generatingCovers.value[motivationId] = true;
  currentMotivation.value = motivation;
  currentMotivationId.value = motivationId;

  // 先显示弹窗
  showCoverModal.value = true;

  // 创建AbortController用于取消请求
  abortController.value = new AbortController();

  try {
    // 构造封面生成的提示词
    const coverPrompt = `励志鸡汤文封面背景：${motivation}，简约现代设计风格，渐变背景，适合作为文字封面，高清图片`;

    // Agnes 免费生图（走 /api/ai-proxy 通用代理）
    const images = await generateImage(
      "agnes/agnes-image-2.1-flash",
      coverPrompt,
      { width: 1024, height: 1024, n: 1 },
      abortController.value?.signal
    );
    if (!images || images.length === 0) {
      throw new Error("封面生成无结果");
    }
    const imageUrl = images[0];

    // 将文字叠加到图片上
    const finalImageUrl = await addTextToImage(imageUrl, motivation);
    generatedCoverUrl.value = finalImageUrl;

  } catch (error: any) {
    // 如果是取消请求导致的错误，不显示错误提示，但需要重置状态
    if (error?.name === 'AbortError') {
      console.log('请求已取消');
      return;
    }

    console.error("生成封面失败:", error);
    alert(isEn.value ? "Failed to generate cover, please try again later" : "封面生成失败，请稍后重试");

    // 生成失败时也需要重置状态
    if (currentMotivationId.value !== null) {
      generatingCovers.value[currentMotivationId.value] = false;
    }
  } finally {
    // 清理AbortController
    abortController.value = null;
  }
};

// 将文字叠加到图片上
const addTextToImage = (imageUrl: string, text: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onerror = () => {
      reject(new Error('封面图片加载失败'));
    };
    
    img.onload = () => {
      // 设置canvas尺寸
      canvas.width = img.width;
      canvas.height = img.height;
      
      // 绘制背景图片
      ctx.drawImage(img, 0, 0);
      
      // 添加半透明遮罩，让文字更清晰
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // 设置文字样式
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      // 根据文字长度调整字体大小
      const maxWidth = canvas.width * 0.8;
      let fontSize = Math.min(80, canvas.width / 15);
      
      // 分行处理长文本
      const words = text.split('');
      const lines: string[] = [];
      let currentLine = '';
      
      for (let i = 0; i < words.length; i++) {
        const testLine = currentLine + words[i];
        ctx.font = `${fontSize}px "Microsoft YaHei", sans-serif`;
        const metrics = ctx.measureText(testLine);
        
        if (metrics.width > maxWidth && currentLine !== '') {
          lines.push(currentLine);
          currentLine = words[i];
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) {
        lines.push(currentLine);
      }
      
      // 如果行数太多，减小字体
      if (lines.length > 4) {
        fontSize = Math.min(60, canvas.width / 20);
        ctx.font = `${fontSize}px "Microsoft YaHei", sans-serif`;
      }
      
      // 绘制文字
      const lineHeight = fontSize * 1.5;
      const totalHeight = lineHeight * lines.length;
      const startY = (canvas.height - totalHeight) / 2;
      
      lines.forEach((line, index) => {
        const y = startY + index * lineHeight;
        
        // 添加文字阴影
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;
        
        ctx.fillText(line, canvas.width / 2, y);
        
        // 重置阴影
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      });
      
      // 转换为base64
      try {
        const finalImageUrl = canvas.toDataURL('image/png');
        resolve(finalImageUrl);
      } catch (err) {
        reject(err);
      }
    };
    
    img.src = imageUrl;
  });
};

// 关闭封面弹窗
const closeCoverModal = () => {
  // 如果正在生成中，取消请求
  if (abortController.value) {
    abortController.value.abort();
    abortController.value = null;
  }
  
  // 重置当前鸡汤文的生成状态
  if (currentMotivationId.value !== null) {
    generatingCovers.value[currentMotivationId.value] = false;
  }
  
  showCoverModal.value = false;
  generatedCoverUrl.value = "";
  currentMotivation.value = "";
  currentMotivationId.value = null;
};

// 下载封面
const downloadCover = () => {
  if (!generatedCoverUrl.value) return;
  
  const link = document.createElement('a');
  link.download = `鸡汤文封面_${Date.now()}.png`;
  link.href = generatedCoverUrl.value;
  link.click();
};


// 组件挂载时自动生成一次
onMounted(() => {
  generateMotivations();
});

// 组件卸载时清理定时器
onUnmounted(() => {
  if (refreshTimer.value) {
    clearInterval(refreshTimer.value);
    refreshTimer.value = null;
  }
});

// 监听设置变化
const handleIntervalChange = () => {
  if (autoRefresh.value) {
    setupAutoRefresh();
  }
};

const handleStyleChange = () => {
  generateMotivations();
};

const handleCountChange = () => {
  generateMotivations();
};
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-6 rounded-2xl bg-white">
      <!-- 控制面板 -->
      <div
        class="mb-8 p-6 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200"
      >
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <!-- 风格选择 -->
          <div class="space-y-2">
            <label class="text-body-sm font-medium text-gray-700">{{ isEn ? 'Quote Style' : '鸡汤文风格' }}</label>
            <select
              v-model="selectedStyle"
              @change="handleStyleChange"
              class="w-full p-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option
                v-for="style in styleOptions"
                :key="style.value"
                :value="style.value"
              >
                {{ style.emoji }} {{ isEn ? style.labelEn : style.label }}
              </option>
            </select>
          </div>

          <!-- 生成条数选择 -->
          <div class="space-y-2">
            <label class="text-body-sm font-medium text-gray-700">{{ isEn ? 'Count' : '生成条数' }}</label>
            <select
              v-model="generateCount"
              @change="handleCountChange"
              class="w-full p-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option
                v-for="count in countOptions"
                :key="count.value"
                :value="count.value"
              >
                {{ isEn ? count.labelEn : count.label }}
              </option>
            </select>
          </div>

          <!-- 刷新间隔 -->
          <div class="space-y-2">
            <label class="text-body-sm font-medium text-gray-700"
              >{{ isEn ? 'Auto-Refresh Interval' : '自动刷新间隔' }}</label
            >
            <select
              v-model="refreshInterval"
              @change="handleIntervalChange"
              :disabled="!autoRefresh"
              class="w-full p-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
            >
              <option
                v-for="interval in intervalOptions"
                :key="interval.value"
                :value="interval.value"
              >
                {{ isEn ? interval.labelEn : interval.label }}
              </option>
            </select>
          </div>

          <!-- 自动刷新开关 -->
          <div class="space-y-2">
            <label class="text-body-sm font-medium text-gray-700">{{ isEn ? 'Auto-Refresh' : '自动刷新' }}</label>
            <div class="flex items-center">
              <button
                @click="toggleAutoRefresh"
                :class="[
                  'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
                  autoRefresh ? 'bg-blue-600' : 'bg-gray-200',
                ]"
              >
                <span
                  :class="[
                    'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                    autoRefresh ? 'translate-x-6' : 'translate-x-1',
                  ]"
                />
              </button>
              <span class="ml-2 text-body-sm text-gray-600">
                {{ autoRefresh ? (isEn ? "On" : "开启") : (isEn ? "Off" : "关闭") }}
              </span>
            </div>
          </div>

          <!-- 手动刷新按钮 -->
          <div class="space-y-2">
            <label class="text-body-sm font-medium text-gray-700">{{ isEn ? 'Action' : '操作' }}</label>
            <button
              @click="refreshMotivations"
              :disabled="refreshing || loading"
              class="w-full p-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              <span v-if="refreshing" class="flex items-center justify-center">
                <div class="refresh-spinner mr-2"></div>
                {{ isEn ? 'Refreshing...' : '刷新中...' }}
              </span>
              <span v-else>{{ isEn ? 'Refresh Now' : '立即刷新' }}</span>
            </button>
          </div>
        </div>

        <!-- 状态信息 -->
        <div
          class="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between text-body-sm text-gray-600 space-y-2 sm:space-y-0"
        >
          <div class="flex flex-col sm:flex-row sm:items-center space-y-2 sm:space-y-0 sm:space-x-4">
            <span
              >{{ isEn ? 'Status:' : '状态:' }}
              {{
                loading ? (isEn ? "Generating..." : "生成中...") : refreshing ? (isEn ? "Refreshing..." : "刷新中...") : (isEn ? "Ready" : "就绪")
              }}</span
            >
            <span v-if="lastRefreshTime">
              {{ isEn ? 'Last refreshed:' : '上次刷新:' }} {{ formatDate(lastRefreshTime) }}
              {{ formatTime(lastRefreshTime) }}
            </span>
          </div>
          <div class="flex flex-col sm:flex-row sm:items-center space-y-2 sm:space-y-0 sm:space-x-2">
            <span>{{ isEn ? 'Style:' : '当前风格:' }} {{ getStyleLabel(selectedStyle) }}</span>
            <span>{{ isEn ? `Interval: ${refreshInterval} min` : `刷新间隔: ${refreshInterval}分钟` }}</span>
          </div>
        </div>
      </div>

      <!-- 鸡汤文展示区域 -->
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-body-lg font-semibold text-gray-800">
            {{ isEn ? `${getStyleLabel(selectedStyle)} Quotes (${motivationList.length})` : `${selectedStyle}鸡汤文 (${motivationList.length}条)` }}
          </h3>
          <div class="text-body-sm text-gray-500">
            {{
              autoRefresh ? (isEn ? `Auto-refresh every ${refreshInterval} min` : `每${refreshInterval}分钟自动刷新`) : (isEn ? "Manual refresh" : "手动刷新模式")
            }}
          </div>
        </div>

        <!-- 加载状态 - 只在首次加载且没有内容时显示 -->
        <div v-if="loading && motivationList.length === 0" class="text-center py-12">
          <div class="inline-flex items-center space-x-2">
            <div class="loading-spinner-large"></div>
            <span class="text-body-lg text-gray-600">
              {{
                retryCount > 0
                  ? (isEn ? `AI generation failed, retrying (${retryCount + 1})...` : `AI生成失败，正在进行第${retryCount + 1}次重试...`)
                  : (isEn ? "AI is generating motivational quotes..." : "AI正在生成鸡汤文中...")
              }}
            </span>
          </div>
          <div v-if="retryCount > 0" class="mt-2 text-body-sm text-orange-600">
            {{ isEn ? 'Retries:' : '重试次数:' }} {{ retryCount }}/3
          </div>
        </div>

        <!-- 刷新状态提示 - 在已有内容时显示 -->
        <div v-if="refreshing && motivationList.length > 0" class="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div class="flex items-center justify-center space-x-2 text-blue-700">
            <div class="loading-spinner-small"></div>
            <span>{{ isEn ? 'Refreshing quotes, please wait...' : '正在刷新鸡汤文，请稍候...' }}</span>
          </div>
        </div>

        <!-- 鸡汤文列表 - 始终显示，除非首次加载且没有内容 -->
        <div v-if="!loading || motivationList.length > 0" class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            v-for="motivation in motivationList"
            :key="motivation.id"
            class="group relative p-6 bg-gradient-to-br from-yellow-50 to-orange-50 border border-yellow-200 rounded-xl hover:shadow-lg transition-all duration-300 hover:scale-105"
          >
            <!-- 风格标签 -->
            <div class="absolute top-3 right-3">
              <span
                class="px-2 py-1 text-caption font-medium bg-yellow-100 text-yellow-800 rounded-full"
              >
                {{ getStyleLabel(motivation.style) }}
              </span>
            </div>

            <!-- 鸡汤文内容 -->
            <div class="mb-4 pt-8">
              <p class="text-body-lg text-gray-800 leading-relaxed font-medium">
                "{{ motivation.content }}"
              </p>
            </div>

            <!-- 底部信息 -->
            <div class="flex items-center justify-between text-body-sm text-gray-500">
              <button
                @click="generateCover(motivation.content, motivation.id)"
                :disabled="generatingCovers[motivation.id]"
                class="px-3 py-1 text-green-600 hover:bg-green-50 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span v-if="generatingCovers[motivation.id]" class="flex items-center">
                  <div class="refresh-spinner mr-1"></div>
                  {{ isEn ? 'Generating...' : '生成中...' }}
                </span>
                <span v-else>{{ isEn ? 'Generate Cover' : '生成封面' }}</span>
              </button>
              <button
                @click="copyMotivation(motivation.content)"
                class="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1 text-blue-600 hover:bg-blue-50 rounded-md"
              >
                {{ isEn ? 'Copy' : '复制' }}
              </button>
            </div>

            <!-- 装饰元素 -->
            <div
              class="absolute -top-2 -left-2 w-4 h-4 bg-yellow-400 rounded-full opacity-20"
            ></div>
            <div
              class="absolute -bottom-2 -right-2 w-6 h-6 bg-orange-300 rounded-full opacity-20"
            ></div>
          </div>
        </div>

        <!-- 空状态 -->
        <div
          v-if="!loading && motivationList.length === 0"
          class="text-center py-12"
        >
          <div class="text-gray-400">
            <div class="text-6xl mb-4">☕</div>
            <div class="text-body-lg">{{ isEn ? 'No quotes yet' : '暂无鸡汤文' }}</div>
            <div class="text-body-sm">{{ isEn ? 'Click Refresh to generate new motivational quotes' : '点击刷新按钮生成新的鸡汤文' }}</div>
          </div>
        </div>
      </div>

      <!-- 使用说明 -->
      <div class="mt-8 p-4 bg-gray-50 rounded-lg">
        <h4 class="font-medium text-gray-800 mb-2">💡 {{ isEn ? 'Instructions' : '使用说明' }}</h4>
        <ul v-if="isEn" class="text-body-sm text-gray-600 space-y-1">
          <li>• Choose your favorite quote style and AI will automatically generate inspiring quotes</li>
          <li>• Enable auto-refresh to periodically generate fresh quotes</li>
          <li>• Copy any quote individually or generate a shareable cover image</li>
          <li>• Supports multiple styles: Motivation, Emotion, Growth, Career, Study, Life, Friendship, Love</li>
        </ul>
        <ul v-else class="text-body-sm text-gray-600 space-y-1">
          <li>• 选择你喜欢的鸡汤文风格，AI会自动生成5条相关内容</li>
          <li>• 开启自动刷新后，系统会定时生成新的鸡汤文</li>
          <li>• 每条鸡汤文都可以单独复制，方便分享给朋友</li>
          <li>
            • 支持多种风格：励志、情感、成长、职场、学习、生活、友情、爱情
          </li>
        </ul>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>{{ isEn ? 'AI-powered daily motivational quote generator with multiple styles, auto-refresh, and cover image creation.' : info.desc }}</el-text>
    </ToolDetail>
  </div>

  <!-- 修改：封面生成弹窗 -->
  <div
    v-if="showCoverModal"
    class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
    @click.self="closeCoverModal"
  >
    <div class="bg-white rounded-xl max-w-4xl max-h-[90vh] overflow-hidden">
      <div class="flex items-center justify-between p-6 border-b">
        <h3 class="text-h3 font-semibold text-gray-800">
          {{ generatedCoverUrl ? (isEn ? 'Generated Cover' : '生成的封面') : (isEn ? 'Generating Cover...' : '正在生成封面...') }}
        </h3>
        <button
          @click="closeCoverModal"
          class="text-gray-400 hover:text-gray-600 transition-colors"
        >
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      
      <div class="p-6 max-h-[70vh] overflow-y-auto">
        <!-- 生成中状态 -->
        <div v-if="!generatedCoverUrl" class="text-center py-12">
          <div class="inline-flex items-center space-x-2">
            <div class="loading-spinner-large"></div>
            <span class="text-body-lg text-gray-600">{{ isEn ? 'AI is generating the cover, please wait...' : 'AI正在生成封面，请稍候...' }}</span>
          </div>
          <div class="mt-4 text-body-sm text-gray-500">
            <p>{{ isEn ? 'Quote:' : '鸡汤文内容：' }}</p>
            <p class="mt-2 text-body-lg font-medium text-gray-800">"{{ currentMotivation }}"</p>
          </div>
        </div>
        
        <!-- 生成完成状态 -->
        <div v-else class="text-center">
          <div class="mb-4">
            <p class="text-gray-600 mb-2">{{ isEn ? 'Quote:' : '鸡汤文内容：' }}</p>
            <p class="text-body-lg font-medium text-gray-800">"{{ currentMotivation }}"</p>
          </div>
          
          <div class="flex justify-center mb-6">
            <img
              :src="generatedCoverUrl"
              :alt="isEn ? 'Generated Cover' : '生成的封面'"
              class="max-w-full max-h-[60vh] object-contain rounded-lg shadow-lg"
            />
          </div>
          
          <div class="flex justify-center space-x-4">
            <button
              @click="downloadCover"
              class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              {{ isEn ? 'Download Cover' : '下载封面' }}
            </button>
            <button
              @click="closeCoverModal"
              class="px-6 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
            >
              {{ isEn ? 'Close' : '关闭' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 自定义loading动画 */
.loading-spinner-large {
  width: 32px;
  height: 32px;
  border: 3px solid #e5e7eb;
  border-top: 3px solid #2563eb;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  position: relative;
}

.loading-spinner-small {
  width: 16px;
  height: 16px;
  border: 2px solid #e5e7eb;
  border-top: 2px solid #2563eb;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

/* 新增：刷新按钮专用的loading动画 */
.refresh-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid #ffffff;
  border-top: 2px solid transparent;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

.loading-pulse {
  position: absolute;
  inset: 0;
  width: 24px;
  height: 24px;
  border: 4px solid transparent;
  border-top: 4px solid #60a5fa;
  border-radius: 50%;
  animation: ping 1s cubic-bezier(0, 0, 0.2, 1) infinite;
}

.progress-bar {
  height: 8px;
  background: linear-gradient(90deg, #3b82f6, #6366f1);
  border-radius: 9999px;
  animation: progress 2s ease-in-out infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes ping {
  75%,
  100% {
    transform: scale(2);
    opacity: 0;
  }
}

@keyframes progress {
  0%,
  100% {
    width: 0%;
  }
  50% {
    width: 100%;
  }
}

/* 确保动画在Safari等浏览器中正常工作 */
.loading-spinner-large,
.loading-spinner-small,
.refresh-spinner {
  -webkit-animation: spin 1s linear infinite;
  -moz-animation: spin 1s linear infinite;
  -o-animation: spin 1s linear infinite;
  animation: spin 1s linear infinite;
}

/* 添加一些额外的loading效果 */
.loading-spinner-large::after {
  content: "";
  position: absolute;
  top: -3px;
  left: -3px;
  right: -3px;
  bottom: -3px;
  border: 3px solid transparent;
  border-top: 3px solid #dbeafe;
  border-radius: 50%;
  animation: spin 1.5s linear infinite reverse;
}
</style>
