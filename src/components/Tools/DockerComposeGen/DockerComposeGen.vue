<script setup lang="ts">
import { computed, reactive } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { copy } from '@/utils/string'

const info = reactive({
  title: 'Docker Compose 生成器',
})

const cfg = reactive({
  projectName: 'myapp',
  restartPolicy: 'unless-stopped',
  networkName: 'app-net',
  services: {
    nginx: { enabled: true, image: 'nginx:alpine', port: '80', httpsPort: '443' },
    mysql: { enabled: true, image: 'mysql:8.0', port: '3306', rootPassword: 'ChangeMe123!', database: 'app_db' },
    postgres: { enabled: false, image: 'postgres:16-alpine', port: '5432', user: 'postgres', password: 'ChangeMe123!', database: 'app_db' },
    redis: { enabled: true, image: 'redis:7-alpine', port: '6379', password: '' },
    mongo: { enabled: false, image: 'mongo:7', port: '27017', user: 'root', password: 'ChangeMe123!' },
  },
})

const yamlOutput = computed(() => {
  const lines: string[] = [`name: ${cfg.projectName || 'myapp'}`, '', 'services:']
  const volumes: string[] = []
  let hasAny = false

  if (cfg.services.nginx.enabled) {
    hasAny = true
    const s = cfg.services.nginx
    lines.push(
      '  nginx:',
      `    image: ${s.image}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.port}:80"`,
      ...(s.httpsPort ? [`      - "${s.httpsPort}:443"`] : []),
      '    volumes:',
      '      - ./nginx/conf.d:/etc/nginx/conf.d:ro',
      '      - ./dist:/usr/share/nginx/html:ro',
      '    networks:',
      `      - ${cfg.networkName}`,
      ''
    )
  }

  if (cfg.services.mysql.enabled) {
    hasAny = true
    const s = cfg.services.mysql
    volumes.push('mysql_data')
    lines.push(
      '  mysql:',
      `    image: ${s.image}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.port}:3306"`,
      '    environment:',
      `      MYSQL_ROOT_PASSWORD: "${s.rootPassword}"`,
      `      MYSQL_DATABASE: "${s.database}"`,
      '      TZ: Asia/Shanghai',
      '    volumes:',
      '      - mysql_data:/var/lib/mysql',
      '    networks:',
      `      - ${cfg.networkName}`,
      ''
    )
  }

  if (cfg.services.postgres.enabled) {
    hasAny = true
    const s = cfg.services.postgres
    volumes.push('postgres_data')
    lines.push(
      '  postgres:',
      `    image: ${s.image}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.port}:5432"`,
      '    environment:',
      `      POSTGRES_USER: "${s.user}"`,
      `      POSTGRES_PASSWORD: "${s.password}"`,
      `      POSTGRES_DB: "${s.database}"`,
      '      TZ: Asia/Shanghai',
      '    volumes:',
      '      - postgres_data:/var/lib/postgresql/data',
      '    networks:',
      `      - ${cfg.networkName}`,
      ''
    )
  }

  if (cfg.services.redis.enabled) {
    hasAny = true
    const s = cfg.services.redis
    volumes.push('redis_data')
    lines.push(
      '  redis:',
      `    image: ${s.image}`,
      `    restart: ${cfg.restartPolicy}`,
      ...(s.password ? [`    command: ["redis-server", "--appendonly", "yes", "--requirepass", "${s.password}"]`] : ['    command: ["redis-server", "--appendonly", "yes"]']),
      '    ports:',
      `      - "${s.port}:6379"`,
      '    volumes:',
      '      - redis_data:/data',
      '    networks:',
      `      - ${cfg.networkName}`,
      ''
    )
  }

  if (cfg.services.mongo.enabled) {
    hasAny = true
    const s = cfg.services.mongo
    volumes.push('mongo_data')
    lines.push(
      '  mongo:',
      `    image: ${s.image}`,
      `    restart: ${cfg.restartPolicy}`,
      '    ports:',
      `      - "${s.port}:27017"`,
      '    environment:',
      `      MONGO_INITDB_ROOT_USERNAME: "${s.user}"`,
      `      MONGO_INITDB_ROOT_PASSWORD: "${s.password}"`,
      '    volumes:',
      '      - mongo_data:/data/db',
      '    networks:',
      `      - ${cfg.networkName}`,
      ''
    )
  }

  if (!hasAny) return '# 请在左侧至少勾选一个服务'

  if (volumes.length) {
    lines.push('volumes:')
    volumes.forEach((v) => lines.push(`  ${v}:`))
    lines.push('')
  }

  lines.push('networks:', `  ${cfg.networkName}:`, '    driver: bridge')
  return lines.join('\n')
})

const downloadYaml = () => {
  const blob = new Blob([yamlOutput.value], { type: 'text/yaml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'docker-compose.yml'
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="info.title" />

    <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 space-y-4">
      <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <!-- 左侧配置 -->
        <div class="lg:col-span-2 space-y-3 text-xs">
          <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800 grid grid-cols-2 gap-2">
            <div>
              <div class="text-gray-500 mb-1">项目名称</div>
              <el-input v-model="cfg.projectName" size="small" />
            </div>
            <div>
              <div class="text-gray-500 mb-1">重启策略</div>
              <el-select v-model="cfg.restartPolicy" size="small">
                <el-option label="unless-stopped" value="unless-stopped" />
                <el-option label="always" value="always" />
                <el-option label="on-failure" value="on-failure" />
                <el-option label="no" value="no" />
              </el-select>
            </div>
          </div>

          <!-- 服务开关卡片 -->
          <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
            <el-checkbox v-model="cfg.services.nginx.enabled"><strong>Nginx</strong>（反向代理/静态站点）</el-checkbox>
            <div v-if="cfg.services.nginx.enabled" class="grid grid-cols-2 gap-2 pl-5">
              <el-input v-model="cfg.services.nginx.port" size="small"><template #prepend>HTTP</template></el-input>
              <el-input v-model="cfg.services.nginx.httpsPort" size="small"><template #prepend>HTTPS</template></el-input>
            </div>
          </div>

          <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
            <el-checkbox v-model="cfg.services.mysql.enabled"><strong>MySQL 8.0</strong>（关系型数据库）</el-checkbox>
            <div v-if="cfg.services.mysql.enabled" class="grid grid-cols-2 gap-2 pl-5">
              <el-input v-model="cfg.services.mysql.port" size="small"><template #prepend>端口</template></el-input>
              <el-input v-model="cfg.services.mysql.database" size="small"><template #prepend>库名</template></el-input>
              <el-input v-model="cfg.services.mysql.rootPassword" size="small" class="col-span-2"><template #prepend>密码</template></el-input>
            </div>
          </div>

          <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
            <el-checkbox v-model="cfg.services.postgres.enabled"><strong>PostgreSQL 16</strong>（关系型数据库）</el-checkbox>
            <div v-if="cfg.services.postgres.enabled" class="grid grid-cols-2 gap-2 pl-5">
              <el-input v-model="cfg.services.postgres.port" size="small"><template #prepend>端口</template></el-input>
              <el-input v-model="cfg.services.postgres.database" size="small"><template #prepend>库名</template></el-input>
              <el-input v-model="cfg.services.postgres.password" size="small" class="col-span-2"><template #prepend>密码</template></el-input>
            </div>
          </div>

          <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
            <el-checkbox v-model="cfg.services.redis.enabled"><strong>Redis 7</strong>（缓存与消息队列）</el-checkbox>
            <div v-if="cfg.services.redis.enabled" class="grid grid-cols-2 gap-2 pl-5">
              <el-input v-model="cfg.services.redis.port" size="small"><template #prepend>端口</template></el-input>
              <el-input v-model="cfg.services.redis.password" size="small" placeholder="可选"><template #prepend>密码</template></el-input>
            </div>
          </div>

          <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 space-y-2">
            <el-checkbox v-model="cfg.services.mongo.enabled"><strong>MongoDB 7</strong>（文档数据库）</el-checkbox>
            <div v-if="cfg.services.mongo.enabled" class="grid grid-cols-2 gap-2 pl-5">
              <el-input v-model="cfg.services.mongo.port" size="small"><template #prepend>端口</template></el-input>
              <el-input v-model="cfg.services.mongo.password" size="small"><template #prepend>密码</template></el-input>
            </div>
          </div>
        </div>

        <!-- 右侧输出 -->
        <div class="lg:col-span-3 flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-gray-700 dark:text-gray-200">docker-compose.yml</span>
            <div class="flex gap-2">
              <el-button size="small" type="primary" @click="copy(yamlOutput)">复制 YAML</el-button>
              <el-button size="small" @click="downloadYaml">下载文件</el-button>
            </div>
          </div>
          <el-input :model-value="yamlOutput" type="textarea" :rows="24" readonly class="font-mono text-xs" />
        </div>
      </div>
    </div>

    <ToolDetail title="功能说明">
      <el-text>
        可视化勾选 Nginx、MySQL、PostgreSQL、Redis、MongoDB 等常见服务，自定义端口、密码、数据卷与重启策略，一键生成符合 Docker Compose v2 规范的 docker-compose.yml 文件。
      </el-text>
    </ToolDetail>
  </div>
</template>
