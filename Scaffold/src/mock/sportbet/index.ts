/**
 * SportBet 前端 Mock 数据层：axios 适配器
 *
 * 在 VITE_USE_MOCK === 'true' 时挂载到 utils/http 的 axios 实例：
 * - 命中 mockRoutes 的请求在本地完成处理（返回 HTTP 200 + 业务 envelope）
 * - 未命中的请求回退到 axios 默认 adapter（走真实网络）
 * - 每次请求在数据副本上执行，失败时回滚（不污染已持久化的状态）
 */
import axios, {
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig
} from 'axios'
import { MOCK_DELAY_MS, MockError, type MockContext, type MockEnvelope } from './core'
import { loadMockDb, saveMockDb } from './state'
import { mockRoutes } from './routes'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function resolvePathname(url: string): string {
  let path = url || ''
  const absolute = /^https?:\/\/[^/]+(\/[^?#]*)?/.exec(path)
  if (absolute) {
    path = absolute[1] || '/'
  } else {
    const queryIndex = path.indexOf('?')
    if (queryIndex >= 0) path = path.slice(0, queryIndex)
  }
  return path || '/'
}

function decodePart(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function collectParams(config: InternalAxiosRequestConfig): Record<string, string> {
  const params: Record<string, string> = {}
  const url = config.url || ''
  const queryIndex = url.indexOf('?')
  if (queryIndex >= 0) {
    url
      .slice(queryIndex + 1)
      .split('&')
      .forEach((pair) => {
        if (!pair) return
        const eq = pair.indexOf('=')
        const rawKey = eq >= 0 ? pair.slice(0, eq) : pair
        const rawValue = eq >= 0 ? pair.slice(eq + 1) : ''
        const key = decodePart(rawKey.replace(/\+/g, ' '))
        if (key) params[key] = decodePart(rawValue.replace(/\+/g, ' '))
      })
  }
  const rawParams = config.params as Record<string, unknown> | undefined
  if (rawParams && typeof rawParams === 'object') {
    Object.keys(rawParams).forEach((key) => {
      const value = rawParams[key]
      if (value === undefined || value === null || value === '') return
      if (Array.isArray(value)) {
        if (value.length > 0) params[key] = value.map((item) => String(item)).join(',')
      } else {
        params[key] = String(value)
      }
    })
  }
  return params
}

function parseBody(data: unknown): unknown {
  if (data == null || data === '') return null
  if (typeof data === 'string') {
    try {
      return JSON.parse(data)
    } catch {
      return data
    }
  }
  return data
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function buildResponse(
  config: InternalAxiosRequestConfig,
  envelope: MockEnvelope
): Promise<AxiosResponse> {
  // 深拷贝后再返回，避免响应对象与内部状态共享引用
  const data = clone(envelope)
  if (MOCK_DELAY_MS > 0) await delay(MOCK_DELAY_MS)
  return {
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
    request: null
  } as AxiosResponse
}

export const mockAdapter: AxiosAdapter = async (config) => {
  const method = (config.method || 'get').toUpperCase()
  const pathname = resolvePathname(config.url || '')
  const matched = mockRoutes.find(
    (route) => route.method === method && route.pattern.test(pathname)
  )
  if (!matched) {
    return axios.getAdapter(axios.defaults.adapter)(config)
  }

  const match = matched.pattern.exec(pathname)
  const pathParams = (match ? match.slice(1) : []).map((part) => decodePart(part || ''))
  const db = clone(loadMockDb())
  const ctx: MockContext = {
    config,
    method,
    pathname,
    params: collectParams(config),
    body: parseBody(config.data),
    pathParams,
    db,
    user: null
  }

  try {
    const envelope = (await matched.handler(ctx)) as MockEnvelope
    if (method !== 'GET') saveMockDb(db)
    return await buildResponse(config, envelope)
  } catch (error) {
    const message =
      error instanceof MockError
        ? error.message
        : `Mock 服务处理异常：${error instanceof Error ? error.message : String(error)}`
    const code = error instanceof MockError ? error.code : 500
    return buildResponse(config, { code, message, data: null })
  }
}
