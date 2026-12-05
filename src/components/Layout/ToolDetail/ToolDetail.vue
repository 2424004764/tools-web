<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useLocale } from '@/i18n';

const { isEn } = useLocale();
const props = defineProps({
  title: {
    type: String,
    default: '描述'
  }
})

const displayTitle = computed(() =>
  props.title === '描述' && isEn.value ? 'Description' : props.title
)

onMounted(() => {
})
</script>

<template>
  <!-- desc -->
  <div class="mt-3 rounded-2xl bg-white dark:bg-surface-0 border border-border-subtle p-4">
    <el-divider content-position="left">{{ displayTitle }}</el-divider>
    <div class="m-4">
      <slot></slot>
    </div> 
  </div>
</template>

<style scoped>

</style>