// 跨工具结果一键流转：通过 sessionStorage 将当前工具输出传递给目标工具自动填充
const PREFIX = 'tools_web_transfer:'

export function sendToTool(targetPath: string, payload: { text: string; from?: string }) {
  try {
    const key = PREFIX + targetPath.replace(/\/$/, '')
    sessionStorage.setItem(key, JSON.stringify({ ...payload, ts: Date.now() }))
  } catch {
    // 忽略隐私模式或配额异常
  }
}

export function consumeTransfer(currentPath: string): { text: string; from?: string } | null {
  try {
    const key = PREFIX + currentPath.replace(/\/$/, '')
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    sessionStorage.removeItem(key)
    const parsed = JSON.parse(raw)
    // 5 分钟内有效
    if (Date.now() - (parsed.ts || 0) > 5 * 60 * 1000) return null
    return { text: String(parsed.text || ''), from: parsed.from }
  } catch {
    return null
  }
}
