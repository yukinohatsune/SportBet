/**
 * SportBet 通用格式化 / 业务计算工具
 * 金额约定：接口与计算全部使用「分」整数，页面展示「元」。
 */
import type {
  AdjustmentDirection,
  BetStatus,
  CardStatus,
  Category,
  DataSource,
  MarketStatus,
  MarketType,
  MatchFormat,
  MatchStatus,
  OptionStatus,
  ScoreTemplate,
  SmallMarketType,
  TransactionType,
  WinnerSide,
  WithdrawalStatus
} from '@/types/sportbet'

/** 分 → 元（默认两位小数，不带符号） */
export function fenToYuan(fen?: number | string | null, withSymbol = false): string {
  const value = Number(fen ?? 0)
  const text = (Number.isFinite(value) ? value / 100 : 0).toFixed(2)
  return withSymbol ? `¥${text}` : text
}

/** 人民币（分）按参考汇率折算 USDT 数量（2 位小数，仅作提示） */
export function cnyFenToUsdt(fen?: number | string | null, usdtCnyRate?: number | null): string {
  const rate = Number(usdtCnyRate)
  if (!Number.isFinite(rate) || rate <= 0) return '-'
  const usdt = Number(fen ?? 0) / 100 / rate
  if (!Number.isFinite(usdt) || usdt <= 0) return '0.00'
  return usdt.toFixed(2)
}

/** 元 → 分（四舍五入到分） */
export function yuanToFen(yuan: number | string | null | undefined): number {
  const value = Number(yuan ?? 0)
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 100)
}

/** 万分比 → 百分比文本（100 → 1%） */
export function formatRate(rateBp?: number | null): string {
  const value = Number(rateBp ?? 0)
  if (!Number.isFinite(value)) return '0%'
  const percent = value / 100
  return `${Number.isInteger(percent) ? percent : percent.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}%`
}

/** 时间展示：YYYY-MM-DD HH:mm:ss */
export function formatDateTime(value?: string | null, withSeconds = false): string {
  if (!value) return '-'
  const normalized = value.replace('T', ' ')
  return withSeconds ? normalized.slice(0, 19) : normalized.slice(0, 16)
}

/** 时间展示：YYYY-MM-DD */
export function formatDate(value?: string | null): string {
  if (!value) return '-'
  return value.replace('T', ' ').slice(0, 10)
}

/**
 * 提现手续费计算（与需求文档 Q22 一致，全部用分整数）
 * 费率 0 → 0；否则 clamp(ceil(amount * rateBp / 10000), feeMin, feeMax)
 */
export function calcWithdrawFee(
  amountFen: number,
  feeRateBp: number,
  feeMin: number,
  feeMax: number
): number {
  if (!Number.isFinite(amountFen) || amountFen <= 0) return 0
  if (!feeRateBp || feeRateBp <= 0) return 0
  const raw = Math.ceil((amountFen * feeRateBp) / 10000)
  return Math.min(Math.max(raw, feeMin), feeMax)
}

/** 赛前下注阻断原因（赛事状态 / 开赛时间）；返回空字符串表示可下注 */
export function matchBetBlockReason(status: MatchStatus, startTime?: string | null): string {
  if (status !== 'NOT_STARTED') {
    if (status === 'ONGOING') return '赛事已开始，盘口已封盘'
    if (status === 'CANCELED') return '赛事已取消，无法下注'
    return '赛事已结束，无法下注'
  }
  if (!startTime) return ''
  const normalized = startTime.includes('T') ? startTime : startTime.replace(' ', 'T')
  const ts = new Date(normalized).getTime()
  if (Number.isFinite(ts) && Date.now() >= ts) return '赛事已到开赛时间，停止下注'
  return ''
}

/** 参考赔率（含本金）：盘口净奖池合计 × (1 − 抽水比例) ÷ 选项净池额 */
export function calcReferenceOdds(totalPool: number, optionPool: number, rakeRateBp = 500): string {
  if (!optionPool || optionPool <= 0) return '-'
  const odds = (totalPool * (10000 - rakeRateBp)) / 10000 / optionPool
  if (!Number.isFinite(odds) || odds <= 0) return '-'
  return odds.toFixed(2)
}

/** 解析 scoreTemplate JSON 字符串 */
export function parseScoreTemplate(raw?: string | null): ScoreTemplate {
  if (!raw) return {}
  if (typeof raw === 'object') return raw as ScoreTemplate
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as ScoreTemplate) : {}
  } catch {
    return {}
  }
}

export const CATEGORY_LABEL: Record<Category, string> = {
  ESPORTS: '电竞',
  SPORTS: '体育'
}

export const DATA_SOURCE_LABEL: Record<DataSource, string> = {
  MANUAL: '人工录入',
  PANDASCORE: 'PandaScore',
  FOOTBALL_DATA: 'football-data.org',
  BALLDONTLIE: 'BALLDONTLIE'
}

export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  NOT_STARTED: '未开始',
  ONGOING: '进行中',
  FINISHED: '已结束（待结算）',
  SETTLED: '已结算',
  CANCELED: '已取消'
}

export const MATCH_STATUS_TAG: Record<
  MatchStatus,
  'success' | 'warning' | 'info' | 'danger' | 'primary'
> = {
  NOT_STARTED: 'primary',
  ONGOING: 'warning',
  FINISHED: 'info',
  SETTLED: 'success',
  CANCELED: 'danger'
}

export const FORMAT_LABEL: Record<MatchFormat, string> = {
  BO1: 'BO1',
  BO3: 'BO3',
  BO5: 'BO5',
  FULL: '全场'
}

export const MARKET_TYPE_LABEL: Record<MarketType, string> = {
  WINNER: '胜负盘',
  SCORE: '比分盘',
  GAME_WINNER: '胜负盘'
}

/** 小盘口类型列表（每一小局一个盘口，统一仅胜负盘） */
export const SMALL_MARKET_TYPES: SmallMarketType[] = ['GAME_WINNER']

/** 是否为小盘口类型（GAME_WINNER 小局胜负盘） */
export function isSmallMarketType(type?: MarketType | string | null): type is SmallMarketType {
  return !!type && (SMALL_MARKET_TYPES as string[]).includes(type)
}

/** 小盘口默认选项：胜负盘默认双方队名（每一小局只有胜负） */
export function defaultSmallMarketOptions(
  homeTeam?: string | null,
  awayTeam?: string | null
): string[] {
  const home = (homeTeam || '').trim() || '队伍一'
  const away = (awayTeam || '').trim() || '队伍二'
  return [home, away]
}

/** 盘口基础标题：取盘口类型文案 */
export function marketTitleOf(market: { type?: MarketType | null }): string {
  const type = market.type
  return type ? MARKET_TYPE_LABEL[type] || type : ''
}

/** 盘口完整展示标题：小盘口前置「第 N 局 · 」 */
export function marketDisplayTitle(market: {
  type?: MarketType | null
  gameNo?: number | null
}): string {
  const base = marketTitleOf(market)
  if (market.gameNo && market.gameNo > 0) return `第${market.gameNo}局 · ${base}`
  return base
}

/**
 * 按赛制与最终比分推导实际进行的局数：
 * - BO1 固定 1 局；BO3 / BO5 实际局数 = 队伍一胜局 + 队伍二胜局（如 BO5 3:0 只进行 3 局）
 * - FULL（全场 / 无局概念）或比分未录入返回 null
 */
export function playedGameCount(
  format?: MatchFormat | null,
  homeScore?: number | null,
  awayScore?: number | null
): number | null {
  if (!format) return null
  if (format === 'FULL') return null
  if (format === 'BO1') return 1
  if (homeScore == null || awayScore == null) return null
  return Math.max(0, homeScore) + Math.max(0, awayScore)
}

export const MARKET_STATUS_LABEL: Record<MarketStatus, string> = {
  OPEN: '开放',
  CLOSED: '已封盘',
  SETTLED: '已结算',
  VOID: '已流局'
}

export const OPTION_STATUS_LABEL: Record<OptionStatus, string> = {
  ACTIVE: '有效',
  WON: '中奖',
  LOST: '未中奖',
  VOID: '流局'
}

export const BET_STATUS_LABEL: Record<BetStatus, string> = {
  PENDING: '待结算',
  WON: '已中奖',
  LOST: '未中奖',
  REFUNDED: '已退款'
}

export const CARD_STATUS_LABEL: Record<CardStatus, string> = {
  UNUSED: '未使用',
  USED: '已使用',
  EXPIRED: '已过期',
  VOID: '已作废'
}

export const WITHDRAW_STATUS_LABEL: Record<WithdrawalStatus, string> = {
  PENDING: '待审核',
  RECHECK: '待复核',
  WAITING_PAY: '待打款',
  PAID: '已打款',
  REJECTED: '已拒绝'
}

export const TRANSACTION_TYPE_LABEL: Record<TransactionType, string> = {
  CARD_RECHARGE: '卡密充值',
  BET_PLACE: '下注',
  VOID_REFUND: '流局退款',
  PAYOUT: '派奖',
  WITHDRAW_FREEZE: '提现冻结',
  WITHDRAW_UNFREEZE: '提现解冻',
  WITHDRAW_FEE: '提现手续费',
  WITHDRAW_PAY: '提现打款',
  ADJUST: '人工调账'
}

export const ADJUST_DIRECTION_LABEL: Record<AdjustmentDirection, string> = {
  INCREASE: '增加',
  DECREASE: '减少'
}

/** 赛果文案：胜方直接展示队名，平局展示「平局」 */
export function winnerTextOf(input: {
  winnerSide?: WinnerSide | null
  homeTeam?: string
  awayTeam?: string
}): string {
  const side = input.winnerSide
  if (!side) return ''
  if (side === 'DRAW') return '平局'
  const team = side === 'TEAM1' ? input.homeTeam : input.awayTeam
  return team ? `${team} 胜` : ''
}

/** 固定卡密面额档位（元） */
export const CARD_FACE_VALUES = [
  10, 50, 100, 500, 1000, 5000, 10000, 50000, 100000, 500000, 1000000
]

/** 比分盘模板文本 → 校验并格式化 JSON 字符串 */
export function stringifyScoreTemplate(template: ScoreTemplate): string {
  return JSON.stringify(template)
}

/** 生成比分盘模板的默认值（按赛制） */
export function defaultEsportsTemplate(): ScoreTemplate {
  return {
    BO1: [{ group: null, options: ['1:0', '0:1'] }],
    BO3: [{ group: null, options: ['2:0', '2:1', '1:2', '0:2'] }],
    BO5: [{ group: null, options: ['3:0', '3:1', '3:2', '2:3', '1:3', '0:3'] }]
  }
}
