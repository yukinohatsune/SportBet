<template>
  <div class="h5-shell">
    <header class="h5-topbar">
      <div class="h5-topbar__inner">
        <div class="h5-topbar__left">
          <RouterLink class="h5-brand" to="/h5">
            <span class="h5-brand__accent">ESPORT</span>BET
          </RouterLink>
          <button type="button" class="h5-rules-btn" @click="showRules = true">玩法规则</button>
        </div>
        <div class="h5-topbar__right">
          <template v-if="isLogin">
            <!-- 余额下拉：资金相关操作集中在这里 -->
            <div
              ref="balanceWrapRef"
              class="h5-menu-wrap"
              @pointerenter="handleMenuPointerEnter('balance', $event)"
              @pointerleave="handleMenuPointerLeave('balance', $event)"
            >
              <button
                type="button"
                class="h5-top-pill h5-top-pill--gold h5-balance-trigger"
                :class="{ 'is-open': balanceMenuOpen }"
                aria-haspopup="menu"
                :aria-expanded="balanceMenuOpen"
                title="余额与资金"
                @click="toggleBalanceMenu"
              >
                <span>¥{{ fenToYuan(balance ?? 0) }}</span>
              </button>

              <template v-if="balanceMenuOpen">
                <div class="h5-menu-panel h5-balance-menu" role="menu">
                  <template v-for="entry in balanceMenuEntries" :key="entry.label">
                    <RouterLink
                      v-if="entry.to"
                      :to="entry.to"
                      class="h5-menu-panel__item"
                      role="menuitem"
                      @click="balanceMenuOpen = false"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        width="14"
                        height="14"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <path :d="entry.icon" />
                      </svg>
                      <span>{{ entry.label }}</span>
                    </RouterLink>
                    <button
                      v-else
                      type="button"
                      class="h5-menu-panel__item"
                      role="menuitem"
                      @click="openDialog(entry.action)"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        width="14"
                        height="14"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <path :d="entry.icon" />
                      </svg>
                      <span>{{ entry.label }}</span>
                    </button>
                  </template>
                </div>
              </template>
            </div>

            <!-- 头像下拉：账号相关操作 -->
            <div
              ref="userWrapRef"
              class="h5-menu-wrap"
              @pointerenter="handleMenuPointerEnter('user', $event)"
              @pointerleave="handleMenuPointerLeave('user', $event)"
            >
              <button
                type="button"
                class="h5-avatar-trigger"
                :class="{ 'is-open': userMenuOpen }"
                aria-haspopup="menu"
                :aria-expanded="userMenuOpen"
                title="账户菜单"
                @click="toggleUserMenu"
              >
                <img class="h5-avatar-trigger__img" src="@imgs/avatar/avatar.jpg" alt="avatar" />
              </button>

              <template v-if="userMenuOpen">
                <div class="h5-menu-panel h5-user-menu" role="menu">
                  <div class="h5-user-menu__head">
                    <span class="h5-user-menu__name">
                      {{ userStore.info?.userName || '我的' }}
                    </span>
                    <span v-if="userStore.info?.email" class="h5-user-menu__email">
                      {{ userStore.info.email }}
                    </span>
                  </div>
                  <div class="h5-menu-panel__divider"></div>
                  <button
                    v-for="entry in userMenuEntries"
                    :key="entry.label"
                    type="button"
                    class="h5-menu-panel__item"
                    role="menuitem"
                    @click="openDialog(entry.action)"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      width="14"
                      height="14"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path :d="entry.icon" />
                    </svg>
                    <span>{{ entry.label }}</span>
                  </button>
                  <div class="h5-menu-panel__divider"></div>
                  <button
                    type="button"
                    class="h5-user-menu__logout"
                    role="menuitem"
                    @click="handleLogoutFromMenu"
                  >
                    退出登录
                  </button>
                </div>
              </template>
            </div>

            <!-- 遮罩置于下拉容器外部，避免鼠标离开触发器/面板时被误判仍在菜单内 -->
            <template v-if="balanceMenuOpen">
              <div class="h5-menu-mask" @click="balanceMenuOpen = false"></div>
            </template>
            <template v-if="userMenuOpen">
              <div class="h5-menu-mask" @click="userMenuOpen = false"></div>
            </template>
          </template>
          <RouterLink v-else class="h5-top-pill h5-top-pill--primary" to="/h5/login">
            登录 / 注册
          </RouterLink>
        </div>
      </div>
    </header>

    <main class="h5-content">
      <RouterView />
    </main>

    <!-- 卡密充值 / 收款地址 / 修改密码 弹窗 -->
    <template v-if="isLogin">
      <RedeemDialog v-if="showRedeem" @close="showRedeem = false" />
      <CryptoAccountDialog v-if="showCryptoAccount" @close="showCryptoAccount = false" />
      <PasswordDialog v-if="showPassword" @close="showPassword = false" />
    </template>

    <!-- 玩法规则弹层 -->
    <template v-if="showRules">
      <div class="h5-sheet-mask" @click="showRules = false"></div>
      <div class="h5-sheet">
        <div class="h5-sheet__head">
          <h3 class="h5-sheet__title">玩法规则</h3>
          <button type="button" class="h5-sheet__close" @click="showRules = false">✕</button>
        </div>
        <div class="h5-sheet__body">
          <div class="h5-rules">
            <section class="h5-rules__item">
              <h4>彩池制玩法</h4>
              <p>
                每场赛事设胜负盘、比分盘等盘口，每个选项独立形成奖池。下注金额扣除抽水后的净额计入所选选项奖池，中奖者按净入池占比瓜分对应盘口总奖池。
              </p>
            </section>
            <section class="h5-rules__item">
              <h4>抽水规则</h4>
              <p>
                每笔下注按当前抽水比例（默认
                5%，以平台公告为准）扣除抽水；抽水在下注时固定，不因后续参数调整而变化。
              </p>
            </section>
            <section class="h5-rules__item">
              <h4>参考赔率</h4>
              <p>
                参考赔率 = 盘口总奖池 × (1 − 抽水比例) ÷
                所选选项奖池，仅作参考并随奖池实时变化，并非固定赔率，最终以结算时奖池为准。
              </p>
            </section>
            <section class="h5-rules__item">
              <h4>结算与派奖</h4>
              <p>
                赛事结算后，中奖选项上的注单按净入池占比瓜分对应盘口总奖池（含本金），分位零头归最后一笔中奖注单；未中奖注单不返还本金。
              </p>
            </section>
            <section class="h5-rules__item">
              <h4>同盘口互斥</h4>
              <p>
                同一场赛事的同一盘口仅可选择一个选项；可对已选选项追加下注，不可改选其他选项。
              </p>
            </section>
            <section class="h5-rules__item">
              <h4>下注时间</h4>
              <p>仅未开始且未到开赛时间的赛事可下注，赛事开始即自动封盘；下注成功后不可撤销。</p>
            </section>
            <section class="h5-rules__item">
              <h4>取消与流局</h4>
              <p>
                赛事取消或盘口命中选项无人下注时，该盘口全部注单全额退还本金（含抽水），不计入有效打码。
              </p>
            </section>
            <section class="h5-rules__item">
              <h4>卡密与打码</h4>
              <p>
                卡密充值金额计入可用余额与待打码金额；已结算注单（中奖或未中奖）按下注额计入有效打码，完成
                1 倍有效打码后方可提现；流局退款不计入打码。
              </p>
            </section>
            <section class="h5-rules__item">
              <h4>提现规则</h4>
              <p>
                最低提现 100
                元，提现手续费与单日限额以平台参数为准；提现时从已保存的收款账号中选择，统一以白名单
                网络（默认
                USDT-TRC20）打款至所选收款地址；单笔提现达到复核标准需超级管理员复核；最近一次卡密充值后
                24 小时内不可申请提现。
              </p>
            </section>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
  import { ElMessageBox } from 'element-plus'
  import { useRoute } from 'vue-router'
  import { fetchLogout } from '@/api/auth'
  import { fetchMyWallet } from '@/api/sportbet-user'
  import { useUserStore } from '@/store/modules/user'
  import { fenToYuan } from '@/utils/sportbet'
  import CryptoAccountDialog from '../components/CryptoAccountDialog.vue'
  import PasswordDialog from '../components/PasswordDialog.vue'
  import RedeemDialog from '../components/RedeemDialog.vue'

  defineOptions({ name: 'H5Layout' })

  const route = useRoute()
  const userStore = useUserStore()

  const { isLogin } = storeToRefs(userStore)

  const balance = ref<number | null>(null)
  const showRules = ref(false)
  const balanceMenuOpen = ref(false)
  const userMenuOpen = ref(false)
  const showRedeem = ref(false)
  const showCryptoAccount = ref(false)
  const showPassword = ref(false)
  const balanceWrapRef = ref<HTMLElement | null>(null)
  const userWrapRef = ref<HTMLElement | null>(null)

  type MenuAction = 'redeem' | 'crypto-account' | 'password'

  interface MenuEntry {
    label: string
    icon: string
    to?: string
    action?: MenuAction
  }

  /** 余额下拉入口：卡密充值为弹窗，提现/注单/流水跳转页面 */
  const balanceMenuEntries: MenuEntry[] = [
    {
      label: '卡密充值',
      action: 'redeem',
      icon: 'M2 5.2A1.7 1.7 0 0 1 3.7 3.5h8.6A1.7 1.7 0 0 1 14 5.2v5.6a1.7 1.7 0 0 1-1.7 1.7H3.7A1.7 1.7 0 0 1 2 10.8V5.2ZM2 7.3h12M10.4 9.6h1.4'
    },
    {
      label: '提现申请',
      to: '/h5/withdraw',
      icon: 'M8 10V3.6M5.4 6 8 3.4 10.6 6M2.6 10.4v1.4A1.6 1.6 0 0 0 4.2 13.4h7.6a1.6 1.6 0 0 0 1.6-1.6v-1.4'
    },
    {
      label: '我的注单',
      to: '/h5/bets',
      icon: 'M4 2.5h8v11l-2-1.4-2 1.4-2-1.4-2 1.4V2.5ZM6 6h4M6 9h4'
    },
    {
      label: '资金流水',
      to: '/h5/transactions',
      icon: 'M3 5.5h9.4M10 3l2.4 2.5L10 8M13 10.5H3.6M6 8l-2.4 2.5L6 13'
    }
  ]

  /** 头像下拉入口：收款地址、修改密码均以弹窗交互 */
  const userMenuEntries: MenuEntry[] = [
    {
      label: '收款地址',
      action: 'crypto-account',
      icon: 'M8 14s4.2-3.7 4.2-7A4.2 4.2 0 0 0 3.8 7c0 3.3 4.2 7 4.2 7ZM8 8.6a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4Z'
    },
    {
      label: '修改密码',
      action: 'password',
      icon: 'M4.5 7V5.3a3.5 3.5 0 0 1 7 0V7M3.8 7h8.4a1 1 0 0 1 1 1v4.6a1 1 0 0 1-1 1H3.8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM8 9.8v1.8'
    }
  ]

  const loadBalance = async () => {
    if (!isLogin.value) {
      balance.value = null
      return
    }
    try {
      const wallet = await fetchMyWallet()
      balance.value = wallet.availableBalance ?? 0
    } catch {
      // 忽略余额加载失败
    }
  }

  const handleLogout = async () => {
    try {
      await ElMessageBox.confirm('确定退出当前账号吗？', '退出登录', {
        confirmButtonText: '退出',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      return
    }
    try {
      await fetchLogout()
    } catch {
      // 会话可能已失效，忽略
    }
    userStore.logOut()
  }

  /** 下拉菜单标识 */
  type MenuKey = 'balance' | 'user'

  const hoverCloseTimers: Partial<Record<MenuKey, ReturnType<typeof setTimeout>>> = {}

  const clearHoverCloseTimer = (menu: MenuKey) => {
    const timer = hoverCloseTimers[menu]
    if (timer) {
      clearTimeout(timer)
      delete hoverCloseTimers[menu]
    }
  }

  const clearHoverCloseTimers = () => {
    clearHoverCloseTimer('balance')
    clearHoverCloseTimer('user')
  }

  const setMenuOpen = (menu: MenuKey, open: boolean) => {
    if (menu === 'balance') {
      balanceMenuOpen.value = open
      if (open) userMenuOpen.value = false
    } else {
      userMenuOpen.value = open
      if (open) balanceMenuOpen.value = false
    }
  }

  /** 桌面鼠标悬停展开（触屏仍走点击开关） */
  const handleMenuPointerEnter = (menu: MenuKey, event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    clearHoverCloseTimer(menu)
    setMenuOpen(menu, true)
  }

  /** 鼠标离开后稍作延迟再收起，便于从触发器移入面板 */
  const handleMenuPointerLeave = (menu: MenuKey, event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    clearHoverCloseTimer(menu)
    hoverCloseTimers[menu] = setTimeout(() => {
      delete hoverCloseTimers[menu]
      setMenuOpen(menu, false)
    }, 150)
  }

  const toggleBalanceMenu = () => {
    clearHoverCloseTimers()
    setMenuOpen('balance', !balanceMenuOpen.value)
  }

  const toggleUserMenu = () => {
    clearHoverCloseTimers()
    setMenuOpen('user', !userMenuOpen.value)
  }

  const openDialog = (action?: MenuAction) => {
    clearHoverCloseTimers()
    balanceMenuOpen.value = false
    userMenuOpen.value = false
    if (action === 'redeem') showRedeem.value = true
    else if (action === 'crypto-account') showCryptoAccount.value = true
    else if (action === 'password') showPassword.value = true
  }

  const handleLogoutFromMenu = () => {
    clearHoverCloseTimers()
    userMenuOpen.value = false
    void handleLogout()
  }

  watch(
    () => [isLogin.value, route.path],
    () => {
      loadBalance()
      clearHoverCloseTimers()
      balanceMenuOpen.value = false
      userMenuOpen.value = false
    },
    { immediate: true }
  )

  // 下注成功等场景由页面广播余额刷新事件
  const handleWalletRefresh = () => {
    loadBalance()
  }

  // 顶栏 backdrop-filter 使菜单遮罩只覆盖顶栏高度，这里统一监听外部点击收起下拉
  const handleDocPointerDown = (event: Event) => {
    const target = event.target
    if (!(target instanceof Node)) return
    if (balanceMenuOpen.value && !balanceWrapRef.value?.contains(target)) {
      clearHoverCloseTimer('balance')
      balanceMenuOpen.value = false
    }
    if (userMenuOpen.value && !userWrapRef.value?.contains(target)) {
      clearHoverCloseTimer('user')
      userMenuOpen.value = false
    }
  }

  watch(
    () => balanceMenuOpen.value || userMenuOpen.value,
    (val) => {
      if (val) document.addEventListener('pointerdown', handleDocPointerDown, true)
      else document.removeEventListener('pointerdown', handleDocPointerDown, true)
    }
  )

  onMounted(() => {
    window.addEventListener('sportbet:wallet-refresh', handleWalletRefresh)
  })

  onBeforeUnmount(() => {
    clearHoverCloseTimers()
    document.removeEventListener('pointerdown', handleDocPointerDown, true)
    window.removeEventListener('sportbet:wallet-refresh', handleWalletRefresh)
  })
</script>

<style scoped>
  .h5-top-pill--gold {
    color: var(--h5-gold);
  }

  .h5-top-pill--primary {
    font-weight: 700;
    color: #04120c;
    background: linear-gradient(135deg, var(--h5-primary-2), var(--h5-primary));
    border-color: transparent;
    box-shadow: 0 4px 14px rgb(16 185 129 / 30%);
    transition:
      filter 0.15s,
      box-shadow 0.15s;
  }

  .h5-top-pill--primary:hover {
    filter: brightness(1.06);
    box-shadow: 0 6px 18px rgb(16 185 129 / 40%);
  }

  /* ==================== 顶栏下拉面板（余额 / 用户菜单共用） ==================== */
  .h5-menu-wrap {
    position: relative;
  }

  .h5-menu-mask {
    position: fixed;
    inset: 0;
    z-index: 1;
  }

  .h5-menu-panel {
    position: absolute;
    top: calc(100% + 10px);
    right: 0;
    z-index: 2;
    max-height: calc(100vh - 86px);
    padding: 8px;
    overflow-y: auto;
    background: var(--h5-card);
    border: 1px solid var(--h5-border-strong);
    border-radius: 14px;
    box-shadow: 0 16px 40px rgb(0 0 0 / 45%);
    animation: h5-menu-pop 0.16s ease-out;
  }

  @keyframes h5-menu-pop {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }

    to {
      opacity: 1;
      transform: none;
    }
  }

  .h5-menu-panel__divider {
    height: 1px;
    margin: 6px 0;
    background: var(--h5-border);
  }

  .h5-menu-panel__item {
    display: flex;
    gap: 8px;
    align-items: center;
    width: 100%;
    padding: 9px 8px;
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--h5-text-2);
    text-align: left;
    text-decoration: none;
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 8px;
    transition:
      background-color 0.15s,
      color 0.15s;
  }

  .h5-menu-panel__item:hover {
    color: #fff;
    background: rgb(255 255 255 / 5%);
  }

  /* 余额下拉 */
  .h5-balance-trigger {
    position: relative;
    z-index: 3;
    font-family: inherit;
    cursor: pointer;
    transition:
      border-color 0.2s,
      box-shadow 0.2s;
  }

  .h5-balance-trigger:hover,
  .h5-balance-trigger.is-open {
    border-color: rgb(251 191 36 / 55%);
    box-shadow: 0 0 0 3px rgb(251 191 36 / 14%);
  }

  .h5-balance-menu {
    width: 159px;
  }

  /* 用户下拉菜单（参考 art-design-pro 用户菜单） */
  .h5-avatar-trigger {
    position: relative;
    z-index: 3;
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    padding: 0;
    overflow: hidden;
    cursor: pointer;
    background: var(--h5-bg-2);
    border: 1.5px solid rgb(16 185 129 / 45%);
    border-radius: 999px;
    transition:
      border-color 0.2s,
      box-shadow 0.2s;
  }

  .h5-avatar-trigger:hover,
  .h5-avatar-trigger.is-open {
    border-color: var(--h5-primary);
    box-shadow: 0 0 0 3px rgb(16 185 129 / 18%);
  }

  .h5-avatar-trigger__img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .h5-user-menu {
    width: 177px;
    padding: 10px;
  }

  .h5-user-menu__head {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 2px 2px 6px;
  }

  .h5-user-menu__name {
    max-width: 100%;
    overflow: hidden;
    font-size: 13px;
    font-weight: 700;
    color: #fff;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-user-menu__email {
    max-width: 100%;
    overflow: hidden;
    font-size: 11px;
    color: var(--h5-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-user-menu__logout {
    display: block;
    width: 100%;
    padding: 8px 0;
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--h5-danger);
    text-align: center;
    cursor: pointer;
    background: transparent;
    border: 1px solid var(--h5-border-strong);
    border-radius: 9px;
    transition:
      background-color 0.15s,
      border-color 0.15s,
      color 0.15s;
  }

  .h5-user-menu__logout:hover {
    color: #fff;
    background: rgb(248 113 113 / 14%);
    border-color: rgb(248 113 113 / 45%);
  }

  .h5-rules-btn {
    flex-shrink: 0;
    padding: 5px 10px;
    font-size: 12px;
    font-weight: 600;
    color: var(--h5-text-2);
    white-space: nowrap;
    cursor: pointer;
    background: var(--h5-card);
    border: 1px solid var(--h5-border);
    border-radius: 999px;
    transition: all 0.2s;
  }

  .h5-rules-btn:hover {
    color: var(--h5-primary-2);
    border-color: rgb(16 185 129 / 45%);
  }

  .h5-rules__item {
    padding: 10px 0;
    border-bottom: 1px dashed var(--h5-border);
  }

  .h5-rules__item:first-child {
    padding-top: 2px;
  }

  .h5-rules__item:last-child {
    padding-bottom: 4px;
    border-bottom: 0;
  }

  .h5-rules__item h4 {
    margin: 0 0 6px;
    font-size: 14px;
    font-weight: 700;
    color: #fff;
  }

  .h5-rules__item p {
    margin: 0;
    font-size: 13px;
    line-height: 1.7;
    color: var(--h5-text-2);
  }

  @media (width <= 480px) {
    .h5-balance-trigger {
      padding: 5px 9px;
      font-size: 11px;
    }

    .h5-avatar-trigger {
      width: 30px;
      height: 30px;
    }

    .h5-rules-btn {
      padding: 4px 8px;
      font-size: 11px;
    }
  }
</style>
