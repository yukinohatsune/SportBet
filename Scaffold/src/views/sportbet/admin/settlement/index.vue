<template>
  <div class="sb-page">
    <ElCard class="sb-filter-card" shadow="never">
      <ElForm :inline="true" class="sb-filter-form" @submit.prevent>
        <ElFormItem label="待结算赛事">
          <ElSelect
            v-model="selectedMatchId"
            filterable
            placeholder="选择已结束（待结算）赛事"
            style="width: 420px"
            :loading="matchLoading"
            @change="handleMatchChange"
          >
            <ElOption
              v-for="item in pendingMatches"
              :key="item.id"
              :label="matchLabel(item)"
              :value="item.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton
            type="primary"
            :loading="detailLoading"
            :disabled="!selectedMatchId"
            @click="loadDetail"
          >
            刷新赛事
          </ElButton>
          <ElButton :loading="matchLoading" @click="loadPendingMatches">刷新列表</ElButton>
          <ElButton @click="goMatches">返回赛事管理</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <ElEmpty
      v-if="!selectedMatchId && !detailLoading"
      description="请选择一场「已结束（待结算）」的赛事开始录入赛果与结算"
    />

    <template v-if="detail">
      <ElCard shadow="never">
        <div class="match-head">
          <div>
            <div class="match-head__title">
              {{ detail.name }}
              <ElTag
                :type="MATCH_STATUS_TAG[detail.status] || 'info'"
                size="small"
                style="margin-left: 8px"
              >
                {{ MATCH_STATUS_LABEL[detail.status] || detail.status }}
              </ElTag>
              <ElTag v-if="detail.settleType" size="small" effect="plain" style="margin-left: 6px">
                {{ detail.settleType === 'AUTO' ? '自动结算' : '人工结算' }}
              </ElTag>
            </div>
            <div class="match-head__meta">
              <span>{{ CATEGORY_LABEL[detail.category] || detail.category }}</span>
              <span>·</span>
              <span>{{ detail.sportName || sportName(detail.sportId) }}</span>
              <span>·</span>
              <span>{{ FORMAT_LABEL[detail.format] || detail.format }}</span>
              <span>·</span>
              <span>开赛 {{ formatDateTime(detail.startTime) }}</span>
              <span>·</span>
              <span>来源 {{ DATA_SOURCE_LABEL[detail.dataSource] || detail.dataSource }}</span>
              <template v-if="detail.settledAt">
                <span>·</span>
                <span>结算于 {{ formatDateTime(detail.settledAt, true) }}</span>
              </template>
            </div>
          </div>
          <div class="teams">
            <span>{{ detail.homeTeam }}</span>
            <span class="vs">VS</span>
            <span>{{ detail.awayTeam }}</span>
          </div>
        </div>

        <ElAlert
          v-if="detail.abnormalReason"
          type="error"
          :closable="false"
          show-icon
          style="margin-top: 12px"
          :title="`异常提示：${detail.abnormalReason}（请人工核对比分与命中选项后再结算）`"
        />

        <div class="score-panel">
          <div class="score-panel__title">最终比分</div>
          <div class="score-panel__body">
            <span class="team-label">{{ detail.homeTeam }}</span>
            <ElInputNumber
              v-model="scoreForm.homeScore"
              :min="0"
              :max="99"
              controls-position="right"
              :disabled="isSettled || isCanceled"
            />
            <span class="colon">:</span>
            <ElInputNumber
              v-model="scoreForm.awayScore"
              :min="0"
              :max="99"
              controls-position="right"
              :disabled="isSettled || isCanceled"
            />
            <span class="team-label">{{ detail.awayTeam }}</span>
            <ElButton v-if="isSettled" size="small" @click="applyGuessFromScore(false)">
              按比分重新预选命中选项
            </ElButton>
            <template v-else-if="!isCanceled">
              <ElButton type="primary" :loading="scoreSaving" @click="saveScore">
                保存比分
              </ElButton>
              <ElButton
                v-if="detail.status !== 'FINISHED'"
                type="warning"
                plain
                :loading="statusUpdating"
                @click="markFinished"
              >
                标记为「已结束（待结算）」
              </ElButton>
              <ElButton size="small" @click="applyGuessFromScore(true)"> 按比分自动预选 </ElButton>
            </template>
          </div>
          <div class="sb-muted" style="margin-top: 8px">
            结算前请确认最终比分正确；结算后不可逆，如需纠正只能通过人工调账处理。
          </div>
          <div
            v-if="unplayedMarketCount > 0"
            class="sb-muted"
            style="margin-top: 6px; color: var(--el-color-warning)"
          >
            按当前最终比分实际进行 {{ playedGames }} 局，有 {{ unplayedMarketCount }}
            个小盘口未进行，结算时将自动流局全额退款。
          </div>
        </div>
      </ElCard>

      <ElCard shadow="never" class="sb-table-card">
        <div class="sb-toolbar">
          <div class="sb-toolbar-left">
            <span class="section-title">盘口命中选项确认</span>
            <ElTag v-if="isSettled" type="success" size="small">已结算</ElTag>
            <ElTag v-else-if="isCanceled" type="danger" size="small">已取消（全部流局）</ElTag>
          </div>
          <div class="sb-toolbar-right">
            <ElButton
              v-if="!isSettled && !isCanceled"
              type="primary"
              :loading="previewLoading"
              @click="handlePreview"
            >
              预览结算
            </ElButton>
          </div>
        </div>
        <div class="sb-tip">
          每个盘口需指定唯一命中选项，或标记「流局」（无人猜中 / 无对手盘 / 无法判定）。
          小盘口（各小局胜负盘）不参与按比分自动预选，需人工判定；小盘口所属小局若未进行（如 BO5 3:0
          提前结束的第 4、5 局），将自动标记为「未进行·流局」且不可改选。
          点击「预览结算」查看派奖测算，确认无误后再执行结算；扫描 /
          同步赛事通常由系统在确认窗口后自动结算，此处用于人工补录与异常处理。
        </div>

        <div v-if="!detail.markets?.length" class="sb-muted" style="padding: 12px 0">
          该赛事暂无盘口。
        </div>

        <div
          v-for="market in detail.markets || []"
          :key="market.id"
          class="market-block"
          :class="{
            'market-block--locked': market.status === 'SETTLED' || market.status === 'VOID',
            'market-block--unplayed':
              isUnplayedMarket(market) && market.status !== 'SETTLED' && market.status !== 'VOID'
          }"
        >
          <div class="market-block__head">
            <span class="market-block__title">{{ marketDisplayTitle(market) }}</span>
            <ElTag :type="marketTag(market.status)" size="small">
              {{ MARKET_STATUS_LABEL[market.status] || market.status }}
            </ElTag>
            <span class="sb-muted">
              总池（净）<b class="sb-money">{{ fenToYuan(market.totalPool, true) }}</b>
            </span>
            <ElTag
              v-if="market.status === 'SETTLED' && market.winningOptionId"
              type="success"
              size="small"
              effect="plain"
            >
              已命中：{{ optionText(market, market.winningOptionId) }}
            </ElTag>
            <ElTag v-if="market.status === 'VOID'" type="warning" size="small" effect="plain">
              已流局退款
            </ElTag>
            <ElTag
              v-if="
                isUnplayedMarket(market) && market.status !== 'SETTLED' && market.status !== 'VOID'
              "
              type="warning"
              size="small"
              effect="plain"
            >
              未进行·流局
            </ElTag>
          </div>
          <ElRadioGroup
            v-if="market.status !== 'SETTLED' && market.status !== 'VOID'"
            v-model="choices[market.id]"
            class="option-radios"
            :disabled="
              isSettled || isCanceled || detail.status !== 'FINISHED' || isUnplayedMarket(market)
            "
          >
            <ElRadio
              v-for="option in orderedOptions(market)"
              :key="option.id"
              :value="option.id"
              border
              class="option-radio"
            >
              <span class="option-radio__value">{{ option.optionValue }}</span>
              <span class="sb-muted"> 池 {{ fenToYuan(option.poolAmount, true) }} </span>
            </ElRadio>
            <ElRadio :value="VOID_VALUE" border class="option-radio option-radio--void">
              <span class="option-radio__value">流局（全额退款）</span>
            </ElRadio>
          </ElRadioGroup>
          <div
            v-if="
              isUnplayedMarket(market) &&
              !isSettled &&
              !isCanceled &&
              market.status !== 'SETTLED' &&
              market.status !== 'VOID'
            "
            class="sb-muted"
          >
            所属第 {{ market.gameNo }} 局未进行（最终比分实际进行 {{ playedGames ?? 0 }}
            局），结算时将自动按流局全额退款处理。
          </div>
          <div v-if="detail.status !== 'FINISHED' && !isSettled && !isCanceled" class="sb-muted">
            赛事状态需为「已结束（待结算）」后才能选择命中选项（请先保存比分并标记已结束）。
          </div>
        </div>
      </ElCard>
    </template>

    <!-- 结算预览 -->
    <ElDialog v-model="previewVisible" title="结算预览（未落库）" width="860px" destroy-on-close>
      <template v-if="preview">
        <div v-if="preview.homeScore != null && preview.awayScore != null" class="preview-score">
          最终比分：<b
            >{{ detail?.homeTeam }} {{ preview.homeScore }} : {{ preview.awayScore }}
            {{ detail?.awayTeam }}</b
          >
        </div>
        <ElTable :data="preview.markets || []" border stripe>
          <ElTableColumn label="盘口" width="160">
            <template #default="{ row }">
              {{
                row.marketTitle || MARKET_TYPE_LABEL[row.marketType as MarketType] || row.marketType
              }}
            </template>
          </ElTableColumn>
          <ElTableColumn label="命中选项" min-width="130">
            <template #default="{ row }">
              <ElTag v-if="row.void" type="warning" size="small">流局退款</ElTag>
              <span v-else class="sb-money">{{ row.winningOptionValue || '-' }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="注单数" width="80" align="center">
            <template #default="{ row }">{{ row.orderCount }}</template>
          </ElTableColumn>
          <ElTableColumn label="总池（净）" width="120" align="right">
            <template #default="{ row }">{{ fenToYuan(row.totalPool, true) }}</template>
          </ElTableColumn>
          <ElTableColumn label="命中池" width="120" align="right">
            <template #default="{ row }">{{ fenToYuan(row.winnerPool, true) }}</template>
          </ElTableColumn>
          <ElTableColumn label="负方池" width="120" align="right">
            <template #default="{ row }">{{ fenToYuan(row.loserPool, true) }}</template>
          </ElTableColumn>
          <ElTableColumn label="派奖合计" width="120" align="right">
            <template #default="{ row }">
              <span class="sb-money sb-money--out">{{ fenToYuan(row.payoutTotal, true) }}</span>
            </template>
          </ElTableColumn>
        </ElTable>
        <div class="sb-tip" style="margin-top: 14px">
          以上为按当前注单与命中选项测算的派奖结果（向下取整到分，分位零头归平台）。
          执行结算后将：派奖入账（中奖注单）、按注单下注额 1:1
          抵扣用户待打码金额（流局退款注单不抵扣）、
          更新注单与盘口状态、赛事置为「已结算」。结算不可逆、不可重复。
        </div>
      </template>
      <template #footer>
        <ElButton @click="previewVisible = false">返回修改</ElButton>
        <ElButton type="danger" :loading="settling" @click="handleExecute">确认执行结算</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { useRoute, useRouter } from 'vue-router'
  import {
    executeSettlement,
    fetchAdminMatchDetail,
    fetchAdminMatches,
    fetchAdminSports,
    previewSettlement,
    updateMatchResult,
    updateMatchStatus
  } from '@/api/sportbet-admin'
  import type {
    Market,
    MarketOption,
    MarketStatus,
    MarketType,
    MatchDetail,
    MatchItem,
    SettleMarketChoice,
    SettlePreview,
    SportItem
  } from '@/types/sportbet'
  import {
    CATEGORY_LABEL,
    DATA_SOURCE_LABEL,
    FORMAT_LABEL,
    MARKET_STATUS_LABEL,
    MARKET_TYPE_LABEL,
    MATCH_STATUS_LABEL,
    MATCH_STATUS_TAG,
    fenToYuan,
    formatDateTime,
    isSmallMarketType,
    marketDisplayTitle,
    playedGameCount
  } from '@/utils/sportbet'

  defineOptions({ name: 'MatchSettlement' })

  const VOID_VALUE = '__VOID__'

  const route = useRoute()
  const router = useRouter()

  const matchLoading = ref(false)
  const detailLoading = ref(false)
  const scoreSaving = ref(false)
  const statusUpdating = ref(false)
  const previewLoading = ref(false)
  const settling = ref(false)

  const pendingMatches = ref<MatchItem[]>([])
  const sports = ref<SportItem[]>([])
  const selectedMatchId = ref('')
  const detail = ref<MatchDetail | null>(null)
  const scoreForm = reactive<{ homeScore: number | undefined; awayScore: number | undefined }>({
    homeScore: undefined,
    awayScore: undefined
  })
  const choices = reactive<Record<string, string>>({})

  const previewVisible = ref(false)
  const preview = ref<SettlePreview | null>(null)

  const isSettled = computed(() => detail.value?.status === 'SETTLED')
  const isCanceled = computed(() => detail.value?.status === 'CANCELED')

  const sportName = (id: string) => sports.value.find((item) => item.id === id)?.name || '-'

  const matchLabel = (item: MatchItem) => {
    const score =
      item.homeScore != null && item.awayScore != null
        ? `（${item.homeScore}:${item.awayScore}）`
        : '（比分未录入）'
    return `${item.name} ${item.homeTeam} vs ${item.awayTeam}${score}`
  }

  const marketTag = (status: MarketStatus): 'success' | 'warning' | 'info' | 'danger' => {
    if (status === 'OPEN') return 'success'
    if (status === 'CLOSED') return 'warning'
    if (status === 'SETTLED') return 'info'
    return 'danger'
  }

  const optionText = (market: Market, optionId?: string | null) =>
    (market.options || []).find((item) => item.id === optionId)?.optionValue || '-'

  const orderedOptions = (market: Market) =>
    [...(market.options || [])].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))

  /** 按已保存最终比分推导的实际进行局数（FULL / 比分未录入 为 null） */
  const playedGames = computed(() => {
    const d = detail.value
    if (!d) return null
    return playedGameCount(d.format, d.homeScore, d.awayScore)
  })

  /** 小盘口所属小局未进行（如 BO5 3:0 提前结束后的第 4、5 局）：强制流局 */
  const isUnplayedMarket = (
    market: Market,
    homeScore?: number | null,
    awayScore?: number | null
  ): boolean => {
    const d = detail.value
    if (!d || market.gameNo == null || market.gameNo <= 0) return false
    const home = homeScore === undefined ? d.homeScore : homeScore
    const away = awayScore === undefined ? d.awayScore : awayScore
    const played = playedGameCount(d.format, home, away)
    return played != null && market.gameNo > played
  }

  const unplayedMarketCount = computed(() => {
    if (!detail.value || playedGames.value == null) return 0
    return (detail.value.markets || []).filter(
      (market) =>
        market.status !== 'SETTLED' && market.status !== 'VOID' && isUnplayedMarket(market)
    ).length
  })

  const loadPendingMatches = async () => {
    matchLoading.value = true
    try {
      const res = await fetchAdminMatches({ status: 'FINISHED', page: 1, size: 100 })
      pendingMatches.value = res.records || []
    } finally {
      matchLoading.value = false
    }
  }

  const loadSports = async () => {
    try {
      const res = await fetchAdminSports({ page: 1, size: 200 })
      sports.value = res.records || []
    } catch {
      sports.value = []
    }
  }

  const guessOptionId = (
    market: Market,
    homeScore?: number | null,
    awayScore?: number | null
  ): string => {
    if (homeScore == null || awayScore == null) return ''
    const options = orderedOptions(market)
    const team1 = (detail.value?.homeTeam || '').trim().toLowerCase()
    const team2 = (detail.value?.awayTeam || '').trim().toLowerCase()

    if (market.type === 'WINNER') {
      const code = homeScore > awayScore ? 'TEAM1' : homeScore < awayScore ? 'TEAM2' : 'DRAW'
      const keywords =
        code === 'TEAM1'
          ? [team1, '队伍一']
          : code === 'TEAM2'
            ? [team2, '队伍二']
            : ['平', '平局', 'draw']
      const valueOf = (item: MarketOption) => (item.optionValue || '').trim().toLowerCase()
      const matched =
        options.find((item) => (item.optionCode || '').toUpperCase() === code) ||
        options.find((item) => {
          const value = valueOf(item)
          return !!value && keywords.some((keyword) => keyword && value === keyword)
        }) ||
        options.find((item) => {
          const value = valueOf(item)
          return !!value && keywords.some((keyword) => keyword && value.includes(keyword))
        })
      if (matched) return matched.id
      // 未配置平局却出现平局 → 流局
      if (code === 'DRAW') return VOID_VALUE
      return ''
    }

    // 小盘口（各小局胜负盘）不参与按比分自动预选，由管理员手动判定
    if (isSmallMarketType(market.type)) return ''

    // 比分盘：精确比分优先，其次「其他」
    const exact = `${homeScore}:${awayScore}`
    const exactMatched = options.find((item) => (item.optionValue || '').trim() === exact)
    if (exactMatched) return exactMatched.id
    const other = options.find((item) => (item.optionValue || '').trim() === '其他')
    if (other) return other.id
    return VOID_VALUE
  }

  const fillChoices = () => {
    Object.keys(choices).forEach((key) => delete choices[key])
    const markets = detail.value?.markets || []
    markets.forEach((market) => {
      if (market.status === 'SETTLED' || market.status === 'VOID') return
      if (isUnplayedMarket(market)) {
        choices[market.id] = VOID_VALUE
        return
      }
      if (market.winningOptionId) {
        choices[market.id] = market.winningOptionId
        return
      }
      if (detail.value?.status === 'FINISHED') {
        choices[market.id] = guessOptionId(market, detail.value.homeScore, detail.value.awayScore)
      }
    })
  }

  const applyGuessFromScore = (notify: boolean) => {
    if (!detail.value) return
    if (scoreForm.homeScore == null || scoreForm.awayScore == null) {
      if (notify) ElMessage.warning('请先填写最终比分')
      return
    }
    ;(detail.value.markets || []).forEach((market) => {
      if (market.status === 'SETTLED' || market.status === 'VOID') return
      if (isUnplayedMarket(market, scoreForm.homeScore, scoreForm.awayScore)) {
        choices[market.id] = VOID_VALUE
        return
      }
      choices[market.id] = guessOptionId(market, scoreForm.homeScore, scoreForm.awayScore)
    })
    if (notify) ElMessage.success('已按比分预选命中选项，请核对后预览结算')
  }

  const loadDetail = async () => {
    if (!selectedMatchId.value) {
      detail.value = null
      return
    }
    detailLoading.value = true
    try {
      const data = await fetchAdminMatchDetail(selectedMatchId.value)
      detail.value = data
      scoreForm.homeScore = data.homeScore ?? undefined
      scoreForm.awayScore = data.awayScore ?? undefined
      fillChoices()
    } finally {
      detailLoading.value = false
    }
  }

  const handleMatchChange = (id: string) => {
    router.replace({ path: route.path, query: { matchId: id } })
    loadDetail()
  }

  const goMatches = () => router.push('/sportbet/matches')

  const saveScore = async () => {
    if (!detail.value) return
    if (scoreForm.homeScore == null || scoreForm.awayScore == null) {
      ElMessage.warning('请填写完整的最终比分')
      return
    }
    scoreSaving.value = true
    try {
      await updateMatchResult(detail.value.id, {
        homeScore: Number(scoreForm.homeScore),
        awayScore: Number(scoreForm.awayScore)
      })
      ElMessage.success('最终比分已保存')
      await loadDetail()
    } finally {
      scoreSaving.value = false
    }
  }

  const markFinished = async () => {
    if (!detail.value) return
    if (scoreForm.homeScore == null || scoreForm.awayScore == null) {
      ElMessage.warning('请先填写并保存最终比分')
      return
    }
    try {
      await ElMessageBox.confirm(
        '确定将该赛事标记为「已结束（待结算）」吗？标记后盘口封盘，可进行赛果确认与结算。',
        '标记已结束',
        { type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    statusUpdating.value = true
    try {
      await updateMatchStatus(detail.value.id, 'FINISHED')
      ElMessage.success('赛事已标记为已结束')
      await loadDetail()
      await loadPendingMatches()
    } finally {
      statusUpdating.value = false
    }
  }

  const collectChoices = (): SettleMarketChoice[] | null => {
    if (!detail.value) return null
    const markets = (detail.value.markets || []).filter(
      (market) => market.status !== 'SETTLED' && market.status !== 'VOID'
    )
    if (!markets.length) {
      ElMessage.warning('没有可结算的盘口')
      return null
    }
    const result: SettleMarketChoice[] = []
    for (const market of markets) {
      if (isUnplayedMarket(market)) {
        result.push({ marketId: market.id, void: true })
        continue
      }
      const value = choices[market.id]
      if (!value) {
        ElMessage.warning(`请为「${marketDisplayTitle(market)}」选择命中选项或标记流局`)
        return null
      }
      if (value === VOID_VALUE) {
        result.push({ marketId: market.id, void: true })
      } else {
        result.push({ marketId: market.id, winningOptionId: value })
      }
    }
    return result
  }

  const handlePreview = async () => {
    if (!detail.value) return
    if (detail.value.status !== 'FINISHED') {
      ElMessage.warning('仅「已结束（待结算）」的赛事可进行结算，请先确认状态与比分')
      return
    }
    if (scoreForm.homeScore == null || scoreForm.awayScore == null) {
      ElMessage.warning('请先录入并保存最终比分')
      return
    }
    const payload = collectChoices()
    if (!payload) return
    previewLoading.value = true
    try {
      preview.value = await previewSettlement(detail.value.id, payload)
      previewVisible.value = true
    } finally {
      previewLoading.value = false
    }
  }

  const handleExecute = async () => {
    if (!detail.value) return
    const payload = collectChoices()
    if (!payload) return
    const marketSummary = (detail.value.markets || [])
      .filter((market) => market.status !== 'SETTLED' && market.status !== 'VOID')
      .map((market) => {
        const value = choices[market.id]
        const text = isUnplayedMarket(market)
          ? '未进行·流局退款'
          : value === VOID_VALUE
            ? '流局退款'
            : optionText(market, value)
        return `【${marketDisplayTitle(market)}】${text}`
      })
      .join('；')
    try {
      await ElMessageBox.confirm(
        `赛事：${detail.value.homeTeam} ${scoreForm.homeScore}:${scoreForm.awayScore} ${detail.value.awayTeam}
命中结果：${marketSummary}
结算后将立即派奖 / 流局退款并抵扣待打码金额，且不可逆、不可重复。确认执行结算吗？`,
        '二次确认：执行结算',
        {
          type: 'warning',
          confirmButtonText: '确认结算',
          cancelButtonText: '取消',
          dangerouslyUseHTMLString: false
        }
      )
    } catch {
      return
    }
    settling.value = true
    try {
      await executeSettlement(detail.value.id, payload)
      ElMessage.success('结算完成')
      previewVisible.value = false
      await Promise.all([loadDetail(), loadPendingMatches()])
    } finally {
      settling.value = false
    }
  }

  const applyRouteMatch = async () => {
    const id = typeof route.query.matchId === 'string' ? route.query.matchId : ''
    if (!id) return
    selectedMatchId.value = id
    // 确保待结算列表包含当前赛事（便于回显标题）
    if (!pendingMatches.value.some((item) => item.id === id)) {
      try {
        const data = await fetchAdminMatchDetail(id)
        pendingMatches.value = [
          {
            id: data.id,
            category: data.category,
            sportId: data.sportId,
            sportName: data.sportName,
            name: data.name,
            homeTeam: data.homeTeam,
            awayTeam: data.awayTeam,
            format: data.format,
            startTime: data.startTime,
            status: data.status,
            homeScore: data.homeScore,
            awayScore: data.awayScore,
            dataSource: data.dataSource
          },
          ...pendingMatches.value
        ]
      } catch {
        // 忽略
      }
    }
    await loadDetail()
  }

  onMounted(async () => {
    await Promise.all([loadPendingMatches(), loadSports()])
    await applyRouteMatch()
  })
</script>

<style scoped>
  .match-head {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    align-items: center;
    justify-content: space-between;
  }

  .match-head__title {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
    font-size: 16px;
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .match-head__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-top: 8px;
    font-size: 13px;
    color: var(--art-gray-500);
  }

  .teams {
    display: flex;
    gap: 10px;
    align-items: center;
    font-size: 17px;
    font-weight: 700;
    color: var(--art-gray-800);
  }

  .teams .vs {
    font-size: 12px;
    font-weight: 500;
    color: var(--art-gray-400);
  }

  .score-panel {
    padding: 14px 16px;
    margin-top: 14px;
    background: var(--art-gray-100);
    border-radius: 8px;
  }

  .score-panel__title {
    margin-bottom: 10px;
    font-size: 13px;
    font-weight: 600;
    color: var(--art-gray-700);
  }

  .score-panel__body {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .score-panel__body .colon {
    font-size: 18px;
    font-weight: 700;
    color: var(--art-gray-500);
  }

  .team-label {
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .section-title {
    font-size: 15px;
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .market-block {
    padding: 14px 16px;
    border: 1px solid var(--art-gray-200);
    border-radius: 10px;
  }

  .market-block + .market-block {
    margin-top: 12px;
  }

  .market-block--locked {
    background: var(--art-gray-100);
  }

  .market-block--unplayed {
    background: var(--el-color-warning-light-9);
  }

  .market-block__head {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    margin-bottom: 12px;
  }

  .market-block__title {
    font-size: 15px;
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .option-radios {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .option-radio {
    height: auto;
    padding: 8px 14px;
    margin-right: 0 !important;
    border-radius: 8px;
  }

  .option-radio__value {
    margin-right: 8px;
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .option-radio--void {
    border-style: dashed;
  }

  .preview-score {
    padding: 8px 12px;
    margin-bottom: 12px;
    font-size: 14px;
    color: var(--art-gray-700);
    background: var(--art-gray-100);
    border-radius: 6px;
  }
</style>
