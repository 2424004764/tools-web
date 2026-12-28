<script setup lang="ts">
import { computed, ref } from 'vue'
import ChatDotRound from '~icons/ep/chat-dot-round'
import Close from '~icons/ep/close'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()
const dialog = ref<HTMLDialogElement>()
const loaded = ref(false)
const ready = ref(false)
const chatUrl = computed(() => 'https://go.crisp.chat/chat/embed/?website_id=5b23d4ca-b1c4-4ecc-904a-4d6e93cbc72a&locale=' + (isEn.value ? 'en' : 'zh'))
function open() {
  loaded.value = true
  dialog.value?.showModal()
}
</script>

<template>
  <button type="button" class="support-button" aria-haspopup="dialog" aria-controls="customer-support" @click="open">
    <ChatDotRound class="w-5 h-5" aria-hidden="true" />
    <span>{{ isEn ? 'Support' : '客服' }}</span>
  </button>
  <dialog id="customer-support" ref="dialog" class="support-dialog" :aria-label="isEn ? 'Customer support' : '在线客服'" @click.self="dialog?.close()">
    <div class="support-panel">
      <header>
        <strong>{{ isEn ? 'Customer support' : '在线客服' }}</strong>
        <a :href="chatUrl" target="_blank" rel="noopener noreferrer">{{ isEn ? 'Open separately' : '独立窗口' }}</a>
        <button type="button" autofocus :aria-label="isEn ? 'Close' : '关闭客服'" @click="dialog?.close()"><Close class="w-5 h-5" /></button>
      </header>
      <p v-if="!ready" class="support-loading" role="status">{{ isEn ? 'Connecting… You can also open a separate window.' : '正在连接客服，也可点击「独立窗口」打开。' }}</p>
      <iframe v-if="loaded" :src="chatUrl" :title="isEn ? 'Crisp customer support chat' : 'Crisp 在线客服聊天'" referrerpolicy="no-referrer" @load="ready = true"></iframe>
      <footer>{{ isEn ? 'Chat provided by Crisp. Messages you send are shared with support.' : '聊天由 Crisp 提供，你发送的消息将交给客服处理。' }}</footer>
    </div>
  </dialog>
</template>

<style scoped>
.support-button { position: fixed; right: 24px; bottom: calc(116px + env(safe-area-inset-bottom)); z-index: 50; display: flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px; border-radius: 24px; border: 1px solid #356859; color: #f1fff7; background: #174b3d; box-shadow: 0 4px 16px #12372b26; cursor: pointer; }
.support-button:hover { background: #236650; }
.support-dialog { padding: 0; border: 1px solid rgb(var(--border-default)); border-radius: 18px; margin: auto 20px 20px auto; width: min(420px, calc(100vw - 24px)); max-height: 90dvh; color: rgb(var(--ink-900)); background: rgb(var(--surface-0)); box-shadow: 0 14px 56px #0003; }
.support-dialog::backdrop { background: #0f172a40; }
.support-panel { display: flex; flex-direction: column; height: min(680px, 88dvh); }
header { display: flex; align-items: center; gap: 12px; padding: 8px 12px 8px 18px; }
header strong { margin-right: auto; }
header a { font-size: 12px; color: rgb(var(--accent-600)); }
header button { display: grid; place-items: center; width: 40px; height: 40px; border: 0; background: transparent; color: inherit; cursor: pointer; }
iframe { display: block; width: 100%; flex: 1; min-height: 0; border: 0; background: #fff; }
footer, .support-loading { font-size: 12px; padding: 10px 14px; margin: 0; color: rgb(var(--ink-600)); }
:global(html:has(#customer-support[open])) { overflow: hidden; }
@media (max-width: 640px) {
  .support-button { right: 14px; }
  .support-dialog { width: 100%; max-width: 100%; height: 100dvh; max-height: 100dvh; margin: 0; border-radius: 0; }
  .support-panel { height: 100%; padding-bottom: env(safe-area-inset-bottom); }
}
</style>
