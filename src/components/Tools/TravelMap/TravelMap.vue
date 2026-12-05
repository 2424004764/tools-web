<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import Sortable from 'sortablejs'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import TiandituMap from './TiandituMap.vue'
import PointEditDialog from './PointEditDialog.vue'
import MyMapsDrawer from './MyMapsDrawer.vue'
import { useUserStore } from '@/store/modules/user'
import { fetchMyMaps, createMap, fetchMap, saveMap } from '@/api/travel-maps'
import { searchPoi, type GeocodedPlace } from '@/utils/tiandituSearch'
import { routeAlongRoad, OsrmError } from '@/utils/osrm'
import {
  POINT_CATEGORIES, BASE_LAYERS, ROUTE_COLORS, OSRM_PROFILES, LIMITS,
  DEFAULT_CENTER, DEFAULT_ZOOM,
  haversine, pathDistance, formatDistance, simplifyPath,
  countSharpTurns,
} from './constants'
import type { MapPoint, MapRoute, TravelMapDay, BaseLayer, LngLat, PointCategory, RouteProfile } from './types'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const info = {
  title: '旅游地图',
  desc: '基于天地图规划路线、标注露营地/商店超市/观景点并记录海拔，可创建多张地图并分享到地图广场。',
}

const router = useRouter()
const userStore = useUserStore()
const mapRef = ref<InstanceType<typeof TiandituMap> | null>(null)

// ---------- 当前地图状态 ----------
const mapId = ref('')
const slug = ref('')
const title = ref('我的旅游地图')
const description = ref('')
const center = ref<LngLat>({ ...DEFAULT_CENTER })
const zoom = ref(DEFAULT_ZOOM)
const baseLayer = ref<BaseLayer>('vec')
const isPublic = ref(false)
const points = ref<MapPoint[]>([])
const routes = ref<MapRoute[]>([])
const days = ref<TravelMapDay[]>([])
const activeDayId = ref('')
const activeDay = computed(() => days.value.find((d) => d.id === activeDayId.value) || days.value[0])
const dayPoints = computed(() => points.value.filter((p) => !p.dayId || p.dayId === activeDay.value?.id))
const visibleMapPoints = computed<MapPoint[]>(() => {
  if (!temporarySearchPlace.value) return dayPoints.value
  return [
    ...dayPoints.value,
    {
      id: 'temporary-search-place',
      name: temporarySearchPlace.value.name,
      category: 'other',
      lng: temporarySearchPlace.value.lng,
      lat: temporarySearchPlace.value.lat,
      elevation: null,
      note: temporarySearchPlace.value.address || '',
      dayId: activeDay.value?.id || '',
      stayMinutes: 0,
    },
  ]
})
const dayRoutes = computed(() => routes.value.filter((r) => !r.dayId || r.dayId === activeDay.value?.id))
const dateRange = computed(() => {
  const dates = days.value.map((d) => d.date).filter(Boolean)
  if (!dates.length) return isEn.value ? 'No dates set' : '尚未设置日期'
  if (dates.length === 1) return dates[0]
  return `${dates[0]} - ${dates[dates.length - 1]}`
})
const dayPointSegmentDistances = computed<number[]>(() => {
  const pts = dayPoints.value
  return pts.map((p, i) => {
    if (i === 0) return 0
    const prev = pts[i - 1]
    return haversine(prev.lng, prev.lat, p.lng, p.lat)
  })
})
const dayPointTotalDistance = computed(() =>
  dayPointSegmentDistances.value.reduce((sum, d) => sum + d, 0)
)
const activeDaySummary = computed(() => ({
  pointCount: dayPoints.value.length,
  routeCount: dayRoutes.value.length,
  distance: dayRoutes.value.reduce((sum, r) => sum + r.distance, 0),
  pointDistance: dayPointTotalDistance.value,
}))

const loading = ref(true)
const saving = ref(false)
// 当前在途保存是否为静默视野保存（不显示状态条、列表不转圈）
const savingViewOnly = ref(false)
const dirty = ref(false)
// 保存状态条：idle 没动静 / saving 保存中 / saved 刚存完（带时间）/ error 失败待重试
const saveState = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
const lastSavedAt = ref('')
// 保存请求在途时又产生了保存意图（定时器恰好落在保存期间/手动连点）：
// 记一笔，本轮 finally 里补一枪
let saveQueuedWhileSaving = false
// 保存请求在途时用户又改了内容：置 true，成功回调里据此跳过旧快照回填
let editingWhileSaving = false
// 静默保存连续失败的自动重试次数（成功或手动保存后清零）
let saveRetryCount = 0
const drawerVisible = ref(false)
const shareDialogVisible = ref(false)
const searchInputRef = ref<any>(null)
// 移动端默认收起行程面板，避免一打开就把地图盖住
const itineraryCollapsed = ref(typeof window !== 'undefined' && window.innerWidth < 768)
// 简洁名称模式：点位只显示名称文字（无图标背景框），行程连线保留
const simplePointLabel = ref(false)
// 临时隐藏点位标签：方便看地图全览
const hidePointLabels = ref(false)
// 临时隐藏距离标签：方便缩远看全览
const hideDistanceLabels = ref(false)
const titleEditing = ref(false)
const temporarySearchPlace = ref<GeocodedPlace | null>(null)

const suppressViewSaveUntil = ref(0)

function suppressProgrammaticViewSave() {
  suppressViewSaveUntil.value = Date.now() + 1200
}

// ---------- 交互模式 ----------
const mode = ref<'browse' | 'point' | 'route' | 'route-osrm'>('browse')
const draftPath = ref<[number, number][]>([])
// OSRM 当前 profile + 调 OSRM 时的 abort 控制器（用于取消未完成的请求）
const osrmProfile = ref<RouteProfile>('driving')
let osrmAbort: AbortController | null = null
const osrmLoading = ref(false)
// 沿道路画路线模式下「最近一次被点中的点位 id」，传给 TiandituMap 用于高亮边框。
// 用户点 A → A 高亮；点 B → A 取消、B 高亮；OSRM 失败 → 回滚到上一次的 id（或 null）。
const selectedPointId = ref<string | null>(null)
// 当前选中的路线 id：用户点地图上的路线 → 路线列表选中该项；点空白处取消。
const selectedRouteId = ref<string | null>(null)

// ---------- 点位弹窗 ----------
const pointDialogVisible = ref(false)
const editingPoint = ref<MapPoint | null>(null)
const pendingLng = ref(0)
const pendingLat = ref(0)
const contextMenu = ref<{ visible: boolean; x: number; y: number; lng: number; lat: number }>({ visible: false, x: 0, y: 0, lng: 0, lat: 0 })

// draft 路径颜色：route-osrm 模式按当前 profile 给色，其他模式默认红
const draftColor = computed(() => {
  if (mode.value === 'route-osrm') {
    return OSRM_PROFILES.find((p) => p.value === osrmProfile.value)?.color || '#dc2626'
  }
  return '#dc2626'
})

const isLoggedIn = computed(() => userStore.getLoginStatus)

function startTitleEditing() {
  titleEditing.value = true
}

function finishTitleEditing() {
  title.value = title.value.trim() || (isEn.value ? 'My Travel Map' : '我的旅游地图')
  titleEditing.value = false
}

function shiftDate(date: string, daysToAdd: number): string {
  const [year, month, day] = date.split('-').map(Number)
  if (!year || !month || !day) return ''
  const next = new Date(year, month - 1, day)
  next.setDate(next.getDate() + daysToAdd)
  const yyyy = next.getFullYear()
  const mm = String(next.getMonth() + 1).padStart(2, '0')
  const dd = String(next.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function fillFollowingDates(startIndex: number) {
  const startDate = days.value[startIndex]?.date
  if (!startDate) return
  let previousDate = startDate
  days.value = days.value.map((day, index) => {
    if (index <= startIndex || day.date) {
      if (day.date) previousDate = day.date
      return day
    }
    const nextDate = shiftDate(previousDate, 1)
    previousDate = nextDate
    return { ...day, date: nextDate }
  })
}

function createDay() {
  const number = days.value.length + 1
  const previousDate = days.value[days.value.length - 1]?.date || ''
  const date = previousDate ? shiftDate(previousDate, 1) : ''
  const day: TravelMapDay = { id: `local-day-${Date.now()}`, dayNumber: number, title: `第 ${number} 天`, date, startTime: '', startLocation: '', lodgingPointId: '', lodgingName: '', note: '' }
  days.value = [...days.value, day]
  activeDayId.value = day.id
}

async function deleteDay(day: TravelMapDay) {
  if (days.value.length <= 1) return
  try {
    const dayLabel = day.title || (isEn.value ? `Day ${day.dayNumber}` : `第 ${day.dayNumber} 天`)
    await ElMessageBox.confirm(
      isEn.value
        ? `Delete "${dayLabel}"? Points and routes in this day will also be removed.`
        : `确定删除“${dayLabel}”吗？其中的点位和路线也会从地图中移除。`,
      isEn.value ? 'Delete Day' : '删除行程日',
      {
        confirmButtonText: isEn.value ? 'Delete' : '删除',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
        type: 'warning',
      }
    )
    days.value = days.value
      .filter((item) => item.id !== day.id)
      .map((item, index) => ({ ...item, dayNumber: index + 1, title: item.title || `第 ${index + 1} 天` }))
    if (activeDayId.value === day.id || !days.value.some((item) => item.id === activeDayId.value)) {
      activeDayId.value = days.value[0].id
    }
    ElMessage.success(isEn.value ? `Deleted: ${dayLabel}` : `已删除：${dayLabel}`)
  } catch {
    // 用户取消删除
  }
}

// 每条路线的急弯数 —— 用 Map 缓存，path 不变就不重算。
// 路线长度 ≤ 500 节点，单条计算很轻；但模板里每个卡片每帧都可能被重渲染，
// 不缓存的话改一下其他东西也会顺带全量重算一遍，没必要。
const sharpTurnsCache = computed(() => {
  const map = new Map<string, number>()
  for (const r of routes.value) {
    map.set(r.id, countSharpTurns(r.path))
  }
  return map
})
function getSharpTurns(routeId: string): number {
  return sharpTurnsCache.value.get(routeId) ?? 0
}
// 删除路线时清掉缓存里对应的 id,避免 Map 无限增长。
// 这里用 watch 而不是把清理写在 deleteRoute 里,是因为 applyDetail 回填
// 时 routes 整体被替换（id 全换一遍）,缓存自然会被 computed 重新算,不需要
// 在那里手动清。
watch(routes, (next) => {
  const liveIds = new Set(next.map((r) => r.id))
  for (const id of sharpTurnsCache.value.keys()) {
    if (!liveIds.has(id)) sharpTurnsCache.value.delete(id)
  }
})

const draftDistance = computed(() => pathDistance(draftPath.value))

const shareUrl = computed(() =>
  slug.value ? `${window.location.origin}/travel-map/share/${slug.value}` : ''
)

// 任何本地改动都标记为未保存 + 触发自动保存
// 去抖 1.5s：避免连续打字/连续点击触发一堆 PUT。
// 抑制条件：
//   - applyingDetail：applyDetail 正在把服务器响应回填到本地状态，那些写值
//     不算"用户改动"，不能因为它再 PUT 一次
//   - bootstrap 期间（避免刚打开地图就 PUT 一遍）
//   - 路线绘制中（draftPath 还没落库，不能把半成品打回去）
// 点位弹窗期间不抑制，因为弹窗关掉那一刻 handlePointSubmit 才会改 points.value，
// 此时 dialog 已经 close 了，watch 看到的 state 是稳定可保存的。
const applyingDetail = ref(false)
// 时间窗抑制：applyDetail 回填触发的 watch 只需压住眼下这一次刷新（200ms 内），
// 过期自动失效。不再用一次性 boolean —— 它可能因「回填时没有任何赋值」而残留，
// 把用户的下一次改动吞掉（表现为排序偶尔不保存）。
const suppressAutoSaveUntil = ref(0)
let autoSaveTimer: ReturnType<typeof setTimeout> | null = null

/**
 * 排一次去抖的静默自动保存（1.5s）。
 * 内容改动 watch 与地图视野变化（拖动/缩放）共用这一条调度。
 *
 * 抑制条件（任一命中就不存）：
 *   - loading / applyingDetail：正在初始化或把服务器响应回填到本地，不算用户改动
 *   - 画线中（route / route-osrm）：draftPath 还没落库，不能把半成品打回去
 *   - 未登录 / 地图未初始化：没有可保存的对象
 *
 * 注意：保存进行中（saving）不再直接丢弃 —— 那会把「保存返回前用户做的改动」
 * 永远弄丢。这里照常置 dirty + 排定时器；handleSave 正在跑时会把这次请求排队，
 * 跑完立刻补一枪。
 *
 * 真正的 center/zoom 由 handleSave 现场从 mapRef.getView() 取，
 * 所以这里不需要先把视野写回响应式状态（也就不存在反馈循环）。
 */
function scheduleAutoSave() {
  if (Date.now() < suppressAutoSaveUntil.value) return
  if (loading.value) return
  if (applyingDetail.value) return
  if (mode.value === 'route' || mode.value === 'route-osrm') return
  if (!isLoggedIn.value || !mapId.value) return
  // 保存在途时的改动要打上标记：成功回调里跳过旧快照回填，防止新改动被覆盖
  if (saving.value) editingWhileSaving = true
  dirty.value = true
  if (autoSaveTimer) clearTimeout(autoSaveTimer)
  autoSaveTimer = setTimeout(() => {
    void handleSave({ silent: true })
  }, 1500)
}

watch([title, description, baseLayer, points, routes, days], scheduleAutoSave, { deep: true })

// ---------- 搜索 ----------

const geocodeQuery = ref('')
const geocodeResults = ref<GeocodedPlace[]>([])
const geocodeLoading = ref(false)
const geocodeOpen = ref(false)

let geocodeTimer: ReturnType<typeof setTimeout> | null = null
let geocodeRequestId = 0

function openGeocodeSearch() {
  geocodeOpen.value = Boolean(geocodeQuery.value.trim())
  nextTick(() => {
    searchInputRef.value?.focus?.()
  })
}

function closeGeocodeSearch() {
  if (mode.value === 'point') mode.value = 'browse'
  clearGeocodeSearch()
}

function clearGeocodeSearch() {
  if (geocodeTimer) clearTimeout(geocodeTimer)
  geocodeTimer = null
  geocodeRequestId += 1
  geocodeQuery.value = ''
  geocodeResults.value = []
  geocodeOpen.value = false
  geocodeLoading.value = false
  temporarySearchPlace.value = null
}

function scheduleGeocodeSearch() {
  if (geocodeTimer) clearTimeout(geocodeTimer)
  const query = geocodeQuery.value.trim()
  if (!query) {
    geocodeResults.value = []
    geocodeOpen.value = false
    return
  }
  geocodeTimer = setTimeout(() => { void runGeocode() }, 320)
}

async function runGeocode() {
  const q = geocodeQuery.value.trim()
  if (!q) {
    geocodeResults.value = []
    geocodeOpen.value = false
    return
  }
  const requestId = ++geocodeRequestId
  geocodeLoading.value = true
  geocodeOpen.value = true
  try {
    const bounds = mapRef.value?.getBounds()
    if (!bounds) {
      geocodeResults.value = []
      geocodeOpen.value = false
      return
    }
    const result = await searchPoi(q, bounds, {
      count: 10,
      mapType: baseLayer.value === 'img' ? 'image' : 'vector',
    })
    if (requestId !== geocodeRequestId) return
    geocodeResults.value = result.pois.map((poi) => ({
      address: poi.address || poi.name,
      name: poi.name,
      lng: poi.lng,
      lat: poi.lat,
      level: 'poi',
    }))
    geocodeOpen.value = geocodeResults.value.length > 0
  } catch (error: any) {
    if (requestId !== geocodeRequestId) return
    ElMessage.error(error?.message || (isEn.value ? 'Place search failed' : '地点搜索失败'))
    geocodeResults.value = []
    geocodeOpen.value = false
  } finally {
    if (requestId === geocodeRequestId) geocodeLoading.value = false
  }
}

function pickGeocodeResult(place: GeocodedPlace) {
  mode.value = 'browse'
  temporarySearchPlace.value = place
  center.value = { lng: place.lng, lat: place.lat }
  zoom.value = Math.max(zoom.value, 14)
  suppressProgrammaticViewSave()
  mapRef.value?.panTo(place.lng, place.lat, zoom.value)
  geocodeQuery.value = ''
  geocodeResults.value = []
  geocodeOpen.value = false
  ElMessage.success(isEn.value ? `Located: ${place.name}` : `已定位：${place.name}`)
}

function addTemporarySearchPlace() {
  const place = temporarySearchPlace.value
  if (!place) return
  if (points.value.length >= LIMITS.points) {
    ElMessage.warning(isEn.value ? `Maximum ${LIMITS.points} points per map` : `单张地图最多 ${LIMITS.points} 个点位`)
    return
  }
  points.value = [
    ...points.value,
    {
      id: `local-point-${Date.now()}-${points.value.length}`,
      name: place.name,
      category: 'other',
      lng: place.lng,
      lat: place.lat,
      elevation: null,
      note: place.address || '',
      dayId: activeDay.value?.id || '',
      stayMinutes: 0,
    },
  ]
  temporarySearchPlace.value = null
  ElMessage.success(isEn.value ? `Added to itinerary: ${place.name}` : `已加入行程：${place.name}`)
}

// ---------- 登录拦截 ----------

function requireLogin(): boolean {
  if (isLoggedIn.value) return true
  ElMessageBox.confirm(
    isEn.value ? 'Sign in is required to save maps. Go to sign in?' : '保存地图需要先登录，是否前往登录？',
    isEn.value ? 'Not Signed In' : '未登录',
    {
      confirmButtonText: isEn.value ? 'Sign In' : '去登录',
      cancelButtonText: isEn.value ? 'Continue Browsing' : '继续逛逛',
      type: 'info',
    }
  )
    .then(() => {
      window.location.href = `/login?redirect=${encodeURIComponent('/travel-map/')}`
    })
    .catch(() => { /* 用户选择继续本地试用 */ })
  return false
}

// ---------- 加载 ----------

// 记下用户最后打开的地图 id，下次进来直接打开它而不是取列表第一张。
// localStorage 没有失效机制，但每次 openMap 都会写；如果该 id 已被删除或被另一
// 个用户拥有（403/404），bootstrap 会自然 fallback 到列表第一张，再清掉这个值。
// 按 uid 隔离，避免同浏览器换账号时读到别人的。
const LAST_MAP_KEY = (uid: string) => `travel-map:last-opened:${uid}`

function readLastMapId(uid: string): string | null {
  try {
    return localStorage.getItem(LAST_MAP_KEY(uid)) || null
  } catch {
    return null
  }
}

function writeLastMapId(uid: string, id: string) {
  try {
    localStorage.setItem(LAST_MAP_KEY(uid), id)
  } catch {
    // 隐私模式 / 配额满，忽略
  }
}

function clearLastMapId(uid: string) {
  try {
    localStorage.removeItem(LAST_MAP_KEY(uid))
  } catch {
    // ignore
  }
}

async function bootstrap() {
  loading.value = true
  try {
    if (!isLoggedIn.value) return // 未登录：本地试玩，不拉数据

    const uid = userStore.getUserInfo?.uid
    const lastId = uid ? readLastMapId(uid) : null

    if (lastId) {
      // 优先尝试上次打开的那张。如果它已被删/被改权/取不到，自动回落
      const ok = await openMap(lastId)
      if (ok) return
    }

    // 列表第一张作为兜底
    const { list } = await fetchMyMaps(1, 1)
    if (list.length) {
      await openMap(list[0].id)
    } else {
      const created = await createMap({ title: '我的旅游地图' })
      applyDetail(created)
      if (uid && mapId.value) writeLastMapId(uid, mapId.value)
    }
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false
    dirty.value = false
  }
}

// 数组"等价"判断：长度相同 + 每个元素 id / name / lng / lat / elevation / note / category / sortOrder 都一致。
// 严格相等（same reference）算等价；顺序一致且内容一致算等价；只要有任何字段不同
// 就视为需要重画。注意：服务端会在保存后重排 id（本地临时 id → 真 uuid），所以保存
// 之后的 detail.points 跟本地 points 引用/字段都不同，是合理的「需要重画」场景。
// 数组"等价"判断 —— 跳过 id，因为服务端会在保存后重排 id（本地临时 → 真 uuid）。
// 这里只比业务字段，业务字段一致就算等价；id 变化交给 Vue 正常去替换组件实例，
// 不会牵连其他字段的输入框。
function pointsEqual(a: MapPoint[], b: MapPoint[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i]
    if (x.name !== y.name || x.category !== y.category) return false
    if (x.lng !== y.lng || x.lat !== y.lat) return false
    if (x.elevation !== y.elevation || x.note !== y.note) return false
  }
  return true
}

// 数组"等价"判断 —— 跳过 id，因为服务端会在保存后重排 id（本地临时 → 真 uuid），
// 把 id 列进对比会让 routesEqual 永远 false，结果就是 routes 数组每次都赋值，
// 整个路线卡片（含路线名称 el-input）会被 v-for 销毁重建 → 输入框失焦。
// 这里只比业务字段，业务字段一致就算等价，id 不同让 Vue 替换组件实例没关系。
function routesEqual(a: MapRoute[], b: MapRoute[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i]
    if (x.name !== y.name || x.color !== y.color) return false
    if (x.note !== y.note) return false
    if (x.distance !== y.distance) return false
    // kind 是 UI 标签 + 未来筛选用的字段，必须参与等价判断：
    // 不然 route-osrm 模式保存后回填，kind 字段差异会让 routesEqual = false，
    // 触发整个路线数组重新赋值，路线卡片里的 el-input 会被销毁重建 → 失焦。
    if ((x.kind ?? 'straight') !== (y.kind ?? 'straight')) return false
    if (x.path.length !== y.path.length) return false
    for (let j = 0; j < x.path.length; j++) {
      if (x.path[j][0] !== y.path[j][0] || x.path[j][1] !== y.path[j][1]) return false
    }
  }
  return true
}

function daysEqual(a: TravelMapDay[], b: TravelMapDay[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i]
    if (
      x.id !== y.id ||
      x.dayNumber !== y.dayNumber ||
      x.title !== y.title ||
      x.date !== y.date ||
      x.startTime !== y.startTime ||
      x.startLocation !== y.startLocation ||
      x.lodgingPointId !== y.lodgingPointId ||
      x.lodgingName !== y.lodgingName ||
      x.note !== y.note
    ) return false
  }
  return true
}

function applyDetail(detail: any, opts: { skipIfDirty?: boolean } = {}) {
  // 整个赋值过程包在 applyingDetail 旗标里：
  //   - 抑制上面的 watch 自动保存（不是用户改动，不能 PUT 回服务器）
  //   - applyDetail 结束后再清 dirty（用户在 PUT 之前改的东西已经被服务器接受了）
  //
  // 每个 ref 都要做"内容等价"判断：保存成功后服务端回填的 detail 内容跟本地
  // 往往是一致的（服务器只是把 id 从临时换成真 uuid 后整体返回），如果直接赋值
  // 会让 Vue 检测到引用/值变化，触发：
  //   - el-input 的 v-model → 输入框内部 <input> DOM value 被重写 → 失焦
  //     （这就是用户报告的「标题输入框聚焦后闪一下失焦」）
  //   - 子组件 props 变化 → 整个 watch 重画 → 备注/点位闪动
  // 所以 applyDetail 必须做到"内容没变就别赋值"。
  //
  // skipIfDirty（保存请求在途时用户又改了内容）：
  //   detail 是请求发出那一刻的快照，直接回填会把用户在途的新改动（比如刚拖完的
  //   排序）悄悄回退。此时跳过内容类赋值（days/points/routes/标题等），保住本地
  //   新状态；id 也保持本地临时值（和 days 的 lodgingPointId 引用一致），
  //   排队的补存会把最新内容推上去。
  applyingDetail.value = true
  try {
    const skipContent = opts.skipIfDirty && dirty.value
    if (mapId.value !== detail.id) mapId.value = detail.id
    const nextDays = detail.days?.length ? detail.days : [{ id: `legacy-day-${detail.id}`, dayNumber: 1, title: '第 1 天', date: '', startTime: '', startLocation: '', lodgingPointId: '', lodgingName: '', note: '' }]
    if (!skipContent && !daysEqual(days.value, nextDays)) days.value = nextDays
    if (!skipContent && !nextDays.some((d: TravelMapDay) => d.id === activeDayId.value)) activeDayId.value = nextDays[0].id
    if (slug.value !== detail.slug) slug.value = detail.slug
    // title / description：字符串相等就直接跳过赋值，避免 el-input 重渲染失焦
    if (!skipContent && title.value !== detail.title) title.value = detail.title
    if (!skipContent && description.value !== detail.description) description.value = detail.description
    // center / zoom 用亚像素级容差比较：保存时是浮点坐标，applyDetail 回填后
    // 浮点微差也会触发子组件的 centerAndZoom → 视野跳动让 label 抖一下
    const c = detail.center
    if (
      !center.value ||
      Math.abs(center.value.lng - c.lng) > 1e-7 ||
      Math.abs(center.value.lat - c.lat) > 1e-7
    ) {
      center.value = c
    }
    if (Math.abs(zoom.value - detail.zoom) > 0.01) zoom.value = detail.zoom
    if (baseLayer.value !== detail.baseLayer) baseLayer.value = detail.baseLayer
    if (isPublic.value !== detail.isPublic) isPublic.value = detail.isPublic
    const nextPoints = detail.points ?? []
    const nextRoutes = detail.routes ?? []
    if (!skipContent && !pointsEqual(points.value, nextPoints)) points.value = nextPoints
    if (!skipContent && !routesEqual(routes.value, nextRoutes)) routes.value = nextRoutes
  } finally {
    applyingDetail.value = false
  }
}

async function openMap(id: string): Promise<boolean> {
  loading.value = true
  try {
    // 切地图：上一张的视野待存任务作废（别存进新地图）
    viewNeedsSave = false
    if (viewSaveTimer) {
      clearTimeout(viewSaveTimer)
      viewSaveTimer = null
    }
    const detail = await fetchMap(id)
    // 切地图：旧的选中态属于上一张地图，清掉避免"列表里残留高亮但地图上没线"
    selectedRouteId.value = null
    selectedPointId.value = null
    applyDetail(detail)
    // 中心/缩放/点位/路线都更新了 props。TiandituMap 里挂了 watch：
    //   - center/zoom 变化 → 飞过去
    //   - points/routes 变化 → 重绘覆盖物
    // 所以这里不再额外调 panTo / fitAll。
    // 记下当前打开的 id，下次刷新直接进这张
    const uid = userStore.getUserInfo?.uid
    if (uid) writeLastMapId(uid, id)
    return true
  } catch {
    // 404/403 都表示这张 id 已不可用：清掉缓存，让 bootstrap 走列表兜底
    const uid = userStore.getUserInfo?.uid
    if (uid) clearLastMapId(uid)
    return false
  } finally {
    loading.value = false
    dirty.value = false
  }
}

onMounted(bootstrap)

onMounted(() => {
  document.addEventListener('visibilitychange', handleVisibilitySave)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', handleVisibilitySave)
  if (viewSaveTimer) {
    clearTimeout(viewSaveTimer)
    viewSaveTimer = null
  }
  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer)
    autoSaveTimer = null
  }
  if (geocodeTimer) {
    clearTimeout(geocodeTimer)
    geocodeTimer = null
  }
  if (osrmAbort) {
    osrmAbort.abort()
    osrmAbort = null
  }
})

// ---------- 地图交互 ----------

function openNewPointDialog(ll: { lng: number; lat: number }) {
  if (points.value.length >= LIMITS.points) {
    ElMessage.warning(isEn.value ? `Maximum ${LIMITS.points} points per map` : `单张地图最多 ${LIMITS.points} 个点位`)
    return
  }
  editingPoint.value = null
  pendingLng.value = ll.lng
  pendingLat.value = ll.lat
  pointDialogVisible.value = true
}

function handleMapClick(ll: { lng: number; lat: number }) {
  if (mode.value === 'point') {
    openNewPointDialog(ll)
  } else if (mode.value === 'route') {
    if (draftPath.value.length >= LIMITS.routeNodes) {
      ElMessage.warning(isEn.value ? `Maximum ${LIMITS.routeNodes} nodes per route` : `单条路线最多 ${LIMITS.routeNodes} 个节点`)
      return
    }
    draftPath.value = [...draftPath.value, [ll.lng, ll.lat]]
  }
}

function handleMapRightClick(payload: { lng: number; lat: number; x: number; y: number }) {
  contextMenu.value = { visible: true, x: payload.x, y: payload.y, lng: payload.lng, lat: payload.lat }
}

function closeContextMenu() {
  contextMenu.value.visible = false
}

function addPointFromContextMenu() {
  const { lng, lat } = contextMenu.value
  closeContextMenu()
  openNewPointDialog({ lng, lat })
}

function startRouteFromContextMenu() {
  const { lng, lat } = contextMenu.value
  closeContextMenu()
  startDrawRoute()
  if (mode.value === 'route') {
    draftPath.value = [[lng, lat]]
  }
}

async function copyCoordFromContextMenu() {
  const { lng, lat } = contextMenu.value
  closeContextMenu()
  const text = `${lng.toFixed(6)}, ${lat.toFixed(6)}`
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success(isEn.value ? `Copied coordinates: ${text}` : `已复制坐标：${text}`)
  } catch {
    ElMessage.info(isEn.value ? `Coordinates: ${text}` : `坐标：${text}`)
  }
}

// 视野（center/zoom）保存策略：拖动/缩放会保存，但做两层节流，避免微小操作
// 频繁全量 PUT 给服务器加负担：
//   1. 停稳去抖：最后一次拖动/缩放 VIEW_SAVE_DEBOUNCE 后才存，连续拖动只存最后一次
//   2. 最小间隔：两次视野保存至少隔 VIEW_SAVE_MIN_INTERVAL，期间反复拖动会顺延
// 另外任何内容保存（自动/手动）都会顺带把当前实时视野写进去，并重置节流时钟；
// 页面隐藏/切走时若视野有变，也会静默补存一次（handleVisibilitySave）。
// 视野保存完全静默：不显示状态条、列表不转圈、失败不重试。
const VIEW_SAVE_DEBOUNCE = 4000
const VIEW_SAVE_MIN_INTERVAL = 15_000
let viewNeedsSave = false
let viewSaveTimer: ReturnType<typeof setTimeout> | null = null
let lastViewSaveAt = 0

function handleViewChange(payload: { center: LngLat; zoom: number }) {
  // 不把 center/zoom 实时写回父组件响应式状态：「地图自己拖动」也会 emit
  // view-change，一旦回写，子组件的 center watch 会命中 → 调 centerAndZoom →
  // 再触发 moveend → 再 emit → 死循环，瓦片请求风暴式打过来。
  // （POI 搜索要用的视野缓存 currentBounds 由子组件自行维护，不受影响。）
  void payload
  if (Date.now() < suppressViewSaveUntil.value) return
  viewNeedsSave = true
  scheduleViewSave()
}

/** 视野保存的节流调度：停稳去抖 + 最小间隔 */
function scheduleViewSave() {
  if (!isLoggedIn.value || !mapId.value) return
  if (viewSaveTimer) clearTimeout(viewSaveTimer)
  const sinceLast = Date.now() - lastViewSaveAt
  const wait = Math.max(VIEW_SAVE_DEBOUNCE, VIEW_SAVE_MIN_INTERVAL - sinceLast)
  viewSaveTimer = setTimeout(() => {
    viewSaveTimer = null
    // dirty 时不单独存视野：紧跟着的内容自动保存（1.5s 去抖）会连视野一起带上
    if (!viewNeedsSave || dirty.value || saving.value) return
    viewNeedsSave = false
    lastViewSaveAt = Date.now()
    void handleSave({ silent: true, viewOnly: true })
  }, wait)
}

/** 页面隐藏/切走时，把还没落库的视野静默补存一次（不受节流限制，最后机会） */
function handleVisibilitySave() {
  if (document.visibilityState !== 'hidden') return
  if (!viewNeedsSave || dirty.value || saving.value) return
  if (!isLoggedIn.value || !mapId.value) return
  viewNeedsSave = false
  lastViewSaveAt = Date.now()
  void handleSave({ silent: true, viewOnly: true })
}

function handlePointClick(id: string) {
  const p = points.value.find((x) => x.id === id)
  if (!p) return
  editingPoint.value = p
  pointDialogVisible.value = true
}

// 用户点中地图上的路线（线身或距离标签）→ 选中该项。
// 再次点同一项则取消选中（toggle）。
function handleRouteClick(routeId: string) {
  selectedRouteId.value = selectedRouteId.value === routeId ? null : routeId
}

// 用户在 browse 模式下点中空白处 → 清掉选中的路线
function handleMapBlankClick() {
  selectedRouteId.value = null
}

// 路线卡片 DOM 引用表：用 id 索引，selectedRouteId 变化时 scrollIntoView 用。
// 不放 ref() 里是因为一个 ref 只能绑一个元素，路线数量动态的，
// 用 Map 按 id 索引更直观。Vue 在 v-for 元素销毁时会调用 ref 回调传 null，
// 这里清掉对应 entry 避免内存泄漏。
const routeCardRefs = new Map<string, HTMLElement>()
function setRouteCardRef(id: string, el: HTMLElement | null) {
  if (el) routeCardRefs.set(id, el)
  else routeCardRefs.delete(id)
}

// 用户从地图上选中路线后，如果对应卡片在路线列表的可滚动区之外，
// 自动滚到可见区域（block: 'nearest' 让"已经可见就不动"，
// 用户在屏幕外选了就滚到屏幕内，屏幕内选了就不滚）。
watch(selectedRouteId, (id) => {
  if (!id) return
  const el = routeCardRefs.get(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
})

// ---------- 点位增删改 ----------

function updatePointCategory(point: MapPoint, category: PointCategory) {
  if (point.category === category) return
  points.value = points.value.map((item) => item.id === point.id ? { ...item, category } : item)
}

function togglePointVisited(point: MapPoint) {
  points.value = points.value.map((item) => item.id === point.id ? { ...item, visited: !item.visited } : item)
}

function handlePointSubmit(payload: Omit<MapPoint, 'id'> & { id?: string }) {
  if (payload.id) {
    const index = points.value.findIndex((p) => p.id === payload.id)
    if (index >= 0) {
      points.value[index] = { ...points.value[index], ...payload, id: payload.id }
    }
  } else {
    points.value = [
      ...points.value,
      { ...payload, id: `local-point-${Date.now()}-${points.value.length}`, dayId: payload.dayId || activeDay.value?.id || '', stayMinutes: payload.stayMinutes || 0 },
    ]
  }
  // 改动会被上面的 watch 监到，1.5s 后自动保存
}

function handlePointDelete(id: string) {
  points.value = points.value.filter((p) => p.id !== id)
}

async function deletePointFromItinerary(point: MapPoint) {
  try {
    await ElMessageBox.confirm(
      isEn.value ? `Delete "${point.name}"?` : `确定删除“${point.name}”吗？`,
      isEn.value ? 'Delete Point' : '删除节点',
      {
        confirmButtonText: isEn.value ? 'Delete' : '删除',
        cancelButtonText: isEn.value ? 'Cancel' : '取消',
        type: 'warning',
      }
    )
    handlePointDelete(point.id)
    ElMessage.success(isEn.value ? `Deleted: ${point.name}` : `已删除：${point.name}`)
  } catch {
    // 用户取消删除
  }
}

function locatePoint(p: MapPoint) {
  suppressProgrammaticViewSave()
  mapRef.value?.panTo(p.lng, p.lat, Math.max(zoom.value, 14))
}

// ---------- 点位排序（行程面板内拖拽 / 键盘 ↑↓） ----------
// 点位顺序就是 points 数组的顺序：后端按数组顺序写 sort_order、读回也按它排序，
// 所以这里只需重排数组，深度 watch(points) 会照常触发 1.5s 自动保存。

/** 把当前天的第 oldIndex 个点位移到 newIndex（索引相对 dayPoints，其他天的点位位置不动） */
function reorderDayPoints(oldIndex: number, newIndex: number) {
  const list = dayPoints.value
  if (
    oldIndex === newIndex ||
    oldIndex < 0 || newIndex < 0 ||
    oldIndex >= list.length || newIndex >= list.length
  ) return
  // 先算出该天点位的新 id 顺序，再按新顺序回填到全局数组里这些位置上
  const ids = list.map((p) => p.id)
  const [movedId] = ids.splice(oldIndex, 1)
  ids.splice(newIndex, 0, movedId)
  const nextById = new Map(list.map((p) => [p.id, p]))
  let cursor = 0
  points.value = points.value.map((p) => {
    if (!nextById.has(p.id)) return p
    const next = nextById.get(ids[cursor])
    cursor += 1
    return next ?? p
  })
}

// Sortable 只挂在当前展开的 day-body 上；切换日期 / 天数变化后 DOM 会被替换，需要重建
let stopSortable: Sortable | null = null
let sortableContainer: HTMLElement | null = null
// 拖拽松手后浏览器还会在 .travel-map-stop 这个按钮上补一次 click（会触发 locatePoint 平移地图），
// 在捕获层把这一次吞掉
let suppressStopClick = false
// Sortable 会直接搬 DOM 节点，Vue 的 keyed diff 不知道这事；先记下被拖行的原位，
// onEnd 时把 DOM 还原，再改数组让 Vue 按新顺序自己重排，两边就不会互相打架
let dragOrigin: { parent: Node; next: Node | null } | null = null

function onStopClickCapture(e: MouseEvent) {
  if (!suppressStopClick) return
  e.stopPropagation()
  e.preventDefault()
  suppressStopClick = false
}

async function syncStopSortable() {
  await nextTick()
  stopSortable?.destroy()
  stopSortable = null
  if (sortableContainer) {
    sortableContainer.removeEventListener('click', onStopClickCapture, true)
    sortableContainer = null
  }
  // 同一时刻只有激活天的 day-body 在 DOM 里
  const container = document.querySelector<HTMLElement>('.travel-map-day-body')
  if (!container) return
  container.addEventListener('click', onStopClickCapture, true)
  sortableContainer = container
  stopSortable = new Sortable(container, {
    // 只允许从把手发起拖拽，避免和行点击（定位）、类型下拉、删除按钮冲突
    handle: '.travel-map-stop-drag',
    draggable: '.travel-map-stop',
    animation: 150,
    onStart(evt) {
      dragOrigin = { parent: evt.item.parentNode as Node, next: evt.item.nextSibling }
    },
    // oldIndex/newIndex 是相对容器全部子元素的序号（day-body 里还有日期框等非点位子元素），
    // 必须用 oldDraggableIndex/newDraggableIndex（只统计 .travel-map-stop）才能对上 dayPoints 的下标
    onEnd(evt) {
      if (dragOrigin) {
        dragOrigin.parent.insertBefore(evt.item, dragOrigin.next)
        dragOrigin = null
      }
      const { oldDraggableIndex, newDraggableIndex } = evt
      if (
        oldDraggableIndex == null || newDraggableIndex == null ||
        oldDraggableIndex === newDraggableIndex
      ) return
      suppressStopClick = true
      setTimeout(() => { suppressStopClick = false })
      reorderDayPoints(oldDraggableIndex, newDraggableIndex)
    },
  })
}

watch([activeDayId, () => days.value.length], () => { void syncStopSortable() }, { immediate: true })

function handleGlobalKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  const isTyping = Boolean(
    target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  )
  if (e.key === 'Escape') {
    if (contextMenu.value.visible) {
      closeContextMenu()
      return
    }
    if (geocodeOpen.value) {
      geocodeOpen.value = false
      return
    }
    if (mode.value === 'route' || mode.value === 'route-osrm') {
      cancelDrawRoute()
      return
    }
    if (mode.value === 'point') {
      mode.value = 'browse'
    }
    return
  }
  if (isTyping) return
  if (mode.value === 'route' || mode.value === 'route-osrm') {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      undoDraftNode()
    } else if (e.key === 'Enter' && draftPath.value.length >= 2) {
      e.preventDefault()
      finishDrawRoute()
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
  stopSortable?.destroy()
  stopSortable = null
  sortableContainer?.removeEventListener('click', onStopClickCapture, true)
  sortableContainer = null
})

// ---------- 路线 ----------

function startDrawRoute() {
  if (routes.value.length >= LIMITS.routes) {
    ElMessage.warning(isEn.value ? `Maximum ${LIMITS.routes} routes per map` : `单张地图最多 ${LIMITS.routes} 条路线`)
    return
  }
  ;(window as any).__travelMapRouteDuration = 0
  osrmAnchorPoints.value = []
  osrmSegmentDistances.value = []
  osrmSegmentLengths.value = []
  osrmSegmentDurations.value = []
  mode.value = 'route'
  draftPath.value = []
  ElMessage.info(isEn.value ? 'Click on the map to add straight-line nodes, then click "Done"' : '在地图上依次点击添加直线节点，完成后点「结束绘制」')
}

function undoDraftNode() {
  if (mode.value === 'route-osrm') {
    // OSRM 模式：撤销一段（从 anchorPoints 弹出最后一个，draftPath 截回上一段长度）。
    if (osrmAnchorPoints.value.length <= 1) {
      draftPath.value = []
      osrmAnchorPoints.value = []
      osrmSegmentDistances.value = []
      osrmSegmentLengths.value = []
      osrmSegmentDurations.value = []
      ;(window as any).__travelMapRouteDuration = 0
      return
    }
    osrmAnchorPoints.value = osrmAnchorPoints.value.slice(0, -1)
    osrmSegmentDistances.value = osrmSegmentDistances.value.slice(0, -1)
    osrmSegmentDurations.value = osrmSegmentDurations.value.slice(0, -1)
    ;(window as any).__travelMapRouteDuration = osrmSegmentDurations.value.reduce((a, b) => a + b, 0)
    const prevLen = osrmSegmentLengths.value[osrmSegmentLengths.value.length - 1]
    osrmSegmentLengths.value = osrmSegmentLengths.value.slice(0, -1)
    draftPath.value = prevLen != null ? draftPath.value.slice(0, prevLen) : []
  } else {
    draftPath.value = draftPath.value.slice(0, -1)
  }
}

function finishDrawRoute() {
  if (draftPath.value.length < 2) {
    ElMessage.warning(isEn.value ? 'At least 2 nodes are required for a route' : '至少需要 2 个节点才能形成一条路线')
    return
  }
  const index = routes.value.length
  // 距离用 osrmSegmentDistances 累加（OSRM 给的精确值），不用 pathDistance
  // —— 因为 draftPath 是抽稀过的，pathDistance 用 haversine 累加会比 OSRM
  // 返回的精确距离略小，抽稀越狠差越多。osrmSegmentDistances 是源头数据。
  const routeDistance = osrmSegmentDistances.value.length > 0
    ? osrmSegmentDistances.value.reduce((a, b) => a + b, 0)
    : pathDistance(draftPath.value)
  // 路线类型：route-osrm 模式下是「沿道路画路线」（OSRM 算的真实道路），
  // 其他模式（route）都是用户在地图上点出来的直线段。
  const routeKind: 'straight' | 'road' = mode.value === 'route-osrm' ? 'road' : 'straight'
    routes.value = [
    ...routes.value,
    {
      id: `local-route-${Date.now()}-${index}`,
      name: `路线 ${index + 1}`,
      color: ROUTE_COLORS[index % ROUTE_COLORS.length],
      path: [...draftPath.value],
      distance: routeDistance,
      note: '',
      kind: routeKind,
      dayId: activeDay.value?.id || '',
      alternativeGroup: '',
      profile: mode.value === 'route-osrm' ? osrmProfile.value : undefined,
      durationSeconds: mode.value === 'route-osrm' ? Number((window as any).__travelMapRouteDuration || 0) : 0,
    },
  ]
  ;(window as any).__travelMapRouteDuration = 0
  draftPath.value = []
  osrmAnchorPoints.value = []
  osrmSegmentDistances.value = []
  osrmSegmentLengths.value = []
  osrmSegmentDurations.value = []
  selectedPointId.value = null
  mode.value = 'browse'
  ElMessage.success(isEn.value ? 'Route added' : '路线已添加')
}

function cancelDrawRoute() {
  // abort 未完成的 OSRM 请求，避免取消后请求结果污染 draftPath
  if (osrmAbort) {
    osrmAbort.abort()
    osrmAbort = null
  }
  osrmLoading.value = false
  ;(window as any).__travelMapRouteDuration = 0
  draftPath.value = []
  osrmAnchorPoints.value = []
  osrmSegmentDistances.value = []
  osrmSegmentLengths.value = []
  osrmSegmentDurations.value = []
  selectedPointId.value = null
  mode.value = 'browse'
}

function deleteRoute(id: string) {
  routes.value = routes.value.filter((r) => r.id !== id)
  // 如果删的就是当前选中的路线，清掉选中态（否则列表里那行卡片留着高亮，
  // 但地图上已经没对应的线了，看着像 bug）
  if (selectedRouteId.value === id) selectedRouteId.value = null
}

/** 点击路线卡片 → panTo 到路线第一个节点位置（比 fitAll 更精准） */
function locateRoute(r: MapRoute) {
  if (!r.path || r.path.length === 0) return
  suppressProgrammaticViewSave()
  const [lng, lat] = r.path[0]
  mapRef.value?.panTo(lng, lat, Math.max(zoom.value, 12))
}

function cycleRouteColor(route: MapRoute) {
  const i = ROUTE_COLORS.indexOf(route.color)
  route.color = ROUTE_COLORS[(i + 1) % ROUTE_COLORS.length]
}

function setMode(next: 'browse' | 'point') {
  if (mode.value === 'route' || mode.value === 'route-osrm') cancelDrawRoute()
  mode.value = mode.value === next ? 'browse' : next
}

// ---------- 沿道路画路线（OSRM） ----------

/**
 * 用户在 OSRM 模式下点中的点位（原始顺序）。
 * draftPath 是渲染用的「沿道路节点序列」，被 OSRM 返回值污染；
 * osrmAnchorPoints 保存用户视角的「我点了哪些点位」，每次只算"上一段"。
 * 这是避免"点 N 个点位变成几千个节点"的关键 —— 不能让 draftPath 在每次
 * OSRM 调用之间累积路径节点。
 */
const osrmAnchorPoints = ref<[number, number][]>([])
// 每段沿道路距离（米），长度 = anchorPoints.length - 1
const osrmSegmentDistances = ref<number[]>([])
// 每段追加前 draftPath 的长度，用于精确撤销与失败回滚
const osrmSegmentLengths = ref<number[]>([])
// 每段沿道路耗时（秒），长度 = anchorPoints.length - 1
const osrmSegmentDurations = ref<number[]>([])

function startDrawOsrmRoute() {
  if (routes.value.length >= LIMITS.routes) {
    ElMessage.warning(isEn.value ? `Maximum ${LIMITS.routes} routes per map` : `单张地图最多 ${LIMITS.routes} 条路线`)
    return
  }
  if (!points.value.length) {
    ElMessage.warning(isEn.value ? 'No points on the map yet — add some points first' : '地图上还没有点位，先标几个点再来连')
    return
  }
  ;(window as any).__travelMapRouteDuration = 0
  mode.value = 'route-osrm'
  draftPath.value = []
  osrmAnchorPoints.value = []
  osrmSegmentDistances.value = []
  osrmSegmentLengths.value = []
  osrmSegmentDurations.value = []
  const profileLabel = OSRM_PROFILES.find((p) => p.value === osrmProfile.value)?.label || ''
  ElMessage.info(isEn.value
    ? `Route along roads (${profileLabel}): click points in order to calculate road routes via OSRM, then click "Done"`
    : `沿道路画路线（${profileLabel}）：依次点中点位，每次点中会调 OSRM 实时算路，完成后点「结束绘制」`)
}

/**
 * 用户在 route-osrm 模式下点中一个点位：
 *   - 把点位存到 osrmAnchorPoints（不污染 draftPath）
 *   - 第一次点中：直接把这个点放进 draftPath（只有起点没路径可算）
 *   - 第二次及之后点中：调 OSRM 算「上一锚点 → 当前锚点」的沿道路路径，
 *     把 result.path 追加到 draftPath 后面（替换掉之前临时加的那个直线点）
 *   - 失败时按用户要求"完全不画"：toast 报错，**回退掉刚加的锚点**
 */
async function handleOsrmRouteFromPoint(payload: { id: string; lng: number; lat: number }) {
  const { id, lng, lat } = payload
  const beforeAnchors = osrmAnchorPoints.value.length
  if (beforeAnchors >= LIMITS.routeNodes) {
    ElMessage.warning(isEn.value ? `Maximum ${LIMITS.routeNodes} nodes per route` : `单条路线最多 ${LIMITS.routeNodes} 个节点`)
    return
  }
  // 记录用户点中的点位（用户视角的锚点）
  const prevDraftLen = draftPath.value.length
  osrmAnchorPoints.value = [...osrmAnchorPoints.value, [lng, lat]]
  // draftPath 现在 = OSRM 返回的完整路径（沿真实道路），不是直线连接。
  // 这样画线过程中能预览真实路线形状。性能优化靠：drawDraft 不画 Circle 节点
  // + 段距离标签按累计步长。
  if (beforeAnchors === 0) {
    draftPath.value = [[lng, lat]] // 第一个点先占位，等 OSRM 回来再追加
  } else {
    draftPath.value = [...draftPath.value, [lng, lat]] // 仅追加当前占位点，保留前序沿路轨迹
  }
  // 视觉反馈：让最近被点中的点位边框变橙。OSRM 失败时回滚到 previousSelected；
  // 被用户快速连点导致 abort 时，selectedPointId 已经被更新的调用接管，不回滚。
  const previousSelected = selectedPointId.value
  selectedPointId.value = id

  if (beforeAnchors === 0) return

  // abort 上一次未完成的请求，避免乱序返回污染路径
  if (osrmAbort) osrmAbort.abort()
  const thisAbort = new AbortController()
  osrmAbort = thisAbort
  osrmLoading.value = true
  try {
    // 算路只传两个点：上一锚点 + 当前锚点。把结果追加到 draftPath 后面。
    const prev = osrmAnchorPoints.value[beforeAnchors - 1]
    const result = await routeAlongRoad(
      osrmProfile.value,
      [prev, [lng, lat]],
      thisAbort.signal
    )
    // 把"沿道路的真实路径节点"写进 draftPath —— 画线过程中显示真实路线形状，
    // 不再是直线。段距离也存一份用于显示距离标签。
    // draftPath 结构：[锚点0, ...OSRM节点, 锚点1, ...OSRM节点, 锚点2, ...]
    // —— 把上一段的尾点去掉避免重复（OSRM path 包含起点 = 锚点 0）
    //
    // OSRM 单次返回几百节点（overview=full）。直接把 tail 全 append 进去会导致：
    //   1. draftPath 总节点数爆炸（5 段 × 200 = 1000），超过服务端 MAX_ROUTE_NODES=500
    //   2. 自动保存时被服务端校验拒绝，路线画完却保存失败
    //   3. 状态栏"已加 X 个节点"数字飙到 900+，用户根本不在乎这个
    // 这里用 30m 容差把每段抽稀到几十节点 —— 抽稀后的节点仍然沿道路走，
    // 距离损失 < 1%（drawDraft 还会用 100m 容差二次简化视觉），但总节点数
    // 从 O(段数 × 几百) 降到 O(段数 × 几十)，不会再撞上限。
    const rawTail: [number, number][] = result.path.length > 0
      ? result.path.slice(1) as [number, number][]
      : [[lng, lat]]
    const tail: [number, number][] = rawTail.length > 1
      ? simplifyPath(rawTail, 30)
      : rawTail
    draftPath.value = [...draftPath.value.slice(0, prevDraftLen), ...tail]
    osrmSegmentLengths.value = [...osrmSegmentLengths.value, prevDraftLen]
    osrmSegmentDistances.value = [...osrmSegmentDistances.value, result.distance]
    osrmSegmentDurations.value = [...osrmSegmentDurations.value, result.duration]
    ;(window as any).__travelMapRouteDuration = osrmSegmentDurations.value.reduce((a, b) => a + b, 0)
    ElMessage.success(isEn.value ? `Routed ${formatDistance(result.distance)}` : `已算路 ${formatDistance(result.distance)}`)
  } catch (error: any) {
    // 先判断是不是"被更新点击打断了"——这种情况属于用户主动连点，
    // 不应该回滚 selectedPointId（新调用已经把它接管）。
    // 被外部 abort 时 thisAbort.signal.aborted === true。
    const wasAborted = thisAbort.signal.aborted
    if (wasAborted) {
      // 不弹错误、不回滚选中态；让更新的那次调用去管
    } else {
      if (error?.code === 'timeout') {
        ElMessage.error(isEn.value ? 'OSRM request timed out, please try again' : 'OSRM 请求超时，请稍后重试')
      } else if (error instanceof OsrmError) {
        ElMessage.error(isEn.value ? `OSRM routing failed: ${error.message}` : `OSRM 算路失败：${error.message}`)
      } else {
        ElMessage.error(isEn.value ? `OSRM routing failed: ${error?.message || 'Unknown error'}` : `OSRM 算路失败：${error?.message || '未知错误'}`)
      }
      // 失败时回退选中态：保留更早的成功选中
      selectedPointId.value = previousSelected
      // 用户要求：失败时"完全不画" —— 回退掉刚才加的锚点 + draftPath 也回退
      osrmAnchorPoints.value = osrmAnchorPoints.value.slice(0, -1)
      draftPath.value = draftPath.value.slice(0, prevDraftLen)
    }
  } finally {
    if (osrmAbort === thisAbort) osrmAbort = null
    osrmLoading.value = false
  }
}

// ---------- 保存与分享 ----------

async function handleSave(opts: { silent?: boolean; viewOnly?: boolean } = {}): Promise<boolean> {
  if (!requireLogin()) return false
  if (!mapId.value) {
    ElMessage.warning(isEn.value ? 'Map is not initialized yet, please refresh' : '地图尚未初始化，请刷新页面重试')
    return false
  }
  // 两种画线模式都阻止保存：draftPath 是未提交的半成品路线
  if ((mode.value === 'route' || mode.value === 'route-osrm') && draftPath.value.length) {
    if (!opts.silent) ElMessage.warning(isEn.value ? 'Please finish or cancel the current route first' : '请先结束或取消当前路线绘制')
    return false
  }
  // 上一枪还在路上：记下意图，这轮跑完立刻补存，保证排序/编辑不丢
  // （视野补存不用排队——内容保存在途时照常取实时视野，切走时还有兜底）
  if (saving.value) {
    if (!opts.viewOnly) saveQueuedWhileSaving = true
    return false
  }

  saving.value = true
  savingViewOnly.value = !!opts.viewOnly
  if (!opts.viewOnly) saveState.value = 'saving'
  editingWhileSaving = false
  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer)
    autoSaveTimer = null
  }
  try {
    // 优先取地图实例的实时视野（用户可能已经拖动 / 缩放过了，center/zoom 父组件
    // 状态不一定是最新的；不直接信父组件状态是为了避免「view-change → 改 center
    // → 子组件 watch → centerAndZoom → 再 emit view-change」的反馈循环）
    const liveView = mapRef.value?.getView?.()
    const saveCenter = liveView?.center ?? center.value
    const saveZoom = liveView?.zoom ?? zoom.value
    // 保存后把父组件的 center/zoom 也同步上去，否则 fitAll / panTo 等后续操作
    // 还会拿到陈旧值
    if (liveView) {
      center.value = liveView.center
      zoom.value = liveView.zoom
    }
    const detail = await saveMap(mapId.value, {
      title: title.value,
      description: description.value,
      center: saveCenter,
      zoom: saveZoom,
      baseLayer: baseLayer.value,
      isPublic: isPublic.value,
      // 后端会重新分配 id，这里把本地临时 id 去掉
      points: points.value.map(({ id, ...rest }) => rest),
      routes: routes.value.map(({ id, ...rest }) => rest),
      days: days.value,
    })
    // 请求在途时用户可能又改了内容/拖了排序：此时不能用旧快照回填覆盖本地，
    // 排队的补存会把最新内容推上去（skipIfDirty 见 applyDetail 注释）
    applyDetail(detail, { skipIfDirty: editingWhileSaving })
    suppressAutoSaveUntil.value = Date.now() + 200
    dirty.value = false
    // 本次保存已带上实时视野：清掉待存标记与节流时钟，取消挂起的视野保存
    viewNeedsSave = false
    lastViewSaveAt = Date.now()
    if (viewSaveTimer) {
      clearTimeout(viewSaveTimer)
      viewSaveTimer = null
    }
    saveRetryCount = 0
    if (!opts.viewOnly) {
      saveState.value = 'saved'
      lastSavedAt.value = new Date().toLocaleTimeString(isEn.value ? 'en-US' : 'zh-CN', { hour: '2-digit', minute: '2-digit' })
    }
    // 自动保存的 toast 静默——每改一个字就弹一次会刷屏；手动点保存才提示
    if (!opts.silent) ElMessage.success(isEn.value ? 'Saved' : '已保存')
    return true
  } catch (error: any) {
    if (!opts.viewOnly) saveState.value = 'error'
    // 静默保存失败：5s 后自动重试（最多 3 次），仍失败就等下一次改动或手动重试
    if (opts.silent && !opts.viewOnly && saveRetryCount < 3) {
      saveRetryCount += 1
      if (autoSaveTimer) clearTimeout(autoSaveTimer)
      autoSaveTimer = setTimeout(() => {
        void handleSave({ silent: true })
      }, 5000)
    }
    const msg = error?.response?.data?.error
    if (msg) ElMessage.error(msg)
    return false
  } finally {
    saving.value = false
    savingViewOnly.value = false
    if (saveQueuedWhileSaving) {
      saveQueuedWhileSaving = false
      if (dirty.value) {
        setTimeout(() => {
          void handleSave({ silent: true })
        }, 300)
      }
    }
  }
}

async function toggleShare(value: string | number | boolean) {
  const next = Boolean(value)
  const previous = isPublic.value
  if (!requireLogin()) {
    isPublic.value = false
    return
  }
  isPublic.value = next
  const ok = await handleSave()
  if (!ok) {
    // 保存失败就把开关拨回去，避免显示成已分享但实际没存上
    isPublic.value = previous
    return
  }
  if (next && slug.value) {
    ElMessage.success(isEn.value ? 'Shared! Your map is now visible in Map Plaza' : '已分享，地图现在会出现在地图广场')
  }
}

async function copyShareUrl() {
  if (!shareUrl.value) return
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    ElMessage.success(isEn.value ? 'Share link copied' : '分享链接已复制')
  } catch {
    ElMessage.warning(isEn.value ? 'Copy failed, please copy the link manually' : '复制失败，请手动选中链接复制')
  }
}

function goPlaza() {
  router.push('/travel-map/plaza')
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Travel Map' : '旅游地图'">
      <template #right>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="px-3 py-1.5 text-sm rounded-lg border border-border-subtle text-ink-700 hover:bg-gray-50 transition-colors"
            @click="goPlaza"
          >
            {{ isEn ? 'Map Plaza' : '地图广场' }}
          </button>
          <button
            v-if="isLoggedIn"
            type="button"
            class="px-3 py-1.5 text-sm rounded-lg border border-accent-300 text-accent-700 hover:bg-accent-50 transition-colors"
            @click="drawerVisible = true"
          >
            {{ isEn ? 'My Maps' : '我的地图' }}
          </button>
          <!-- 现在内容改动会自动保存；按钮作为「立即保存」出口，附「已自动保存」/ dirty 提示 -->
          <button
            type="button"
            class="px-3 py-1.5 text-sm rounded-lg text-ink-700 border border-border-subtle hover:bg-gray-50 transition-colors disabled:opacity-50"
            :disabled="saving"
            :title="dirty ? (isEn ? 'Unsaved changes — auto-saves in 1.5s, or click to save now' : '有改动，等 1.5 秒自动保存，或点这里立即保存') : (isEn ? 'Auto-saved' : '已自动保存')"
            @click="handleSave()"
          >
            {{ saving ? (isEn ? 'Saving…' : '保存中…') : dirty ? (isEn ? 'Save Now' : '立即保存') : (isEn ? 'Saved' : '已保存') }}
          </button>
        </div>
      </template>
    </DetailHeader>

    <!-- 未登录提示 -->
    <div v-if="!isLoggedIn" class="px-4">
      <div class="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-center justify-between gap-3">
        <p class="text-body-sm text-amber-900">
          <template v-if="isEn">Not signed in. You can try adding points and routes, but <strong>cannot save or share</strong>.</template>
          <template v-else>当前未登录，可以自由试用标点和画线，但<strong>无法保存或分享</strong>。</template>
        </p>
        <a
          :href="`/login?redirect=${encodeURIComponent('/travel-map/')}`"
          class="shrink-0 px-3 py-1.5 text-sm rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors"
        >{{ isEn ? 'Sign In' : '去登录' }}</a>
      </div>
    </div>

    <div class="travel-map-workspace" @click="closeContextMenu" @keydown.esc="closeContextMenu">
      <div class="travel-map-search-overlay" @click.stop>
        <div class="travel-map-search-bar">
          <span class="travel-map-search-region">{{ isEn ? 'China' : '全国' }}</span>
          <el-input
            ref="searchInputRef"
            v-model="geocodeQuery"
            clearable
            :placeholder="isEn ? 'Search places, sights, campsites…' : '搜索地点、景点、露营地…'"
            :aria-label="isEn ? 'Search to add destination' : '搜索添加新的目的地'"
            class="travel-map-search-input"
            @input="scheduleGeocodeSearch"
            @keyup.enter="runGeocode"
            @clear="clearGeocodeSearch"
          />
          <button type="button" class="travel-map-search-submit" :aria-label="isEn ? 'Search' : '搜索'" @click="runGeocode">⌕</button>
          <button
            v-if="geocodeQuery || geocodeResults.length || temporarySearchPlace"
            type="button"
            class="travel-map-search-close"
            :aria-label="isEn ? 'Clear search' : '清空搜索'"
            @click="closeGeocodeSearch"
          >×</button>
        </div>
        <div v-if="geocodeLoading || (geocodeOpen && geocodeResults.length)" class="travel-map-search-results">
          <div v-if="geocodeLoading" class="travel-map-search-state">{{ isEn ? 'Searching…' : '搜索中…' }}</div>
          <button v-for="result in geocodeResults" :key="`${result.lng}-${result.lat}-${result.name}`" type="button" class="travel-map-search-result" @click="pickGeocodeResult(result)">
            <span class="travel-map-search-result-info">
              <span class="travel-map-search-result-name">{{ result.name }}</span>
              <span class="travel-map-search-result-address">{{ result.address }}</span>
            </span>
            <span
              class="travel-map-search-result-add"
              role="button"
              tabindex="0"
              :title="isEn ? 'Add to current day' : '直接加入当天行程'"
              :aria-label="isEn ? 'Add to current day' : '加入当天行程'"
              @click.stop="temporarySearchPlace = result; addTemporarySearchPlace()"
            >+</span>
          </button>
        </div>
        <div v-else-if="temporarySearchPlace" class="travel-map-search-preview">
          <div class="travel-map-search-preview-info">
            <span class="travel-map-search-preview-name">{{ temporarySearchPlace.name }}</span>
            <span v-if="temporarySearchPlace.address" class="travel-map-search-preview-addr">{{ temporarySearchPlace.address }}</span>
          </div>
          <button type="button" class="travel-map-search-preview-add" @click="addTemporarySearchPlace">{{ isEn ? '+ Add to Day' : '＋ 加入当天' }}</button>
          <button type="button" class="travel-map-search-preview-close" :aria-label="isEn ? 'Close preview' : '关闭预览'" @click="temporarySearchPlace = null">×</button>
        </div>
      </div>

      <div class="travel-map-floating-panel" :class="{ collapsed: itineraryCollapsed }">
        <div class="travel-map-floating-header">
          <div class="travel-map-floating-title-row" @click.stop>
            <div v-if="!titleEditing" class="travel-map-floating-title">{{ title || (isEn ? 'My Travel Map' : '我的旅游地图') }}</div>
            <el-input
              v-else
              v-model="title"
              maxlength="60"
              :placeholder="isEn ? 'Map name' : '地图名称'"
              :aria-label="isEn ? 'Map name' : '地图名称'"
              class="travel-map-floating-title-input"
              autofocus
              @blur="finishTitleEditing"
              @keyup.enter="finishTitleEditing"
            />
            <button
              v-if="!titleEditing"
              type="button"
              class="travel-map-title-edit-button"
              :title="isEn ? 'Edit map name' : '编辑地图名称'"
              :aria-label="isEn ? 'Edit map name' : '编辑地图名称'"
              @click="startTitleEditing"
            >{{ isEn ? 'Edit' : '编辑' }}</button>
          </div>
          <button type="button" class="travel-map-collapse-button" :aria-label="itineraryCollapsed ? (isEn ? 'Expand itinerary' : '展开行程') : (isEn ? 'Collapse itinerary' : '收起行程')" @click="itineraryCollapsed = !itineraryCollapsed"><span class="travel-map-collapse-glyph">{{ itineraryCollapsed ? '›' : '‹' }}</span></button>
          <div class="travel-map-floating-date">{{ dateRange }}</div>
          <div v-show="!itineraryCollapsed" class="travel-map-floating-actions">
            <button type="button" @click="mapRef?.fitAll()">{{ isEn ? '◉ Fit All' : '◉ 总览' }}</button>
            <button type="button" @click="drawerVisible = true">{{ isEn ? '▣ My Maps' : '▣ 我的地图' }}</button>
            <button type="button" @click="shareDialogVisible = true">{{ isEn ? '↗ Share' : '↗ 分享' }}</button>
          </div>
          <div v-show="!itineraryCollapsed" class="travel-map-layer-switcher" @click.stop>
            <span>{{ isEn ? 'Map' : '底图' }}</span>
            <button
              v-for="layer in BASE_LAYERS"
              :key="layer.value"
              type="button"
              :class="{ active: baseLayer === layer.value }"
              :title="layer.desc"
              @click="baseLayer = layer.value"
            >{{ layer.label }}</button>
            <span class="travel-map-layer-divider" aria-hidden="true"></span>
            <!-- 简洁名称模式：隐藏点位图标框，只显示名称文字，行程连线保留 -->
            <button
              type="button"
              :class="{ active: simplePointLabel }"
              :title="simplePointLabel ? (isEn ? 'Showing names only; click to restore full icons' : '点位当前只显示名称，点击恢复完整图标') : (isEn ? 'Show point names only without icon frames' : '只显示点位名称、隐藏图标背景框（连线保留）')"
              @click="simplePointLabel = !simplePointLabel"
            >{{ isEn ? 'Names Only' : '仅名称' }}</button>
          </div>
          <!-- 保存状态条：拖动/编辑后让用户明确知道存没存上 -->
          <div
            v-show="!itineraryCollapsed && saveState !== 'idle'"
            class="travel-map-save-state"
            :class="`is-${saveState}`"
            role="status"
            aria-live="polite"
          >
            <span v-if="saveState === 'saving'" class="travel-map-save-spinner" aria-hidden="true"></span>
            <template v-if="saveState === 'saving'">{{ isEn ? 'Saving…' : '保存中…' }}</template>
            <template v-else-if="saveState === 'saved'">{{ isEn ? `✓ Saved ${lastSavedAt}` : `✓ 已保存 ${lastSavedAt}` }}</template>
            <template v-else-if="saveState === 'error'">
              {{ isEn ? 'Save failed, retrying soon' : '保存失败，稍后自动重试' }}
              <span role="button" tabindex="0" class="travel-map-save-retry" @click="handleSave()">{{ isEn ? 'Retry now' : '立即重试' }}</span>
            </template>
          </div>
        </div>
        <div
          v-show="!itineraryCollapsed"
          v-loading="saving && !savingViewOnly"
          :element-loading-text="isEn ? 'Saving…' : '保存中…'"
          element-loading-background="rgba(248, 250, 252, 0.55)"
          class="travel-map-floating-days"
        >
          <div v-for="day in days" :key="day.id" class="travel-map-floating-day" :class="{ active: activeDayId === day.id }">
            <div
              class="travel-map-day-head"
              role="button"
              tabindex="0"
              @click="activeDayId = activeDayId === day.id ? '' : day.id"
              @keydown.enter="activeDayId = activeDayId === day.id ? '' : day.id"
              @keydown.space.prevent="activeDayId = activeDayId === day.id ? '' : day.id"
            >
              <span>{{ isEn ? `Day ${day.dayNumber}` : `第${day.dayNumber}天` }} <span v-if="day.startLocation">◎ {{ day.startLocation }}</span><span v-if="activeDayId === day.id" class="travel-map-day-count"> · {{ isEn ? `${activeDaySummary.pointCount} pts` : `${activeDaySummary.pointCount}个点` }}<template v-if="activeDaySummary.pointDistance > 0"> · {{ isEn ? formatDistance(activeDaySummary.pointDistance) : `共${formatDistance(activeDaySummary.pointDistance)}` }}</template><template v-if="activeDaySummary.routeCount > 0"> · {{ isEn ? `${activeDaySummary.routeCount} routes` : `${activeDaySummary.routeCount}条路线` }}</template></span></span>
              <span class="travel-map-day-toggle" :class="{ expanded: activeDayId === day.id }" aria-hidden="true"></span>
              <button
                v-if="days.length > 1"
                type="button"
                class="travel-map-day-delete"
                :aria-label="isEn ? `Delete ${day.title || `Day ${day.dayNumber}`}` : `删除${day.title || `第 ${day.dayNumber} 天`}`"
                :title="isEn ? 'Delete this day' : '删除这一天'"
                @click.stop="deleteDay(day)"
              >
                <span class="travel-map-day-delete-icon" aria-hidden="true"></span>
              </button>
            </div>
            <div v-if="activeDayId === day.id" class="travel-map-day-body">
              <div class="travel-map-day-date-field">
                <span class="travel-map-day-date-label">{{ isEn ? 'Date' : '日期' }}</span>
                <el-input
                  v-model="day.date"
                  type="date"
                  size="small"
                  :aria-label="isEn ? `Day ${day.dayNumber} date` : `第${day.dayNumber}天日期`"
                  class="travel-map-day-date-input"
                  @change="fillFollowingDates(days.findIndex((item) => item.id === day.id))"
                />
              </div>
              <div v-if="day.startTime || day.startLocation" class="travel-map-day-meta">{{ isEn ? 'Depart' : '出发' }} {{ day.startTime || '--:--' }} · {{ day.startLocation || (isEn ? 'No location' : '未设置地点') }}</div>
              <!-- 行整体承担「点击定位」：HTML 规范不允许 button 嵌套 button（行内还有
                   序号/删除按钮和拖拽把手），这里用 div[role=button] + 键盘事件替代 -->
              <template v-for="(p, index) in dayPoints" :key="p.id">
                <div
                  v-if="index > 0 && dayPointSegmentDistances[index] > 0"
                  class="travel-map-stop-connector"
                >
                  <span class="travel-map-stop-connector-line" aria-hidden="true"></span>
                  <span class="travel-map-stop-connector-dist">↓ {{ formatDistance(dayPointSegmentDistances[index]) }}</span>
                </div>
                <div
                  role="button"
                  tabindex="0"
                  class="travel-map-stop"
                  :class="{ 'travel-map-stop--visited': p.visited }"
                  @click="locatePoint(p)"
                  @keydown.enter.prevent="locatePoint(p)"
                  @keydown.space.prevent="locatePoint(p)"
                >
                <!-- 排序把手：鼠标按住拖动，聚焦后 ↑↓ 也能调顺序。
                     注意必须是 span（Sortable 会忽略 button/input 上的 mousedown 不起拖） -->
                <span
                  role="button"
                  tabindex="0"
                  class="travel-map-stop-drag"
                  :aria-label="isEn ? `Reorder ${p.name} (position ${index + 1}), use arrow keys` : `调整${p.name}顺序（当前第 ${index + 1} 个），按上下方向键移动`"
                  :title="isEn ? 'Drag to reorder (or use ↑↓ keys)' : '拖动排序（聚焦后也可按 ↑↓）'"
                  @keydown.up.prevent="reorderDayPoints(index, index - 1)"
                  @keydown.down.prevent="reorderDayPoints(index, index + 1)"
                ><span class="travel-map-stop-drag-grip" aria-hidden="true">⠿</span></span>
                <button
                  type="button"
                  class="travel-map-stop-index"
                  :class="{ visited: p.visited }"
                  :aria-label="p.visited ? (isEn ? `Unmark ${p.name} as visited` : `取消${p.name}的已到达标记`) : (isEn ? `Mark ${p.name} as visited` : `标记${p.name}为已到达`)"
                  :title="p.visited ? (isEn ? 'Unmark visited' : '取消已到达') : (isEn ? 'Mark as visited' : '标记为已到达')"
                  @click.stop="togglePointVisited(p)"
                >{{ p.visited ? '✓' : index + 1 }}</button>
                <span class="travel-map-stop-main">
                  <span class="travel-map-stop-row">
                    <span class="travel-map-stop-name">{{ p.name }}</span>
                    <el-select
                      :model-value="p.category"
                      size="small"
                      class="travel-map-stop-category-select"
                      :aria-label="isEn ? `${p.name} category` : `${p.name}点位类型`"
                      @click.stop
                      @update:model-value="(category) => updatePointCategory(p, category as PointCategory)"
                    >
                      <el-option
                        v-for="category in POINT_CATEGORIES"
                        :key="category.value"
                        :value="category.value"
                        :label="`${category.emoji} ${category.label}`"
                      />
                    </el-select>
                  </span>
                  <span v-if="p.note" class="travel-map-stop-note" :title="p.note">{{ p.note }}</span>
                </span>
                <span class="travel-map-stop-time">{{ p.stayMinutes ? (isEn ? `${p.stayMinutes}m` : `${p.stayMinutes}分钟`) : '' }}</span>
                <button
                  type="button"
                  class="travel-map-stop-edit"
                  :aria-label="isEn ? `Edit ${p.name}` : `编辑${p.name}`"
                  :title="isEn ? 'Edit point details' : '编辑点位详情'"
                  @click.stop="handlePointClick(p.id)"
                >✎</button>
                <button
                  type="button"
                  class="travel-map-stop-delete"
                  :aria-label="isEn ? `Delete ${p.name}` : `删除${p.name}`"
                  :title="isEn ? 'Delete point' : '删除节点'"
                  @click.stop="deletePointFromItinerary(p)"
                  >×</button>
                </div>
              </template>
              <div
                v-for="r in dayRoutes"
                :key="r.id"
                :ref="el => setRouteCardRef(r.id, el as HTMLElement | null)"
                class="travel-map-route-summary"
                :class="{ active: selectedRouteId === r.id }"
                @click="handleRouteClick(r.id); locateRoute(r)"
              >
                <button
                  type="button"
                  class="travel-map-route-dot"
                  :style="{ backgroundColor: r.color }"
                  :title="isEn ? 'Click to change route color' : '点击切换路线颜色'"
                  :aria-label="isEn ? 'Change route color' : '切换路线颜色'"
                  @click.stop="cycleRouteColor(r)"
                ></button>
                <span class="travel-map-route-name">{{ r.name }}</span>
                <span class="travel-map-stop-time">
                  {{ formatDistance(r.distance) }}<template v-if="r.durationSeconds"> · {{ isEn ? `${Math.round(r.durationSeconds / 60)}m` : `${Math.round(r.durationSeconds / 60)}分` }}</template><template v-if="r.kind === 'road' && getSharpTurns(r.id) > 0"> · {{ isEn ? `${getSharpTurns(r.id)} turns` : `急弯${getSharpTurns(r.id)}` }}</template>
                </span>
                <button
                  type="button"
                  class="travel-map-stop-delete"
                  :aria-label="isEn ? `Delete route ${r.name}` : `删除路线${r.name}`"
                  :title="isEn ? 'Delete route' : '删除路线'"
                  @click.stop="deleteRoute(r.id)"
                >×</button>
              </div>
              <button type="button" class="travel-map-add-stop" @click.stop="openGeocodeSearch">
                {{ isEn ? '⌕ Search to add destination' : '⌕ 搜索添加新的目的地' }}
              </button>
            </div>
          </div>
        </div>
        <button v-show="!itineraryCollapsed" type="button" class="travel-map-add-day" @click="createDay">{{ isEn ? '+ Add Day' : '＋ 添加一天' }}</button>
      </div>
      <!-- 底部悬浮工具栏：浏览 / 标点 / 画直线 / 沿道路画路线 / 绘制控制 -->
      <div class="travel-map-toolbar" @click.stop>
        <template v-if="mode === 'route' || mode === 'route-osrm'">
          <span class="travel-map-toolbar-status">
            <template v-if="mode === 'route'">{{ isEn ? '📏 Straight Line' : '📏 画直线' }}</template>
            <template v-else>{{ isEn ? `🚶 Along Road (${OSRM_PROFILES.find((p) => p.value === osrmProfile)?.label})` : `🚶 沿道路（${OSRM_PROFILES.find((p) => p.value === osrmProfile)?.label}）` }}<span v-if="osrmLoading">{{ isEn ? '· Routing…' : '· 算路中…' }}</span></template>
            <strong class="travel-map-toolbar-dist">{{ formatDistance(draftDistance) }}</strong>
          </span>
          <button type="button" class="travel-map-tool-btn" :disabled="!draftPath.length" :title="isEn ? 'Undo step (Ctrl+Z)' : '撤销一步 (Ctrl+Z)'" @click="undoDraftNode">{{ isEn ? '↶ Undo' : '↶ 撤销' }}</button>
          <button type="button" class="travel-map-tool-btn primary" :disabled="draftPath.length < 2" :title="isEn ? 'Finish drawing (Enter)' : '完成绘制 (Enter)'" @click="finishDrawRoute">{{ isEn ? '✓ Done' : '✓ 完成' }}</button>
          <button type="button" class="travel-map-tool-btn" :title="isEn ? 'Cancel drawing (Esc)' : '取消绘制 (Esc)'" @click="cancelDrawRoute">{{ isEn ? 'Cancel' : '取消' }}</button>
        </template>
        <template v-else>
          <button type="button" class="travel-map-tool-btn" :class="{ active: mode === 'browse' }" :title="isEn ? 'Browse map & click points to edit' : '浏览地图、点击点位编辑'" @click="mode = 'browse'">{{ isEn ? '👆 Browse' : '👆 浏览' }}</button>
          <button type="button" class="travel-map-tool-btn" :class="{ active: mode === 'point' }" :title="isEn ? 'Click anywhere on map to add point (Esc to exit)' : '点击地图任意位置标点 (Esc 退出)'" @click="setMode('point')">📍 {{ mode === 'point' ? (isEn ? 'Click map…' : '点击地图标点…') : (isEn ? 'Add Point' : '标点') }}</button>
          <button type="button" class="travel-map-tool-btn" :title="isEn ? 'Click on map to draw a straight-line route' : '在地图上依次点击画直线路线'" @click="startDrawRoute">{{ isEn ? '📏 Straight' : '📏 画直线' }}</button>
          <div class="travel-map-osrm-group">
            <button type="button" class="travel-map-tool-btn" :title="isEn ? 'Click existing points to route along real roads' : '依次点击已有点位，沿真实道路自动算路'" @click="startDrawOsrmRoute">{{ isEn ? '🛣️ Road' : '🛣️ 沿道路' }}</button>
            <select v-model="osrmProfile" class="travel-map-osrm-select" :aria-label="isEn ? 'Travel mode' : '出行方式'" :title="isEn ? 'Select travel mode for road routing' : '选择沿道路算路的出行方式'">
              <option v-for="p in OSRM_PROFILES" :key="p.value" :value="p.value">{{ p.emoji }} {{ p.label }}</option>
            </select>
          </div>
          <button
            type="button"
            class="travel-map-tool-btn"
            :class="{ active: hidePointLabels }"
            :title="hidePointLabels ? (isEn ? 'Show point labels on map' : '恢复显示地图上的点位标签') : (isEn ? 'Temporarily hide point labels for overview' : '临时隐藏地图上的点位标签，方便看全览')"
            @click="hidePointLabels = !hidePointLabels"
          >{{ hidePointLabels ? (isEn ? '👁️ Show Labels' : '👁️ 显示标签') : (isEn ? '🙈 Hide Labels' : '🙈 隐藏标签') }}</button>
          <button
            type="button"
            class="travel-map-tool-btn"
            :class="{ active: hideDistanceLabels }"
            :title="hideDistanceLabels ? (isEn ? 'Show route distance labels' : '恢复显示连线与路线距离标签') : (isEn ? 'Temporarily hide distance labels for overview' : '临时隐藏连线与路线距离标签，方便缩远看全览')"
            @click="hideDistanceLabels = !hideDistanceLabels"
          >{{ hideDistanceLabels ? (isEn ? '👁️ Show Dist' : '👁️ 显示距离') : (isEn ? '🙈 Hide Dist' : '🙈 隐藏距离') }}</button>
        </template>
      </div>

      <div
        v-if="contextMenu.visible"
        class="travel-map-context-menu"
        :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
        @click.stop
      >
        <button type="button" @click="addPointFromContextMenu">{{ isEn ? '📍 Add Point Here' : '📍 在此新增点位' }}</button>
        <button type="button" @click="startRouteFromContextMenu">{{ isEn ? '📏 Draw Line From Here' : '📏 从此处画直线' }}</button>
        <button type="button" @click="copyCoordFromContextMenu">{{ isEn ? '📋 Copy Coordinates' : '📋 复制经纬度' }}</button>
      </div>
      <div class="travel-map-map-shell">
        <div class="w-full h-[640px] sm:h-[720px] rounded-2xl overflow-hidden border border-border-subtle">
        <TiandituMap
          ref="mapRef"
          :points="visibleMapPoints"
          :routes="dayRoutes"
          :center="center"
          :zoom="zoom"
          :base-layer="baseLayer"
          :mode="mode"
          :draft-path="draftPath"
          :draft-color="draftColor"
          :simple-label="simplePointLabel"
          :hide-labels="hidePointLabels"
          :hide-distances="hideDistanceLabels"
          :selected-point-id="selectedPointId"
          :selected-route-id="selectedRouteId"
          @map-click="handleMapClick"
          @map-right-click="handleMapRightClick"
          @map-blank-click="handleMapBlankClick"
          @point-click="handlePointClick"
          @route-click="handleRouteClick"
          @route-osrm-point="handleOsrmRouteFromPoint"
          @view-change="handleViewChange"
        />
        </div>
      </div>
    </div>

    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <div class="space-y-3 text-body-sm text-ink-800">
        <template v-if="isEn">
          <p><strong>Add Points:</strong> Click "Add Point" on the toolbar, then click anywhere on the map to add a point with name, category, elevation, and notes. You can also right-click the map to add a point.</p>
          <p><strong>Elevation:</strong> Tianditu does not provide an elevation lookup API, so please enter elevation manually. Switch the base layer to Terrain to see topography.</p>
          <p><strong>Draw Routes:</strong> Use "Straight" for freehand straight-line routes or "Road" to route along real roads between existing points via OSRM.</p>
          <p><strong>Multiple Maps:</strong> Sign in to create, switch, and manage multiple maps in "My Maps".</p>
          <p><strong>Share:</strong> Toggle "Share to Map Plaza" to generate a public link viewable without login.</p>
          <p class="text-ink-500">Limits: up to {{ LIMITS.points }} points and {{ LIMITS.routes }} routes per map, {{ LIMITS.routeNodes }} nodes per route.</p>
          <p>Amap Route Planner: plan detailed driving or transit routes on Amap.</p>
          <a href="https://www.amap.com/plan" target="_blank" rel="noopener noreferrer" class="text-accent-600 hover:underline">Open Amap Route Planner</a>
        </template>
        <template v-else>
          <p><strong>标点：</strong>点击工具条的「标点」，然后在地图上点击想标注的位置，填写名称、分类（露营地 / 商店超市 / 水源 / 观景点等）、海拔和备注；也可以在「标点」模式下右键地图直接新增。</p>
          <p><strong>海拔：</strong>天地图官方没有提供「经纬度查海拔」的接口，因此海拔需要手动填写，可参考户外 App 或地形图等高线。把底图切到「地形」可以直观看到山势起伏。</p>
          <p><strong>画直线：</strong>点击「画直线」后在地图上依次点击各个节点，系统会实时显示累计里程；点「结束绘制」保存这条路线。节点之间是直线段，不依赖路网，适合徒步、越野和自驾的概略规划。</p>
          <p><strong>多张地图：</strong>登录后可以在「我的地图」里创建、切换和删除多张地图，每次出行一张互不干扰。</p>
          <p><strong>分享：</strong>打开「分享到地图广场」开关后会生成公开链接，任何人无需登录都能查看；同时这张地图会出现在「地图广场」。关掉开关后链接立即失效，广场里也不再显示。</p>
          <p class="text-ink-500">上限：单张地图最多 {{ LIMITS.points }} 个点位、{{ LIMITS.routes }} 条路线，单条路线最多 {{ LIMITS.routeNodes }} 个节点。</p>
          <p>高德官方路书：可在高德地图规划更完整的驾车/公共交通路线。</p>
          <a href="https://www.amap.com/plan" target="_blank" rel="noopener noreferrer" class="text-accent-600 hover:underline">打开高德官方路书</a>
        </template>
      </div>
    </ToolDetail>

    <PointEditDialog
      v-model="pointDialogVisible"
      :point="editingPoint"
      :lng="pendingLng"
      :lat="pendingLat"
      :days="days"
      :active-day-id="activeDayId"
      @submit="handlePointSubmit"
      @delete="handlePointDelete"
    />

    <MyMapsDrawer
      v-model="drawerVisible"
      :current-id="mapId"
      @open="openMap"
      @deleted="(id) => {
        const uid = userStore.getUserInfo?.uid
        if (uid) clearLastMapId(uid)
        if (id === mapId) bootstrap()
      }"
    />

    <el-dialog v-model="shareDialogVisible" :title="isEn ? 'Share & Map Info' : '分享与地图信息'" width="440px" append-to-body>
      <div class="space-y-4">
        <div>
          <label class="block text-xs font-medium text-ink-600 mb-1">{{ isEn ? 'Map Description (Optional)' : '地图简介（选填）' }}</label>
          <el-input
            v-model="description"
            type="textarea"
            :rows="2"
            maxlength="500"
            :placeholder="isEn ? 'Highlights, best season, or tips for this route…' : '写一点这条线路的亮点、适合季节或注意事项…'"
          />
        </div>
        <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-gray-50 border border-border-subtle">
          <div class="min-w-0">
            <div class="text-sm font-medium text-ink-900">{{ isEn ? 'Share to Map Plaza' : '分享到地图广场' }}</div>
            <p class="text-xs text-ink-500 mt-0.5">{{ isEn ? 'Generate a public link viewable by anyone without signing in' : '开启后生成公开链接，任何人无需登录即可查看' }}</p>
          </div>
          <el-switch
            :model-value="isPublic"
            :disabled="!isLoggedIn || saving"
            @update:model-value="toggleShare"
          />
        </div>
        <div v-if="!isLoggedIn" class="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
          {{ isEn ? 'Please sign in first to enable public sharing.' : '请先登录后再开启公开分享。' }}
        </div>
        <div v-if="isPublic && shareUrl" class="flex items-center gap-2">
          <el-input :model-value="shareUrl" readonly size="small" />
          <el-button size="small" type="primary" @click="copyShareUrl">{{ isEn ? 'Copy Link' : '复制链接' }}</el-button>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<style scoped>
.travel-map-workspace { position: relative; isolation: isolate; z-index: 0; height: calc(100vh - 118px); min-height: 620px; margin-top: 12px; overflow: hidden; background: #eaf0f6; }
.travel-map-workspace > .p-3, .travel-map-workspace > .p-4, .travel-map-workspace > .grid { display: none; }
.travel-map-workspace > .travel-map-map-shell { position: absolute; inset: 0; display: block; height: 100%; min-height: 100%; z-index: 0; }
.travel-map-workspace > .relative { position: static; }
.travel-map-map-shell { position: absolute; inset: 0; height: 100%; min-height: 100%; z-index: 0; isolation: isolate; }
.travel-map-map-shell > aside { display: none; }
.travel-map-map-shell > div:last-child { position: relative; z-index: 0; height: 100%; min-height: 100%; border: 0; border-radius: 0; }
.travel-map-canvas > .p-3, .travel-map-canvas > .p-4, .travel-map-canvas > .grid { display: none; }
.travel-map-canvas > .relative { display: block; height: 100%; min-height: 100%; }
.travel-map-canvas > .relative > aside { display: none; }
.travel-map-canvas > .relative > div:last-child { height: 100%; min-height: 100%; border: 0; border-radius: 0; }
.travel-map-search-overlay { position: absolute; z-index: 20; top: 18px; left: 50%; width: min(620px, calc(100% - 420px)); transform: translateX(-50%); }
.travel-map-search-bar { height: 52px; display: flex; align-items: center; min-height: 52px; padding: 0 8px 0 18px; border: 1px solid rgba(148,163,184,.4); border-radius: 4px; background: rgba(255,255,255,.98); box-shadow: 0 8px 24px rgba(15,23,42,.2); }
.travel-map-search-region { flex: none; padding-right: 14px; color: #64748b; font-size: 14px; border-right: 1px solid #e2e8f0; }
.travel-map-search-input { flex: 1; min-width: 0; }
.travel-map-search-input :deep(.el-input__wrapper) { min-height: 48px; padding: 0 12px; box-shadow: none; background: transparent; }
.travel-map-search-input :deep(.el-input__inner) { height: 48px; color: #334155; font-size: 16px; }
.travel-map-search-submit, .travel-map-search-close { flex: none; width: 42px; height: 42px; display: inline-flex; align-items: center; justify-content: center; padding: 0; color: #2589e8; font-size: 25px; line-height: 1; border: 0; background: transparent; cursor: pointer; }
.travel-map-search-submit:hover { background: #eff6ff; border-radius: 6px; }
.travel-map-search-close { color: #64748b; font-size: 30px; font-weight: 300; transform: translateY(-1px); }
.travel-map-search-close:hover { color: #334155; background: #f1f5f9; border-radius: 6px; }
.travel-map-search-results { max-height: min(430px, calc(100vh - 150px)); margin-top: 4px; overflow-y: auto; border: 1px solid #e2e8f0; border-radius: 4px; background: rgba(255,255,255,.98); box-shadow: 0 8px 24px rgba(15,23,42,.2); }
.travel-map-search-result { width: 100%; display: flex; align-items: center; gap: 12px; padding: 13px 18px; color: #334155; text-align: left; border: 0; border-bottom: 1px solid #f1f5f9; background: transparent; cursor: pointer; }
.travel-map-search-result:hover { background: #eff6ff; }
.travel-map-search-result-info { min-width: 0; flex: 1; display: flex; align-items: center; gap: 12px; }
.travel-map-search-result-name { flex: none; color: #0f7bdc; font-size: 15px; font-weight: 650; }
.travel-map-search-result-address { min-width: 0; overflow: hidden; color: #94a3b8; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.travel-map-search-result-add { flex: none; width: 34px; height: 34px; display: inline-flex; align-items: center; justify-content: center; color: white; font-size: 24px; line-height: 1; border-radius: 3px; background: #168fe8; cursor: pointer; }
.travel-map-search-result-add:hover { background: #0b78ca; }
.travel-map-search-state { padding: 18px; color: #94a3b8; font-size: 13px; text-align: center; }
.travel-map-floating-panel { position: absolute !important; z-index: 10; isolation: isolate; top: 18px; left: 52px; right: 12px; bottom: 52px; width: min(338px, calc(100vw - 64px)); display: flex; flex-direction: column; overflow: hidden; border: 1px solid rgba(148,163,184,.35); border-radius: 4px; background: rgba(255,255,255,.98); box-shadow: 0 8px 24px rgba(15,23,42,.18); pointer-events: auto; transition: width .22s ease, height .22s ease, top .22s ease, left .22s ease, right .22s ease, bottom .22s ease, border-radius .22s ease, box-shadow .22s ease; }
.travel-map-floating-header { flex: none; padding: 14px 14px 10px; color: white; background: #347fdc; }
.travel-map-floating-title-row { display: flex; align-items: center; gap: 8px; min-height: 38px; padding-right: 54px; transition: opacity .16s ease; }
.travel-map-floating-title { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 17px; font-weight: 650; text-align: left; }
.travel-map-title-edit-button { flex: none; padding: 4px 0; color: rgba(255,255,255,.78); font-size: 12px; border: 0; background: transparent; cursor: pointer; transition: color .15s ease; }
.travel-map-title-edit-button:hover { color: white; text-decoration: underline; }
.travel-map-floating-title-input { flex: 1; min-width: 0; }
.travel-map-floating-title-input :deep(.el-input__wrapper) { min-height: 34px; padding: 0 9px; background: rgba(255,255,255,.14); box-shadow: inset 0 0 0 1px rgba(255,255,255,.45); border-radius: 7px; transition: background-color .15s ease, box-shadow .15s ease; }
.travel-map-floating-title-input :deep(.el-input__wrapper:hover) { background: rgba(255,255,255,.2); }
.travel-map-floating-title-input :deep(.el-input__inner) { height: 34px; color: white; font-size: 16px; font-weight: 650; text-align: left; }
.travel-map-floating-title-input :deep(.el-input__inner::placeholder) { color: rgba(255,255,255,.76); }
.travel-map-floating-title-input :deep(.el-input__wrapper.is-focus) { background: rgba(255,255,255,.22); box-shadow: inset 0 0 0 1px rgba(255,255,255,.86), 0 0 0 3px rgba(255,255,255,.14); }
.travel-map-context-menu { position: absolute; z-index: 30; min-width: 116px; padding: 4px; border: 1px solid #dbe3ee; border-radius: 6px; background: white; box-shadow: 0 8px 22px rgba(15,23,42,.2); }
.travel-map-context-menu button { width: 100%; padding: 8px 12px; color: #1e293b; font-size: 13px; text-align: left; border: 0; border-radius: 4px; background: transparent; cursor: pointer; }
.travel-map-context-menu button:hover { color: #1769d2; background: #eff6ff; }
.travel-map-collapse-button { position: absolute; top: 0; right: 0; width: 54px; height: 58px; display: flex; align-items: center; justify-content: center; padding: 0; color: rgba(255,255,255,.9); font-size: 22px; line-height: 1; border: 0; border-left: 1px solid rgba(255,255,255,.16); border-radius: 0; background: rgba(14,55,117,.12); cursor: pointer; }
.travel-map-collapse-glyph { display: block; transform: translateY(-1px); font-size: 22px; line-height: 1; }
.travel-map-floating-panel.collapsed { width: 62px !important; height: 62px !important; top: 40px !important; left: 52px !important; right: auto !important; bottom: auto !important; min-width: 62px !important; max-width: 62px !important; min-height: 62px !important; max-height: 62px !important; overflow: hidden !important; padding: 0 !important; }
.travel-map-floating-panel.collapsed > .travel-map-floating-header { position: relative; width: 62px !important; height: 62px !important; min-height: 62px !important; display: block; padding: 0 !important; }
.travel-map-floating-panel.collapsed > .travel-map-floating-header ~ * { display: none !important; visibility: hidden !important; }
.travel-map-floating-panel.collapsed .travel-map-floating-title-row { visibility: hidden; opacity: 0; }
.travel-map-floating-panel.collapsed .travel-map-floating-date { visibility: hidden; opacity: 0; }
.travel-map-floating-panel.collapsed .travel-map-collapse-button { position: absolute; top: 50%; left: 50%; display: flex; width: 34px; height: 34px; margin: 0; padding: 0; align-items: center; justify-content: center; transform: translate(-50%, -50%); border: 1px solid rgba(255,255,255,.75); border-radius: 50%; background: rgba(0,0,0,.12); }
.travel-map-floating-date { margin-top: 6px; font-size: 12px; text-align: center; opacity: .9; transition: opacity .16s ease; }
.travel-map-floating-actions { display: grid; grid-template-columns: repeat(3,1fr); margin: 14px -16px 0; border-top: 1px solid rgba(255,255,255,.25); }
.travel-map-floating-actions button { padding: 10px 4px; color: white; font-size: 12px; border: 0; border-right: 1px solid rgba(255,255,255,.25); background: transparent; cursor: pointer; }
.travel-map-floating-actions button:last-child { border-right: 0; }
.travel-map-floating-actions button:hover { background: rgba(255,255,255,.12); }
.travel-map-layer-switcher { display: flex; align-items: center; gap: 3px; margin: 12px 12px 0; padding: 4px; color: rgba(255,255,255,.82); font-size: 12px; background: rgba(15,57,125,.22); border: 1px solid rgba(255,255,255,.22); border-radius: 9px; }
.travel-map-layer-switcher span { flex: none; padding: 0 6px 0 4px; color: rgba(255,255,255,.86); font-size: 11px; font-weight: 600; letter-spacing: .02em; }
.travel-map-layer-switcher button { flex: 1; min-width: 0; padding: 6px 5px; color: rgba(255,255,255,.86); font-size: 12px; line-height: 1.2; border: 0; border-radius: 6px; background: transparent; cursor: pointer; transition: color .15s ease, background-color .15s ease, box-shadow .15s ease; }
.travel-map-layer-switcher button:hover { color: white; background: rgba(255,255,255,.14); }
.travel-map-layer-switcher button.active { color: #1769d2; background: white; box-shadow: 0 1px 4px rgba(15,23,42,.18); font-weight: 600; }
.travel-map-layer-divider { width: 1px; height: 16px; flex: none; margin: 0 3px; background: rgba(255,255,255,.35); }
.travel-map-floating-days { position: relative; flex: 1; overflow-y: auto; background: #fff; }
/* 保存状态条（头部蓝底上的小字） */
.travel-map-save-state { display: flex; align-items: center; gap: 5px; margin: 9px 14px 0; color: rgba(255, 255, 255, 0.85); font-size: 11px; line-height: 1.2; }
.travel-map-save-state.is-saved { color: #bbf7d0; }
.travel-map-save-state.is-error { color: #fecaca; }
.travel-map-save-spinner { width: 10px; height: 10px; flex: none; border: 1.5px solid rgba(255, 255, 255, 0.4); border-top-color: #fff; border-radius: 50%; animation: travel-map-save-rotate 0.8s linear infinite; }
.travel-map-save-retry { margin-left: 2px; color: #fff; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
.travel-map-save-retry:hover { opacity: 0.85; }
@keyframes travel-map-save-rotate { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .travel-map-save-spinner { animation: none; } }
.travel-map-floating-day { border-bottom: 1px solid #e2e8f0; }
.travel-map-floating-day.active { background: #f5f9ff; }
.travel-map-day-head { width: 100%; height: 48px; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 14px; color: #475569; font-size: 14px; text-align: left; cursor: pointer; }
.travel-map-day-head > span:first-child { flex: 1; min-width: 0; }
.travel-map-day-toggle, .travel-map-day-delete { width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; flex: none; padding: 0; line-height: 1; border-radius: 4px; }
.travel-map-day-toggle { position: relative; color: #64748b; font-size: 0; transform: none; }
.travel-map-day-toggle::before, .travel-map-day-toggle::after { content: ''; position: absolute; top: 11px; left: 6px; width: 12px; height: 2px; border-radius: 2px; background: currentColor; transition: transform .18s ease; }
.travel-map-day-toggle::before { transform: rotate(45deg) translate(2px, -2px); }
.travel-map-day-toggle::after { transform: rotate(-45deg) translate(-2px, -2px); }
.travel-map-day-toggle.expanded::before { transform: rotate(-45deg) translate(2px, 2px); }
.travel-map-day-toggle.expanded::after { transform: rotate(45deg) translate(-2px, 2px); }
.travel-map-day-delete { color: #94a3b8; font-size: 0; transform: none; border: 0; background: transparent; cursor: pointer; }
.travel-map-day-delete-icon { position: relative; display: block; width: 14px; height: 14px; }
.travel-map-day-delete-icon::before, .travel-map-day-delete-icon::after { content: ''; position: absolute; top: 6px; left: 0; width: 14px; height: 2px; border-radius: 2px; background: currentColor; }
.travel-map-day-delete-icon::before { transform: rotate(45deg); }
.travel-map-day-delete-icon::after { transform: rotate(-45deg); }
.travel-map-day-delete:hover { color: #dc2626; background: #fef2f2; }
.travel-map-floating-day.active .travel-map-day-head { color: #1769d2; font-weight: 600; }
.travel-map-day-count { color: #64748b; font-size: 11px; font-weight: 400; }
.travel-map-day-body { padding: 0 14px 12px; }
.travel-map-day-date-field { display: flex; align-items: center; gap: 8px; padding: 4px 0 9px 30px; }
.travel-map-day-date-label { flex: none; color: #64748b; font-size: 12px; }
.travel-map-day-date-input { flex: 1; min-width: 0; }
.travel-map-day-date-input :deep(.el-input__wrapper) { min-height: 30px; padding: 0 8px; box-shadow: inset 0 0 0 1px #dbe3ee; border-radius: 6px; }
.travel-map-day-date-input :deep(.el-input__inner) { height: 30px; color: #334155; font-size: 12px; }
.travel-map-day-meta { padding: 2px 0 8px 30px; color: #64748b; font-size: 12px; }
.travel-map-stop, .travel-map-route-summary { width: 100%; display: flex; align-items: center; gap: 8px; min-height: 38px; color: #475569; font-size: 13px; text-align: left; border: 0; background: transparent; }
.travel-map-stop-main { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 1px; min-height: 28px; }
.travel-map-stop-row { display: flex; align-items: center; gap: 7px; min-height: 28px; }
.travel-map-stop-note { overflow: hidden; color: #94a3b8; font-size: 11px; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
.travel-map-stop-connector { display: flex; align-items: center; gap: 8px; padding: 1px 0 1px 40px; user-select: none; }
.travel-map-stop-connector-line { width: 1.5px; height: 14px; border-left: 1.5px dashed #a5b4fc; flex: none; }
.travel-map-stop-connector-dist { color: #6366f1; font-size: 11px; font-weight: 500; line-height: 1.2; }
.travel-map-stop-category-select { flex: none; width: 108px; }
.travel-map-stop-category-select :deep(.el-select__wrapper) { min-height: 28px; padding: 0 7px; color: #64748b; background: transparent; box-shadow: none; }
.travel-map-stop-category-select :deep(.el-select__selected-item) { font-size: 11px; }
.travel-map-stop-category-select :deep(.el-select__caret) { color: #94a3b8; font-size: 12px; }
.travel-map-stop-category-select :deep(.el-select__wrapper:hover), .travel-map-stop-category-select :deep(.el-select__wrapper.is-focused) { background: #eef5ff; box-shadow: inset 0 0 0 1px #bfdbfe; }
.travel-map-stop { cursor: pointer; }
.travel-map-stop:hover { color: #1769d2; }
.travel-map-stop:focus-visible { outline: 2px solid #1595ed; outline-offset: -2px; border-radius: 6px; }
.travel-map-stop-index { width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; flex: none; padding: 0; color: white; border: 0; border-radius: 50%; background: #1595ed; font-size: 12px; cursor: pointer; }
.travel-map-stop-index:hover { background: #0b78ca; }
.travel-map-stop-index.visited { background: #16a34a; }
.travel-map-stop-index.visited:hover { background: #12813c; }
.travel-map-stop--visited .travel-map-stop-name { color: #94a3b8; }
.travel-map-stop-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 28px; }
.travel-map-stop-time { flex: none; color: #1689e7; font-size: 11px; }
.travel-map-stop-delete { flex: none; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; padding: 0; color: #94a3b8; font-size: 19px; line-height: 1; border: 0; border-radius: 4px; background: transparent; cursor: pointer; }
.travel-map-stop-delete:hover { color: #dc2626; background: #fef2f2; }
/* 排序把手：鼠标/触屏拖动，聚焦后 ↑↓ 微调 */
.travel-map-stop-drag { flex: none; width: 22px; height: 24px; display: inline-flex; align-items: center; justify-content: center; padding: 0; color: #b6c2d4; font-size: 14px; line-height: 1; border: 0; border-radius: 4px; background: transparent; cursor: grab; touch-action: none; }
.travel-map-stop-drag:hover { color: #1769d2; background: #eef5ff; }
.travel-map-stop-drag:active { cursor: grabbing; }
.travel-map-stop-drag:focus-visible { outline: 2px solid #1595ed; outline-offset: -1px; }
.travel-map-stop-drag-grip { pointer-events: none; user-select: none; letter-spacing: -1px; }
/* 拖拽中的视觉反馈：占位虚线框 + 被拖行半透明 */
.travel-map-stop.sortable-ghost { opacity: .4; background: #eef5ff; border-radius: 6px; }
.travel-map-stop.sortable-chosen { box-shadow: 0 2px 10px rgba(21, 149, 237, .18); border-radius: 6px; }
.travel-map-route-summary { padding-left: 30px; }
.travel-map-route-dot { width: 9px; height: 9px; flex: none; border-radius: 50%; }
.travel-map-add-stop { width: 100%; padding: 12px 0 4px 30px; color: #1689e7; font-size: 12px; text-align: left; border: 0; background: transparent; cursor: pointer; }
.travel-map-add-stop.active { color: #1769d2; font-weight: 600; }
.travel-map-inline-search { margin: 8px 0 0 30px; padding: 8px; border: 1px solid #dbeafe; border-radius: 8px; background: #f8fbff; }
.travel-map-inline-search-row { display: flex; align-items: center; gap: 5px; }
.travel-map-inline-search-row .el-input { min-width: 0; flex: 1; }
.travel-map-inline-cancel { flex: none; padding: 4px 2px; color: #64748b; font-size: 12px; border: 0; background: transparent; cursor: pointer; }
.travel-map-inline-cancel:hover { color: #1769d2; }
.travel-map-inline-results { max-height: 150px; margin-top: 6px; overflow-y: auto; border-top: 1px solid #e2e8f0; }
.travel-map-inline-result { width: 100%; display: flex; flex-direction: column; gap: 2px; padding: 7px 2px; color: #334155; font-size: 12px; text-align: left; border: 0; border-bottom: 1px solid #eef2f7; background: transparent; cursor: pointer; }
.travel-map-inline-result:hover { color: #1769d2; background: #eff6ff; }
.travel-map-inline-result small { overflow: hidden; color: #94a3b8; text-overflow: ellipsis; white-space: nowrap; }
.travel-map-inline-empty { padding: 8px 2px 2px; color: #94a3b8; font-size: 12px; }
.travel-map-add-day { flex: none; margin: 0 6px 6px; padding: 10px; color: #1689e7; font-size: 13px; border: 1px dashed #1698f0; background: white; cursor: pointer; }
.travel-map-search-preview { margin-top: 6px; padding: 8px 12px; display: flex; align-items: center; gap: 8px; border: 1px solid #bfdbfe; border-radius: 6px; background: rgba(255,255,255,.98); box-shadow: 0 6px 18px rgba(15,23,42,.14); }
.travel-map-search-preview-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.travel-map-search-preview-name { font-size: 13px; font-weight: 600; color: #0f172a; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.travel-map-search-preview-addr { font-size: 11px; color: #64748b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.travel-map-search-preview-add { flex: none; padding: 5px 10px; font-size: 12px; font-weight: 600; color: #fff; background: #168fe8; border: 0; border-radius: 6px; cursor: pointer; }
.travel-map-search-preview-add:hover { background: #0b78ca; }
.travel-map-search-preview-close { flex: none; width: 24px; height: 24px; border: 0; border-radius: 4px; background: transparent; color: #64748b; font-size: 18px; line-height: 1; cursor: pointer; }
.travel-map-search-preview-close:hover { background: #f1f5f9; color: #0f172a; }
.travel-map-stop-edit { flex: none; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; padding: 0; color: #94a3b8; font-size: 13px; line-height: 1; border: 0; border-radius: 4px; background: transparent; cursor: pointer; opacity: 0.72; }
.travel-map-stop:hover .travel-map-stop-edit { opacity: 1; }
.travel-map-stop-edit:hover { color: #1769d2; background: #eef5ff; }
.travel-map-route-summary { cursor: pointer; border-radius: 6px; padding: 4px 4px 4px 30px; }
.travel-map-route-summary:hover { background: #eef5ff; color: #1769d2; }
.travel-map-route-summary.active { background: #e0f2fe; color: #0369a1; font-weight: 600; }
.travel-map-route-dot { width: 11px; height: 11px; flex: none; border-radius: 50%; border: 1.5px solid #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.15); cursor: pointer; padding: 0; }
.travel-map-route-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.travel-map-toolbar { position: absolute; z-index: 20; bottom: 20px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 6px; padding: 6px 8px; border-radius: 999px; background: rgba(255,255,255,.96); border: 1px solid rgba(148,163,184,.35); box-shadow: 0 8px 24px rgba(15,23,42,.18); backdrop-filter: blur(8px); max-width: calc(100% - 24px); flex-wrap: wrap; justify-content: center; }
.travel-map-toolbar-status { display: inline-flex; align-items: center; gap: 6px; padding: 0 8px; font-size: 13px; color: #334155; white-space: nowrap; }
.travel-map-toolbar-dist { color: #1769d2; font-weight: 700; }
.travel-map-tool-btn { display: inline-flex; align-items: center; gap: 4px; padding: 6px 12px; border: 0; border-radius: 999px; background: transparent; color: #334155; font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap; transition: background-color .15s ease, color .15s ease; }
.travel-map-tool-btn:hover:not(:disabled) { background: #eff6ff; color: #1769d2; }
.travel-map-tool-btn.active { background: #168fe8; color: #fff; }
.travel-map-tool-btn.primary { background: #16a34a; color: #fff; }
.travel-map-tool-btn.primary:hover:not(:disabled) { background: #15803d; color: #fff; }
.travel-map-tool-btn:disabled { opacity: .45; cursor: not-allowed; }
.travel-map-osrm-group { display: inline-flex; align-items: center; gap: 2px; padding-right: 4px; border-radius: 999px; background: #f8fafc; border: 1px solid #e2e8f0; }
.travel-map-osrm-select { border: 0; background: transparent; color: #475569; font-size: 12px; padding: 4px 6px 4px 2px; cursor: pointer; outline: none; }
@media (min-width: 768px) { .travel-map-search-overlay { top: 18px; left: 400px; right: auto; width: min(338px, calc(100% - 412px)); transform: none; } }
@media (max-width: 767px) {
  .travel-map-workspace { height: calc(100vh - 88px); min-height: 520px; margin-top: 0; }
  .travel-map-search-overlay { top: 10px; left: 10px; right: 10px; width: auto; transform: none; }
  .travel-map-search-region { display: none; }
  .travel-map-search-bar { height: 44px; min-height: 44px; padding: 0 6px 0 10px; border-radius: 10px; }
  .travel-map-search-input :deep(.el-input__wrapper) { min-height: 40px; padding: 0 6px; }
  .travel-map-search-input :deep(.el-input__inner) { height: 40px; font-size: 14px; }
  .travel-map-search-submit, .travel-map-search-close { width: 34px; height: 34px; font-size: 20px; }
  .travel-map-floating-panel { top: 62px; left: 8px; right: 8px; bottom: 64px; width: auto; border-radius: 12px; }
  .travel-map-floating-panel.collapsed { top: 62px !important; left: 10px !important; width: 46px !important; height: 46px !important; min-width: 46px !important; max-width: 46px !important; min-height: 46px !important; max-height: 46px !important; border-radius: 12px !important; }
  .travel-map-floating-panel.collapsed > .travel-map-floating-header { width: 46px !important; height: 46px !important; min-height: 46px !important; }
  .travel-map-floating-panel.collapsed .travel-map-collapse-button { width: 30px; height: 30px; }
  .travel-map-stop-category-select { width: 94px; }
  .travel-map-toolbar { left: 8px; right: 8px; bottom: 10px; transform: none; max-width: none; width: auto; border-radius: 14px; padding: 5px 6px; gap: 4px; flex-wrap: nowrap; overflow-x: auto; justify-content: flex-start; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
  .travel-map-toolbar::-webkit-scrollbar { display: none; }
  .travel-map-tool-btn { padding: 6px 10px; font-size: 12px; flex: none; }
  .travel-map-osrm-group { flex: none; }
}
/* cache-bust: 2026-12-01 */
</style>
