import { functionsRequest } from '@/utils/functionsRequest'
import type { CommentSystemType, GiscusConfig } from '@/api/site-config'
import type { ProductInfo } from '@/components/Layout/Header/products'
import type { PublicFriendLink } from '@/api/friend-links'

export interface SiteBootstrapPayload {
  comment_system: CommentSystemType
  giscus: GiscusConfig
  products: ProductInfo[] | null
  friendLinks: PublicFriendLink[]
}

let cachedBootstrap: SiteBootstrapPayload | null = null
let bootstrapPromise: Promise<SiteBootstrapPayload | null> | null = null

/**
 * 单飞拉取首屏只读聚合配置（GET /api/bootstrap），将 comment_system / giscus / products / friendLinks
 * 4 个请求合并为 1 次 HTTP 往返；失败返回 null，由各模块自行回退到单接口或内置默认。
 */
export async function fetchSiteBootstrap(): Promise<SiteBootstrapPayload | null> {
  if (cachedBootstrap) return cachedBootstrap
  if (bootstrapPromise) return bootstrapPromise

  bootstrapPromise = functionsRequest
    .get('/api/bootstrap')
    .then((res) => {
      const data = res.data?.data as SiteBootstrapPayload | undefined
      if (!data || typeof data !== 'object') return null
      cachedBootstrap = data
      return cachedBootstrap
    })
    .catch(() => null)
    .finally(() => {
      bootstrapPromise = null
    })

  return bootstrapPromise
}

export function clearSiteBootstrapCache(): void {
  cachedBootstrap = null
}
