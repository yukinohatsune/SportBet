/**
 * SportBet 业务类型定义
 *
 * 约定：
 * - 所有主键 ID 使用 string（后端雪花 ID 序列化为字符串）
 * - 所有金额字段单位为「分」（整数）；比例字段为万分比（500 = 5%）
 * - 状态 / 类型枚举值与 sportbet.sql 字段注释保持一致
 */

/** 分页响应（与 MyBatis-Plus Page 字段一致） */
export interface PageResult<T> {
  records: T[]
  total: number
  size: number
  current: number
  pages?: number
}

export type Category = 'ESPORTS' | 'SPORTS'
export type DataSource = 'MANUAL' | 'PANDASCORE' | 'FOOTBALL_DATA' | 'BALLDONTLIE'
export type MatchFormat = 'BO1' | 'BO3' | 'BO5' | 'FULL'
export type MatchStatus = 'NOT_STARTED' | 'ONGOING' | 'FINISHED' | 'SETTLED' | 'CANCELED'
/** 赛果归属：TEAM1 = 队伍一（homeTeam 位）/ TEAM2 = 队伍二（awayTeam 位）/ DRAW = 平局 */
export type WinnerSide = 'TEAM1' | 'TEAM2' | 'DRAW'
export type MarketType = 'WINNER' | 'SCORE' | 'GAME_WINNER'
/** 小盘口类型（每一小局一个盘口）：统一仅 GAME_WINNER 胜负盘（每一小局只有胜负） */
export type SmallMarketType = 'GAME_WINNER'
export type MarketStatus = 'OPEN' | 'CLOSED' | 'SETTLED' | 'VOID'
export type OptionStatus = 'ACTIVE' | 'WON' | 'LOST' | 'VOID'
export type BetStatus = 'PENDING' | 'WON' | 'LOST' | 'REFUNDED'
export type CardStatus = 'UNUSED' | 'USED' | 'EXPIRED' | 'VOID'
export type WithdrawalStatus = 'PENDING' | 'RECHECK' | 'WAITING_PAY' | 'PAID' | 'REJECTED'
export type TransactionType =
  | 'CARD_RECHARGE'
  | 'BET_PLACE'
  | 'VOID_REFUND'
  | 'PAYOUT'
  | 'WITHDRAW_FREEZE'
  | 'WITHDRAW_UNFREEZE'
  | 'WITHDRAW_FEE'
  | 'WITHDRAW_PAY'
  | 'ADJUST'
export type AdjustmentDirection = 'INCREASE' | 'DECREASE'
export type SyncSource = 'PANDASCORE' | 'FOOTBALL_DATA' | 'BALLDONTLIE'
export type SyncTriggerType = 'SCHEDULED' | 'MANUAL'
export type SyncResult = 'RUNNING' | 'SUCCESS' | 'FAILED'

/** 比分盘模板分组 */
export interface ScoreTemplateGroup {
  group: string | null
  options: string[]
}

/** 比分盘模板：赛制 → 分组列表 */
export type ScoreTemplate = Record<string, ScoreTemplateGroup[]>

/** 项目配置（sb_sport） */
export interface SportItem {
  id: string
  name: string
  category: Category
  allowDraw: number
  scoreTemplate: string | null
  enabled: number
  sort: number
  createdAt?: string
  updatedAt?: string
}

/** 项目-数据源映射（sb_sport_source） */
export interface SportSourceItem {
  id: string
  sportId: string
  sportName?: string
  dataSource: DataSource
  externalCode: string
  enabled: number
  createdAt?: string
  updatedAt?: string
}

/** 盘口选项（sb_market_option） */
export interface MarketOption {
  id: string
  marketId: string
  optionValue: string
  optionCode?: string | null
  groupName?: string | null
  sort: number
  status: OptionStatus
  poolAmount: number
  createdAt?: string
  updatedAt?: string
}

/** 盘口（sb_market） */
export interface Market {
  id: string
  matchId: string
  type: MarketType
  /** 局号（第几局：总盘口为空，小盘口必填；结算时局号大于实际进行局数自动流局退款） */
  gameNo?: number | null
  status: MarketStatus
  totalPool: number
  winningOptionId?: string | null
  settledAt?: string | null
  options: MarketOption[]
}

/** 赛事（sb_match） */
export interface MatchItem {
  id: string
  category: Category
  sportId: string
  sportName?: string
  name: string
  /** 队伍一（内部字段名沿用 homeTeam，无主客场含义） */
  homeTeam: string
  /** 队伍二（内部字段名沿用 awayTeam，无主客场含义） */
  awayTeam: string
  homeTeamLogo?: string | null
  awayTeamLogo?: string | null
  leagueName?: string | null
  format: MatchFormat
  startTime: string
  status: MatchStatus
  homeScore?: number | null
  awayScore?: number | null
  winnerSide?: WinnerSide | null
  dataSource: DataSource
  externalId?: string | null
  settleType?: 'AUTO' | 'MANUAL' | null
  settledBy?: string | null
  settledAt?: string | null
  abnormalReason?: string | null
  createdAt?: string
  updatedAt?: string
  /** 列表接口可选附带盘口（首页快捷投注入口；详情接口必带 markets） */
  markets?: Market[]
  /** 管理端列表附带：该场注单数（用于提示不可删除） */
  betCount?: number
}

/** 赛事详情（含盘口） */
export interface MatchDetail extends MatchItem {
  markets: Market[]
  /** 当前抽水比例（万分比），用于参考赔率展示 */
  rakeRateBp?: number
}

/** 注单（sb_bet_order + 展示字段） */
export interface BetOrderItem {
  id: string
  userId?: string
  username?: string
  matchId: string
  matchName?: string
  homeTeam?: string
  awayTeam?: string
  sportName?: string
  category?: Category
  marketId: string
  marketType: MarketType
  /** 盘口展示标题快照（总盘口为类型文案；小盘口带「第 N 局 · 」前缀） */
  marketTitle?: string | null
  optionId: string
  optionValue?: string
  stakeAmount: number
  rakeRateBp: number
  rakeAmount: number
  netAmount: number
  status: BetStatus
  payoutAmount: number
  createdAt: string
  settledAt?: string | null
}

/** 钱包账户 + 统计（sb_wallet + 个人中心展示字段） */
export interface WalletOverview {
  id?: string
  userId?: string
  availableBalance: number
  frozenBalance: number
  pendingWagerAmount: number
  withdrawableAmount: number
  totalRecharge?: number
  totalBet?: number
  totalPayout?: number
  totalProfit?: number
  lastCardRedeemAt?: string | null
}

/** 资金流水（sb_wallet_transaction） */
export interface WalletTransaction {
  id: string
  userId?: string
  type: TransactionType
  changeAmount: number
  frozenChange: number
  availableAfter: number
  frozenAfter: number
  bizId?: string | null
  remark?: string | null
  createdAt: string
}

/** 用户虚拟货币收款账号（sb_user_crypto_account，每用户最多 5 个，有账号时恰有一个默认） */
export interface CryptoAccount {
  id?: string
  userId?: string
  /** 备注名（选填，如 主力钱包 / 交易所） */
  label?: string | null
  cryptoCurrency: string
  cryptoNetwork: string
  cryptoAddress: string
  /** 是否默认收款账号（提现时默认选中） */
  isDefault?: boolean
  createdAt?: string
  updatedAt?: string
}

/** 系统参数（sb_system_config） */
export interface SystemConfigItem {
  id: string
  configKey: string
  configValue: string
  description?: string | null
  updatedBy?: string | null
  updatedByName?: string
  createdAt?: string
  updatedAt?: string
}

/** 对外公开配置（公共接口返回当前生效规则） */
export interface PublicConfig {
  rakeRateBp: number
  withdrawFeeRateBp: number
  withdrawFeeMin: number
  withdrawFeeMax: number
  withdrawMinAmount: number
  withdrawDailyLimit: number
  withdrawRecheckThreshold: number
  withdrawCryptoNetworks: string[]
  /** 卡密购买地址（H5 卡密充值弹窗展示购买入口；未配置为空字符串） */
  cardPurchaseUrl?: string
  /** USDT 参考汇率异常警告下限（1 USDT 约合人民币，默认 6；管理端提现审核页告警用） */
  usdtRateMin?: number
  /** USDT 参考汇率异常警告上限（1 USDT 约合人民币，默认 8.5；管理端提现审核页告警用） */
  usdtRateMax?: number
}

/** 参考汇率（USDT/CNY：按美元官方汇率中间价近似，非 USDT 场外价，用于提现打款金额折算提示） */
export interface ExchangeRateInfo {
  /** 1 USDT 约合多少人民币（按美元官方中间价近似） */
  usdtCnyRate: number
  /** 行情来源标识（live=true 为行情源名；非实时时为上次成功行情来源或 config） */
  source: string
  /** 行情获取时间（ISO；非实时且使用上次成功汇率时为上次获取时间） */
  updatedAt: string
  /** 是否成功获取实时行情（false 表示行情不可用，使用上次成功汇率或系统配置的兜底汇率） */
  live: boolean
  /** 非实时行情的兜底来源：LAST 上一次成功汇率 / CONFIG 系统参数兜底值（live=true 时为空） */
  fallbackSource?: 'LAST' | 'CONFIG'
}

/** 提现页概览 */
export interface WithdrawOverview {
  wallet: WalletOverview
  config: PublicConfig
  /** 已保存的收款账号列表（默认账号在前） */
  accounts: CryptoAccount[]
  /** 默认收款账号 ID（无账号时为 null） */
  defaultAccountId: string | null
  inCooldown: boolean
  cooldownEndAt?: string | null
  cooldownRemainingSeconds?: number
  todayWithdrawnAmount: number
}

/** 提现单（sb_withdrawal） */
export interface WithdrawalItem {
  id: string
  userId: string
  username?: string
  amount: number
  cryptoCurrency: string
  cryptoNetwork: string
  cryptoAddress: string
  remark?: string | null
  feeRateBp: number
  feeAmount: number
  feeChargedAt?: string | null
  status: WithdrawalStatus
  auditedBy?: string | null
  auditedByName?: string
  auditedAt?: string | null
  recheckBy?: string | null
  recheckByName?: string
  recheckAt?: string | null
  paidBy?: string | null
  paidByName?: string
  paidAt?: string | null
  rejectReason?: string | null
  createdAt: string
  updatedAt?: string
}

/** 提现单管理端详情（含用户钱包风控信息） */
export interface WithdrawalAdminDetail extends WithdrawalItem {
  email?: string
  walletAvailableBalance: number
  walletFrozenBalance: number
  walletPendingWagerAmount: number
  validTurnoverAmount?: number
  todayWithdrawnAmount: number
  lastCardRedeemAt?: string | null
}

/** 卡密批次（sb_card_batch） */
export interface CardBatchItem {
  id: string
  batchNo: string
  faceValue: number
  quantity: number
  remark?: string | null
  createdBy: string
  createdByName?: string
  createdAt: string
  unusedCount?: number
  usedCount?: number
  voidCount?: number
}

/** 卡密（sb_card_key） */
export interface CardKeyItem {
  id: string
  batchId: string
  cardNo: string
  faceValue: number
  status: CardStatus
  createdAt: string
  expireAt: string
  redeemedBy?: string | null
  redeemedByName?: string
  redeemedAt?: string | null
  voidedBy?: string | null
  voidedAt?: string | null
}

/** 人工调账记录（sb_adjustment_record） */
export interface AdjustmentRecord {
  id: string
  userId: string
  username?: string
  direction: AdjustmentDirection
  amount: number
  reason: string
  operatorId: string
  operatorName?: string
  transactionId?: string | null
  createdAt: string
}

/** 用户钱包信息（管理端调账弹窗） */
export interface UserWalletInfo {
  userId: string
  username: string
  email?: string
  status?: number
  wallet: WalletOverview | null
}

/** 数据源同步日志（sb_sync_log） */
export interface SyncLogItem {
  id: string
  source: SyncSource
  triggerType: SyncTriggerType
  triggerBy?: string | null
  triggerByName?: string
  startedAt: string
  finishedAt?: string | null
  result: SyncResult
  createdMatches: number
  updatedMatches: number
  errorMessage?: string | null
}

/** 后台审计日志（sb_audit_log） */
export interface AuditLogItem {
  id: string
  operatorId: string
  operatorName?: string
  action: string
  targetType: string
  targetId?: string | null
  detail?: string | null
  createdAt: string
}

/** 数据统计概览 */
export interface StatsOverview {
  totalBetAmount: number
  totalRakeIncome: number
  totalPayoutAmount: number
  totalVoidRefundAmount: number
  totalCardRechargeAmount: number
  totalWithdrawAmount: number
  totalWithdrawFeeAmount: number
  pendingWithdrawCount: number
  recheckWithdrawCount?: number
  waitingPayCount?: number
  pendingSettleMatchCount: number
  abnormalMatchCount?: number
  userCount: number
  /** 区间内注单数等可选指标 */
  betOrderCount?: number
  cardBatchCount?: number
}

/** 每日统计 */
export interface DailyStat {
  date: string
  betAmount: number
  rakeIncome: number
  payoutAmount: number
  voidRefundAmount: number
  cardRechargeAmount: number
  withdrawAmount: number
  withdrawFeeAmount: number
  newUserCount?: number
}

/** 结算预览请求：每个盘口指定命中选项或流局 */
export interface SettleMarketChoice {
  marketId: string
  winningOptionId?: string | null
  void?: boolean
}

export interface SettlePreviewMarket {
  marketId: string
  marketType: MarketType
  marketTitle?: string | null
  gameNo?: number | null
  winningOptionId?: string | null
  winningOptionValue?: string | null
  totalPool: number
  winnerPool: number
  loserPool: number
  orderCount: number
  payoutTotal: number
  void: boolean
}

export interface SettlePreview {
  matchId: string
  homeScore?: number
  awayScore?: number
  markets: SettlePreviewMarket[]
}

/** 管理端手动新增/编辑赛事表单 */
export interface MatchSavePayload {
  category: Category
  sportId: string
  name: string
  homeTeam: string
  awayTeam: string
  leagueName?: string
  format: MatchFormat
  startTime: string
}

/** 盘口选项保存表单 */
export interface MarketOptionSavePayload {
  optionValue: string
  optionCode?: string
  groupName?: string
  sort: number
}

/** 新增小盘口表单 */
export interface SmallMarketSavePayload {
  /** 局号（必填：BO1 仅 1，BO3 1-3，BO5 1-5） */
  gameNo: number
  /** 小盘口类型：胜负盘（每一小局只有胜负） */
  type: SmallMarketType
  /** 初始选项文本列表（至少 2 个且不重复） */
  options: string[]
}
