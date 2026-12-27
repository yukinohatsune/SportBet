import { AppRouteRecordRaw } from '@/utils/router'

/**
 * 静态路由配置（不需要权限就能访问的路由）
 *
 * 属性说明：
 * isHideTab: true 表示不在标签页中显示
 *
 * 注意事项：
 * 1、path、name 不要和动态路由冲突，否则会导致路由冲突无法访问
 * 2、静态路由不管是否登录都可以访问
 */
export const staticRoutes: AppRouteRecordRaw[] = [
  // 不需要登录就能访问的路由示例
  // {
  //   path: '/welcome',
  //   name: 'WelcomeStatic',
  //   component: () => import('@views/dashboard/console/index.vue'),
  //   meta: { title: 'menus.dashboard.title' }
  // },
  {
    path: '/bookstore',
    name: 'Bookstore',
    component: () => import('@views/bookstore/layout/index.vue'),
    redirect: '/bookstore/home',
    meta: { title: 'menus.bookstore.title', isHideTab: true },
    children: [
      {
        path: '/bookstore/home',
        name: 'BookstoreHome',
        component: () => import('@views/bookstore/home/index.vue'),
        meta: { title: 'menus.bookstore.home', isHideTab: true }
      },
      {
        path: '/bookstore/library',
        name: 'BookstoreLibrary',
        component: () => import('@views/bookstore/library/index.vue'),
        meta: { title: 'menus.bookstore.library', isHideTab: true }
      },
      {
        path: '/bookstore/shelf',
        name: 'BookstoreShelf',
        component: () => import('@views/bookstore/shelf/index.vue'),
        meta: { title: 'menus.bookstore.shelf', isHideTab: true, requiresAuth: true }
      },
      {
        path: '/bookstore/history',
        name: 'BookstoreHistory',
        component: () => import('@views/bookstore/history/index.vue'),
        meta: { title: 'menus.bookstore.history', isHideTab: true, requiresAuth: true }
      },
      {
        path: '/bookstore/account',
        name: 'BookstoreAccount',
        component: () => import('@views/bookstore/account/index.vue'),
        meta: { title: 'menus.bookstore.account', isHideTab: true, requiresAuth: true }
      },
      {
        path: '/bookstore/book/:id',
        name: 'BookstoreBookDetail',
        component: () => import('@views/bookstore/book/index.vue'),
        meta: { title: 'menus.bookstore.book', isHideTab: true }
      }
    ]
  },
  {
    path: '/bookstore/read/:id/:index',
    name: 'BookstoreReader',
    component: () => import('@views/bookstore/reader/index.vue'),
    meta: { title: 'menus.bookstore.reader', isHideTab: true }
  },
  // ==================== SportBet H5 前台 ====================
  {
    path: '/h5/login',
    name: 'H5Login',
    component: () => import('@views/sportbet/h5/auth/login.vue'),
    meta: { title: 'SPORTBET 登录', isHideTab: true }
  },
  {
    path: '/h5/register',
    name: 'H5Register',
    component: () => import('@views/sportbet/h5/auth/register.vue'),
    meta: { title: '注册账号', isHideTab: true }
  },
  {
    path: '/h5/forget-password',
    name: 'H5ForgetPassword',
    component: () => import('@views/sportbet/h5/auth/forget-password.vue'),
    meta: { title: '找回密码', isHideTab: true }
  },
  {
    path: '/h5',
    name: 'H5',
    component: () => import('@views/sportbet/h5/layout/index.vue'),
    meta: { title: 'SPORTBET 电竞竞猜', isHideTab: true },
    children: [
      {
        path: '/h5',
        name: 'H5Home',
        component: () => import('@views/sportbet/h5/home/index.vue'),
        meta: { title: '赛事', isHideTab: true }
      },
      {
        path: '/h5/results',
        name: 'H5Results',
        component: () => import('@views/sportbet/h5/results/index.vue'),
        meta: { title: '赛果', isHideTab: true }
      },
      {
        path: '/h5/match/:id',
        name: 'H5MatchDetail',
        component: () => import('@views/sportbet/h5/match/detail.vue'),
        meta: { title: '赛事详情', isHideTab: true }
      },
      {
        path: '/h5/bets',
        name: 'H5Bets',
        component: () => import('@views/sportbet/h5/bets/index.vue'),
        meta: { title: '我的注单', isHideTab: true, requiresAuth: true }
      },
      {
        path: '/h5/transactions',
        name: 'H5Transactions',
        component: () => import('@views/sportbet/h5/transactions/index.vue'),
        meta: { title: '资金流水', isHideTab: true, requiresAuth: true }
      },
      {
        path: '/h5/withdraw',
        name: 'H5Withdraw',
        component: () => import('@views/sportbet/h5/withdraw/index.vue'),
        meta: { title: '提现申请', isHideTab: true, requiresAuth: true }
      }
    ]
  },
  {
    path: '/403',
    name: 'Exception403',
    component: () => import('@views/exception/403/index.vue'),
    meta: { title: '403', isHideTab: true }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'Exception404',
    component: () => import('@views/exception/404/index.vue'),
    meta: { title: '404', isHideTab: true }
  },
  {
    path: '/500',
    name: 'Exception500',
    component: () => import('@views/exception/500/index.vue'),
    meta: { title: '500', isHideTab: true }
  },
  {
    path: '/outside',
    component: () => import('@views/index/index.vue'),
    name: 'Outside',
    meta: { title: 'menus.outside.title' },
    children: [
      // iframe 内嵌页面
      {
        path: '/outside/iframe/:path',
        name: 'Iframe',
        component: () => import('@/views/outside/Iframe.vue'),
        meta: { title: 'iframe' }
      }
    ]
  }
]
