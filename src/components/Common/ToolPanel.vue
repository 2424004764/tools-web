<template>
  <section class="tool-panel"><slot /></section>
</template>

<style scoped>
.tool-panel {
  display: grid;
  gap: 20px;
  min-width: 0;
  padding: clamp(16px, 2.5vw, 28px);
  border: 1px solid rgb(var(--border-subtle));
  border-radius: 16px;
  background: rgb(var(--surface-0));
  color: rgb(var(--ink-900));
  font-size: 14px;
  line-height: 1.6;
}
.tool-panel :deep(label) { display: grid; gap: 8px; min-width: 0; font-weight: 500; color: rgb(var(--ink-700)); }
.tool-panel :deep(p) { color: rgb(var(--ink-500)); font-size: 13px; }
.tool-panel :deep(input:not([type=range])), .tool-panel :deep(textarea), .tool-panel :deep(select) {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid rgb(var(--border-default));
  border-radius: 9px;
  background: rgb(var(--surface-0));
  color: rgb(var(--ink-900));
  font: inherit;
  font-weight: 400;
  transition: border-color 150ms, box-shadow 150ms;
}
.tool-panel :deep(input:focus-visible), .tool-panel :deep(textarea:focus-visible), .tool-panel :deep(select:focus-visible) {
  outline: 2px solid rgb(var(--accent-500) / .3);
  outline-offset: 2px;
  border-color: rgb(var(--accent-500));
}
.tool-panel :deep(input[type=file]) { background: rgb(var(--surface-1)); overflow: hidden; }
.tool-panel :deep(input[type=file]::file-selector-button) {
  margin-right: 12px;
  padding: 7px 12px;
  border: 1px solid rgb(var(--border-default));
  border-radius: 7px;
  background: rgb(var(--surface-0));
  color: rgb(var(--ink-700));
  font: inherit;
  cursor: pointer;
}
.tool-panel :deep(input[type=range]) { width: 100%; accent-color: rgb(var(--accent-600)); }
.tool-panel :deep(textarea) { min-height: 180px; resize: vertical; font-family: ui-monospace, monospace; line-height: 1.6; }
.tool-panel :deep(button) {
  justify-self: start;
  min-height: 44px;
  padding: 9px 16px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: rgb(var(--accent-600));
  color: #fff;
  font: inherit;
  font-weight: 500;
  cursor: pointer;
  transition: background 150ms, border-color 150ms;
}
.tool-panel :deep(button:hover:not(:disabled)) { background: rgb(var(--accent-700)); }
.tool-panel :deep(button.secondary) { border-color: rgb(var(--border-default)); background: rgb(var(--surface-0)); color: rgb(var(--ink-700)); }
.tool-panel :deep(button.secondary:hover:not(:disabled)) { background: rgb(var(--surface-2)); }
.tool-panel :deep(button:disabled) { opacity: .45; cursor: not-allowed; }
.tool-panel :deep(.field-grid) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
.tool-panel :deep(.tool-actions) { display: flex; flex-wrap: wrap; gap: 10px; }
.tool-panel :deep(.tool-result) { display: grid; gap: 14px; padding-top: 20px; border-top: 1px solid rgb(var(--border-default)); min-width: 0; }
.tool-panel :deep([role=status]:empty) { display: none; }
.tool-panel :deep([role=status]:not(:empty)) { padding: 10px 12px; border-radius: 9px; background: rgb(var(--surface-1)); overflow-wrap: anywhere; }
.tool-panel :deep(li) { padding: 8px 0; border-bottom: 1px solid rgb(var(--border-subtle)); overflow-wrap: anywhere; }
@media (max-width: 640px) {
  .tool-panel :deep(.field-grid) { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .tool-panel :deep(input), .tool-panel :deep(textarea), .tool-panel :deep(select) { font-size: 16px; }
}
</style>
