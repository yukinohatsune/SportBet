import request from '@/utils/http'
import type {
  BetOrderItem,
  BetStatus,
  CardStatus,
  CryptoAccount,
  MatchDetail,
  PageResult,
  WalletOverview,
  WalletTransaction,
  WithdrawalItem,
  WithdrawalStatus,
  WithdrawOverview
} from '@/types/sportbet'

/**
 * H5 用户接口（需登录；后端 /api/user/** 认证后可访问）
 * 说明：金额字段统一为「分」。
 */

/** 我的钱包 / 账户总览（含累计充值、累计下注、累计派奖、累计盈亏） */
export function fetchMyWallet() {
  return request.get<WalletOverview>({
    url: '/api/user/wallet'
  })
}

/** 用户端赛事详情（附带我的本场注单，可选；也可用公开详情 + 我的注单接口） */
export function fetchUserMatchDetail(id: string) {
  return request.get<MatchDetail>({
    url: `/api/user/matches/${id}`
  })
}

export interface PlaceBetPayload {
  matchId: string
  marketId: string
  optionId: string
  /** 下注金额（分，> 0） */
  amount: number
}

/** 下注（仅赛前、盘口开放、同盘口单一选项；后端强校验） */
export function placeBet(data: PlaceBetPayload) {
  return request.post<BetOrderItem>({
    url: '/api/user/bets',
    data
  })
}

export interface MyBetQuery {
  matchId?: string
  status?: BetStatus | ''
  page?: number
  size?: number
}

/** 我的注单（可按赛事 / 状态筛选） */
export function fetchMyBets(params: MyBetQuery) {
  return request.get<PageResult<BetOrderItem>>({
    url: '/api/user/bets',
    params: {
      matchId: params.matchId || undefined,
      status: params.status || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

export interface MyTransactionQuery {
  /** 流水类型筛选：单值（如 PAYOUT）或逗号分隔多值（如提现大类 WITHDRAW_FREEZE,WITHDRAW_UNFREEZE,WITHDRAW_FEE,WITHDRAW_PAY） */
  type?: string
  page?: number
  size?: number
}

/** 资金流水 */
export function fetchMyTransactions(params: MyTransactionQuery) {
  return request.get<PageResult<WalletTransaction>>({
    url: '/api/user/transactions',
    params: {
      type: params.type || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

/** 卡密兑换（一码一用；成功后余额与待打码金额增加） */
export function redeemCardKey(cardNo: string) {
  return request.post<{
    cardKeyId: string
    faceValue: number
    availableBalance: number
    pendingWagerAmount: number
  }>({
    url: '/api/user/card/redeem',
    data: { cardNo }
  })
}

/** 最多可保存的收款账号数量 */
export const CRYPTO_ACCOUNT_MAX = 5

/** 获取我保存的虚拟货币收款账号列表（默认账号在前） */
export function fetchMyCryptoAccounts() {
  return request.get<CryptoAccount[]>({
    url: '/api/user/crypto-accounts'
  })
}

export interface CryptoAccountPayload {
  /** 备注名（选填，如 主力钱包 / 交易所，最多 20 字） */
  label?: string
  cryptoCurrency: string
  cryptoNetwork: string
  cryptoAddress: string
  /** 仅新增时生效：是否设为默认收款账号 */
  isDefault?: boolean
}

/** 新增收款账号（每用户最多 5 个；首个账号自动设为默认） */
export function createMyCryptoAccount(data: CryptoAccountPayload) {
  return request.post<CryptoAccount>({
    url: '/api/user/crypto-accounts',
    data
  })
}

/** 编辑收款账号（不改变默认标记） */
export function updateMyCryptoAccount(id: string, data: CryptoAccountPayload) {
  return request.put<CryptoAccount>({
    url: `/api/user/crypto-accounts/${id}`,
    data
  })
}

/** 将指定收款账号设为默认（返回更新后的账号列表） */
export function setDefaultMyCryptoAccount(id: string) {
  return request.put<CryptoAccount[]>({
    url: `/api/user/crypto-accounts/${id}/default`
  })
}

/** 删除收款账号（删除默认账号时自动把剩余最早的设为默认；返回更新后的账号列表） */
export function deleteMyCryptoAccount(id: string) {
  return request.del<CryptoAccount[]>({
    url: `/api/user/crypto-accounts/${id}`
  })
}

/** 提现页概览：钱包、手续费规则与白名单、已保存收款账号列表、冷却状态、当日累计提现 */
export function fetchWithdrawOverview() {
  return request.get<WithdrawOverview>({
    url: '/api/user/withdraw/overview'
  })
}

export interface WithdrawApplyPayload {
  /** 提现金额（分，最低 10000 = 100 元） */
  amount: number
  /** 必填：所选 USDT 收款账号 ID（从已保存收款账号中选择，提交时快照到提现单） */
  accountId: string
  remark?: string
}

/** 提交提现申请（仅支持 USDT 收款：按所选收款账号快照；提交即冻结） */
export function applyWithdrawal(data: WithdrawApplyPayload) {
  return request.post<WithdrawalItem>({
    url: '/api/user/withdrawals',
    data
  })
}

export interface MyWithdrawalQuery {
  status?: WithdrawalStatus | ''
  page?: number
  size?: number
}

/** 我的提现记录 */
export function fetchMyWithdrawals(params: MyWithdrawalQuery) {
  return request.get<PageResult<WithdrawalItem>>({
    url: '/api/user/withdrawals',
    params: {
      status: params.status || undefined,
      page: params.page ?? 1,
      size: params.size ?? 20
    }
  })
}

/** 卡密状态说明（仅用于前端提示，无接口调用） */
export type CardKeyStatus = CardStatus
