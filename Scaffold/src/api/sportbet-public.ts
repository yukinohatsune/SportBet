import request from '@/utils/http'
import type {
  Category,
  ExchangeRateInfo,
  MatchDetail,
  MatchItem,
  PageResult,
  PublicConfig,
  SportItem
} from '@/types/sportbet'

/**
 * 公开接口（无需登录，后端 SecurityConfig 放行 /api/public/**）
 */

/** 获取当前生效的公共配置（抽水比例、提现手续费规则、提现网络白名单等） */
export function fetchPublicConfig() {
  return request.get<PublicConfig>({
    url: '/api/public/config'
  })
}

/** 获取 USDT/CNY 参考汇率（美元官方中间价近似，非 USDT 场外价，提现打款金额折算提示用） */
export function fetchUsdtRate() {
  return request.get<ExchangeRateInfo>({
    url: '/api/public/usdt-rate'
  })
}

/** 获取启用中的项目列表（前台赛事分类筛选用） */
export function fetchPublicSports(category?: Category) {
  return request.get<SportItem[]>({
    url: '/api/public/sports',
    params: { category: category || undefined }
  })
}

export interface PublicMatchQuery {
  category?: Category
  sportId?: string
  /** 支持逗号分隔多状态，例如 ONGOING,NOT_STARTED 或 SETTLED */
  status?: string
  keyword?: string
  page?: number
  size?: number
}

/** 赛事列表（前台首页 / 历史赛果共用） */
export function fetchPublicMatches(params: PublicMatchQuery) {
  return request.get<PageResult<MatchItem>>({
    url: '/api/public/matches',
    params: {
      category: params.category || undefined,
      sportId: params.sportId || undefined,
      status: params.status || undefined,
      keyword: params.keyword || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

/** 赛事详情（含盘口与选项；未开始时返回最新奖池） */
export function fetchPublicMatchDetail(id: string) {
  return request.get<MatchDetail>({
    url: `/api/public/matches/${id}`
  })
}
