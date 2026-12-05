<script setup lang="ts">
import { reactive, ref, onMounted, onBeforeUnmount, computed, nextTick, watch } from 'vue'
import html2canvas from 'html2canvas'
import functionsRequest from '@/utils/functionsRequest'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import Refresh from '~icons/ep/refresh'
import Plus from '~icons/ep/plus'
import Edit from '~icons/ep/edit'
import Delete from '~icons/ep/delete'
import View from '~icons/ep/view'
import Document from '~icons/ep/document'
import CopyDocument from '~icons/ep/copy-document'
import MoreFilled from '~icons/ep/more-filled'
import Search from '~icons/ep/search'
// Markdown 渲染（详情页 + 编辑器实时预览共用同一份安全渲染器）
import { sanitizeCustomHtml } from '@/utils/sanitizeHtml'
import { renderSafeNoteMarkdown } from '@/utils/notesMarkdown'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const renderNoteHtml = (source: string) => sanitizeCustomHtml(renderSafeNoteMarkdown(source))

// 列表卡片用：把 Markdown 语法剥离成可读纯文本，避免在卡片里显示 #、* 等符号
const stripMarkdown = (text: string): string => {
  if (!text) return ''
  return text
    .replace(/```[\s\S]*?```/g, isEn.value ? ' [Code] ' : ' [代码] ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^\)]*\)/g, isEn.value ? ' [Image] ' : ' [图片] ')
    .replace(/\[([^\]]+)\]\([^\)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[*\-+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, '$1')
    .replace(/---+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

interface Note {
  id: string
  title: string
  content: string
  groupId: string | null
  createTime: string
  updateTime: string
}

interface NoteGroup {
  id: string
  uid?: string
  name: string
  color: string
  sortOrder?: number
  count?: number
  createTime?: string
  updateTime?: string
}

interface Pagination {
  total: number
  page: number
  pageSize: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

const info = reactive({
  title: '笔记备忘录',
})

const notes = ref<Note[]>([])
const currentNote = ref<Note | null>(null)
const searchQuery = ref('')
let searchTimer: ReturnType<typeof setTimeout> | null = null
let notesRequestId = 0
const isEditing = ref(false)
const showForm = ref(false)
const editingNoteId = ref<string | null>(null)

// ===== 分组相关状态 =====
const groups = ref<NoteGroup[]>([])
const ungroupedCount = ref(0)
const selectedGroup = ref<string>('all') // 'all' | 'ungrouped' | 具体 group id
const showGroupDialog = ref(false)
const groupDialogMode = ref<'add' | 'edit'>('add')
const editingGroupId = ref<string | null>(null)
const groupLoading = ref(false)
const groupForm = reactive({
  name: '',
  color: '#667eea',
  sortOrder: 0,
})

// 调色板：分组 dialog 里给用户快速选色（不要让用户敲 hex）
const colorPalette = [
  '#667eea', // 默认紫
  '#5a67d8', // 靛蓝
  '#4299e1', // 天蓝
  '#38b2ac', // 青绿
  '#48bb78', // 绿
  '#ecc94b', // 黄
  '#ed8936', // 橙
  '#f56565', // 红
  '#ed64a6', // 粉
  '#a0aec0', // 灰
]

// 分页相关数据
const pagination = ref<Pagination>({
  total: 0,
  page: 1,
  pageSize: 12,
  totalPages: 0,
  hasNext: false,
  hasPrev: false
})

const formData = reactive({
  title: '',
  content: '',
  groupId: null as string | null,
})

// loading 状态
const loading = ref(false)
const operationLoading = ref(false)
const shareLoading = ref(false)
const shareUrl = ref('')
const shareActive = ref(false)
const detailCaptureRef = ref<HTMLElement | null>(null)

// ===== 计算属性 =====

// 当前分组对象（用于卡片显示分组色）
function getGroupById(groupId: string | null | undefined): NoteGroup | undefined {
  if (!groupId) return undefined
  return groups.value.find(g => g.id === groupId)
}

// 总笔记数（来自分组聚合）
const totalNotesCount = computed(() => {
  const groupedTotal = groups.value.reduce((sum, g) => sum + (g.count || 0), 0)
  return groupedTotal + ungroupedCount.value
})

// 当前分组名称（用于头部副标题）
const currentGroupTitle = computed(() => {
  if (searchQuery.value.trim()) return isEn.value ? 'Search Results' : '搜索结果'
  if (selectedGroup.value === 'all') return isEn.value ? 'All Notes' : '全部笔记'
  if (selectedGroup.value === 'ungrouped') return isEn.value ? 'Ungrouped' : '未分组'
  const g = getGroupById(selectedGroup.value)
  return g?.name || (isEn.value ? 'All Notes' : '全部笔记')
})

// ===== 分组 API =====

async function fetchGroups() {
  try {
    groupLoading.value = true
    const response = await functionsRequest.get('/api/notes/groups')
    if (response.status === 200) {
      const data = response.data?.data || response.data
      groups.value = data?.groups || []
      ungroupedCount.value = data?.ungroupedCount || 0
    }
  } catch (error) {
    console.error('获取分组列表失败:', error)
    ElMessage.error(isEn.value ? 'Failed to load groups' : '获取分组列表失败')
  } finally {
    groupLoading.value = false
  }
}

function openAddGroupDialog() {
  groupDialogMode.value = 'add'
  editingGroupId.value = null
  groupForm.name = ''
  groupForm.color = '#667eea'
  groupForm.sortOrder = groups.value.length
  showGroupDialog.value = true
}

function openEditGroupDialog(group: NoteGroup) {
  groupDialogMode.value = 'edit'
  editingGroupId.value = group.id
  groupForm.name = group.name
  groupForm.color = group.color
  groupForm.sortOrder = group.sortOrder ?? 0
  showGroupDialog.value = true
}

async function submitGroupForm() {
  if (!groupForm.name.trim()) {
    ElMessage.warning(isEn.value ? 'Please enter a group name' : '请输入分组名称')
    return
  }
  try {
    operationLoading.value = true
    const payload = {
      name: groupForm.name.trim(),
      color: groupForm.color,
      sortOrder: groupForm.sortOrder,
    }
    if (groupDialogMode.value === 'add') {
      const response = await functionsRequest.post('/api/notes/groups', payload)
      if (response.status === 201) {
        ElMessage.success(isEn.value ? 'Group created' : '分组创建成功')
        showGroupDialog.value = false
        await fetchGroups()
      } else {
        ElMessage.error(isEn.value ? 'Failed to create group' : '分组创建失败')
      }
    } else {
      if (!editingGroupId.value) return
      const response = await functionsRequest.put(`/api/notes/groups/${editingGroupId.value}`, payload)
      if (response.status === 200) {
        ElMessage.success(isEn.value ? 'Group updated' : '分组更新成功')
        showGroupDialog.value = false
        await fetchGroups()
        // 刷新当前笔记列表（分组名变了不影响数据，但保持一致性）
        await fetchNotes(pagination.value.page, pagination.value.pageSize)
      } else {
        ElMessage.error(isEn.value ? 'Failed to update group' : '分组更新失败')
      }
    }
  } catch (error) {
    console.error('分组操作失败:', error)
    ElMessage.error(isEn.value ? 'Operation failed' : '操作失败')
  } finally {
    operationLoading.value = false
  }
}

async function deleteGroup(group: NoteGroup) {
  try {
    await ElMessageBox.confirm(
      isEn.value
        ? `Delete group “${group.name}”? Notes in this group will be moved to Ungrouped.`
        : `确定要删除分组「${group.name}」吗？该分组下的笔记会移到「未分组」。`,
      isEn.value ? 'Delete Group' : '删除分组',
      {
        confirmButtonText: isEn.value ? 'Confirm' : '确定',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
        type: 'warning',
      }
    )
  } catch {
    return // 用户取消
  }

  try {
    operationLoading.value = true
    const response = await functionsRequest.delete(`/api/notes/groups/${group.id}`)
    if (response.status === 200) {
      ElMessage.success(isEn.value ? 'Group deleted' : '分组删除成功')
      // 如果当前选中的就是这个分组，切到全部
      if (selectedGroup.value === group.id) {
        selectedGroup.value = 'all'
      }
      await fetchGroups()
      await fetchNotes(1, pagination.value.pageSize)
    } else {
      const msg = response.data?.error || (isEn.value ? 'Failed to delete group' : '分组删除失败')
      ElMessage.error(msg)
    }
  } catch (error: any) {
    console.error('分组删除失败:', error)
    const msg = error?.response?.data?.error || (isEn.value ? 'Failed to delete group' : '分组删除失败')
    ElMessage.error(msg)
  } finally {
    operationLoading.value = false
  }
}

// ===== 笔记 API =====

// 获取笔记列表（支持分页 + 分组过滤）
async function fetchNotes(page = 1, pageSize = 12) {
  const requestId = ++notesRequestId
  try {
    loading.value = true
    const response = await functionsRequest.get('/api/notes', {
      params: {
        page,
        pageSize,
        groupId: searchQuery.value.trim() ? 'all' : selectedGroup.value,
        q: searchQuery.value.trim() || undefined,
      }
    })
    if (response.status === 200 && requestId === notesRequestId) {
      const data = response.data
      notes.value = data.data || []
      if (data.pagination) {
        pagination.value = data.pagination
      }
    }
  } catch (error) {
    if (requestId === notesRequestId) {
      console.error('获取笔记列表失败:', error)
      ElMessage.error(isEn.value ? 'Failed to load notes' : '获取笔记列表失败')
    }
  } finally {
    if (requestId === notesRequestId) loading.value = false
  }
}

const handleSearchInput = () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    pagination.value.page = 1
    fetchNotes(1, pagination.value.pageSize)
  }, 400)
}

function clearSearch() {
  searchQuery.value = ''
  handleSearchInput()
}

// 分组切换处理
async function handleGroupChange(groupId: string) {
  selectedGroup.value = groupId
  pagination.value.page = 1
  await fetchNotes(1, pagination.value.pageSize)
}

// 分页变化处理
const handlePageChange = (page: number) => {
  fetchNotes(page, pagination.value.pageSize)
}

// 每页条数变化处理
const handleSizeChange = (pageSize: number) => {
  pagination.value.pageSize = pageSize
  fetchNotes(1, pageSize)
}

// 创建笔记
async function createNote() {
  if (!formData.title.trim() || !formData.content.trim()) {
    ElMessage.warning(isEn.value ? 'Title and content cannot be empty' : '标题和内容不能为空')
    return
  }

  try {
    operationLoading.value = true
    const response = await functionsRequest.post('/api/notes', {
      title: formData.title.trim(),
      content: formData.content.trim(),
      groupId: formData.groupId || null,
    })

    if (response.status === 201) {
      ElMessage.success(isEn.value ? 'Note created' : '创建成功')
      showForm.value = false
      resetForm()
      // 刷新分组计数和笔记
      await fetchGroups()
      await fetchNotes(pagination.value.page, pagination.value.pageSize)
    } else {
      ElMessage.error(isEn.value ? 'Failed to create note' : '创建失败')
    }
  } catch (error) {
    console.error('创建笔记失败:', error)
    ElMessage.error(isEn.value ? 'Failed to create note' : '创建失败')
  } finally {
    operationLoading.value = false
  }
}

// 修改更新笔记函数
async function updateNote() {
  if (!editingNoteId.value || !formData.title.trim() || !formData.content.trim()) {
    ElMessage.warning(isEn.value ? 'Title and content cannot be empty' : '标题和内容不能为空')
    return
  }

  try {
    operationLoading.value = true
    const response = await functionsRequest.put(`/api/notes/${editingNoteId.value}`, {
      title: formData.title.trim(),
      content: formData.content.trim(),
      groupId: formData.groupId,
    })

    if (response.status === 200) {
      ElMessage.success(isEn.value ? 'Note updated' : '更新成功')
      showForm.value = false
      isEditing.value = false
      editingNoteId.value = null
      resetForm()
      await fetchGroups()
      await fetchNotes(pagination.value.page, pagination.value.pageSize)
    } else {
      ElMessage.error(isEn.value ? 'Failed to update note' : '更新失败')
    }
  } catch (error) {
    console.error('更新笔记失败:', error)
    ElMessage.error(isEn.value ? 'Failed to update note' : '更新失败')
  } finally {
    operationLoading.value = false
  }
}

// 删除笔记
async function deleteNote(note: Note) {
  try {
    await ElMessageBox.confirm(
      isEn.value ? 'Are you sure you want to delete this note?' : '确定要删除这条笔记吗？',
      isEn.value ? 'Confirm' : '提示',
      {
        confirmButtonText: isEn.value ? 'Confirm' : '确定',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
        type: 'warning',
      }
    )
  } catch {
    return
  }

  try {
    operationLoading.value = true
    const response = await functionsRequest.delete(`/api/notes/${note.id}`)

    if (response.status === 200) {
      ElMessage.success(isEn.value ? 'Note deleted' : '删除成功')
      if (currentNote.value?.id === note.id) {
        currentNote.value = null
      }
      await fetchGroups()
      // 如果当前页没有数据且不是第一页，则跳转到上一页
      if (notes.value.length === 1 && pagination.value.page > 1) {
        await fetchNotes(pagination.value.page - 1, pagination.value.pageSize)
      } else {
        await fetchNotes(pagination.value.page, pagination.value.pageSize)
      }
    } else {
      ElMessage.error(isEn.value ? 'Failed to delete note' : '删除失败')
    }
  } catch (error) {
    console.error('删除笔记失败:', error)
    ElMessage.error(isEn.value ? 'Failed to delete note' : '删除失败')
  } finally {
    operationLoading.value = false
  }
}

// 编辑笔记
function editNote(note: Note) {
  isEditing.value = true
  editingNoteId.value = note.id
  formData.title = note.title
  formData.content = note.content
  formData.groupId = note.groupId
  showForm.value = true
}

// 查看笔记
function viewNote(note: Note) {
  if (isEditing.value) return

  currentNote.value = note
  shareUrl.value = ''
  shareActive.value = false
  showForm.value = false
  void loadShareStatus(note.id)
}

async function loadShareStatus(noteId: string) {
  try {
    const response = await functionsRequest.get(`/api/notes/${encodeURIComponent(noteId)}/share`)
    const status = response.data?.data ?? response.data
    shareActive.value = Boolean(status?.isActive)
    if (shareActive.value && typeof status?.token === 'string') {
      shareUrl.value = `${window.location.origin}/notes/share/${status.token}`
    }
  } catch {
    shareActive.value = false
    shareUrl.value = ''
  }
}

async function createShareLink() {
  if (!currentNote.value) return
  if (shareActive.value && !shareUrl.value) {
    try {
      await ElMessageBox.confirm(
        isEn.value ? 'Regenerating will immediately invalidate the previous share link. Continue?' : '重新生成后，之前的分享链接将立即失效。确定继续吗？',
        isEn.value ? 'Regenerate Share Link' : '重新生成分享链接',
        {
          confirmButtonText: isEn.value ? 'Regenerate' : '重新生成',
          cancelButtonText: isEn.value ? 'Cancel' : '取消',
          type: 'warning',
        }
      )
    } catch {
      return
    }
  }
  try {
    shareLoading.value = true
    const response = await functionsRequest.post(`/api/notes/${encodeURIComponent(currentNote.value.id)}/share`)
    const result = response.data?.data ?? response.data
    const token = result?.token
    if (typeof token !== 'string') throw new Error(isEn.value ? 'Failed to generate share link' : '分享链接生成失败')
    shareActive.value = true
    shareUrl.value = `${window.location.origin}/notes/share/${token}`
    await copyText(shareUrl.value, isEn.value ? 'Share link copied' : '分享链接已复制')
  } catch (error) {
    console.error('生成备忘录分享链接失败:', error)
    ElMessage.error(isEn.value ? 'Failed to generate share link' : '分享链接生成失败')
  } finally {
    shareLoading.value = false
  }
}

async function copyCurrentShareLink() {
  if (!shareUrl.value) {
    await createShareLink()
    return
  }
  await copyText(shareUrl.value, isEn.value ? 'Share link copied' : '分享链接已复制')
}

async function revokeShareLink() {
  if (!currentNote.value) return
  try {
    await ElMessageBox.confirm(
      isEn.value ? 'Disabling sharing will immediately invalidate existing share links. Continue?' : '关闭分享后，已有分享链接将立即失效。确定继续吗？',
      isEn.value ? 'Disable Sharing' : '关闭分享',
      {
        confirmButtonText: isEn.value ? 'Disable' : '关闭分享',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
        type: 'warning',
      }
    )
    shareLoading.value = true
    await functionsRequest.delete(`/api/notes/${encodeURIComponent(currentNote.value.id)}/share`)
    shareActive.value = false
    shareUrl.value = ''
    ElMessage.success(isEn.value ? 'Sharing disabled' : '分享已关闭')
  } catch (error: any) {
    if (error !== 'cancel' && error !== 'close') {
      console.error('关闭备忘录分享失败:', error)
      ElMessage.error(isEn.value ? 'Failed to disable sharing' : '关闭分享失败')
    }
  } finally {
    shareLoading.value = false
  }
}

async function exportNoteImage() {
  const note = currentNote.value
  const target = detailCaptureRef.value
  if (!note || !target) return
  try {
    shareLoading.value = true
    if (document.fonts?.ready) await document.fonts.ready
    const canvas = await html2canvas(target, { backgroundColor: '#ffffff', scale: 2, useCORS: false, allowTaint: false, logging: false })
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((value) => value ? resolve(value) : reject(new Error(isEn.value ? 'Failed to generate PNG' : 'PNG 生成失败')), 'image/png')
    })
    const safeTitle = note.title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 80) || (isEn.value ? 'note' : '备忘录')
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${safeTitle}.png`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    ElMessage.success(isEn.value ? 'Image exported' : '图片已导出')
  } catch (error) {
    console.error('导出备忘录图片失败:', error)
    ElMessage.error(isEn.value ? 'Failed to export image' : '图片导出失败')
  } finally {
    shareLoading.value = false
  }
}

// 新建笔记
function newNote() {
  currentNote.value = null
  isEditing.value = false
  resetForm()
  // 默认归到当前选中的分组（'all' 时归第一个分组）
  if (selectedGroup.value === 'all') {
    formData.groupId = groups.value[0]?.id || null
  } else if (selectedGroup.value === 'ungrouped') {
    formData.groupId = null
  } else {
    formData.groupId = selectedGroup.value
  }
  showForm.value = true
}

// 重置表单
function resetForm() {
  formData.title = ''
  formData.content = ''
  formData.groupId = null
}

// 通用复制方法：复制任意文本到剪贴板（含降级方案）
async function copyText(text: string, successMsg?: string) {
  const msg = successMsg ?? (isEn.value ? 'Copied to clipboard' : '已复制到剪贴板')
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.top = '-9999px'
      textarea.style.left = '-9999px'
      document.body.appendChild(textarea)
      textarea.focus()
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    ElMessage.success(msg)
  } catch (error) {
    console.error('复制失败:', error)
    ElMessage.error(isEn.value ? 'Copy failed, please copy manually' : '复制失败，请手动复制')
  }
}

// 复制笔记（标题 + 内容）
async function copyNote(note: Note) {
  const text = `${note.title}\n\n${note.content}`
  await copyText(text, isEn.value ? 'Title and content copied' : '已复制标题与内容')
}

// 仅复制笔记内容（不含标题）
async function copyNoteContent(note: Note) {
  await copyText(note.content, isEn.value ? 'Content copied' : '已复制内容')
}

// 格式化时间
const formatTime = (timeStr: string) => {
  return new Date(timeStr).toLocaleString(isEn.value ? 'en-US' : 'zh-CN')
}

// 计算属性
const showNoteDetail = computed(() =>
  currentNote.value !== null &&
  !showForm.value &&
  !isEditing.value
)

// 详情页 Markdown 渲染结果
const renderedDetailContent = computed(() =>
  currentNote.value ? renderNoteHtml(currentNote.value.content) : ''
)

// 编辑器实时预览：用同一份 markdown-it 实例渲染
const renderedFormPreview = computed(() => renderNoteHtml(formData.content))

// 工具栏：在 textarea 光标处插入 Markdown 语法
const textareaRef = ref<HTMLTextAreaElement | null>(null)

function insertAtCursor(before: string, after = '', placeholder = '') {
  const ta = textareaRef.value
  if (!ta) {
    formData.content += before + placeholder + after
    return
  }
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const selected = ta.value.substring(start, end) || placeholder
  const next =
    ta.value.substring(0, start) +
    before +
    selected +
    after +
    ta.value.substring(end)
  formData.content = next
  nextTick(() => {
    ta.focus()
    const insertedLen = before.length + selected.length + after.length
    const cursorPos = start + insertedLen
    if (!ta.value.substring(start, end) && placeholder) {
      ta.setSelectionRange(start + before.length, start + before.length + placeholder.length)
    } else {
      ta.setSelectionRange(cursorPos, cursorPos)
    }
  })
}

// 在行首插入前缀（标题 #、引用 >、列表 - 1.）：自动换行保证从新行开始
function insertLinePrefix(prefix: string, placeholder = '') {
  const ta = textareaRef.value
  if (!ta) {
    formData.content = prefix + placeholder + '\n' + formData.content
    return
  }
  const start = ta.selectionStart
  const value = ta.value
  const lineStart = value.lastIndexOf('\n', start - 1) + 1
  const currentLine = value.substring(lineStart)
  const used = currentLine.startsWith(prefix)
  const realPrefix = used ? '' : prefix
  const inserted = realPrefix + placeholder
  formData.content =
    value.substring(0, lineStart) +
    inserted +
    value.substring(lineStart)
  nextTick(() => {
    ta.focus()
    const selStart = lineStart + realPrefix.length
    const selEnd = selStart + placeholder.length
    ta.setSelectionRange(selStart, selEnd)
  })
}

const insertH1 = () => insertLinePrefix('# ', isEn.value ? 'Heading 1' : '一级标题')
const insertH2 = () => insertLinePrefix('## ', isEn.value ? 'Heading 2' : '二级标题')
const insertH3 = () => insertLinePrefix('### ', isEn.value ? 'Heading 3' : '三级标题')
const insertH4 = () => insertLinePrefix('#### ', isEn.value ? 'Heading 4' : '四级标题')
const insertBold = () => insertAtCursor('**', '**', isEn.value ? 'bold text' : '加粗文字')
const insertItalic = () => insertAtCursor('*', '*', isEn.value ? 'italic text' : '斜体文字')
const insertStrike = () => insertAtCursor('~~', '~~', isEn.value ? 'strikethrough' : '删除线')
const insertUnderline = () => insertAtCursor('<u>', '</u>', isEn.value ? 'underline' : '下划线')
const insertInlineCode = () => insertAtCursor('`', '`', 'code')
const insertCodeBlock = () => insertAtCursor('\n```\n', '\n```\n', '// code')
const insertQuote = () => insertLinePrefix('> ', isEn.value ? 'quote' : '引用文字')
const insertUl = () => insertLinePrefix('- ', isEn.value ? 'list item' : '列表项')
const insertOl = () => insertLinePrefix('1. ', isEn.value ? 'list item' : '列表项')
const insertHr = () => insertAtCursor('\n---\n', '', '')
const insertLink = () => insertAtCursor('[', '](https://)', isEn.value ? 'link text' : '链接文字')
const insertImage = () => insertAtCursor('![', '](https://)', isEn.value ? 'image alt' : '图片描述')
const insertTable = () => {
  if (isEn.value) {
    insertAtCursor('\n| Col 1 | Col 2 | Col 3 |\n| --- | --- | --- |\n| ', ' | Cell | Cell |\n', 'Cell')
  } else {
    insertAtCursor('\n| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| ', ' | 内容 | 内容 |\n', '内容')
  }
}

// 卡片顶部色条：根据笔记所在分组决定颜色（未分组则用灰色）
const groupColorOf = (note: Note): string => {
  const g = getGroupById(note.groupId)
  return g?.color || '#a0aec0'
}

// 详情页里也要显示分组
const detailGroup = computed(() =>
  currentNote.value ? getGroupById(currentNote.value.groupId) : null
)

// 监听 dialog 关闭时重置 groupDialogMode，避免下次打开状态错乱
watch(showGroupDialog, (val) => {
  if (!val) {
    groupDialogMode.value = 'add'
    editingGroupId.value = null
  }
})

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

onMounted(async () => {
  await fetchGroups()
  await fetchNotes()
})
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Notes & Memo' : '笔记备忘录'"></DetailHeader>

    <div class="notes-container">
      <!-- 操作栏 -->
      <div class="header-section">
        <div class="header-left">
          <div class="icon-wrapper">
            <el-icon class="header-icon"><Document /></el-icon>
          </div>
          <div>
            <h3 class="header-title">{{ currentGroupTitle }}</h3>
            <p class="header-subtitle">
              <template v-if="searchQuery.trim()">{{ isEn ? `Searching all groups · ${pagination.total} notes found` : `搜索全部分组 · 找到 ${pagination.total} 条笔记` }}</template>
              <template v-else>{{ isEn ? `${pagination.total} notes total` : `共 ${pagination.total} 条笔记` }}</template>
              <span v-if="!searchQuery.trim() && selectedGroup !== 'all'" class="filter-tag">
                {{ isEn ? `· filtered from ${totalNotesCount} total` : `· 已筛选自全部 ${totalNotesCount} 条` }}
              </span>
            </p>
          </div>
        </div>
        <div class="header-actions">
          <el-input
            v-model="searchQuery"
            class="notes-search"
            clearable
            maxlength="100"
            :placeholder="isEn ? 'Search titles or content across all groups' : '搜索所有分组的标题或内容'"
            :aria-label="isEn ? 'Search notes across all groups' : '搜索所有分组的备忘录'"
            @input="handleSearchInput"
            @clear="handleSearchInput"
          >
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <!-- 移动端：分组下拉 -->
          <el-select
            v-if="groups.length > 0 || ungroupedCount > 0"
            class="mobile-group-select"
            :model-value="selectedGroup"
            @change="handleGroupChange"
            size="default"
          >
            <el-option :label="isEn ? 'All' : '全部'" value="all" />
            <el-option
              v-for="g in groups"
              :key="g.id"
              :label="`${g.name} (${g.count || 0})`"
              :value="g.id"
            />
            <el-option
              v-if="ungroupedCount > 0"
              :label="isEn ? `Ungrouped (${ungroupedCount})` : `未分组 (${ungroupedCount})`"
              value="ungrouped"
            />
          </el-select>
          <el-button
            class="action-btn refresh-btn"
            @click="async () => { await fetchGroups(); await fetchNotes(pagination.page, pagination.pageSize) }"
            :icon="Refresh"
            :loading="loading"
            :disabled="loading"
            circle
          />
          <el-button
            class="action-btn create-btn"
            type="primary"
            @click="newNote"
            :icon="Plus"
          >
            {{ isEn ? 'New Note' : '新建笔记' }}
          </el-button>
        </div>
      </div>

      <!-- 主体：左侧分组侧边栏 + 右侧笔记列表 -->
      <div class="notes-layout">
        <!-- 分组侧边栏（桌面端） -->
        <aside class="groups-sidebar">
          <div class="sidebar-header">
            <span class="sidebar-title">{{ isEn ? 'Groups' : '分组' }}</span>
            <el-button
              :icon="Plus"
              size="small"
              circle
              plain
              @click="openAddGroupDialog"
              :title="isEn ? 'New Group' : '新建分组'"
            />
          </div>

          <!-- 全部 -->
          <div
            class="group-item"
            :class="{ 'is-active': selectedGroup === 'all' }"
            @click="handleGroupChange('all')"
          >
            <span class="group-color group-color-all" />
            <span class="group-name">{{ isEn ? 'All' : '全部' }}</span>
            <span class="group-count">{{ totalNotesCount }}</span>
          </div>

          <!-- 未分组（仅在有未分组笔记时显示） -->
          <div
            v-if="ungroupedCount > 0"
            class="group-item"
            :class="{ 'is-active': selectedGroup === 'ungrouped' }"
            @click="handleGroupChange('ungrouped')"
          >
            <span class="group-color group-color-none" />
            <span class="group-name">{{ isEn ? 'Ungrouped' : '未分组' }}</span>
            <span class="group-count">{{ ungroupedCount }}</span>
          </div>

          <!-- 分组列表 -->
          <div
            v-for="g in groups"
            :key="g.id"
            class="group-item"
            :class="{ 'is-active': selectedGroup === g.id }"
            @click="handleGroupChange(g.id)"
          >
            <span class="group-color" :style="{ background: g.color }" />
            <span class="group-name" :title="g.name">{{ g.name }}</span>
            <span class="group-count">{{ g.count || 0 }}</span>
            <span class="group-more-trigger" @click.stop>
              <el-dropdown trigger="click">
                <el-icon class="group-more"><MoreFilled /></el-icon>
                <template #dropdown>
                  <el-dropdown-item @click="openEditGroupDialog(g)">
                    <el-icon><Edit /></el-icon> {{ isEn ? 'Edit' : '编辑' }}
                  </el-dropdown-item>
                  <el-dropdown-item
                    v-if="g.name !== '默认'"
                    @click="deleteGroup(g)"
                    divided
                  >
                    <el-icon><Delete /></el-icon> {{ isEn ? 'Delete' : '删除' }}
                  </el-dropdown-item>
                </template>
              </el-dropdown>
            </span>
          </div>

          <div v-if="groups.length === 0 && !groupLoading" class="sidebar-empty">
            {{ isEn ? 'No groups' : '暂无分组' }}
          </div>
        </aside>

        <!-- 笔记列表 -->
        <div class="notes-main">
          <div v-loading="loading" class="notes-grid">
            <div v-if="notes.length === 0 && !loading" class="empty-state">
              <el-icon class="empty-icon"><Document /></el-icon>
              <h3 class="empty-title">
                {{ searchQuery.trim() ? (isEn ? 'No matching notes found' : '没有找到匹配的笔记') : (selectedGroup === 'all' ? (isEn ? 'No notes yet' : '暂无笔记') : (isEn ? 'No notes in this group' : '该分组下暂无笔记')) }}
              </h3>
              <p class="empty-desc">
                {{ searchQuery.trim() ? (isEn ? 'Try another keyword' : '试试其他关键词') : (selectedGroup === 'all' ? (isEn ? 'Start by creating your first note' : '开始创建你的第一条笔记吧') : (isEn ? 'Switch to All to view all notes, or create a new one here' : '切换到「全部」查看所有笔记，或在这里新建一条')) }}
              </p>
              <el-button v-if="searchQuery.trim()" @click="clearSearch">{{ isEn ? 'Clear Search' : '清空搜索' }}</el-button>
              <el-button v-else type="primary" @click="newNote" :icon="Plus">{{ isEn ? 'Create Note' : '创建笔记' }}</el-button>
            </div>

            <div
              v-for="note in notes"
              :key="note.id"
              class="note-card"
              :class="{ 'note-active': currentNote?.id === note.id }"
              :style="{ '--group-color': groupColorOf(note) }"
              @click="viewNote(note)"
            >
              <div class="note-card-strip" />
              <h4 class="note-title" :title="note.title">{{ note.title }}</h4>
              <div class="note-actions">
                <el-button
                  class="action-icon copy-icon"
                  size="small"
                  type="success"
                  :icon="CopyDocument"
                  @click.stop="copyNote(note)"
                  circle
                  plain
                />
                <el-button
                  class="action-icon"
                  size="small"
                  :icon="View"
                  @click.stop="viewNote(note)"
                  circle
                  plain
                />
                <el-button
                  class="action-icon edit-icon"
                  size="small"
                  type="primary"
                  :icon="Edit"
                  :loading="operationLoading"
                  :disabled="operationLoading"
                  @click.stop="editNote(note)"
                  circle
                  plain
                />
                <el-button
                  class="action-icon delete-icon"
                  size="small"
                  type="danger"
                  :icon="Delete"
                  :loading="operationLoading"
                  :disabled="operationLoading"
                  @click.stop="deleteNote(note)"
                  circle
                  plain
                />
              </div>

              <div class="note-content">
                <p class="note-text">{{ stripMarkdown(note.content) }}</p>
              </div>

              <div class="note-footer">
                <div class="note-time">
                  <span class="time-label">{{ isEn ? 'Updated' : '更新于' }}</span>
                  <span class="time-value">{{ formatTime(note.updateTime) }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 分页组件：只有一页时不渲染，避免出现无意义的翻页/跳页控件 -->
          <div v-if="pagination.totalPages > 1" class="pagination-wrapper">
            <el-pagination
              v-model:current-page="pagination.page"
              v-model:page-size="pagination.pageSize"
              :page-sizes="[6, 12, 24, 48]"
              :total="pagination.total"
              layout="total, sizes, prev, pager, next, jumper"
              background
              @size-change="handleSizeChange"
              @current-change="handlePageChange"
              class="custom-pagination"
            />
          </div>
        </div>
      </div>

      <!-- 笔记表单 -->
      <el-dialog
        v-model="showForm"
        :title="isEditing ? (isEn ? 'Edit Note' : '编辑笔记') : (isEn ? 'New Note' : '新建笔记')"
        width="95%"
        max-width="960px"
        class="note-dialog"
        @close="isEditing = false"
        destroy-on-close
      >
        <div class="form-container">
          <el-form :model="formData" label-position="top">
            <el-form-item :label="isEn ? 'Title' : '笔记标题'" required class="form-item">
              <el-input
                v-model="formData.title"
                :placeholder="isEn ? 'Enter note title' : '请输入笔记标题'"
                size="large"
                class="title-input"
              />
            </el-form-item>
            <el-form-item :label="isEn ? 'Group' : '所属分组'" class="form-item">
              <el-select
                v-model="formData.groupId"
                :placeholder="isEn ? 'Select a group (defaults to Default)' : '选择分组（不选则归入「默认」）'"
                class="group-select"
                clearable
              >
                <el-option
                  v-for="g in groups"
                  :key="g.id"
                  :label="g.name"
                  :value="g.id"
                >
                  <span class="group-option-dot" :style="{ background: g.color }" />
                  {{ g.name }}
                  <span class="group-option-count">{{ g.count || 0 }}</span>
                </el-option>
              </el-select>
            </el-form-item>
            <el-form-item :label="isEn ? 'Content (Markdown supported)' : '笔记内容（支持 Markdown）'" required class="form-item">
              <div class="content-editor">
                <div class="editor-split">
                  <div class="editor-pane editor-pane-input">
                    <div class="pane-label">{{ isEn ? 'Markdown Source' : 'Markdown 源码' }}</div>
                    <div class="editor-toolbar">
                      <el-button-group class="toolbar-group">
                        <el-button size="small" plain @click="insertH1" :title="isEn ? 'Heading 1' : '一级标题'">H1</el-button>
                        <el-button size="small" plain @click="insertH2" :title="isEn ? 'Heading 2' : '二级标题'">H2</el-button>
                        <el-button size="small" plain @click="insertH3" :title="isEn ? 'Heading 3' : '三级标题'">H3</el-button>
                        <el-button size="small" plain @click="insertH4" :title="isEn ? 'Heading 4' : '四级标题'">H4</el-button>
                      </el-button-group>
                      <el-button-group class="toolbar-group">
                        <el-button size="small" plain @click="insertBold" :title="isEn ? 'Bold' : '加粗'"><strong>B</strong></el-button>
                        <el-button size="small" plain @click="insertItalic" :title="isEn ? 'Italic' : '斜体'"><em>I</em></el-button>
                        <el-button size="small" plain @click="insertStrike" :title="isEn ? 'Strikethrough' : '删除线'"><s>S</s></el-button>
                        <el-button size="small" plain @click="insertUnderline" :title="isEn ? 'Underline' : '下划线'"><u>U</u></el-button>
                      </el-button-group>
                      <el-button-group class="toolbar-group">
                        <el-button size="small" plain @click="insertLink" :title="isEn ? 'Link' : '链接'">{{ isEn ? '🔗 Link' : '🔗 链接' }}</el-button>
                        <el-button size="small" plain @click="insertImage" :title="isEn ? 'Image' : '图片'">{{ isEn ? '🖼 Image' : '🖼 图片' }}</el-button>
                      </el-button-group>
                      <el-button-group class="toolbar-group">
                        <el-button size="small" plain @click="insertInlineCode" :title="isEn ? 'Inline Code' : '行内代码'">`code`</el-button>
                        <el-button size="small" plain @click="insertCodeBlock" :title="isEn ? 'Code Block' : '代码块'">{{ isEn ? '{ } Code' : '{ } 代码块' }}</el-button>
                        <el-button size="small" plain @click="insertQuote" :title="isEn ? 'Quote' : '引用'">{{ isEn ? '❝ Quote' : '❝ 引用' }}</el-button>
                      </el-button-group>
                      <el-button-group class="toolbar-group">
                        <el-button size="small" plain @click="insertUl" :title="isEn ? 'Bullet List' : '无序列表'">{{ isEn ? '• List' : '• 列表' }}</el-button>
                        <el-button size="small" plain @click="insertOl" :title="isEn ? 'Numbered List' : '有序列表'">{{ isEn ? '1. List' : '1. 列表' }}</el-button>
                        <el-button size="small" plain @click="insertHr" :title="isEn ? 'Divider' : '分割线'">{{ isEn ? '— Divider' : '— 分割线' }}</el-button>
                        <el-button size="small" plain @click="insertTable" :title="isEn ? 'Table' : '表格'">{{ isEn ? '⊞ Table' : '⊞ 表格' }}</el-button>
                      </el-button-group>
                    </div>
                    <textarea
                      ref="textareaRef"
                      v-model="formData.content"
                      class="editor-textarea"
                      :placeholder="isEn ? 'Write Markdown here…\n\n# Heading\n**Bold** *Italic*\n- List item\n> Quote\n```js\nconsole.log(1)\n```' : '在此输入 Markdown 内容…\n\n# 标题\n**加粗** *斜体*\n- 列表项\n> 引用\n```js\nconsole.log(1)\n```'"
                      spellcheck="false"
                    />
                  </div>
                  <div class="editor-pane editor-pane-preview">
                    <div class="pane-label">{{ isEn ? 'Live Preview' : '实时预览' }}</div>
                    <div class="editor-preview markdown-body">
                      <div v-if="!formData.content" class="preview-empty-hint">
                        {{ isEn ? 'Type Markdown on the left for a live preview on the right…' : '在左侧输入 Markdown 内容，右侧会实时渲染…' }}<br />
                        {{ isEn ? 'Examples: ' : '示例：' }}<code>{{ isEn ? '# Heading' : '# 标题' }}</code> <code>{{ isEn ? '**Bold**' : '**加粗**' }}</code> <code>{{ isEn ? '- List' : '- 列表' }}</code> <code>{{ isEn ? '> Quote' : '> 引用' }}</code>
                      </div>
                      <div v-else v-html="renderedFormPreview"></div>
                    </div>
                  </div>
                </div>
              </div>
            </el-form-item>
          </el-form>
        </div>
        <template #footer>
          <div class="dialog-footer">
            <el-button
              size="large"
              :disabled="operationLoading"
              @click="showForm = false; isEditing = false"
            >
              {{ isEn ? 'Cancel' : '取消' }}
            </el-button>
            <el-button
              type="primary"
              size="large"
              :loading="operationLoading"
              :disabled="operationLoading"
              @click="isEditing ? updateNote() : createNote()"
            >
              {{ isEditing ? (isEn ? 'Save Changes' : '保存修改') : (isEn ? 'Create Note' : '创建笔记') }}
            </el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 分组管理对话框 -->
      <el-dialog
        v-model="showGroupDialog"
        :title="groupDialogMode === 'add' ? (isEn ? 'New Group' : '新建分组') : (isEn ? 'Edit Group' : '编辑分组')"
        width="90%"
        max-width="480px"
        class="group-dialog"
        destroy-on-close
      >
        <el-form :model="groupForm" label-position="top" @submit.prevent="submitGroupForm">
          <el-form-item :label="isEn ? 'Group Name' : '分组名称'" required>
            <el-input
              v-model="groupForm.name"
              :placeholder="isEn ? 'e.g. Work / Study / Ideas' : '例如：工作 / 学习 / 灵感'"
              maxlength="50"
              show-word-limit
            />
          </el-form-item>
          <el-form-item :label="isEn ? 'Group Color' : '分组颜色'">
            <div class="color-picker">
              <div
                v-for="c in colorPalette"
                :key="c"
                class="color-swatch"
                :class="{ 'is-active': groupForm.color === c }"
                :style="{ background: c }"
                @click="groupForm.color = c"
              />
              <el-color-picker v-model="groupForm.color" size="small" class="custom-color-picker" />
            </div>
          </el-form-item>
          <el-form-item :label="isEn ? 'Sort Order' : '排序值'" v-if="groupDialogMode === 'edit'">
            <el-input-number
              v-model="groupForm.sortOrder"
              :min="0"
              :max="999"
              size="default"
            />
            <span class="form-hint">{{ isEn ? 'Smaller numbers appear first' : '数字越小排序越靠前' }}</span>
          </el-form-item>
        </el-form>
        <template #footer>
          <div class="dialog-footer">
            <el-button :disabled="operationLoading" @click="showGroupDialog = false">{{ isEn ? 'Cancel' : '取消' }}</el-button>
            <el-button
              type="primary"
              :loading="operationLoading"
              :disabled="operationLoading"
              native-type="submit"
            >
              {{ groupDialogMode === 'add' ? (isEn ? 'Create' : '创建') : (isEn ? 'Save' : '保存') }}
            </el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 笔记详情 -->
      <el-dialog
        v-model="showNoteDetail"
        :title="isEn ? 'Note Details' : '笔记详情'"
        width="90%"
        max-width="700px"
        class="detail-dialog"
        @close="currentNote = null"
        destroy-on-close
      >
          <div v-if="currentNote" class="detail-container">
          <div class="detail-header">
            <div class="detail-title-row">
              <h2 class="detail-title">{{ currentNote.title }}</h2>
              <div class="detail-copy-actions">
                <el-button
                  class="detail-copy-btn"
                  size="default"
                  type="success"
                  :icon="CopyDocument"
                  plain
                  @click="currentNote && copyNoteContent(currentNote)"
                >
                  {{ isEn ? 'Copy Content' : '复制内容' }}
                </el-button>
                <el-button
                  class="detail-copy-btn"
                  size="default"
                  type="primary"
                  :icon="CopyDocument"
                  @click="currentNote && copyNote(currentNote)"
                >
                  {{ isEn ? 'Copy All' : '复制全部' }}
                </el-button>
                <el-button
                  class="detail-copy-btn"
                  size="default"
                  :loading="shareLoading"
                  @click="exportNoteImage"
                >
                  {{ isEn ? 'Export Image' : '导出图片' }}
                </el-button>
                <el-button
                  class="detail-copy-btn"
                  size="default"
                  type="success"
                  :loading="shareLoading"
                  @click="copyCurrentShareLink"
                >
                  {{ shareActive && !shareUrl ? (isEn ? 'Regenerate Share Link' : '重新生成分享链接') : (isEn ? 'Copy Share Link' : '复制分享链接') }}
                </el-button>
                <el-button
                  v-if="shareActive && shareUrl"
                  class="detail-copy-btn"
                  size="default"
                  type="primary"
                  plain
                  :loading="shareLoading"
                  @click="copyText(shareUrl, isEn ? 'Share link copied' : '分享链接已复制')"
                >
                  {{ isEn ? 'Copy Current Link' : '复制当前链接' }}
                </el-button>
                <span v-else-if="shareActive && !shareUrl" class="share-status-hint">
                  {{ isEn ? 'Legacy share link requires regeneration' : '旧分享需重新生成' }}
                </span>
                <el-button
                  v-if="shareActive"
                  class="detail-copy-btn"
                  size="default"
                  type="danger"
                  plain
                  :loading="shareLoading"
                  @click="revokeShareLink"
                >
                  {{ isEn ? 'Disable Sharing' : '关闭分享' }}
                </el-button>
              </div>
            </div>
            <div class="detail-meta">
              <span class="meta-item">
                <el-icon><Document /></el-icon>
                {{ isEn ? 'Created' : '创建于' }} {{ formatTime(currentNote.createTime) }}
              </span>
              <span class="meta-item">
                <el-icon><Edit /></el-icon>
                {{ isEn ? 'Updated' : '更新于' }} {{ formatTime(currentNote.updateTime) }}
              </span>
              <span v-if="detailGroup" class="meta-item">
                <span class="meta-group-dot" :style="{ background: detailGroup.color }" />
                {{ detailGroup.name }}
              </span>
            </div>
          </div>

          <div ref="detailCaptureRef" class="detail-content">
            <div class="content-wrapper">
              <div class="markdown-body" v-html="renderedDetailContent"></div>
            </div>
          </div>
        </div>
        <template #footer>
          <div class="dialog-footer">
            <el-button size="large" @click="currentNote = null">{{ isEn ? 'Close' : '关闭' }}</el-button>
            <el-button
              type="primary"
              size="large"
              :icon="Edit"
              @click="currentNote && editNote(currentNote)"
            >
              {{ isEn ? 'Edit Note' : '编辑笔记' }}
            </el-button>
          </div>
        </template>
      </el-dialog>
    </div>

    <!-- desc -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <el-text>
        {{ isEn ? 'Online cloud notes with Markdown support including headings, lists, quotes, code blocks, tables, bold, italic, and links. Securely synced in the cloud for ideas, todos, and study notes, with live split-pane preview and custom groups (Work, Study, Ideas, etc.).' : '在线笔记记录工具，支持 Markdown 格式：可使用标题、列表、引用、代码块、表格、加粗、斜体、链接等元素排版。数据安全存储在云端，随时记录想法、待办事项、学习笔记等，所见即所得编辑，实时同步。可创建多个分组（工作 / 学习 / 灵感等）对笔记进行分类管理。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
/* 主容器样式 */
.notes-container {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 24px;
  padding: 32px;
  min-height: 600px;
  position: relative;
  overflow: hidden;
}

.notes-container::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 24px;
  z-index: 0;
}

.notes-container > * {
  position: relative;
  z-index: 1;
}

/* 头部样式 */
.header-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(20px);
  padding: 24px;
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.icon-wrapper {
  width: 60px;
  height: 60px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 16px rgba(102, 126, 234, 0.3);
}

.header-icon {
  font-size: 28px;
  color: white;
}

.header-title {
  font-size: 28px;
  font-weight: 700;
  color: #1a202c;
  margin: 0;
  background: linear-gradient(135deg, #667eea, #764ba2);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.header-subtitle {
  font-size: 16px;
  color: #718096;
  margin: 4px 0 0 0;
}

.filter-tag {
  margin-left: 4px;
  font-size: 13px;
  color: #a0aec0;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.notes-search {
  width: min(320px, 100%);
}

/* 移动端分组下拉：默认隐藏在桌面端 */
.mobile-group-select {
  display: none;
}

.action-btn {
  border: none;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.refresh-btn {
  background: rgba(255, 255, 255, 0.9);
  color: #667eea;
}

.refresh-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 25px rgba(102, 126, 234, 0.2);
}

.create-btn {
  background: linear-gradient(135deg, #667eea, #764ba2);
  border: none;
  padding: 12px 24px;
  font-weight: 600;
}

.create-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4);
}

/* 主体两栏布局 */
.notes-layout {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 24px;
  align-items: start;
}

/* 分组侧边栏 */
.groups-sidebar {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(20px);
  border-radius: 20px;
  padding: 16px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
  position: sticky;
  top: 24px;
  max-height: calc(100vh - 48px);
  overflow-y: auto;
}

.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 8px 12px;
  border-bottom: 1px solid #e2e8f0;
  margin-bottom: 8px;
}

.sidebar-title {
  font-size: 14px;
  font-weight: 600;
  color: #718096;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

.sidebar-empty {
  padding: 24px 8px;
  text-align: center;
  color: #a0aec0;
  font-size: 13px;
}

.group-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 14px;
  color: #2d3748;
  margin-bottom: 2px;
  position: relative;
}

.group-item:hover {
  background: rgba(102, 126, 234, 0.06);
}

.group-item.is-active {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.12), rgba(118, 75, 162, 0.12));
  color: #667eea;
  font-weight: 600;
}

.group-color {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
}

.group-color-all {
  background: linear-gradient(135deg, #667eea, #764ba2);
}

.group-color-none {
  background: repeating-linear-gradient(
    45deg,
    #cbd5e0,
    #cbd5e0 2px,
    #e2e8f0 2px,
    #e2e8f0 4px
  );
}

.group-name {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.group-more-trigger {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  cursor: default;
}

.group-more-trigger :deep(.el-dropdown) {
  display: flex;
}

.group-count {
  font-size: 12px;
  color: #a0aec0;
  background: rgba(160, 174, 192, 0.15);
  padding: 2px 8px;
  border-radius: 10px;
  min-width: 24px;
  text-align: center;
  flex-shrink: 0;
}

.group-item.is-active .group-count {
  background: rgba(102, 126, 234, 0.15);
  color: #667eea;
}

.group-more {
  font-size: 14px;
  color: #cbd5e0;
  opacity: 0;
  transition: opacity 0.2s ease;
  cursor: pointer;
}

.group-item:hover .group-more,
.group-item.is-active .group-more {
  opacity: 1;
}

.group-more:hover {
  color: #667eea;
}

/* 笔记主体区 */
.notes-main {
  min-width: 0;
}

.notes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 24px;
  margin-bottom: 32px;
}

.empty-state {
  grid-column: 1 / -1;
  text-align: center;
  padding: 80px 20px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(20px);
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
}

.empty-icon {
  font-size: 64px;
  color: #cbd5e0;
  margin-bottom: 24px;
}

.empty-title {
  font-size: 24px;
  font-weight: 600;
  color: #2d3748;
  margin: 0 0 12px 0;
}

.empty-desc {
  font-size: 16px;
  color: #718096;
  margin: 0 0 32px 0;
}

/* 笔记卡片 */
.note-card {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(20px);
  border-radius: 20px;
  padding: 24px;
  padding-top: 20px; /* 让顶部色条更显眼 */
  cursor: pointer;
  transition: all 0.3s ease;
  border: 2px solid transparent;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
  position: relative;
  overflow: hidden;
}

.note-card-strip {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 4px;
  background: var(--group-color, #667eea);
  border-radius: 20px 20px 0 0;
}

.note-card:hover {
  transform: translateY(-8px);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
  border-color: var(--group-color, #667eea);
}

.note-active {
  border-color: var(--group-color, #667eea);
  background: rgba(255, 255, 255, 0.98);
}

.note-title {
  font-size: 18px;
  font-weight: 600;
  color: #1a202c;
  margin: 0 0 8px 0;
  line-height: 1.4;
  word-break: break-word;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.note-actions {
  display: flex;
  gap: 2px;
  justify-content: flex-end;
  margin-bottom: 8px;
}

.action-icon {
  width: 22px;
  height: 22px;
  min-height: 22px;
  padding: 0;
  border: none;
  background: transparent;
  transition: all 0.2s ease;
}

.action-icon :deep(.el-icon) {
  font-size: 13px;
}

.action-icon:hover {
  transform: scale(1.1);
}

.edit-icon:hover {
  background: rgba(102, 126, 234, 0.1);
}

.delete-icon:hover {
  background: rgba(245, 101, 101, 0.1);
}

.copy-icon:hover {
  background: rgba(72, 187, 120, 0.1);
}

.note-content {
  margin-bottom: 16px;
}

.note-text {
  color: #4a5568;
  font-size: 14px;
  line-height: 1.6;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.note-footer {
  border-top: 1px solid #e2e8f0;
  padding-top: 16px;
}

.note-time {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.time-label {
  color: #a0aec0;
}

.time-value {
  color: #667eea;
  font-weight: 500;
}

/* 弹窗样式 */
:deep(.note-dialog .el-dialog) {
  border-radius: 20px;
  overflow: hidden;
}

:deep(.note-dialog .el-dialog__header) {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
  padding: 24px 32px;
  border-bottom: none;
}

:deep(.note-dialog .el-dialog__title) {
  font-size: 20px;
  font-weight: 600;
}

:deep(.note-dialog .el-dialog__body) {
  padding: 32px;
  background: #f8fafc;
}

.form-container {
  max-width: 100%;
}

.form-item {
  margin-bottom: 24px;
}

:deep(.form-item .el-form-item__label) {
  font-size: 16px;
  font-weight: 600;
  color: #2d3748;
  margin-bottom: 8px;
}

:deep(.title-input .el-input__wrapper) {
  border-radius: 12px;
  padding: 16px;
  font-size: 16px;
  border: 2px solid #e2e8f0;
  transition: all 0.3s ease;
}

:deep(.title-input .el-input__wrapper:hover) {
  border-color: #667eea;
}

:deep(.title-input .el-input__wrapper.is-focus) {
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.group-select {
  width: 100%;
}

:deep(.group-select .el-select__wrapper) {
  border-radius: 12px;
  padding: 8px 16px;
  border: 2px solid #e2e8f0;
}

.group-option-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 8px;
  vertical-align: middle;
}

.group-option-count {
  float: right;
  color: #a0aec0;
  font-size: 13px;
}

/* Markdown 编辑器：左 textarea + 右实时预览 */
.content-editor {
  width: 100%;
  border-radius: 12px;
  overflow: hidden;
  border: 2px solid #e2e8f0;
  transition: border-color 0.3s ease;
}

.content-editor:hover,
.content-editor:focus-within {
  border-color: #667eea;
}

.editor-split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: 480px;
}

.editor-pane {
  display: flex;
  flex-direction: column;
  min-height: 480px;
  min-width: 0;
}

.editor-pane-input {
  background: #fafbfc;
  border-right: 1px solid #e2e8f0;
}

.editor-pane-preview {
  background: #ffffff;
}

.pane-label {
  flex-shrink: 0;
  padding: 8px 16px;
  font-size: 12px;
  font-weight: 600;
  color: #667eea;
  background: rgba(102, 126, 234, 0.06);
  border-bottom: 1px solid #e2e8f0;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

.editor-pane-preview .pane-label {
  background: rgba(118, 75, 162, 0.06);
  color: #764ba2;
}

.editor-toolbar {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.6);
  border-bottom: 1px solid #e2e8f0;
}

.toolbar-group {
  display: inline-flex !important;
}

:deep(.editor-toolbar .el-button) {
  padding: 4px 10px !important;
  min-height: 28px !important;
  font-size: 12px !important;
  font-weight: 600 !important;
  border-color: rgba(102, 126, 234, 0.2) !important;
  color: #4a5568 !important;
  background: #ffffff !important;
  transition: all 0.2s ease !important;
}

:deep(.editor-toolbar .el-button:hover) {
  border-color: #667eea !important;
  color: #667eea !important;
  background: rgba(102, 126, 234, 0.06) !important;
  transform: translateY(-1px);
}

:deep(.editor-toolbar .el-button + .el-button) {
  margin-left: -1px !important;
}

:deep(.editor-toolbar .el-button:first-child) {
  border-top-right-radius: 0 !important;
  border-bottom-right-radius: 0 !important;
}

:deep(.editor-toolbar .el-button:last-child) {
  border-top-left-radius: 0 !important;
  border-bottom-left-radius: 0 !important;
}

:deep(.editor-toolbar .toolbar-group + .toolbar-group .el-button:first-child) {
  border-top-left-radius: 6px !important;
  border-bottom-left-radius: 6px !important;
}

.editor-textarea {
  flex: 1;
  width: 100%;
  border: none;
  outline: none;
  resize: none;
  padding: 16px;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 14px;
  line-height: 1.6;
  color: #1a202c;
  background: transparent;
  box-sizing: border-box;
  min-height: 0;
}

.editor-textarea:focus {
  background: #ffffff;
}

.editor-preview {
  flex: 1;
  padding: 16px 20px;
  overflow-y: auto;
  font-size: 14px;
  line-height: 1.7;
  min-height: 0;
}

.preview-empty-hint {
  color: #a0aec0;
  font-size: 13px;
  text-align: center;
  font-style: italic;
  line-height: 1.8;
}

.preview-empty-hint code {
  background: rgba(102, 126, 234, 0.08);
  color: #667eea;
  padding: 1px 6px;
  border-radius: 4px;
  font-style: normal;
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 12px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 16px;
  padding: 24px 32px;
  background: #f8fafc;
}

/* 分组对话框 */
:deep(.group-dialog .el-dialog) {
  border-radius: 16px;
  overflow: hidden;
}

:deep(.group-dialog .el-dialog__header) {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
  padding: 20px 24px;
  margin-right: 0;
}

:deep(.group-dialog .el-dialog__title) {
  color: white;
  font-weight: 600;
}

:deep(.group-dialog .el-dialog__body) {
  padding: 24px;
  background: #f8fafc;
}

.color-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.color-swatch {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 2px solid transparent;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.color-swatch:hover {
  transform: scale(1.1);
}

.color-swatch.is-active {
  border-color: #1a202c;
  transform: scale(1.05);
}

.custom-color-picker {
  margin-left: 8px;
}

.form-hint {
  margin-left: 12px;
  color: #a0aec0;
  font-size: 13px;
}

/* 详情弹窗样式 */
:deep(.detail-dialog .el-dialog) {
  border-radius: 20px;
  overflow: hidden;
}

:deep(.detail-dialog .el-dialog__header) {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
  padding: 24px 32px;
}

:deep(.detail-dialog .el-dialog__body) {
  padding: 0;
  background: #f8fafc;
}

.detail-container {
  min-height: 400px;
}

.detail-header {
  padding: 32px;
  background: white;
  border-bottom: 1px solid #e2e8f0;
}

.detail-title {
  font-size: 24px;
  font-weight: 700;
  color: #1a202c;
  margin: 0 0 16px 0;
  line-height: 1.3;
  word-break: break-word;
  overflow-wrap: break-word;
  hyphens: auto;
}

.detail-title-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 16px;
}

.detail-title-row .detail-title {
  margin: 0;
  flex: 1;
}

.detail-copy-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.detail-copy-btn {
  font-weight: 500;
  transition: transform 0.3s ease;
}

.detail-copy-btn:hover {
  transform: translateY(-2px);
}

.detail-meta {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #718096;
}

.meta-item .el-icon {
  color: #667eea;
}

.meta-group-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.detail-content {
  padding: 32px;
}

.content-wrapper {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05);
}

.markdown-body {
  color: #2d3748;
  font-size: 15px;
  line-height: 1.7;
  word-break: break-word;
}

.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3),
.markdown-body :deep(h4),
.markdown-body :deep(h5),
.markdown-body :deep(h6) {
  margin: 1em 0 0.6em;
  font-weight: 700;
  line-height: 1.3;
  color: #1a202c;
}

.markdown-body :deep(h1) { font-size: 1.8em; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.3em; }
.markdown-body :deep(h2) { font-size: 1.5em; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.3em; }
.markdown-body :deep(h3) { font-size: 1.25em; }
.markdown-body :deep(h4) { font-size: 1.1em; }
.markdown-body :deep(h5) { font-size: 1em; }
.markdown-body :deep(h6) { font-size: 0.9em; color: #4a5568; }

.markdown-body :deep(p) {
  margin: 0.6em 0;
}

.markdown-body :deep(ul),
.markdown-body :deep(ol) {
  margin: 0.6em 0;
  padding-left: 1.8em;
}

.markdown-body :deep(li) {
  margin: 0.25em 0;
}

.markdown-body :deep(blockquote) {
  margin: 0.8em 0;
  padding: 0.4em 1em;
  border-left: 4px solid #667eea;
  background: #f7fafc;
  color: #4a5568;
  border-radius: 0 6px 6px 0;
}

.markdown-body :deep(blockquote > :first-child) { margin-top: 0; }
.markdown-body :deep(blockquote > :last-child) { margin-bottom: 0; }

.markdown-body :deep(code) {
  background-color: #f3f4f6;
  padding: 0.15em 0.4em;
  border-radius: 4px;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 0.9em;
  color: #db2777;
}

.markdown-body :deep(pre) {
  background-color: #f6f8fa;
  padding: 16px;
  border-radius: 8px;
  overflow-x: auto;
  margin: 0.8em 0;
  border: 1px solid #e2e8f0;
  line-height: 1.5;
}

.markdown-body :deep(pre code) {
  background-color: transparent;
  padding: 0;
  color: inherit;
  font-size: 0.875em;
}

.markdown-body :deep(a) {
  color: #667eea;
  text-decoration: none;
  border-bottom: 1px solid rgba(102, 126, 234, 0.3);
  transition: all 0.2s ease;
}

.markdown-body :deep(a:hover) {
  color: #5a67d8;
  border-bottom-color: #5a67d8;
}

.markdown-body :deep(strong) {
  font-weight: 700;
  color: #1a202c;
}

.markdown-body :deep(em) {
  font-style: italic;
}

.markdown-body :deep(del) {
  color: #a0aec0;
}

.markdown-body :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 0.8em 0;
  font-size: 0.95em;
  overflow: auto;
  display: block;
}

.markdown-body :deep(th),
.markdown-body :deep(td) {
  border: 1px solid #e2e8f0;
  padding: 8px 14px;
  text-align: left;
}

.markdown-body :deep(th) {
  background-color: #f7fafc;
  font-weight: 600;
}

.markdown-body :deep(tr:nth-child(even)) {
  background-color: #fafbfc;
}

.markdown-body :deep(hr) {
  border: none;
  border-top: 2px solid #e2e8f0;
  margin: 1.5em 0;
}

.markdown-body :deep(img) {
  max-width: 100%;
  border-radius: 6px;
  margin: 0.5em 0;
}

/* 分页组件样式 */
.pagination-wrapper {
  display: flex;
  justify-content: center;
  margin-top: 32px;
  padding: 24px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(20px);
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
}

:deep(.custom-pagination) {
  --el-pagination-bg-color: transparent;
  --el-pagination-text-color: #667eea;
  --el-pagination-border-radius: 12px;
}

:deep(.custom-pagination .el-pagination__total) {
  color: #718096;
  font-weight: 500;
}

:deep(.custom-pagination .el-pager li) {
  background: rgba(255, 255, 255, 0.8);
  border: 2px solid transparent;
  border-radius: 8px;
  margin: 0 4px;
  transition: all 0.3s ease;
}

:deep(.custom-pagination .el-pager li:hover) {
  border-color: #667eea;
  background: rgba(102, 126, 234, 0.1);
}

:deep(.custom-pagination .el-pager li.is-active) {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: white;
  border-color: transparent;
}

:deep(.custom-pagination .btn-prev),
:deep(.custom-pagination .btn-next) {
  background: rgba(255, 255, 255, 0.8);
  border: 2px solid transparent;
  border-radius: 8px;
  color: #667eea;
  transition: all 0.3s ease;
}

:deep(.custom-pagination .btn-prev:hover),
:deep(.custom-pagination .btn-next:hover) {
  border-color: #667eea;
  background: rgba(102, 126, 234, 0.1);
}

/* 响应式设计 */
@media (max-width: 900px) {
  /* 桌面端隐藏移动下拉 */
  .mobile-group-select {
    display: none !important;
  }

  /* < 900px：单列布局，侧栏显示 */
  .notes-layout {
    grid-template-columns: 200px 1fr;
    gap: 16px;
  }
}

@media (max-width: 768px) {
  .notes-container {
    padding: 16px;
    border-radius: 16px;
  }

  .header-section {
    flex-direction: column;
    gap: 16px;
    align-items: stretch;
    padding: 16px;
  }

  .header-left {
    justify-content: center;
    text-align: center;
  }

  .header-actions {
    justify-content: center;
    flex-wrap: wrap;
  }

  /* 移动端：显示下拉、隐藏侧栏 */
  .mobile-group-select {
    display: inline-block;
    width: 180px;
  }

  .notes-layout {
    grid-template-columns: 1fr;
  }

  .groups-sidebar {
    display: none;
  }

  .notes-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .note-card {
    padding: 16px;
  }

  .note-actions {
    opacity: 1;
    max-height: 32px;
    margin-top: 0;
  }

  :deep(.note-dialog .el-dialog__body),
  :deep(.detail-dialog .el-dialog__body) {
    padding: 16px;
  }

  :deep(.detail-dialog .el-dialog__header) {
    padding: 16px 20px;
  }

  :deep(.detail-dialog .el-dialog__title) {
    font-size: 18px;
    word-break: break-word;
    overflow-wrap: break-word;
    line-height: 1.4;
  }

  .detail-header,
  .detail-content {
    padding: 16px;
  }

  .detail-title {
    font-size: 20px;
    line-height: 1.4;
    margin-bottom: 12px;
  }

  .detail-title-row {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }

  .detail-copy-actions {
    width: 100%;
    justify-content: stretch;
  }

  .detail-copy-btn {
    flex: 1;
    min-width: 0;
  }

  .detail-meta {
    gap: 16px;
  }

  .meta-item {
    font-size: 13px;
  }

  .editor-split {
    grid-template-columns: 1fr;
  }

  .editor-pane {
    min-height: 220px;
  }

  .editor-pane-input {
    border-right: none;
    border-bottom: 1px solid #e2e8f0;
  }

  .editor-toolbar {
    overflow-x: auto;
    flex-wrap: nowrap;
    scrollbar-width: thin;
  }

  .editor-preview {
    max-height: 240px;
  }

  .pagination-wrapper {
    padding: 16px;
    margin-top: 16px;
  }

  :deep(.custom-pagination) {
    justify-content: center;
  }

  :deep(.custom-pagination .el-pagination__sizes),
  :deep(.custom-pagination .el-pagination__jump) {
    display: none;
  }
}
</style>