/**
 * SportBet 前端 Mock 数据层：通用路由
 *
 * 覆盖：
 * - 认证（登录 / 用户信息 / 修改密码 / 注册验证码 / 注册 / 登出 / 找回密码）
 * - 系统管理（用户列表与增删改、状态、角色分配；角色列表与增删改）
 * - 公开接口（公共配置 / 项目 / 赛事列表 / 赛事详情）
 * - H5 用户端（钱包 / 下注 / 我的注单 / 流水 / 卡密兑换 / 收款账号 / 提现）
 */
import type { BetStatus, CryptoAccount, ExchangeRateInfo, WithdrawalStatus } from '@/types/sportbet'
import {
  MOCK_EMAIL_CODE,
  MockError,
  bumpTokenVersion,
  enrichBet,
  findUser,
  getConfigFloat,
  getConfigInt,
  getPublicConfig,
  getWallet,
  isoOf,
  isValidEmail,
  nextId,
  nowIso,
  ok,
  parseTime,
  pushTx,
  requireAdmin,
  requireAuth,
  requireSuper,
  roleCodesOf,
  roleIdsOf,
  sortMarkets,
  toMatchDetail,
  toMatchItem,
  toPage,
  toUserListItem,
  toWithdrawalItem,
  todayWithdrawnOf,
  walletOverview,
  withdrawFeeOf,
  type MockBet,
  type MockDb,
  type MockRoute,
  type MockWallet,
  type MockWithdrawal
} from './core'

const BUILTIN_ROLE_IDS = ['1', '2', '3']
const STATUS_RANK: Record<string, number> = {
  ONGOING: 0,
  NOT_STARTED: 1,
  FINISHED: 2,
  SETTLED: 3,
  CANCELED: 4
}

function text(value: unknown): string {
  return value == null ? '' : String(value).trim()
}

function assertUsername(username: string): void {
  if (!username) throw new MockError('请输入用户名')
  if (username.length < 2 || username.length > 20) throw new MockError('用户名长度需为 2-20 位')
}

function assertEmail(email: string): void {
  if (!email) throw new MockError('请输入邮箱')
  if (!isValidEmail(email)) throw new MockError('邮箱格式不正确')
}

function assertNewPassword(
  newPassword: string,
  confirmPassword: string,
  oldPassword: string
): void {
  if (!newPassword) throw new MockError('请输入新密码')
  if (newPassword.length < 6 || newPassword.length > 20) throw new MockError('密码长度需为 6-20 位')
  if (newPassword !== confirmPassword) throw new MockError('两次输入的密码不一致')
  if (newPassword === oldPassword) throw new MockError('新密码不能与原密码相同')
}

function cooldownInfo(wallet: MockWallet): {
  inCooldown: boolean
  cooldownEndAt: string | null
  cooldownRemainingSeconds: number
} {
  if (!wallet.lastCardRedeemAt) {
    return { inCooldown: false, cooldownEndAt: null, cooldownRemainingSeconds: 0 }
  }
  const end = parseTime(wallet.lastCardRedeemAt) + 24 * 3600 * 1000
  const nowMs = Date.now()
  if (end <= nowMs) {
    return { inCooldown: false, cooldownEndAt: null, cooldownRemainingSeconds: 0 }
  }
  return {
    inCooldown: true,
    cooldownEndAt: isoOf(new Date(end)),
    cooldownRemainingSeconds: Math.ceil((end - nowMs) / 1000)
  }
}

function hasSuperRole(db: MockDb, userId: string): boolean {
  return roleCodesOf(db, userId).includes('super')
}

function removeUserCascade(db: MockDb, userId: string): void {
  db.users = db.users.filter((u) => u.id !== userId)
  delete db.userRoles[userId]
  db.wallets = db.wallets.filter((w) => w.userId !== userId)
  db.cryptoAccounts = db.cryptoAccounts.filter((a) => a.userId !== userId)
  delete db.tokenVersions[userId]
}

function normalizeRoleIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return Array.from(new Set(raw.map((item) => String(item))))
}

function validateRoleIds(db: MockDb, roleIds: string[]): void {
  if (roleIds.length === 0) throw new MockError('请至少选择一个角色')
  for (const id of roleIds) {
    if (!db.roles.some((r) => r.id === id)) throw new MockError('所选角色不存在')
  }
}

function defaultNormalRoleId(db: MockDb): string {
  return db.roles.find((r) => r.roleCode === 'normal')?.id || '3'
}

/** 每个用户最多保存的收款账号数量 */
const CRYPTO_ACCOUNT_LIMIT = 5

/** 某用户的收款账号列表：默认账号在前，其余按创建时间倒序 */
function userCryptoAccounts(db: MockDb, userId: string): CryptoAccount[] {
  return db.cryptoAccounts
    .filter((a) => a.userId === userId)
    .sort(
      (a, b) =>
        Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)) ||
        (b.createdAt || '').localeCompare(a.createdAt || '') ||
        Number(b.id) - Number(a.id)
    )
}

/** 按 ID 查找当前用户的收款账号 */
function findUserCryptoAccount(
  db: MockDb,
  userId: string,
  accountId: string
): CryptoAccount | undefined {
  return db.cryptoAccounts.find((a) => a.userId === userId && a.id === accountId)
}

/** 将指定账号标记为默认并取消其余账号的默认标记 */
function markDefaultAccount(db: MockDb, userId: string, accountId: string): void {
  db.cryptoAccounts.forEach((a) => {
    if (a.userId === userId) a.isDefault = a.id === accountId
  })
}

/** 规范化默认账号：有账号且默认标记不唯一时，将最早创建的账号设为默认 */
function normalizeDefaultAccount(db: MockDb, userId: string): void {
  const list = db.cryptoAccounts
    .filter((a) => a.userId === userId)
    .sort(
      (a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') || Number(a.id) - Number(b.id)
    )
  if (list.length === 0) return
  const defaults = list.filter((a) => a.isDefault)
  if (defaults.length === 1) return
  list.forEach((a, index) => {
    a.isDefault = index === 0
  })
}

/** 校验币种-网络在提现白名单内 */
function assertAccountNetwork(db: MockDb, currency: string, network: string): void {
  if (!currency || !network) throw new MockError('请选择币种与网络')
  const config = getPublicConfig(db)
  if (!config.withdrawCryptoNetworks.includes(`${currency}-${network}`)) {
    throw new MockError(`仅支持以下提现网络：${config.withdrawCryptoNetworks.join('、')}`)
  }
}

/** 校验收款地址基础格式（不做链上校验） */
function assertCryptoAddress(address: string): void {
  if (!address) throw new MockError('请输入收款地址')
  if (address.length > 128) throw new MockError('收款地址长度不能超过 128 个字符')
  if (/\s/.test(address)) throw new MockError('收款地址不能包含空白字符')
}

/** 规范化备注名（选填，最多 20 字） */
function normalizeAccountLabel(value: unknown): string | null {
  const label = text(value)
  if (label.length > 20) throw new MockError('备注名长度不能超过 20 个字符')
  return label || null
}

/** 校验收款地址在该用户下唯一（同币种 + 同网络 + 同地址） */
function assertAddressUnique(
  db: MockDb,
  userId: string,
  currency: string,
  network: string,
  address: string,
  excludeId?: string
): void {
  const dup = db.cryptoAccounts.some(
    (a) =>
      a.userId === userId &&
      a.id !== excludeId &&
      a.cryptoCurrency === currency &&
      a.cryptoNetwork === network &&
      a.cryptoAddress === address
  )
  if (dup) throw new MockError('该收款地址已存在，请勿重复添加')
}

// ==================== 实时汇率（USDT/CNY） ====================

/** 实时行情缓存时长、失败后重试间隔与兜底默认值（系统参数 usdt_rate_fallback 未配置时使用） */
const USDT_RATE_CACHE_MS = 5 * 60 * 1000
const USDT_RATE_RETRY_MS = 60 * 1000
const USDT_RATE_FALLBACK_DEFAULT = 6.8
/** 上一次成功获取的实时汇率（localStorage 持久化，跨刷新保留；行情不可用时优先兜底） */
const USDT_RATE_LAST_KEY = 'sportbet_usdt_rate_last_v1'

interface UsdtRateCache {
  data: ExchangeRateInfo
  expiresAt: number
}

interface UsdtRateSource {
  name: string
  url: string
  pick: (json: { result?: string; rates?: Record<string, number> }) => number
}

interface UsdtRateLast {
  usdtCnyRate: number
  source: string
  updatedAt: string
}

const USDT_RATE_SOURCES: UsdtRateSource[] = [
  {
    name: 'exchangerate-api.com',
    url: 'https://open.er-api.com/v6/latest/USD',
    pick: (json) => (json?.result === 'success' ? Number(json?.rates?.CNY) : NaN)
  },
  {
    name: 'frankfurter.dev',
    url: 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY',
    pick: (json) => Number(json?.rates?.CNY)
  }
]

let usdtRateCache: UsdtRateCache | null = null
let usdtRatePending: Promise<ExchangeRateInfo> | null = null

function readLastUsdtRate(): UsdtRateLast | null {
  try {
    const raw = localStorage.getItem(USDT_RATE_LAST_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as UsdtRateLast
    const rate = Number(parsed?.usdtCnyRate)
    if (!Number.isFinite(rate) || rate <= 0) return null
    return {
      usdtCnyRate: rate,
      source: String(parsed?.source || 'last'),
      updatedAt: String(parsed?.updatedAt || '')
    }
  } catch {
    return null
  }
}

function saveLastUsdtRate(data: UsdtRateLast): void {
  try {
    localStorage.setItem(USDT_RATE_LAST_KEY, JSON.stringify(data))
  } catch {
    // localStorage 不可用时仅依赖内存缓存
  }
}

/**
 * 获取 USDT/CNY 参考汇率（USDT 锚定美元，取 USD→CNY 官方中间价近似，非 USDT 场外价）
 * Mock 环境直接请求公共行情接口（均支持 CORS，失败依次尝试备用源）
 * 均失败时：优先读取上一次成功获取的汇率（localStorage 持久化），无历史汇率则用系统参数 usdt_rate_fallback 兜底
 * 真实后端上线时由后端代理并缓存，前端仍调用 /api/public/usdt-rate 不变
 */
async function fetchUsdtCnyRate(db: MockDb): Promise<ExchangeRateInfo> {
  if (usdtRateCache && usdtRateCache.expiresAt > Date.now()) return usdtRateCache.data
  if (usdtRatePending) return usdtRatePending
  usdtRatePending = (async () => {
    for (const source of USDT_RATE_SOURCES) {
      try {
        const res = await fetch(source.url, { signal: AbortSignal.timeout(6000) })
        if (!res.ok) continue
        const json = (await res.json()) as { result?: string; rates?: Record<string, number> }
        const rate = source.pick(json)
        if (Number.isFinite(rate) && rate > 0) {
          const liveData: UsdtRateLast = {
            usdtCnyRate: Math.round(rate * 10000) / 10000,
            source: source.name,
            updatedAt: nowIso()
          }
          saveLastUsdtRate(liveData)
          return { ...liveData, live: true }
        }
      } catch {
        // 当前行情源不可用，继续尝试下一个
      }
    }
    // 行情不可用：优先读取上一次成功获取的汇率，无历史记录时使用系统参数配置的兜底汇率
    const last = readLastUsdtRate()
    if (last) {
      return {
        usdtCnyRate: last.usdtCnyRate,
        source: last.source,
        updatedAt: last.updatedAt,
        live: false,
        fallbackSource: 'LAST'
      }
    }
    return {
      usdtCnyRate: getConfigFloat(db, 'usdt_rate_fallback', USDT_RATE_FALLBACK_DEFAULT),
      source: 'config',
      updatedAt: nowIso(),
      live: false,
      fallbackSource: 'CONFIG'
    }
  })()
  try {
    const data = await usdtRatePending
    usdtRateCache = {
      data,
      expiresAt: Date.now() + (data.live ? USDT_RATE_CACHE_MS : USDT_RATE_RETRY_MS)
    }
    return data
  } finally {
    usdtRatePending = null
  }
}

export const commonRoutes: MockRoute[] = [
  // ==================== 认证 ====================

  {
    method: 'POST',
    pattern: /^\/api\/auth\/login$/,
    handler: (ctx) => {
      const body = ctx.body || {}
      const account = text(body.account ?? ctx.params.account)
      const password = String(body.password ?? ctx.params.password ?? '')
      if (!account || !password) throw new MockError('请输入账号和密码')
      const lower = account.toLowerCase()
      const user = ctx.db.users.find(
        (u) => u.username.toLowerCase() === lower || u.email.toLowerCase() === lower
      )
      if (!user || user.password !== password) throw new MockError('账号或密码错误')
      if (user.status !== 1) throw new MockError('账号已被禁用，请联系管理员')
      const version = ctx.db.tokenVersions[user.id] ?? 0
      return ok({
        token: `mock-token.${user.id}.${version}.${Date.now()}`,
        userId: user.id,
        username: user.username,
        roles: roleCodesOf(ctx.db, user.id)
      })
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/user\/info$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      return ok({
        id: user.id,
        username: user.username,
        email: user.email,
        status: user.status,
        roles: roleCodesOf(ctx.db, user.id),
        createdAt: user.createdAt
      })
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/user\/reset-password$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const body = ctx.body || {}
      const oldPassword = String(body.oldPassword ?? '')
      const newPassword = String(body.newPassword ?? '')
      const confirmPassword = String(body.confirmPassword ?? '')
      if (!oldPassword) throw new MockError('请输入原密码')
      if (oldPassword !== user.password) throw new MockError('原密码错误')
      assertNewPassword(newPassword, confirmPassword, oldPassword)
      user.password = newPassword
      user.updatedAt = nowIso()
      bumpTokenVersion(ctx.db, user.id)
      return ok(undefined, '密码修改成功，请重新登录')
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/auth\/email\/code$/,
    handler: (ctx) => {
      const body = ctx.body || {}
      const email = text(body.email ?? ctx.params.email).toLowerCase()
      assertEmail(email)
      if (ctx.db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new MockError('该邮箱已被注册')
      }
      return ok(undefined, `验证码已发送（Mock 环境固定为 ${MOCK_EMAIL_CODE}）`)
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/auth\/register$/,
    handler: (ctx) => {
      const body = ctx.body || {}
      const username = text(body.username)
      const email = text(body.email).toLowerCase()
      const password = String(body.password ?? '')
      const confirmPassword = String(body.confirmPassword ?? '')
      const code = text(body.code)
      assertUsername(username)
      assertEmail(email)
      if (ctx.db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        throw new MockError('用户名已存在')
      }
      if (ctx.db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new MockError('该邮箱已被注册')
      }
      if (!password || password.length < 6 || password.length > 20) {
        throw new MockError('密码长度需为 6-20 位')
      }
      if (password !== confirmPassword) throw new MockError('两次输入的密码不一致')
      if (!/^\d{6}$/.test(code)) throw new MockError('请输入 6 位邮箱验证码')
      const now = nowIso()
      const id = nextId(ctx.db, 'user')
      ctx.db.users.push({
        id,
        username,
        email,
        password,
        status: 1,
        createdAt: now,
        updatedAt: now
      })
      ctx.db.userRoles[id] = [defaultNormalRoleId(ctx.db)]
      getWallet(ctx.db, id)
      return ok(undefined, '注册成功，请前往登录')
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/user\/logout$/,
    handler: (ctx) => {
      try {
        const user = requireAuth(ctx)
        bumpTokenVersion(ctx.db, user.id)
      } catch {
        // 会话已失效时登出也视为成功（幂等）
      }
      return ok(undefined, '已退出登录')
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/auth\/forget-password\/send-code$/,
    handler: (ctx) => {
      const body = ctx.body || {}
      const email = text(body.email ?? ctx.params.email).toLowerCase()
      assertEmail(email)
      return ok(
        undefined,
        `如果该邮箱已注册，验证码将发送到您的邮箱（Mock 环境固定为 ${MOCK_EMAIL_CODE}）`
      )
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/auth\/forget-password\/reset$/,
    handler: (ctx) => {
      const body = ctx.body || {}
      const email = text(body.email).toLowerCase()
      const code = text(body.code)
      const newPassword = String(body.newPassword ?? '')
      const confirmPassword = String(body.confirmPassword ?? '')
      assertEmail(email)
      const user = ctx.db.users.find((u) => u.email.toLowerCase() === email)
      if (!user) throw new MockError('该邮箱尚未注册')
      if (!/^\d{6}$/.test(code)) throw new MockError('请输入 6 位邮箱验证码')
      assertNewPassword(newPassword, confirmPassword, user.password)
      user.password = newPassword
      user.updatedAt = nowIso()
      bumpTokenVersion(ctx.db, user.id)
      return ok(undefined, '密码重置成功，请使用新密码登录')
    }
  },

  // ==================== 系统管理：用户 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/user$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const keyword = text(ctx.params.keyword).toLowerCase()
      let list = [...ctx.db.users]
      if (keyword) {
        list = list.filter(
          (u) =>
            u.username.toLowerCase().includes(keyword) || u.email.toLowerCase().includes(keyword)
        )
      }
      list.sort((a, b) => Number(a.id) - Number(b.id))
      const records = list.map((u) => toUserListItem(ctx.db, u))
      return ok(toPage(records, ctx.params.page, ctx.params.size))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/user$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const body = ctx.body || {}
      const username = text(body.username)
      const email = text(body.email).toLowerCase()
      assertUsername(username)
      assertEmail(email)
      if (ctx.db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
        throw new MockError('用户名已存在')
      }
      if (ctx.db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new MockError('该邮箱已被注册')
      }
      let roleIds = normalizeRoleIds(body.roleIds)
      if (roleIds.length === 0) roleIds = [defaultNormalRoleId(ctx.db)]
      validateRoleIds(ctx.db, roleIds)
      const now = nowIso()
      const id = nextId(ctx.db, 'user')
      ctx.db.users.push({
        id,
        username,
        email,
        password: '123456',
        status: 1,
        createdAt: now,
        updatedAt: now
      })
      ctx.db.userRoles[id] = roleIds
      getWallet(ctx.db, id)
      return ok(undefined, '新增用户成功，默认密码 123456')
    }
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/admin\/user\/batch$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const ids = Array.isArray(ctx.body)
        ? Array.from(new Set(ctx.body.map((item) => String(item))))
        : []
      if (ids.length === 0) throw new MockError('请选择要删除的用户')
      for (const id of ids) {
        if (id === operator.id) throw new MockError('不能删除当前登录账号')
        if (hasSuperRole(ctx.db, id)) throw new MockError('内置超级管理员不可删除')
      }
      ids.forEach((id) => {
        if (findUser(ctx.db, id)) removeUserCascade(ctx.db, id)
      })
      return ok(undefined, '批量删除成功')
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/user\/([^/]+)\/status$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const target = findUser(ctx.db, ctx.pathParams[0])
      if (!target) throw new MockError('用户不存在', 404)
      const raw = ctx.params.status ?? ctx.body?.status
      if (raw === undefined || raw === null || raw === '') throw new MockError('缺少状态参数')
      const status = Number(raw) === 1 ? 1 : 0
      if (target.id === operator.id && status === 0) throw new MockError('不能禁用当前登录账号')
      if (hasSuperRole(ctx.db, target.id) && status === 0) {
        throw new MockError('内置超级管理员不可禁用')
      }
      target.status = status
      target.updatedAt = nowIso()
      if (status === 0) bumpTokenVersion(ctx.db, target.id)
      return ok(undefined, status === 1 ? '已启用' : '已禁用')
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/admin\/user\/([^/]+)\/roles$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const target = findUser(ctx.db, ctx.pathParams[0])
      if (!target) throw new MockError('用户不存在', 404)
      return ok(roleIdsOf(ctx.db, target.id))
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/user\/([^/]+)\/roles$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const target = findUser(ctx.db, ctx.pathParams[0])
      if (!target) throw new MockError('用户不存在', 404)
      const raw = Array.isArray(ctx.body) ? ctx.body : ctx.body?.roleIds
      const roleIds = normalizeRoleIds(raw)
      validateRoleIds(ctx.db, roleIds)
      if (hasSuperRole(ctx.db, target.id) && !hasSuperRole(ctx.db, operator.id)) {
        throw new MockError('无权修改超级管理员的角色', 403)
      }
      if (target.id === operator.id && hasSuperRole(ctx.db, target.id)) {
        const superRoleId = ctx.db.roles.find((r) => r.roleCode === 'super')?.id || '1'
        if (!roleIds.includes(superRoleId)) {
          throw new MockError('不能移除自己的超级管理员角色')
        }
      }
      ctx.db.userRoles[target.id] = roleIds
      return ok(undefined, '角色分配成功')
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/user\/([^/]+)$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const target = findUser(ctx.db, ctx.pathParams[0])
      if (!target) throw new MockError('用户不存在', 404)
      if (hasSuperRole(ctx.db, target.id) && !hasSuperRole(ctx.db, operator.id)) {
        throw new MockError('无权修改超级管理员', 403)
      }
      const body = ctx.body || {}
      const username = text(body.username ?? target.username)
      const email = text(body.email ?? target.email).toLowerCase()
      assertUsername(username)
      assertEmail(email)
      if (
        ctx.db.users.some(
          (u) => u.id !== target.id && u.username.toLowerCase() === username.toLowerCase()
        )
      ) {
        throw new MockError('用户名已存在')
      }
      if (ctx.db.users.some((u) => u.id !== target.id && u.email.toLowerCase() === email)) {
        throw new MockError('该邮箱已被注册')
      }
      let status = target.status
      if (body.status !== undefined && body.status !== null && body.status !== '') {
        status = Number(body.status) === 1 ? 1 : 0
      }
      if (target.id === operator.id && status === 0) throw new MockError('不能禁用当前登录账号')
      if (hasSuperRole(ctx.db, target.id) && status === 0) {
        throw new MockError('内置超级管理员不可禁用')
      }
      const wasEnabled = target.status === 1
      target.username = username
      target.email = email
      target.status = status
      target.updatedAt = nowIso()
      if (wasEnabled && status === 0) bumpTokenVersion(ctx.db, target.id)
      return ok(undefined, '修改成功')
    }
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/admin\/user\/([^/]+)$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const target = findUser(ctx.db, ctx.pathParams[0])
      if (!target) throw new MockError('用户不存在', 404)
      if (target.id === operator.id) throw new MockError('不能删除当前登录账号')
      if (hasSuperRole(ctx.db, target.id)) throw new MockError('内置超级管理员不可删除')
      removeUserCascade(ctx.db, target.id)
      return ok(undefined, '删除成功')
    }
  },

  // ==================== 系统管理：角色 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/roles$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const keyword = text(ctx.params.keyword).toLowerCase()
      let list = [...ctx.db.roles]
      if (keyword) {
        list = list.filter(
          (r) =>
            r.roleName.toLowerCase().includes(keyword) || r.roleCode.toLowerCase().includes(keyword)
        )
      }
      list.sort((a, b) => Number(a.id) - Number(b.id))
      return ok(toPage(list, ctx.params.page, ctx.params.size))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/roles$/,
    handler: (ctx) => {
      requireSuper(ctx)
      const body = ctx.body || {}
      const roleName = text(body.roleName)
      const roleCode = text(body.roleCode)
      const description = text(body.description)
      if (!roleName) throw new MockError('请输入角色名称')
      if (!roleCode) throw new MockError('请输入角色编码')
      if (!/^[A-Za-z0-9_]{2,30}$/.test(roleCode)) {
        throw new MockError('角色编码仅支持 2-30 位字母、数字或下划线')
      }
      if (ctx.db.roles.some((r) => r.roleName === roleName)) throw new MockError('角色名称已存在')
      if (ctx.db.roles.some((r) => r.roleCode.toLowerCase() === roleCode.toLowerCase())) {
        throw new MockError('角色编码已存在')
      }
      const now = nowIso()
      ctx.db.roles.push({
        id: nextId(ctx.db, 'role'),
        roleName,
        roleCode,
        description,
        createdAt: now,
        updatedAt: now
      })
      return ok(undefined, '新增角色成功')
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/roles$/,
    handler: (ctx) => {
      requireSuper(ctx)
      const body = ctx.body || {}
      const role = ctx.db.roles.find((r) => r.id === text(body.id))
      if (!role) throw new MockError('角色不存在', 404)
      const roleName = text(body.roleName ?? role.roleName)
      const roleCode = text(body.roleCode ?? role.roleCode)
      const description = text(body.description ?? role.description)
      if (!roleName) throw new MockError('请输入角色名称')
      if (!roleCode) throw new MockError('请输入角色编码')
      if (BUILTIN_ROLE_IDS.includes(role.id) && roleCode !== role.roleCode) {
        throw new MockError('内置角色编码不可修改')
      }
      if (!BUILTIN_ROLE_IDS.includes(role.id)) {
        if (!/^[A-Za-z0-9_]{2,30}$/.test(roleCode)) {
          throw new MockError('角色编码仅支持 2-30 位字母、数字或下划线')
        }
      }
      if (ctx.db.roles.some((r) => r.id !== role.id && r.roleName === roleName)) {
        throw new MockError('角色名称已存在')
      }
      if (
        ctx.db.roles.some(
          (r) => r.id !== role.id && r.roleCode.toLowerCase() === roleCode.toLowerCase()
        )
      ) {
        throw new MockError('角色编码已存在')
      }
      role.roleName = roleName
      role.roleCode = roleCode
      role.description = description
      role.updatedAt = nowIso()
      return ok(undefined, '修改成功')
    }
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/admin\/roles\/([^/]+)$/,
    handler: (ctx) => {
      requireSuper(ctx)
      const role = ctx.db.roles.find((r) => r.id === ctx.pathParams[0])
      if (!role) throw new MockError('角色不存在', 404)
      if (BUILTIN_ROLE_IDS.includes(role.id)) throw new MockError('内置角色不可删除')
      ctx.db.roles = ctx.db.roles.filter((r) => r.id !== role.id)
      Object.keys(ctx.db.userRoles).forEach((userId) => {
        ctx.db.userRoles[userId] = (ctx.db.userRoles[userId] || []).filter((id) => id !== role.id)
      })
      return ok(undefined, '删除成功')
    }
  },

  // ==================== 公开接口 ====================

  {
    method: 'GET',
    pattern: /^\/api\/public\/config$/,
    handler: (ctx) => ok(getPublicConfig(ctx.db))
  },
  {
    method: 'GET',
    pattern: /^\/api\/public\/usdt-rate$/,
    handler: async (ctx) => ok(await fetchUsdtCnyRate(ctx.db))
  },
  {
    method: 'GET',
    pattern: /^\/api\/public\/sports$/,
    handler: (ctx) => {
      const category = text(ctx.params.category)
      let list = ctx.db.sports.filter((s) => s.enabled === 1)
      if (category) list = list.filter((s) => s.category === category)
      list = [...list].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || Number(a.id) - Number(b.id))
      return ok(list)
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/public\/matches$/,
    handler: (ctx) => {
      const params = ctx.params
      const category = text(params.category)
      const sportId = text(params.sportId)
      const keyword = text(params.keyword).toLowerCase()
      const statuses = text(params.status)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      let list = [...ctx.db.matches]
      if (category) list = list.filter((m) => m.category === category)
      if (sportId) list = list.filter((m) => m.sportId === sportId)
      if (statuses.length > 0) list = list.filter((m) => statuses.includes(m.status))
      if (keyword) {
        list = list.filter(
          (m) =>
            m.name.toLowerCase().includes(keyword) ||
            m.homeTeam.toLowerCase().includes(keyword) ||
            m.awayTeam.toLowerCase().includes(keyword) ||
            (m.leagueName || '').toLowerCase().includes(keyword)
        )
      }
      const finishedOnly =
        statuses.length > 0 && statuses.every((s) => s === 'SETTLED' || s === 'CANCELED')
      list.sort((a, b) => {
        if (finishedOnly) {
          return (
            (b.settledAt || b.startTime).localeCompare(a.settledAt || a.startTime) ||
            Number(b.id) - Number(a.id)
          )
        }
        const rankDiff = (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9)
        if (rankDiff !== 0) return rankDiff
        if (a.status === 'NOT_STARTED') {
          return parseTime(a.startTime) - parseTime(b.startTime) || Number(a.id) - Number(b.id)
        }
        return parseTime(b.startTime) - parseTime(a.startTime) || Number(b.id) - Number(a.id)
      })
      const records = list.map((m) => ({
        ...toMatchItem(ctx.db, m),
        markets: sortMarkets(m.markets)
      }))
      return ok(toPage(records, params.page, params.size))
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/public\/matches\/([^/]+)$/,
    handler: (ctx) => {
      const match = ctx.db.matches.find((m) => m.id === ctx.pathParams[0])
      if (!match) throw new MockError('赛事不存在', 404)
      return ok(toMatchDetail(ctx.db, match))
    }
  },

  // ==================== 用户端 ====================

  {
    method: 'GET',
    pattern: /^\/api\/user\/wallet$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      return ok(walletOverview(ctx.db, user.id))
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/user\/matches\/([^/]+)$/,
    handler: (ctx) => {
      requireAuth(ctx)
      const match = ctx.db.matches.find((m) => m.id === ctx.pathParams[0])
      if (!match) throw new MockError('赛事不存在', 404)
      return ok(toMatchDetail(ctx.db, match))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/user\/bets$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const body = ctx.body || {}
      const matchId = text(body.matchId)
      const marketId = text(body.marketId)
      const optionId = text(body.optionId)
      const amount = Number(body.amount)
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new MockError('下注金额必须为大于 0 的整数（分）')
      }
      const match = ctx.db.matches.find((m) => m.id === matchId)
      if (!match) throw new MockError('赛事不存在', 404)
      if (match.status !== 'NOT_STARTED' || parseTime(match.startTime) <= Date.now()) {
        throw new MockError('赛事已开始或已结束，无法下注')
      }
      const market = match.markets.find((m) => m.id === marketId)
      if (!market) throw new MockError('盘口不存在', 404)
      if (market.status !== 'OPEN') throw new MockError('盘口已封盘，无法下注')
      const option = market.options.find((o) => o.id === optionId)
      if (!option) throw new MockError('选项不存在', 404)
      if (option.status !== 'ACTIVE') throw new MockError('该选项已不可投注')

      const existingPick = ctx.db.bets.find(
        (b) =>
          b.userId === user.id &&
          b.matchId === match.id &&
          b.marketId === market.id &&
          b.status === 'PENDING'
      )
      if (existingPick && existingPick.optionId !== option.id) {
        throw new MockError('同一盘口仅可选择一个选项，不可改选其他选项（可对已选选项追加下注）')
      }

      const wallet = getWallet(ctx.db, user.id)
      if (wallet.availableBalance < amount) throw new MockError('可用余额不足')

      const rakeRateBp = getConfigInt(ctx.db, 'rake_rate_bp', 500)
      const rakeAmount = Math.ceil((amount * rakeRateBp) / 10000)
      const netAmount = amount - rakeAmount
      const now = nowIso()
      const bet: MockBet = {
        id: nextId(ctx.db, 'bet'),
        userId: user.id,
        matchId: match.id,
        marketId: market.id,
        marketType: market.type,
        optionId: option.id,
        stakeAmount: amount,
        rakeRateBp,
        rakeAmount,
        netAmount,
        status: 'PENDING',
        payoutAmount: 0,
        createdAt: now,
        settledAt: null
      }
      ctx.db.bets.push(bet)
      market.totalPool += netAmount
      option.poolAmount += netAmount
      option.updatedAt = now
      wallet.totalBet += amount
      pushTx(ctx.db, wallet, {
        type: 'BET_PLACE',
        changeAmount: -amount,
        bizId: bet.id,
        remark: `下注：${match.name} - ${option.optionValue}`,
        createdAt: now
      })
      return ok(enrichBet(ctx.db, bet), '下注成功')
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/user\/bets$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const matchId = text(ctx.params.matchId)
      const status = text(ctx.params.status) as BetStatus | ''
      let list = ctx.db.bets.filter((b) => b.userId === user.id)
      if (matchId) list = list.filter((b) => b.matchId === matchId)
      if (status) list = list.filter((b) => b.status === status)
      list = [...list].sort(
        (a, b) => b.createdAt.localeCompare(a.createdAt) || Number(b.id) - Number(a.id)
      )
      const records = list.map((b) => enrichBet(ctx.db, b))
      return ok(toPage(records, ctx.params.page, ctx.params.size))
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/user\/transactions$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      // type 支持单值或逗号分隔多值（如筛选「提现」大类时传 WITHDRAW_FREEZE,WITHDRAW_UNFREEZE,WITHDRAW_FEE,WITHDRAW_PAY）
      const rawType = text(ctx.params.type)
      const types = rawType
        ? rawType
            .split(',')
            .map((item) => item.trim().toUpperCase())
            .filter(Boolean)
        : []
      let list = ctx.db.transactions.filter((t) => t.userId === user.id)
      if (types.length > 0) list = list.filter((t) => types.includes(t.type))
      list = [...list].sort(
        (a, b) => b.createdAt.localeCompare(a.createdAt) || Number(b.id) - Number(a.id)
      )
      return ok(toPage(list, ctx.params.page, ctx.params.size))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/user\/card\/redeem$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const body = ctx.body || {}
      const cardNo = text(body.cardNo)
      if (!cardNo) throw new MockError('请输入卡密')
      const key = ctx.db.cardKeys.find((k) => k.cardNo.toUpperCase() === cardNo.toUpperCase())
      if (!key) throw new MockError('卡密不存在，请检查后重试')
      if (key.status === 'USED') throw new MockError('该卡密已被使用')
      if (key.status === 'VOID') throw new MockError('该卡密已作废')
      if (key.status === 'EXPIRED' || parseTime(key.expireAt) <= Date.now()) {
        throw new MockError('该卡密已过期')
      }
      const now = nowIso()
      key.status = 'USED'
      key.redeemedBy = user.id
      key.redeemedAt = now
      const wallet = getWallet(ctx.db, user.id)
      wallet.totalRecharge += key.faceValue
      wallet.pendingWagerAmount += key.faceValue
      wallet.lastCardRedeemAt = now
      pushTx(ctx.db, wallet, {
        type: 'CARD_RECHARGE',
        changeAmount: key.faceValue,
        bizId: key.id,
        remark: `卡密充值：${key.cardNo}`,
        createdAt: now
      })
      return ok(
        {
          cardKeyId: key.id,
          faceValue: key.faceValue,
          availableBalance: wallet.availableBalance,
          pendingWagerAmount: wallet.pendingWagerAmount
        },
        `兑换成功，到账 ¥${(key.faceValue / 100).toFixed(2)}`
      )
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/user\/crypto-accounts$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      return ok(userCryptoAccounts(ctx.db, user.id))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/user\/crypto-accounts$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const body = ctx.body || {}
      const currency = text(body.cryptoCurrency).toUpperCase()
      const network = text(body.cryptoNetwork).toUpperCase()
      const address = text(body.cryptoAddress)
      assertAccountNetwork(ctx.db, currency, network)
      assertCryptoAddress(address)
      const label = normalizeAccountLabel(body.label)
      const existing = ctx.db.cryptoAccounts.filter((a) => a.userId === user.id)
      if (existing.length >= CRYPTO_ACCOUNT_LIMIT) {
        throw new MockError(`最多保存 ${CRYPTO_ACCOUNT_LIMIT} 个收款账号，请先删除不常用的账号`)
      }
      assertAddressUnique(ctx.db, user.id, currency, network, address)
      const now = nowIso()
      const wantDefault = body.isDefault === true || existing.length === 0
      const account: CryptoAccount = {
        id: nextId(ctx.db, 'crypto'),
        userId: user.id,
        label,
        cryptoCurrency: currency,
        cryptoNetwork: network,
        cryptoAddress: address,
        isDefault: wantDefault,
        createdAt: now,
        updatedAt: now
      }
      ctx.db.cryptoAccounts.push(account)
      if (wantDefault) markDefaultAccount(ctx.db, user.id, account.id ?? '')
      normalizeDefaultAccount(ctx.db, user.id)
      return ok(account, '收款账号已添加')
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/user\/crypto-accounts\/([^/]+)\/default$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const account = findUserCryptoAccount(ctx.db, user.id, ctx.pathParams[0])
      if (!account) throw new MockError('收款账号不存在或已删除', 404)
      markDefaultAccount(ctx.db, user.id, account.id ?? '')
      normalizeDefaultAccount(ctx.db, user.id)
      return ok(userCryptoAccounts(ctx.db, user.id), '已设为默认收款账号')
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/user\/crypto-accounts\/([^/]+)$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const account = findUserCryptoAccount(ctx.db, user.id, ctx.pathParams[0])
      if (!account) throw new MockError('收款账号不存在或已删除', 404)
      const body = ctx.body || {}
      const currency = text(body.cryptoCurrency).toUpperCase()
      const network = text(body.cryptoNetwork).toUpperCase()
      const address = text(body.cryptoAddress)
      assertAccountNetwork(ctx.db, currency, network)
      assertCryptoAddress(address)
      const label = normalizeAccountLabel(body.label)
      assertAddressUnique(ctx.db, user.id, currency, network, address, account.id)
      account.label = label
      account.cryptoCurrency = currency
      account.cryptoNetwork = network
      account.cryptoAddress = address
      account.updatedAt = nowIso()
      return ok(account, '收款账号已更新')
    }
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/user\/crypto-accounts\/([^/]+)$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const index = ctx.db.cryptoAccounts.findIndex(
        (a) => a.userId === user.id && a.id === ctx.pathParams[0]
      )
      if (index < 0) throw new MockError('收款账号不存在或已删除', 404)
      ctx.db.cryptoAccounts.splice(index, 1)
      normalizeDefaultAccount(ctx.db, user.id)
      return ok(userCryptoAccounts(ctx.db, user.id), '收款账号已删除')
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/user\/withdraw\/overview$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const config = getPublicConfig(ctx.db)
      const wallet = getWallet(ctx.db, user.id)
      const accounts = userCryptoAccounts(ctx.db, user.id)
      const defaultAccount = accounts.find((a) => a.isDefault) || accounts[0] || null
      const cooldown = cooldownInfo(wallet)
      return ok({
        wallet: walletOverview(ctx.db, user.id),
        config,
        accounts,
        defaultAccountId: defaultAccount?.id ?? null,
        inCooldown: cooldown.inCooldown,
        cooldownEndAt: cooldown.cooldownEndAt,
        cooldownRemainingSeconds: cooldown.cooldownRemainingSeconds,
        todayWithdrawnAmount: todayWithdrawnOf(ctx.db, user.id)
      })
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/user\/withdrawals$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const body = ctx.body || {}
      const amount = Number(body.amount)
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new MockError('提现金额必须为大于 0 的整数（分）')
      }
      const config = getPublicConfig(ctx.db)
      if (amount < config.withdrawMinAmount) {
        throw new MockError(`最低提现金额为 ¥${(config.withdrawMinAmount / 100).toFixed(2)}`)
      }
      const wallet = getWallet(ctx.db, user.id)
      const cooldown = cooldownInfo(wallet)
      if (cooldown.inCooldown) {
        throw new MockError('卡密兑换后 24 小时内不可申请提现，请稍后再试')
      }
      const accountId = text(body.accountId)
      if (!accountId) throw new MockError('请选择收款账号')
      const account = findUserCryptoAccount(ctx.db, user.id, accountId)
      if (!account) throw new MockError('收款账号不存在或已删除，请重新选择收款账号')
      if (
        !config.withdrawCryptoNetworks.includes(
          `${account.cryptoCurrency}-${account.cryptoNetwork}`
        )
      ) {
        throw new MockError('所选收款账号网络不在提现白名单内，请先修改收款账号')
      }
      const overview = walletOverview(ctx.db, user.id)
      if (amount > overview.withdrawableAmount) {
        throw new MockError(
          `可提现余额不足（当前可提现 ¥${(overview.withdrawableAmount / 100).toFixed(2)}，需完成 1 倍打码后才能提现）`
        )
      }
      const todayWithdrawn = todayWithdrawnOf(ctx.db, user.id)
      if (todayWithdrawn + amount > config.withdrawDailyLimit) {
        throw new MockError(
          `超出单日提现上限 ¥${(config.withdrawDailyLimit / 100).toFixed(2)}（今日已提现 ¥${(todayWithdrawn / 100).toFixed(2)}）`
        )
      }
      const feeAmount = withdrawFeeOf(amount, config)
      const now = nowIso()
      const remarkText = text(body.remark)
      const wd: MockWithdrawal = {
        id: nextId(ctx.db, 'withdrawal'),
        userId: user.id,
        amount,
        cryptoCurrency: account.cryptoCurrency,
        cryptoNetwork: account.cryptoNetwork,
        cryptoAddress: account.cryptoAddress,
        remark: remarkText ? remarkText.slice(0, 200) : null,
        feeRateBp: config.withdrawFeeRateBp,
        feeAmount,
        feeChargedAt: null,
        status: 'PENDING',
        auditedBy: null,
        auditedAt: null,
        recheckBy: null,
        recheckAt: null,
        paidBy: null,
        paidAt: null,
        rejectReason: null,
        auditRemark: null,
        createdAt: now,
        updatedAt: now
      }
      ctx.db.withdrawals.push(wd)
      pushTx(ctx.db, wallet, {
        type: 'WITHDRAW_FREEZE',
        changeAmount: -amount,
        frozenChange: amount,
        bizId: wd.id,
        remark: '提现申请冻结',
        createdAt: now
      })
      return ok(toWithdrawalItem(ctx.db, wd), '提现申请已提交，等待审核')
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/user\/withdrawals$/,
    handler: (ctx) => {
      const user = requireAuth(ctx)
      const status = text(ctx.params.status) as WithdrawalStatus | ''
      let list = ctx.db.withdrawals.filter((w) => w.userId === user.id)
      if (status) list = list.filter((w) => w.status === status)
      list = [...list].sort(
        (a, b) => b.createdAt.localeCompare(a.createdAt) || Number(b.id) - Number(a.id)
      )
      const records = list.map((w) => toWithdrawalItem(ctx.db, w))
      return ok(toPage(records, ctx.params.page, ctx.params.size))
    }
  }
]
