<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick, reactive } from 'vue'
import { useRouter } from 'vue-router'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import Connection from '~icons/ep/connection'
import Key from '~icons/ep/key'
import Upload from '~icons/ep/upload'
import Plus from '~icons/ep/plus'
import Delete from '~icons/ep/delete'
import Remove from '~icons/ep/remove'
import DocumentCopy from '~icons/ep/documentCopy'
import Edit from '~icons/ep/edit'
import Document from '~icons/ep/document'
import VideoPlay from '~icons/ep/videoPlay'
import Close from '~icons/ep/close'
import Refresh from '~icons/ep/refresh'
import Headset from '~icons/ep/headset'
import Files from '~icons/ep/files'
import { useUserStore } from '@/store/modules/user'
import {
  requestUploadUrl,
  createSong,
  listMySongs,
  deleteSong,
  updateSong,
  listMyPlaylists,
  createPlaylist,
  getPlaylist,
  updatePlaylist,
  deletePlaylist,
  xhrPutToR2,
  postMySongPlay,
} from '@/api/music-playlist'
import {
  getStorageQuota,
  releaseStorageReservation,
  formatStorageBytes,
  type StorageQuotaInfo,
} from '@/api/storageQuota'
import {
  ALLOWED_MIME,
  formatDuration,
  formatBytes,
} from './constants'
import type { SongMeta, PlaylistMeta, PlaylistDetail } from './types'
import type { RequestUploadUrlResult } from '@/api/music-playlist'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const router = useRouter()
const userStore = useUserStore()
userStore.initUserState()

const goToLogin = () => {
  window.location.href = `/login?redirect=${encodeURIComponent('/music-playlist/')}`
}

// ============ 菜单 ============

type MenuKey = 'songs' | 'playlists'
const activeMenu = ref<MenuKey>('songs')

// ============ 歌曲 ============

const songs = ref<SongMeta[]>([])
const loadingSongs = ref(false)
const keyword = ref('')

const loadSongs = async () => {
  loadingSongs.value = true
  try {
    const { list } = await listMySongs({ page: 1, pageSize: 100, keyword: keyword.value })
    songs.value = list
  } catch (e) {
    console.error(e)
  } finally {
    loadingSongs.value = false
  }
}

const onDeleteSong = async (song: SongMeta) => {
  try {
    await ElMessageBox.confirm(
      isEn.value
        ? `Delete song "${song.title}"? The audio file will be removed and it will be removed from all playlists.`
        : `确认删除歌曲「${song.title}」？音频文件会一并清理，且关联歌单会自动移除。`,
      isEn.value ? 'Delete Song' : '删除歌曲',
      { type: 'warning', confirmButtonText: isEn.value ? 'Delete' : '删除', cancelButtonText: isEn.value ? 'Cancel' : '取消' }
    )
  } catch {
    return
  }
  try {
    await deleteSong(song.id)
    ElMessage.success(isEn.value ? 'Deleted' : '已删除')
    await loadSongs()
    await loadPlaylists()
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.error || (isEn.value ? 'Delete failed' : '删除失败'))
  }
}

const onTogglePublic = async (song: SongMeta) => {
  try {
    await updateSong(song.id, { isPublic: !song.isPublic })
    ElMessage.success(song.isPublic ? (isEn.value ? 'Sharing disabled' : '已关闭分享') : (isEn.value ? 'Sharing enabled' : '已开启分享'))
    await loadSongs()
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.error || (isEn.value ? 'Update failed' : '更新失败'))
  }
}

const onCopySongLink = (song: SongMeta) => {
  const url = `${window.location.origin}/music-playlist/song/${song.slug}`
  navigator.clipboard.writeText(url).then(
    () => ElMessage.success(isEn.value ? 'Share link copied' : '已复制分享链接'),
    () => ElMessage.error(isEn.value ? 'Copy failed, please copy manually' : '复制失败，请手动选择')
  )
}

const onEditSong = async (song: SongMeta) => {
  try {
    const { value } = await ElMessageBox.prompt(
      isEn.value ? 'Edit song title' : '修改歌曲标题',
      isEn.value ? 'Edit Song' : '编辑歌曲',
      {
        inputValue: song.title,
        inputPlaceholder: isEn.value ? 'Enter new title' : '请输入新标题',
        confirmButtonText: isEn.value ? 'Save' : '保存',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
      }
    )
    if (value && value.trim() && value.trim() !== song.title) {
      await updateSong(song.id, { title: value.trim() })
      ElMessage.success(isEn.value ? 'Updated' : '已更新')
      await loadSongs()
    }
  } catch {
    /* 用户取消 */
  }
}

// ============ 播放（不离开当前页） ============

const currentSong = ref<SongMeta | null>(null)
const isPlaying = ref(false)

// ============ 响应式：手机端简化操作列 ============

const isMobile = ref(false)
const updateIsMobile = () => { isMobile.value = window.innerWidth <= 768 }
const audioRef = ref<HTMLAudioElement | null>(null)
let lastPlayTs = 0

const onPlaySong = async (song: SongMeta) => {
  if (!song.playUrl) {
    ElMessage.warning(isEn.value ? 'This song cannot be played right now (missing public URL)' : '该歌曲暂时无法播放（缺少 R2 公开地址）')
    return
  }
  // 同一首：恢复播放（用户可能暂停了）
  if (currentSong.value?.id === song.id) {
    audioRef.value?.play().catch(() => { /* 用户手势失效，静默 */ })
    return
  }
  currentSong.value = song
  // 等 v-if 把 <audio> 挂载 / src 切换完成再 play
  await nextTick()
  setTimeout(() => audioRef.value?.play().catch(() => {}), 0)
}

const stopPlayback = () => {
  audioRef.value?.pause()
  if (audioRef.value) audioRef.value.currentTime = 0
  isPlaying.value = false
  currentSong.value = null
}

const onAudioPlay = async () => {
  isPlaying.value = true
  const song = currentSong.value
  if (!song) return
  const now = Date.now()
  if (now - lastPlayTs < 30_000) return // 防抖，避免拖动进度条连续触发
  lastPlayTs = now
  await postMySongPlay(song.id)
}

const onAudioPause = () => {
  isPlaying.value = false
}

const onAudioEnded = () => {
  isPlaying.value = false
  lastPlayTs = 0 // 播完重置，下次重新允许 +1
}

// ============ 歌单 ============

const playlists = ref<PlaylistMeta[]>([])
const loadingPlaylists = ref(false)

const loadPlaylists = async () => {
  loadingPlaylists.value = true
  try {
    const { list } = await listMyPlaylists({ page: 1, pageSize: 100 })
    playlists.value = list
  } catch (e) {
    console.error(e)
  } finally {
    loadingPlaylists.value = false
  }
}

const editingPlaylist = ref<PlaylistDetail | null>(null)
const showPlaylistEditor = ref(false)

const openPlaylist = async (p: PlaylistMeta) => {
  try {
    editingPlaylist.value = await getPlaylist(p.id)
    showPlaylistEditor.value = true
  } catch (e: any) {
    ElMessage.error(isEn.value ? 'Failed to load playlist' : '加载歌单失败')
  }
}

const closePlaylistEditor = () => {
  showPlaylistEditor.value = false
  editingPlaylist.value = null
}

const onCreatePlaylist = async () => {
  try {
    const { value } = await ElMessageBox.prompt(
      isEn.value ? 'Name your new playlist' : '为新歌单起个名字',
      isEn.value ? 'New Playlist' : '新建歌单',
      {
        inputPlaceholder: isEn.value ? 'e.g. Driving Mix' : '例如：开车循环',
        confirmButtonText: isEn.value ? 'Create' : '创建',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
      }
    )
    if (!value?.trim()) return
    const created = await createPlaylist({ title: value.trim() })
    ElMessage.success(isEn.value ? 'Created' : '已创建')
    await loadPlaylists()
    await openPlaylist(created)
  } catch {
    /* cancel */
  }
}

const onDeletePlaylist = async (p: PlaylistMeta) => {
  try {
    await ElMessageBox.confirm(
      isEn.value
        ? `Delete playlist "${p.title}"? The playlist will be removed, but its songs will be kept.`
        : `确认删除歌单「${p.title}」？歌单本身会被删除，但歌单里的歌曲仍保留。`,
      isEn.value ? 'Delete Playlist' : '删除歌单',
      { type: 'warning', confirmButtonText: isEn.value ? 'Delete' : '删除', cancelButtonText: isEn.value ? 'Cancel' : '取消' }
    )
  } catch {
    return
  }
  try {
    await deletePlaylist(p.id)
    ElMessage.success(isEn.value ? 'Deleted' : '已删除')
    await loadPlaylists()
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.error || (isEn.value ? 'Delete failed' : '删除失败'))
  }
}

const onTogglePlaylistPublic = async (p: PlaylistMeta) => {
  try {
    await updatePlaylist(p.id, { isPublic: !p.isPublic })
    ElMessage.success(p.isPublic ? (isEn.value ? 'Sharing disabled' : '已关闭分享') : (isEn.value ? 'Sharing enabled' : '已开启分享'))
    await loadPlaylists()
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.error || (isEn.value ? 'Update failed' : '更新失败'))
  }
}

const onCopyPlaylistLink = (p: PlaylistMeta) => {
  const url = `${window.location.origin}/music-playlist/playlist/${p.slug}`
  navigator.clipboard.writeText(url).then(
    () => ElMessage.success(isEn.value ? 'Share link copied' : '已复制分享链接'),
    () => ElMessage.error(isEn.value ? 'Copy failed, please copy manually' : '复制失败，请手动选择')
  )
}

// ============ 歌单编辑器内操作 ============

const songsInPlaylist = computed(() => editingPlaylist.value?.songs ?? [])
const songsNotInPlaylist = computed(() => {
  const inSet = new Set(songsInPlaylist.value.map((s) => s.id))
  return songs.value.filter((s) => !inSet.has(s.id))
})

const addingSongId = ref<string | null>(null)
const onAddSongToPlaylist = async (songId: string) => {
  if (!editingPlaylist.value) return
  addingSongId.value = songId
  try {
    editingPlaylist.value = await updatePlaylist(editingPlaylist.value.id, {
      addSongIds: [songId],
    })
    ElMessage.success(isEn.value ? 'Added to playlist' : '已加入歌单')
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.error || (isEn.value ? 'Failed to add' : '加入失败'))
  } finally {
    addingSongId.value = null
  }
}

const onRemoveSongFromPlaylist = async (songId: string) => {
  if (!editingPlaylist.value) return
  try {
    editingPlaylist.value = await updatePlaylist(editingPlaylist.value.id, {
      removeSongIds: [songId],
    })
    ElMessage.success(isEn.value ? 'Removed from playlist' : '已从歌单移除')
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.error || (isEn.value ? 'Failed to remove' : '移除失败'))
  }
}

const onRenamePlaylist = async () => {
  if (!editingPlaylist.value) return
  try {
    const { value } = await ElMessageBox.prompt(
      isEn.value ? 'Edit playlist title' : '修改歌单标题',
      isEn.value ? 'Edit Playlist' : '编辑歌单',
      {
        inputValue: editingPlaylist.value.title,
        inputPlaceholder: isEn.value ? 'Enter new title' : '请输入新标题',
        confirmButtonText: isEn.value ? 'Save' : '保存',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
      }
    )
    if (value && value.trim() && value.trim() !== editingPlaylist.value.title) {
      editingPlaylist.value = await updatePlaylist(editingPlaylist.value.id, {
        title: value.trim(),
      })
      ElMessage.success(isEn.value ? 'Updated' : '已更新')
      await loadPlaylists()
    }
  } catch {
    /* cancel */
  }
}

// ============ 上传弹窗（两段式：选文件 → 存储额度预览 → 上传）============

/** 单文件大小上限（字节）—— 与后端 MAX_FILE_SIZE_BYTES 保持一致，前端本地兜底 */
const MAX_FILE_SIZE_BYTES = 30 * 1024 * 1024

interface UploadingFile {
  key: string
  file: File
  progress: number
  status: 'waiting' | 'hashing' | 'ready' | 'signing' | 'uploading' | 'saving' | 'done' | 'failed' | 'skipped'
  errorMsg?: string
  sha256?: string
  /** 该文件 SHA-256 在服务端去重命中时复用已有 song，仅展示 */
  existingTitle?: string
  meta?: { title: string; artist: string; album: string; durationSec: number | null }
}

const showUploadModal = ref(false)
const uploadingFiles = ref<UploadingFile[]>([])
const fileInput = ref<HTMLInputElement | null>(null)
/** 当前用户存储额度概况（弹窗打开时拉一次；null = 拉取失败，静默不展示，不阻塞上传） */
const storageQuotaInfo = ref<StorageQuotaInfo | null>(null)
/** 批次大小合计（字节），仅用于展示 */
const batchTotalSize = computed(() =>
  uploadingFiles.value.reduce((sum, u) => sum + u.file.size, 0)
)
const phase = ref<'pick' | 'uploading'>('pick')

const resetUploadModal = () => {
  uploadingFiles.value = []
  phase.value = 'pick'
  storageQuotaInfo.value = null
}

const openUploadModal = async () => {
  resetUploadModal()
  showUploadModal.value = true
  // 拉一次存储额度概况（剩余 / 总量），失败静默降级为不展示
  await loadStorageQuota()
}

const closeUploadModal = () => {
  // 上传进行中禁止关闭
  if (phase.value === 'uploading') {
    ElMessage.warning(isEn.value ? 'Uploads in progress, please wait' : '还有上传任务在进行中，请等待完成')
    return
  }
  showUploadModal.value = false
}

/** 查询存储额度（统一额度口径：上传占用额度，删除歌曲返还额度）；失败静默 */
const loadStorageQuota = async () => {
  try {
    storageQuotaInfo.value = await getStorageQuota()
  } catch {
    // 未登录 / 网络异常：不展示额度概况，不阻塞上传
    storageQuotaInfo.value = null
  }
}

/** 存储额度概况文案（quota 为 null 时整块隐藏，不展示） */
const storageQuotaText = computed(() => {
  const q = storageQuotaInfo.value
  if (!q) return ''
  return isEn.value
    ? `Storage left: ${formatStorageBytes(q.remainingBytes)} / ${formatStorageBytes(q.quotaBytes)}`
    : `剩余存储空间 ${formatStorageBytes(q.remainingBytes)} / ${formatStorageBytes(q.quotaBytes)}`
})

/** 存储额度占用进度条（已用 + 未确认预留，0~100） */
const storageQuotaPercent = computed(() => {
  const q = storageQuotaInfo.value
  if (!q || q.quotaBytes <= 0) return 0
  return Math.min(100, Math.round(((q.usedBytes + q.pendingBytes) / q.quotaBytes) * 100))
})

const triggerFilePicker = () => fileInput.value?.click()

const probeDuration = (file: File): Promise<number | null> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const audio = new Audio()
    audio.preload = 'metadata'
    const cleanup = () => {
      URL.revokeObjectURL(url)
      audio.removeEventListener('loadedmetadata', onLoad)
      audio.removeEventListener('error', onErr)
    }
    const onLoad = () => {
      const d = Number.isFinite(audio.duration) ? audio.duration : null
      cleanup()
      resolve(d)
    }
    const onErr = () => {
      cleanup()
      resolve(null)
    }
    audio.addEventListener('loadedmetadata', onLoad)
    audio.addEventListener('error', onErr)
    audio.src = url
  })

const extractArtistAlbum = (filename: string): { title: string; artist: string; album: string } => {
  const base = filename.replace(/\.[^.]+$/, '')
  const parts = base.split(' - ')
  if (parts.length >= 2) {
    return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim(), album: '' }
  }
  return { title: base.trim(), artist: '', album: '' }
}

/** 在前端算 SHA-256（hex）。大文件读 ArrayBuffer 一次到内存即可（≤30MB）。 */
async function computeSha256(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  const hash = await crypto.subtle.digest('SHA-256', buf)
  const arr = new Uint8Array(hash)
  let out = ''
  for (let i = 0; i < arr.length; i++) out += arr[i].toString(16).padStart(2, '0')
  return out
}

const handleFileSelect = async (e: Event) => {
  const input = e.target as HTMLInputElement
  if (!input.files || input.files.length === 0) return
  await processFiles(Array.from(input.files))
  input.value = ''
}

const handleDrop = async (e: DragEvent) => {
  e.preventDefault()
  const dt = e.dataTransfer
  if (!dt?.files?.length) return
  await processFiles(Array.from(dt.files))
}

/**
 * Phase A：仅解析文件 + 算 SHA-256 + 拉 cost 预览；并不执行上传。
 * 真实上传在 confirmUpload() 里执行。
 */
const processFiles = async (files: File[]) => {
  const accepted: File[] = []
  for (const file of files) {
    if (!(ALLOWED_MIME as readonly string[]).includes(file.type)) {
      ElMessage.warning(isEn.value ? `Skipped unsupported file: ${file.name} (mp3 / m4a / wav only)` : `已跳过不支持的文件：${file.name}（仅支持 mp3 / m4a / wav）`)
      continue
    }
    // 单文件大小上限（与后端 MAX_FILE_SIZE_BYTES 一致，本地兜底；后端仍会兜底拒绝）
    if (file.size > MAX_FILE_SIZE_BYTES) {
      ElMessage.warning(isEn.value ? `Skipped oversized file: ${file.name} (max ${MAX_FILE_SIZE_BYTES / 1024 / 1024}MB)` : `已跳过超大文件：${file.name}（上限 ${MAX_FILE_SIZE_BYTES / 1024 / 1024}MB）`)
      continue
    }
    accepted.push(file)
  }
  if (!accepted.length) return

  // 1) 先把所有条目入队（status='waiting' / 'hashing'），立刻展示给用户
  for (const file of accepted) {
    uploadingFiles.value.push(
      reactive({
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        progress: 0,
        status: 'hashing',
      }) as UploadingFile
    )
  }

  // 2) 并行算 SHA-256（每个文件独立 try/catch，失败不影响他人）
  await Promise.all(
    uploadingFiles.value
      .filter((u) => u.status === 'hashing')
      .map(async (u) => {
        try {
          u.sha256 = await computeSha256(u.file)
          u.status = 'ready'
        } catch (err: any) {
          u.status = 'failed'
          u.errorMsg = isEn.value ? `SHA-256 failed: ${err?.message || err}` : `计算 SHA-256 失败：${err?.message || err}`
        }
      })
  )

  // SHA-256 就绪后即可确认上传（存储额度在 requestUploadUrl 时由后端校验预留）
}

/**
 * Phase B：用户点确认后按队列顺序上传。
 * - 命中 dedup → status='skipped'，不占额度、不传 R2
 * - 新文件 → requestUploadUrl（后端预扣统一存储额度 + 签 URL）→ PUT R2 → createSong（按真实大小结算）
 * - 任何步骤异常 → releaseStorageReservation 释放预留（超时也会自动失效）
 */
const confirmUpload = async () => {
  const targets = uploadingFiles.value.filter((u) => u.status === 'ready')
  if (!targets.length) return
  phase.value = 'uploading'
  await loadStorageQuota()

  let anySucceeded = false
  for (const item of targets) {
    // reservationId 提到 try 外：上传失败时仍可释放预留
    let reservationId = ''
    try {
      // 1) 签名 + 预扣存储额度（或命中 dedup）
      item.status = 'signing'
      const sign = (await requestUploadUrl({
        filename: item.file.name,
        mimeType: item.file.type,
        fileSize: item.file.size,
        sha256: item.sha256!,
      })) as RequestUploadUrlResult

      if (sign.exists) {
        item.status = 'skipped'
        item.existingTitle = sign.song.title
        continue
      }

      reservationId = sign.reservationId

      const durationSec = await probeDuration(item.file)
      const { title, artist, album } = extractArtistAlbum(item.file.name)
      item.meta = { title, artist, album, durationSec }

      // 2) 直传 R2
      item.status = 'uploading'
      await xhrPutToR2(sign.uploadUrl, item.file, item.file.type, (p) => {
        item.progress = p.total ? (p.loaded / p.total) * 100 : 0
      })

      // 3) 元数据落库（服务端二次查重 + 按 R2 真实大小结算存储额度）
      item.status = 'saving'
      await createSong({
        title: item.meta.title,
        artist: item.meta.artist,
        album: item.meta.album,
        r2Key: sign.r2Key,
        mimeType: item.file.type,
        fileSize: item.file.size,
        durationSec: item.meta.durationSec,
        sha256: item.sha256!,
        reservationId: sign.reservationId,
      })

      item.status = 'done'
      item.progress = 100
      anySucceeded = true
    } catch (err: any) {
      // 上传没成功：释放签名时预扣的存储额度（幂等、失败静默）
      if (reservationId) void releaseStorageReservation(reservationId)
      console.error('upload error:', err)
      item.status = 'failed'
      item.errorMsg = err?.response?.data?.error || err?.message || (isEn.value ? 'Upload failed' : '上传失败')
      // 存储额度不足（HTTP 402）：引导去购买
      if (err?.response?.status === 402) {
        ElMessageBox.confirm(
          err?.response?.data?.error || (isEn.value ? 'Insufficient storage quota. Please purchase more storage.' : '存储空间不足，请先购买存储额度'),
          isEn.value ? 'Insufficient Storage' : '存储空间不足',
          { type: 'warning', confirmButtonText: isEn.value ? 'Purchase' : '去购买', cancelButtonText: isEn.value ? 'Cancel' : '取消' },
        )
          .then(() => router.push('/me/credits'))
          .catch(() => {})
      }
    }
  }

  await loadStorageQuota()
  await loadSongs()
  phase.value = 'pick' // 允许下一批：选新文件、按新额度预览
  if (anySucceeded) ElMessage.success(isEn.value ? 'Upload complete' : '上传任务完成')
}

const dismissUploadItem = (key: string) => {
  uploadingFiles.value = uploadingFiles.value.filter((u) => u.key !== key)
}

/** 一键清空上传队列（只是清队列显示，不影响已占用额度） */
const clearAllUploadingFiles = () => {
  uploadingFiles.value = []
}

const hasActiveUpload = computed(() =>
  uploadingFiles.value.some(
    (u) => u.status === 'hashing' || u.status === 'signing' || u.status === 'uploading' || u.status === 'saving'
  )
)

const canConfirm = computed(() => {
  if (phase.value !== 'pick') return false
  return uploadingFiles.value.some((u) => u.status === 'ready')
})

onMounted(async () => {
  if (!userStore.isLoggedIn) return
  updateIsMobile()
  window.addEventListener('resize', updateIsMobile)
  await Promise.all([loadSongs(), loadPlaylists()])
})

onBeforeUnmount(() => {
  audioRef.value?.pause()
  window.removeEventListener('resize', updateIsMobile)
})
</script>

<template>
  <div class="flex flex-col mt-3" :class="{ 'has-player': !!currentSong }">
    <DetailHeader :title="isEn ? 'Music Playlist' : '音乐播放列表'" />

    <!-- 未登录：橙色横幅 + 跳转登录 -->
    <div v-if="!userStore.isLoggedIn" class="login-banner">
      <div class="banner-icon">
        <el-icon :size="20"><Key /></el-icon>
      </div>
      <div class="banner-text">
        <div class="banner-title">{{ isEn ? 'Sign in required' : '需要登录才能使用' }}</div>
        <div class="banner-desc">{{ isEn ? 'Sign in to upload mp3 / m4a / wav audio, manage your playlists, and generate share links.' : '登录后可上传 mp3 / m4a / wav 音频，管理自己的歌单并生成分享链接。' }}</div>
      </div>
      <el-button type="primary" :icon="Connection" @click="goToLogin">{{ isEn ? 'Sign In' : '前往登录' }}</el-button>
    </div>

    <!-- 已登录主界面：左侧菜单 + 右侧内容 -->
    <div v-else class="music-layout">
      <!-- 左侧菜单 -->
      <aside class="side-menu">
        <div
          class="menu-item"
          :class="{ active: activeMenu === 'songs' }"
          @click="activeMenu = 'songs'"
        >
          <el-icon><Headset /></el-icon>
          <span class="menu-label">{{ isEn ? 'My Songs' : '我的歌曲' }}</span>
          <el-tag v-if="songs.length" size="small" effect="plain" type="info">{{ songs.length }}</el-tag>
        </div>
        <div
          class="menu-item"
          :class="{ active: activeMenu === 'playlists' }"
          @click="activeMenu = 'playlists'"
        >
          <el-icon><Files /></el-icon>
          <span class="menu-label">{{ isEn ? 'My Playlists' : '我的歌单' }}</span>
          <el-tag v-if="playlists.length" size="small" effect="plain" type="info">{{ playlists.length }}</el-tag>
        </div>
      </aside>

      <!-- 右侧内容 -->
      <section class="content-panel">
        <!-- 歌曲视图 -->
        <template v-if="activeMenu === 'songs'">
          <div class="section-head">
            <div class="section-title">
              <el-icon><Document /></el-icon>
              <span>{{ isEn ? 'My Songs' : '我的歌曲' }}</span>
            </div>
            <div class="section-tools">
              <el-input
                v-model="keyword"
                :placeholder="isEn ? 'Search title' : '搜索标题'"
                clearable
                size="small"
                style="width: 220px"
                @input="loadSongs"
                @clear="loadSongs"
              />
              <el-button :icon="Refresh" size="small" plain circle @click="loadSongs" />
              <el-button type="primary" :icon="Upload" size="small" @click="openUploadModal">
                {{ isEn ? 'Upload Audio' : '上传音频' }}
              </el-button>
            </div>
          </div>

          <el-table
            v-loading="loadingSongs"
            :data="songs"
            stripe
            :empty-text="isEn ? 'No songs yet. Click “Upload Audio” above to start.' : '还没有歌曲，点击右上「上传音频」开始'"
          >
            <el-table-column :label="isEn ? 'Title' : '标题'" :min-width="isMobile ? 0 : 180">
              <template #default="{ row }">
                <div class="cell-title" :class="{ playing: currentSong?.id === row.id }" @click="onPlaySong(row)">
                  <!-- 默认：静止播放图标（hover 时变成主色调） -->
                  <el-icon v-if="currentSong?.id !== row.id" class="cell-icon"><VideoPlay /></el-icon>
                  <!-- 正在播放：三柱跳动均衡器（暂停时冻结） -->
                  <span v-else class="np-eq" :class="{ paused: !isPlaying }" :aria-label="isPlaying ? (isEn ? 'Playing' : '正在播放') : (isEn ? 'Paused' : '已暂停')">
                    <span class="bar"></span><span class="bar"></span><span class="bar"></span>
                  </span>
                  <span class="cell-title-text">{{ row.title }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column v-if="false" prop="artist" :label="isEn ? 'Artist' : '艺人'" min-width="120" />
            <el-table-column v-if="false" prop="album" :label="isEn ? 'Album' : '专辑'" min-width="120" />
            <el-table-column v-if="!isMobile" :label="isEn ? 'Duration' : '时长'" width="90">
              <template #default="{ row }">{{ formatDuration(row.durationSec) }}</template>
            </el-table-column>
            <el-table-column v-if="!isMobile" :label="isEn ? 'Size' : '大小'" width="90">
              <template #default="{ row }">{{ formatBytes(row.fileSize) }}</template>
            </el-table-column>
            <el-table-column v-if="!isMobile" :label="isEn ? 'Plays' : '播放'" width="80">
              <template #default="{ row }">{{ row.playCount }}</template>
            </el-table-column>
            <el-table-column v-if="!isMobile" :label="isEn ? 'Share' : '分享'" width="100">
              <template #default="{ row }">
                <el-switch
                  :model-value="row.isPublic"
                  size="small"
                  @change="onTogglePublic(row)"
                />
              </template>
            </el-table-column>
            <el-table-column :label="isEn ? 'Actions' : '操作'" :width="isMobile ? 132 : 220" fixed="right">
              <template #default="{ row }">
                <el-button-group>
                  <el-button :icon="Edit" size="small" plain @click="onEditSong(row)">
                    <span v-if="!isMobile" class="ops-label">{{ isEn ? 'Edit' : '编辑' }}</span>
                  </el-button>
                  <el-button v-if="row.isPublic" :icon="DocumentCopy" size="small" plain @click="onCopySongLink(row)">
                    <span v-if="!isMobile" class="ops-label">{{ isEn ? 'Copy Link' : '复制链接' }}</span>
                  </el-button>
                  <el-button :icon="Delete" size="small" type="danger" plain @click="onDeleteSong(row)" />
                </el-button-group>
              </template>
            </el-table-column>
          </el-table>

          <!-- 播放器条已移出此视图，提到根级，让抽屉里点歌也能播 -->
        </template>

        <!-- 歌单视图 -->
        <template v-else>
          <div class="section-head">
            <div class="section-title">
              <el-icon><Document /></el-icon>
              <span>{{ isEn ? 'My Playlists' : '我的歌单' }}</span>
            </div>
            <el-button type="primary" :icon="Plus" size="small" @click="onCreatePlaylist">
              {{ isEn ? 'New Playlist' : '新建歌单' }}
            </el-button>
          </div>

          <div v-loading="loadingPlaylists" class="playlist-grid">
            <div v-for="p in playlists" :key="p.id" class="playlist-card" @click="openPlaylist(p)">
              <div class="card-head" @click.stop>
                <span class="card-title">{{ p.title }}</span>
                <div class="card-share">
                  <span class="card-share-text">{{ p.isPublic ? (isEn ? 'Shared' : '已开启分享') : (isEn ? 'Private' : '已关闭分享') }}</span>
                  <el-switch
                    :model-value="p.isPublic"
                    size="small"
                    @change="onTogglePlaylistPublic(p)"
                  />
                  <el-button v-if="p.isPublic" :icon="DocumentCopy" size="small" plain @click="onCopyPlaylistLink(p)">
                    <span v-if="!isMobile" class="ops-label">{{ isEn ? 'Copy Link' : '复制链接' }}</span>
                  </el-button>
                </div>
              </div>
              <div class="card-desc">{{ p.description || (isEn ? '(No description)' : '（无描述）') }}</div>
              <div class="card-meta">
                <el-tag size="small" effect="plain">{{ isEn ? `${p.songCount} songs` : `${p.songCount} 首` }}</el-tag>
                <el-tag size="small" effect="plain" type="info">{{ isEn ? `Views ${p.viewCount}` : `浏览 ${p.viewCount}` }}</el-tag>
              </div>
              <div class="card-actions" @click.stop>
                <el-button :icon="Delete" size="small" type="danger" plain @click="onDeletePlaylist(p)" />
              </div>
            </div>
            <el-empty v-if="!loadingPlaylists && playlists.length === 0" :description="isEn ? 'No playlists yet' : '还没有歌单'" />
          </div>
        </template>
      </section>
    </div>

    <!-- 播放器条：提到根级，让抽屉里点歌也能复用同一个 <audio> -->
    <div v-if="currentSong" class="now-playing-bar">
      <div class="np-info">
        <el-tag size="small" :type="isPlaying ? 'success' : 'info'" effect="dark">
          {{ isPlaying ? (isEn ? 'Playing' : '正在播放') : (isEn ? 'Paused' : '已暂停') }}
        </el-tag>
        <span class="np-title">{{ currentSong.title }}</span>
        <span v-if="currentSong.artist" class="np-artist">— {{ currentSong.artist }}</span>
        <el-button :icon="Close" size="small" plain circle @click="stopPlayback" />
      </div>
      <audio
        ref="audioRef"
        :src="currentSong.playUrl"
        controls
        preload="metadata"
        class="np-audio"
        @play="onAudioPlay"
        @pause="onAudioPause"
        @ended="onAudioEnded"
      >
        {{ isEn ? 'Your browser does not support the audio element.' : '您的浏览器不支持 audio 元素。' }}
      </audio>
    </div>

    <!-- 上传弹窗（两段式） -->
    <el-dialog
      v-model="showUploadModal"
      :title="isEn ? 'Upload Audio' : '上传音频'"
      width="600px"
      :close-on-click-modal="false"
      :close-on-press-escape="!hasActiveUpload"
      :before-close="closeUploadModal"
    >
      <!-- 顶部：存储额度进度条 + 不压缩音质提示 -->
      <div v-if="storageQuotaInfo" class="free-quota-bar">
        <div class="free-quota-header">
          <span class="free-quota-label">{{ storageQuotaText }}</span>
          <span v-if="batchTotalSize > 0" class="free-quota-delta">
            {{ isEn ? `This batch: ${formatBytes(batchTotalSize)}` : `本次将占用 ${formatBytes(batchTotalSize)}` }}
          </span>
        </div>
        <el-progress
          :percentage="storageQuotaPercent"
          :stroke-width="6"
          :show-text="false"
          :color="storageQuotaPercent >= 100 ? '#f56c6c' : '#67c23a'"
        />
      </div>

      <div
        class="upload-zone"
        :class="{ 'is-dragover': false }"
        @click="triggerFilePicker"
        @dragover.prevent
        @dragenter.prevent
        @drop.prevent="handleDrop"
      >
        <input
          ref="fileInput"
          type="file"
          accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/wav,audio/x-wav"
          multiple
          hidden
          @change="handleFileSelect"
        />
        <el-icon :size="36" color="#ea580c"><Upload /></el-icon>
        <div class="upload-title">{{ isEn ? 'Click or drag mp3 / m4a / wav files here' : '点击或拖拽 mp3 / m4a / wav 到此处' }}</div>
        <div class="upload-desc">
          {{ isEn ? `Max ${MAX_FILE_SIZE_BYTES / 1024 / 1024}MB per file · Multi-select · Uses storage quota (refunded on delete)` : `单文件 ≤ ${MAX_FILE_SIZE_BYTES / 1024 / 1024}MB · 可多选 · 占用存储空间，删除歌曲可返还` }}
        </div>
      </div>

      <div v-if="uploadingFiles.length" class="upload-queue">
        <div class="queue-title">
          <span>{{ isEn ? `Queue (${uploadingFiles.length})` : `任务列表（${uploadingFiles.length}）` }}</span>
          <el-button
            v-if="phase === 'pick'"
            size="small"
            plain
            @click="clearAllUploadingFiles"
          >
            {{ isEn ? 'Clear All' : '全部清除' }}
          </el-button>
        </div>
        <div
          v-for="u in uploadingFiles"
          :key="u.key"
          class="queue-row"
          :class="{
            failed: u.status === 'failed',
            skipped: u.status === 'skipped',
            done: u.status === 'done',
          }"
        >
          <div class="row-name" :title="u.file.name">{{ u.file.name }}</div>
          <div class="row-size">{{ formatBytes(u.file.size) }}</div>
          <div class="row-progress">
            <el-progress
              v-if="u.status === 'uploading' || u.status === 'done' || u.status === 'saving'"
              :percentage="u.status === 'done' ? 100 : Math.round(u.progress)"
              :status="u.status === 'done' ? 'success' : undefined"
            />
            <div class="row-status">
              <template v-if="u.status === 'hashing'">{{ isEn ? 'Hashing…' : '计算指纹…' }}</template>
              <template v-else-if="u.status === 'ready'">{{ isEn ? 'Ready' : '待上传' }}</template>
              <template v-else-if="u.status === 'signing'">{{ isEn ? 'Signing…' : '申请签名…' }}</template>
              <template v-else-if="u.status === 'uploading'">{{ isEn ? `Uploading ${Math.round(u.progress)}%` : `上传中 ${Math.round(u.progress)}%` }}</template>
              <template v-else-if="u.status === 'saving'">{{ isEn ? 'Saving metadata…' : '保存元数据…' }}</template>
              <template v-else-if="u.status === 'done'">{{ isEn ? 'Done' : '完成' }}</template>
              <template v-else-if="u.status === 'skipped'">
                <span class="skipped-text">{{ isEn ? `Already exists: "${u.existingTitle}" (skipped)` : `已存在：「${u.existingTitle}」（跳过）` }}</span>
              </template>
              <template v-else-if="u.status === 'failed'">{{ u.errorMsg || (isEn ? 'Failed' : '失败') }}</template>
              <template v-else>—</template>
            </div>
          </div>
          <el-button
            v-if="phase === 'pick' && (u.status === 'done' || u.status === 'failed' || u.status === 'skipped' || u.status === 'ready')"
            :icon="Close"
            size="small"
            plain
            circle
            @click="dismissUploadItem(u.key)"
          />
        </div>

        <!-- 合计 + 存储额度说明 footer -->
        <div class="upload-summary">
          <div class="summary-row">
            <span class="summary-label">{{ isEn ? `Batch Total (${formatBytes(batchTotalSize)})` : `本批合计（${formatBytes(batchTotalSize)}）` }}</span>
            <span class="summary-value">
              <span class="cost-num">{{ formatBytes(batchTotalSize) }}</span>
            </span>
          </div>
          <div class="summary-row quality-note">
            <span class="quality-icon">🎵</span>
            <span class="quality-text">{{ isEn ? 'Lossless original upload · Deleting songs refunds storage quota' : '不会压缩音质，完全原版上传 · 删除歌曲会返还存储空间' }}</span>
          </div>
        </div>
      </div>

      <template #footer>
        <el-button @click="closeUploadModal">
          {{ phase === 'uploading' ? (isEn ? 'Uploading…' : '上传中…') : (isEn ? 'Close' : '关闭') }}
        </el-button>
        <el-button
          v-if="phase === 'pick'"
          type="primary"
          :disabled="!canConfirm"
          @click="confirmUpload"
        >
          {{ isEn ? 'Confirm Upload' : '确认上传' }}<span v-if="uploadingFiles.length">{{ isEn ? ` (${uploadingFiles.length} files)` : `（${uploadingFiles.length} 个文件）` }}</span>
        </el-button>
      </template>
    </el-dialog>

    <!-- 歌单编辑器（抽屉） -->
    <el-drawer
      v-model="showPlaylistEditor"
      :title="editingPlaylist ? (isEn ? `Edit Playlist: ${editingPlaylist.title}` : `编辑歌单：${editingPlaylist.title}`) : (isEn ? 'Edit Playlist' : '编辑歌单')"
      direction="rtl"
      size="520px"
      @close="closePlaylistEditor"
    >
      <template v-if="editingPlaylist">
        <div class="pl-editor">
          <div class="pl-meta">
            <div class="pl-title-row">
              <span class="pl-title">{{ editingPlaylist.title }}</span>
              <el-button :icon="Edit" size="small" plain @click="onRenamePlaylist">{{ isEn ? 'Rename' : '改名' }}</el-button>
            </div>
            <div class="pl-stats">
              <el-tag size="small" effect="plain">{{ isEn ? `${editingPlaylist.songCount} songs` : `${editingPlaylist.songCount} 首` }}</el-tag>
              <el-tag size="small" effect="plain" type="info">{{ isEn ? `Views ${editingPlaylist.viewCount}` : `浏览 ${editingPlaylist.viewCount}` }}</el-tag>
              <el-tag size="small" effect="plain" :type="editingPlaylist.isPublic ? 'success' : 'info'">
                {{ editingPlaylist.isPublic ? (isEn ? 'Shared' : '已分享') : (isEn ? 'Private' : '未分享') }}
              </el-tag>
            </div>
          </div>

          <div class="pl-section">
            <div class="pl-section-title">{{ isEn ? `Songs in Playlist (${songsInPlaylist.length})` : `歌单内歌曲（${songsInPlaylist.length}）` }}</div>
            <div v-if="songsInPlaylist.length === 0" class="pl-empty">{{ isEn ? 'Playlist is empty, add songs below' : '歌单为空，从下方添加' }}</div>
            <div v-for="s in songsInPlaylist" :key="s.id" class="pl-song-row">
              <div class="pl-song-info" @click="onPlaySong(s)">
                <span class="pl-song-title" :class="{ playing: currentSong?.id === s.id }">{{ s.title }}</span>
                <span class="pl-song-artist">{{ s.artist || (isEn ? 'Unknown Artist' : '未知艺人') }}</span>
              </div>
              <div class="pl-song-actions">
                <el-button :icon="VideoPlay" size="small" plain circle @click="onPlaySong(s)" />
                <el-button :icon="Remove" size="small" plain @click="onRemoveSongFromPlaylist(s.id)" />
              </div>
            </div>
          </div>

          <div class="pl-section">
            <div class="pl-section-title">{{ isEn ? `Other Songs (${songsNotInPlaylist.length})` : `未加入此歌单的歌曲（${songsNotInPlaylist.length}）` }}</div>
            <div v-if="songsNotInPlaylist.length === 0" class="pl-empty">{{ isEn ? 'All songs are in this playlist ✨' : '所有歌曲都在歌单里了 ✨' }}</div>
            <div v-for="s in songsNotInPlaylist" :key="s.id" class="pl-song-row">
              <div class="pl-song-info" @click="onPlaySong(s)">
                <span class="pl-song-title" :class="{ playing: currentSong?.id === s.id }">{{ s.title }}</span>
                <span class="pl-song-artist">{{ s.artist || (isEn ? 'Unknown Artist' : '未知艺人') }}</span>
              </div>
              <div class="pl-song-actions">
                <el-button :icon="VideoPlay" size="small" plain circle @click="onPlaySong(s)" />
                <el-button
                  :icon="Plus" size="small" type="primary" plain :loading="addingSongId === s.id"
                  @click="onAddSongToPlaylist(s.id)"
                >
                  {{ isEn ? 'Add' : '加入' }}
                </el-button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </el-drawer>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <ol class="text-sm leading-7 text-gray-700">
        <li>{{ isEn ? 'After signing in, click “Upload Audio” to select or drag audio files.' : '登录后，点击「上传音频」按钮，在弹窗里选择或拖拽音频文件。' }}</li>
        <li>{{ isEn ? 'Each song and playlist has its own public share link that anyone can listen to without signing in.' : '每首歌和每个歌单都有独立的公开分享链接，复制链接发给别人即可收听，无需登录。' }}</li>
        <li>{{ isEn ? 'Songs can belong to multiple playlists; deleting a song removes it from all playlists automatically.' : '歌曲可以加入任意多个歌单；删除歌曲会从所有歌单中自动移除。' }}</li>
        <li>{{ isEn ? 'Max file size: 30 MB per file.' : '单文件上限 30 MB。' }}</li>
        <li><strong>{{ isEn ? 'No quality compression' : '不会压缩音质' }}</strong>{{ isEn ? ': original audio bytes are stored intact in R2 for lossless playback.' : '，上传的音频文件以原始字节完整保存到 R2，原版播放。' }}</li>
      </ol>
    </ToolDetail>
  </div>
</template>

<style scoped>
/* ============ 登录门（沿用 AliyunOssManager 的 .login-banner） ============ */
.login-banner {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 22px;
  background: linear-gradient(135deg, #fff7ed, #fed7aa);
  border: 1.5px solid #fdba74;
  border-radius: 14px;
  margin-bottom: 16px;
}
.banner-icon {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ea580c;
}
.banner-text { flex: 1; }
.banner-title { font-size: 15px; font-weight: 600; color: #7c2d12; }
.banner-desc { font-size: 13px; color: #9a3412; margin-top: 2px; }

/* ============ 主布局：左侧菜单 + 右侧内容 ============ */
.music-layout {
  display: flex;
  gap: 16px;
  background: #fff;
  border: 1.5px solid #fed7aa;
  border-radius: 16px;
  padding: 16px;
  min-height: 600px;
}

.side-menu {
  flex-shrink: 0;
  width: 180px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  background: #fffbeb;
  border-radius: 12px;
  border: 1px solid #fed7aa;
  height: fit-content;
}
.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  color: #7c2d12;
  transition: background 0.15s, color 0.15s;
  user-select: none;
}
.menu-item:hover { background: #fef3c7; }
.menu-item.active {
  background: #ea580c;
  color: #fff;
  font-weight: 600;
}
.menu-item.active :deep(.el-tag) {
  background-color: rgba(255, 255, 255, 0.25);
  color: #fff;
  border-color: rgba(255, 255, 255, 0.4);
}
.menu-label { flex: 1; }

.content-panel {
  flex: 1;
  min-width: 0;
}

/* ============ 区块头 ============ */
.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
  gap: 8px;
}
.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: #1f2937;
}
.section-tools { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }

/* ============ 歌曲表格 ============ */
.cell-title {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  padding: 2px 6px;
  margin: -2px -6px;
  border-radius: 4px;
  transition: background 0.15s;
  user-select: none;
}
.cell-title:hover { background: #fff7ed; }
.cell-title:hover .cell-title-text { color: #ea580c; }
.cell-title.playing .cell-title-text { color: #ea580c; font-weight: 600; }
.cell-icon { color: #d1d5db; transition: color 0.15s; }
.cell-title:hover .cell-icon { color: #ea580c; }
.cell-title-text {
  transition: color 0.15s;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}
.cell-icon { flex-shrink: 0; }

/* 正在播放：三柱均衡器跳动 */
.np-eq {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 14px;
  width: 14px;
  justify-content: center;
}
.np-eq .bar {
  width: 3px;
  background: #ea580c;
  border-radius: 1px;
  transform-origin: bottom;
  animation: eq-bounce 0.9s ease-in-out infinite alternate;
}
.np-eq .bar:nth-child(1) { height: 60%; animation-delay: 0s; }
.np-eq .bar:nth-child(2) { height: 100%; animation-delay: 0.15s; }
.np-eq .bar:nth-child(3) { height: 75%; animation-delay: 0.3s; }
.np-eq.paused .bar { animation-play-state: paused; }
@keyframes eq-bounce {
  from { transform: scaleY(0.25); }
  to   { transform: scaleY(1); }
}

/* ============ 播放器条：固定在视口底部，避开抽屉遮挡 ============ */
.now-playing-bar {
  position: fixed;
  bottom: 12px;
  left: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: #fffbeb;
  border: 1.5px solid #fed7aa;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(234, 88, 12, 0.18);
  z-index: 4000; /* 高于 el-drawer(3001)/el-dialog，避免被遮挡；低于 el-message(9999) */
}
.np-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 1 auto;
  min-width: 0;
}
.np-title {
  font-weight: 600;
  color: #1f2937;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 280px;
}
.np-artist { color: #6b7280; font-size: 12px; flex-shrink: 0; }
.np-audio { flex: 1; min-width: 240px; height: 36px; }

@media (max-width: 768px) {
  .now-playing-bar { flex-wrap: wrap; }
  .np-audio { width: 100%; flex-basis: 100%; }
}

/* ============ 歌单卡片 ============ */
.playlist-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.playlist-card {
  padding: 14px;
  border: 1.5px solid #fed7aa;
  border-radius: 12px;
  background: #fffbeb;
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, transform 0.1s;
  user-select: none;
}
.playlist-card:hover { background: #fff7ed; border-color: #fdba74; }
.playlist-card:active { transform: scale(0.99); }
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.card-title { font-weight: 600; font-size: 14px; color: #7c2d12; }
.card-share { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.card-share-text { font-size: 12px; color: #9a3412; font-weight: 500; }
.card-desc {
  font-size: 12px;
  color: #9a3412;
  min-height: 18px;
  word-break: break-all;
}
.card-meta { display: flex; gap: 6px; }
.card-actions { display: flex; gap: 6px; flex-wrap: wrap; }

/* ============ 上传弹窗 ============ */
.upload-zone {
  border: 2px dashed #fdba74;
  border-radius: 12px;
  padding: 28px;
  text-align: center;
  background: #fffbeb;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s;
}
.upload-zone:hover { background: #fef3c7; border-color: #ea580c; }
.upload-title { font-size: 14px; font-weight: 600; color: #7c2d12; margin-top: 8px; }
.upload-desc { font-size: 12px; color: #9a3412; margin-top: 4px; }

.upload-queue {
  margin-top: 14px;
  border: 1px solid #fed7aa;
  border-radius: 10px;
  background: #fffbeb;
  padding: 10px 12px;
  max-height: 360px;
  overflow-y: auto;
}
.queue-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  color: #7c2d12;
  margin-bottom: 6px;
}
.queue-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid #fed7aa;
}
.queue-row:last-child { border-bottom: none; }
.row-name {
  flex: 1 1 160px;
  min-width: 0;
  font-size: 12px;
  color: #7c2d12;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.row-size {
  flex: 0 0 64px;
  font-size: 11px;
  color: #9a3412;
  text-align: right;
}
.cost-num { font-size: 14px; font-weight: 700; color: #c2410c; }
.cost-label { font-size: 11px; color: #9a3412; margin-left: 1px; font-weight: 400; }
.row-progress { flex: 1 1 220px; min-width: 0; }
.row-status { font-size: 11px; color: #9a3412; margin-top: 2px; }
.queue-row.failed .row-name { color: #b91c1c; }
.queue-row.skipped { opacity: 0.7; }
.queue-row.done { opacity: 0.85; }
.skipped-text { color: #6b7280; }

/* 合计 / 余额 footer */
.upload-summary {
  margin-top: 10px;
  padding: 10px 12px;
  background: #fff7ed;
  border-radius: 8px;
  border: 1px dashed #fdba74;
}
.summary-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 4px 0;
  font-size: 13px;
  color: #7c2d12;
}
.summary-label { font-weight: 500; }
.summary-value { font-weight: 600; }
.summary-breakdown {
  margin-top: -2px;
  margin-bottom: 4px;
  padding: 6px 10px;
  background: #fff7ed;
  border-left: 3px solid #fdba74;
  border-radius: 4px;
  font-size: 11px;
  color: #7c2d12;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}
.summary-value.is-low .cost-num { color: #b91c1c; }
.summary-warn {
  margin-top: 6px;
  padding: 6px 10px;
  background: #fee2e2;
  border-radius: 6px;
  font-size: 12px;
  color: #991b1b;
}
.summary-warn strong { color: #7f1d1d; }

/* 不压缩音质承诺 */
.quality-note {
  margin-top: 4px;
  padding: 6px 10px;
  background: #ecfdf5;
  border-radius: 6px;
  border: 1px solid #a7f3d0;
  color: #065f46;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.quality-icon { font-size: 14px; }
.quality-text { font-weight: 500; }

/* 顶部免费额度进度条 */
.free-quota-bar {
  margin-bottom: 12px;
  padding: 10px 12px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 8px;
}
.free-quota-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 6px;
  font-size: 12px;
  color: #065f46;
}
.free-quota-label { font-weight: 600; }
.free-quota-delta { font-size: 11px; color: #047857; }

/* ============ 歌单编辑器（el-drawer） ============ */
.pl-editor { padding: 0 4px; }
.pl-meta {
  padding: 12px;
  background: #fff7ed;
  border-radius: 10px;
  margin-bottom: 14px;
}
.pl-title-row { display: flex; justify-content: space-between; align-items: center; }
.pl-title { font-weight: 600; font-size: 15px; color: #7c2d12; }
.pl-stats { display: flex; gap: 6px; margin-top: 6px; }
.pl-section { margin-top: 14px; }
.pl-section-title { font-size: 13px; font-weight: 600; color: #1f2937; margin-bottom: 6px; }
.pl-empty { font-size: 12px; color: #9ca3af; padding: 10px 0; text-align: center; }
.pl-song-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid #f3f4f6;
}
.pl-song-row:last-child { border-bottom: none; }
.pl-song-info {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  cursor: pointer;
  border-radius: 4px;
  padding: 2px 4px;
  margin: -2px -4px;
  transition: background 0.15s;
}
.pl-song-info:hover { background: #fff7ed; }
.pl-song-info:hover .pl-song-title { color: #ea580c; }
.pl-song-title.playing { color: #ea580c; font-weight: 600; }
.pl-song-title { transition: color 0.15s; }
.pl-song-title { font-size: 13px; font-weight: 500; color: #1f2937; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pl-song-artist { font-size: 11px; color: #6b7280; }
.pl-song-actions { display: flex; gap: 4px; }

/* ============ 响应式：小屏侧栏折叠 ============ */
@media (max-width: 768px) {
  .music-layout {
    flex-direction: column;
  }
  .side-menu {
    width: 100%;
    flex-direction: row;
    overflow-x: auto;
  }
  .menu-item {
    flex-shrink: 0;
    white-space: nowrap;
  }

  /* 歌曲表格：操作列只显示图标 + 收紧单元格内边距，给标题腾空间 */
  .content-panel :deep(.el-table__cell) {
    padding: 6px 0 !important;
  }
  .content-panel :deep(.el-table__cell:first-child) {
    padding-left: 8px !important;
  }
  .content-panel :deep(.el-table__cell:last-child) {
    padding-right: 8px !important;
  }
  .content-panel :deep(.el-button-group .el-button) {
    padding: 4px 8px;
    min-width: 32px;
  }
  .content-panel :deep(.el-button-group .el-button .ops-label) {
    display: none;
  }
  /* 隐藏的空列宽：兜底，万一 isMobile 切换前 el-table 已 mount */
  .content-panel :deep(.is-hidden) {
    display: none;
  }

  /* 固定底栏：内容避让 + 调整播放器条内边距以适配小屏 */
  .has-player { padding-bottom: 110px; }
  .now-playing-bar { padding: 8px 12px; gap: 8px; bottom: 8px; left: 8px; right: 8px; }
  .np-audio { min-width: 160px !important; height: 32px !important; }
}

:global(html.dark .login-banner) {
  background: linear-gradient(135deg, rgb(67 32 20 / 0.72), rgb(72 43 25 / 0.72));
  border-color: rgb(194 122 64 / 0.55);
}
:global(html.dark .banner-icon) {
  background: rgb(var(--surface-2));
  color: #fb923c;
}
:global(html.dark .banner-title) { color: #fed7aa; }
:global(html.dark .banner-desc) { color: #fdba74; }

:global(html.dark .music-layout) {
  background: rgb(var(--surface-0));
  border-color: rgb(194 122 64 / 0.55);
}
:global(html.dark .side-menu) {
  background: rgb(var(--surface-1));
  border-color: rgb(194 122 64 / 0.45);
}
:global(html.dark .menu-item) {
  color: #fdba74;
}
:global(html.dark .menu-item:hover) {
  background: rgb(245 158 11 / 0.14);
  color: #fed7aa;
}
:global(html.dark .menu-item.active) {
  background: #c2410c;
  color: #fff7ed;
}
:global(html.dark .section-title) {
  color: rgb(var(--ink-800));
}
:global(html.dark .cell-title:hover) { background: rgb(245 158 11 / 0.12); }
:global(html.dark .cell-title:hover .cell-title-text),
:global(html.dark .cell-title.playing .cell-title-text),
:global(html.dark .cell-title:hover .cell-icon) { color: #fb923c; }
:global(html.dark .cell-icon) { color: rgb(var(--ink-400)); }

:global(html.dark .now-playing-bar) {
  background: rgb(var(--surface-1));
  border-color: rgb(194 122 64 / 0.55);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.36);
}
:global(html.dark .np-title) { color: rgb(var(--ink-800)); }
:global(html.dark .np-artist) { color: rgb(var(--ink-400)); }

:global(html.dark .playlist-card) {
  background: rgb(var(--surface-1));
  border-color: rgb(194 122 64 / 0.45);
}
:global(html.dark .playlist-card:hover) {
  background: rgb(var(--surface-2));
  border-color: #fb923c;
}
:global(html.dark .card-title) { color: #fed7aa; }
:global(html.dark .card-share-text),
:global(html.dark .card-desc) { color: #fdba74; }

:global(html.dark .upload-zone) {
  background: rgb(var(--surface-1));
  border-color: rgb(251 146 60 / 0.65);
}
:global(html.dark .upload-zone:hover) {
  background: rgb(var(--surface-2));
  border-color: #fb923c;
}
:global(html.dark .upload-title),
:global(html.dark .queue-title),
:global(html.dark .row-name),
:global(html.dark .summary-row) { color: #fed7aa; }
:global(html.dark .upload-desc),
:global(html.dark .row-size),
:global(html.dark .row-status),
:global(html.dark .cost-label) { color: #fdba74; }
:global(html.dark .upload-queue) {
  background: rgb(var(--surface-1));
  border-color: rgb(194 122 64 / 0.45);
}
:global(html.dark .queue-row) { border-color: rgb(194 122 64 / 0.35); }
:global(html.dark .upload-summary) {
  background: rgb(124 45 18 / 0.28);
  border-color: rgb(251 146 60 / 0.55);
}
:global(html.dark .quality-note) {
  background: rgb(6 78 59 / 0.35);
  border-color: rgb(52 211 153 / 0.45);
  color: #a7f3d0;
}
:global(html.dark .free-quota-bar) {
  background: rgb(20 83 45 / 0.28);
  border-color: rgb(74 222 128 / 0.4);
}
:global(html.dark .free-quota-header),
:global(html.dark .free-quota-delta) { color: #a7f3d0; }

:global(html.dark .pl-meta) {
  background: rgb(124 45 18 / 0.28);
}
:global(html.dark .pl-title) { color: #fed7aa; }
:global(html.dark .pl-section-title),
:global(html.dark .pl-song-title) { color: rgb(var(--ink-800)); }
:global(html.dark .pl-empty),
:global(html.dark .pl-song-artist) { color: rgb(var(--ink-400)); }
:global(html.dark .pl-song-row) { border-color: rgb(var(--border-default)); }
:global(html.dark .pl-song-info:hover) { background: rgb(245 158 11 / 0.12); }

:global(html.dark .content-panel .el-table) {
  --el-table-bg-color: rgb(var(--surface-1));
  --el-table-tr-bg-color: rgb(var(--surface-1));
  --el-table-header-bg-color: rgb(var(--surface-2));
  --el-table-row-hover-bg-color: rgb(var(--surface-2));
  --el-table-border-color: rgb(var(--border-default));
  --el-table-text-color: rgb(var(--ink-700));
  --el-table-header-text-color: rgb(var(--ink-800));
  background: rgb(var(--surface-1));
  color: rgb(var(--ink-700));
}
:global(html.dark .content-panel .el-table th.el-table__cell) {
  background: rgb(var(--surface-2));
  color: rgb(var(--ink-800));
}
:global(html.dark .content-panel .el-table tr),
:global(html.dark .content-panel .el-table td.el-table__cell) {
  background: rgb(var(--surface-1));
  border-color: rgb(var(--border-default));
  color: rgb(var(--ink-700));
}
:global(html.dark .content-panel .el-table--striped .el-table__body tr.el-table__row--striped td.el-table__cell) {
  background: rgb(var(--surface-2));
}
:global(html.dark .content-panel .el-table__body tr:hover > td.el-table__cell) {
  background: rgb(var(--surface-3));
}

:global(html.dark .el-dialog),
:global(html.dark .el-drawer) {
  background: rgb(var(--surface-0));
  color: rgb(var(--ink-700));
}
:global(html.dark .el-dialog__title),
:global(html.dark .el-drawer__header) {
  color: rgb(var(--ink-800));
}
</style>
