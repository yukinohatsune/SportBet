import { AppRouteRecord } from '@/types/router'

/**
 * SportBet 竞猜管理端路由（管理后台）
 * 说明：系统参数页面对 R_ADMIN 只读展示，仅 R_SUPER 可修改（页面内已做逻辑控制）
 */
export const sportbetRoutes: AppRouteRecord = {
  path: '/sportbet',
  name: 'Sportbet',
  component: '/index/index',
  meta: {
    title: 'menus.sportbet.title',
    icon: 'ri:gamepad-line',
    roles: ['R_SUPER', 'R_ADMIN']
  },
  children: [
    {
      path: 'matches',
      name: 'MatchManage',
      component: '/sportbet/admin/matches',
      meta: {
        title: 'menus.sportbet.matches',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'markets',
      name: 'MarketConfig',
      component: '/sportbet/admin/markets',
      meta: {
        title: 'menus.sportbet.markets',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'settlement',
      name: 'MatchSettlement',
      component: '/sportbet/admin/settlement',
      meta: {
        title: 'menus.sportbet.settlement',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'sports',
      name: 'SportConfig',
      component: '/sportbet/admin/sports',
      meta: {
        title: 'menus.sportbet.sports',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'sync',
      name: 'DataSourceSync',
      component: '/sportbet/admin/sync',
      meta: {
        title: 'menus.sportbet.sync',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'cards',
      name: 'CardManage',
      component: '/sportbet/admin/cards',
      meta: {
        title: 'menus.sportbet.cards',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'withdrawals',
      name: 'WithdrawalAudit',
      component: '/sportbet/admin/withdrawals',
      meta: {
        title: 'menus.sportbet.withdrawals',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'configs',
      name: 'SystemConfig',
      component: '/sportbet/admin/configs',
      meta: {
        title: 'menus.sportbet.configs',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    }
  ]
}
