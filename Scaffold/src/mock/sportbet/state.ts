/**
 * SportBet 前端 Mock 数据层：状态持久化
 *
 * - 数据保存在 localStorage（key 见 MOCK_DB_KEY），刷新页面后状态不丢失
 * - 版本不一致或跨天时自动重置为新的种子数据
 * - 同一天内停留过久时，把种子中「未开始」赛事的开赛时间顺延到未来
 */
import {
  MOCK_DB_KEY,
  MOCK_DB_VERSION,
  addHoursIso,
  isoOf,
  parseTime,
  todayStr,
  type MockDb
} from './core'
import { createSeedDb } from './seed'

/** 种子未开始赛事（101–106）的开赛时间顺延偏移（小时） */
const ROLLING_START_HOURS: Record<string, number> = {
  '101': 5,
  '102': 9,
  '103': 26,
  '104': 48,
  '105': 36,
  '106': 72
}

let cachedDb: MockDb | null = null

function readStorage(): MockDb | null {
  try {
    const raw = localStorage.getItem(MOCK_DB_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as MockDb
    if (!parsed || parsed.version !== MOCK_DB_VERSION) return null
    return parsed
  } catch {
    return null
  }
}

function writeStorage(db: MockDb): void {
  try {
    localStorage.setItem(MOCK_DB_KEY, JSON.stringify(db))
  } catch {
    // localStorage 不可用（隐私模式 / 配额不足）时退化为纯内存
  }
}

/** 加载 Mock 数据（localStorage 优先，版本不一致或跨天时重置为种子数据） */
export function loadMockDb(): MockDb {
  if (cachedDb) return cachedDb
  const today = todayStr()
  let db = readStorage()
  if (!db || db.seedDay !== today) {
    db = createSeedDb(Date.now())
    writeStorage(db)
  } else {
    const now = Date.now()
    let changed = false
    db.matches.forEach((match) => {
      const offset = ROLLING_START_HOURS[match.id]
      if (offset != null && match.status === 'NOT_STARTED' && parseTime(match.startTime) <= now) {
        const base = isoOf(new Date(now))
        match.startTime = addHoursIso(base, offset)
        match.updatedAt = base
        changed = true
      }
    })
    if (changed) writeStorage(db)
  }
  cachedDb = db
  return db
}

export function saveMockDb(db: MockDb): void {
  cachedDb = db
  writeStorage(db)
}

/** 手动重置 Mock 数据（清除持久化并重新生成种子数据） */
export function resetMockDb(): MockDb {
  try {
    localStorage.removeItem(MOCK_DB_KEY)
  } catch {
    // ignore
  }
  const db = createSeedDb(Date.now())
  saveMockDb(db)
  return db
}
