<template>
  <div class="h5-home-grid" :class="{ 'is-desktop': isDesktop }">
    <!-- 宽屏左栏：全部赛事侧边栏 -->
    <aside v-if="isDesktop" class="h5-home__side">
      <div class="h5-card h5-side-card">
        <div class="h5-card__title">
          <span>全部赛事</span>
        </div>
        <div class="h5-side-list">
          <button
            type="button"
            class="h5-side-item"
            :class="{ 'is-active': sportId === '' }"
            @click="selectSport('')"
          >
            <span class="h5-side-item__name">全部项目</span>
          </button>
          <button
            v-for="sport in sports"
            :key="sport.id"
            type="button"
            class="h5-side-item"
            :class="{ 'is-active': sportId === sport.id }"
            @click="selectSport(sport.id)"
          >
            <span class="h5-side-item__name">{{ sport.name }}</span>
          </button>
        </div>
      </div>
    </aside>

    <!-- 中间：赛程列表（进行中排前面） -->
    <section class="h5-home__main">
      <H5FilterSelect
        v-if="!isDesktop && sports.length > 0"
        :model-value="sportId"
        :options="projectOptions"
        @update:model-value="selectSport"
      />

      <div class="h5-chip-row">
        <button
          v-for="item in statusOptions"
          :key="item.value"
          type="button"
          class="h5-chip"
          :class="{ 'is-active': statusFilter === item.value }"
          @click="selectStatus(item.value)"
        >
          {{ item.label }}
        </button>
      </div>

      <template v-if="loading && matches.length === 0">
        <div class="h5-empty">赛事加载中...</div>
      </template>
      <template v-else-if="matches.length === 0">
        <div class="h5-empty">暂无可投注赛事</div>
      </template>
      <template v-else>
        <div class="h5-match-list">
          <MatchRow
            v-for="match in scheduleMatches"
            :key="match.id"
            :match="match"
            @pick="handlePick"
          />
        </div>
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

      <!-- 手机端：最近赛果 -->
      <template v-if="!isDesktop">
        <div class="h5-card">
          <div class="h5-card__title">
            <span>最近赛果</span>
            <RouterLink to="/h5/results" class="h5-card-link">全部赛果 ›</RouterLink>
          </div>
          <div v-if="resultsLoading && recentResults.length === 0" class="h5-empty">
            加载中...
          </div>
          <div v-else-if="recentResults.length === 0" class="h5-empty">暂无已结算赛事</div>
          <template v-else>
            <MatchCard
              v-for="match in recentResults"
              :key="match.id"
              :match="match"
              mode="result"
            />
          </template>
        </div>

        <div class="h5-tip">
          彩池制竞猜：所有下注进入对应选项奖池，赛事结算后扣除抽水按中奖池比例派奖；赔率按钮内为参考赔率（随奖池实时变化），赛事取消或流局将全额退还下注金额。
        </div>
      </template>
    </section>

    <!-- 宽屏右栏：投注单 / 投注记录（标签切换） -->
    <aside v-if="isDesktop" class="h5-home__rail">
      <div class="h5-card h5-rail-card">
        <div class="h5-rail-tabs">
          <div class="h5-rail-tab-list">
            <button
              type="button"
              class="h5-rail-tab"
              :class="{ 'is-active': railTab === 'slip' }"
              @click="railTab = 'slip'"
            >
              投注单
            </button>
            <button
              type="button"
              class="h5-rail-tab"
              :class="{ 'is-active': railTab === 'bets' }"
              @click="railTab = 'bets'"
            >
              投注记录
            </button>
          </div>
          <button
            v-if="railTab === 'slip' && slip"
            type="button"
            class="h5-rail-clear"
            @click="slip = null"
          >
            清空
          </button>
        </div>

        <!-- 投注单 -->
        <template v-if="railTab === 'slip'">
          <div v-if="slip" class="h5-rail-slip">
            <BetSlipForm
              :key="`${slip.market.id}-${slip.option.id}`"
              :match-id="slip.match.id"
              :match-name="slip.match.name"
              :market="slip.market"
              :option="slip.option"
              :rake-rate-bp="rakeRateBp"
              @placed="handlePlaced"
              @close="slip = null"
            />
          </div>
          <div v-else class="h5-empty h5-rail-empty">
            点击左侧赔率按钮
            <br />
            添加到投注单
          </div>
        </template>

        <!-- 投注记录 -->
        <template v-else>
          <div v-if="!isLogin" class="h5-empty h5-rail-empty">
            <div>登录后查看投注记录</div>
            <RouterLink
              to="/h5/login"
              class="h5-btn h5-btn--sm h5-btn--ghost"
              style="margin-top: 10px; text-decoration: none"
            >
              去登录
            </RouterLink>
          </div>
          <div
            v-else-if="recentBetsLoading && recentBets.length === 0"
            class="h5-empty h5-rail-empty"
          >
            加载中...
          </div>
          <div v-else-if="recentBets.length === 0" class="h5-empty h5-rail-empty">
            暂无投注记录
          </div>
          <template v-else>
            <RouterLink
              v-for="bet in recentBets"
              :key="bet.id"
              :to="`/h5/match/${bet.matchId}`"
              class="h5-bet-item"
            >
              <div class="h5-bet-item__head">
                <span class="h5-bet-item__match">
                  {{ bet.matchName || `${bet.homeTeam || ''} vs ${bet.awayTeam || ''}` }}
                </span>
                <span class="h5-tag" :class="betStatusClass(bet.status)">
                  {{ BET_STATUS_LABEL[bet.status] || bet.status }}
                </span>
              </div>
              <div class="h5-bet-item__meta">
                <span class="h5-bet-item__pick">
                  {{ bet.marketTitle || MARKET_TYPE_LABEL[bet.marketType] || bet.marketType }} ·
                  {{ bet.optionValue || '-' }}
                </span>
                <span class="h5-money h5-money--gold">¥{{ fenToYuan(bet.stakeAmount) }}</span>
              </div>
              <div class="h5-bet-item__time">{{ shortTime(bet.createdAt) }}</div>
            </RouterLink>
          </template>
          <div class="h5-rail-more">
            <RouterLink to="/h5/bets" class="h5-card-link">全部记录 ›</RouterLink>
          </div>
        </template>
      </div>
    </aside>

    <!-- 手机端底部投注单 -->
    <BetSlipSheet
      v-if="!isDesktop && slip"
      :match-id="slip.match.id"
      :match-name="slip.match.name"
      :market="slip.market"
      :option="slip.option"
      :rake-rate-bp="rakeRateBp"
      @close="slip = null"
      @placed="handlePlaced"
    />
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { fetchPublicConfig, fetchPublicMatches, fetchPublicSports } from '@/api/sportbet-public'
  import { fetchMyBets } from '@/api/sportbet-user'
  import { useUserStore } from '@/store/modules/user'
  import type {
    BetOrderItem,
    BetStatus,
    Market,
    MarketOption,
    MatchItem,
    MatchStatus,
    SportItem
  } from '@/types/sportbet'
  import {
    BET_STATUS_LABEL,
    MARKET_TYPE_LABEL,
    fenToYuan,
    formatDateTime,
    matchBetBlockReason
  } from '@/utils/sportbet'
  import BetSlipForm from '../components/BetSlipForm.vue'
  import BetSlipSheet from '../components/BetSlipSheet.vue'
  import H5FilterSelect from '../components/H5FilterSelect.vue'
  import MatchCard from '../components/MatchCard.vue'
  import MatchRow from '../components/MatchRow.vue'

  defineOptions({ name: 'H5Home' })

  interface QuickPick {
    match: MatchItem
    market: Market
    option: MarketOption
  }

  const DESKTOP_MEDIA = '(min-width: 768px)'

  const route = useRoute()
  const router = useRouter()
  const userStore = useUserStore()
  const { isLogin } = storeToRefs(userStore)

  const statusOptions: Array<{ label: string; value: '' | 'NOT_STARTED' | 'ONGOING' }> = [
    { label: '全部', value: '' },
    { label: '未开始', value: 'NOT_STARTED' },
    { label: '进行中', value: 'ONGOING' }
  ]

  const PAGE_SIZE = 10

  /** 平板与 PC（≥768px）三栏布局开关：左栏全部赛事 / 中间赛程 / 右栏投注单与投注记录 */
  const isDesktop = ref(window.matchMedia(DESKTOP_MEDIA).matches)
  let desktopQuery: MediaQueryList | null = null

  const sports = ref<SportItem[]>([])
  const sportId = ref('')
  const statusFilter = ref<'' | 'NOT_STARTED' | 'ONGOING'>('')

  const matches = ref<MatchItem[]>([])
  const page = ref(1)
  const total = ref(0)
  const loading = ref(false)
  const loadingMore = ref(false)

  const recentResults = ref<MatchItem[]>([])
  const resultsLoading = ref(false)

  const recentBets = ref<BetOrderItem[]>([])
  const recentBetsLoading = ref(false)

  const rakeRateBp = ref(500)
  const slip = ref<QuickPick | null>(null)
  const railTab = ref<'slip' | 'bets'>('slip')

  const hasMore = computed(() => matches.value.length < total.value)

  /** 手机端项目下拉选项：全部项目 + 全部启用项目 */
  const projectOptions = computed<Array<{ label: string; value: string }>>(() => [
    { label: '全部项目', value: '' },
    ...sports.value.map((item) => ({ label: item.name, value: item.id }))
  ])

  const statusRank = (status: MatchStatus) => {
    if (status === 'ONGOING') return 0
    if (status === 'NOT_STARTED') return 1
    return 2
  }

  const parseSortTime = (value?: string | null) => {
    if (!value) return 0
    const normalized = value.includes('T') ? value : value.replace(' ', 'T')
    const ts = new Date(normalized).getTime()
    return Number.isFinite(ts) ? ts : 0
  }

  /** 进行中排前面，其余未开始按开赛时间升序 */
  const scheduleMatches = computed(() =>
    [...matches.value].sort((a, b) => {
      const diff = statusRank(a.status) - statusRank(b.status)
      if (diff !== 0) return diff
      if (a.status === 'NOT_STARTED' && b.status === 'NOT_STARTED') {
        return parseSortTime(a.startTime) - parseSortTime(b.startTime)
      }
      return 0
    })
  )

  const betStatusClass = (status: BetStatus) => {
    if (status === 'WON') return 'h5-tag--primary'
    if (status === 'PENDING') return 'h5-tag--warn'
    if (status === 'REFUNDED') return 'h5-tag--info'
    return 'h5-tag--muted'
  }

  const shortTime = (value?: string | null) => {
    const text = formatDateTime(value)
    return text.length >= 16 ? text.slice(5) : text
  }

  let pollTimer: ReturnType<typeof setInterval> | null = null

  const loadConfig = async () => {
    try {
      const config = await fetchPublicConfig()
      if (config?.rakeRateBp) rakeRateBp.value = config.rakeRateBp
    } catch {
      // 拉取失败时使用默认 5% 抽水
    }
  }

  const loadSports = async () => {
    try {
      // 侧边栏/手机端项目下拉统一取全部启用项目（跨电竞/体育，不按分类过滤）
      sports.value = (await fetchPublicSports()) || []
    } catch {
      sports.value = []
    }
  }

  const buildQueryStatus = () => statusFilter.value || 'NOT_STARTED,ONGOING'

  const loadMatches = async (silent = false) => {
    if (!silent) loading.value = true
    try {
      const res = await fetchPublicMatches({
        sportId: sportId.value || undefined,
        status: buildQueryStatus(),
        page: 1,
        size: PAGE_SIZE
      })
      matches.value = res.records || []
      total.value = res.total || 0
      page.value = 1
    } catch {
      if (!silent) {
        matches.value = []
        total.value = 0
      }
    } finally {
      loading.value = false
    }
  }

  const handleDesktopChange = (event: MediaQueryListEvent) => {
    isDesktop.value = event.matches
    loadMatches()
  }

  const loadMore = async () => {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
    try {
      const nextPage = page.value + 1
      const res = await fetchPublicMatches({
        sportId: sportId.value || undefined,
        status: buildQueryStatus(),
        page: nextPage,
        size: PAGE_SIZE
      })
      matches.value = [...matches.value, ...(res.records || [])]
      total.value = res.total || 0
      page.value = nextPage
    } finally {
      loadingMore.value = false
    }
  }

  const loadRecentResults = async (silent = false) => {
    if (!silent) resultsLoading.value = true
    try {
      const res = await fetchPublicMatches({
        status: 'SETTLED',
        page: 1,
        size: 5
      })
      recentResults.value = res.records || []
    } catch {
      if (!silent) recentResults.value = []
    } finally {
      resultsLoading.value = false
    }
  }

  const loadRecentBets = async () => {
    if (!isLogin.value) {
      recentBets.value = []
      return
    }
    recentBetsLoading.value = true
    try {
      const res = await fetchMyBets({ page: 1, size: 8 })
      recentBets.value = res.records || []
    } catch {
      recentBets.value = []
    } finally {
      recentBetsLoading.value = false
    }
  }

  const refreshAll = (silent = false) => {
    loadMatches(silent)
    loadRecentResults(silent)
  }

  const selectSport = (id: string) => {
    sportId.value = id
    loadMatches()
  }

  const selectStatus = (value: '' | 'NOT_STARTED' | 'ONGOING') => {
    statusFilter.value = value
    loadMatches()
  }

  const handlePick = (payload: QuickPick) => {
    const block = matchBetBlockReason(payload.match.status, payload.match.startTime)
    if (block) {
      ElMessage.warning(block)
      return
    }
    if (payload.market.status !== 'OPEN') {
      ElMessage.warning('盘口已封盘，无法下注')
      return
    }
    if (payload.option.status !== 'ACTIVE') {
      ElMessage.warning('该选项已不可下注')
      return
    }
    if (!isLogin.value) {
      ElMessage.warning('请先登录后下注')
      router.push({ path: '/h5/login', query: { redirect: route.fullPath } })
      return
    }
    slip.value = payload
    railTab.value = 'slip'
  }

  const handlePlaced = () => {
    loadMatches(true)
    if (isDesktop.value) loadRecentBets()
  }

  watch(
    [isDesktop, isLogin],
    ([desktop]) => {
      if (desktop) loadRecentBets()
    },
    { immediate: true }
  )

  watch(railTab, (tab) => {
    if (tab === 'bets') loadRecentBets()
  })

  onMounted(() => {
    desktopQuery = window.matchMedia(DESKTOP_MEDIA)
    isDesktop.value = desktopQuery.matches
    desktopQuery.addEventListener('change', handleDesktopChange)

    loadConfig()
    loadSports()
    refreshAll()
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && !document.hidden) {
        refreshAll(true)
      }
    }, 30000)
  })

  onBeforeUnmount(() => {
    if (pollTimer) clearInterval(pollTimer)
    if (desktopQuery) desktopQuery.removeEventListener('change', handleDesktopChange)
  })
</script>

<style scoped>
  /* ==================== 赛程列表 ==================== */

  /* 宽屏：列表网格两列（subgrid 共享列宽）——左列赛程信息按全列表最长内容自适应，
     右列对阵区作为整体占满剩余宽度，保证上下赛程的赛程名、战队名与金额框严格对齐 */
  @media (width >= 900px) {
    .h5-match-list {
      display: grid;
      grid-template-columns: max-content minmax(0, 1fr);
      column-gap: 8px;
    }
  }

  /* ==================== 宽屏三栏 ==================== */

  /* 侧边栏卡片与列表项样式已提升至全局 sportbet-h5.scss（.h5-side-card / .h5-side-list / .h5-side-item），与资金流水页共用 */
  .h5-home__side,
  .h5-home__rail {
    position: sticky;
    top: 68px;
  }

  .h5-rail-tabs {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  .h5-rail-tab-list {
    display: grid;
    flex: 1;
    grid-template-columns: repeat(2, 1fr);
    gap: 4px;
    padding: 3px;
    background: var(--h5-bg-2);
    border: 1px solid var(--h5-border);
    border-radius: 10px;
  }

  .h5-rail-tab {
    padding: 6px 0;
    font-size: 12px;
    font-weight: 600;
    color: var(--h5-muted);
    text-align: center;
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 8px;
    transition: all 0.2s;
  }

  .h5-rail-tab.is-active {
    color: #04120c;
    background: linear-gradient(135deg, var(--h5-primary-2), var(--h5-primary));
  }

  .h5-rail-clear {
    padding: 3px 9px;
    font-size: 12px;
    font-weight: 600;
    color: var(--h5-muted);
    cursor: pointer;
    background: var(--h5-bg-2);
    border: 1px solid var(--h5-border);
    border-radius: 999px;
  }

  .h5-rail-more {
    padding-top: 10px;
    margin-top: 4px;
    text-align: center;
    border-top: 1px dashed var(--h5-border);
  }

  .h5-rail-empty {
    padding: 22px 12px;
    line-height: 1.7;
  }

  /* 右栏投注单去掉弹层内边距，适配卡片 */
  .h5-rail-slip :deep(.h5-sheet__body) {
    padding: 0;
    overflow: visible;
  }

  .h5-rail-slip :deep(.h5-sheet__foot) {
    padding: 10px 0 0;
    margin-top: 10px;
    border-top: 1px solid var(--h5-border);
  }

  .h5-card-link {
    font-size: 12px;
    font-weight: 600;
    color: var(--h5-primary-2);
    text-decoration: none;
  }

  .h5-bet-item {
    display: block;
    padding: 9px 0;
    color: inherit;
    text-decoration: none;
    border-bottom: 1px dashed var(--h5-border);
  }

  .h5-bet-item:last-child {
    border-bottom: 0;
  }

  .h5-bet-item__head {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 4px;
  }

  .h5-bet-item__match {
    overflow: hidden;
    font-size: 13px;
    font-weight: 600;
    color: #fff;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-bet-item__meta {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
    color: var(--h5-text-2);
  }

  .h5-bet-item__pick {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-bet-item__time {
    margin-top: 2px;
    font-size: 11px;
    color: var(--h5-muted);
  }
</style>
