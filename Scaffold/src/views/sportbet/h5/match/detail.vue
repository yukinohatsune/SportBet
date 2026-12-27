<template>
  <div class="h5-narrow">
    <div v-if="loading && !detail" class="h5-empty">赛事加载中...</div>

    <div v-else-if="!detail" class="h5-card">
      <div class="h5-empty">{{ loadError || '赛事不存在或已下架' }}</div>
      <RouterLink to="/h5" class="h5-btn h5-btn--ghost h5-btn--block">返回赛事列表</RouterLink>
    </div>

    <template v-else>
      <!-- 赛事摘要 -->
      <div class="h5-card">
        <div class="h5-match-card__top">
          <div class="h5-match-card__league">
            <span
              class="h5-tag"
              :class="detail.category === 'ESPORTS' ? 'h5-tag--primary' : 'h5-tag--info'"
            >
              {{ CATEGORY_LABEL[detail.category] || detail.category }}
            </span>
            <span>{{ detail.sportName || '-' }}</span>
            <span v-if="detail.leagueName">· {{ detail.leagueName }}</span>
          </div>
          <span class="h5-tag" :class="statusClass">
            {{ MATCH_STATUS_LABEL[detail.status] || detail.status }}
          </span>
        </div>

        <div class="h5-match-card__teams" style="margin-bottom: 10px">
          <span class="h5-match-card__team">{{ detail.homeTeam }}</span>
          <template v-if="showScore">
            <span class="h5-match-card__score"
              >{{ detail.homeScore }} : {{ detail.awayScore }}</span
            >
          </template>
          <template v-else>
            <span class="h5-match-card__vs">{{
              FORMAT_LABEL[detail.format] || detail.format
            }}</span>
          </template>
          <span class="h5-match-card__team h5-match-card__team--away">{{ detail.awayTeam }}</span>
        </div>

        <div class="h5-muted" style="display: flex; justify-content: space-between">
          <span>{{ detail.name }}</span>
          <span>开赛 {{ formatDateTime(detail.startTime) }}</span>
        </div>
        <div v-if="winnerText" class="h5-muted" style="margin-top: 6px; color: var(--h5-gold)">
          赛果：{{ winnerText }}
        </div>
      </div>

      <div v-if="detail.status === 'CANCELED'" class="h5-tip h5-tip--danger">
        赛事已取消，该场所有注单将全额退还本金（不计入打码）。
      </div>
      <div v-else-if="detail.status === 'FINISHED'" class="h5-tip h5-tip--warn">
        赛事已结束，等待平台结算；结算完成后自动派奖。
      </div>
      <div v-else-if="detail.status === 'ONGOING'" class="h5-tip h5-tip--warn">
        赛事进行中，盘口已封盘，暂停下注。
      </div>
      <div v-if="detail.abnormalReason" class="h5-tip h5-tip--warn">
        异常提示：{{ detail.abnormalReason }}
      </div>

      <!-- 盘口：顶部页签（总盘口 / 各小局）逐页展示 -->
      <div v-if="marketTabs.length === 0" class="h5-empty"> 暂未开放盘口 </div>

      <template v-else>
        <div class="h5-chip-row" role="tablist">
          <button
            v-for="tab in marketTabs"
            :key="tab.key"
            type="button"
            role="tab"
            class="h5-chip"
            :class="{ 'is-active': activeTab?.key === tab.key }"
            :aria-selected="activeTab?.key === tab.key"
            @click="activeTabKey = tab.key"
          >
            {{ tab.label }}
          </button>
        </div>

        <div v-for="market in activeMarkets" :key="market.id" class="h5-card h5-market">
          <div class="h5-market__head">
            <div class="h5-market__title">
              <span>{{ marketDisplayTitle(market) }}</span>
              <span class="h5-tag" :class="marketStatusClass(market.status)">
                {{ MARKET_STATUS_LABEL[market.status] || market.status }}
              </span>
            </div>
            <span class="h5-muted">总奖池 ¥{{ fenToYuan(market.totalPool) }}</span>
          </div>

          <div v-if="market.type === 'SCORE'" class="h5-market__score-tip">
            比分顺序：{{ detail.homeTeam }} : {{ detail.awayTeam }}
          </div>

          <div
            v-if="pickedByMarket.get(market.id)"
            class="h5-muted"
            style="margin-bottom: 8px; font-size: 12px; color: var(--h5-gold)"
          >
            同盘口已押「{{
              pickedByMarket.get(market.id)?.optionValue || '已选选项'
            }}」，仅可追加该选项
          </div>

          <div class="h5-option-grid">
            <button
              v-for="option in market.options"
              :key="option.id"
              type="button"
              class="h5-option"
              :class="optionClass(market, option)"
              @click="handleSelectOption(market, option)"
            >
              <span class="h5-option__value">{{ option.optionValue }}</span>
              <span v-if="option.groupName" class="h5-muted" style="font-size: 10px">
                {{ option.groupName }}
              </span>
              <span class="h5-option__meta">
                <span class="h5-option__meta-left">
                  <span>池 ¥{{ fenToYuan(option.poolAmount) }}</span>
                  <span v-if="isMyPicked(market, option)" class="h5-option__picked">已押</span>
                </span>
                <span v-if="isOptionWon(market, option)" class="h5-tag h5-tag--primary">中奖</span>
                <span v-else class="h5-option__odds">
                  {{
                    market.status === 'SETTLED' || market.status === 'VOID'
                      ? '-'
                      : calcReferenceOdds(market.totalPool, option.poolAmount, rakeRateBp)
                  }}
                </span>
              </span>
            </button>
          </div>
        </div>
      </template>

      <!-- 本场我的注单 -->
      <div v-if="isLogin" class="h5-card">
        <div class="h5-card__title">
          <span>本场我的注单</span>
          <RouterLink
            to="/h5/bets"
            style="
              font-size: 12px;
              font-weight: 600;
              color: var(--h5-primary-2);
              text-decoration: none;
            "
          >
            全部注单 ›
          </RouterLink>
        </div>
        <div v-if="betsLoading && myBets.length === 0" class="h5-empty">加载中...</div>
        <div v-else-if="myBets.length === 0" class="h5-empty">本场暂无注单</div>
        <template v-else>
          <div v-for="bet in myBets" :key="bet.id" class="h5-sub-row">
            <div>
              <div style="font-size: 13px; font-weight: 600; color: #fff">
                {{ bet.marketTitle || MARKET_TYPE_LABEL[bet.marketType] || bet.marketType }} ·
                {{ bet.optionValue || '-' }}
              </div>
              <div class="h5-muted">{{ formatDateTime(bet.createdAt) }}</div>
            </div>
            <div style="text-align: right">
              <div class="h5-money h5-money--gold">¥{{ fenToYuan(bet.stakeAmount) }}</div>
              <span class="h5-tag" :class="betStatusClass(bet.status)">
                {{ BET_STATUS_LABEL[bet.status] || bet.status }}
              </span>
            </div>
          </div>
        </template>
      </div>

      <div class="h5-tip">
        下注金额进入对应选项奖池，抽水
        {{
          formatRate(rakeRateBp)
        }}（按结算时实际比例）；参考赔率会随奖池变化，最终派奖以结算时各选项奖池为准。
      </div>
    </template>

    <!-- 下注弹层 -->
    <BetSlipSheet
      v-if="selected && detail"
      :match-id="detail.id"
      :match-name="detail.name"
      :market="selected.market"
      :option="selected.option"
      :rake-rate-bp="rakeRateBp"
      @close="selected = null"
      @placed="handleBetPlaced"
    />
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { fetchPublicMatchDetail } from '@/api/sportbet-public'
  import { fetchMyBets, fetchUserMatchDetail } from '@/api/sportbet-user'
  import { useUserStore } from '@/store/modules/user'
  import BetSlipSheet from '../components/BetSlipSheet.vue'
  import type {
    BetOrderItem,
    BetStatus,
    Market,
    MarketOption,
    MarketStatus,
    MatchDetail,
    MatchStatus
  } from '@/types/sportbet'
  import {
    BET_STATUS_LABEL,
    CATEGORY_LABEL,
    FORMAT_LABEL,
    MARKET_STATUS_LABEL,
    MARKET_TYPE_LABEL,
    MATCH_STATUS_LABEL,
    calcReferenceOdds,
    fenToYuan,
    formatDateTime,
    formatRate,
    isSmallMarketType,
    marketDisplayTitle,
    matchBetBlockReason,
    winnerTextOf
  } from '@/utils/sportbet'

  defineOptions({ name: 'H5MatchDetail' })

  const route = useRoute()
  const router = useRouter()
  const userStore = useUserStore()
  const { isLogin } = storeToRefs(userStore)

  const matchId = computed(() => String(route.params.id || ''))

  const detail = ref<MatchDetail | null>(null)
  const loading = ref(true)
  const loadError = ref('')

  const myBets = ref<BetOrderItem[]>([])
  const betsLoading = ref(false)

  const selected = ref<{ market: Market; option: MarketOption } | null>(null)

  let pollTimer: ReturnType<typeof setInterval> | null = null

  const rakeRateBp = computed(() => detail.value?.rakeRateBp ?? 500)

  const showScore = computed(() => {
    const d = detail.value
    if (!d) return false
    if (d.status !== 'FINISHED' && d.status !== 'SETTLED') return false
    return d.homeScore != null && d.awayScore != null
  })

  const statusClass = computed(() => {
    const status: MatchStatus | undefined = detail.value?.status
    if (status === 'ONGOING') return 'h5-tag--warn'
    if (status === 'NOT_STARTED') return 'h5-tag--info'
    if (status === 'SETTLED') return 'h5-tag--muted'
    return 'h5-tag--danger'
  })

  const winnerText = computed(() => {
    const d = detail.value
    if (!d) return ''
    return winnerTextOf(d)
  })

  const betBlockReason = computed(() => {
    const d = detail.value
    if (!d) return '赛事不存在'
    return matchBetBlockReason(d.status, d.startTime)
  })

  interface MarketTab {
    key: string
    label: string
    markets: Market[]
  }

  /** 顶部页签分组：总盘口一页，每一小局一页（按局号升序） */
  const marketTabs = computed<MarketTab[]>(() => {
    const markets = detail.value?.markets || []
    const tabs: MarketTab[] = []
    const totalMarkets = markets.filter((market) => !isSmallMarketType(market.type))
    if (totalMarkets.length > 0) {
      tabs.push({ key: 'TOTAL', label: '总盘口', markets: totalMarkets })
    }
    const gameMap = new Map<number, Market[]>()
    markets.forEach((market) => {
      if (!isSmallMarketType(market.type)) return
      const gameNo = market.gameNo && market.gameNo > 0 ? market.gameNo : 0
      if (gameNo <= 0) return
      const group = gameMap.get(gameNo)
      if (group) group.push(market)
      else gameMap.set(gameNo, [market])
    })
    const gameNos = [...gameMap.keys()].sort((a, b) => a - b)
    gameNos.forEach((gameNo) => {
      const group = [...(gameMap.get(gameNo) || [])].sort((a, b) => Number(a.id) - Number(b.id))
      tabs.push({ key: `GAME_${gameNo}`, label: `第${gameNo}局`, markets: group })
    })
    return tabs
  })

  const activeTabKey = ref('TOTAL')

  watch(
    marketTabs,
    (tabs) => {
      if (tabs.length === 0) return
      if (!tabs.some((tab) => tab.key === activeTabKey.value)) {
        activeTabKey.value = tabs[0].key
      }
    },
    { immediate: true }
  )

  const activeTab = computed(
    () =>
      marketTabs.value.find((tab) => tab.key === activeTabKey.value) || marketTabs.value[0] || null
  )

  const activeMarkets = computed(() => activeTab.value?.markets || [])

  const marketStatusClass = (status: MarketStatus) => {
    if (status === 'OPEN') return 'h5-tag--primary'
    if (status === 'CLOSED') return 'h5-tag--warn'
    if (status === 'VOID') return 'h5-tag--info'
    return 'h5-tag--muted'
  }

  const betStatusClass = (status: BetStatus) => {
    if (status === 'WON') return 'h5-tag--primary'
    if (status === 'PENDING') return 'h5-tag--warn'
    if (status === 'REFUNDED') return 'h5-tag--info'
    return 'h5-tag--muted'
  }

  const isOptionWon = (market: Market, option: MarketOption) => {
    return (
      option.status === 'WON' || (!!market.winningOptionId && market.winningOptionId === option.id)
    )
  }

  /** 同盘口互斥：每个盘口取一条待结算注单的已选选项 */
  const pickedByMarket = computed(() => {
    const map = new Map<string, { optionId: string; optionValue?: string }>()
    for (const bet of myBets.value) {
      if (bet.status !== 'PENDING') continue
      if (!bet.marketId || !bet.optionId) continue
      if (map.has(bet.marketId)) continue
      map.set(bet.marketId, { optionId: bet.optionId, optionValue: bet.optionValue })
    }
    return map
  })

  const isMyPicked = (market: Market, option: MarketOption) => {
    const picked = pickedByMarket.value.get(market.id)
    return !!picked && picked.optionId === option.id
  }

  const getOptionDisabledReason = (market: Market, option: MarketOption): string => {
    if (betBlockReason.value) return betBlockReason.value
    if (market.status !== 'OPEN') {
      return `盘口${MARKET_STATUS_LABEL[market.status] || '未开放'}，无法下注`
    }
    if (option.status !== 'ACTIVE') return '该选项已不可下注'
    const picked = pickedByMarket.value.get(market.id)
    if (picked && picked.optionId !== option.id) {
      return `同盘口已押「${picked.optionValue || '其他选项'}」，仅可追加已选选项`
    }
    return ''
  }

  const optionClass = (market: Market, option: MarketOption) => {
    return {
      'is-won': isOptionWon(market, option),
      'is-lost': option.status === 'LOST',
      'is-mine': isMyPicked(market, option),
      'is-disabled': !!getOptionDisabledReason(market, option)
    }
  }

  const loadDetail = async (silent = false) => {
    if (!matchId.value) {
      loading.value = false
      loadError.value = '赛事不存在'
      return
    }
    if (!silent) {
      loading.value = true
      loadError.value = ''
    }
    try {
      const data = isLogin.value
        ? await fetchUserMatchDetail(matchId.value)
        : await fetchPublicMatchDetail(matchId.value)
      detail.value = data
      loadError.value = ''
    } catch (error: any) {
      if (!silent) {
        detail.value = null
        loadError.value = error?.message || '赛事加载失败'
      }
    } finally {
      loading.value = false
    }
  }

  const loadMyBets = async () => {
    if (!isLogin.value) {
      myBets.value = []
      return
    }
    betsLoading.value = true
    try {
      const res = await fetchMyBets({ matchId: matchId.value, page: 1, size: 50 })
      myBets.value = res.records || []
    } catch {
      myBets.value = []
    } finally {
      betsLoading.value = false
    }
  }

  const refreshAll = (silent = false) => {
    loadDetail(silent)
    loadMyBets()
  }

  const handleSelectOption = (market: Market, option: MarketOption) => {
    const reason = getOptionDisabledReason(market, option)
    if (reason) {
      ElMessage.warning(reason)
      return
    }
    if (!isLogin.value) {
      ElMessage.warning('请先登录后下注')
      router.push({ path: '/h5/login', query: { redirect: route.fullPath } })
      return
    }
    selected.value = { market, option }
  }

  const handleBetPlaced = async () => {
    await Promise.all([loadDetail(true), loadMyBets()])
  }

  watch(
    () => [route.params.id, isLogin.value],
    () => {
      selected.value = null
      myBets.value = []
      activeTabKey.value = 'TOTAL'
      refreshAll()
    },
    { immediate: true }
  )

  onMounted(() => {
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadDetail(true)
        if (isLogin.value) loadMyBets()
      }
    }, 20000)
  })

  onBeforeUnmount(() => {
    if (pollTimer) clearInterval(pollTimer)
  })
</script>

<style scoped>
  .h5-sub-row {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    padding: 10px 0;
    border-bottom: 1px dashed var(--h5-border);
  }

  .h5-sub-row:last-child {
    border-bottom: 0;
  }

  .h5-option__meta-left {
    display: inline-flex;
    gap: 4px;
    align-items: center;
  }

  .h5-option__picked {
    padding: 0 5px;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.5;
    color: #0b1220;
    background: var(--h5-gold);
    border-radius: 5px;
  }

  .h5-market__score-tip {
    margin: -2px 0 8px;
    font-size: 11px;
    color: var(--h5-muted);
  }

  .h5-option.is-mine {
    border-color: var(--h5-gold);
    box-shadow: inset 0 0 0 1px rgb(245 197 66 / 25%);
  }
</style>
