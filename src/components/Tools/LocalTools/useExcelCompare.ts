import { ref, shallowRef, onBeforeUnmount } from 'vue'

export function useExcelCompare() {
  const loading = ref(false)
  const comparing = ref(false)
  const counts = ref<number[]>([])
  const error = ref('')
  const output = shallowRef<{
    counts: { added: number; removed: number; changed: number; same: number }
    skipped: number[]
    preview: string
    blob: Blob
  }>()
  let worker: Worker | undefined
  function load(files: (File | null)[]) {
    worker?.terminate()
    output.value = undefined
    counts.value = []
    error.value = ''
    comparing.value = false
    loading.value = true
    worker = new Worker(new URL('./excelCompare.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      if (data.type === 'loaded') { counts.value = data.counts; loading.value = false }
      if (data.type === 'result') { output.value = data; comparing.value = false }
      if (data.type === 'error') { error.value = data.message; loading.value = false; comparing.value = false }
    }
    worker.onerror = () => {
      error.value = '表格处理失败，请重新选择文件后重试'
      loading.value = false
      comparing.value = false
    }
    worker.postMessage({ type: 'load', files })
  }
  function compare(columns: number[]) {
    if (loading.value || comparing.value || !worker) return
    output.value = undefined
    error.value = ''
    comparing.value = true
    worker.postMessage({ type: 'compare', columns })
  }
  onBeforeUnmount(() => worker?.terminate())
  return { loading, comparing, counts, error, output, load, compare }
}
