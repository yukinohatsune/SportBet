/**
 * SportBet 前端 Mock 数据层：核心类型与通用逻辑
 *
 * 约定：
 * - 仅在 VITE_USE_MOCK === 'true' 时由 HTTP 封装挂载自定义 axios adapter
 * - 金额单位统一为「分」，比例统一为万分比，与真实后端接口契约保持一致
 * - Mock 数据持久化在 localStorage（跨天自动重置），刷新页面后状态不丢失
 */
import type { InternalAxiosRequestConfig } from 'axios'
import type {
  AdjustmentDirection,
  AdjustmentRecord,
  AuditLogItem,
  BetOrderItem,
  BetStatus,
  CardBatchItem,
  CardKeyItem,
  CardStatus,
  CryptoAccount,
  Market,
  MarketOption,
  MatchDetail,
  MatchItem,
  PageResult,
  PublicConfig,
  SportItem,
  SportSourceItem,
  SyncLogItem,
  SyncResult,
  SyncSource,
  SyncTriggerType,
  SystemConfigItem,
  TransactionType,
  WalletOverview,
  WithdrawalAdminDetail,
  WithdrawalItem,
  WithdrawalStatus
} from '@/types/sportbet'
import {
  calcWithdrawFee,
  isSmallMarketType,
  marketDisplayTitle,
  parseScoreTemplate
} from '@/utils/sportbet'

/** localStorage 存储 key（结构或种子变化时升级版本号即可自动重置） */
export const MOCK_DB_KEY = 'sportbet_mock_db_v1'
export const MOCK_DB_VERSION = 15
/** Mock 环境万能邮箱验证码（注册 / 找回密码通用，固定 6 位） */
export const MOCK_EMAIL_CODE = '123456'
/** 模拟网络延迟（毫秒），避免页面闪烁 */
export const MOCK_DELAY_MS = 160

export interface MockUser {
  id: string
  username: string
  email: string
  password: string
  status: number
  createdAt: string
  updatedAt: string
}

export interface MockRole {
  id: string
  roleName: string
  roleCode: string
  description: string
  createdAt: string
  updatedAt: string
}

export interface MockWallet {
  id: string
  userId: string
  availableBalance: number
  frozenBalance: number
  pendingWagerAmount: number
  totalRecharge: number
  totalBet: number
  totalPayout: number
  lastCardRedeemAt: string | null
  updatedAt: string
}

export interface MockMatch extends MatchItem {
  markets: Market[]
}

export interface MockBet {
  id: string
  userId: string
  matchId: string
  marketId: string
  marketType: Market['type']
  optionId: string
  stakeAmount: number
  rakeRateBp: number
  rakeAmount: number
  netAmount: number
  status: BetStatus
  payoutAmount: number
  createdAt: string
  settledAt: string | null
}

export interface MockTransaction {
  id: string
  userId: string
  type: TransactionType
  changeAmount: number
  frozenChange: number
  availableAfter: number
  frozenAfter: number
  bizId: string | null
  remark: string | null
  createdAt: string
}

export interface MockWithdrawal {
  id: string
  userId: string
  amount: number
  cryptoCurrency: string
  cryptoNetwork: string
  cryptoAddress: string
  remark: string | null
  feeRateBp: number
  feeAmount: number
  feeChargedAt: string | null
  status: WithdrawalStatus
  auditedBy: string | null
  auditedAt: string | null
  recheckBy: string | null
  recheckAt: string | null
  paidBy: string | null
  paidAt: string | null
  rejectReason: string | null
  /** 审核备注（内部字段，不对外返回） */
  auditRemark: string | null
  createdAt: string
  updatedAt: string
}

export interface MockCardBatch {
  id: string
  batchNo: string
  faceValue: number
  quantity: number
  remark: string | null
  createdBy: string
  createdAt: string
}

export interface MockCardKey {
  id: string
  batchId: string
  cardNo: string
  faceValue: number
  status: CardStatus
  createdAt: string
  expireAt: string
  redeemedBy: string | null
  redeemedAt: string | null
  voidedBy: string | null
  voidedAt: string | null
}

export interface MockAdjustment {
  id: string
  userId: string
  direction: AdjustmentDirection
  amount: number
  reason: string
  operatorId: string
  transactionId: string | null
  createdAt: string
}

export interface MockSyncLog {
  id: string
  source: SyncSource
  triggerType: SyncTriggerType
  triggerBy: string | null
  startedAt: string
  finishedAt: string | null
  result: SyncResult
  createdMatches: number
  updatedMatches: number
  errorMessage: string | null
}

export interface MockAuditLog {
  id: string
  operatorId: string
  action: string
  targetType: string
  targetId: string | null
  detail: string | null
  createdAt: string
}

export interface MockConfig {
  id: string
  configKey: string
  configValue: string
  description: string
  updatedBy: string | null
  updatedAt: string | null
}

export interface MockDb {
  version: number
  seedDay: string
  seq: Record<string, number>
  tokenVersions: Record<string, number>
  users: MockUser[]
  roles: MockRole[]
  userRoles: Record<string, string[]>
  wallets: MockWallet[]
  sports: SportItem[]
  sportSources: SportSourceItem[]
  matches: MockMatch[]
  bets: MockBet[]
  transactions: MockTransaction[]
  cryptoAccounts: CryptoAccount[]
  withdrawals: MockWithdrawal[]
  cardBatches: MockCardBatch[]
  cardKeys: MockCardKey[]
  adjustments: MockAdjustment[]
  syncLogs: MockSyncLog[]
  auditLogs: MockAuditLog[]
  configs: MockConfig[]
}

// ==================== 通用工具 ====================

export class MockError extends Error {
  code: number

  constructor(message: string, code = 400) {
    super(message)
    this.name = 'MockError'
    this.code = code
  }
}

export interface MockEnvelope<T = unknown> {
  code: number
  message: string
  data: T | null
}

export function ok<T>(data?: T, message = 'success'): MockEnvelope<T> {
  return { code: 200, message, data: data === undefined ? null : data }
}

export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/** Date → 本地时间 ISO 字符串 YYYY-MM-DDTHH:mm:ss（与后端 LocalDateTime 序列化格式一致） */
export function isoOf(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
}

export function nowIso(): string {
  return isoOf(new Date())
}

/** 将任意时间字符串规范化为 YYYY-MM-DDTHH:mm:ss（兼容表单传入的空格格式） */
export function normalizeDateTime(value: string): string {
  const text = String(value || '')
    .trim()
    .replace(' ', 'T')
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:\d{2})?/.exec(text)
  if (!match) return text
  return `${match[1]}T${match[2]}${match[3] || ':00'}`
}

export function dayOf(value: string): string {
  return value.replace('T', ' ').slice(0, 10)
}

export function parseTime(value: string): number {
  const ts = new Date(normalizeDateTime(value)).getTime()
  return Number.isFinite(ts) ? ts : 0
}

export function addHoursIso(value: string, hours: number): string {
  return isoOf(new Date(parseTime(value) + hours * 3600 * 1000))
}

export function todayStr(): string {
  return nowIso().slice(0, 10)
}

export function toInt(value: unknown, fallback = 0): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.trunc(n) : fallback
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

// ==================== ID / 账号 / 钱包 ====================

export function nextId(db: MockDb, key: string): string {
  const next = (db.seq[key] ?? 100000) + 1
  db.seq[key] = next
  return String(next)
}

export function bumpTokenVersion(db: MockDb, userId: string): void {
  db.tokenVersions[userId] = (db.tokenVersions[userId] ?? 0) + 1
}

export function findUser(db: MockDb, userId?: string | null): MockUser | undefined {
  if (!userId) return undefined
  return db.users.find((u) => u.id === userId)
}

export function userNameOf(db: MockDb, userId?: string | null): string | undefined {
  return findUser(db, userId)?.username
}

export function roleIdsOf(db: MockDb, userId: string): string[] {
  return db.userRoles[userId] ? [...db.userRoles[userId]] : []
}

export function roleCodesOf(db: MockDb, userId: string): string[] {
  const ids = roleIdsOf(db, userId)
  return db.roles.filter((r) => ids.includes(r.id)).map((r) => r.roleCode)
}

export function getWallet(db: MockDb, userId: string): MockWallet {
  let wallet = db.wallets.find((w) => w.userId === userId)
  if (!wallet) {
    wallet = {
      id: nextId(db, 'wallet'),
      userId,
      availableBalance: 0,
      frozenBalance: 0,
      pendingWagerAmount: 0,
      totalRecharge: 0,
      totalBet: 0,
      totalPayout: 0,
      lastCardRedeemAt: null,
      updatedAt: nowIso()
    }
    db.wallets.push(wallet)
  }
  return wallet
}

export function walletOverview(db: MockDb, userId: string): WalletOverview {
  const wallet = getWallet(db, userId)
  return {
    id: wallet.id,
    userId: wallet.userId,
    availableBalance: wallet.availableBalance,
    frozenBalance: wallet.frozenBalance,
    pendingWagerAmount: wallet.pendingWagerAmount,
    withdrawableAmount: Math.max(0, wallet.availableBalance - wallet.pendingWagerAmount),
    totalRecharge: wallet.totalRecharge,
    totalBet: wallet.totalBet,
    totalPayout: wallet.totalPayout,
    totalProfit: wallet.totalPayout - wallet.totalBet,
    lastCardRedeemAt: wallet.lastCardRedeemAt
  }
}

export interface PushTxInput {
  type: TransactionType
  changeAmount: number
  frozenChange?: number
  bizId?: string | null
  remark?: string | null
  createdAt?: string
}

/** 写资金流水并同步更新钱包可用 / 冻结余额与流水快照 */
export function pushTx(db: MockDb, wallet: MockWallet, input: PushTxInput): MockTransaction {
  const frozenChange = input.frozenChange ?? 0
  const createdAt = input.createdAt || nowIso()
  wallet.availableBalance += input.changeAmount
  wallet.frozenBalance += frozenChange
  wallet.updatedAt = createdAt
  const tx: MockTransaction = {
    id: nextId(db, 'tx'),
    userId: wallet.userId,
    type: input.type,
    changeAmount: input.changeAmount,
    frozenChange,
    availableAfter: wallet.availableBalance,
    frozenAfter: wallet.frozenBalance,
    bizId: input.bizId ?? null,
    remark: input.remark ?? null,
    createdAt
  }
  db.transactions.push(tx)
  return tx
}

// ==================== 系统参数 ====================

export function getConfigRaw(db: MockDb, key: string): string {
  return db.configs.find((c) => c.configKey === key)?.configValue ?? ''
}

export function getConfigInt(db: MockDb, key: string, fallback: number): number {
  const n = Number(getConfigRaw(db, key))
  return Number.isFinite(n) ? Math.trunc(n) : fallback
}

export function getConfigFloat(db: MockDb, key: string, fallback: number): number {
  const raw = getConfigRaw(db, key).trim()
  if (!raw) return fallback
  const n = Number(raw)
  return Number.isFinite(n) ? n : fallback
}

export function getPublicConfig(db: MockDb): PublicConfig {
  const networks = getConfigRaw(db, 'withdraw_crypto_networks')
    .split(',')
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean)
  return {
    rakeRateBp: getConfigInt(db, 'rake_rate_bp', 500),
    withdrawFeeRateBp: getConfigInt(db, 'withdraw_fee_rate_bp', 100),
    withdrawFeeMin: getConfigInt(db, 'withdraw_fee_min', 800),
    withdrawFeeMax: getConfigInt(db, 'withdraw_fee_max', 5000),
    withdrawMinAmount: 10000,
    withdrawDailyLimit: getConfigInt(db, 'withdraw_daily_limit', 5000000),
    withdrawRecheckThreshold: getConfigInt(db, 'withdraw_recheck_threshold', 1000000),
    withdrawCryptoNetworks: networks,
    cardPurchaseUrl: getConfigRaw(db, 'card_purchase_url').trim(),
    usdtRateMin: getConfigFloat(db, 'usdt_rate_min', 6),
    usdtRateMax: getConfigFloat(db, 'usdt_rate_max', 8.5)
  }
}

export function withdrawFeeOf(amount: number, config: PublicConfig): number {
  return calcWithdrawFee(
    amount,
    config.withdrawFeeRateBp,
    config.withdrawFeeMin,
    config.withdrawFeeMax
  )
}

export function todayWithdrawnOf(db: MockDb, userId: string, excludeId?: string): number {
  const today = todayStr()
  return db.withdrawals
    .filter(
      (w) =>
        w.userId === userId &&
        w.status !== 'REJECTED' &&
        w.id !== excludeId &&
        dayOf(w.createdAt) === today
    )
    .reduce((sum, w) => sum + w.amount, 0)
}

// ==================== 分页 / 输出转换 ====================

export function toPage<T>(
  list: T[],
  pageInput?: unknown,
  sizeInput?: unknown,
  defaultSize = 20
): PageResult<T> {
  const page = Math.max(1, toInt(pageInput, 1))
  const size = Math.min(500, Math.max(1, toInt(sizeInput, defaultSize)))
  const start = (page - 1) * size
  return {
    records: list.slice(start, start + size),
    total: list.length,
    size,
    current: page,
    pages: Math.ceil(list.length / size)
  }
}

export function toUserListItem(db: MockDb, user: MockUser): Api.SystemManage.UserListItem {
  const roleIds = roleIdsOf(db, user.id)
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    status: user.status,
    roleNames: db.roles.filter((r) => roleIds.includes(r.id)).map((r) => r.roleName),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  }
}

const MARKET_TYPE_ORDER: Record<string, number> = {
  WINNER: 0,
  SCORE: 1,
  GAME_WINNER: 2
}

/** 盘口排序：总盘口（胜负盘 → 比分盘）在前，小盘口按局号升序、同局按类型升序 */
export function sortMarkets(markets: Market[]): Market[] {
  return [...markets]
    .sort((a, b) => {
      const aSmall = isSmallMarketType(a.type) ? 1 : 0
      const bSmall = isSmallMarketType(b.type) ? 1 : 0
      if (aSmall !== bSmall) return aSmall - bSmall
      if (aSmall === 1) {
        const gameDiff = (a.gameNo ?? 0) - (b.gameNo ?? 0)
        if (gameDiff !== 0) return gameDiff
      }
      return (
        (MARKET_TYPE_ORDER[a.type] ?? 9) - (MARKET_TYPE_ORDER[b.type] ?? 9) ||
        Number(a.id) - Number(b.id)
      )
    })
    .map((market) => ({
      ...market,
      options: [...market.options].sort(
        (a, b) => (a.sort ?? 0) - (b.sort ?? 0) || Number(a.id) - Number(b.id)
      )
    }))
}

export function toMatchItem(db: MockDb, match: MockMatch, extra?: Partial<MatchItem>): MatchItem {
  const copy: MatchItem & { markets?: Market[] } = { ...match, ...(extra || {}) }
  delete copy.markets
  copy.sportName = db.sports.find((s) => s.id === match.sportId)?.name || copy.sportName
  return copy
}

export function toMatchDetail(db: MockDb, match: MockMatch): MatchDetail {
  return {
    ...toMatchItem(db, match),
    markets: sortMarkets(match.markets),
    rakeRateBp: getConfigInt(db, 'rake_rate_bp', 500)
  }
}

export function enrichBet(db: MockDb, bet: MockBet): BetOrderItem {
  const match = db.matches.find((m) => m.id === bet.matchId)
  const sport = match ? db.sports.find((s) => s.id === match.sportId) : undefined
  const market = match?.markets.find((m) => m.id === bet.marketId)
  const option = market?.options.find((o) => o.id === bet.optionId)
  return {
    id: bet.id,
    userId: bet.userId,
    username: userNameOf(db, bet.userId),
    matchId: bet.matchId,
    matchName: match?.name,
    homeTeam: match?.homeTeam,
    awayTeam: match?.awayTeam,
    sportName: sport?.name,
    category: match?.category,
    marketId: bet.marketId,
    marketType: bet.marketType,
    marketTitle: market ? marketDisplayTitle(market) : null,
    optionId: bet.optionId,
    optionValue: option?.optionValue,
    stakeAmount: bet.stakeAmount,
    rakeRateBp: bet.rakeRateBp,
    rakeAmount: bet.rakeAmount,
    netAmount: bet.netAmount,
    status: bet.status,
    payoutAmount: bet.payoutAmount,
    createdAt: bet.createdAt,
    settledAt: bet.settledAt
  }
}

export function toWithdrawalItem(db: MockDb, wd: MockWithdrawal): WithdrawalItem {
  const { auditRemark, ...rest } = wd
  void auditRemark
  return {
    ...rest,
    username: userNameOf(db, wd.userId),
    auditedByName: userNameOf(db, wd.auditedBy),
    recheckByName: userNameOf(db, wd.recheckBy),
    paidByName: userNameOf(db, wd.paidBy)
  }
}

export function toWithdrawalAdminDetail(db: MockDb, wd: MockWithdrawal): WithdrawalAdminDetail {
  const user = findUser(db, wd.userId)
  const wallet = getWallet(db, wd.userId)
  const settledStake = db.bets
    .filter((b) => b.userId === wd.userId && (b.status === 'WON' || b.status === 'LOST'))
    .reduce((sum, b) => sum + b.stakeAmount, 0)
  return {
    ...toWithdrawalItem(db, wd),
    email: user?.email,
    walletAvailableBalance: wallet.availableBalance,
    walletFrozenBalance: wallet.frozenBalance,
    walletPendingWagerAmount: wallet.pendingWagerAmount,
    validTurnoverAmount: settledStake,
    todayWithdrawnAmount: todayWithdrawnOf(db, wd.userId),
    lastCardRedeemAt: wallet.lastCardRedeemAt
  }
}

export function toAuditLogItem(db: MockDb, log: MockAuditLog): AuditLogItem {
  return {
    id: log.id,
    operatorId: log.operatorId,
    operatorName: userNameOf(db, log.operatorId),
    action: log.action,
    targetType: log.targetType,
    targetId: log.targetId,
    detail: log.detail,
    createdAt: log.createdAt
  }
}

export function toSyncLogItem(db: MockDb, log: MockSyncLog): SyncLogItem {
  return {
    id: log.id,
    source: log.source,
    triggerType: log.triggerType,
    triggerBy: log.triggerBy,
    triggerByName: userNameOf(db, log.triggerBy),
    startedAt: log.startedAt,
    finishedAt: log.finishedAt,
    result: log.result,
    createdMatches: log.createdMatches,
    updatedMatches: log.updatedMatches,
    errorMessage: log.errorMessage
  }
}

export function toConfigItem(db: MockDb, config: MockConfig): SystemConfigItem {
  return {
    id: config.id,
    configKey: config.configKey,
    configValue: config.configValue,
    description: config.description,
    updatedBy: config.updatedBy,
    updatedByName: userNameOf(db, config.updatedBy),
    updatedAt: config.updatedAt ?? undefined
  }
}

export function toCardBatchItem(db: MockDb, batch: MockCardBatch): CardBatchItem {
  const keys = db.cardKeys.filter((k) => k.batchId === batch.id)
  return {
    id: batch.id,
    batchNo: batch.batchNo,
    faceValue: batch.faceValue,
    quantity: batch.quantity,
    remark: batch.remark,
    createdBy: batch.createdBy,
    createdByName: userNameOf(db, batch.createdBy),
    createdAt: batch.createdAt,
    unusedCount: keys.filter((k) => k.status === 'UNUSED').length,
    usedCount: keys.filter((k) => k.status === 'USED').length,
    voidCount: keys.filter((k) => k.status === 'VOID').length
  }
}

export function toCardKeyItem(db: MockDb, key: MockCardKey): CardKeyItem {
  return {
    id: key.id,
    batchId: key.batchId,
    cardNo: key.cardNo,
    faceValue: key.faceValue,
    status: key.status,
    createdAt: key.createdAt,
    expireAt: key.expireAt,
    redeemedBy: key.redeemedBy,
    redeemedByName: userNameOf(db, key.redeemedBy),
    redeemedAt: key.redeemedAt,
    voidedBy: key.voidedBy,
    voidedAt: key.voidedAt
  }
}

export function toAdjustmentRecord(db: MockDb, adj: MockAdjustment): AdjustmentRecord {
  return {
    id: adj.id,
    userId: adj.userId,
    username: userNameOf(db, adj.userId),
    direction: adj.direction,
    amount: adj.amount,
    reason: adj.reason,
    operatorId: adj.operatorId,
    operatorName: userNameOf(db, adj.operatorId),
    transactionId: adj.transactionId,
    createdAt: adj.createdAt
  }
}

export function addAuditLog(
  db: MockDb,
  input: {
    operatorId: string
    action: string
    targetType: string
    targetId?: string | null
    detail?: string | null
    createdAt?: string
  }
): MockAuditLog {
  const log: MockAuditLog = {
    id: nextId(db, 'auditlog'),
    operatorId: input.operatorId,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    detail: input.detail ?? null,
    createdAt: input.createdAt || nowIso()
  }
  db.auditLogs.push(log)
  return log
}

// ==================== 盘口生成与结算核心 ====================

export function createOption(
  db: MockDb,
  marketId: string,
  input: {
    optionValue: string
    optionCode?: string | null
    groupName?: string | null
    sort: number
    createdAt?: string
  }
): MarketOption {
  const createdAt = input.createdAt || nowIso()
  return {
    id: nextId(db, 'option'),
    marketId,
    optionValue: input.optionValue,
    optionCode: input.optionCode ?? null,
    groupName: input.groupName ?? null,
    sort: input.sort,
    status: 'ACTIVE',
    poolAmount: 0,
    createdAt,
    updatedAt: createdAt
  }
}

/** 按项目配置自动生成赛事盘口：胜负盘 + 对应赛制的比分盘 */
export function buildMatchMarkets(db: MockDb, match: MockMatch, sport?: SportItem): Market[] {
  const createdAt = match.createdAt || nowIso()
  const markets: Market[] = []

  const winnerMarket: Market = {
    id: nextId(db, 'market'),
    matchId: match.id,
    type: 'WINNER',
    gameNo: null,
    status: 'OPEN',
    totalPool: 0,
    winningOptionId: null,
    settledAt: null,
    options: []
  }
  const team1 = (match.homeTeam || '').trim() || '队伍一'
  const team2 = (match.awayTeam || '').trim() || '队伍二'
  const winnerOptions: Array<{ value: string; code: string }> = [{ value: team1, code: 'TEAM1' }]
  if (sport?.allowDraw === 1) winnerOptions.push({ value: '平局', code: 'DRAW' })
  winnerOptions.push({ value: team2, code: 'TEAM2' })
  winnerMarket.options = winnerOptions.map((item, index) =>
    createOption(db, winnerMarket.id, {
      optionValue: item.value,
      optionCode: item.code,
      sort: index + 1,
      createdAt
    })
  )
  markets.push(winnerMarket)

  const template = parseScoreTemplate(sport?.scoreTemplate ?? null)
  const groups = template[match.format] || []
  const scoreOptions: Array<{ value: string; group: string | null }> = []
  groups.forEach((group) => {
    ;(group.options || []).forEach((option) => {
      scoreOptions.push({ value: option, group: group.group ?? null })
    })
  })
  if (scoreOptions.length > 0) {
    const scoreMarket: Market = {
      id: nextId(db, 'market'),
      matchId: match.id,
      type: 'SCORE',
      gameNo: null,
      status: 'OPEN',
      totalPool: 0,
      winningOptionId: null,
      settledAt: null,
      options: []
    }
    scoreMarket.options = scoreOptions.map((item, index) =>
      createOption(db, scoreMarket.id, {
        optionValue: item.value,
        optionCode: item.value,
        groupName: item.group,
        sort: index + 1,
        createdAt
      })
    )
    markets.push(scoreMarket)
  }
  return markets
}

/**
 * 结算单个盘口（派奖 / 流局退款，幂等性由调用方保证）
 * - 命中选项无人下注（winnerPool = 0 且存在待结算注单）或显式流局：全部注单退款，不抵扣待打码
 * - 正常结算：按净入池额比例分配总奖池（向下取整，分位零头归最后一个中奖注单），并按下注额 1:1 抵扣待打码
 */
export function settleMarketPayout(
  db: MockDb,
  match: MockMatch,
  market: Market,
  winningOptionId: string | null | undefined,
  settledAt: string
): void {
  const pendingBets = db.bets.filter(
    (b) => b.matchId === match.id && b.marketId === market.id && b.status === 'PENDING'
  )
  const winningOption = winningOptionId
    ? market.options.find((o) => o.id === winningOptionId)
    : undefined
  const winnerPool = winningOption ? winningOption.poolAmount : 0
  const shouldVoid = !winningOption || (winnerPool <= 0 && pendingBets.length > 0)

  if (shouldVoid) {
    market.status = 'VOID'
    market.winningOptionId = null
    market.settledAt = settledAt
    market.options.forEach((option) => {
      option.status = 'VOID'
      option.updatedAt = settledAt
    })
    pendingBets.forEach((bet) => {
      bet.status = 'REFUNDED'
      bet.payoutAmount = 0
      bet.settledAt = settledAt
      const wallet = getWallet(db, bet.userId)
      pushTx(db, wallet, {
        type: 'VOID_REFUND',
        changeAmount: bet.stakeAmount,
        bizId: bet.id,
        remark: `赛事流局退款：${match.name}`,
        createdAt: settledAt
      })
    })
    return
  }

  market.status = 'SETTLED'
  market.winningOptionId = winningOption.id
  market.settledAt = settledAt
  market.options.forEach((option) => {
    option.status = option.id === winningOption.id ? 'WON' : 'LOST'
    option.updatedAt = settledAt
  })

  const totalPool = market.totalPool
  const winners = pendingBets
    .filter((b) => b.optionId === winningOption.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || Number(a.id) - Number(b.id))
  let distributed = 0
  winners.forEach((bet, index) => {
    const payout =
      index === winners.length - 1
        ? totalPool - distributed
        : Math.floor((totalPool * bet.netAmount) / winnerPool)
    distributed += payout
    bet.status = 'WON'
    bet.payoutAmount = payout
    bet.settledAt = settledAt
    const wallet = getWallet(db, bet.userId)
    wallet.totalPayout += payout
    wallet.pendingWagerAmount = Math.max(
      0,
      wallet.pendingWagerAmount - Math.min(wallet.pendingWagerAmount, bet.stakeAmount)
    )
    pushTx(db, wallet, {
      type: 'PAYOUT',
      changeAmount: payout,
      bizId: bet.id,
      remark: `赛事派奖：${match.name} - ${winningOption.optionValue}`,
      createdAt: settledAt
    })
  })

  pendingBets
    .filter((b) => b.optionId !== winningOption.id)
    .forEach((bet) => {
      bet.status = 'LOST'
      bet.payoutAmount = 0
      bet.settledAt = settledAt
      const wallet = getWallet(db, bet.userId)
      wallet.pendingWagerAmount = Math.max(
        0,
        wallet.pendingWagerAmount - Math.min(wallet.pendingWagerAmount, bet.stakeAmount)
      )
    })
}

// ==================== 认证上下文 ====================

export interface MockContext {
  config: InternalAxiosRequestConfig
  method: string
  pathname: string
  params: Record<string, string>
  body: any
  pathParams: string[]
  db: MockDb
  user: MockUser | null
}

export type MockHandler = (ctx: MockContext) => unknown | Promise<unknown>

export interface MockRoute {
  method: string
  pattern: RegExp
  handler: MockHandler
}

function readHeader(config: InternalAxiosRequestConfig, name: string): string | undefined {
  const headers: any = config.headers
  let value: unknown
  if (headers && typeof headers.get === 'function') {
    value = headers.get(name) ?? headers.get(name.toLowerCase())
  }
  if (value == null && headers) {
    value = headers[name] ?? headers[name.toLowerCase()]
  }
  return value == null ? undefined : String(value)
}

function parseToken(db: MockDb, token: string): MockUser | null {
  const parts = token.split('.')
  if (parts.length < 4 || parts[0] !== 'mock-token') return null
  const userId = parts[1]
  const version = Number(parts[2])
  if (!Number.isFinite(version)) return null
  const user = findUser(db, userId)
  if (!user) return null
  if ((db.tokenVersions[userId] ?? 0) !== version) return null
  return user
}

export function requireAuth(ctx: MockContext): MockUser {
  if (ctx.user) return ctx.user
  const token = readHeader(ctx.config, 'Authorization')
  if (!token) throw new MockError('未登录或登录已过期', 401)
  const user = parseToken(ctx.db, token)
  if (!user) throw new MockError('登录状态已失效，请重新登录', 401)
  if (user.status !== 1) throw new MockError('账号已被禁用，请重新登录', 401)
  ctx.user = user
  return user
}

export function requireAdmin(ctx: MockContext): MockUser {
  const user = requireAuth(ctx)
  const roles = roleCodesOf(ctx.db, user.id)
  if (!roles.includes('super') && !roles.includes('admin')) {
    throw new MockError('无权限访问管理接口', 403)
  }
  return user
}

export function requireSuper(ctx: MockContext): MockUser {
  const user = requireAuth(ctx)
  if (!roleCodesOf(ctx.db, user.id).includes('super')) {
    throw new MockError('仅超级管理员可执行此操作', 403)
  }
  return user
}
