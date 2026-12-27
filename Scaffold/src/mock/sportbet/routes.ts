/**
 * SportBet 前端 Mock 数据层：路由汇总
 */
import type { MockRoute } from './core'
import { commonRoutes } from './handlers'
import { adminRoutes } from './admin-handlers'

export const mockRoutes: MockRoute[] = [...commonRoutes, ...adminRoutes]
