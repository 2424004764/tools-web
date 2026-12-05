<template>
  <el-dialog
    v-model="visible"
    :title="isEn ? 'Shortcuts' : '快捷键'"
    width="500px"
    :close-on-click-modal="false"
  >
    <div class="shortcuts-list">
      <div
        v-for="(group, index) in shortcutGroups"
        :key="index"
        class="shortcut-group"
      >
        <div class="group-title">{{ group.title }}</div>
        <div
          v-for="item in group.items"
          :key="item.keys.join('-')"
          class="shortcut-item"
        >
          <span class="shortcut-desc">{{ item.description }}</span>
          <div class="shortcut-keys">
            <kbd
              v-for="key in item.keys"
              :key="key"
              class="kbd"
            >{{ key }}</kbd>
          </div>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const visible = ref(false)

const shortcutGroups = computed(() => [
  {
    title: isEn.value ? 'File Operations' : '文件操作',
    items: [
      { keys: ['Ctrl', 'S'], description: isEn.value ? 'Save Draft' : '保存草稿' },
      { keys: ['Ctrl', 'P'], description: isEn.value ? 'Export PDF' : '导出 PDF' },
    ],
  },
  {
    title: isEn.value ? 'Edit Operations' : '编辑操作',
    items: [
      { keys: ['Ctrl', 'Z'], description: isEn.value ? 'Undo' : '撤销' },
      { keys: ['Ctrl', 'Y'], description: isEn.value ? 'Redo' : '重做' },
      { keys: ['Ctrl', 'Shift', 'Z'], description: isEn.value ? 'Redo' : '重做' },
    ],
  },
  {
    title: isEn.value ? 'Text Formatting' : '文本格式',
    items: [
      { keys: ['Ctrl', 'B'], description: isEn.value ? 'Bold' : '粗体' },
      { keys: ['Ctrl', 'I'], description: isEn.value ? 'Italic' : '斜体' },
      { keys: ['Ctrl', 'K'], description: isEn.value ? 'Insert Link' : '插入链接' },
    ],
  },
  {
    title: isEn.value ? 'View' : '视图',
    items: [
      { keys: ['F11'], description: isEn.value ? 'Fullscreen' : '全屏模式' },
      { keys: ['Esc'], description: isEn.value ? 'Exit Fullscreen' : '退出全屏' },
      { keys: ['Ctrl', '/'], description: isEn.value ? 'Show Shortcuts' : '显示快捷键' },
    ],
  },
])

const open = () => {
  visible.value = true
}

defineExpose({
  open,
})
</script>

<style scoped>
.shortcuts-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.shortcut-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.group-title {
  font-size: 13px;
  font-weight: 600;
  color: #374151;
  padding-bottom: 4px;
  border-bottom: 1px solid #e5e7eb;
}

.shortcut-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 0;
}

.shortcut-desc {
  font-size: 13px;
  color: #6b7280;
}

.shortcut-keys {
  display: flex;
  align-items: center;
  gap: 4px;
}

.kbd {
  display: inline-block;
  padding: 3px 8px;
  font-size: 11px;
  font-family: 'Menlo', 'Monaco', 'Courier New', monospace;
  color: #374151;
  background: #f3f4f6;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  box-shadow: 0 1px 1px rgba(0, 0, 0, 0.1);
}
</style>
