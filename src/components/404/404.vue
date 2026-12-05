<template>
  <div class="py-16 text-center">
    <el-empty :image-size="200" :description="t('notFound.desc')">
      <el-button type="primary" @click="router.push('/')">{{ t('notFound.backHome') }}</el-button>
    </el-empty>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

const router = useRouter()
const { t } = useI18n()
</script>

<style scoped lang="scss">
</style>
