<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import JSZip from 'jszip'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = reactive({
  title: 'Docker Compose 生成器',
})

interface CustomService {
  id: string
  name: string
  image: string
  buildContext: string
  ports: string // 每行一个，如 3000:3000
  envs: string // 每行 KEY=VALUE
  volumes: string // 每行一个挂载
  command: string
  dependsOn: string[]
}

const cfg = reactive({
  projectName: 'myapp',
  restartPolicy: 'unless-stopped',
  networkName: 'app-net',
  timezone: 'Asia/Shanghai',
  imageMirror: '', // 可选镜像加速前缀，如 docker.m.daocloud.io/
  useEnvFile: false,
  enableHealthcheck: true,
  enableLogging: true,
  logMaxSize: '10m',
  logMaxFile: '3',
  enableResourceLimits: false,
  defaultCpuLimit: '1.0',
  defaultMemLimit: '512M',

  services: {
    nginx: { enabled: true, image: 'nginx:1.27-alpine', port: '80', httpsPort: '443', confDir: './nginx/conf.d', htmlDir: './dist' },
    caddy: { enabled: false, image: 'caddy:2-alpine', port: '80', httpsPort: '443', caddyfile: './Caddyfile' },
    mysql: { enabled: true, image: 'mysql:8.0', port: '3306', rootPassword: 'ChangeMe123!', database: 'app_db', user: 'app_user', userPassword: 'AppUser123!' },
    postgres: { enabled: false, image: 'postgres:16-alpine', port: '5432', user: 'postgres', password: 'ChangeMe123!', database: 'app_db' },
    redis: { enabled: true, image: 'redis:7-alpine', port: '6379', password: '', appendOnly: true },
    mongo: { enabled: false, image: 'mongo:7', port: '27017', user: 'root', password: 'ChangeMe123!', database: 'app_db' },
    rabbitmq: { enabled: false, image: 'rabbitmq:3.13-management-alpine', port: '5672', uiPort: '15672', user: 'admin', password: 'ChangeMe123!' },
    minio: { enabled: false, image: 'minio/minio:latest', apiPort: '9000', consolePort: '9001', rootUser: 'minioadmin', rootPassword: 'ChangeMe123!' },
    elasticsearch: { enabled: false, image: 'elasticsearch:8.15.0', port: '9200', heapMem: '512m' },
    prometheus: { enabled: false, image: 'prom/prometheus:latest', port: '9090', configPath: './prometheus/prometheus.yml' },
    grafana: { enabled: false, image: 'grafana/grafana:latest', port: '3000', adminUser: 'admin', adminPassword: 'ChangeMe123!' },
  },
})

const customServices = ref<CustomService[]>([])
const activeOutputTab = ref<'compose' | 'env' | 'commands'>('compose')

const MIRROR_OPTIONS = computed(() => [
  { label: isEn.value ? 'Official Default (Docker Hub)' : '官方默认 (Docker Hub)', value: '' },
  { label: 'DaoCloud (docker.m.daocloud.io/)', value: 'docker.m.daocloud.io/' },
  { label: '1Panel (docker.1panel.live/)', value: 'docker.1panel.live/' },
])

const PRESETS = [
  {
    name: 'Web + MySQL + Redis',
    enName: 'Web + MySQL + Redis',
    apply: () => {
      disableAll()
      cfg.services.nginx.enabled = true
      cfg.services.mysql.enabled = true
      cfg.services.redis.enabled = true
    },
  },
  {
    name: 'PG + Redis + MinIO',
    enName: 'PG + Redis + MinIO',
    apply: () => {
      disableAll()
      cfg.services.nginx.enabled = true
      cfg.services.postgres.enabled = true
      cfg.services.redis.enabled = true
      cfg.services.minio.enabled = true
    },
  },
  {
    name: '微服务中间件全家桶',
    enName: 'Microservices Stack',
    apply: () => {
      disableAll()
      cfg.services.mysql.enabled = true
      cfg.services.redis.enabled = true
      cfg.services.rabbitmq.enabled = true
      cfg.services.elasticsearch.enabled = true
    },
  },
  {
    name: '监控栈 (Prom + Grafana)',
    enName: 'Monitoring (Prom + Grafana)',
    apply: () => {
      disableAll()
      cfg.services.prometheus.enabled = true
      cfg.services.grafana.enabled = true
    },
  },
  {
    name: '全部清空',
    enName: 'Clear All',
    apply: () => {
      disableAll()
      customServices.value = []
    },
  },
]

function disableAll() {
  Object.values(cfg.services).forEach((s) => {
    s.enabled = false
  })
}

const applyPreset = (preset: (typeof PRESETS)[number]) => {
  preset.apply()
  ElMessage.success(isEn.value ? `Switched preset: ${preset.enName}` : `已切换场景模板：${preset.name}`)
}

const enabledBuiltinNames = computed(() =>
  Object.entries(cfg.services)
    .filter(([, s]) => s.enabled)
    .map(([k]) => k)
)

const addCustomService = () => {
  const idx = customServices.value.length + 1
  customServices.value.push({
    id: `${Date.now()}-${idx}`,
    name: idx === 1 ? 'backend' : `app-${idx}`,
    image: 'node:20-alpine',
    buildContext: '',
    ports: '8080:8080',
    envs: 'NODE_ENV=production\nPORT=8080',
    volumes: './app:/app',
    command: '',
    dependsOn: enabledBuiltinNames.value.filter((n) => ['mysql', 'postgres', 'redis'].includes(n)),
  })
}

const removeCustomService = (id: string) => {
  customServices.value = customServices.value.filter((s) => s.id !== id)
}

function withMirror(image: string): string {
  const prefix = cfg.imageMirror.trim()
  if (!prefix) return image
  const normPrefix = prefix.endsWith('/') ? prefix : `${prefix}/`
  // 如果镜像已有域名（含 .），不重复加前缀
  const firstSeg = image.split('/')[0]
  if (firstSeg.includes('.')) return image
  return `${normPrefix}${image}`
}

function commonTailLines(indent = '    '): string[] {
  const lines: string[] = []
  if (cfg.enableLogging) {
    lines.push(
      `${indent}logging:`,
      `${indent}  driver: "json-file"`,
      `${indent}  options:`,
      `${indent}    max-size: "${cfg.logMaxSize || '10m'}"`,
      `${indent}    max-file: "${cfg.logMaxFile || '3'}"`
    )
  }
  if (cfg.enableResourceLimits) {
    lines.push(
      `${indent}deploy:`,
      `${indent}  resources:`,
      `${indent}    limits:`,
      `${indent}      cpus: "${cfg.defaultCpuLimit || '1.0'}"`,
      `${indent}      memory: ${cfg.defaultMemLimit || '512M'}`
    )
  }
  lines.push(`${indent}networks:`, `${indent}  - ${cfg.networkName || 'app-net'}`)
  return lines
}

// 收集 .env 变量
const envPairs = computed(() => {
  const pairs: Array<[string, string]> = [['TZ', cfg.timezone || 'Asia/Shanghai']]
  const s = cfg.services
  if (s.mysql.enabled) {
    pairs.push(['MYSQL_ROOT_PASSWORD', s.mysql.rootPassword])
    pairs.push(['MYSQL_DATABASE', s.mysql.database])
    if (s.mysql.user) {
      pairs.push(['MYSQL_USER', s.mysql.user])
      pairs.push(['MYSQL_PASSWORD', s.mysql.userPassword])
    }
  }
  if (s.postgres.enabled) {
    pairs.push(['POSTGRES_USER', s.postgres.user])
    pairs.push(['POSTGRES_PASSWORD', s.postgres.password])
    pairs.push(['POSTGRES_DB', s.postgres.database])
  }
  if (s.redis.enabled && s.redis.password) {
    pairs.push(['REDIS_PASSWORD', s.redis.password])
  }
  if (s.mongo.enabled) {
    pairs.push(['MONGO_ROOT_USER', s.mongo.user])
    pairs.push(['MONGO_ROOT_PASSWORD', s.mongo.password])
  }
  if (s.rabbitmq.enabled) {
    pairs.push(['RABBITMQ_USER', s.rabbitmq.user])
    pairs.push(['RABBITMQ_PASSWORD', s.rabbitmq.password])
  }
  if (s.minio.enabled) {
    pairs.push(['MINIO_ROOT_USER', s.minio.rootUser])
    pairs.push(['MINIO_ROOT_PASSWORD', s.minio.rootPassword])
  }
  if (s.grafana.enabled) {
    pairs.push(['GRAFANA_ADMIN_USER', s.grafana.adminUser])
    pairs.push(['GRAFANA_ADMIN_PASSWORD', s.grafana.adminPassword])
  }
  return pairs
})

const envFileOutput = computed(() => {
  const lines = [
    isEn.value
      ? `# ${cfg.projectName || 'myapp'} environment variables (do not commit production secrets to public repos)`
      : `# ${cfg.projectName || 'myapp'} 环境变量配置（请勿将生产密码提交到公开 Git 仓库）`,
    ...envPairs.value.map(([k, v]) => `${k}=${v}`),
  ]
  return lines.join('\n')
})

const envRef = (key: string, literal: string) =>
  cfg.useEnvFile ? `\${${key}}` : `"${literal.replace(/"/g, '\\"')}"`

const yamlOutput = computed(() => {
  const lines: string[] = [`name: ${cfg.projectName || 'myapp'}`, '', 'services:']
  const volumes: string[] = []
  let hasAny = false

  const s = cfg.services

  if (s.nginx.enabled) {
    hasAny = true
    lines.push(
      '  nginx:',
      `    image: ${withMirror(s.nginx.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.nginx.port}:80"`,
      ...(s.nginx.httpsPort ? [`      - "${s.nginx.httpsPort}:443"`] : []),
      '    volumes:',
      `      - ${s.nginx.confDir}:/etc/nginx/conf.d:ro`,
      `      - ${s.nginx.htmlDir}:/usr/share/nginx/html:ro`,
      ...(cfg.enableHealthcheck
        ? [
            '    healthcheck:',
            '      test: ["CMD-SHELL", "wget -qO- http://127.0.0.1/ || exit 1"]',
            '      interval: 30s',
            '      timeout: 5s',
            '      retries: 3',
          ]
        : []),
      ...commonTailLines(),
      ''
    )
  }

  if (s.caddy.enabled) {
    hasAny = true
    volumes.push('caddy_data', 'caddy_config')
    lines.push(
      '  caddy:',
      `    image: ${withMirror(s.caddy.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.caddy.port}:80"`,
      ...(s.caddy.httpsPort ? [`      - "${s.caddy.httpsPort}:443"`, `      - "${s.caddy.httpsPort}:443/udp"`] : []),
      '    volumes:',
      `      - ${s.caddy.caddyfile}:/etc/caddy/Caddyfile:ro`,
      '      - caddy_data:/data',
      '      - caddy_config:/config',
      ...commonTailLines(),
      ''
    )
  }

  if (s.mysql.enabled) {
    hasAny = true
    volumes.push('mysql_data')
    lines.push(
      '  mysql:',
      `    image: ${withMirror(s.mysql.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.mysql.port}:3306"`,
      '    environment:',
      `      MYSQL_ROOT_PASSWORD: ${envRef('MYSQL_ROOT_PASSWORD', s.mysql.rootPassword)}`,
      `      MYSQL_DATABASE: ${envRef('MYSQL_DATABASE', s.mysql.database)}`,
      ...(s.mysql.user
        ? [
            `      MYSQL_USER: ${envRef('MYSQL_USER', s.mysql.user)}`,
            `      MYSQL_PASSWORD: ${envRef('MYSQL_PASSWORD', s.mysql.userPassword)}`,
          ]
        : []),
      `      TZ: ${cfg.useEnvFile ? '${TZ}' : cfg.timezone}`,
      '    volumes:',
      '      - mysql_data:/var/lib/mysql',
      ...(cfg.enableHealthcheck
        ? [
            '    healthcheck:',
            '      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]',
            '      interval: 15s',
            '      timeout: 5s',
            '      retries: 5',
          ]
        : []),
      ...commonTailLines(),
      ''
    )
  }

  if (s.postgres.enabled) {
    hasAny = true
    volumes.push('postgres_data')
    lines.push(
      '  postgres:',
      `    image: ${withMirror(s.postgres.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.postgres.port}:5432"`,
      '    environment:',
      `      POSTGRES_USER: ${envRef('POSTGRES_USER', s.postgres.user)}`,
      `      POSTGRES_PASSWORD: ${envRef('POSTGRES_PASSWORD', s.postgres.password)}`,
      `      POSTGRES_DB: ${envRef('POSTGRES_DB', s.postgres.database)}`,
      `      TZ: ${cfg.useEnvFile ? '${TZ}' : cfg.timezone}`,
      '    volumes:',
      '      - postgres_data:/var/lib/postgresql/data',
      ...(cfg.enableHealthcheck
        ? [
            '    healthcheck:',
            '      test: ["CMD-SHELL", "pg_isready -U $$POSTGRES_USER -d $$POSTGRES_DB"]',
            '      interval: 15s',
            '      timeout: 5s',
            '      retries: 5',
          ]
        : []),
      ...commonTailLines(),
      ''
    )
  }

  if (s.redis.enabled) {
    hasAny = true
    volumes.push('redis_data')
    const cmdParts = ['redis-server']
    if (s.redis.appendOnly) cmdParts.push('--appendonly', 'yes')
    if (s.redis.password) {
      cmdParts.push('--requirepass', cfg.useEnvFile ? '${REDIS_PASSWORD}' : s.redis.password)
    }
    lines.push(
      '  redis:',
      `    image: ${withMirror(s.redis.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      `    command: [${cmdParts.map((c) => `"${c}"`).join(', ')}]`,
      '    ports:',
      `      - "${s.redis.port}:6379"`,
      '    volumes:',
      '      - redis_data:/data',
      ...(cfg.enableHealthcheck
        ? [
            '    healthcheck:',
            '      test: ["CMD", "redis-cli", "ping"]',
            '      interval: 15s',
            '      timeout: 5s',
            '      retries: 5',
          ]
        : []),
      ...commonTailLines(),
      ''
    )
  }

  if (s.mongo.enabled) {
    hasAny = true
    volumes.push('mongo_data')
    lines.push(
      '  mongo:',
      `    image: ${withMirror(s.mongo.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.mongo.port}:27017"`,
      '    environment:',
      `      MONGO_INITDB_ROOT_USERNAME: ${envRef('MONGO_ROOT_USER', s.mongo.user)}`,
      `      MONGO_INITDB_ROOT_PASSWORD: ${envRef('MONGO_ROOT_PASSWORD', s.mongo.password)}`,
      `      MONGO_INITDB_DATABASE: "${s.mongo.database}"`,
      '    volumes:',
      '      - mongo_data:/data/db',
      ...commonTailLines(),
      ''
    )
  }

  if (s.rabbitmq.enabled) {
    hasAny = true
    volumes.push('rabbitmq_data')
    lines.push(
      '  rabbitmq:',
      `    image: ${withMirror(s.rabbitmq.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.rabbitmq.port}:5672"`,
      `      - "${s.rabbitmq.uiPort}:15672"`,
      '    environment:',
      `      RABBITMQ_DEFAULT_USER: ${envRef('RABBITMQ_USER', s.rabbitmq.user)}`,
      `      RABBITMQ_DEFAULT_PASS: ${envRef('RABBITMQ_PASSWORD', s.rabbitmq.password)}`,
      '    volumes:',
      '      - rabbitmq_data:/var/lib/rabbitmq',
      ...(cfg.enableHealthcheck
        ? [
            '    healthcheck:',
            '      test: ["CMD", "rabbitmq-diagnostics", "-q", "ping"]',
            '      interval: 20s',
            '      timeout: 5s',
            '      retries: 5',
          ]
        : []),
      ...commonTailLines(),
      ''
    )
  }

  if (s.minio.enabled) {
    hasAny = true
    volumes.push('minio_data')
    lines.push(
      '  minio:',
      `    image: ${withMirror(s.minio.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      '    command: server /data --console-address ":9001"',
      '    ports:',
      `      - "${s.minio.apiPort}:9000"`,
      `      - "${s.minio.consolePort}:9001"`,
      '    environment:',
      `      MINIO_ROOT_USER: ${envRef('MINIO_ROOT_USER', s.minio.rootUser)}`,
      `      MINIO_ROOT_PASSWORD: ${envRef('MINIO_ROOT_PASSWORD', s.minio.rootPassword)}`,
      '    volumes:',
      '      - minio_data:/data',
      ...commonTailLines(),
      ''
    )
  }

  if (s.elasticsearch.enabled) {
    hasAny = true
    volumes.push('es_data')
    lines.push(
      '  elasticsearch:',
      `    image: ${withMirror(s.elasticsearch.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.elasticsearch.port}:9200"`,
      '    environment:',
      '      discovery.type: single-node',
      '      xpack.security.enabled: "false"',
      `      ES_JAVA_OPTS: "-Xms${s.elasticsearch.heapMem} -Xmx${s.elasticsearch.heapMem}"`,
      '    volumes:',
      '      - es_data:/usr/share/elasticsearch/data',
      ...commonTailLines(),
      ''
    )
  }

  if (s.prometheus.enabled) {
    hasAny = true
    volumes.push('prometheus_data')
    lines.push(
      '  prometheus:',
      `    image: ${withMirror(s.prometheus.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.prometheus.port}:9090"`,
      '    volumes:',
      `      - ${s.prometheus.configPath}:/etc/prometheus/prometheus.yml:ro`,
      '      - prometheus_data:/prometheus',
      ...commonTailLines(),
      ''
    )
  }

  if (s.grafana.enabled) {
    hasAny = true
    volumes.push('grafana_data')
    lines.push(
      '  grafana:',
      `    image: ${withMirror(s.grafana.image)}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.grafana.port}:3000"`,
      '    environment:',
      `      GF_SECURITY_ADMIN_USER: ${envRef('GRAFANA_ADMIN_USER', s.grafana.adminUser)}`,
      `      GF_SECURITY_ADMIN_PASSWORD: ${envRef('GRAFANA_ADMIN_PASSWORD', s.grafana.adminPassword)}`,
      '    volumes:',
      '      - grafana_data:/var/lib/grafana',
      ...(s.prometheus.enabled ? ['    depends_on:', '      - prometheus'] : []),
      ...commonTailLines(),
      ''
    )
  }

  // 自定义服务
  for (const cs of customServices.value) {
    const svcName = cs.name.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'custom_app'
    hasAny = true
    lines.push(`  ${svcName}:`)
    if (cs.buildContext.trim()) {
      lines.push(`    build: ${cs.buildContext.trim()}`)
    } else {
      lines.push(`    image: ${withMirror(cs.image.trim() || 'alpine:latest')}`)
    }
    lines.push(`    restart: ${cfg.restartPolicy}`)

    const portList = cs.ports.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (portList.length) {
      lines.push('    ports:')
      portList.forEach((p) => lines.push(`      - "${p}"`))
    }

    const envList = cs.envs.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (envList.length) {
      lines.push('    environment:')
      envList.forEach((e) => lines.push(`      - ${e}`))
    }

    const volList = cs.volumes.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (volList.length) {
      lines.push('    volumes:')
      volList.forEach((v) => lines.push(`      - ${v}`))
    }

    if (cs.command.trim()) {
      lines.push(`    command: ${cs.command.trim()}`)
    }

    const validDeps = cs.dependsOn.filter((d) => enabledBuiltinNames.value.includes(d))
    if (validDeps.length) {
      lines.push('    depends_on:')
      validDeps.forEach((d) => {
        if (cfg.enableHealthcheck && ['mysql', 'postgres', 'redis', 'nginx', 'rabbitmq'].includes(d)) {
          lines.push(`      ${d}:`, '        condition: service_healthy')
        } else {
          lines.push(`      ${d}:`, '        condition: service_started')
        }
      })
    }

    lines.push(...commonTailLines(), '')
  }

  if (!hasAny) return isEn.value ? '# Select built-in services or add custom services on the left' : '# 请在左侧勾选内置服务或添加自定义服务'

  if (volumes.length) {
    lines.push('volumes:')
    volumes.forEach((v) => lines.push(`  ${v}:`))
    lines.push('')
  }

  lines.push('networks:', `  ${cfg.networkName || 'app-net'}:`, '    driver: bridge')
  return lines.join('\n')
})

const quickCommands = computed(() => [
  { label: isEn.value ? 'Start all services in background' : '后台启动全部服务', cmd: 'docker compose up -d' },
  { label: isEn.value ? 'Rebuild and start' : '重新构建并启动', cmd: 'docker compose up -d --build' },
  { label: isEn.value ? 'Check service status & health' : '查看服务运行与健康状态', cmd: 'docker compose ps' },
  { label: isEn.value ? 'Stream logs (last 100 lines)' : '实时查看日志（最近 100 行）', cmd: 'docker compose logs -f --tail=100' },
  { label: isEn.value ? 'Stop and remove containers (keep volumes)' : '停止并移除容器（保留数据卷）', cmd: 'docker compose down' },
  { label: isEn.value ? 'Pull latest images & update' : '拉取最新镜像并滚动更新', cmd: 'docker compose pull && docker compose up -d' },
])

const downloadSingle = (content: string, filename: string) => {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const downloadZipBundle = async () => {
  const zip = new JSZip()
  zip.file('docker-compose.yml', yamlOutput.value)
  if (cfg.useEnvFile) {
    zip.file('.env', envFileOutput.value)
    zip.file('.env.example', envPairs.value.map(([k]) => `${k}=`).join('\n'))
  }
  const readme = `# ${cfg.projectName || 'myapp'} Docker Compose\n\n\`\`\`bash\n${quickCommands.value.map((c) => `# ${c.label}\n${c.cmd}`).join('\n\n')}\n\`\`\`\n`
  zip.file('README.md', readme)
  const blob = await zip.generateAsync({ type: 'blob' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${cfg.projectName || 'myapp'}-compose-bundle.zip`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success(isEn.value ? 'Downloaded docker-compose.yml bundle ZIP' : '已打包下载 docker-compose.yml 及配套文件')
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <!-- 顶部场景模板栏 -->
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-100 dark:border-slate-800">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-xs text-gray-500 mr-1">{{ isEn ? 'Presets:' : '快捷场景：' }}</span>
          <el-button v-for="p in PRESETS" :key="p.name" size="small" @click="applyPreset(p)">
            {{ isEn ? p.enName : p.name }}
          </el-button>
        </div>
        <div class="flex flex-wrap gap-2">
          <el-button size="small" type="primary" plain @click="addCustomService">{{ isEn ? '+ Add Custom Service' : '+ 添加自定义服务' }}</el-button>
          <el-button size="small" type="success" @click="downloadZipBundle">{{ isEn ? 'Download ZIP' : '打包下载 ZIP' }}</el-button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <!-- 左侧配置区 -->
        <div class="lg:col-span-5 space-y-3 text-xs max-h-[760px] overflow-y-auto pr-1">
          <!-- 全局参数 -->
          <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-2.5">
            <div class="font-semibold text-gray-700 dark:text-gray-200">{{ isEn ? 'Global Settings' : '全局编排设置' }}</div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <div class="text-gray-500 mb-1">{{ isEn ? 'Project Name (name)' : '项目名称 (name)' }}</div>
                <el-input v-model="cfg.projectName" size="small" />
              </div>
              <div>
                <div class="text-gray-500 mb-1">{{ isEn ? 'Network Name' : '网络名称' }}</div>
                <el-input v-model="cfg.networkName" size="small" />
              </div>
              <div>
                <div class="text-gray-500 mb-1">{{ isEn ? 'Restart Policy' : '重启策略' }}</div>
                <el-select v-model="cfg.restartPolicy" size="small" class="w-full">
                  <el-option label="unless-stopped" value="unless-stopped" />
                  <el-option label="always" value="always" />
                  <el-option label="on-failure" value="on-failure" />
                  <el-option label="no" value="no" />
                </el-select>
              </div>
              <div>
                <div class="text-gray-500 mb-1">{{ isEn ? 'Registry Mirror' : '镜像加速源' }}</div>
                <el-select v-model="cfg.imageMirror" size="small" class="w-full" filterable allow-create>
                  <el-option v-for="m in MIRROR_OPTIONS" :key="m.label" :label="m.label" :value="m.value" />
                </el-select>
              </div>
            </div>

            <div class="flex flex-wrap gap-x-4 gap-y-1 pt-1">
              <el-checkbox v-model="cfg.useEnvFile" size="small">{{ isEn ? 'Separate .env file' : '分离 .env 变量文件' }}</el-checkbox>
              <el-checkbox v-model="cfg.enableHealthcheck" size="small">{{ isEn ? 'Auto healthcheck' : '自动生成健康检查' }}</el-checkbox>
              <el-checkbox v-model="cfg.enableLogging" size="small">{{ isEn ? 'Log rotation' : '日志轮转 (防打满磁盘)' }}</el-checkbox>
              <el-checkbox v-model="cfg.enableResourceLimits" size="small">{{ isEn ? 'CPU / Memory limits' : 'CPU / 内存资源限制' }}</el-checkbox>
            </div>

            <div v-if="cfg.enableLogging || cfg.enableResourceLimits" class="grid grid-cols-2 gap-2 pt-1">
              <el-input v-if="cfg.enableLogging" v-model="cfg.logMaxSize" size="small">
                <template #prepend>{{ isEn ? 'Max Size' : '单日志' }}</template>
              </el-input>
              <el-input v-if="cfg.enableLogging" v-model="cfg.logMaxFile" size="small">
                <template #prepend>{{ isEn ? 'Max Files' : '保留份' }}</template>
              </el-input>
              <el-input v-if="cfg.enableResourceLimits" v-model="cfg.defaultCpuLimit" size="small">
                <template #prepend>CPU</template>
              </el-input>
              <el-input v-if="cfg.enableResourceLimits" v-model="cfg.defaultMemLimit" size="small">
                <template #prepend>{{ isEn ? 'Memory' : '内存' }}</template>
              </el-input>
            </div>
          </div>

          <!-- 内置服务卡片 -->
          <div class="space-y-2">
            <div class="font-semibold text-gray-700 dark:text-gray-200 px-1">
              {{ isEn ? `Built-in Services (${enabledBuiltinNames.length} enabled)` : `常用中间件与服务（已启用 ${enabledBuiltinNames.length} 项）` }}
            </div>

            <!-- Nginx -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.nginx.enabled"><strong>Nginx</strong> · {{ isEn ? 'Reverse Proxy / Static' : '反向代理 / 静态站点' }}</el-checkbox>
              <div v-if="cfg.services.nginx.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.nginx.image" size="small" class="col-span-2"><template #prepend>{{ isEn ? 'Image' : '镜像' }}</template></el-input>
                <el-input v-model="cfg.services.nginx.port" size="small"><template #prepend>HTTP</template></el-input>
                <el-input v-model="cfg.services.nginx.httpsPort" size="small"><template #prepend>HTTPS</template></el-input>
              </div>
            </div>

            <!-- Caddy -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.caddy.enabled"><strong>Caddy 2</strong> · {{ isEn ? 'Automatic HTTPS' : '自动申请 HTTPS 证书' }}</el-checkbox>
              <div v-if="cfg.services.caddy.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.caddy.port" size="small"><template #prepend>HTTP</template></el-input>
                <el-input v-model="cfg.services.caddy.httpsPort" size="small"><template #prepend>HTTPS</template></el-input>
              </div>
            </div>

            <!-- MySQL -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.mysql.enabled"><strong>MySQL</strong> · {{ isEn ? 'Relational DB' : '关系型数据库' }}</el-checkbox>
              <div v-if="cfg.services.mysql.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.mysql.image" size="small" class="col-span-2"><template #prepend>{{ isEn ? 'Image' : '镜像' }}</template></el-input>
                <el-input v-model="cfg.services.mysql.port" size="small"><template #prepend>{{ isEn ? 'Port' : '端口' }}</template></el-input>
                <el-input v-model="cfg.services.mysql.database" size="small"><template #prepend>{{ isEn ? 'DB' : '库名' }}</template></el-input>
                <el-input v-model="cfg.services.mysql.rootPassword" size="small" class="col-span-2"><template #prepend>{{ isEn ? 'Root Pass' : 'Root密码' }}</template></el-input>
              </div>
            </div>

            <!-- PostgreSQL -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.postgres.enabled"><strong>PostgreSQL</strong> · {{ isEn ? 'Relational DB' : '关系型数据库' }}</el-checkbox>
              <div v-if="cfg.services.postgres.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.postgres.image" size="small" class="col-span-2"><template #prepend>{{ isEn ? 'Image' : '镜像' }}</template></el-input>
                <el-input v-model="cfg.services.postgres.port" size="small"><template #prepend>{{ isEn ? 'Port' : '端口' }}</template></el-input>
                <el-input v-model="cfg.services.postgres.database" size="small"><template #prepend>{{ isEn ? 'DB' : '库名' }}</template></el-input>
                <el-input v-model="cfg.services.postgres.password" size="small" class="col-span-2"><template #prepend>{{ isEn ? 'Password' : '密码' }}</template></el-input>
              </div>
            </div>

            <!-- Redis -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.redis.enabled"><strong>Redis 7</strong> · {{ isEn ? 'Cache / Queue' : '内存缓存 / 队列' }}</el-checkbox>
              <div v-if="cfg.services.redis.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.redis.port" size="small"><template #prepend>{{ isEn ? 'Port' : '端口' }}</template></el-input>
                <el-input v-model="cfg.services.redis.password" size="small" :placeholder="isEn ? 'Empty = no auth' : '留空无密码'"><template #prepend>{{ isEn ? 'Password' : '密码' }}</template></el-input>
                <el-checkbox v-model="cfg.services.redis.appendOnly" size="small" class="col-span-2">{{ isEn ? 'Enable AOF Persistence' : '开启 AOF 持久化' }}</el-checkbox>
              </div>
            </div>

            <!-- MongoDB -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.mongo.enabled"><strong>MongoDB 7</strong> · {{ isEn ? 'Document DB' : '文档数据库' }}</el-checkbox>
              <div v-if="cfg.services.mongo.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.mongo.port" size="small"><template #prepend>{{ isEn ? 'Port' : '端口' }}</template></el-input>
                <el-input v-model="cfg.services.mongo.password" size="small"><template #prepend>{{ isEn ? 'Password' : '密码' }}</template></el-input>
              </div>
            </div>

            <!-- RabbitMQ -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.rabbitmq.enabled"><strong>RabbitMQ</strong> · {{ isEn ? 'Message Queue (with Web UI)' : '消息队列（含 Web 管理台）' }}</el-checkbox>
              <div v-if="cfg.services.rabbitmq.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.rabbitmq.port" size="small"><template #prepend>AMQP</template></el-input>
                <el-input v-model="cfg.services.rabbitmq.uiPort" size="small"><template #prepend>Web</template></el-input>
                <el-input v-model="cfg.services.rabbitmq.user" size="small"><template #prepend>{{ isEn ? 'User' : '用户' }}</template></el-input>
                <el-input v-model="cfg.services.rabbitmq.password" size="small"><template #prepend>{{ isEn ? 'Password' : '密码' }}</template></el-input>
              </div>
            </div>

            <!-- MinIO -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.minio.enabled"><strong>MinIO</strong> · {{ isEn ? 'S3 Object Storage' : 'S3 兼容对象存储' }}</el-checkbox>
              <div v-if="cfg.services.minio.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.minio.apiPort" size="small"><template #prepend>API</template></el-input>
                <el-input v-model="cfg.services.minio.consolePort" size="small"><template #prepend>{{ isEn ? 'Console' : '控制台' }}</template></el-input>
                <el-input v-model="cfg.services.minio.rootUser" size="small"><template #prepend>{{ isEn ? 'User' : '账号' }}</template></el-input>
                <el-input v-model="cfg.services.minio.rootPassword" size="small"><template #prepend>{{ isEn ? 'Password' : '密码' }}</template></el-input>
              </div>
            </div>

            <!-- Elasticsearch -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.elasticsearch.enabled"><strong>Elasticsearch 8</strong> · {{ isEn ? 'Search Engine' : '全文搜索引擎' }}</el-checkbox>
              <div v-if="cfg.services.elasticsearch.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.elasticsearch.port" size="small"><template #prepend>{{ isEn ? 'Port' : '端口' }}</template></el-input>
                <el-input v-model="cfg.services.elasticsearch.heapMem" size="small"><template #prepend>{{ isEn ? 'JVM Heap' : 'JVM堆' }}</template></el-input>
              </div>
            </div>

            <!-- Prometheus -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.prometheus.enabled"><strong>Prometheus</strong> · {{ isEn ? 'Metrics Monitoring' : '指标采集监控' }}</el-checkbox>
              <div v-if="cfg.services.prometheus.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.prometheus.port" size="small"><template #prepend>{{ isEn ? 'Port' : '端口' }}</template></el-input>
                <el-input v-model="cfg.services.prometheus.configPath" size="small"><template #prepend>{{ isEn ? 'Config' : '配置' }}</template></el-input>
              </div>
            </div>

            <!-- Grafana -->
            <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
              <el-checkbox v-model="cfg.services.grafana.enabled"><strong>Grafana</strong> · {{ isEn ? 'Dashboards' : '监控可视化面板' }}</el-checkbox>
              <div v-if="cfg.services.grafana.enabled" class="grid grid-cols-2 gap-2 pl-5">
                <el-input v-model="cfg.services.grafana.port" size="small"><template #prepend>{{ isEn ? 'Port' : '端口' }}</template></el-input>
                <el-input v-model="cfg.services.grafana.adminPassword" size="small"><template #prepend>{{ isEn ? 'Password' : '密码' }}</template></el-input>
              </div>
            </div>
          </div>

          <!-- 自定义服务区 -->
          <div v-if="customServices.length" class="space-y-2 pt-2">
            <div class="font-semibold text-blue-600 dark:text-blue-400 px-1">{{ isEn ? 'Custom Services' : '自定义业务服务' }}</div>
            <div
              v-for="cs in customServices"
              :key="cs.id"
              class="p-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 space-y-2"
            >
              <div class="flex items-center justify-between gap-2">
                <el-input v-model="cs.name" size="small" style="width: 150px"><template #prepend>{{ isEn ? 'Name' : '名称' }}</template></el-input>
                <el-button link type="danger" size="small" @click="removeCustomService(cs.id)">{{ isEn ? 'Delete' : '删除' }}</el-button>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <el-input v-model="cs.image" size="small" placeholder="node:20-alpine"><template #prepend>{{ isEn ? 'Image' : '镜像' }}</template></el-input>
                <el-input v-model="cs.buildContext" size="small" :placeholder="isEn ? 'e.g. ./server (overrides image)' : '如 ./server (优先于镜像)'"><template #prepend>Build</template></el-input>
              </div>
              <el-input v-model="cs.ports" type="textarea" :rows="2" size="small" :placeholder="isEn ? 'Port mappings, one per line, e.g. 8080:8080' : '端口映射，每行一条，如 8080:8080'" />
              <el-input v-model="cs.envs" type="textarea" :rows="2" size="small" :placeholder="isEn ? 'Environment variables, KEY=VALUE per line' : '环境变量，每行 KEY=VALUE'" />
              <el-input v-model="cs.volumes" type="textarea" :rows="2" size="small" :placeholder="isEn ? 'Volume mounts, one per line, e.g. ./app:/app' : '数据卷挂载，每行一条，如 ./app:/app'" />
              <el-input v-model="cs.command" size="small" :placeholder="isEn ? 'Optional command, e.g. npm run start' : '可选启动命令，如 npm run start'"><template #prepend>CMD</template></el-input>
              <div v-if="enabledBuiltinNames.length" class="flex flex-wrap items-center gap-1.5">
                <span class="text-gray-500">{{ isEn ? 'Depends on:' : '依赖 (depends_on)：' }}</span>
                <el-checkbox-group v-model="cs.dependsOn" size="small">
                  <el-checkbox v-for="bn in enabledBuiltinNames" :key="bn" :label="bn" />
                </el-checkbox-group>
              </div>
            </div>
          </div>
        </div>

        <!-- 右侧输出区 -->
        <div class="lg:col-span-7 flex flex-col gap-2">
          <el-tabs v-model="activeOutputTab">
            <el-tab-pane label="docker-compose.yml" name="compose">
              <div class="space-y-2">
                <div class="flex justify-end gap-2">
                  <el-button size="small" type="primary" @click="copy(yamlOutput)">{{ isEn ? 'Copy YAML' : '复制 YAML' }}</el-button>
                  <el-button size="small" @click="downloadSingle(yamlOutput, 'docker-compose.yml')">{{ isEn ? 'Download YAML' : '下载 YAML' }}</el-button>
                </div>
                <el-input :model-value="yamlOutput" type="textarea" :rows="28" readonly class="font-mono text-xs" />
              </div>
            </el-tab-pane>

            <el-tab-pane :label="isEn ? '.env File' : '.env 环境变量文件'" name="env">
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-xs text-gray-500">
                    {{ cfg.useEnvFile
                      ? (isEn ? 'Separate .env mode enabled; YAML references these variables.' : '已启用 .env 分离模式，YAML 中已自动引用以下变量')
                      : (isEn ? 'Tip: Check "Separate .env file" on the left to use ${VAR} in YAML.' : '提示：勾选左侧「分离 .env 变量文件」可在 YAML 中使用 ${VAR} 引用')
                    }}
                  </span>
                  <div class="flex gap-2">
                    <el-button size="small" type="primary" @click="copy(envFileOutput)">{{ isEn ? 'Copy .env' : '复制 .env' }}</el-button>
                    <el-button size="small" @click="downloadSingle(envFileOutput, '.env')">{{ isEn ? 'Download .env' : '下载 .env' }}</el-button>
                  </div>
                </div>
                <el-input :model-value="envFileOutput" type="textarea" :rows="20" readonly class="font-mono text-xs" />
              </div>
            </el-tab-pane>

            <el-tab-pane :label="isEn ? 'Quick Commands' : '常用运维命令'" name="commands">
              <div class="space-y-2">
                <div
                  v-for="item in quickCommands"
                  :key="item.cmd"
                  class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800 flex items-center justify-between gap-3"
                >
                  <div>
                    <div class="text-xs text-gray-500">{{ item.label }}</div>
                    <code class="text-sm font-mono text-gray-800 dark:text-gray-100">{{ item.cmd }}</code>
                  </div>
                  <el-button size="small" @click="copy(item.cmd)">{{ isEn ? 'Copy' : '复制' }}</el-button>
                </div>
              </div>
            </el-tab-pane>
          </el-tabs>
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn
          ? 'Production-ready Docker Compose v2 visual generator with 11 built-in services (Nginx, Caddy, MySQL, PostgreSQL, Redis, MongoDB, RabbitMQ, MinIO, Elasticsearch, Prometheus, Grafana), custom services, presets, registry mirrors, healthchecks, log rotation, resource limits, .env separation, and ZIP bundle export.'
          : '生产级 Docker Compose v2 可视化编排工具：内置 11 种常用服务（Nginx、Caddy、MySQL、PostgreSQL、Redis、MongoDB、RabbitMQ、MinIO、Elasticsearch、Prometheus、Grafana）及自定义业务服务，支持快捷场景模板、国内镜像加速源、健康检查 healthcheck、日志轮转、CPU/内存资源限制、.env 变量分离与一键打包 ZIP 下载。'
        }}
      </el-text>
    </ToolDetail>
  </div>
</template>
