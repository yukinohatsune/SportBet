/**
 * SportBet 前端 Mock 数据层：种子数据
 *
 * createSeedDb(now) 会按时间顺序「重放」一套完整自洽的业务账本：
 * - 6 个用户（super / admin / 3 个演示玩家 / tester）、3 个角色、11 项系统参数
 * - 5 个电竞项目（英雄联盟 / 王者荣耀 / CS2 / DOTA2 / 无畏契约）+ 5 条数据源映射 + 14 场电竞赛事（覆盖全部赛事状态）
 * - 3 个卡密批次 20 张卡密、22 张注单、4 场已结算赛事、1 场流局、1 场待结算
 * - 6 笔提现（覆盖 PENDING / RECHECK / WAITING_PAY / PAID / REJECTED，均为 USDT 收款账号）
 * - 钱包余额、冻结、待打码、累计充值/下注/派奖均由上述事件逐步推演得出
 */
import type {
  Market,
  MarketStatus,
  MarketType,
  MatchFormat,
  MatchStatus,
  SmallMarketType,
  SyncResult,
  SyncSource,
  SyncTriggerType,
  WinnerSide,
  WithdrawalStatus
} from '@/types/sportbet'
import { defaultSmallMarketOptions } from '@/utils/sportbet'
import {
  MOCK_DB_VERSION,
  buildMatchMarkets,
  createOption,
  getConfigInt,
  getWallet,
  isoOf,
  nextId,
  parseTime,
  pushTx,
  settleMarketPayout,
  type MockAuditLog,
  type MockBet,
  type MockCardBatch,
  type MockCardKey,
  type MockConfig,
  type MockDb,
  type MockMatch,
  type MockSyncLog,
  type MockUser,
  type MockWallet,
  type MockWithdrawal
} from './core'

const HOUR = 3600 * 1000

/** 演示统一收款账号快照 */
const DEMO_CURRENCY = 'USDT'
const DEMO_NETWORK = 'TRC20'
const DEMO_ADDRESS = 'TQmMockDemoAddress9xKp2v7Lr5YbNc8Zf3Hj6Ws'
const DEMO_BACKUP_ADDRESS = 'TQmMockBackupAddress7dRw4xNp9Kc2Vb6Yh8Zf1Js3Lm'

function hourIso(now: number, hours: number): string {
  return isoOf(new Date(now + Math.round(hours * HOUR)))
}

function dayIso(now: number, days: number): string {
  return hourIso(now, days * 24)
}

/** 指定「几天前」的某个整点时刻 */
function dayAt(now: number, daysAgo: number, hour: number, minute = 0, second = 0): string {
  const d = new Date(now)
  d.setDate(d.getDate() - daysAgo)
  d.setHours(hour, minute, second, 0)
  return isoOf(d)
}

/** 生成「今天内」的时间：优先 now - hoursAgo，跨到昨天时按 fallbackRatio 落在今日 0 点与 now 之间 */
function recentToday(now: number, hoursAgo: number, fallbackRatio: number): string {
  const todayStart = new Date(now)
  todayStart.setHours(0, 0, 0, 0)
  const start = todayStart.getTime()
  let ts = now - Math.round(hoursAgo * HOUR)
  if (ts < start) {
    ts = start + Math.floor(Math.max(0, now - start) * fallbackRatio)
  }
  if (ts > now) ts = now
  return isoOf(new Date(ts))
}

function plusSeconds(iso: string, seconds: number): string {
  return isoOf(new Date(parseTime(iso) + seconds * 1000))
}

function addYearsIso(iso: string, years: number): string {
  const d = new Date(parseTime(iso))
  d.setFullYear(d.getFullYear() + years)
  return isoOf(d)
}

function compactDay(iso: string): string {
  return iso.slice(0, 10).replace(/-/g, '')
}

export function createSeedDb(inputNow: number = Date.now()): MockDb {
  const now = inputNow
  const createdAtBase = dayIso(now, -50)

  // ==================== 用户 / 角色 / 钱包 ====================

  const users: MockUser[] = [
    { id: '1', username: 'super', email: 'super@sportbet.local' },
    { id: '2', username: 'admin', email: 'admin@sportbet.local' },
    { id: '3', username: 'player', email: 'player@example.com' },
    { id: '4', username: 'xiaoming', email: 'xiaoming@example.com' },
    { id: '5', username: 'xiaohong', email: 'xiaohong@example.com' },
    { id: '6', username: 'tester', email: 'tester@example.com' }
  ].map((u, index) => {
    const created = dayIso(now, [-45, -42, -30, -20, -12, -5][index])
    return {
      id: u.id,
      username: u.username,
      email: u.email,
      password: '123456',
      status: 1,
      createdAt: created,
      updatedAt: created
    }
  })

  const roles: MockDb['roles'] = [
    {
      id: '1',
      roleName: '超级管理员',
      roleCode: 'super',
      description: '拥有系统全部权限，可修改系统参数、复核大额提现',
      createdAt: createdAtBase,
      updatedAt: createdAtBase
    },
    {
      id: '2',
      roleName: '管理员',
      roleCode: 'admin',
      description: '负责赛事配置、卡密管理、提现审核与人工调账',
      createdAt: createdAtBase,
      updatedAt: createdAtBase
    },
    {
      id: '3',
      roleName: '普通用户',
      roleCode: 'normal',
      description: '前台 H5 竞猜用户',
      createdAt: createdAtBase,
      updatedAt: createdAtBase
    }
  ]

  const userRoles: Record<string, string[]> = {
    '1': ['1'],
    '2': ['2'],
    '3': ['3'],
    '4': ['3'],
    '5': ['3'],
    '6': ['3']
  }

  function makeWallet(
    id: string,
    userId: string,
    available: number,
    totalRecharge: number,
    at: string
  ): MockWallet {
    return {
      id,
      userId,
      availableBalance: available,
      frozenBalance: 0,
      pendingWagerAmount: 0,
      totalRecharge,
      totalBet: 0,
      totalPayout: 0,
      lastCardRedeemAt: null,
      updatedAt: at
    }
  }

  const wallets: MockWallet[] = [
    makeWallet('201', '1', 0, 0, dayIso(now, -45)),
    makeWallet('202', '2', 0, 0, dayIso(now, -42)),
    makeWallet('203', '3', 0, 0, dayIso(now, -30)),
    makeWallet('204', '4', 4000000, 4000000, dayIso(now, -20)),
    makeWallet('205', '5', 2500000, 2500000, dayIso(now, -12)),
    makeWallet('206', '6', 0, 0, dayIso(now, -5))
  ]

  // ==================== 系统参数 ====================

  const feeMaxUpdatedAt = dayIso(now, -6)
  const configs: MockConfig[] = [
    {
      id: '1',
      configKey: 'rake_rate_bp',
      configValue: '500',
      description: '抽水比例（万分比，500 = 5%；可配范围 0–1000，默认 5%）',
      updatedBy: null,
      updatedAt: null
    },
    {
      id: '2',
      configKey: 'withdraw_daily_limit',
      configValue: '5000000',
      description: '单日提现上限（分，5000000 = 50,000 元）',
      updatedBy: null,
      updatedAt: null
    },
    {
      id: '3',
      configKey: 'withdraw_recheck_threshold',
      configValue: '1000000',
      description: '大额提现复核阈值（分，1000000 = 10,000 元，单笔 ≥ 该值需 super 复核）',
      updatedBy: null,
      updatedAt: null
    },
    {
      id: '4',
      configKey: 'pandascore_sync_interval_seconds',
      configValue: '60',
      description: 'PandaScore 定时同步间隔（秒，建议 60–300）',
      updatedBy: null,
      updatedAt: null
    },
    {
      id: '7',
      configKey: 'withdraw_fee_rate_bp',
      configValue: '100',
      description:
        '提现手续费率（万分比，100 = 1%；默认 1%，可配范围 0–1000；仅 super 可改并审计；费率为 0 时免手续费；提交申请时固化到提现单，最终审核通过进入待打款时从冻结金额内扣除）',
      updatedBy: null,
      updatedAt: null
    },
    {
      id: '8',
      configKey: 'withdraw_fee_min',
      configValue: '800',
      description:
        '提现单笔最低手续费（分，800 = 8 元；仅提现手续费率 > 0 时生效；用于覆盖链上转账成本；须 ≤ withdraw_fee_max；仅 super 可改并审计）',
      updatedBy: null,
      updatedAt: null
    },
    {
      id: '9',
      configKey: 'withdraw_fee_max',
      configValue: '5000',
      description:
        '提现单笔最高手续费（分，5000 = 50 元；仅提现手续费率 > 0 时生效；避免大额提现手续费过高；须 ≥ withdraw_fee_min；仅 super 可改并审计）',
      updatedBy: '1',
      updatedAt: feeMaxUpdatedAt
    },
    {
      id: '10',
      configKey: 'withdraw_crypto_networks',
      configValue: 'USDT-TRC20',
      description:
        '虚拟货币提现网络白名单（逗号分隔，格式 币种-网络；仅限低成本网络；V1 默认仅 USDT-TRC20，不开放 BTC / ERC20 等高费网络；仅 super 可改并审计）',
      updatedBy: null,
      updatedAt: null
    },
    {
      id: '11',
      configKey: 'card_purchase_url',
      configValue: 'https://shop.esportbet.example/card',
      description:
        '卡密购买地址（示例地址，请改为实际售卖渠道地址；H5 卡密充值弹窗展示「前往购买卡密」入口，留空则不展示；须为 http(s) 链接；仅 super 可改并审计）',
      updatedBy: null,
      updatedAt: null
    },
    {
      id: '12',
      configKey: 'usdt_rate_min',
      configValue: '6',
      description:
        'USDT 参考汇率异常警告下限（1 USDT 约合人民币，默认 6，可配范围 5–10，支持两位小数；管理端提现审核页参考汇率低于该值以红色加粗警告；须小于上限；仅 super 可改并审计）',
      updatedBy: null,
      updatedAt: null
    },
    {
      id: '13',
      configKey: 'usdt_rate_max',
      configValue: '8.5',
      description:
        'USDT 参考汇率异常警告上限（1 USDT 约合人民币，默认 8.5，可配范围 5–10，支持两位小数；管理端提现审核页参考汇率高于该值以红色加粗警告；须大于下限；仅 super 可改并审计）',
      updatedBy: null,
      updatedAt: null
    },
    {
      id: '14',
      configKey: 'usdt_rate_fallback',
      configValue: '6.8',
      description:
        'USDT 参考汇率兜底值（1 USDT 约合人民币，默认 6.8，可配范围 5–10，支持最多四位小数；实时行情获取失败且无上次成功汇率时作为兜底参考值，行情正常时不使用；仅 super 可改并审计）',
      updatedBy: null,
      updatedAt: null
    }
  ]

  // ==================== 项目配置与数据源映射 ====================

  const esportsTemplate =
    '{"BO1":[{"group":null,"options":["1:0","0:1"]}],"BO3":[{"group":null,"options":["2:0","2:1","1:2","0:2"]}],"BO5":[{"group":null,"options":["3:0","3:1","3:2","2:3","1:3","0:3"]}]}'

  const sports: MockDb['sports'] = [
    {
      id: '1',
      name: '英雄联盟',
      category: 'ESPORTS',
      allowDraw: 0,
      scoreTemplate: esportsTemplate,
      enabled: 1,
      sort: 1,
      createdAt: createdAtBase,
      updatedAt: createdAtBase
    },
    {
      id: '2',
      name: 'CS2',
      category: 'ESPORTS',
      allowDraw: 0,
      scoreTemplate: esportsTemplate,
      enabled: 1,
      sort: 3,
      createdAt: createdAtBase,
      updatedAt: createdAtBase
    },
    {
      id: '3',
      name: 'DOTA2',
      category: 'ESPORTS',
      allowDraw: 0,
      scoreTemplate: esportsTemplate,
      enabled: 1,
      sort: 4,
      createdAt: createdAtBase,
      updatedAt: createdAtBase
    },
    {
      id: '4',
      name: '无畏契约',
      category: 'ESPORTS',
      allowDraw: 0,
      scoreTemplate: esportsTemplate,
      enabled: 1,
      sort: 5,
      createdAt: createdAtBase,
      updatedAt: createdAtBase
    },
    {
      id: '5',
      name: '王者荣耀',
      category: 'ESPORTS',
      allowDraw: 0,
      scoreTemplate: esportsTemplate,
      enabled: 1,
      sort: 2,
      createdAt: createdAtBase,
      updatedAt: createdAtBase
    }
  ]

  /** 项目-数据源映射（本期仅五种电竞项目，统一映射 PandaScore videogame slug） */
  const sourceSeed: Array<[string, string, 'PANDASCORE', string]> = [
    ['1', '1', 'PANDASCORE', 'league-of-legends'],
    ['2', '2', 'PANDASCORE', 'cs-go'],
    ['3', '3', 'PANDASCORE', 'dota-2'],
    ['4', '4', 'PANDASCORE', 'valorant'],
    ['5', '5', 'PANDASCORE', 'king-of-glory']
  ]

  const sportSources: MockDb['sportSources'] = sourceSeed.map(
    ([id, sportId, dataSource, externalCode]) => ({
      id,
      sportId,
      sportName: sports.find((s) => s.id === sportId)?.name,
      dataSource,
      externalCode,
      enabled: 1,
      createdAt: createdAtBase,
      updatedAt: createdAtBase
    })
  )

  // ==================== 集合容器 ====================

  const db: MockDb = {
    version: MOCK_DB_VERSION,
    seedDay: isoOf(new Date(now)).slice(0, 10),
    seq: {
      user: 6,
      role: 3,
      wallet: 206,
      sport: 5,
      source: 5,
      match: 114,
      market: 10000,
      option: 20000,
      bet: 30000,
      tx: 40000,
      crypto: 2,
      withdrawal: 50006,
      batch: 60003,
      key: 70020,
      adjustment: 80001,
      synclog: 90005,
      auditlog: 95011,
      config: 10
    },
    tokenVersions: {},
    users,
    roles,
    userRoles,
    wallets,
    sports,
    sportSources,
    matches: [],
    bets: [],
    transactions: [],
    cryptoAccounts: [
      {
        id: '1',
        userId: '3',
        label: '主力钱包',
        cryptoCurrency: DEMO_CURRENCY,
        cryptoNetwork: DEMO_NETWORK,
        cryptoAddress: DEMO_ADDRESS,
        isDefault: true,
        createdAt: dayIso(now, -25),
        updatedAt: dayIso(now, -25)
      },
      {
        id: '2',
        userId: '3',
        label: '备用钱包',
        cryptoCurrency: DEMO_CURRENCY,
        cryptoNetwork: DEMO_NETWORK,
        cryptoAddress: DEMO_BACKUP_ADDRESS,
        isDefault: false,
        createdAt: dayIso(now, -18),
        updatedAt: dayIso(now, -18)
      }
    ],
    withdrawals: [],
    cardBatches: [],
    cardKeys: [],
    adjustments: [],
    syncLogs: [],
    auditLogs: [],
    configs
  }

  // ==================== 卡密批次与卡密 ====================

  const batch1Created = dayIso(now, -10)
  const batch2Created = dayIso(now, -9)
  const batch3Created = hourIso(now, -40)

  const cardBatches: MockCardBatch[] = [
    {
      id: '60001',
      batchNo: `B${compactDay(batch1Created)}-A1B2`,
      faceValue: 1000000,
      quantity: 5,
      remark: '演示批次：¥10000',
      createdBy: '1',
      createdAt: batch1Created
    },
    {
      id: '60002',
      batchNo: `B${compactDay(batch2Created)}-C3D4`,
      faceValue: 500000,
      quantity: 5,
      remark: '演示批次：¥5000',
      createdBy: '1',
      createdAt: batch2Created
    },
    {
      id: '60003',
      batchNo: `B${compactDay(batch3Created)}-E5F6`,
      faceValue: 50000,
      quantity: 10,
      remark: '演示批次：¥500（含可用演示卡密）',
      createdBy: '2',
      createdAt: batch3Created
    }
  ]

  function makeKey(
    id: string,
    batch: MockCardBatch,
    cardNo: string,
    patch: Partial<MockCardKey> = {}
  ): MockCardKey {
    return {
      id,
      batchId: batch.id,
      cardNo,
      faceValue: batch.faceValue,
      status: 'UNUSED',
      createdAt: batch.createdAt,
      expireAt: addYearsIso(batch.createdAt, 1),
      redeemedBy: null,
      redeemedAt: null,
      voidedBy: null,
      voidedAt: null,
      ...patch
    }
  }

  const cardKeys: MockCardKey[] = [
    makeKey('70001', cardBatches[0], 'SB-DEMO-10000-0001', {
      status: 'USED',
      redeemedBy: '3',
      redeemedAt: hourIso(now, -180)
    }),
    makeKey('70002', cardBatches[0], 'SB-DEMO-10000-0002', {
      status: 'USED',
      redeemedBy: '3',
      redeemedAt: hourIso(now, -110)
    }),
    makeKey('70003', cardBatches[0], 'SB-DEMO-10000-0003'),
    makeKey('70004', cardBatches[0], 'SB-DEMO-10000-0004'),
    makeKey('70005', cardBatches[0], 'SB-DEMO-10000-0005', {
      status: 'VOID',
      voidedBy: '1',
      voidedAt: hourIso(now, -24)
    }),
    makeKey('70006', cardBatches[1], 'SB-DEMO-5000-0001', {
      status: 'USED',
      redeemedBy: '3',
      redeemedAt: hourIso(now, -144)
    }),
    makeKey('70007', cardBatches[1], 'SB-DEMO-5000-0002'),
    makeKey('70008', cardBatches[1], 'SB-DEMO-5000-0003'),
    makeKey('70009', cardBatches[1], 'SB-DEMO-5000-0004', {
      status: 'EXPIRED',
      expireAt: hourIso(now, -24)
    }),
    makeKey('70010', cardBatches[1], 'SB-DEMO-5000-0005', {
      status: 'VOID',
      voidedBy: '1',
      voidedAt: hourIso(now, -30)
    }),
    makeKey('70011', cardBatches[2], 'SB-DEMO-0500-0001', {
      status: 'USED',
      redeemedBy: '3',
      redeemedAt: hourIso(now, -30)
    }),
    ...Array.from({ length: 9 }, (_, i) => {
      const suffix = String(i + 2).padStart(4, '0')
      return makeKey(String(70012 + i), cardBatches[2], `SB-DEMO-0500-${suffix}`)
    })
  ]

  db.cardBatches = cardBatches
  db.cardKeys = cardKeys

  // ==================== 赛事与盘口 ====================

  interface SeedMatchSpec {
    id: string
    sportId: string
    sportName: string
    name: string
    homeTeam: string
    awayTeam: string
    leagueName: string
    format: MatchFormat
    startTime: string
    status: MatchStatus
    createdAt: string
    updatedAt?: string
    homeScore?: number | null
    awayScore?: number | null
    winnerSide?: WinnerSide | null
    settleType?: 'AUTO' | 'MANUAL' | null
    settledBy?: string | null
    settledAt?: string | null
  }

  function seedMatch(spec: SeedMatchSpec): MockMatch {
    const sport = db.sports.find((s) => s.id === spec.sportId)
    const match: MockMatch = {
      id: spec.id,
      category: 'ESPORTS',
      sportId: spec.sportId,
      sportName: spec.sportName,
      name: spec.name,
      homeTeam: spec.homeTeam,
      awayTeam: spec.awayTeam,
      homeTeamLogo: null,
      awayTeamLogo: null,
      leagueName: spec.leagueName,
      format: spec.format,
      startTime: spec.startTime,
      status: spec.status,
      homeScore: spec.homeScore ?? null,
      awayScore: spec.awayScore ?? null,
      winnerSide: spec.winnerSide ?? null,
      dataSource: 'PANDASCORE',
      externalId: `ps-${spec.id}`,
      settleType: spec.settleType ?? null,
      settledBy: spec.settledBy ?? null,
      settledAt: spec.settledAt ?? null,
      abnormalReason: null,
      createdAt: spec.createdAt,
      updatedAt: spec.updatedAt ?? spec.createdAt,
      markets: []
    }
    match.markets = buildMatchMarkets(db, match, sport)
    db.matches.push(match)
    return match
  }

  /** 预置小盘口（每一小局仅胜负盘） */
  function seedSmallMarket(
    match: MockMatch,
    input: {
      gameNo: number
      type: SmallMarketType
      options: string[]
      status?: MarketStatus
      settledAt?: string | null
      winningOptionValue?: string
    }
  ): void {
    const status = input.status || 'OPEN'
    const market: Market = {
      id: nextId(db, 'market'),
      matchId: match.id,
      type: input.type,
      gameNo: input.gameNo,
      status,
      totalPool: 0,
      winningOptionId: null,
      settledAt: status === 'SETTLED' || status === 'VOID' ? (input.settledAt ?? null) : null,
      options: []
    }
    market.options = input.options.map((value, index) =>
      createOption(db, market.id, {
        optionValue: value,
        optionCode: null,
        groupName: null,
        sort: index + 1
      })
    )
    if (status === 'SETTLED') {
      const winning =
        market.options.find((option) => option.optionValue === input.winningOptionValue) ||
        market.options[0]
      market.winningOptionId = winning ? winning.id : null
      market.options.forEach((option) => {
        option.status = winning && option.id === winning.id ? 'WON' : 'LOST'
      })
    } else if (status === 'VOID') {
      market.options.forEach((option) => {
        option.status = 'VOID'
      })
    }
    match.markets.push(market)
  }

  /** 按局生成小盘口：每一小局仅一个胜负盘，默认选项为双方队名 */
  function seedGameSmallMarkets(
    match: MockMatch,
    gameNos: number[],
    options?: {
      status?: MarketStatus
      settledAt?: string | null
      /** 各局胜者（胜负盘命中项），缺省为主队 */
      gameWinners?: Record<number, string>
      /** 未进行局局号（强制流局） */
      voidGames?: number[]
    }
  ): void {
    const status = options?.status || 'OPEN'
    gameNos.forEach((gameNo) => {
      const isVoid = status === 'VOID' || (options?.voidGames || []).includes(gameNo)
      const marketStatus: MarketStatus = isVoid ? 'VOID' : status
      const winner = options?.gameWinners?.[gameNo] || match.homeTeam
      const common = {
        status: marketStatus,
        settledAt: marketStatus === 'SETTLED' || marketStatus === 'VOID' ? options?.settledAt : null
      }
      seedSmallMarket(match, {
        gameNo,
        type: 'GAME_WINNER',
        options: defaultSmallMarketOptions(match.homeTeam, match.awayTeam),
        winningOptionValue: winner,
        ...common
      })
    })
  }

  // 101-106：未开始（时间相对 now 顺延）
  const m101 = seedMatch({
    id: '101',
    sportId: '1',
    sportName: '英雄联盟',
    name: 'LPL 春季赛 · JDG vs BLG',
    homeTeam: 'JDG',
    awayTeam: 'BLG',
    leagueName: 'LPL',
    format: 'BO3',
    startTime: hourIso(now, 5),
    status: 'NOT_STARTED',
    createdAt: dayIso(now, -3)
  })
  // 小盘口（每一小局仅胜负盘）：每场按赛制补齐全部小局
  seedGameSmallMarkets(m101, [1, 2, 3])
  const m102 = seedMatch({
    id: '102',
    sportId: '2',
    sportName: 'CS2',
    name: 'IEM 卡托维兹 · NAVI vs FaZe',
    homeTeam: 'NAVI',
    awayTeam: 'FaZe',
    leagueName: 'IEM Katowice',
    format: 'BO3',
    startTime: hourIso(now, 9),
    status: 'NOT_STARTED',
    createdAt: dayIso(now, -3)
  })
  seedGameSmallMarkets(m102, [1, 2, 3])
  const m103 = seedMatch({
    id: '103',
    sportId: '3',
    sportName: 'DOTA2',
    name: 'ESL One · Team Spirit vs Gaimin Gladiators',
    homeTeam: 'Team Spirit',
    awayTeam: 'Gaimin Gladiators',
    leagueName: 'ESL One',
    format: 'BO3',
    startTime: hourIso(now, 26),
    status: 'NOT_STARTED',
    createdAt: dayIso(now, -4)
  })
  seedGameSmallMarkets(m103, [1, 2, 3])
  const m104 = seedMatch({
    id: '104',
    sportId: '4',
    sportName: '无畏契约',
    name: 'VCT CN · EDG vs FPX',
    homeTeam: 'EDG',
    awayTeam: 'FPX',
    leagueName: 'VCT CN',
    format: 'BO5',
    startTime: hourIso(now, 48),
    status: 'NOT_STARTED',
    createdAt: dayIso(now, -2)
  })
  // 小盘口演示（无畏契约 BO5 每局一个胜负盘小盘口；提前结束则未进行局结算时自动流局）
  seedGameSmallMarkets(m104, [1, 2, 3, 4, 5])
  const m105 = seedMatch({
    id: '105',
    sportId: '1',
    sportName: '英雄联盟',
    name: 'LCK 春季赛 · T1 vs Gen.G',
    homeTeam: 'T1',
    awayTeam: 'Gen.G',
    leagueName: 'LCK',
    format: 'BO3',
    startTime: hourIso(now, 36),
    status: 'NOT_STARTED',
    createdAt: dayIso(now, -2)
  })
  seedGameSmallMarkets(m105, [1, 2, 3])
  const m106 = seedMatch({
    id: '106',
    sportId: '2',
    sportName: 'CS2',
    name: 'BLAST Premier · Vitality vs MOUZ',
    homeTeam: 'Vitality',
    awayTeam: 'MOUZ',
    leagueName: 'BLAST Premier',
    format: 'BO3',
    startTime: hourIso(now, 72),
    status: 'NOT_STARTED',
    createdAt: dayIso(now, -1)
  })
  seedGameSmallMarkets(m106, [1, 2, 3])

  // 114：王者荣耀（未开始）
  const m114 = seedMatch({
    id: '114',
    sportId: '5',
    sportName: '王者荣耀',
    name: 'KPL 春季赛 · 成都AG超玩会 vs 北京WB',
    homeTeam: '成都AG超玩会',
    awayTeam: '北京WB',
    leagueName: 'KPL',
    format: 'BO3',
    startTime: hourIso(now, 18),
    status: 'NOT_STARTED',
    createdAt: dayIso(now, -1)
  })
  seedGameSmallMarkets(m114, [1, 2, 3])

  // 107：进行中（盘口已封盘）
  const m107 = seedMatch({
    id: '107',
    sportId: '3',
    sportName: 'DOTA2',
    name: 'DreamLeague · OG vs Tundra',
    homeTeam: 'OG',
    awayTeam: 'Tundra',
    leagueName: 'DreamLeague',
    format: 'BO3',
    startTime: hourIso(now, -2),
    status: 'ONGOING',
    createdAt: dayIso(now, -2),
    updatedAt: hourIso(now, -2)
  })
  m107.markets.forEach((market) => {
    market.status = 'CLOSED'
  })
  seedGameSmallMarkets(m107, [1, 2, 3], { status: 'CLOSED' })

  // 108：已结束待结算（盘口已封盘，有 5 张待结算注单）
  const m108 = seedMatch({
    id: '108',
    sportId: '2',
    sportName: 'CS2',
    name: 'IEM 卡托维兹 · Astralis vs Heroic',
    homeTeam: 'Astralis',
    awayTeam: 'Heroic',
    leagueName: 'IEM Katowice',
    format: 'BO3',
    startTime: hourIso(now, -6),
    status: 'FINISHED',
    createdAt: dayIso(now, -5),
    updatedAt: hourIso(now, -3),
    homeScore: 1,
    awayScore: 2,
    winnerSide: 'TEAM2'
  })
  m108.markets.forEach((market) => {
    market.status = 'CLOSED'
  })
  seedGameSmallMarkets(m108, [1, 2, 3], { status: 'CLOSED' })

  // 109-112：已结算（胜负盘 + 比分盘 + 小盘口：2:0 / 0:2 结束的第 3 局自动流局）
  const m109 = seedMatch({
    id: '109',
    sportId: '1',
    sportName: '英雄联盟',
    name: 'LPL 春季赛 · TES vs EDG',
    homeTeam: 'TES',
    awayTeam: 'EDG',
    leagueName: 'LPL',
    format: 'BO3',
    startTime: hourIso(now, -168),
    status: 'SETTLED',
    createdAt: dayIso(now, -9),
    updatedAt: hourIso(now, -156),
    homeScore: 2,
    awayScore: 0,
    winnerSide: 'TEAM1',
    settleType: 'AUTO',
    settledAt: hourIso(now, -156)
  })
  seedGameSmallMarkets(m109, [1, 2, 3], {
    status: 'SETTLED',
    settledAt: hourIso(now, -156),
    gameWinners: { 1: 'TES', 2: 'TES' },
    voidGames: [3]
  })
  const m110 = seedMatch({
    id: '110',
    sportId: '2',
    sportName: 'CS2',
    name: 'IEM 达拉斯 · Vitality vs G2',
    homeTeam: 'Vitality',
    awayTeam: 'G2',
    leagueName: 'IEM Dallas',
    format: 'BO3',
    startTime: hourIso(now, -132),
    status: 'SETTLED',
    createdAt: dayIso(now, -8),
    updatedAt: hourIso(now, -120),
    homeScore: 0,
    awayScore: 2,
    winnerSide: 'TEAM2',
    settleType: 'AUTO',
    settledAt: hourIso(now, -120)
  })
  seedGameSmallMarkets(m110, [1, 2, 3], {
    status: 'SETTLED',
    settledAt: hourIso(now, -120),
    gameWinners: { 1: 'G2', 2: 'G2' },
    voidGames: [3]
  })
  const m111 = seedMatch({
    id: '111',
    sportId: '3',
    sportName: 'DOTA2',
    name: 'ESL One · Team Spirit vs Team Liquid',
    homeTeam: 'Team Spirit',
    awayTeam: 'Team Liquid',
    leagueName: 'ESL One',
    format: 'BO3',
    startTime: hourIso(now, -96),
    status: 'SETTLED',
    createdAt: dayIso(now, -7),
    updatedAt: hourIso(now, -84),
    homeScore: 2,
    awayScore: 0,
    winnerSide: 'TEAM1',
    settleType: 'AUTO',
    settledAt: hourIso(now, -84)
  })
  seedGameSmallMarkets(m111, [1, 2, 3], {
    status: 'SETTLED',
    settledAt: hourIso(now, -84),
    gameWinners: { 1: 'Team Spirit', 2: 'Team Spirit' },
    voidGames: [3]
  })
  const m112 = seedMatch({
    id: '112',
    sportId: '4',
    sportName: '无畏契约',
    name: 'VCT 大师赛 · EDG vs PRX',
    homeTeam: 'EDG',
    awayTeam: 'PRX',
    leagueName: 'VCT Masters',
    format: 'BO3',
    startTime: hourIso(now, -48),
    status: 'SETTLED',
    createdAt: dayIso(now, -5),
    updatedAt: hourIso(now, -36),
    homeScore: 2,
    awayScore: 0,
    winnerSide: 'TEAM1',
    settleType: 'AUTO',
    settledAt: hourIso(now, -36)
  })
  seedGameSmallMarkets(m112, [1, 2, 3], {
    status: 'SETTLED',
    settledAt: hourIso(now, -36),
    gameWinners: { 1: 'EDG', 2: 'EDG' },
    voidGames: [3]
  })

  // 113：已取消（盘口流局、全额退款）
  const m113Match = seedMatch({
    id: '113',
    sportId: '1',
    sportName: '英雄联盟',
    name: 'LPL 春季赛 · RNG vs WBG',
    homeTeam: 'RNG',
    awayTeam: 'WBG',
    leagueName: 'LPL',
    format: 'BO3',
    startTime: hourIso(now, -24),
    status: 'CANCELED',
    createdAt: dayIso(now, -4),
    updatedAt: hourIso(now, -20),
    settleType: 'MANUAL',
    settledBy: '2',
    settledAt: hourIso(now, -20)
  })
  seedGameSmallMarkets(m113Match, [1, 2, 3], {
    status: 'VOID',
    settledAt: hourIso(now, -20)
  })

  // ==================== 业务事件重放辅助 ====================

  const findMatch = (id: string): MockMatch => {
    const match = db.matches.find((m) => m.id === id)
    if (!match) throw new Error(`mock seed: 赛事 ${id} 不存在`)
    return match
  }

  /** 卡密兑换（修改卡密状态 + 钱包入账 + 写入 CARD_RECHARGE 流水） */
  function redeemSeedKey(keyId: string, userId: string, at: string): void {
    const key = db.cardKeys.find((k) => k.id === keyId)
    if (!key) throw new Error(`mock seed: 卡密 ${keyId} 不存在`)
    key.status = 'USED'
    key.redeemedBy = userId
    key.redeemedAt = at
    const wallet = getWallet(db, userId)
    wallet.totalRecharge += key.faceValue
    wallet.pendingWagerAmount += key.faceValue
    wallet.lastCardRedeemAt = at
    pushTx(db, wallet, {
      type: 'CARD_RECHARGE',
      changeAmount: key.faceValue,
      bizId: key.id,
      remark: `卡密充值：${key.cardNo}`,
      createdAt: at
    })
  }

  /** 下注（写入注单、累加奖池；仅主演示玩家 player 写 BET_PLACE 流水） */
  function placeSeedBet(input: {
    userId: string
    matchId: string
    marketType: MarketType
    optionValue: string
    amount: number
    createdAt: string
  }): MockBet {
    const match = findMatch(input.matchId)
    const market = match.markets.find((m) => m.type === input.marketType)
    const option = market?.options.find((o) => o.optionValue === input.optionValue)
    if (!market || !option) {
      throw new Error(`mock seed: 赛事 ${input.matchId} 缺少盘口或选项 ${input.optionValue}`)
    }
    const rakeRateBp = getConfigInt(db, 'rake_rate_bp', 500)
    const rakeAmount = Math.ceil((input.amount * rakeRateBp) / 10000)
    const netAmount = input.amount - rakeAmount
    const bet: MockBet = {
      id: nextId(db, 'bet'),
      userId: input.userId,
      matchId: input.matchId,
      marketId: market.id,
      marketType: input.marketType,
      optionId: option.id,
      stakeAmount: input.amount,
      rakeRateBp,
      rakeAmount,
      netAmount,
      status: 'PENDING',
      payoutAmount: 0,
      createdAt: input.createdAt,
      settledAt: null
    }
    db.bets.push(bet)
    market.totalPool += netAmount
    option.poolAmount += netAmount
    const wallet = getWallet(db, input.userId)
    wallet.totalBet += input.amount
    if (input.userId === '3') {
      pushTx(db, wallet, {
        type: 'BET_PLACE',
        changeAmount: -input.amount,
        bizId: bet.id,
        remark: `下注：${match.name} - ${option.optionValue}`,
        createdAt: input.createdAt
      })
    } else {
      wallet.availableBalance -= input.amount
      wallet.updatedAt = input.createdAt
    }
    return bet
  }

  /** 结算整场赛事（按盘口类型指定命中选项文本） */
  function settleSeedMatch(
    matchId: string,
    settledAt: string,
    choices: Array<{ type: MarketType; optionValue?: string | null }>
  ): void {
    const match = findMatch(matchId)
    match.markets.forEach((market) => {
      // 预置已定局 / 流局的小盘口不再参与重放结算
      if (market.status === 'SETTLED' || market.status === 'VOID') return
      const choice = choices.find((c) => c.type === market.type)
      const option =
        choice?.optionValue != null
          ? market.options.find((o) => o.optionValue === choice.optionValue)
          : undefined
      settleMarketPayout(db, match, market, option?.id ?? null, settledAt)
    })
  }

  function makeWithdrawal(
    input: Partial<MockWithdrawal> & {
      id: string
      userId: string
      amount: number
      status: WithdrawalStatus
      feeRateBp: number
      feeAmount: number
      createdAt: string
    }
  ): MockWithdrawal {
    return {
      cryptoCurrency: DEMO_CURRENCY,
      cryptoNetwork: DEMO_NETWORK,
      cryptoAddress: DEMO_ADDRESS,
      remark: null,
      feeChargedAt: null,
      auditedBy: null,
      auditedAt: null,
      recheckBy: null,
      recheckAt: null,
      paidBy: null,
      paidAt: null,
      rejectReason: null,
      auditRemark: null,
      updatedAt: input.createdAt,
      ...input
    }
  }

  function freezeWithdrawal(wd: MockWithdrawal, at: string, remark = '提现申请冻结'): void {
    const wallet = getWallet(db, wd.userId)
    pushTx(db, wallet, {
      type: 'WITHDRAW_FREEZE',
      changeAmount: -wd.amount,
      frozenChange: wd.amount,
      bizId: wd.id,
      remark,
      createdAt: at
    })
  }

  // ==================== 账本时间线（相对 now 的小时数） ====================

  // 109：TES 2:0 EDG（玩家 TES、小明/小红 EDG）
  redeemSeedKey('70001', '3', hourIso(now, -180)) // +1,000,000 分
  placeSeedBet({
    userId: '3',
    matchId: '109',
    marketType: 'WINNER',
    optionValue: 'TES',
    amount: 600000,
    createdAt: hourIso(now, -170)
  })
  placeSeedBet({
    userId: '4',
    matchId: '109',
    marketType: 'WINNER',
    optionValue: 'EDG',
    amount: 200000,
    createdAt: hourIso(now, -166)
  })
  placeSeedBet({
    userId: '5',
    matchId: '109',
    marketType: 'WINNER',
    optionValue: 'EDG',
    amount: 400000,
    createdAt: hourIso(now, -160)
  })
  settleSeedMatch('109', hourIso(now, -156), [
    { type: 'WINNER', optionValue: 'TES' },
    { type: 'SCORE', optionValue: '2:0' }
  ])

  // 110：Vitality 0:2 G2（玩家/小红 Vitality、小明 G2 → 小明中奖）
  redeemSeedKey('70006', '3', hourIso(now, -144)) // +500,000 分
  placeSeedBet({
    userId: '3',
    matchId: '110',
    marketType: 'WINNER',
    optionValue: 'Vitality',
    amount: 500000,
    createdAt: hourIso(now, -140)
  })
  placeSeedBet({
    userId: '4',
    matchId: '110',
    marketType: 'WINNER',
    optionValue: 'G2',
    amount: 500000,
    createdAt: hourIso(now, -135)
  })
  placeSeedBet({
    userId: '5',
    matchId: '110',
    marketType: 'WINNER',
    optionValue: 'Vitality',
    amount: 200000,
    createdAt: hourIso(now, -130)
  })
  settleSeedMatch('110', hourIso(now, -120), [
    { type: 'WINNER', optionValue: 'G2' },
    { type: 'SCORE', optionValue: '0:2' }
  ])

  // 111：Team Spirit 2:0 Team Liquid（比分盘：玩家 2:0 中奖）
  redeemSeedKey('70002', '3', hourIso(now, -110)) // +1,000,000 分
  placeSeedBet({
    userId: '3',
    matchId: '111',
    marketType: 'SCORE',
    optionValue: '2:0',
    amount: 400000,
    createdAt: hourIso(now, -108)
  })
  placeSeedBet({
    userId: '4',
    matchId: '111',
    marketType: 'SCORE',
    optionValue: '2:1',
    amount: 300000,
    createdAt: hourIso(now, -105)
  })
  placeSeedBet({
    userId: '5',
    matchId: '111',
    marketType: 'SCORE',
    optionValue: '1:2',
    amount: 200000,
    createdAt: hourIso(now, -100)
  })
  settleSeedMatch('111', hourIso(now, -84), [
    { type: 'WINNER', optionValue: 'Team Spirit' },
    { type: 'SCORE', optionValue: '2:0' }
  ])

  // 提现 50001：已打款（-72h 申请 → -71h 审核扣费 → -69h 打款）
  const w1At = hourIso(now, -72)
  const w1AuditAt = hourIso(now, -71)
  const w1PaidAt = hourIso(now, -69)
  const w1 = makeWithdrawal({
    id: '50001',
    userId: '3',
    amount: 200000,
    status: 'PAID',
    feeRateBp: 100,
    feeAmount: 2000,
    feeChargedAt: w1AuditAt,
    remark: '演示提现（已打款）',
    auditedBy: '2',
    auditedAt: w1AuditAt,
    paidBy: '2',
    paidAt: w1PaidAt,
    createdAt: w1At,
    updatedAt: w1PaidAt
  })
  db.withdrawals.push(w1)
  freezeWithdrawal(w1, w1At)
  {
    const wallet = getWallet(db, '3')
    pushTx(db, wallet, {
      type: 'WITHDRAW_FEE',
      changeAmount: 0,
      frozenChange: -w1.feeAmount,
      bizId: w1.id,
      remark: '提现手续费',
      createdAt: w1AuditAt
    })
    pushTx(db, wallet, {
      type: 'WITHDRAW_PAY',
      changeAmount: 0,
      frozenChange: -(w1.amount - w1.feeAmount),
      bizId: w1.id,
      remark: '提现打款',
      createdAt: w1PaidAt
    })
  }

  // 提现 50002：已拒绝（-66h 申请 → -64h 拒绝并全额解冻）
  const w5At = hourIso(now, -66)
  const w5AuditAt = hourIso(now, -64)
  const w5 = makeWithdrawal({
    id: '50002',
    userId: '3',
    amount: 30000,
    status: 'REJECTED',
    feeRateBp: 100,
    feeAmount: 800,
    remark: '演示提现（被拒绝）',
    auditedBy: '2',
    auditedAt: w5AuditAt,
    rejectReason: '收款地址与账号信息不一致（演示）',
    createdAt: w5At,
    updatedAt: w5AuditAt
  })
  db.withdrawals.push(w5)
  freezeWithdrawal(w5, w5At)
  {
    const wallet = getWallet(db, '3')
    pushTx(db, wallet, {
      type: 'WITHDRAW_UNFREEZE',
      changeAmount: w5.amount,
      frozenChange: -w5.amount,
      bizId: w5.id,
      remark: '提现拒绝解冻',
      createdAt: w5AuditAt
    })
  }

  // 112：EDG 2:0 PRX（玩家 PRX、小明/小红 EDG → 小明/小红中奖）
  placeSeedBet({
    userId: '3',
    matchId: '112',
    marketType: 'WINNER',
    optionValue: 'PRX',
    amount: 200000,
    createdAt: hourIso(now, -60)
  })
  placeSeedBet({
    userId: '4',
    matchId: '112',
    marketType: 'WINNER',
    optionValue: 'EDG',
    amount: 300000,
    createdAt: hourIso(now, -55)
  })
  placeSeedBet({
    userId: '5',
    matchId: '112',
    marketType: 'WINNER',
    optionValue: 'EDG',
    amount: 100000,
    createdAt: hourIso(now, -50)
  })
  settleSeedMatch('112', hourIso(now, -36), [
    { type: 'WINNER', optionValue: 'EDG' },
    { type: 'SCORE', optionValue: '2:0' }
  ])

  // 113：RNG vs WBG 取消（玩家 RNG 120,000 → 流局全额退款）
  placeSeedBet({
    userId: '3',
    matchId: '113',
    marketType: 'WINNER',
    optionValue: 'RNG',
    amount: 120000,
    createdAt: hourIso(now, -34)
  })
  redeemSeedKey('70011', '3', hourIso(now, -30)) // +50,000 分
  {
    const cancelAt = hourIso(now, -20)
    const m113 = findMatch('113')
    m113.markets.forEach((market) => {
      settleMarketPayout(db, m113, market, null, cancelAt)
    })
  }

  // 未结算赛事的待结算注单（101 / 102 / 103 / 108）
  placeSeedBet({
    userId: '4',
    matchId: '101',
    marketType: 'WINNER',
    optionValue: 'JDG',
    amount: 50000,
    createdAt: hourIso(now, -12)
  })
  placeSeedBet({
    userId: '4',
    matchId: '108',
    marketType: 'WINNER',
    optionValue: 'Astralis',
    amount: 100000,
    createdAt: hourIso(now, -11)
  })
  const m108At = hourIso(now, -10.5)
  placeSeedBet({
    userId: '4',
    matchId: '108',
    marketType: 'SCORE',
    optionValue: '2:1',
    amount: 30000,
    createdAt: m108At
  })
  placeSeedBet({
    userId: '3',
    matchId: '108',
    marketType: 'WINNER',
    optionValue: 'Astralis',
    amount: 80000,
    createdAt: hourIso(now, -10)
  })
  placeSeedBet({
    userId: '5',
    matchId: '108',
    marketType: 'WINNER',
    optionValue: 'Heroic',
    amount: 50000,
    createdAt: hourIso(now, -9)
  })
  placeSeedBet({
    userId: '5',
    matchId: '108',
    marketType: 'SCORE',
    optionValue: '1:2',
    amount: 20000,
    createdAt: hourIso(now, -8.5)
  })
  placeSeedBet({
    userId: '5',
    matchId: '101',
    marketType: 'SCORE',
    optionValue: '2:1',
    amount: 20000,
    createdAt: hourIso(now, -6)
  })
  placeSeedBet({
    userId: '4',
    matchId: '102',
    marketType: 'WINNER',
    optionValue: 'FaZe',
    amount: 30000,
    createdAt: hourIso(now, -4)
  })
  placeSeedBet({
    userId: '5',
    matchId: '103',
    marketType: 'WINNER',
    optionValue: 'Team Spirit',
    amount: 40000,
    createdAt: hourIso(now, -3.5)
  })

  // ==================== 今日提现（保证 createdAt 落在今天） ====================

  // 50003：待打款（审核通过，已扣手续费 1,500）
  const w4CreatedAt = recentToday(now, 3, 0.25)
  const w4AuditAt = recentToday(now, 2.5, 0.35)
  const w4 = makeWithdrawal({
    id: '50003',
    userId: '3',
    amount: 150000,
    status: 'WAITING_PAY',
    feeRateBp: 100,
    feeAmount: 1500,
    feeChargedAt: w4AuditAt,
    remark: '演示提现（待打款）',
    auditedBy: '2',
    auditedAt: w4AuditAt,
    createdAt: w4CreatedAt,
    updatedAt: w4AuditAt
  })
  db.withdrawals.push(w4)
  freezeWithdrawal(w4, w4CreatedAt)
  {
    const wallet = getWallet(db, '3')
    pushTx(db, wallet, {
      type: 'WITHDRAW_FEE',
      changeAmount: 0,
      frozenChange: -w4.feeAmount,
      bizId: w4.id,
      remark: '提现手续费',
      createdAt: w4AuditAt
    })
  }

  // 50004：待审核（小额 10,000）
  const w2CreatedAt = recentToday(now, 2, 0.5)
  const w2 = makeWithdrawal({
    id: '50004',
    userId: '3',
    amount: 10000,
    status: 'PENDING',
    feeRateBp: 100,
    feeAmount: 800,
    remark: '小额提现（待审核）',
    createdAt: w2CreatedAt
  })
  db.withdrawals.push(w2)
  freezeWithdrawal(w2, w2CreatedAt)

  // 50005：待超级管理员复核（大额 1,000,000，不扣费）
  const w3CreatedAt = recentToday(now, 1, 0.65)
  const w3AuditAt = recentToday(now, 0.85, 0.75)
  const w3 = makeWithdrawal({
    id: '50005',
    userId: '3',
    amount: 1000000,
    status: 'RECHECK',
    feeRateBp: 100,
    feeAmount: 5000,
    remark: '大额提现（需超级管理员复核）',
    auditedBy: '2',
    auditedAt: w3AuditAt,
    createdAt: w3CreatedAt,
    updatedAt: w3AuditAt
  })
  db.withdrawals.push(w3)
  freezeWithdrawal(w3, w3CreatedAt)

  // 50006：小明待审核（冻结 50,000）
  const w6CreatedAt = recentToday(now, 0.5, 0.85)
  const w6 = makeWithdrawal({
    id: '50006',
    userId: '4',
    amount: 50000,
    status: 'PENDING',
    feeRateBp: 100,
    feeAmount: 800,
    remark: '小明提现',
    createdAt: w6CreatedAt
  })
  db.withdrawals.push(w6)
  freezeWithdrawal(w6, w6CreatedAt)

  // ==================== 人工调账（tester +50,000） ====================

  {
    const adjustAt = hourIso(now, -20)
    const wallet = getWallet(db, '6')
    const tx = pushTx(db, wallet, {
      type: 'ADJUST',
      changeAmount: 50000,
      bizId: '80001',
      remark: '人工调账：活动奖励补发（演示）',
      createdAt: adjustAt
    })
    db.adjustments.push({
      id: '80001',
      userId: '6',
      direction: 'INCREASE',
      amount: 50000,
      reason: '活动奖励补发（演示）',
      operatorId: '1',
      transactionId: tx.id,
      createdAt: adjustAt
    })
  }

  // ==================== 数据源同步日志 ====================

  function seedSync(
    id: string,
    source: SyncSource,
    triggerType: SyncTriggerType,
    triggerBy: string | null,
    startedAt: string,
    result: SyncResult,
    createdMatches: number,
    updatedMatches: number,
    errorMessage: string | null = null
  ): MockSyncLog {
    const log: MockSyncLog = {
      id,
      source,
      triggerType,
      triggerBy,
      startedAt,
      finishedAt: plusSeconds(startedAt, result === 'FAILED' ? 2 : 6),
      result,
      createdMatches,
      updatedMatches,
      errorMessage
    }
    db.syncLogs.push(log)
    return log
  }

  seedSync('90001', 'PANDASCORE', 'SCHEDULED', null, dayAt(now, 1, 9, 0, 0), 'SUCCESS', 2, 5)
  seedSync('90002', 'PANDASCORE', 'SCHEDULED', null, dayAt(now, 1, 15, 0, 0), 'SUCCESS', 0, 3)
  seedSync('90003', 'PANDASCORE', 'SCHEDULED', null, dayAt(now, 2, 9, 0, 0), 'SUCCESS', 0, 0)
  seedSync('90004', 'PANDASCORE', 'MANUAL', '2', hourIso(now, -8), 'SUCCESS', 1, 2)
  seedSync(
    '90005',
    'PANDASCORE',
    'SCHEDULED',
    null,
    hourIso(now, -2),
    'FAILED',
    0,
    0,
    'PandaScore 接口限流（演示数据）'
  )

  // ==================== 审计日志 ====================

  function seedAudit(
    id: string,
    operatorId: string,
    action: string,
    targetType: string,
    targetId: string | null,
    detail: string,
    createdAt: string
  ): MockAuditLog {
    const log: MockAuditLog = {
      id,
      operatorId,
      action,
      targetType,
      targetId,
      detail,
      createdAt
    }
    db.auditLogs.push(log)
    return log
  }

  seedAudit(
    '95001',
    '1',
    'UPDATE_CONFIG',
    'SYSTEM_CONFIG',
    '9',
    '修改参数 withdraw_fee_max：3000 → 5000',
    feeMaxUpdatedAt
  )
  seedAudit(
    '95002',
    '2',
    'APPROVE_WITHDRAWAL',
    'WITHDRAWAL',
    '50001',
    '审核通过提现单，金额 200000 分（¥2000.00），进入待打款',
    w1AuditAt
  )
  seedAudit(
    '95003',
    '2',
    'MARK_WITHDRAW_PAID',
    'WITHDRAWAL',
    '50001',
    '标记提现单已打款，实付 198000 分（已扣手续费 2000 分）',
    w1PaidAt
  )
  seedAudit(
    '95004',
    '2',
    'REJECT_WITHDRAWAL',
    'WITHDRAWAL',
    '50002',
    '拒绝提现单，原因：收款地址与账号信息不一致（演示）',
    w5AuditAt
  )
  seedAudit(
    '95005',
    '2',
    'CREATE_CARD_BATCH',
    'CARD_BATCH',
    '60003',
    `创建卡密批次 ${cardBatches[2].batchNo}，面额 50000 分 × 10 张`,
    batch3Created
  )
  seedAudit(
    '95006',
    '1',
    'VOID_CARD_KEY',
    'CARD_KEY',
    '70010',
    '作废卡密 SB-DEMO-5000-0005',
    hourIso(now, -30)
  )
  seedAudit(
    '95007',
    '1',
    'VOID_CARD_KEY',
    'CARD_KEY',
    '70005',
    '作废卡密 SB-DEMO-10000-0005',
    hourIso(now, -24)
  )
  seedAudit(
    '95008',
    '1',
    'ADJUST_BALANCE',
    'WALLET',
    '6',
    '人工调账 INCREASE 50000 分：活动奖励补发（演示）',
    hourIso(now, -20)
  )
  seedAudit(
    '95009',
    '2',
    'CANCEL_MATCH',
    'MATCH',
    '113',
    '取消赛事 LPL 春季赛 · RNG vs WBG，全场盘口流局退款',
    hourIso(now, -20)
  )
  seedAudit(
    '95010',
    '2',
    'APPROVE_WITHDRAWAL',
    'WITHDRAWAL',
    '50003',
    '审核通过提现单，金额 150000 分（¥1500.00），进入待打款',
    w4AuditAt
  )
  seedAudit(
    '95011',
    '2',
    'APPROVE_WITHDRAWAL',
    'WITHDRAWAL',
    '50005',
    '审核通过提现单，金额 1000000 分（¥10000.00），转超级管理员复核',
    w3AuditAt
  )

  // 让集合按时间自然排序（不影响业务语义）
  db.bets.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || Number(a.id) - Number(b.id))
  db.transactions.sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || Number(a.id) - Number(b.id)
  )
  db.auditLogs.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || Number(a.id) - Number(b.id))

  return db
}
