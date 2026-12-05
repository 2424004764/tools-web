<script setup lang="ts">
import { computed, reactive } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const cfg = reactive({
  mode: 'proxy' as 'proxy' | 'spa' | 'hybrid',
  domain: 'example.com www.example.com',
  rootDir: '/var/www/html/dist',
  proxyPass: 'http://127.0.0.1:3000',
  apiPrefix: '/api/',
  enableHttps: true,
  sslCert: '/etc/nginx/ssl/fullchain.pem',
  sslKey: '/etc/nginx/ssl/privkey.pem',
  enableHttp2: true,
  enableGzip: true,
  enableWs: true,
  enableCors: false,
  enableStaticCache: true,
  maxBodySize: '20M',
})

const nginxConfig = computed(() => {
  const lines: string[] = []
  const domains = cfg.domain.trim() || 'example.com'

  if (cfg.enableHttps) {
    lines.push(
      'server {',
      '    listen 80;',
      '    listen [::]:80;',
      `    server_name ${domains};`,
      '    return 301 https://$host$request_uri;',
      '}',
      ''
    )
  }

  lines.push('server {')
  if (cfg.enableHttps) {
    const h2 = cfg.enableHttp2 ? ' http2' : ''
    lines.push(
      `    listen 443 ssl${h2};`,
      `    listen [::]:443 ssl${h2};`,
      `    server_name ${domains};`,
      '',
      `    ssl_certificate     ${cfg.sslCert};`,
      `    ssl_certificate_key ${cfg.sslKey};`,
      '    ssl_protocols       TLSv1.2 TLSv1.3;',
      '    ssl_ciphers         HIGH:!aNULL:!MD5;',
      '    ssl_session_cache   shared:SSL:10m;'
    )
  } else {
    lines.push(
      '    listen 80;',
      '    listen [::]:80;',
      `    server_name ${domains};`
    )
  }

  lines.push('', `    client_max_body_size ${cfg.maxBodySize || '20M'};`)

  if (cfg.enableGzip) {
    lines.push(
      '',
      '    # Gzip 压缩',
      '    gzip on;',
      '    gzip_min_length 1k;',
      '    gzip_comp_level 5;',
      '    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;'
    )
  }

  const proxyBlock = (locationPath: string) => {
    const b: string[] = [
      '',
      `    location ${locationPath} {`,
      `        proxy_pass ${cfg.proxyPass};`,
      '        proxy_set_header Host $host;',
      '        proxy_set_header X-Real-IP $remote_addr;',
      '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
      '        proxy_set_header X-Forwarded-Proto $scheme;',
    ]
    if (cfg.enableWs) {
      b.push(
        '        proxy_http_version 1.1;',
        '        proxy_set_header Upgrade $http_upgrade;',
        '        proxy_set_header Connection "upgrade";'
      )
    }
    if (cfg.enableCors) {
      b.push(
        '        add_header Access-Control-Allow-Origin * always;',
        '        add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS" always;',
        '        add_header Access-Control-Allow-Headers "Authorization, Content-Type" always;',
        '        if ($request_method = OPTIONS) { return 204; }'
      )
    }
    b.push('    }')
    return b
  }

  if (cfg.mode === 'proxy') {
    lines.push(...proxyBlock('/'))
  } else {
    lines.push(
      '',
      `    root ${cfg.rootDir};`,
      '    index index.html;',
      '',
      '    location / {',
      '        try_files $uri $uri/ /index.html;',
      '    }'
    )
    if (cfg.enableStaticCache) {
      lines.push(
        '',
        '    location ~* \\.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?)$ {',
        '        expires 30d;',
        '        add_header Cache-Control "public, immutable";',
        '    }'
      )
    }
    if (cfg.mode === 'hybrid') {
      lines.push(...proxyBlock(cfg.apiPrefix || '/api/'))
    }
  }

  lines.push('}')
  return lines.join('\n')
})

const downloadConf = () => {
  const blob = new Blob([nginxConfig.value], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'site.conf'
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Nginx Config Generator' : 'Nginx 配置生成器'" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <!-- 左侧表单 -->
        <div class="lg:col-span-2 p-4 rounded-xl bg-gray-50 dark:bg-slate-800 space-y-3 text-sm">
          <div>
            <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'Deployment Mode' : '部署模式' }}</div>
            <el-radio-group v-model="cfg.mode" size="small">
              <el-radio-button label="proxy">{{ isEn ? 'Reverse Proxy' : '纯反向代理' }}</el-radio-button>
              <el-radio-button label="spa">{{ isEn ? 'Frontend SPA' : '前端 SPA' }}</el-radio-button>
              <el-radio-button label="hybrid">{{ isEn ? 'SPA + API Proxy' : '前端 + API 反代' }}</el-radio-button>
            </el-radio-group>
          </div>

          <div>
            <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'Domain (server_name)' : '域名 (server_name)' }}</div>
            <el-input v-model="cfg.domain" size="small" />
          </div>

          <div v-if="cfg.mode !== 'proxy'">
            <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'Static Root Directory (root)' : '静态文件根目录 (root)' }}</div>
            <el-input v-model="cfg.rootDir" size="small" />
          </div>

          <div v-if="cfg.mode !== 'spa'">
            <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'Upstream Backend (proxy_pass)' : '上游后端地址 (proxy_pass)' }}</div>
            <el-input v-model="cfg.proxyPass" size="small" />
          </div>

          <div v-if="cfg.mode === 'hybrid'">
            <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'API Proxy Prefix' : 'API 代理前缀' }}</div>
            <el-input v-model="cfg.apiPrefix" size="small" />
          </div>

          <div>
            <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'Max Body Size (client_max_body_size)' : '最大上传体积 (client_max_body_size)' }}</div>
            <el-input v-model="cfg.maxBodySize" size="small" style="width: 140px" />
          </div>

          <div class="grid grid-cols-2 gap-2 pt-1">
            <el-checkbox v-model="cfg.enableHttps" size="small">{{ isEn ? 'HTTPS + HTTP Redirect' : 'HTTPS + 80 跳转' }}</el-checkbox>
            <el-checkbox v-model="cfg.enableHttp2" :disabled="!cfg.enableHttps" size="small">{{ isEn ? 'Enable HTTP/2' : '启用 HTTP/2' }}</el-checkbox>
            <el-checkbox v-model="cfg.enableGzip" size="small">{{ isEn ? 'Enable Gzip' : '开启 Gzip 压缩' }}</el-checkbox>
            <el-checkbox v-model="cfg.enableWs" :disabled="cfg.mode === 'spa'" size="small">{{ isEn ? 'WebSocket Support' : 'WebSocket 支持' }}</el-checkbox>
            <el-checkbox v-model="cfg.enableCors" :disabled="cfg.mode === 'spa'" size="small">{{ isEn ? 'Enable CORS' : '允许跨域 CORS' }}</el-checkbox>
            <el-checkbox v-model="cfg.enableStaticCache" :disabled="cfg.mode === 'proxy'" size="small">{{ isEn ? '30-Day Static Cache' : '静态资源 30 天缓存' }}</el-checkbox>
          </div>

          <template v-if="cfg.enableHttps">
            <div>
              <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'SSL Certificate Path' : 'SSL 证书路径' }}</div>
              <el-input v-model="cfg.sslCert" size="small" />
            </div>
            <div>
              <div class="text-xs text-gray-500 mb-1">{{ isEn ? 'SSL Private Key Path' : 'SSL 私钥路径' }}</div>
              <el-input v-model="cfg.sslKey" size="small" />
            </div>
          </template>
        </div>

        <!-- 右侧配置代码 -->
        <div class="lg:col-span-3 flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">{{ isEn ? 'Generated nginx.conf' : '生成的 nginx.conf' }}</span>
            <div class="flex gap-2">
              <el-button size="small" type="primary" @click="copy(nginxConfig)">{{ isEn ? 'Copy Config' : '复制配置' }}</el-button>
              <el-button size="small" @click="downloadConf">{{ isEn ? 'Download site.conf' : '下载 site.conf' }}</el-button>
            </div>
          </div>
          <el-input
            :model-value="nginxConfig"
            type="textarea"
            :rows="22"
            readonly
            class="font-mono text-xs"
          />
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Features' : '功能说明'">
      <el-text>
        {{ isEn ? 'Visually generate production-ready Nginx site configurations supporting reverse proxy, Vue/React SPA static hosting, and hybrid SPA + API proxy modes, with one-click toggles for HTTPS redirect, HTTP/2, Gzip, WebSocket, CORS, and static asset caching.' : '可视化生成生产可用的 Nginx 站点配置，支持反向代理、Vue/React SPA 静态托管与前后端混合代理三种模式，一键开关 HTTPS 强制跳转、HTTP/2、Gzip、WebSocket、CORS 跨域与静态资源缓存。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>
