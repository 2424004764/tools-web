<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: '屏幕摸鱼伪装器',
})

type ModeId = 'win11' | 'bsod' | 'macos' | 'hacker' | 'bi' | 'htop' | 'bios' | 'dvd'

const MODES = computed<{ id: ModeId; name: string; desc: string; badge: string }[]>(() => [
  { id: 'win11', name: isEn.value ? 'Windows 11 Update' : 'Windows 11 系统更新', desc: isEn.value ? 'Classic blue spinner: "Working on updates, don\'t turn off your PC"' : '经典蓝底转圈「正在处理更新，请勿关闭计算机」', badge: isEn.value ? 'Most Practical' : '最实用' },
  { id: 'bsod', name: isEn.value ? 'Windows BSOD' : 'Windows 经典蓝屏', desc: isEn.value ? ':( Your device ran into a problem and needs to restart' : ':( 你的设备遇到问题，需要重启', badge: isEn.value ? 'Prank' : '整蛊' },
  { id: 'macos', name: isEn.value ? 'macOS Upgrade' : 'macOS 系统升级', desc: isEn.value ? 'Black screen with white Apple logo and slow progress bar' : '黑底白苹果 + 缓慢推进的进度条', badge: isEn.value ? 'Mac' : 'Mac 党' },
  { id: 'hacker', name: isEn.value ? 'Fullscreen Build Terminal' : '全屏终端编译滚屏', desc: isEn.value ? 'Fullscreen colorful Docker/Rust/Webpack live build logs' : '铺满整屏的彩色 Docker/Rust/Webpack 实时构建日志', badge: isEn.value ? 'Dev' : '程序员' },
  { id: 'bi', name: isEn.value ? 'BI Data Command Center' : 'BI 商业数据大屏', desc: isEn.value ? 'Simulated revenue dashboard, KPIs and live order stream' : '仿真营收报表、KPI 指标与实时跳动订单流，老板看了都点赞', badge: isEn.value ? 'Office' : '职场摸鱼' },
  { id: 'htop', name: isEn.value ? 'Linux htop / K8s Monitor' : 'Linux htop / K8s 监控', desc: isEn.value ? 'Fullscreen multi-core CPU/MEM bars and live microservice pods' : '全屏多核 CPU/内存进度条与微服务 Pod 实时负载刷新', badge: isEn.value ? 'Ops' : '运维党' },
  { id: 'bios', name: isEn.value ? 'BIOS POST Boot' : 'BIOS 主板自检启动', desc: isEn.value ? 'Retro monochrome POST, memory check and device scan' : '复古黑底白字主板自检、内存检测与设备扫描', badge: isEn.value ? 'Retro' : '复古' },
  { id: 'dvd', name: isEn.value ? 'DVD Bouncing Screensaver' : 'DVD 经典弹跳屏保', desc: isEn.value ? 'Color-changing bouncing DVD logo — will it hit the corner?' : '彩色 DVD Logo 撞墙变色，强迫症必看能否撞中角落', badge: isEn.value ? 'Relax' : '解压' },
])

const selectedMode = ref<ModeId>('win11')
const isFullscreen = ref(false)
const progress = ref(27)
const overlayRef = ref<HTMLDivElement | null>(null)
const hackerLines = ref<{ ts: string; tag: string; color: string; msg: string }[]>([])

// htop 模拟数据（16 核 + 实时波动进程表）
const cpuCores = ref<number[]>([32, 68, 45, 81, 24, 57, 73, 40, 61, 29, 52, 77, 36, 48, 65, 19])
const memPct = ref(64)
const swpPct = ref(12)
const htopProcs = ref([
  { pid: '1042', user: 'root', cpu: 28.4, mem: 14.2, time: '142:18.12', cmd: '/usr/bin/kube-apiserver --secure-port=6443 --etcd-servers=https://10.0.0.12:2379' },
  { pid: '1189', user: 'root', cpu: 19.6, mem: 11.8, time: '98:41.05', cmd: '/usr/bin/etcd --name=infra-0 --data-dir=/var/lib/etcd --listen-peer-urls=https://0.0.0.0:2380' },
  { pid: '2091', user: 'postgres', cpu: 18.2, mem: 21.0, time: '64:04.55', cmd: 'postgres: 16/main: parallel worker for PID 2088 (analytics_rollup)' },
  { pid: '2410', user: 'node', cpu: 15.8, mem: 9.4, time: '29:44.01', cmd: 'node --max-old-space-size=8192 dist/server/gateway-cluster.mjs --workers=8' },
  { pid: '2685', user: 'root', cpu: 12.1, mem: 6.7, time: '51:12.88', cmd: '/usr/bin/kube-controller-manager --leader-elect=true --cluster-cidr=10.244.0.0/16' },
  { pid: '2912', user: 'redis', cpu: 9.4, mem: 8.2, time: '188:12.09', cmd: 'redis-server 0.0.0.0:6379 [cluster] --appendonly yes' },
  { pid: '3104', user: 'root', cpu: 8.7, mem: 5.1, time: '37:09.42', cmd: '/usr/bin/containerd --config /etc/containerd/config.toml' },
  { pid: '3321', user: 'clickh+', cpu: 7.9, mem: 16.5, time: '84:22.19', cmd: '/usr/bin/clickhouse-server --config-file=/etc/clickhouse-server/config.xml' },
  { pid: '3588', user: 'www-data', cpu: 6.3, mem: 2.8, time: '19:55.30', cmd: 'nginx: worker process (active connections: 4820, keepalive: 1920)' },
  { pid: '3790', user: 'prometh+', cpu: 5.6, mem: 4.9, time: '72:31.04', cmd: '/bin/prometheus --config.file=/etc/prometheus/prometheus.yml --storage.tsdb.retention.time=30d' },
  { pid: '4012', user: 'kafka', cpu: 5.1, mem: 7.3, time: '112:08.66', cmd: 'java -Xmx4G -server -XX:+UseG1GC kafka.Kafka /etc/kafka/server.properties' },
  { pid: '4299', user: 'root', cpu: 4.4, mem: 3.2, time: '24:19.77', cmd: '/usr/bin/kubelet --bootstrap-kubeconfig=/etc/kubernetes/bootstrap-kubelet.conf' },
  { pid: '4510', user: 'envoy', cpu: 3.9, mem: 2.4, time: '41:03.11', cmd: '/usr/local/bin/envoy -c /etc/istio/proxy/envoy-rev0.json --concurrency 4' },
  { pid: '4782', user: 'grafana', cpu: 3.2, mem: 1.9, time: '15:47.90', cmd: '/usr/share/grafana/bin/grafana server --homepath=/usr/share/grafana' },
  { pid: '5021', user: 'root', cpu: 2.8, mem: 1.5, time: '63:11.24', cmd: '/usr/bin/coredns -conf /etc/coredns/Corefile' },
  { pid: '5390', user: 'elastic', cpu: 2.4, mem: 6.1, time: '91:28.53', cmd: '/usr/share/elasticsearch/jdk/bin/java -Xms4g -Xmx4g org.elasticsearch.bootstrap.Elasticsearch' },
  { pid: '5612', user: 'root', cpu: 1.9, mem: 1.1, time: '11:02.45', cmd: '/usr/bin/kube-proxy --config=/var/lib/kube-proxy/config.conf --hostname-override=node-01' },
  { pid: '5984', user: 'node', cpu: 1.5, mem: 2.3, time: '08:19.33', cmd: 'node dist/workers/ai-inference-queue.mjs --concurrency=12' },
  { pid: '6201', user: 'root', cpu: 1.1, mem: 0.8, time: '04:52.10', cmd: '/usr/sbin/sshd -D -o ListenAddress=0.0.0.0' },
  { pid: '6418', user: 'root', cpu: 0.7, mem: 0.5, time: '01:14.08', cmd: 'htop --sort-key=PERCENT_CPU' },
])

// BI 数据大屏模拟数据
const biGmv = ref(12849200)
const biOrders = ref(84320)
const biOnline = ref(42680)
const biQps = ref(14820)
const biClock = ref(new Date().toTimeString().slice(0, 8))
const biTrend = ref<number[]>([42, 48, 45, 56, 62, 59, 71, 68, 76, 82, 79, 88])
const biFeed = ref<{ id: string; city: string; item: string; amount: number; time: string }[]>([
  { id: 'ORD-9841', city: '上海', item: '企业版年费套餐', amount: 12800, time: '刚刚' },
  { id: 'ORD-9840', city: '北京', item: '云服务器集群扩容', amount: 6400, time: '2秒前' },
  { id: 'ORD-9839', city: '深圳', item: 'AI 算力资源包', amount: 3999, time: '4秒前' },
  { id: 'ORD-9838', city: '杭州', item: '数据安全审计服务', amount: 8600, time: '7秒前' },
  { id: 'ORD-9837', city: '成都', item: '团队协作专业版', amount: 2400, time: '9秒前' },
  { id: 'ORD-9836', city: '广州', item: 'CDN 全球加速包', amount: 5200, time: '12秒前' },
])
const BI_CITIES = ['上海', '北京', '深圳', '杭州', '广州', '成都', '南京', '武汉', '苏州', '新加坡']
const BI_ITEMS = ['企业版年费套餐', 'AI 算力资源包', '云数据库高可用版', 'CDN 全球加速包', '数据安全审计服务', '微服务监控专业版']

const biTrendPath = () => {
  const pts = biTrend.value.map((v, i) => `${(i / (biTrend.value.length - 1)) * 280},${95 - v}`)
  return `M ${pts.join(' L ')}`
}
const biTrendArea = () => `${biTrendPath()} L 280,100 L 0,100 Z`

// DVD 弹跳坐标
const dvd = reactive({ x: 120, y: 100, vx: 3.2, vy: 2.6, color: '#38bdf8', cornerHits: 0 })
const dvdColors = ['#38bdf8', '#f43f5e', '#a855f7', '#22c55e', '#f59e0b', '#ec4899']

let progressTimer: number | null = null
let tickTimer: number | null = null
let dvdRaf = 0

const FAKE_LOGS = [
  { tag: 'INFO', color: '#38bdf8', msg: 'webpack 5.91.0 compiling module ./src/core/runtime/scheduler.ts ... OK (14ms)' },
  { tag: 'GCC ', color: '#a3e635', msg: '-O3 -march=native -Wall build/kernel_opt.c -> dist/kernel_opt.o [0 warnings]' },
  { tag: 'DOCK', color: '#818cf8', msg: 'Step 9/14 : RUN pnpm install --frozen-lockfile --prefer-offline (cached)' },
  { tag: 'TSC ', color: '#22c55e', msg: 'checking 542 TypeScript source files in strict mode... 0 errors' },
  { tag: 'VITE', color: '#facc15', msg: 'transforming (2481) node_modules/element-plus/es/components/table/index.mjs' },
  { tag: 'K8S ', color: '#34d399', msg: 'rollout status deployment/api-gateway-prod: 6/6 replicas ready (latency 8.2ms)' },
  { tag: 'RUST', color: '#fb923c', msg: 'Compiling hyper-util v0.1.9 (release profile + LTO optimized)' },
  { tag: 'TEST', color: '#4ade80', msg: 'PASS tests/auth/oauth-pkce.spec.ts (0.412 s) · 24/24 assertions passed' },
  { tag: 'WARN', color: '#f59e0b', msg: 'chunk size exceeds 500 kB after minification; consider dynamic import()' },
  { tag: 'SQL ', color: '#c084fc', msg: 'VACUUM ANALYZE public.analytics_events completed in 94ms (idx hit 99.4%)' },
]

const makeLog = () => {
  const item = FAKE_LOGS[Math.floor(Math.random() * FAKE_LOGS.length)]
  return { ts: new Date().toTimeString().slice(0, 8), ...item }
}

const runDvdLoop = () => {
  if (!isFullscreen.value || selectedMode.value !== 'dvd') return
  const maxX = window.innerWidth - 150
  const maxY = window.innerHeight - 72
  dvd.x += dvd.vx
  dvd.y += dvd.vy
  let hitX = false
  let hitY = false
  if (dvd.x <= 0 || dvd.x >= maxX) {
    dvd.vx = -dvd.vx
    dvd.x = Math.max(0, Math.min(maxX, dvd.x))
    hitX = true
  }
  if (dvd.y <= 0 || dvd.y >= maxY) {
    dvd.vy = -dvd.vy
    dvd.y = Math.max(0, Math.min(maxY, dvd.y))
    hitY = true
  }
  if (hitX || hitY) {
    dvd.color = dvdColors[Math.floor(Math.random() * dvdColors.length)]
    if (hitX && hitY) dvd.cornerHits += 1
  }
  dvdRaf = requestAnimationFrame(runDvdLoop)
}

const enterFullscreen = async (mode: ModeId) => {
  selectedMode.value = mode
  isFullscreen.value = true
  progress.value = mode === 'bsod' ? 68 : 23

  if (progressTimer) window.clearInterval(progressTimer)
  progressTimer = window.setInterval(() => {
    if (progress.value < 99) progress.value += 1
  }, 4500)

  if (tickTimer) window.clearInterval(tickTimer)
  if (mode === 'hacker') {
    // 立即铺满整屏 42 行代码日志
    hackerLines.value = Array.from({ length: 42 }, () => makeLog())
    tickTimer = window.setInterval(() => {
      hackerLines.value = [...hackerLines.value.slice(-45), makeLog()]
    }, 180)
  } else if (mode === 'htop') {
    tickTimer = window.setInterval(() => {
      cpuCores.value = cpuCores.value.map((v) => Math.max(6, Math.min(98, v + Math.floor(Math.random() * 21) - 10)))
      memPct.value = Math.max(48, Math.min(89, memPct.value + Math.floor(Math.random() * 5) - 2))
      htopProcs.value = htopProcs.value.map((p) => ({
        ...p,
        cpu: Number(Math.max(0.2, Math.min(65, p.cpu + (Math.random() * 4 - 2))).toFixed(1)),
      }))
    }, 900)
  } else if (mode === 'bi') {
    tickTimer = window.setInterval(() => {
      const addAmt = Math.floor(Math.random() * 4800) + 600
      biGmv.value += addAmt
      biOrders.value += Math.floor(Math.random() * 5) + 1
      biOnline.value = Math.max(30000, biOnline.value + Math.floor(Math.random() * 320) - 150)
      biQps.value = Math.max(10000, biQps.value + Math.floor(Math.random() * 600) - 290)
      biClock.value = new Date().toTimeString().slice(0, 8)
      const nextVal = Math.max(25, Math.min(90, biTrend.value[biTrend.value.length - 1] + Math.floor(Math.random() * 15) - 7))
      biTrend.value = [...biTrend.value.slice(1), nextVal]
      biFeed.value = [
        {
          id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
          city: BI_CITIES[Math.floor(Math.random() * BI_CITIES.length)],
          item: BI_ITEMS[Math.floor(Math.random() * BI_ITEMS.length)],
          amount: addAmt,
          time: biClock.value,
        },
        ...biFeed.value.slice(0, 7),
      ]
    }, 1000)
  } else if (mode === 'dvd') {
    cancelAnimationFrame(dvdRaf)
    dvdRaf = requestAnimationFrame(runDvdLoop)
  }

  await new Promise((r) => setTimeout(r, 30))
  try {
    await overlayRef.value?.requestFullscreen?.()
  } catch {}
}

const exitFullscreen = () => {
  isFullscreen.value = false
  if (progressTimer) window.clearInterval(progressTimer)
  if (tickTimer) window.clearInterval(tickTimer)
  cancelAnimationFrame(dvdRaf)
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
}

const onFsChange = () => {
  if (!document.fullscreenElement && isFullscreen.value) exitFullscreen()
}

const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isFullscreen.value) exitFullscreen()
}

onMounted(() => {
  document.addEventListener('fullscreenchange', onFsChange)
  window.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  exitFullscreen()
  document.removeEventListener('fullscreenchange', onFsChange)
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white space-y-4">
      <el-alert type="info" :closable="false" show-icon>
        <template v-if="isEn">
          Click any card below to enter fullscreen disguise mode; press <kbd class="px-1.5 py-0.5 rounded bg-gray-200 text-gray-800">ESC</kbd> or double-click the screen to exit anytime.
        </template>
        <template v-else>
          点击下方任意卡片即可全屏进入伪装界面；按 <kbd class="px-1.5 py-0.5 rounded bg-gray-200 text-gray-800">ESC</kbd> 或双击屏幕可随时退出。
        </template>
      </el-alert>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          v-for="m in MODES"
          :key="m.id"
          class="rounded-xl border border-gray-200 hover:border-blue-400 hover:shadow-md transition p-4 cursor-pointer flex flex-col justify-between"
          @click="enterFullscreen(m.id)"
        >
          <div>
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-gray-800 text-sm">{{ m.name }}</span>
              <el-tag size="small" type="primary" effect="plain">{{ m.badge }}</el-tag>
            </div>
            <p class="text-xs text-gray-500 mt-1.5 leading-relaxed">{{ m.desc }}</p>
          </div>
          <div class="mt-4">
            <el-button type="primary" size="small" class="w-full">{{ isEn ? 'Launch Fullscreen' : '一键全屏启动' }}</el-button>
          </div>
        </div>
      </div>
    </div>

    <!-- 全屏伪装层 -->
    <div
      v-if="isFullscreen"
      ref="overlayRef"
      class="fixed inset-0 z-[9999] select-none"
      :class="selectedMode === 'bi' ? 'cursor-default' : 'cursor-none'"
      @dblclick="exitFullscreen"
    >
      <!-- 1. Win11 更新 -->
      <div v-if="selectedMode === 'win11'" class="w-full h-full bg-[#0067b8] text-white flex flex-col items-center justify-center text-center px-6">
        <div class="w-12 h-12 rounded-full border-4 border-white/30 border-t-white animate-spin mb-8" />
        <div class="text-2xl font-light">{{ isEn ? `Working on updates ${progress}%` : `正在处理更新 ${progress}%` }}</div>
        <div class="text-lg font-light mt-2 opacity-90">{{ isEn ? "Don't turn off your PC. This will take a while." : '请不要关闭计算机。这需要一点时间。' }}</div>
        <div class="text-sm font-light mt-12 opacity-75">{{ isEn ? 'Your PC will restart several times' : '你的电脑将重启几次' }}</div>
      </div>

      <!-- 2. 经典蓝屏 -->
      <div v-else-if="selectedMode === 'bsod'" class="w-full h-full bg-[#0078d7] text-white flex flex-col justify-center px-12 md:px-28">
        <div class="text-[110px] leading-none font-light mb-8">:(</div>
        <div class="text-2xl md:text-3xl font-light max-w-3xl leading-relaxed">
          {{ isEn ? "Your device ran into a problem and needs to restart. We're just collecting some error info, and then we'll restart for you." : '你的设备遇到问题，需要重启。我们只收集某些错误信息，然后为你重新启动。' }}
        </div>
        <div class="text-2xl font-light mt-8">{{ isEn ? `${progress}% complete` : `完成 ${progress}%` }}</div>
        <div class="mt-12 text-sm opacity-80 space-y-1">
          <div>{{ isEn ? 'For more information about this issue and possible fixes, visit https://www.windows.com/stopcode' : '有关此问题的详细信息和可能的解决方法，请访问 https://www.windows.com/stopcode' }}</div>
          <div>{{ isEn ? 'Stop code: CRITICAL_PROCESS_DIED' : '终止代码：CRITICAL_PROCESS_DIED' }}</div>
        </div>
      </div>

      <!-- 3. macOS 升级 -->
      <div v-else-if="selectedMode === 'macos'" class="w-full h-full bg-black text-white flex flex-col items-center justify-center px-6">
        <svg class="mb-12" width="76" height="90" viewBox="0 0 814 1000" fill="white" xmlns="http://www.w3.org/2000/svg">
          <path d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z" />
        </svg>
        <div class="w-64 h-1.5 bg-white/20 rounded-full overflow-hidden">
          <div class="h-full bg-white rounded-full transition-all duration-700" :style="{ width: `${progress}%` }" />
        </div>
        <div class="mt-5 text-xs text-white/60">{{ isEn ? `Installing software update... About ${Math.max(1, 100 - progress)} min remaining` : `正在安装软件更新… 剩余约 ${Math.max(1, 100 - progress)} 分钟` }}</div>
      </div>

      <!-- 4. 全屏终端编译滚屏 -->
      <div v-else-if="selectedMode === 'hacker'" class="w-full h-full bg-[#090d0b] text-slate-200 font-mono text-xs md:text-sm p-4 overflow-hidden flex flex-col justify-between">
        <div class="flex-1 overflow-hidden flex flex-col justify-end">
          <div v-for="(line, i) in hackerLines" :key="i" class="leading-6 whitespace-nowrap overflow-hidden text-ellipsis">
            <span class="text-slate-500">[{{ line.ts }}]</span>
            <span class="mx-2 font-bold" :style="{ color: line.color }">[{{ line.tag }}]</span>
            <span>{{ line.msg }}</span>
          </div>
        </div>
        <div class="pt-2 border-t border-slate-800 text-emerald-400 flex justify-between">
          <span>root@prod-ci-runner:~/monorepo# pnpm build:all --parallel</span>
          <span class="animate-pulse">BUILDING {{ progress }}% ▊</span>
        </div>
      </div>

      <!-- 5. BI 商业数据大屏（赛博全屏指挥中心） -->
      <div v-else-if="selectedMode === 'bi'" class="w-full h-full bg-[#030b1a] text-slate-100 p-4 flex flex-col gap-3 overflow-hidden bg-[radial-gradient(ellipse_at_top,_rgba(14,165,233,0.16),_transparent_60%)]">
        <!-- 顶部发光标题栏 -->
        <div class="flex items-center justify-between border-b border-sky-500/30 pb-2.5 px-2">
          <div class="flex items-center gap-3">
            <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            <div class="text-lg md:text-2xl font-black tracking-wider bg-gradient-to-r from-sky-300 via-cyan-200 to-emerald-300 bg-clip-text text-transparent">
              GLOBAL DATA COMMAND CENTER · 全球业务实时指挥大屏
            </div>
          </div>
          <div class="flex items-center gap-4 text-xs font-mono">
            <span class="text-emerald-400">● STREAM ONLINE</span>
            <span class="text-sky-300">QPS {{ biQps.toLocaleString() }}</span>
            <span class="px-2.5 py-1 rounded bg-sky-500/10 border border-sky-500/30 text-cyan-200">{{ biClock }}</span>
          </div>
        </div>

        <!-- 6 个核心 KPI 卡片 -->
        <div class="grid grid-cols-3 lg:grid-cols-6 gap-3">
          <div class="bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3 shadow-[0_0_20px_rgba(14,165,233,0.08)]">
            <div class="text-[11px] text-sky-300/70">今日实时 GMV</div>
            <div class="text-xl font-black text-emerald-400 mt-1 tabular-nums">¥{{ (biGmv / 10000).toFixed(2) }}万</div>
            <div class="text-[11px] text-emerald-500 mt-0.5">▲ +16.4% 同比</div>
          </div>
          <div class="bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3">
            <div class="text-[11px] text-sky-300/70">累计有效订单</div>
            <div class="text-xl font-black text-sky-300 mt-1 tabular-nums">{{ biOrders.toLocaleString() }}</div>
            <div class="text-[11px] text-sky-400 mt-0.5">▲ +9.8% 转化</div>
          </div>
          <div class="bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3">
            <div class="text-[11px] text-sky-300/70">实时在线并发</div>
            <div class="text-xl font-black text-cyan-300 mt-1 tabular-nums">{{ biOnline.toLocaleString() }}</div>
            <div class="text-[11px] text-cyan-400 mt-0.5">峰值 58,200</div>
          </div>
          <div class="bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3">
            <div class="text-[11px] text-sky-300/70">付费用户留存</div>
            <div class="text-xl font-black text-amber-300 mt-1">81.6%</div>
            <div class="text-[11px] text-amber-400/80 mt-0.5">目标 75.0%</div>
          </div>
          <div class="bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3">
            <div class="text-[11px] text-sky-300/70">API P99 延迟</div>
            <div class="text-xl font-black text-purple-300 mt-1">18.4 ms</div>
            <div class="text-[11px] text-emerald-400 mt-0.5">健康极速</div>
          </div>
          <div class="bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3">
            <div class="text-[11px] text-sky-300/70">全网 SLA 可用性</div>
            <div class="text-xl font-black text-emerald-300 mt-1">99.99%</div>
            <div class="text-[11px] text-slate-400 mt-0.5">32/32 节点在线</div>
          </div>
        </div>

        <!-- 三栏全屏主体面板 -->
        <div class="flex-1 grid grid-cols-12 gap-3 min-h-0">
          <!-- 左栏：实时趋势图 + 渠道占比 -->
          <div class="col-span-3 flex flex-col gap-3 min-h-0">
            <div class="flex-1 bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3.5 flex flex-col">
              <div class="text-xs font-bold text-sky-300 mb-2">实时营收流量趋势（秒级）</div>
              <svg viewBox="0 0 280 100" class="w-full flex-1">
                <defs>
                  <linearGradient id="biArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45" />
                    <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.02" />
                  </linearGradient>
                </defs>
                <path :d="biTrendArea()" fill="url(#biArea)" />
                <path :d="biTrendPath()" fill="none" stroke="#38bdf8" stroke-width="2.5" />
              </svg>
            </div>
            <div class="flex-1 bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3.5 flex flex-col justify-between">
              <div class="text-xs font-bold text-sky-300">流量渠道占比分析</div>
              <div class="flex items-center justify-around">
                <svg width="96" height="96" viewBox="0 0 36 36">
                  <circle cx="18" cy="18" r="14" fill="none" stroke="#1e293b" stroke-width="4" />
                  <circle cx="18" cy="18" r="14" fill="none" stroke="#38bdf8" stroke-width="4" stroke-dasharray="42 100" />
                  <circle cx="18" cy="18" r="14" fill="none" stroke="#34d399" stroke-width="4" stroke-dasharray="28 100" stroke-dashoffset="-42" />
                  <circle cx="18" cy="18" r="14" fill="none" stroke="#a78bfa" stroke-width="4" stroke-dasharray="18 100" stroke-dashoffset="-70" />
                </svg>
                <div class="text-xs space-y-1.5">
                  <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-sky-400" />自然搜索 42%</div>
                  <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-emerald-400" />企业直客 28%</div>
                  <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-purple-400" />生态渠道 18%</div>
                  <div class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-slate-500" />其他来源 12%</div>
                </div>
              </div>
            </div>
          </div>

          <!-- 中栏：节点拓扑飞线图 + 区域达成率 -->
          <div class="col-span-6 flex flex-col gap-3 min-h-0">
            <div class="flex-[1.3] bg-[#07152c]/90 border border-sky-500/30 rounded-xl p-3.5 flex flex-col relative overflow-hidden">
              <div class="flex justify-between items-center mb-1">
                <span class="text-xs font-bold text-cyan-300">全球核心算力节点实时拓扑</span>
                <span class="text-[11px] text-sky-400 font-mono">ACTIVE ROUTES: 128</span>
              </div>
              <svg viewBox="0 0 500 180" class="w-full flex-1">
                <g stroke="#0ea5e9" stroke-opacity="0.15" stroke-width="1">
                  <line v-for="i in 5" :key="`bh${i}`" x1="0" :y1="i * 32" x2="500" :y2="i * 32" />
                  <line v-for="i in 9" :key="`bv${i}`" :x1="i * 55" y1="0" :x2="i * 55" y2="180" />
                </g>
                <!-- 飞线 -->
                <g fill="none" stroke-width="1.8" stroke-dasharray="6 4">
                  <path d="M90 95 Q210 20 350 75" stroke="#38bdf8" />
                  <path d="M165 65 Q260 140 420 110" stroke="#34d399" />
                  <path d="M90 95 Q180 155 290 125" stroke="#a78bfa" />
                  <path d="M290 125 Q360 40 420 110" stroke="#fbbf24" />
                </g>
                <!-- 节点 -->
                <g v-for="(n, idx) in [[90,95,'美西节点'],[165,65,'法兰克福'],[290,125,'新加坡'],[350,75,'北京核心'],[420,110,'上海/香港']]" :key="idx">
                  <circle :cx="Number(n[0])" :cy="Number(n[1])" r="10" fill="#38bdf8" opacity="0.2" />
                  <circle :cx="Number(n[0])" :cy="Number(n[1])" r="4.5" fill="#38bdf8" stroke="#fff" stroke-width="1.5" />
                  <text :x="Number(n[0]) + 8" :y="Number(n[1]) + 4" fill="#bae6fd" font-size="10">{{ n[2] }}</text>
                </g>
              </svg>
            </div>
            <div class="flex-1 bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3.5 flex flex-col justify-between">
              <div class="text-xs font-bold text-sky-300 mb-2">各区域季度业绩达成率</div>
              <div class="space-y-2.5">
                <div v-for="(r, idx) in [['华东大区', 94, '#38bdf8'], ['华南大区', 88, '#34d399'], ['华北大区', 82, '#a78bfa'], ['西南大区', 91, '#fbbf24']]" :key="idx">
                  <div class="flex justify-between text-xs mb-1">
                    <span class="text-slate-300">{{ r[0] }}</span>
                    <span class="font-mono text-cyan-300">{{ r[1] }}%</span>
                  </div>
                  <div class="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div class="h-full rounded-full shadow-[0_0_10px_rgba(56,189,248,0.6)]" :style="{ width: `${r[1]}%`, backgroundColor: String(r[2]) }" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 右栏：实时成交订单流 + 服务健康矩阵 -->
          <div class="col-span-3 flex flex-col gap-3 min-h-0">
            <div class="flex-[1.4] bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3.5 flex flex-col overflow-hidden">
              <div class="text-xs font-bold text-emerald-300 mb-2">实时成交订单流水</div>
              <div class="space-y-2 overflow-hidden flex-1 text-xs">
                <div v-for="o in biFeed" :key="o.id" class="flex items-center justify-between bg-slate-900/70 border border-slate-800 rounded-lg px-2.5 py-1.5">
                  <div class="truncate pr-2">
                    <span class="text-sky-400 font-mono mr-1.5">{{ o.city }}</span>
                    <span class="text-slate-200">{{ o.item }}</span>
                  </div>
                  <div class="text-emerald-400 font-mono font-bold whitespace-nowrap">+¥{{ o.amount }}</div>
                </div>
              </div>
            </div>
            <div class="bg-[#07152c]/90 border border-sky-500/25 rounded-xl p-3.5">
              <div class="text-xs font-bold text-sky-300 mb-2">核心集群健康矩阵</div>
              <div class="grid grid-cols-2 gap-2 text-[11px]">
                <div v-for="s in ['Auth 网关', '支付中心', 'AI 推理池', 'D1 数据集群']" :key="s" class="flex items-center justify-between bg-slate-900/80 rounded px-2 py-1">
                  <span>{{ s }}</span>
                  <span class="text-emerald-400">● 正常</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 6. Linux htop / K8s 监控（全屏 16 核 + 20 进程 + 底部快捷键栏） -->
      <div v-else-if="selectedMode === 'htop'" class="w-full h-full bg-black text-slate-200 font-mono text-xs p-3 flex flex-col gap-2 overflow-hidden">
        <!-- 顶部 16 核 CPU 与系统负载 -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-1">
          <div v-for="(v, idx) in cpuCores" :key="idx" class="flex items-center gap-1.5">
            <span class="text-cyan-400 w-10">CPU{{ idx }}</span>
            <div class="flex-1 bg-slate-900 h-3 overflow-hidden">
              <div
                class="h-full transition-all duration-500"
                :class="v > 80 ? 'bg-rose-500' : v > 55 ? 'bg-amber-400' : 'bg-emerald-500'"
                :style="{ width: `${v}%` }"
              />
            </div>
            <span class="w-9 text-right tabular-nums">{{ v }}%</span>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-1 items-center">
          <div class="flex items-center gap-2">
            <span class="text-cyan-400 w-10">MEM</span>
            <div class="flex-1 bg-slate-900 h-3 overflow-hidden">
              <div class="h-full bg-emerald-400 transition-all duration-500" :style="{ width: `${memPct}%` }" />
            </div>
            <span class="w-24 text-right">{{ memPct }}% / 64G</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-cyan-400 w-10">SWP</span>
            <div class="flex-1 bg-slate-900 h-3 overflow-hidden">
              <div class="h-full bg-amber-500" :style="{ width: `${swpPct}%` }" />
            </div>
            <span class="w-24 text-right">{{ swpPct }}% / 16G</span>
          </div>
          <div class="text-slate-400 flex justify-between">
            <span>Tasks: <strong class="text-white">248</strong>, 12 running</span>
            <span>Load: <strong class="text-emerald-400">3.42 2.89 2.61</strong></span>
            <span>Up: 42d 18:22</span>
          </div>
        </div>

        <!-- 进程表头 -->
        <div class="bg-emerald-600 text-black font-bold px-2 py-0.5 grid grid-cols-12">
          <span class="col-span-1">PID</span>
          <span class="col-span-1">USER</span>
          <span class="col-span-1">CPU%</span>
          <span class="col-span-1">MEM%</span>
          <span class="col-span-2">TIME+</span>
          <span class="col-span-6">COMMAND</span>
        </div>

        <!-- 20 行实时进程列表 -->
        <div class="flex-1 overflow-hidden space-y-1 text-slate-300">
          <div
            v-for="(p, i) in htopProcs"
            :key="p.pid"
            class="grid grid-cols-12 px-2 py-0.5"
            :class="i === 0 ? 'bg-cyan-900/50 text-white' : ''"
          >
            <span class="col-span-1 text-slate-400">{{ p.pid }}</span>
            <span class="col-span-1 text-cyan-300 truncate">{{ p.user }}</span>
            <span class="col-span-1 font-bold tabular-nums" :class="p.cpu > 15 ? 'text-amber-400' : 'text-emerald-400'">{{ p.cpu.toFixed(1) }}</span>
            <span class="col-span-1 tabular-nums">{{ p.mem.toFixed(1) }}</span>
            <span class="col-span-2 text-slate-400 tabular-nums">{{ p.time }}</span>
            <span class="col-span-6 truncate">{{ p.cmd }}</span>
          </div>
        </div>

        <!-- 底部经典 htop 快捷键栏 -->
        <div class="flex flex-wrap justify-between bg-slate-900 pt-1 text-[11px]">
          <span v-for="(k, idx) in ['F1Help', 'F2Setup', 'F3Search', 'F4Filter', 'F5Tree', 'F6SortBy', 'F7Nice-', 'F8Nice+', 'F9Kill', 'F10Quit']" :key="idx">
            <span class="text-white font-bold">{{ k.slice(0, 2) }}</span><span class="bg-cyan-500 text-black px-1.5">{{ k.slice(2) }}</span>
          </span>
        </div>
      </div>

      <!-- 7. BIOS 主板自检 -->
      <div v-else-if="selectedMode === 'bios'" class="w-full h-full bg-black text-slate-200 font-mono text-sm p-8 space-y-2">
        <div class="text-white font-bold">American Megatrends BIOS v2.24.1289 (C) 2026</div>
        <div>ASUS PRO WORKSTATION Z890-CREATOR ACPI BIOS Revision 1804</div>
        <div class="pt-3">CPU: Intel(R) Core(TM) Ultra 9 285K @ 5.70GHz (24 Cores)</div>
        <div>Memory Test : 65536 MB OK (DDR5-6400 Dual Channel)</div>
        <div class="pt-2">Detecting NVMe Drives ...</div>
        <div>  NVMe0: Samsung SSD 990 PRO 2TB [Healthy]</div>
        <div>  NVMe1: WD_BLACK SN850X 4TB [Healthy]</div>
        <div>USB Devices total: 1 Keyboard, 1 Mouse, 2 Hubs</div>
        <div class="pt-4 text-amber-300">Verifying DMI Pool Data ............ {{ progress }}%</div>
        <div class="pt-8 text-slate-500">Press DEL to enter SETUP, F11 for Boot Menu</div>
      </div>

      <!-- 8. DVD 弹跳屏保 -->
      <div v-else class="w-full h-full bg-black relative overflow-hidden">
        <div
          class="absolute w-[150px] h-[72px] rounded-xl flex flex-col items-center justify-center font-black tracking-widest text-3xl italic border-2"
          :style="{ left: `${dvd.x}px`, top: `${dvd.y}px`, color: dvd.color, borderColor: dvd.color }"
        >
          DVD
          <span class="text-[10px] not-italic tracking-[0.35em]">VIDEO</span>
        </div>
        <div class="absolute bottom-4 right-5 text-xs text-slate-600 font-mono">{{ isEn ? `Corner Hits: ${dvd.cornerHits}` : `完美撞角次数：${dvd.cornerHits}` }}</div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn
          ? '8 realistic fullscreen disguise modes: Win11 Update, BSOD, macOS Upgrade, Fullscreen Build Terminal, BI Data Command Center, Linux htop Monitor, BIOS POST, and DVD Bouncing Screensaver. Press ESC or double-click to exit.'
          : '8 种逼真全屏伪装场景：Win11 更新、蓝屏、macOS 升级、全屏终端编译滚屏、BI 商业数据大屏、Linux htop 监控、BIOS 自检与 DVD 弹跳屏保。按 ESC 或双击即可退出。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
