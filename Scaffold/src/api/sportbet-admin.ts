import request from '@/utils/http'
import type {
  AdjustmentDirection,
  AdjustmentRecord,
  AuditLogItem,
  CardBatchItem,
  CardKeyItem,
  CardStatus,
  Category,
  DailyStat,
  DataSource,
  Market,
  MarketOption,
  MarketOptionSavePayload,
  MarketStatus,
  MatchDetail,
  MatchItem,
  MatchSavePayload,
  MatchStatus,
  PageResult,
  SettleMarketChoice,
  SettlePreview,
  SmallMarketSavePayload,
  SportItem,
  SportSourceItem,
  StatsOverview,
  SyncLogItem,
  SyncSource,
  SystemConfigItem,
  UserWalletInfo,
  WithdrawalAdminDetail,
  WithdrawalItem,
  WithdrawalStatus
} from '@/types/sportbet'

/**
 * 管理后台接口（/api/admin/**，仅 admin / super）
 */

// ==================== 项目配置 ====================

export interface SportQuery {
  category?: Category | ''
  keyword?: string
  page?: number
  size?: number
}

export function fetchAdminSports(params: SportQuery) {
  return request.get<PageResult<SportItem>>({
    url: '/api/admin/sports',
    params: {
      category: params.category || undefined,
      keyword: params.keyword || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

export interface SportPayload {
  name: string
  category: Category
  allowDraw: number
  scoreTemplate: string | null
  enabled: number
  sort: number
}

export function addSport(data: SportPayload) {
  return request.post<void>({
    url: '/api/admin/sports',
    data
  })
}

export function updateSport(id: string, data: SportPayload) {
  return request.put<void>({
    url: `/api/admin/sports/${id}`,
    data
  })
}

export function deleteSport(id: string) {
  return request.del<void>({
    url: `/api/admin/sports/${id}`
  })
}

export interface SportSourceQuery {
  sportId?: string
  dataSource?: DataSource | ''
  page?: number
  size?: number
}

export function fetchSportSources(params: SportSourceQuery) {
  return request.get<PageResult<SportSourceItem>>({
    url: '/api/admin/sport-sources',
    params: {
      sportId: params.sportId || undefined,
      dataSource: params.dataSource || undefined,
      page: params.page ?? 1,
      size: params.size ?? 50
    }
  })
}

export interface SportSourcePayload {
  sportId: string
  dataSource: DataSource
  externalCode: string
  enabled: number
}

export function addSportSource(data: SportSourcePayload) {
  return request.post<void>({
    url: '/api/admin/sport-sources',
    data
  })
}

export function updateSportSource(id: string, data: SportSourcePayload) {
  return request.put<void>({
    url: `/api/admin/sport-sources/${id}`,
    data
  })
}

export function deleteSportSource(id: string) {
  return request.del<void>({
    url: `/api/admin/sport-sources/${id}`
  })
}

// ==================== 数据源同步 ====================

export interface SyncLogQuery {
  source?: SyncSource | ''
  result?: string
  page?: number
  size?: number
}

export function fetchSyncLogs(params: SyncLogQuery) {
  return request.get<PageResult<SyncLogItem>>({
    url: '/api/admin/sync/logs',
    params: {
      source: params.source || undefined,
      result: params.result || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

/** 手动触发同步（本期仅 PANDASCORE；同步执行完或返回日志记录） */
export function triggerSync(source: SyncSource = 'PANDASCORE') {
  return request.post<SyncLogItem>({
    url: '/api/admin/sync/trigger',
    data: { source }
  })
}

// ==================== 赛事管理 ====================

export interface AdminMatchQuery {
  category?: Category | ''
  sportId?: string
  status?: MatchStatus | ''
  dataSource?: DataSource | ''
  keyword?: string
  page?: number
  size?: number
}

export function fetchAdminMatches(params: AdminMatchQuery) {
  return request.get<PageResult<MatchItem>>({
    url: '/api/admin/matches',
    params: {
      category: params.category || undefined,
      sportId: params.sportId || undefined,
      status: params.status || undefined,
      dataSource: params.dataSource || undefined,
      keyword: params.keyword || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

export function fetchAdminMatchDetail(id: string) {
  return request.get<MatchDetail>({
    url: `/api/admin/matches/${id}`
  })
}

export function addMatch(data: MatchSavePayload) {
  return request.post<MatchItem>({
    url: '/api/admin/matches',
    data
  })
}

export function updateMatch(id: string, data: MatchSavePayload) {
  return request.put<void>({
    url: `/api/admin/matches/${id}`,
    data
  })
}

export function deleteMatch(id: string) {
  return request.del<void>({
    url: `/api/admin/matches/${id}`
  })
}

/** 维护赛事状态（未开始 / 进行中 / 已结束 / 已取消）；取消请优先用 cancelMatch 以触发流局退款 */
export function updateMatchStatus(id: string, status: MatchStatus) {
  return request.put<void>({
    url: `/api/admin/matches/${id}/status`,
    data: { status }
  })
}

/** 录入 / 修改最终比分（结束后写入，供结算使用） */
export function updateMatchResult(id: string, data: { homeScore: number; awayScore: number }) {
  return request.put<void>({
    url: `/api/admin/matches/${id}/result`,
    data
  })
}

/** 取消赛事（自动触发该场全部盘口流局全额退款） */
export function cancelMatch(id: string) {
  return request.post<void>({
    url: `/api/admin/matches/${id}/cancel`
  })
}

// ==================== 盘口配置 ====================

export function fetchAdminMarkets(matchId: string) {
  return request.get<Market[]>({
    url: `/api/admin/matches/${matchId}/markets`
  })
}

/** 新增小盘口（仅未开始的赛制赛事：局号 + 类型（每一小局只有胜负盘）） */
export function createMarket(matchId: string, data: SmallMarketSavePayload) {
  return request.post<Market>({
    url: `/api/admin/matches/${matchId}/markets`,
    data
  })
}

/** 删除小盘口（总盘口不可删；已有注单 / 奖池或已结算、已流局不可删） */
export function deleteMarket(marketId: string) {
  return request.del<void>({
    url: `/api/admin/markets/${marketId}`
  })
}

/** 人工提前封盘 / 重新开放盘口 */
export function updateMarketStatus(id: string, status: Extract<MarketStatus, 'OPEN' | 'CLOSED'>) {
  return request.put<void>({
    url: `/api/admin/markets/${id}/status`,
    data: { status }
  })
}

export function addMarketOption(marketId: string, data: MarketOptionSavePayload) {
  return request.post<MarketOption>({
    url: `/api/admin/markets/${marketId}/options`,
    data
  })
}

export function updateMarketOption(optionId: string, data: MarketOptionSavePayload) {
  return request.put<void>({
    url: `/api/admin/market-options/${optionId}`,
    data
  })
}

export function deleteMarketOption(optionId: string) {
  return request.del<void>({
    url: `/api/admin/market-options/${optionId}`
  })
}

// ==================== 赛果录入与结算 ====================

/** 结算预览（不落库）：传入每个盘口的命中选项 / 流局标记，返回派奖测算 */
export function previewSettlement(matchId: string, markets: SettleMarketChoice[]) {
  return request.post<SettlePreview>({
    url: `/api/admin/matches/${matchId}/settle-preview`,
    data: { markets }
  })
}

/** 执行结算（幂等；结算后不可逆） */
export function executeSettlement(matchId: string, markets: SettleMarketChoice[]) {
  return request.post<void>({
    url: `/api/admin/matches/${matchId}/settle`,
    data: { markets }
  })
}

// ==================== 卡密管理 ====================

export interface CardBatchQuery {
  keyword?: string
  page?: number
  size?: number
}

export function fetchCardBatches(params: CardBatchQuery) {
  return request.get<PageResult<CardBatchItem>>({
    url: '/api/admin/cards/batches',
    params: {
      keyword: params.keyword || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

export interface CardBatchCreatePayload {
  /** 面额档位（分） */
  faceValue: number
  quantity: number
  remark?: string
}

export function createCardBatch(data: CardBatchCreatePayload) {
  return request.post<CardBatchItem>({
    url: '/api/admin/cards/batches',
    data
  })
}

export interface CardKeyQuery {
  batchId?: string
  status?: CardStatus | ''
  cardNo?: string
  page?: number
  size?: number
}

export function fetchCardKeys(params: CardKeyQuery) {
  return request.get<PageResult<CardKeyItem>>({
    url: '/api/admin/cards/keys',
    params: {
      batchId: params.batchId || undefined,
      status: params.status || undefined,
      cardNo: params.cardNo || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

export function voidCardKey(id: string) {
  return request.post<void>({
    url: `/api/admin/cards/keys/${id}/void`
  })
}

export function batchVoidCardKeys(ids: string[]) {
  return request.post<void>({
    url: '/api/admin/cards/keys/batch-void',
    data: ids
  })
}

// ==================== 提现审核 ====================

export interface AdminWithdrawalQuery {
  status?: WithdrawalStatus | ''
  keyword?: string
  page?: number
  size?: number
}

export function fetchAdminWithdrawals(params: AdminWithdrawalQuery) {
  return request.get<PageResult<WithdrawalAdminDetail>>({
    url: '/api/admin/withdrawals',
    params: {
      status: params.status || undefined,
      keyword: params.keyword || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

export function fetchAdminWithdrawalDetail(id: string) {
  return request.get<WithdrawalAdminDetail>({
    url: `/api/admin/withdrawals/${id}`
  })
}

/** 管理员审核通过（< 阈值进入待打款并扣手续费；≥ 阈值进入待复核，不扣费） */
export function approveWithdrawal(id: string, remark?: string) {
  return request.post<WithdrawalItem>({
    url: `/api/admin/withdrawals/${id}/approve`,
    data: { remark: remark || undefined }
  })
}

/** 管理员拒绝（必填原因；解冻全额退回，不收费） */
export function rejectWithdrawal(id: string, reason: string) {
  return request.post<void>({
    url: `/api/admin/withdrawals/${id}/reject`,
    data: { reason }
  })
}

/** super 复核（大额提现：通过则进入待打款并扣手续费；拒绝则全额解冻） */
export function recheckWithdrawal(id: string, data: { approved: boolean; remark?: string }) {
  return request.post<WithdrawalItem>({
    url: `/api/admin/withdrawals/${id}/recheck`,
    data
  })
}

/** 标记已打款（线下按快照账号打款完成后操作；扣减剩余冻结余额） */
export function markWithdrawalPaid(id: string, remark?: string) {
  return request.post<void>({
    url: `/api/admin/withdrawals/${id}/paid`,
    data: { remark: remark || undefined }
  })
}

// ==================== 用户管理扩展：钱包与人工调账 ====================

export function fetchUserWallet(userId: string) {
  return request.get<UserWalletInfo>({
    url: `/api/admin/users/${userId}/wallet`
  })
}

export interface AdjustBalancePayload {
  direction: AdjustmentDirection
  /** 调账金额（分，正数） */
  amount: number
  reason: string
}

export function adjustUserBalance(userId: string, data: AdjustBalancePayload) {
  return request.post<AdjustmentRecord>({
    url: `/api/admin/users/${userId}/adjust`,
    data
  })
}

export interface AdjustmentQuery {
  userId?: string
  page?: number
  size?: number
}

export function fetchAdjustmentRecords(params: AdjustmentQuery) {
  return request.get<PageResult<AdjustmentRecord>>({
    url: '/api/admin/adjustments',
    params: {
      userId: params.userId || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

// ==================== 系统参数与审计 ====================

export function fetchSystemConfigs() {
  return request.get<SystemConfigItem[]>({
    url: '/api/admin/configs'
  })
}

export function updateSystemConfig(configKey: string, configValue: string) {
  return request.put<SystemConfigItem>({
    url: `/api/admin/configs/${encodeURIComponent(configKey)}`,
    data: { configValue }
  })
}

export interface AuditLogQuery {
  action?: string
  targetType?: string
  page?: number
  size?: number
}

export function fetchAuditLogs(params: AuditLogQuery) {
  return request.get<PageResult<AuditLogItem>>({
    url: '/api/admin/audit-logs',
    params: {
      action: params.action || undefined,
      targetType: params.targetType || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

// ==================== 数据统计 ====================

export interface StatsQuery {
  startDate?: string
  endDate?: string
}

export function fetchStatsOverview(params: StatsQuery) {
  return request.get<StatsOverview>({
    url: '/api/admin/stats/overview',
    params: {
      startDate: params.startDate || undefined,
      endDate: params.endDate || undefined
    }
  })
}

export function fetchDailyStats(params: StatsQuery) {
  return request.get<DailyStat[]>({
    url: '/api/admin/stats/daily',
    params: {
      startDate: params.startDate || undefined,
      endDate: params.endDate || undefined
    }
  })
}
