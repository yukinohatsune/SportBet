/**
 * SportBet 前端 Mock 数据层：管理端路由
 *
 * 覆盖：
 * - 项目配置 / 数据源映射 / 数据源同步
 * - 赛事管理 / 盘口配置 / 赛果录入与结算
 * - 卡密管理 / 提现审核 / 钱包调账 / 系统参数 / 审计日志 / 数据统计
 */
import type {
  Category,
  DailyStat,
  DataSource,
  Market,
  MarketOption,
  MatchFormat,
  MatchStatus,
  SettleMarketChoice,
  SettlePreview,
  SettlePreviewMarket,
  SmallMarketType,
  StatsOverview,
  SyncSource,
  TransactionType
} from '@/types/sportbet'
import {
  CARD_FACE_VALUES,
  fenToYuan,
  isSmallMarketType,
  marketDisplayTitle,
  playedGameCount
} from '@/utils/sportbet'
import {
  MockError,
  addAuditLog,
  buildMatchMarkets,
  createOption,
  dayOf,
  findUser,
  getConfigFloat,
  getConfigInt,
  getWallet,
  isoOf,
  nextId,
  normalizeDateTime,
  nowIso,
  ok,
  parseTime,
  pushTx,
  requireAdmin,
  requireSuper,
  settleMarketPayout,
  sortMarkets,
  toAdjustmentRecord,
  toAuditLogItem,
  toCardBatchItem,
  toCardKeyItem,
  toConfigItem,
  toInt,
  toMatchDetail,
  toMatchItem,
  toPage,
  toSyncLogItem,
  toWithdrawalAdminDetail,
  toWithdrawalItem,
  todayStr,
  walletOverview,
  type MockAdjustment,
  type MockCardBatch,
  type MockContext,
  type MockDb,
  type MockMatch,
  type MockRoute,
  type MockSyncLog,
  type MockWallet,
  type MockWithdrawal
} from './core'

const CATEGORIES: Category[] = ['ESPORTS', 'SPORTS']
const DATA_SOURCES: DataSource[] = ['PANDASCORE', 'FOOTBALL_DATA', 'BALLDONTLIE']
const MATCH_FORMATS: MatchFormat[] = ['BO1', 'BO3', 'BO5', 'FULL']
const MATCH_EDIT_STATUSES: MatchStatus[] = ['NOT_STARTED', 'ONGOING', 'FINISHED']
const FACE_VALUES_FEN = CARD_FACE_VALUES.map((value) => value * 100)
const KEY_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const NUMERIC_CONFIG_KEYS = [
  'rake_rate_bp',
  'withdraw_fee_rate_bp',
  'withdraw_fee_min',
  'withdraw_fee_max',
  'withdraw_daily_limit',
  'withdraw_recheck_threshold',
  'pandascore_sync_interval_seconds'
]
const PERCENT_CONFIG_KEYS = ['rake_rate_bp', 'withdraw_fee_rate_bp']
const INTERVAL_CONFIG_KEYS = ['pandascore_sync_interval_seconds']
const USDT_RATE_CONFIG_KEYS = ['usdt_rate_min', 'usdt_rate_max', 'usdt_rate_fallback']

function text(value: unknown): string {
  return value == null ? '' : String(value).trim()
}

// ==================== 公共辅助 ====================

function parseScoreTemplateInput(raw: unknown): string | null {
  if (raw == null || !String(raw).trim()) return null
  const value = String(raw).trim()
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    throw new MockError('比分模板 JSON 格式不正确')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new MockError('比分模板 JSON 格式不正确')
  }
  return value
}

function parseSportPayload(ctx: MockContext, excludeId?: string) {
  const body = ctx.body || {}
  const name = text(body.name)
  if (!name) throw new MockError('请输入项目名称')
  if (ctx.db.sports.some((s) => s.id !== excludeId && s.name === name)) {
    throw new MockError('项目名称已存在')
  }
  const category = text(body.category) as Category
  if (!CATEGORIES.includes(category)) throw new MockError('项目分类不正确')
  return {
    name,
    category,
    allowDraw: Number(body.allowDraw) ? 1 : 0,
    enabled: Number(body.enabled) ? 1 : 0,
    sort: toInt(body.sort, 0),
    scoreTemplate: parseScoreTemplateInput(body.scoreTemplate)
  }
}

function parseSportSourcePayload(ctx: MockContext, excludeId?: string) {
  const body = ctx.body || {}
  const sportId = text(body.sportId)
  const sport = ctx.db.sports.find((s) => s.id === sportId)
  if (!sport) throw new MockError('所属项目不存在')
  const dataSource = text(body.dataSource) as DataSource
  if (!DATA_SOURCES.includes(dataSource)) throw new MockError('数据源不正确')
  const externalCode = text(body.externalCode)
  if (!externalCode) throw new MockError('请输入外部编码')
  if (
    ctx.db.sportSources.some(
      (s) => s.id !== excludeId && s.dataSource === dataSource && s.externalCode === externalCode
    )
  ) {
    throw new MockError('该数据源下外部编码已存在')
  }
  return {
    sportId,
    sportName: sport.name,
    dataSource,
    externalCode,
    enabled: Number(body.enabled) ? 1 : 0
  }
}

interface ParsedMatchPayload {
  category: Category
  sportId: string
  name: string
  homeTeam: string
  awayTeam: string
  leagueName: string | null
  format: MatchFormat
  startTime: string
}

function parseMatchPayload(ctx: MockContext): ParsedMatchPayload {
  const body = ctx.body || {}
  const category = text(body.category) as Category
  if (!CATEGORIES.includes(category)) throw new MockError('赛事分类不正确')
  const sportId = text(body.sportId)
  if (!ctx.db.sports.some((s) => s.id === sportId)) throw new MockError('所属项目不存在')
  const name = text(body.name)
  if (!name) throw new MockError('请输入赛事名称')
  const homeTeam = text(body.homeTeam)
  if (!homeTeam) throw new MockError('请输入队伍一名称')
  const awayTeam = text(body.awayTeam)
  if (!awayTeam) throw new MockError('请输入队伍二名称')
  const format = text(body.format) as MatchFormat
  if (!MATCH_FORMATS.includes(format)) throw new MockError('赛制不正确')
  const startTime = normalizeDateTime(text(body.startTime))
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(startTime)) {
    throw new MockError('请输入正确的开赛时间')
  }
  return {
    category,
    sportId,
    name,
    homeTeam,
    awayTeam,
    leagueName: text(body.leagueName) || null,
    format,
    startTime
  }
}

function findMatch(db: MockDb, id: string): MockMatch {
  const match = db.matches.find((m) => m.id === id)
  if (!match) throw new MockError('赛事不存在', 404)
  return match
}

function findMarket(db: MockDb, marketId: string): { match: MockMatch; market: Market } {
  for (const match of db.matches) {
    const market = match.markets.find((m) => m.id === marketId)
    if (market) return { match, market }
  }
  throw new MockError('盘口不存在', 404)
}

/** 小盘口所属小局未进行（如 BO5 3:0 提前结束后的第 4、5 局）：结算时强制流局 */
function isUnplayedGameMarket(match: MockMatch, market: Market): boolean {
  if (market.gameNo == null || market.gameNo <= 0) return false
  const played = playedGameCount(match.format, match.homeScore, match.awayScore)
  return played != null && market.gameNo > played
}

function findOption(
  db: MockDb,
  optionId: string
): { match: MockMatch; market: Market; option: MarketOption } {
  for (const match of db.matches) {
    for (const market of match.markets) {
      const option = market.options.find((o) => o.id === optionId)
      if (option) return { match, market, option }
    }
  }
  throw new MockError('盘口选项不存在', 404)
}

function readMarketChoices(body: any): SettleMarketChoice[] {
  return Array.isArray(body?.markets) ? (body.markets as SettleMarketChoice[]) : []
}

function randomCode(length: number): string {
  let out = ''
  for (let i = 0; i < length; i += 1) {
    out += KEY_CHARS[Math.floor(Math.random() * KEY_CHARS.length)]
  }
  return out
}

function randomCardNo(db: MockDb): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const cardNo = `${randomCode(4)}-${randomCode(4)}-${randomCode(4)}-${randomCode(4)}`
    if (!db.cardKeys.some((k) => k.cardNo === cardNo)) return cardNo
  }
  throw new MockError('卡号生成失败，请重试', 500)
}

function randomBatchNo(db: MockDb, now: string): string {
  const day = dayOf(now).replace(/-/g, '')
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const batchNo = `B${day}-${randomCode(4)}`
    if (!db.cardBatches.some((b) => b.batchNo === batchNo)) return batchNo
  }
  throw new MockError('批次号生成失败，请重试', 500)
}

function findWithdrawal(db: MockDb, id: string): MockWithdrawal {
  const wd = db.withdrawals.find((w) => w.id === id)
  if (!wd) throw new MockError('提现单不存在', 404)
  return wd
}

function assertFeeChargeable(wd: MockWithdrawal, wallet: MockWallet): void {
  if (wd.feeAmount > 0 && wallet.frozenBalance < wd.feeAmount) {
    throw new MockError('用户冻结余额不足，无法扣除提现手续费')
  }
}

function chargeWithdrawFee(db: MockDb, wd: MockWithdrawal, wallet: MockWallet, now: string): void {
  if (wd.feeAmount <= 0) return
  pushTx(db, wallet, {
    type: 'WITHDRAW_FEE',
    changeAmount: 0,
    frozenChange: -wd.feeAmount,
    bizId: wd.id,
    remark: '提现手续费',
    createdAt: now
  })
  wd.feeChargedAt = now
}

function inRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end
}

function resolveDateRange(
  params: Record<string, string>,
  defaultDays: number
): { start: string; end: string } {
  const endText = text(params.endDate)
  const end = /^\d{4}-\d{2}-\d{2}$/.test(endText) ? endText : todayStr()
  let start = text(params.startDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) {
    const startDate = new Date(`${end}T00:00:00`)
    startDate.setDate(startDate.getDate() - (defaultDays - 1))
    start = isoOf(startDate).slice(0, 10)
  }
  return { start, end }
}

// ==================== 路由 ====================

export const adminRoutes: MockRoute[] = [
  // ==================== 项目配置 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/sports$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const keyword = text(ctx.params.keyword).toLowerCase()
      const category = text(ctx.params.category)
      const list = ctx.db.sports
        .filter((s) => !category || s.category === category)
        .filter((s) => !keyword || s.name.toLowerCase().includes(keyword))
        .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || Number(a.id) - Number(b.id))
      return ok(toPage(list, ctx.params.page, ctx.params.size))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/sports$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const payload = parseSportPayload(ctx)
      const now = nowIso()
      ctx.db.sports.push({
        id: nextId(ctx.db, 'sport'),
        ...payload,
        createdAt: now,
        updatedAt: now
      })
      return ok(undefined, '新增项目成功')
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/sports\/([^/]+)$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const id = ctx.pathParams[0]
      const sport = ctx.db.sports.find((s) => s.id === id)
      if (!sport) throw new MockError('项目不存在', 404)
      const payload = parseSportPayload(ctx, id)
      Object.assign(sport, payload)
      sport.updatedAt = nowIso()
      return ok(undefined, '项目已更新')
    }
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/admin\/sports\/([^/]+)$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const id = ctx.pathParams[0]
      if (!ctx.db.sports.some((s) => s.id === id)) throw new MockError('项目不存在', 404)
      if (ctx.db.matches.some((m) => m.sportId === id)) {
        throw new MockError('该项目下存在赛事，无法删除')
      }
      ctx.db.sports = ctx.db.sports.filter((s) => s.id !== id)
      ctx.db.sportSources = ctx.db.sportSources.filter((s) => s.sportId !== id)
      return ok(undefined, '项目已删除')
    }
  },

  // ==================== 数据源映射 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/sport-sources$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const sportId = text(ctx.params.sportId)
      const dataSource = text(ctx.params.dataSource)
      const list = ctx.db.sportSources
        .filter((s) => !sportId || s.sportId === sportId)
        .filter((s) => !dataSource || s.dataSource === dataSource)
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((s) => ({
          ...s,
          sportName: ctx.db.sports.find((p) => p.id === s.sportId)?.name || s.sportName
        }))
      return ok(toPage(list, ctx.params.page, ctx.params.size, 50))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/sport-sources$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const payload = parseSportSourcePayload(ctx)
      const now = nowIso()
      ctx.db.sportSources.push({
        id: nextId(ctx.db, 'source'),
        ...payload,
        createdAt: now,
        updatedAt: now
      })
      return ok(undefined, '新增映射成功')
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/sport-sources\/([^/]+)$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const id = ctx.pathParams[0]
      const source = ctx.db.sportSources.find((s) => s.id === id)
      if (!source) throw new MockError('数据源映射不存在', 404)
      const payload = parseSportSourcePayload(ctx, id)
      Object.assign(source, payload, { updatedAt: nowIso() })
      return ok(undefined, '映射已更新')
    }
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/admin\/sport-sources\/([^/]+)$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const id = ctx.pathParams[0]
      if (!ctx.db.sportSources.some((s) => s.id === id)) {
        throw new MockError('数据源映射不存在', 404)
      }
      ctx.db.sportSources = ctx.db.sportSources.filter((s) => s.id !== id)
      return ok(undefined, '映射已删除')
    }
  },

  // ==================== 数据源同步 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/sync\/logs$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const source = text(ctx.params.source)
      const result = text(ctx.params.result)
      const list = ctx.db.syncLogs
        .filter((l) => !source || l.source === source)
        .filter((l) => !result || l.result === result)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt) || Number(b.id) - Number(a.id))
        .map((l) => toSyncLogItem(ctx.db, l))
      return ok(toPage(list, ctx.params.page, ctx.params.size))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/sync\/trigger$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const source = (text(ctx.body?.source) || 'PANDASCORE') as SyncSource
      if (!DATA_SOURCES.includes(source)) throw new MockError('不支持的数据源')
      const startedAt = nowIso()
      const log: MockSyncLog = {
        id: nextId(ctx.db, 'synclog'),
        source,
        triggerType: 'MANUAL',
        triggerBy: operator.id,
        startedAt,
        finishedAt: isoOf(new Date(parseTime(startedAt) + 2000)),
        result: 'SUCCESS',
        createdMatches: 0,
        updatedMatches: 2,
        errorMessage: null
      }
      ctx.db.syncLogs.push(log)
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'TRIGGER_SYNC',
        targetType: 'SYNC_LOG',
        targetId: log.id,
        detail: `手动触发 ${source} 数据同步`
      })
      return ok(toSyncLogItem(ctx.db, log), '手动同步已完成')
    }
  },

  // ==================== 赛事管理 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/matches$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const category = text(ctx.params.category)
      const sportId = text(ctx.params.sportId)
      const status = text(ctx.params.status)
      const dataSource = text(ctx.params.dataSource)
      const keyword = text(ctx.params.keyword).toLowerCase()
      const betCountMap = new Map<string, number>()
      ctx.db.bets.forEach((bet) => {
        betCountMap.set(bet.matchId, (betCountMap.get(bet.matchId) || 0) + 1)
      })
      const list = ctx.db.matches
        .filter((m) => !category || m.category === category)
        .filter((m) => !sportId || m.sportId === sportId)
        .filter((m) => !status || m.status === status)
        .filter((m) => !dataSource || m.dataSource === dataSource)
        .filter(
          (m) =>
            !keyword ||
            m.name.toLowerCase().includes(keyword) ||
            m.homeTeam.toLowerCase().includes(keyword) ||
            m.awayTeam.toLowerCase().includes(keyword) ||
            (m.leagueName || '').toLowerCase().includes(keyword)
        )
        .sort(
          (a, b) => parseTime(b.startTime) - parseTime(a.startTime) || Number(b.id) - Number(a.id)
        )
        .map((m) => toMatchItem(ctx.db, m, { betCount: betCountMap.get(m.id) || 0 }))
      return ok(toPage(list, ctx.params.page, ctx.params.size))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/matches$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const payload = parseMatchPayload(ctx)
      const now = nowIso()
      const sport = ctx.db.sports.find((s) => s.id === payload.sportId)
      const match: MockMatch = {
        id: nextId(ctx.db, 'match'),
        ...payload,
        sportName: sport?.name,
        homeTeamLogo: null,
        awayTeamLogo: null,
        status: 'NOT_STARTED',
        homeScore: null,
        awayScore: null,
        winnerSide: null,
        dataSource: 'MANUAL',
        externalId: null,
        settleType: null,
        settledBy: null,
        settledAt: null,
        abnormalReason: null,
        createdAt: now,
        updatedAt: now,
        markets: []
      }
      match.markets = buildMatchMarkets(ctx.db, match, sport)
      ctx.db.matches.push(match)
      return ok(toMatchItem(ctx.db, match), '新增赛事成功')
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/admin\/matches\/([^/]+)\/markets$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const match = findMatch(ctx.db, ctx.pathParams[0])
      return ok(sortMarkets(match.markets))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/matches\/([^/]+)\/markets$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const match = findMatch(ctx.db, ctx.pathParams[0])
      if (match.status !== 'NOT_STARTED') throw new MockError('仅未开始的赛事可新增小盘口')
      if (match.format === 'FULL') throw new MockError('全场赛制不支持新增小盘口')
      const body = ctx.body || {}
      const maxGames = match.format === 'BO1' ? 1 : match.format === 'BO3' ? 3 : 5
      const gameNo = Number(body.gameNo)
      if (!Number.isInteger(gameNo) || gameNo < 1 || gameNo > maxGames) {
        throw new MockError(`局号需为 1-${maxGames} 的整数`)
      }
      const type = text(body.type) as SmallMarketType
      if (!isSmallMarketType(type)) {
        throw new MockError('盘口类型不正确，仅支持胜负盘')
      }
      if (match.markets.some((m) => m.gameNo === gameNo && m.type === type)) {
        throw new MockError(`第 ${gameNo} 局已存在同类型的小盘口`)
      }
      const rawOptions = Array.isArray(body.options) ? body.options : []
      const optionValues: string[] = []
      rawOptions.forEach((item: unknown) => {
        const value = text(item)
        if (value && !optionValues.includes(value)) optionValues.push(value)
      })
      if (optionValues.length < 2) throw new MockError('请至少填写 2 个不重复的选项')
      if (optionValues.some((value) => value.length > 50)) {
        throw new MockError('单个选项文本不能超过 50 个字符')
      }
      const market: Market = {
        id: nextId(ctx.db, 'market'),
        matchId: match.id,
        type,
        gameNo,
        status: 'OPEN',
        totalPool: 0,
        winningOptionId: null,
        settledAt: null,
        options: []
      }
      market.options = optionValues.map((value, index) =>
        createOption(ctx.db, market.id, {
          optionValue: value,
          optionCode: null,
          groupName: null,
          sort: index + 1
        })
      )
      match.markets.push(market)
      match.updatedAt = nowIso()
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'CREATE_MARKET',
        targetType: 'MARKET',
        targetId: market.id,
        detail: `新增小盘口 ${match.name} - ${marketDisplayTitle(market)}`
      })
      return ok(market, '新增小盘口成功')
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/admin\/matches\/([^/]+)$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const match = findMatch(ctx.db, ctx.pathParams[0])
      return ok(toMatchDetail(ctx.db, match))
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/matches\/([^/]+)$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const match = findMatch(ctx.db, ctx.pathParams[0])
      if (match.status === 'SETTLED' || match.status === 'CANCELED') {
        throw new MockError('已结算或已取消的赛事不可编辑')
      }
      const payload = parseMatchPayload(ctx)
      const sport = ctx.db.sports.find((s) => s.id === payload.sportId)
      const prevHome = match.homeTeam
      const prevAway = match.awayTeam
      const now = nowIso()
      Object.assign(match, payload, { sportName: sport?.name, updatedAt: now })
      // 胜负盘选项文本直接展示队伍名，队名变更时同步更新未结算的选项
      const winnerMarket = match.markets.find((m) => m.type === 'WINNER')
      if (winnerMarket && winnerMarket.status !== 'SETTLED' && winnerMarket.status !== 'VOID') {
        winnerMarket.options.forEach((option) => {
          const code = (option.optionCode || '').toUpperCase()
          if (code === 'TEAM1' && prevHome !== match.homeTeam) {
            option.optionValue = match.homeTeam
            option.updatedAt = now
          } else if (code === 'TEAM2' && prevAway !== match.awayTeam) {
            option.optionValue = match.awayTeam
            option.updatedAt = now
          }
        })
      }
      return ok(undefined, '赛事已更新')
    }
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/admin\/matches\/([^/]+)$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const match = findMatch(ctx.db, ctx.pathParams[0])
      const betCount = ctx.db.bets.filter((b) => b.matchId === match.id).length
      if (betCount > 0 || match.status === 'SETTLED') {
        throw new MockError('已有注单或已结算的赛事不可删除')
      }
      ctx.db.matches = ctx.db.matches.filter((m) => m.id !== match.id)
      return ok(undefined, '赛事已删除')
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/matches\/([^/]+)\/status$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const match = findMatch(ctx.db, ctx.pathParams[0])
      if (match.status === 'SETTLED') throw new MockError('已结算的赛事状态不可修改')
      if (match.status === 'CANCELED') throw new MockError('已取消的赛事状态不可修改')
      const status = text(ctx.body?.status) as MatchStatus
      if (status === 'CANCELED') throw new MockError('请使用取消赛事功能，以触发流局退款')
      if (status === 'SETTLED') throw new MockError('请使用赛果结算功能完成结算')
      if (!MATCH_EDIT_STATUSES.includes(status)) throw new MockError('赛事状态不正确')
      match.status = status
      if (status === 'ONGOING' || status === 'FINISHED') {
        match.markets.forEach((market) => {
          if (market.status === 'OPEN') market.status = 'CLOSED'
        })
      }
      match.updatedAt = nowIso()
      return ok(undefined, '赛事状态已更新')
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/matches\/([^/]+)\/result$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const match = findMatch(ctx.db, ctx.pathParams[0])
      if (match.status === 'SETTLED' || match.status === 'CANCELED') {
        throw new MockError('已结算或已取消的赛事不可录入比分')
      }
      const rawHome = ctx.body?.homeScore
      const rawAway = ctx.body?.awayScore
      const homeScore = typeof rawHome === 'number' ? rawHome : Number(rawHome)
      const awayScore = typeof rawAway === 'number' ? rawAway : Number(rawAway)
      if (
        rawHome == null ||
        rawAway == null ||
        rawHome === '' ||
        rawAway === '' ||
        !Number.isInteger(homeScore) ||
        homeScore < 0 ||
        !Number.isInteger(awayScore) ||
        awayScore < 0
      ) {
        throw new MockError('请输入有效的比分')
      }
      match.homeScore = homeScore
      match.awayScore = awayScore
      match.winnerSide = homeScore > awayScore ? 'TEAM1' : homeScore < awayScore ? 'TEAM2' : 'DRAW'
      match.updatedAt = nowIso()
      return ok(undefined, '比分已保存')
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/matches\/([^/]+)\/cancel$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const match = findMatch(ctx.db, ctx.pathParams[0])
      if (match.status === 'SETTLED') throw new MockError('已结算的赛事不可取消')
      if (match.status === 'CANCELED') throw new MockError('该赛事已取消')
      const now = nowIso()
      match.status = 'CANCELED'
      match.settleType = 'MANUAL'
      match.settledBy = operator.id
      match.settledAt = now
      match.updatedAt = now
      match.markets.forEach((market) => {
        if (market.status !== 'SETTLED' && market.status !== 'VOID') {
          settleMarketPayout(ctx.db, match, market, null, now)
        }
      })
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'CANCEL_MATCH',
        targetType: 'MATCH',
        targetId: match.id,
        detail: `取消赛事 ${match.name}，全部未结算盘口流局退款`
      })
      return ok(undefined, '赛事已取消，相关注单已全额退款')
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/matches\/([^/]+)\/settle-preview$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const match = findMatch(ctx.db, ctx.pathParams[0])
      const choices = readMarketChoices(ctx.body)
      const unsettled = match.markets.filter(
        (market) => market.status !== 'SETTLED' && market.status !== 'VOID'
      )
      const previews: SettlePreviewMarket[] = unsettled.map((market) => {
        const choice = choices.find((c) => String(c.marketId) === market.id)
        if (!choice) throw new MockError('缺少盘口的结算选项')
        const pendingBets = ctx.db.bets.filter(
          (b) => b.matchId === match.id && b.marketId === market.id && b.status === 'PENDING'
        )
        const voidFlag = Boolean(choice.void) || isUnplayedGameMarket(match, market)
        let winningOption = voidFlag
          ? undefined
          : market.options.find((o) => o.id === String(choice.winningOptionId ?? ''))
        if (!voidFlag && !winningOption) {
          throw new MockError('请为每个盘口选择命中选项或流局')
        }
        let winnerPool = winningOption ? winningOption.poolAmount : 0
        let finalVoid = voidFlag
        if (!finalVoid && winnerPool <= 0 && pendingBets.length > 0) {
          finalVoid = true
          winningOption = undefined
          winnerPool = 0
        }
        const totalPool = market.totalPool
        const payoutTotal = finalVoid
          ? pendingBets.reduce((sum, b) => sum + b.stakeAmount, 0)
          : totalPool
        return {
          marketId: market.id,
          marketType: market.type,
          marketTitle: marketDisplayTitle(market),
          gameNo: market.gameNo ?? null,
          winningOptionId: finalVoid ? null : (winningOption?.id ?? null),
          winningOptionValue: finalVoid ? null : (winningOption?.optionValue ?? null),
          totalPool,
          winnerPool: finalVoid ? 0 : winnerPool,
          loserPool: finalVoid ? totalPool : Math.max(0, totalPool - winnerPool),
          orderCount: pendingBets.length,
          payoutTotal,
          void: finalVoid
        }
      })
      const preview: SettlePreview = {
        matchId: match.id,
        homeScore: match.homeScore ?? undefined,
        awayScore: match.awayScore ?? undefined,
        markets: previews
      }
      return ok(preview)
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/matches\/([^/]+)\/settle$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const match = findMatch(ctx.db, ctx.pathParams[0])
      if (match.status === 'SETTLED') return ok(undefined, '赛事已结算')
      if (match.status !== 'FINISHED') throw new MockError('仅已结束（待结算）的赛事可执行结算')
      const choices = readMarketChoices(ctx.body)
      const unsettled = match.markets.filter(
        (market) => market.status !== 'SETTLED' && market.status !== 'VOID'
      )
      if (unsettled.length === 0) throw new MockError('该赛事盘口均已结算')
      const plans = unsettled.map((market) => {
        const choice = choices.find((c) => String(c.marketId) === market.id)
        if (!choice) throw new MockError('缺少盘口的结算选项')
        if (choice.void || isUnplayedGameMarket(match, market)) {
          return { market, winningOptionId: null as string | null }
        }
        const winningOption = market.options.find(
          (o) => o.id === String(choice.winningOptionId ?? '')
        )
        if (!winningOption) throw new MockError('请为每个盘口选择命中选项或流局')
        return { market, winningOptionId: winningOption.id }
      })
      const now = nowIso()
      plans.forEach(({ market, winningOptionId }) => {
        settleMarketPayout(ctx.db, match, market, winningOptionId, now)
      })
      match.status = 'SETTLED'
      match.settleType = 'MANUAL'
      match.settledBy = operator.id
      match.settledAt = now
      if (match.homeScore != null && match.awayScore != null) {
        match.winnerSide =
          match.homeScore > match.awayScore
            ? 'TEAM1'
            : match.homeScore < match.awayScore
              ? 'TEAM2'
              : 'DRAW'
      }
      match.updatedAt = now
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'SETTLE_MATCH',
        targetType: 'MATCH',
        targetId: match.id,
        detail: `结算赛事 ${match.name}（${unsettled.length} 个盘口）`
      })
      return ok(undefined, '结算完成')
    }
  },

  // ==================== 盘口配置 ====================

  {
    method: 'PUT',
    pattern: /^\/api\/admin\/markets\/([^/]+)\/status$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const { match, market } = findMarket(ctx.db, ctx.pathParams[0])
      if (market.status === 'SETTLED' || market.status === 'VOID') {
        throw new MockError('已结算或已流局的盘口不可修改状态')
      }
      const status = text(ctx.body?.status)
      if (status !== 'OPEN' && status !== 'CLOSED') throw new MockError('盘口状态不正确')
      if (status === 'OPEN') {
        if (match.status !== 'NOT_STARTED') throw new MockError('仅未开赛的赛事可以重新开放盘口')
        if (parseTime(match.startTime) <= Date.now()) {
          throw new MockError('赛事已到开赛时间，无法重新开放盘口')
        }
      }
      market.status = status
      return ok(undefined, status === 'OPEN' ? '盘口已开放' : '盘口已封盘')
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/markets\/([^/]+)\/options$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const { market } = findMarket(ctx.db, ctx.pathParams[0])
      if (market.status === 'SETTLED' || market.status === 'VOID') {
        throw new MockError('已结算或已流局的盘口不可修改选项')
      }
      const body = ctx.body || {}
      const optionValue = text(body.optionValue)
      if (!optionValue) throw new MockError('请输入选项文本')
      if (market.options.some((o) => o.optionValue === optionValue)) {
        throw new MockError('该盘口下已存在相同的选项文本')
      }
      const option = createOption(ctx.db, market.id, {
        optionValue,
        optionCode: text(body.optionCode) || null,
        groupName: text(body.groupName) || null,
        sort: toInt(body.sort, market.options.length + 1)
      })
      market.options.push(option)
      return ok(option, '新增选项成功')
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/market-options\/([^/]+)$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const { market, option } = findOption(ctx.db, ctx.pathParams[0])
      if (market.status === 'SETTLED' || market.status === 'VOID') {
        throw new MockError('已结算或已流局的盘口不可修改选项')
      }
      const body = ctx.body || {}
      const optionValue = text(body.optionValue)
      if (!optionValue) throw new MockError('请输入选项文本')
      if (market.options.some((o) => o.id !== option.id && o.optionValue === optionValue)) {
        throw new MockError('该盘口下已存在相同的选项文本')
      }
      option.optionValue = optionValue
      option.optionCode = text(body.optionCode) || null
      option.groupName = text(body.groupName) || null
      option.sort = toInt(body.sort, option.sort ?? 0)
      option.updatedAt = nowIso()
      return ok(undefined, '选项已更新')
    }
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/admin\/market-options\/([^/]+)$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const { market, option } = findOption(ctx.db, ctx.pathParams[0])
      if (option.poolAmount > 0 || ctx.db.bets.some((b) => b.optionId === option.id)) {
        throw new MockError('该选项已有投注或注单记录，无法删除')
      }
      if (market.status === 'SETTLED' || market.status === 'VOID') {
        throw new MockError('已结算或已流局的盘口不可删除选项')
      }
      market.options = market.options.filter((o) => o.id !== option.id)
      return ok(undefined, '选项已删除')
    }
  },
  {
    method: 'DELETE',
    pattern: /^\/api\/admin\/markets\/([^/]+)$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const { match, market } = findMarket(ctx.db, ctx.pathParams[0])
      if (!isSmallMarketType(market.type)) {
        throw new MockError('总盘口（胜负盘 / 比分盘）不可删除')
      }
      if (market.status === 'SETTLED' || market.status === 'VOID') {
        throw new MockError('已结算或已流局的盘口不可删除')
      }
      const hasBets = ctx.db.bets.some((b) => b.marketId === market.id)
      if (hasBets || market.totalPool > 0) {
        throw new MockError('该盘口已有注单或奖池记录，无法删除')
      }
      match.markets = match.markets.filter((m) => m.id !== market.id)
      match.updatedAt = nowIso()
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'DELETE_MARKET',
        targetType: 'MARKET',
        targetId: market.id,
        detail: `删除小盘口 ${match.name} - ${marketDisplayTitle(market)}`
      })
      return ok(undefined, '盘口已删除')
    }
  },
  // ==================== 卡密管理 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/cards\/batches$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const keyword = text(ctx.params.keyword).toLowerCase()
      const list = ctx.db.cardBatches
        .filter(
          (b) =>
            !keyword ||
            b.batchNo.toLowerCase().includes(keyword) ||
            (b.remark || '').toLowerCase().includes(keyword)
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || Number(b.id) - Number(a.id))
        .map((b) => toCardBatchItem(ctx.db, b))
      return ok(toPage(list, ctx.params.page, ctx.params.size))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/cards\/batches$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const body = ctx.body || {}
      const faceValue = Number(body.faceValue)
      if (!FACE_VALUES_FEN.includes(faceValue)) throw new MockError('卡密面额不在允许档位内')
      const quantity = Number(body.quantity)
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
        throw new MockError('生成数量需为 1-500 的整数')
      }
      const remarkText = text(body.remark)
      const now = nowIso()
      const batch: MockCardBatch = {
        id: nextId(ctx.db, 'batch'),
        batchNo: randomBatchNo(ctx.db, now),
        faceValue,
        quantity,
        remark: remarkText ? remarkText.slice(0, 200) : null,
        createdBy: operator.id,
        createdAt: now
      }
      const expireDate = new Date(parseTime(now))
      expireDate.setFullYear(expireDate.getFullYear() + 1)
      const expireAt = isoOf(expireDate)
      ctx.db.cardBatches.push(batch)
      for (let i = 0; i < quantity; i += 1) {
        const cardNo = randomCardNo(ctx.db)
        ctx.db.cardKeys.push({
          id: nextId(ctx.db, 'key'),
          batchId: batch.id,
          cardNo,
          faceValue,
          status: 'UNUSED',
          createdAt: now,
          expireAt,
          redeemedBy: null,
          redeemedAt: null,
          voidedBy: null,
          voidedAt: null
        })
      }
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'CREATE_CARD_BATCH',
        targetType: 'CARD_BATCH',
        targetId: batch.id,
        detail: `创建卡密批次 ${batch.batchNo}，面额 ${fenToYuan(faceValue, true)} × ${quantity} 张`
      })
      return ok(toCardBatchItem(ctx.db, batch), '创建卡密批次成功')
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/admin\/cards\/keys$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const batchId = text(ctx.params.batchId)
      const status = text(ctx.params.status)
      const cardNo = text(ctx.params.cardNo).toLowerCase()
      const list = ctx.db.cardKeys
        .filter((k) => !batchId || k.batchId === batchId)
        .filter((k) => !status || k.status === status)
        .filter((k) => !cardNo || k.cardNo.toLowerCase().includes(cardNo))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || Number(b.id) - Number(a.id))
        .map((k) => toCardKeyItem(ctx.db, k))
      return ok(toPage(list, ctx.params.page, ctx.params.size))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/cards\/keys\/batch-void$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const rawIds = Array.isArray(ctx.body)
        ? ctx.body
        : Array.isArray(ctx.body?.ids)
          ? ctx.body.ids
          : []
      const ids = Array.from(new Set(rawIds.map((value: unknown) => String(value))))
      if (ids.length === 0) throw new MockError('请选择要作废的卡密')
      const targets = ctx.db.cardKeys.filter((k) => ids.includes(k.id) && k.status === 'UNUSED')
      if (targets.length === 0) throw new MockError('所选卡密中没有可作废的未使用卡密')
      const now = nowIso()
      targets.forEach((key) => {
        key.status = 'VOID'
        key.voidedBy = operator.id
        key.voidedAt = now
      })
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'BATCH_VOID_CARD_KEYS',
        targetType: 'CARD_KEY',
        targetId: null,
        detail: `批量作废卡密 ${targets.length} 张`,
        createdAt: now
      })
      return ok(undefined, `已作废 ${targets.length} 张卡密`)
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/cards\/keys\/([^/]+)\/void$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const key = ctx.db.cardKeys.find((k) => k.id === ctx.pathParams[0])
      if (!key) throw new MockError('卡密不存在', 404)
      if (key.status !== 'UNUSED') throw new MockError('仅未使用的卡密可以作废')
      const now = nowIso()
      key.status = 'VOID'
      key.voidedBy = operator.id
      key.voidedAt = now
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'VOID_CARD_KEY',
        targetType: 'CARD_KEY',
        targetId: key.id,
        detail: `作废卡密 ${key.cardNo}`,
        createdAt: now
      })
      return ok(undefined, '作废成功')
    }
  },

  // ==================== 提现审核 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/withdrawals$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const status = text(ctx.params.status)
      const keyword = text(ctx.params.keyword).toLowerCase()
      const list = ctx.db.withdrawals
        .filter((w) => !status || w.status === status)
        .filter((w) => {
          if (!keyword) return true
          const user = findUser(ctx.db, w.userId)
          return (
            (user?.username || '').toLowerCase().includes(keyword) ||
            (user?.email || '').toLowerCase().includes(keyword) ||
            (w.cryptoAddress || '').toLowerCase().includes(keyword)
          )
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || Number(b.id) - Number(a.id))
        .map((w) => toWithdrawalAdminDetail(ctx.db, w))
      return ok(toPage(list, ctx.params.page, ctx.params.size))
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/admin\/withdrawals\/([^/]+)$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const wd = findWithdrawal(ctx.db, ctx.pathParams[0])
      return ok(toWithdrawalAdminDetail(ctx.db, wd))
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/withdrawals\/([^/]+)\/approve$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const wd = findWithdrawal(ctx.db, ctx.pathParams[0])
      if (wd.status !== 'PENDING') throw new MockError('仅待审核的提现单可以审核通过')
      const remark = text(ctx.body?.remark)
      const now = nowIso()
      const threshold = getConfigInt(ctx.db, 'withdraw_recheck_threshold', 1000000)
      const wallet = getWallet(ctx.db, wd.userId)
      const toWaitingPay = wd.amount < threshold
      if (toWaitingPay) assertFeeChargeable(wd, wallet)
      wd.auditedBy = operator.id
      wd.auditedAt = now
      if (remark) wd.auditRemark = remark.slice(0, 200)
      wd.updatedAt = now
      if (toWaitingPay) {
        wd.status = 'WAITING_PAY'
        chargeWithdrawFee(ctx.db, wd, wallet, now)
        addAuditLog(ctx.db, {
          operatorId: operator.id,
          action: 'APPROVE_WITHDRAWAL',
          targetType: 'WITHDRAWAL',
          targetId: wd.id,
          detail: `审核通过提现单，金额 ${fenToYuan(wd.amount, true)}，进入待打款（手续费 ${fenToYuan(wd.feeAmount, true)}）`
        })
      } else {
        wd.status = 'RECHECK'
        addAuditLog(ctx.db, {
          operatorId: operator.id,
          action: 'APPROVE_WITHDRAWAL',
          targetType: 'WITHDRAWAL',
          targetId: wd.id,
          detail: `审核通过提现单，金额 ${fenToYuan(wd.amount, true)}，转超级管理员复核`
        })
      }
      return ok(toWithdrawalItem(ctx.db, wd), '审核通过')
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/withdrawals\/([^/]+)\/reject$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const wd = findWithdrawal(ctx.db, ctx.pathParams[0])
      if (wd.status !== 'PENDING' && wd.status !== 'RECHECK') {
        throw new MockError('仅待审核或待复核的提现单可以拒绝')
      }
      const reason = text(ctx.body?.reason)
      if (!reason) throw new MockError('请填写拒绝原因')
      const now = nowIso()
      const wallet = getWallet(ctx.db, wd.userId)
      pushTx(ctx.db, wallet, {
        type: 'WITHDRAW_UNFREEZE',
        changeAmount: wd.amount,
        frozenChange: -wd.amount,
        bizId: wd.id,
        remark: '提现拒绝解冻',
        createdAt: now
      })
      wd.status = 'REJECTED'
      wd.rejectReason = reason.slice(0, 200)
      if (!wd.auditedBy) wd.auditedBy = operator.id
      if (!wd.auditedAt) wd.auditedAt = now
      wd.updatedAt = now
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'REJECT_WITHDRAWAL',
        targetType: 'WITHDRAWAL',
        targetId: wd.id,
        detail: `拒绝提现单，金额 ${fenToYuan(wd.amount, true)}，原因：${reason}`
      })
      return ok(undefined, '已拒绝提现申请')
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/withdrawals\/([^/]+)\/recheck$/,
    handler: (ctx) => {
      const operator = requireSuper(ctx)
      const wd = findWithdrawal(ctx.db, ctx.pathParams[0])
      if (wd.status !== 'RECHECK') throw new MockError('仅待复核的提现单可以复核')
      const approved = Boolean(ctx.body?.approved)
      const remark = text(ctx.body?.remark)
      const now = nowIso()
      const wallet = getWallet(ctx.db, wd.userId)
      if (approved) {
        assertFeeChargeable(wd, wallet)
        wd.recheckBy = operator.id
        wd.recheckAt = now
        if (remark) wd.auditRemark = remark.slice(0, 200)
        wd.status = 'WAITING_PAY'
        wd.updatedAt = now
        chargeWithdrawFee(ctx.db, wd, wallet, now)
        addAuditLog(ctx.db, {
          operatorId: operator.id,
          action: 'RECHECK_WITHDRAWAL',
          targetType: 'WITHDRAWAL',
          targetId: wd.id,
          detail: `超级管理员复核通过提现单，金额 ${fenToYuan(wd.amount, true)}，进入待打款`
        })
        return ok(toWithdrawalItem(ctx.db, wd), '复核通过')
      }
      if (!remark) throw new MockError('拒绝复核时必须填写原因')
      pushTx(ctx.db, wallet, {
        type: 'WITHDRAW_UNFREEZE',
        changeAmount: wd.amount,
        frozenChange: -wd.amount,
        bizId: wd.id,
        remark: '复核拒绝解冻',
        createdAt: now
      })
      wd.recheckBy = operator.id
      wd.recheckAt = now
      wd.auditRemark = remark.slice(0, 200)
      wd.status = 'REJECTED'
      wd.rejectReason = remark.slice(0, 200)
      wd.updatedAt = now
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'RECHECK_WITHDRAWAL',
        targetType: 'WITHDRAWAL',
        targetId: wd.id,
        detail: `超级管理员复核拒绝提现单：${remark}`
      })
      return ok(toWithdrawalItem(ctx.db, wd), '已拒绝该提现单')
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/withdrawals\/([^/]+)\/paid$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const wd = findWithdrawal(ctx.db, ctx.pathParams[0])
      if (wd.status !== 'WAITING_PAY') throw new MockError('仅待打款的提现单可以标记已打款')
      const now = nowIso()
      const wallet = getWallet(ctx.db, wd.userId)
      const payAmount = wd.amount - wd.feeAmount
      if (payAmount > 0 && wallet.frozenBalance < payAmount) {
        throw new MockError('用户冻结余额不足，无法完成打款扣减')
      }
      const remark = text(ctx.body?.remark)
      if (remark) wd.auditRemark = remark.slice(0, 200)
      if (payAmount > 0) {
        pushTx(ctx.db, wallet, {
          type: 'WITHDRAW_PAY',
          changeAmount: 0,
          frozenChange: -payAmount,
          bizId: wd.id,
          remark: '提现打款',
          createdAt: now
        })
      }
      wd.status = 'PAID'
      wd.paidBy = operator.id
      wd.paidAt = now
      wd.updatedAt = now
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'MARK_WITHDRAW_PAID',
        targetType: 'WITHDRAWAL',
        targetId: wd.id,
        detail: `标记提现单已打款，实付 ${fenToYuan(payAmount, true)}（已扣手续费 ${fenToYuan(wd.feeAmount, true)}）`
      })
      return ok(undefined, '已标记打款完成')
    }
  },
  // ==================== 钱包与人工调账 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/users\/([^/]+)\/wallet$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const user = findUser(ctx.db, ctx.pathParams[0])
      if (!user) throw new MockError('用户不存在', 404)
      return ok({
        userId: user.id,
        username: user.username,
        email: user.email,
        status: user.status,
        wallet: walletOverview(ctx.db, user.id)
      })
    }
  },
  {
    method: 'POST',
    pattern: /^\/api\/admin\/users\/([^/]+)\/adjust$/,
    handler: (ctx) => {
      const operator = requireAdmin(ctx)
      const user = findUser(ctx.db, ctx.pathParams[0])
      if (!user) throw new MockError('用户不存在', 404)
      const body = ctx.body || {}
      const direction = text(body.direction)
      if (direction !== 'INCREASE' && direction !== 'DECREASE') {
        throw new MockError('调账方向不正确')
      }
      const amount = Number(body.amount)
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new MockError('请输入正确的调账金额（分）')
      }
      const reason = text(body.reason)
      if (!reason) throw new MockError('请填写调账原因')
      const wallet = getWallet(ctx.db, user.id)
      if (direction === 'DECREASE' && wallet.availableBalance < amount) {
        throw new MockError('用户可用余额不足，无法扣减')
      }
      const now = nowIso()
      const adjId = nextId(ctx.db, 'adjustment')
      const tx = pushTx(ctx.db, wallet, {
        type: 'ADJUST',
        changeAmount: direction === 'INCREASE' ? amount : -amount,
        bizId: adjId,
        remark: `人工调账：${reason}`,
        createdAt: now
      })
      const adj: MockAdjustment = {
        id: adjId,
        userId: user.id,
        direction,
        amount,
        reason,
        operatorId: operator.id,
        transactionId: tx.id,
        createdAt: now
      }
      ctx.db.adjustments.push(adj)
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'ADJUST_BALANCE',
        targetType: 'WALLET',
        targetId: user.id,
        detail: `人工调账${direction === 'INCREASE' ? '增加' : '减少'} ${fenToYuan(amount, true)}：${reason}`,
        createdAt: now
      })
      return ok(toAdjustmentRecord(ctx.db, adj), '调账成功')
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/admin\/adjustments$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const userId = text(ctx.params.userId)
      const list = ctx.db.adjustments
        .filter((a) => !userId || a.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || Number(b.id) - Number(a.id))
        .map((a) => toAdjustmentRecord(ctx.db, a))
      return ok(toPage(list, ctx.params.page, ctx.params.size))
    }
  },

  // ==================== 系统参数与审计 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/configs$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const list = [...ctx.db.configs]
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((c) => toConfigItem(ctx.db, c))
      return ok(list)
    }
  },
  {
    method: 'PUT',
    pattern: /^\/api\/admin\/configs\/([^/]+)$/,
    handler: (ctx) => {
      const operator = requireSuper(ctx)
      const key = ctx.pathParams[0]
      const config = ctx.db.configs.find((c) => c.configKey === key)
      if (!config) throw new MockError('系统参数不存在', 404)
      const rawValue = ctx.body?.configValue
      const value = rawValue == null ? '' : String(rawValue).trim()
      if (!value && key !== 'card_purchase_url') throw new MockError('参数值不能为空')
      let nextValue = value
      if (USDT_RATE_CONFIG_KEYS.includes(key)) {
        const isFallback = key === 'usdt_rate_fallback'
        const pattern = isFallback ? /^\d+(\.\d{1,4})?$/ : /^\d+(\.\d{1,2})?$/
        if (!pattern.test(value)) {
          throw new MockError(
            isFallback
              ? '兜底汇率须为大于 0 的数值，最多四位小数'
              : '参考汇率须为大于 0 的数值，最多两位小数'
          )
        }
        const num = Number(value)
        if (!Number.isFinite(num) || num < 5 || num > 10) {
          throw new MockError('参考汇率需在 5 – 10 之间')
        }
        if (!isFallback) {
          const minRate = key === 'usdt_rate_min' ? num : getConfigFloat(ctx.db, 'usdt_rate_min', 6)
          const maxRate =
            key === 'usdt_rate_max' ? num : getConfigFloat(ctx.db, 'usdt_rate_max', 8.5)
          if (minRate >= maxRate) {
            throw new MockError('USDT 参考汇率下限必须小于上限')
          }
        }
        nextValue = String(num)
      } else if (NUMERIC_CONFIG_KEYS.includes(key)) {
        if (!/^\d+$/.test(value)) throw new MockError('参数值必须为非负整数')
        const num = Number(value)
        if (PERCENT_CONFIG_KEYS.includes(key) && num > 1000) {
          throw new MockError('比例需在 0% – 10% 之间')
        }
        if (INTERVAL_CONFIG_KEYS.includes(key) && (num < 1 || num > 86400)) {
          throw new MockError('同步间隔需在 1 – 86400 秒之间')
        }
        const feeMin =
          key === 'withdraw_fee_min' ? num : getConfigInt(ctx.db, 'withdraw_fee_min', 800)
        const feeMax =
          key === 'withdraw_fee_max' ? num : getConfigInt(ctx.db, 'withdraw_fee_max', 5000)
        if (feeMin > feeMax) throw new MockError('单笔最低手续费不能高于单笔最高手续费')
        const threshold =
          key === 'withdraw_recheck_threshold'
            ? num
            : getConfigInt(ctx.db, 'withdraw_recheck_threshold', 1000000)
        const dailyLimit =
          key === 'withdraw_daily_limit'
            ? num
            : getConfigInt(ctx.db, 'withdraw_daily_limit', 5000000)
        if (threshold > dailyLimit) throw new MockError('大额复核阈值不能高于单日提现上限')
        nextValue = String(num)
      } else if (key === 'withdraw_crypto_networks') {
        const items = Array.from(
          new Set(
            value
              .split(/[,，\s]+/)
              .map((item) => item.trim().toUpperCase())
              .filter(Boolean)
          )
        )
        if (items.length === 0) {
          throw new MockError('请至少填写一个允许的提现网络，如 USDT-TRC20')
        }
        for (const item of items) {
          if (!/^[A-Z0-9_]+-[A-Z0-9_]+$/.test(item)) {
            throw new MockError(`网络标识格式不正确：${item}（示例：USDT-TRC20）`)
          }
          const network = item.split('-')[1] || ''
          if (['BTC', 'ERC20', 'ETH'].includes(network)) {
            throw new MockError('仅允许配置低成本网络，不开放 BTC / ERC20 等高费网络')
          }
        }
        nextValue = items.join(',')
      } else if (key === 'card_purchase_url') {
        if (value.length > 255) throw new MockError('卡密购买地址不能超过 255 个字符')
        if (value && !/^https?:\/\/[^\s]+$/i.test(value)) {
          throw new MockError('卡密购买地址需以 http:// 或 https:// 开头')
        }
        nextValue = value
      }
      const oldValue = config.configValue
      config.configValue = nextValue
      config.updatedBy = operator.id
      config.updatedAt = nowIso()
      addAuditLog(ctx.db, {
        operatorId: operator.id,
        action: 'UPDATE_CONFIG',
        targetType: 'SYSTEM_CONFIG',
        targetId: config.id,
        detail: `修改参数 ${key}：${oldValue} → ${nextValue}`
      })
      return ok(toConfigItem(ctx.db, config), '参数已更新')
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/admin\/audit-logs$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const action = text(ctx.params.action)
      const targetType = text(ctx.params.targetType)
      const list = ctx.db.auditLogs
        .filter((l) => !action || l.action === action)
        .filter((l) => !targetType || l.targetType === targetType)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || Number(b.id) - Number(a.id))
        .map((l) => toAuditLogItem(ctx.db, l))
      return ok(toPage(list, ctx.params.page, ctx.params.size))
    }
  },

  // ==================== 数据统计 ====================

  {
    method: 'GET',
    pattern: /^\/api\/admin\/stats\/overview$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const { start, end } = resolveDateRange(ctx.params, 7)
      const inDays = (value?: string | null) =>
        value != null && value !== '' && inRange(dayOf(value), start, end)
      const betsInRange = ctx.db.bets.filter((b) => inDays(b.createdAt))
      const txSum = (type: TransactionType) =>
        ctx.db.transactions
          .filter((t) => t.type === type && inDays(t.createdAt))
          .reduce((sum, t) => sum + t.changeAmount, 0)
      const overview: StatsOverview = {
        totalBetAmount: betsInRange.reduce((sum, b) => sum + b.stakeAmount, 0),
        totalRakeIncome: betsInRange.reduce((sum, b) => sum + b.rakeAmount, 0),
        totalPayoutAmount: txSum('PAYOUT'),
        totalVoidRefundAmount: txSum('VOID_REFUND'),
        totalCardRechargeAmount: txSum('CARD_RECHARGE'),
        totalWithdrawAmount: ctx.db.withdrawals
          .filter((w) => w.status !== 'REJECTED' && inDays(w.createdAt))
          .reduce((sum, w) => sum + w.amount, 0),
        totalWithdrawFeeAmount: ctx.db.withdrawals
          .filter((w) => inDays(w.feeChargedAt))
          .reduce((sum, w) => sum + w.feeAmount, 0),
        pendingWithdrawCount: ctx.db.withdrawals.filter((w) => w.status === 'PENDING').length,
        recheckWithdrawCount: ctx.db.withdrawals.filter((w) => w.status === 'RECHECK').length,
        waitingPayCount: ctx.db.withdrawals.filter((w) => w.status === 'WAITING_PAY').length,
        pendingSettleMatchCount: ctx.db.matches.filter((m) => m.status === 'FINISHED').length,
        abnormalMatchCount: ctx.db.matches.filter(
          (m) => !!m.abnormalReason && m.status !== 'SETTLED'
        ).length,
        userCount: ctx.db.users.length,
        betOrderCount: betsInRange.length,
        cardBatchCount: ctx.db.cardBatches.filter((b) => inDays(b.createdAt)).length
      }
      return ok(overview)
    }
  },
  {
    method: 'GET',
    pattern: /^\/api\/admin\/stats\/daily$/,
    handler: (ctx) => {
      requireAdmin(ctx)
      const { start, end } = resolveDateRange(ctx.params, 14)
      const days: string[] = []
      const cursor = new Date(`${start}T00:00:00`)
      const endDate = new Date(`${end}T00:00:00`)
      while (cursor.getTime() <= endDate.getTime() && days.length < 400) {
        days.push(isoOf(cursor).slice(0, 10))
        cursor.setDate(cursor.getDate() + 1)
      }
      const stats: DailyStat[] = days.map((date) => {
        const bets = ctx.db.bets.filter((b) => dayOf(b.createdAt) === date)
        const txSum = (type: TransactionType) =>
          ctx.db.transactions
            .filter((t) => t.type === type && dayOf(t.createdAt) === date)
            .reduce((sum, t) => sum + t.changeAmount, 0)
        return {
          date,
          betAmount: bets.reduce((sum, b) => sum + b.stakeAmount, 0),
          rakeIncome: bets.reduce((sum, b) => sum + b.rakeAmount, 0),
          payoutAmount: txSum('PAYOUT'),
          voidRefundAmount: txSum('VOID_REFUND'),
          cardRechargeAmount: txSum('CARD_RECHARGE'),
          withdrawAmount: ctx.db.withdrawals
            .filter((w) => w.status !== 'REJECTED' && dayOf(w.createdAt) === date)
            .reduce((sum, w) => sum + w.amount, 0),
          withdrawFeeAmount: ctx.db.withdrawals
            .filter((w) => w.feeChargedAt && dayOf(w.feeChargedAt) === date)
            .reduce((sum, w) => sum + w.feeAmount, 0),
          newUserCount: ctx.db.users.filter((u) => dayOf(u.createdAt) === date).length
        }
      })
      return ok(stats)
    }
  }
]
