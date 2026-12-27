<template>
  <div class="h5-match-row" @click="goDetail">
    <!-- 赛事信息：第一行项目 + 联赛，第二行状态/时间 + 赛制 -->
    <div class="h5-match-row__info">
      <div class="h5-match-row__league">
        <span class="h5-match-row__sport">{{ sportLabel }}</span>
        <span v-if="leagueLabel" class="h5-match-row__name" :title="leagueLabel">
          {{ leagueLabel }}
        </span>
      </div>
      <div class="h5-match-row__sub">
        <span v-if="match.status === 'ONGOING'" class="h5-live">
          <span class="h5-live__dot"></span>
          LIVE
        </span>
        <span v-else-if="match.status === 'NOT_STARTED'" class="h5-match-row__time">
          {{ startText }}
        </span>
        <span v-else class="h5-tag" :class="statusClass">
          {{ MATCH_STATUS_LABEL[match.status] || match.status }}
        </span>
        <span class="h5-match-row__format">{{ FORMAT_LABEL[match.format] || match.format }}</span>
      </div>
    </div>

    <!-- 对阵：队伍一框 [队名 | 金额] — VS/平局 — 队伍二框 [金额 | 队名]（左右对称）
         两侧框等大等宽，所有卡片共享列宽保证上下完全对齐 -->
    <div class="h5-match-row__teams">
      <button
        type="button"
        class="h5-team is-team1"
        :class="{ 'is-pickable': team1Side.pickable, 'is-locked': !team1Side.pickable }"
        :title="
          team1Side.blockReason || `下注「${team1Side.option?.optionValue || team1Side.name}」`
        "
        @click.stop="handleSideClick(team1Side)"
      >
        <span class="h5-team__name" :title="team1Side.name">{{ team1Side.name }}</span>
        <span class="h5-team__pool">{{ team1Side.pool }}</span>
      </button>

      <div class="h5-match-row__mid">
        <span class="h5-match-row__vs" :class="{ 'is-score': showScore }">{{ centerText }}</span>
        <button
          v-if="drawOption"
          type="button"
          class="h5-draw"
          :class="{ 'is-pickable': drawPickable, 'is-locked': !drawPickable }"
          :title="drawBlockReason || `下注「${drawOption.optionValue || '平局'}」`"
          @click.stop="handleDrawClick"
        >
          平 {{ drawPool }}
        </button>
      </div>

      <button
        type="button"
        class="h5-team is-team2"
        :class="{ 'is-pickable': team2Side.pickable, 'is-locked': !team2Side.pickable }"
        :title="
          team2Side.blockReason || `下注「${team2Side.option?.optionValue || team2Side.name}」`
        "
        @click.stop="handleSideClick(team2Side)"
      >
        <span class="h5-team__pool">{{ team2Side.pool }}</span>
        <span class="h5-team__name" :title="team2Side.name">{{ team2Side.name }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
  import type { Market, MarketOption, MatchItem } from '@/types/sportbet'
  import {
    CATEGORY_LABEL,
    FORMAT_LABEL,
    MATCH_STATUS_LABEL,
    fenToYuan,
    formatDateTime,
    matchBetBlockReason
  } from '@/utils/sportbet'

  defineOptions({ name: 'H5MatchRow' })

  const props = defineProps<{
    match: MatchItem
  }>()

  const emit = defineEmits<{
    (e: 'pick', payload: { match: MatchItem; market: Market; option: MarketOption }): void
  }>()

  interface SideSlot {
    name: string
    pool: string
    option: MarketOption | null
    blockReason: string
    pickable: boolean
  }

  const router = useRouter()

  const startText = computed(() => {
    const text = formatDateTime(props.match.startTime)
    return text.length >= 16 ? text.slice(5) : text
  })

  const showScore = computed(() => {
    const m = props.match
    if (m.homeScore == null || m.awayScore == null) return false
    return m.status === 'ONGOING' || m.status === 'FINISHED' || m.status === 'SETTLED'
  })

  const leagueLabel = computed(() => (props.match.leagueName || '').trim())

  /** 项目名完整展示，不做简写（如 DOTA2、英雄联盟） */
  const sportLabel = computed(
    () => props.match.sportName || CATEGORY_LABEL[props.match.category] || '赛事'
  )

  const statusClass = computed(() => {
    const status = props.match.status
    if (status === 'SETTLED') return 'h5-tag--muted'
    if (status === 'FINISHED') return 'h5-tag--info'
    if (status === 'CANCELED') return 'h5-tag--danger'
    return 'h5-tag--warn'
  })

  /** 胜负盘（首页快捷下注入口） */
  const winnerMarket = computed(
    () => (props.match.markets || []).find((market) => market.type === 'WINNER') || null
  )

  const normalizeOptionText = (value?: string | null): string => (value || '').trim().toLowerCase()

  /**
   * 匹配胜负盘选项：优先按选项代码（TEAM1 / TEAM2 / DRAW），
   * 其次按队伍名 / 「平」关键词兼容人工维护的选项
   */
  const findOption = (
    code: 'TEAM1' | 'TEAM2' | 'DRAW',
    teamName: string,
    order: number
  ): MarketOption | null => {
    const market = winnerMarket.value
    if (!market) return null
    const options = market.options || []
    const byCode = options.find((option) => (option.optionCode || '').toUpperCase() === code)
    if (byCode) return byCode
    const targetName = normalizeOptionText(teamName)
    const byName = targetName
      ? options.find((option) => normalizeOptionText(option.optionValue) === targetName)
      : undefined
    if (byName) return byName
    if (code === 'DRAW') {
      return options.find((option) => (option.optionValue || '').includes('平')) || null
    }
    const otherName = normalizeOptionText(
      code === 'TEAM1' ? props.match.awayTeam : props.match.homeTeam
    )
    const candidates = options.filter((option) => {
      const value = normalizeOptionText(option.optionValue)
      return value !== otherName && !value.includes('平')
    })
    return candidates[order] || null
  }

  const blockReasonOf = (option: MarketOption | null): string => {
    const market = winnerMarket.value
    if (!market || !option) return '暂无可下注盘口'
    const block = matchBetBlockReason(props.match.status, props.match.startTime)
    if (block) return block
    if (market.status !== 'OPEN') return '盘口已封盘，无法下注'
    if (option.status !== 'ACTIVE') return '该选项已不可下注'
    return ''
  }

  /** 下注金额（分 → 千分位元，整数不带小数） */
  const formatPool = (fen?: number | null): string => {
    const yuan = Number(fenToYuan(fen ?? 0))
    return `¥${yuan.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
  }

  const buildSide = (name: string, code: 'TEAM1' | 'TEAM2', order: number): SideSlot => {
    const option = findOption(code, name, order)
    const blockReason = blockReasonOf(option)
    return {
      name,
      pool: option ? formatPool(option.poolAmount) : '-',
      option,
      blockReason,
      pickable: !!option && !blockReason
    }
  }

  const team1Side = computed<SideSlot>(() => buildSide(props.match.homeTeam, 'TEAM1', 0))
  const team2Side = computed<SideSlot>(() => buildSide(props.match.awayTeam, 'TEAM2', 1))

  const drawOption = computed(() => findOption('DRAW', '', -1))
  const drawBlockReason = computed(() => blockReasonOf(drawOption.value))
  const drawPickable = computed(() => !!drawOption.value && !drawBlockReason.value)
  const drawPool = computed(() => (drawOption.value ? formatPool(drawOption.value.poolAmount) : ''))

  const centerText = computed(() =>
    showScore.value ? `${props.match.homeScore ?? 0} : ${props.match.awayScore ?? 0}` : 'VS'
  )

  const pickOption = (option: MarketOption) => {
    const market = winnerMarket.value
    if (!market) return
    emit('pick', { match: props.match, market, option })
  }

  const handleSideClick = (side: SideSlot) => {
    if (side.pickable && side.option) {
      pickOption(side.option)
    } else {
      goDetail()
    }
  }

  const handleDrawClick = () => {
    if (drawPickable.value && drawOption.value) {
      pickOption(drawOption.value)
    } else {
      goDetail()
    }
  }

  const goDetail = () => {
    router.push(`/h5/match/${props.match.id}`)
  }
</script>

<style scoped>
  .h5-match-row {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px 12px;
    margin-bottom: 8px;
    cursor: pointer;
    background: var(--h5-card);
    border: 1px solid var(--h5-border);
    border-radius: 12px;
    transition: border-color 0.2s;
  }

  .h5-match-row:hover {
    border-color: var(--h5-border-strong);
  }

  .h5-match-row__info {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .h5-match-row__league {
    display: flex;
    gap: 5px;
    align-items: center;
    min-width: 0;
  }

  .h5-match-row__sport {
    flex-shrink: 0;
    padding: 1px 5px;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.5;
    color: var(--h5-primary-2);
    background: rgb(16 185 129 / 14%);
    border-radius: 5px;
  }

  .h5-match-row__name {
    overflow: hidden;
    font-size: 13px;
    font-weight: 700;
    color: var(--h5-text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-match-row__sub {
    display: flex;
    gap: 5px;
    align-items: center;
    min-width: 0;
  }

  .h5-match-row__time {
    font-size: 11px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--h5-text-2);
  }

  .h5-match-row__format {
    flex-shrink: 0;
    padding: 0 5px;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.5;
    color: var(--h5-muted);
    background: var(--h5-bg-2);
    border-radius: 5px;
  }

  /* LIVE 徽标 */
  .h5-live {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    padding: 1px 6px;
    font-size: 10px;
    font-weight: 800;
    color: #fff;
    letter-spacing: 0.6px;
    background: #e11d48;
    border-radius: 999px;
  }

  .h5-live__dot {
    width: 5px;
    height: 5px;
    background: #fff;
    border-radius: 50%;
    animation: h5-live-blink 1.2s ease-in-out infinite;
  }

  @keyframes h5-live-blink {
    0%,
    100% {
      opacity: 1;
    }

    50% {
      opacity: 0.25;
    }
  }

  /* 对阵网格：两侧等宽（1fr）+ 固定中列（46px），所有赛程卡片列宽一致 */
  .h5-match-row__teams {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 46px minmax(0, 1fr);
    gap: 2px;
    align-items: center;
    min-width: 0;
  }

  /* 胜负盘两侧下注框：浅主题色描边等大框（无填充）：队伍一 [队名 | 金额]，队伍二 [金额 | 队名] 左右对称 */
  .h5-team {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 54px;
    gap: 6px;
    align-items: center;
    min-width: 0;
    padding: 5px 8px;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
    background: transparent;
    border: 1px solid rgb(16 185 129 / 32%);
    border-radius: 8px;
    transition:
      background 0.15s,
      border-color 0.15s;
  }

  /* 队伍二镜像：金额在左、队名在右 */
  .h5-team.is-team2 {
    grid-template-columns: 54px minmax(0, 1fr);
  }

  .h5-team.is-pickable:hover {
    background: rgb(16 185 129 / 10%);
    border-color: var(--h5-primary);
  }

  .h5-team.is-locked {
    border-color: var(--h5-border);
  }

  .h5-team.is-locked .h5-team__pool {
    color: var(--h5-muted);
  }

  .h5-team__name {
    overflow: hidden;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.4;
    color: #fff;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-team.is-team2 .h5-team__name {
    text-align: right;
  }

  /* 金额：固定列宽，字号保持不变，突出两侧下注额；队伍一靠右（贴近 VS），队伍二靠左 */
  .h5-team__pool {
    overflow: hidden;
    font-size: 13px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.4;
    color: var(--h5-gold);
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-team.is-team2 .h5-team__pool {
    text-align: left;
  }

  .h5-match-row__mid {
    display: flex;
    flex-direction: column;
    gap: 3px;
    align-items: center;
    justify-content: center;
    min-width: 0;
  }

  .h5-match-row__vs {
    font-size: 11px;
    font-weight: 800;
    line-height: 1.4;
    color: var(--h5-muted);
    letter-spacing: 0.5px;
  }

  .h5-match-row__vs.is-score {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    color: var(--h5-gold);
    letter-spacing: 0;
  }

  .h5-draw {
    max-width: 100%;
    padding: 1px 4px;
    overflow: hidden;
    font: inherit;
    font-size: 9px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.4;
    color: var(--h5-gold);
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
    background: transparent;
    border: 1px solid rgb(16 185 129 / 32%);
    border-radius: 6px;
    transition:
      background 0.15s,
      border-color 0.15s;
  }

  .h5-draw.is-pickable:hover {
    background: rgb(16 185 129 / 10%);
    border-color: var(--h5-primary);
  }

  .h5-draw.is-locked {
    color: var(--h5-muted);
    border-color: var(--h5-border);
  }

  /* 宽屏：卡片作为赛程列表网格的 subgrid 跨两列——
     左侧赛程信息列宽由整个列表最长的赛程名统一决定（按最大长度自适应），
     右侧对阵区作为整体占满剩余列宽，上下的赛程名、战队名、金额框与 VS 严格对齐 */
  @media (width >= 900px) {
    .h5-match-row {
      display: grid;
      grid-template-columns: subgrid;
      grid-column: 1 / -1;
      gap: 0 8px;
      align-items: center;
      padding: 8px 0;
    }

    .h5-match-row__info {
      max-width: 220px;
      padding-left: 12px;
    }

    .h5-match-row__teams {
      padding-right: 12px;
    }
  }
</style>
