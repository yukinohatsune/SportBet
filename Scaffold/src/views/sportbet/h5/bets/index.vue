<template>
  <div class="h5-side-grid" :class="{ 'is-desktop': isDesktop }">
    <!-- 宽屏左栏：注单状态侧边栏 -->
    <aside v-if="isDesktop" class="h5-bets__side">
      <div class="h5-card h5-side-card">
        <div class="h5-card__title">
          <span>注单状态</span>
        </div>
        <div class="h5-side-list">
          <button
            v-for="item in statusOptions"
            :key="item.value"
            type="button"
            class="h5-side-item"
            :class="{ 'is-active': statusFilter === item.value }"
            @click="selectStatus(item.value)"
          >
            <span class="h5-side-item__name">{{ item.label }}</span>
          </button>
        </div>
      </div>
    </aside>

    <!-- 主内容：注单列表 -->
    <section class="h5-bets__main">
      <div class="h5-page-head">
        <h1 class="h5-page-head__title">我的注单</h1>
        <span v-if="!loading && total > 0" class="h5-bets-total">共 {{ total }} 条</span>
      </div>

      <!-- 手机端：注单状态下拉筛选（与首页项目筛选、资金流水下拉同款） -->
      <H5FilterSelect
        v-if="!isDesktop"
        :model-value="statusFilter"
        :options="statusOptions"
        @update:model-value="handleStatusSelect"
      />

      <template v-if="loading && bets.length === 0">
        <div class="h5-empty">注单加载中...</div>
      </template>
      <template v-else-if="bets.length === 0">
        <div class="h5-empty">暂无注单</div>
      </template>
      <template v-else>
        <RouterLink
          v-for="bet in bets"
          :key="bet.id"
          :to="`/h5/match/${bet.matchId}`"
          class="h5-card h5-bet-card"
        >
          <div class="h5-bet-card__head">
            <div class="h5-bet-card__match">
              {{ bet.matchName || `${bet.homeTeam || ''} vs ${bet.awayTeam || ''}` }}
            </div>
            <span class="h5-tag" :class="betStatusClass(bet.status)">
              {{ BET_STATUS_LABEL[bet.status] || bet.status }}
            </span>
          </div>

          <div class="h5-bet-card__pick">
            <span>{{
              bet.marketTitle || MARKET_TYPE_LABEL[bet.marketType] || bet.marketType
            }}</span>
            <span>·</span>
            <strong>{{ bet.optionValue || '-' }}</strong>
            <span v-if="bet.sportName" class="h5-muted">（{{ bet.sportName }}）</span>
          </div>

          <div class="h5-bet-card__grid">
            <div>
              <span class="h5-stat__label">下注金额</span>
              <span class="h5-money">¥{{ fenToYuan(bet.stakeAmount) }}</span>
            </div>
            <div>
              <span class="h5-stat__label">抽水（{{ formatRate(bet.rakeRateBp) }}）</span>
              <span class="h5-muted">¥{{ fenToYuan(bet.rakeAmount) }}</span>
            </div>
            <div>
              <span class="h5-stat__label">派奖金额</span>
              <span class="h5-money h5-money--gold">¥{{ fenToYuan(bet.payoutAmount) }}</span>
            </div>
            <div>
              <span class="h5-stat__label">盈亏</span>
              <span class="h5-money" :class="profitInfo(bet).cls">{{ profitInfo(bet).text }}</span>
            </div>
          </div>

          <div class="h5-bet-card__foot">
            <span>下注 {{ formatDateTime(bet.createdAt, true) }}</span>
            <span v-if="bet.settledAt">结算 {{ formatDateTime(bet.settledAt, true) }}</span>
            <span v-else>点击查看赛事 ›</span>
          </div>
        </RouterLink>

        <button
          v-if="hasMore"
          type="button"
          class="h5-load-more"
          :disabled="loadingMore"
          @click="loadMore"
        >
          {{ loadingMore ? '加载中...' : '加载更多' }}
        </button>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { fetchMyBets } from '@/api/sportbet-user'
  import type { BetOrderItem, BetStatus } from '@/types/sportbet'
  import {
    BET_STATUS_LABEL,
    MARKET_TYPE_LABEL,
    fenToYuan,
    formatDateTime,
    formatRate
  } from '@/utils/sportbet'
  import H5FilterSelect from '../components/H5FilterSelect.vue'

  defineOptions({ name: 'H5Bets' })

  const statusOptions: Array<{ label: string; value: BetStatus | '' }> = [
    { label: '全部', value: '' },
    { label: '待结算', value: 'PENDING' },
    { label: '已中奖', value: 'WON' },
    { label: '未中奖', value: 'LOST' },
    { label: '已退款', value: 'REFUNDED' }
  ]

  const DESKTOP_MEDIA = '(min-width: 768px)'
  const PAGE_SIZE = 10

  /** 平板与 PC（≥768px）两栏布局开关：左栏注单状态侧边栏 / 右侧注单列表 */
  const isDesktop = ref(window.matchMedia(DESKTOP_MEDIA).matches)
  let desktopQuery: MediaQueryList | null = null

  const statusFilter = ref<BetStatus | ''>('')
  const bets = ref<BetOrderItem[]>([])
  const page = ref(1)
  const total = ref(0)
  const loading = ref(false)
  const loadingMore = ref(false)

  const hasMore = computed(() => bets.value.length < total.value)

  const handleDesktopChange = (event: MediaQueryListEvent) => {
    isDesktop.value = event.matches
  }

  const betStatusClass = (status: BetStatus) => {
    if (status === 'WON') return 'h5-tag--primary'
    if (status === 'PENDING') return 'h5-tag--warn'
    if (status === 'REFUNDED') return 'h5-tag--info'
    return 'h5-tag--muted'
  }

  const profitInfo = (bet: BetOrderItem): { text: string; cls: string } => {
    if (bet.status === 'PENDING') return { text: '-', cls: '' }
    if (bet.status === 'LOST') {
      return { text: `-¥${fenToYuan(bet.stakeAmount)}`, cls: 'h5-money--out' }
    }
    if (bet.status === 'REFUNDED') return { text: '¥0.00', cls: '' }
    const profit = (bet.payoutAmount || 0) - (bet.stakeAmount || 0)
    const sign = profit > 0 ? '+' : profit < 0 ? '-' : ''
    return {
      text: `${sign}¥${fenToYuan(Math.abs(profit))}`,
      cls: profit > 0 ? 'h5-money--in' : profit < 0 ? 'h5-money--out' : ''
    }
  }

  const loadBets = async () => {
    loading.value = true
    try {
      const res = await fetchMyBets({
        status: statusFilter.value || undefined,
        page: 1,
        size: PAGE_SIZE
      })
      bets.value = res.records || []
      total.value = res.total || 0
      page.value = 1
    } catch {
      bets.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  const loadMore = async () => {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
    try {
      const nextPage = page.value + 1
      const res = await fetchMyBets({
        status: statusFilter.value || undefined,
        page: nextPage,
        size: PAGE_SIZE
      })
      bets.value = [...bets.value, ...(res.records || [])]
      total.value = res.total || 0
      page.value = nextPage
    } finally {
      loadingMore.value = false
    }
  }

  const selectStatus = (value: BetStatus | '') => {
    if (statusFilter.value === value) return
    statusFilter.value = value
    bets.value = []
    total.value = 0
    loadBets()
  }

  const handleStatusSelect = (value: string) => {
    selectStatus(value as BetStatus | '')
  }

  onMounted(() => {
    desktopQuery = window.matchMedia(DESKTOP_MEDIA)
    isDesktop.value = desktopQuery.matches
    desktopQuery.addEventListener('change', handleDesktopChange)
    loadBets()
  })

  onBeforeUnmount(() => {
    if (desktopQuery) desktopQuery.removeEventListener('change', handleDesktopChange)
  })
</script>

<style scoped>
  /* 宽屏左栏：注单状态侧边栏（卡片与列表项样式复用全局 .h5-side-card / .h5-side-list / .h5-side-item） */
  .h5-bets__side {
    position: sticky;
    top: 68px;
  }

  .h5-bets__main {
    min-width: 0;
  }

  .h5-bets-total {
    margin-left: auto;
    font-size: 12px;
    color: var(--h5-muted);
  }

  .h5-bet-card {
    display: block;
    color: inherit;
    text-decoration: none;
  }

  .h5-bet-card__head {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .h5-bet-card__match {
    min-width: 0;
    overflow: hidden;
    font-size: 14px;
    font-weight: 700;
    color: #fff;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-bet-card__pick {
    display: flex;
    gap: 6px;
    align-items: center;
    margin-bottom: 10px;
    font-size: 13px;
    color: var(--h5-text-2);
  }

  .h5-bet-card__pick strong {
    color: var(--h5-gold);
  }

  .h5-bet-card__grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
    padding: 10px 12px;
    background: var(--h5-bg-2);
    border: 1px solid var(--h5-border);
    border-radius: 10px;
  }

  .h5-bet-card__grid > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .h5-bet-card__foot {
    display: flex;
    gap: 8px;
    justify-content: space-between;
    padding-top: 10px;
    margin-top: 10px;
    font-size: 11px;
    color: var(--h5-muted);
    border-top: 1px dashed var(--h5-border);
  }
</style>
