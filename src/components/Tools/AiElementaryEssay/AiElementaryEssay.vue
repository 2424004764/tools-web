<script setup lang="ts">
import { ref, reactive, computed } from "vue";
import DetailHeader from "@/components/Layout/DetailHeader/DetailHeader.vue";
import ToolDetail from "@/components/Layout/ToolDetail/ToolDetail.vue";
import { chat } from "@/components/Tools/AiTextToVideo/api";
import { useLocale } from "@/i18n";

const { isEn } = useLocale();
const info = reactive({
  title: "AI小学作文",
  desc: "按年级/题材/关键词生成贴合小学生水平的作文，支持字数、风格与结构控制。",
});

const title = ref("");
const grade = ref<
  "一年级" | "二年级" | "三年级" | "四年级" | "五年级" | "六年级"
>("三年级");
const genre = ref<"写人" | "叙事" | "写景" | "状物" | "应用文">("叙事");
const tone = ref<"童趣活泼" | "真诚朴实" | "优美细腻" | "幽默轻松">("童趣活泼");
const words = ref<200 | 300 | 400 | 500>(300);
const keywords = ref("");
const customReq = ref("");
const useMetaphor = ref(true);
const usePersonification = ref(true);
const useParallel = ref(false);
const useDialogue = ref(true);
const threePart = ref(true);
const echoBeginningEnd = ref(true);
const simpleWords = ref(true);

const loading = ref(false);
const result = ref("");

const buildPrompt = () => {
  const kws = keywords.value.trim();
  const req: string[] = [];
  if (threePart.value) req.push("三段式结构");
  if (echoBeginningEnd.value) req.push("首尾呼应");
  if (useDialogue.value) req.push("包含对话");
  if (useMetaphor.value) req.push("比喻");
  if (usePersonification.value) req.push("拟人");
  if (useParallel.value) req.push("排比");
  if (simpleWords.value) req.push("用词浅显");

  const reqText = req.length ? `，要求：${req.join("、")}` : "";
  const t = title.value.trim()
    ? `，题目：《${title.value.trim()}》`
    : "，题目自拟（2-10字）";
  const kline = kws ? `，关键词：${kws}` : "";
  const extra = customReq.value.trim()
    ? `，其他要求：${customReq.value
        .trim()
        .replace(/[\r\n]+/g, " ")
        .replace(/[，。；]+/g, "，")}`
    : "";

  const s = `${grade.value}作文，约${words.value}字，${genre.value}，${tone.value}${kline}${t}${reqText}${extra}。请直接输出“标题：xxx”和“正文：...”的内容，不要附加解释。`;
  return s;
};

const generate = async () => {
  loading.value = true;
  result.value = "";
  try {
    const prompt = buildPrompt();

    // Agnes 免费对话（走 /api/ai-proxy 通用代理）
    result.value = await chat("agnes/agnes-2.5-flash", [
      { role: "user", content: prompt }
    ]);
  } catch (e) {
    console.error(e);
    alert(isEn.value ? "Generation failed, please try again later" : "生成失败，请稍后重试");
  } finally {
    loading.value = false;
  }
};

// 实际字数（去除空白字符后的长度）
const actualWordCount = computed(() =>
  result.value.replace(/\s/g, "").length
);

const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    alert(isEn.value ? "Copied" : "已复制");
  } catch {
    alert(isEn.value ? "Copy failed, please copy manually" : "复制失败，请手动复制");
  }
};

const resetForm = () => {
  title.value = "";
  grade.value = "三年级";
  genre.value = "叙事";
  tone.value = "童趣活泼";
  words.value = 300;
  keywords.value = "";
  customReq.value = ''
  useMetaphor.value = true;
  usePersonification.value = true;
  useParallel.value = false;
  useDialogue.value = true;
  threePart.value = true;
  echoBeginningEnd.value = true;
  simpleWords.value = true;
  result.value = "";
};
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />
    <div class="p-4 rounded-2xl bg-white">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="space-y-3">
          <input
            v-model="title"
            :placeholder="isEn ? 'Title (optional, auto-generated if empty)' : '题目（可留空，自动生成）'"
            class="w-full p-2 border rounded"
          />
          <div class="grid grid-cols-2 gap-2">
            <select v-model="grade" class="w-full p-2 border rounded">
              <option value="一年级">{{ isEn ? 'Grade 1' : '一年级' }}</option>
              <option value="二年级">{{ isEn ? 'Grade 2' : '二年级' }}</option>
              <option value="三年级">{{ isEn ? 'Grade 3' : '三年级' }}</option>
              <option value="四年级">{{ isEn ? 'Grade 4' : '四年级' }}</option>
              <option value="五年级">{{ isEn ? 'Grade 5' : '五年级' }}</option>
              <option value="六年级">{{ isEn ? 'Grade 6' : '六年级' }}</option>
            </select>
            <select v-model="genre" class="w-full p-2 border rounded">
              <option value="写人">{{ isEn ? 'People' : '写人' }}</option>
              <option value="叙事">{{ isEn ? 'Narrative' : '叙事' }}</option>
              <option value="写景">{{ isEn ? 'Scenery' : '写景' }}</option>
              <option value="状物">{{ isEn ? 'Objects' : '状物' }}</option>
              <option value="应用文">{{ isEn ? 'Practical Writing' : '应用文' }}</option>
            </select>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <select v-model="tone" class="w-full p-2 border rounded">
              <option value="童趣活泼">{{ isEn ? 'Playful & Lively' : '童趣活泼' }}</option>
              <option value="真诚朴实">{{ isEn ? 'Sincere & Simple' : '真诚朴实' }}</option>
              <option value="优美细腻">{{ isEn ? 'Graceful & Detailed' : '优美细腻' }}</option>
              <option value="幽默轻松">{{ isEn ? 'Humorous & Light' : '幽默轻松' }}</option>
            </select>
            <select v-model="words" class="w-full p-2 border rounded">
              <option :value="200">{{ isEn ? '~200 chars' : '约200字' }}</option>
              <option :value="300">{{ isEn ? '~300 chars' : '约300字' }}</option>
              <option :value="400">{{ isEn ? '~400 chars' : '约400字' }}</option>
              <option :value="500">{{ isEn ? '~500 chars' : '约500字' }}</option>
            </select>
          </div>
          <textarea
            v-model="keywords"
            :placeholder="isEn ? 'Keywords (comma or space separated, optional)' : '关键词（用逗号/空格分隔，可留空）'"
            class="w-full p-2 border rounded min-h-[80px]"
          ></textarea>
          <textarea
            v-model="customReq"
            :placeholder="isEn ? 'Custom requirements (optional), e.g. avoid complex idioms, include a dialogue' : '自定义要求（可留空），如：避免复杂成语，加入一处对话'"
            class="w-full p-2 border rounded min-h-[60px]"
          ></textarea>

          <div class="grid grid-cols-2 gap-2">
            <label class="flex items-center gap-2"
              ><input type="checkbox" v-model="threePart" />{{ isEn ? '3-Part Structure' : '三段式结构' }}</label
            >
            <label class="flex items-center gap-2"
              ><input
                type="checkbox"
                v-model="echoBeginningEnd"
              />{{ isEn ? 'Echo Beginning & End' : '首尾呼应' }}</label
            >
            <label class="flex items-center gap-2"
              ><input type="checkbox" v-model="useDialogue" />{{ isEn ? 'Include Dialogue' : '包含对话' }}</label
            >
            <label class="flex items-center gap-2"
              ><input type="checkbox" v-model="useMetaphor" />{{ isEn ? 'Metaphor' : '比喻' }}</label
            >
            <label class="flex items-center gap-2"
              ><input type="checkbox" v-model="usePersonification" />{{ isEn ? 'Personification' : '拟人' }}</label
            >
            <label class="flex items-center gap-2"
              ><input type="checkbox" v-model="useParallel" />{{ isEn ? 'Parallelism' : '排比' }}</label
            >
            <label class="flex items-center gap-2"
              ><input type="checkbox" v-model="simpleWords" />{{ isEn ? 'Simple Vocabulary' : '用词浅显' }}</label
            >
          </div>

          <div class="flex gap-2">
            <button
              @click="generate"
              :disabled="loading"
              class="px-4 py-2 rounded text-white"
              :class="loading ? 'bg-gray-400' : 'bg-blue-600 hover:bg-blue-700'"
            >
              {{ loading ? (isEn ? "Generating..." : "生成中...") : (isEn ? "Generate Essay" : "生成作文") }}
            </button>
            <button
              @click="resetForm"
              class="px-4 py-2 rounded border hover:bg-gray-50"
            >
              {{ isEn ? 'Reset' : '重置' }}
            </button>
            <button
              @click="copyText(result)"
              class="px-4 py-2 rounded border hover:bg-gray-50"
            >
              {{ isEn ? 'Copy Result' : '复制结果' }}
            </button>
          </div>
        </div>

        <div class="space-y-3">
          <textarea
            v-model="result"
            readonly
            class="w-full p-3 border rounded min-h-[320px] bg-gray-50"
            :placeholder="isEn ? 'Generated essay will appear here' : '生成的作文将显示在这里'"
          ></textarea>
          <div v-if="result" class="text-sm text-gray-500 text-right">
            {{ isEn ? `Actual length: ${actualWordCount} chars` : `实际字数：${actualWordCount} 字` }}
          </div>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>{{ isEn ? 'Generate elementary-school-level essays by grade, genre, and keywords with customizable length, tone, and structure.' : info.desc }}</el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
</style>
