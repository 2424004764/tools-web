<script setup lang="ts">
import { reactive, ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import functionsRequest from '@/utils/functionsRequest'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import Refresh from '~icons/ep/refresh'
import EditPen from '~icons/ep/editPen'
import Delete from '~icons/ep/delete'
import User from '~icons/ep/user'
import ChatLineRound from '~icons/ep/chatLineRound'
import { useUserStore } from '@/store/modules/user'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

interface Trajectory {
  id: string
  uid: string
  content: string
  mood: string
  createTime: string
}

interface Pagination {
  total: number
  page: number
  pageSize: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

const router = useRouter()
const userStore = useUserStore()

const info = reactive({ title: '人生轨迹' })

const items = ref<Trajectory[]>([])
const pagination = ref<Pagination>({
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 0,
  hasNext: false,
  hasPrev: false,
})

const loading = ref(false)
const sending = ref(false)
const showCompose = ref(false)

// 仅保留文字 + 单个 emoji，避免引入富文本带来的存储/展示复杂度
const MOOD_OPTIONS = ['🌱', '🌸', '☀️', '🌧️', '🌈', '🔥', '🌙', '⭐', '🍀', '☕', '📚', '🎵']

const form = reactive({
  content: '',
  mood: '🌱',
})

// 已登录用户可发布、编辑、删除自己的轨迹
const isLoggedIn = computed(() => userStore.getLoginStatus)
const myUid = computed(() => userStore.getUserInfo?.uid || '')
const editingId = ref<string | null>(null)
const isEditing = computed(() => editingId.value !== null)

const goToLogin = () => {
  router.push(`/login?redirect=${encodeURIComponent('/life-trajectory/')}`)
}

// 请求代际：分页器连点时仅最新一次响应可写回，防止旧页数据覆盖新页
let fetchSeq = 0

const fetchList = async (page = 1) => {
  const seq = ++fetchSeq
  loading.value = true
  try {
    const res = await functionsRequest.get('/api/life-trajectories', {
      params: { page, pageSize: pagination.value.pageSize },
    })
    if (seq !== fetchSeq) return
    if (res.status === 200) {
      const data = res.data || {}
      items.value = data.data || []
      if (data.pagination) pagination.value = data.pagination
    }
  } catch (err) {
    // 401 在响应拦截器里已经处理，这里只静默
  } finally {
    if (seq === fetchSeq) loading.value = false
  }
}

const refresh = () => fetchList(pagination.value.page)

const openCompose = () => {
  if (!isLoggedIn.value) {
    goToLogin()
    return
  }
  editingId.value = null
  form.content = ''
  form.mood = '🌱'
  showCompose.value = true
}

const openEdit = (item: Trajectory) => {
  if (!isMine(item)) return
  editingId.value = item.id
  form.content = item.content
  form.mood = MOOD_OPTIONS.includes(item.mood) ? item.mood : '🌱'
  showCompose.value = true
}

const resetForm = () => {
  editingId.value = null
  form.content = ''
  form.mood = '🌱'
}

const submit = async () => {
  const content = form.content.trim()
  if (!content) {
    ElMessage.warning(isEn.value ? 'Please write something...' : '请写下点什么～')
    return
  }
  if (content.length > 500) {
    ElMessage.warning(isEn.value ? 'Content must be 500 characters or fewer' : '内容最多 500 字')
    return
  }
  sending.value = true
  const targetId = editingId.value
  try {
    const payload = {
      content,
      mood: form.mood,
    }
    const res = targetId
      ? await functionsRequest.put(`/api/life-trajectories/${targetId}`, payload)
      : await functionsRequest.post('/api/life-trajectories', payload)
    if (res.status === (targetId ? 200 : 201)) {
      ElMessage.success(targetId ? (isEn.value ? 'Updated' : '已更新') : (isEn.value ? 'Moment saved ✨' : '已记下这一刻 ✨'))
      showCompose.value = false
      resetForm()
      await fetchList(targetId ? pagination.value.page : 1)
    }
  } catch (err) {
    // 401 等错误由拦截器统一处理
  } finally {
    sending.value = false
  }
}

const confirmDelete = async (item: Trajectory) => {
  try {
    await ElMessageBox.confirm(
      isEn.value ? 'Delete this entry?' : '确定要删除这条轨迹吗？',
      isEn.value ? 'Delete Entry' : '删除轨迹',
      {
        confirmButtonText: isEn.value ? 'Delete' : '删除',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
        type: 'warning',
      }
    )
  } catch {
    return // 取消
  }
  try {
    const res = await functionsRequest.delete(`/api/life-trajectories/${item.id}`)
    if (res.status === 200) {
      ElMessage.success(isEn.value ? 'Deleted' : '已删除')
      // 当前页空了且不是第一页 → 回退到上一页
      if (items.value.length === 1 && pagination.value.page > 1) {
        await fetchList(pagination.value.page - 1)
      } else {
        await fetchList(pagination.value.page)
      }
    }
  } catch (err) {
    /* ignore */
  }
}

const formatTime = (iso: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  // 非法日期字符串兜底：直接原样返回，避免界面出现 "Invalid Date"
  if (Number.isNaN(d.getTime())) return iso
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  // 1 分钟内：刚刚
  if (diff < 60_000) return isEn.value ? 'Just now' : '刚刚'
  const loc = isEn.value ? 'en-US' : 'zh-CN'
  // 同一天：HH:MM
  if (d.toDateString() === now.toDateString()) {
    return `${isEn.value ? 'Today' : '今天'} ${d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })}`
  }
  // 昨天：昨天 HH:MM
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (d.toDateString() === yesterday.toDateString()) {
    return `${isEn.value ? 'Yesterday' : '昨天'} ${d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })}`
  }
  // 本年内：MM-DD
  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString(loc, { month: '2-digit', day: '2-digit' })
  }
  // 跨年：YYYY-MM-DD
  return d.toLocaleDateString(loc)
}

const isMine = (item: Trajectory) => isLoggedIn.value && item.uid === myUid.value

// 字符计数
const charCount = computed(() => form.content.length)

onMounted(() => {
  userStore.initUserState()
  // 轨迹是私密数据：未登录不请求列表（避免触发 401 跳转），直接展示登录引导
  if (isLoggedIn.value) fetchList(1)
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Life Trajectory' : info.title"></DetailHeader>

    <div class="lx-container">
      <!-- 顶部栏 -->
      <div class="lx-header">
        <div class="lx-header-left">
          <div class="lx-icon">
            <el-icon><ChatLineRound /></el-icon>
          </div>
          <div>
            <h3 class="lx-title">{{ isEn ? 'My Life Trajectory' : '我的人生轨迹' }}</h3>
            <p class="lx-subtitle">{{ isEn ? `Private · ${pagination.total} entries` : `仅自己可见 · 共 ${pagination.total} 条记录` }}</p>
          </div>
        </div>
        <div class="lx-header-actions">
          <el-button class="lx-btn-refresh" :icon="Refresh" circle @click="refresh" :loading="loading" />
          <el-button
            v-if="!isLoggedIn"
            class="lx-btn-login"
            :icon="User"
            plain
            @click="goToLogin"
          >
            {{ isEn ? 'Sign In' : '登录' }}
          </el-button>
          <el-button class="lx-btn-post" type="primary" :icon="EditPen" @click="openCompose">
            {{ isEn ? 'New Entry' : '记一笔' }}
          </el-button>
        </div>
      </div>

      <!-- 轨迹流 -->
      <div v-loading="loading" class="lx-feed">
        <div v-if="items.length === 0 && !loading" class="lx-empty">
          <el-icon class="lx-empty-icon"><ChatLineRound /></el-icon>
          <h3 class="lx-empty-title">{{ isLoggedIn ? (isEn ? 'No entries yet' : '还没有任何轨迹') : (isEn ? 'Private Journal' : '轨迹仅自己可见') }}</h3>
          <p class="lx-empty-desc">{{ isLoggedIn ? (isEn ? 'Write down your first moment' : '写下人生的第一笔吧') : (isEn ? 'Sign in to view and record your private moments' : '登录后才能查看和记录自己的轨迹') }}</p>
          <el-button v-if="!isLoggedIn" type="primary" @click="goToLogin">
            {{ isEn ? 'Sign In Now' : '立即登录' }}
          </el-button>
          <el-button v-else type="primary" :icon="EditPen" @click="openCompose">
            {{ isEn ? 'New Entry' : '记一笔' }}
          </el-button>
        </div>

        <!-- 时间线外层容器：负责画竖线 + 节点圆 -->
        <ul v-else class="lx-timeline">
          <li
            v-for="item in items"
            :key="item.id"
            class="lx-timeline-item fade-in"
          >
            <!-- 左侧时间线轴 -->
            <div class="lx-axis">
              <div class="lx-axis-dot">{{ item.mood || '🌱' }}</div>
            </div>
            <!-- 右侧卡片 -->
            <div class="lx-card">
              <p class="lx-card-content">{{ item.content }}</p>
              <div class="lx-card-foot">
                <span class="lx-card-time">{{ formatTime(item.createTime) }}</span>
                <div v-if="isMine(item)" class="lx-card-actions">
                  <el-button
                    class="lx-card-edit"
                    size="small"
                    :icon="EditPen"
                    plain
                    circle
                    @click="openEdit(item)"
                  />
                  <el-button
                    class="lx-card-delete"
                    size="small"
                    type="danger"
                    :icon="Delete"
                    plain
                    circle
                    @click="confirmDelete(item)"
                  />
                </div>
              </div>
            </div>
          </li>
        </ul>
      </div>

      <!-- 分页 -->
      <div v-if="pagination.total > pagination.pageSize" class="lx-pager">
        <el-pagination
          v-model:current-page="pagination.page"
          :page-size="pagination.pageSize"
          :total="pagination.total"
          layout="prev, pager, next"
          background
          @current-change="(p: number) => fetchList(p)"
        />
      </div>

    </div>

    <!-- 发布弹窗 -->
    <el-dialog
      v-model="showCompose"
      :title="isEditing ? (isEn ? 'Edit Entry' : '编辑轨迹') : (isEn ? 'New Entry' : '记一笔')"
      width="92%"
      max-width="520px"
      :close-on-click-modal="false"
      destroy-on-close
    >
      <div class="space-y-4">
        <div>
          <label class="lx-form-label">{{ isEn ? 'Mood' : '当下心情' }}</label>
          <div class="lx-mood-picker">
            <button
              v-for="m in MOOD_OPTIONS"
              :key="m"
              type="button"
              class="lx-mood-btn"
              :class="{ selected: form.mood === m }"
              @click="form.mood = m"
            >
              {{ m }}
            </button>
          </div>
        </div>
        <div>
          <label class="lx-form-label">{{ isEn ? 'This Moment' : '这一刻' }}</label>
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="5"
            :placeholder="isEn ? 'Record your thoughts, mood, or little joys...' : '记录此刻的想法、心情或小确幸…'"
            maxlength="500"
            show-word-limit
          />
        </div>
        <p class="lx-form-tip">{{ isEn ? '⚠️ Plain text and emoji only (no images, links, or HTML)' : '⚠️ 只能发布文字和表情，不支持图片/链接/HTML' }}</p>
      </div>
      <template #footer>
        <el-button @click="showCompose = false; resetForm()">{{ isEn ? 'Cancel' : '取消' }}</el-button>
        <el-button
          type="primary"
          :loading="sending"
          :disabled="!form.content.trim() || sending || charCount > 500"
          @click="submit"
        >
          {{ isEditing ? (isEn ? 'Save' : '保存') : (isEn ? 'Post' : '发布') }}
        </el-button>
      </template>
    </el-dialog>

    <!-- SEO 描述 -->
    <ToolDetail :title="isEn ? 'About Life Trajectory' : '关于人生轨迹'">
      <el-text v-if="isEn">
        Life Trajectory is a lightweight private journal: sign in to record moments with a short note and a mood emoji on a personal timeline, visible only to you and synced across devices.
      </el-text>
      <el-text v-else>
        人生轨迹是一个轻量的「私密生活记录」工具：登录后用一句文字 + 一个表情记录当下，轨迹仅自己可见，是一本只属于你的随身记事本。
        <br /><br />
        <strong>有什么用：</strong>
        <br />1. <strong>记录生活</strong>：心情、感悟、小确幸，一句话 + 一个 emoji 就是一条足迹
        <br />2. <strong>私密树洞</strong>：不想发朋友圈的心里话，写在这里只有自己能看到
        <br />3. <strong>时间线回顾</strong>：所有轨迹按时间倒序连成一条线，随时翻看走过的日子
        <br />4. <strong>跨设备同步</strong>：手机、电脑登录同一账号，记录随身携带不丢失
        <br /><br />
        <strong>怎么用：</strong>
        <br />1. 登录后点击右上角「记一笔」（未登录会先跳转登录页）
        <br />2. 选一个代表当下心情的表情（12 选 1）
        <br />3. 写下这一刻的想法（最多 500 字），点击发布
        <br />4. 新轨迹会出现在时间线最上方；卡片右下角可以编辑或删除（电脑上鼠标悬停卡片时显示按钮）
        <br />5. 想翻看以前的记录？用列表底部分页往前翻即可
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
/* 容器：渐变 + 毛玻璃 + 圆角 */
.lx-container {
  background: linear-gradient(135deg, #f6d365 0%, #fda085 100%);
  border-radius: 24px;
  padding: 28px;
  position: relative;
  overflow: hidden;
  min-height: 400px;
}

.lx-container::before {
  content: '';
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(20px);
  border-radius: 24px;
  z-index: 0;
}

.lx-container > * {
  position: relative;
  z-index: 1;
}

/* 顶部栏 */
.lx-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(20px);
  padding: 20px 24px;
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.lx-header-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.lx-icon {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: linear-gradient(135deg, #f6d365, #fda085);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  box-shadow: 0 6px 18px rgba(253, 160, 133, 0.4);
}

.lx-icon .el-icon {
  font-size: 24px;
}

.lx-title {
  font-size: 22px;
  font-weight: 700;
  margin: 0;
  background: linear-gradient(135deg, #f6d365, #fda085);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.lx-subtitle {
  font-size: 13px;
  color: #718096;
  margin: 4px 0 0 0;
}

.lx-header-actions {
  display: flex;
  gap: 10px;
  align-items: center;
}

.lx-btn-refresh,
.lx-btn-login,
.lx-btn-post {
  transition: all 0.25s ease;
}

.lx-btn-refresh:hover,
.lx-btn-login:hover {
  transform: translateY(-2px);
}

.lx-btn-post {
  background: linear-gradient(135deg, #f6d365, #fda085);
  border: none;
  padding: 10px 22px;
  font-weight: 600;
}

.lx-btn-post:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(253, 160, 133, 0.45);
}

/* 列表 */
.lx-feed {
  display: flex;
  flex-direction: column;
}

/* 空状态 */
.lx-empty {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 20px;
  padding: 60px 20px;
  text-align: center;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
}

.lx-empty-icon {
  font-size: 56px;
  color: #fda085;
  margin-bottom: 16px;
}

.lx-empty-title {
  font-size: 20px;
  font-weight: 600;
  margin: 0 0 8px 0;
  color: #2d3748;
}

.lx-empty-desc {
  font-size: 14px;
  color: #718096;
  margin: 0 0 24px 0;
}

/* ===== 时间线 ===== */
.lx-timeline {
  list-style: none;
  padding: 0;
  margin: 0;
}

.lx-timeline-item {
  display: flex;
  gap: 14px;
  position: relative;
}

/* 左侧轴 */
.lx-axis {
  position: relative;
  flex-shrink: 0;
  width: 36px;
  display: flex;
  justify-content: center;
  /* 节点圆 + 上下两段虚线 */
}

/* 节点圆：emoji + 白底圆 + 渐变描边 */
.lx-axis-dot {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #fff;
  border: 2px solid #fda085;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  line-height: 1;
  box-shadow: 0 2px 8px rgba(253, 160, 133, 0.35);
  z-index: 1;
  transition: transform 0.2s ease;
}

.lx-timeline-item:hover .lx-axis-dot {
  transform: scale(1.1);
}

/* 上下虚线：仅在节点内上下两半画线，最后一项/首项的相应半边不画 */
.lx-axis::before,
.lx-axis::after {
  content: '';
  position: absolute;
  left: 50%;
  width: 2px;
  transform: translateX(-50%);
  background: repeating-linear-gradient(
    to bottom,
    #f6d365 0,
    #f6d365 6px,
    transparent 6px,
    transparent 12px
  );
}

/* 上半段线（在节点顶部之上） */
.lx-axis::before {
  top: 0;
  height: calc(50% - 20px);
}

/* 下半段线（在节点底部之下） */
.lx-axis::after {
  bottom: 0;
  height: calc(50% - 20px);
}

/* 第一个节点：不画上半段（避免线穿出列表顶部） */
.lx-timeline-item:first-child .lx-axis::before {
  display: none;
}

/* 最后一个节点：不画下半段（避免线穿出列表底部） */
.lx-timeline-item:last-child .lx-axis::after {
  display: none;
}

/* ===== 卡片 ===== */
.lx-card {
  flex: 1;
  min-width: 0;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(20px);
  border-radius: 18px;
  padding: 16px 20px;
  margin-bottom: 18px;
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.07);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  position: relative;
}

.lx-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(90deg, #f6d365, #fda085);
  border-radius: 18px 18px 0 0;
  opacity: 0.7;
}

/* 卡片左侧冒出的小三角箭头，对应节点 */
.lx-card::after {
  content: '';
  position: absolute;
  left: -8px;
  top: 14px;
  width: 0;
  height: 0;
  border-top: 8px solid transparent;
  border-bottom: 8px solid transparent;
  border-right: 8px solid rgba(255, 255, 255, 0.96);
}

.lx-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.1);
}

.lx-card-content {
  font-size: 15px;
  line-height: 1.7;
  color: #2d3748;
  margin: 0 0 10px 0;
  word-break: break-word;
  white-space: pre-wrap;
}

.lx-card-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid rgba(0, 0, 0, 0.05);
  padding-top: 8px;
}

.lx-card-time {
  font-size: 12px;
  color: #a0aec0;
}

.lx-card-actions {
  display: flex;
  gap: 6px;
}

.lx-card-edit,
.lx-card-delete {
  width: 28px;
  height: 28px;
  opacity: 0;
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.lx-card:hover .lx-card-edit,
.lx-card:hover .lx-card-delete {
  opacity: 1;
}

.lx-card-edit:hover,
.lx-card-delete:hover {
  transform: scale(1.1);
}

.lx-card-delete {
  color: #e53e3e;
}

/* 淡入动画 */
@keyframes fade-in-anim {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.fade-in {
  animation: fade-in-anim 0.45s ease-out both;
}

/* 分页 */
.lx-pager {
  margin-top: 24px;
  display: flex;
  justify-content: center;
}

:deep(.lx-pager .el-pager li) {
  background: rgba(255, 255, 255, 0.85);
  border-radius: 10px;
  margin: 0 3px;
  border: none;
  color: #b7791f;
}

:deep(.lx-pager .el-pager li.is-active) {
  background: linear-gradient(135deg, #f6d365, #fda085);
  color: white;
}

:deep(.lx-pager .btn-prev),
:deep(.lx-pager .btn-next) {
  background: rgba(255, 255, 255, 0.85);
  border-radius: 10px;
  border: none;
  color: #b7791f;
}

/* 顶部未登录提示 */
.lx-tip {
  margin-top: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 16px;
  background: rgba(255, 255, 255, 0.85);
  border-radius: 14px;
  font-size: 13px;
  color: #b7791f;
}

/* 弹窗表单 */
.lx-form-label {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: #2d3748;
  margin-bottom: 8px;
}

.lx-mood-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lx-mood-btn {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  border: 2px solid transparent;
  background: #f7fafc;
  font-size: 22px;
  cursor: pointer;
  transition: all 0.15s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.lx-mood-btn:hover {
  background: #fff5e6;
  transform: scale(1.08);
}

.lx-mood-btn.selected {
  border-color: #fda085;
  background: #fff5e6;
  transform: scale(1.05);
}

.lx-form-tip {
  font-size: 12px;
  color: #a0aec0;
  margin: 0;
}

/* 移动端 */
@media (max-width: 640px) {
  .lx-container {
    padding: 16px;
  }
  .lx-header {
    flex-direction: column;
    align-items: stretch;
    padding: 16px;
  }
  .lx-header-left {
    justify-content: center;
  }
  .lx-header-actions {
    justify-content: center;
  }
  .lx-icon {
    width: 44px;
    height: 44px;
    font-size: 20px;
  }
  .lx-title {
    font-size: 18px;
  }
  .lx-card {
    padding: 12px 14px;
    margin-bottom: 14px;
  }
  .lx-card-content {
    font-size: 14px;
  }
  /* 移动端左侧轴更紧凑 */
  .lx-axis,
  .lx-axis-dot {
    width: 30px;
    height: 30px;
  }
  .lx-axis-dot {
    font-size: 15px;
  }
  .lx-timeline-item {
    gap: 10px;
  }
  .lx-card::after {
    left: -6px;
    border-top: 6px solid transparent;
    border-bottom: 6px solid transparent;
    border-right: 6px solid rgba(255, 255, 255, 0.96);
    top: 12px;
  }
  /* 移动端始终显示删除按钮（避免 hover 不生效） */
  .lx-card-delete {
    opacity: 1;
  }
}
</style>
