<!-- SportBet 数据统计工作台 -->
<template>
  <div class="sb-page">
    <ElCard shadow="never">
      <div class="dash-head">
        <div>
          <h3 class="dash-title">数据统计</h3>
          <p class="sb-muted" style="margin: 4px 0 0">
            下注 / 抽水 / 派奖 / 流局退款 / 卡密充值 / 提现与手续费等经营指标，支持按日期区间统计。
          </p>
        </div>
        <div class="dash-filter">
          <ElDatePicker
            v-model="dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            :shortcuts="shortcuts"
            style="width: 280px"
          />
          <ElButton type="primary" :loading="loading" @click="loadAll">查询</ElButton>
          <ElButton @click="resetRange">近 7 天</ElButton>
        </div>
      </div>
    </ElCard>

    <!-- 指标卡片 -->
    <ElRow :gutter="16">
      <ElCol v-for="card in statCards" :key="card.label" :xs="24" :sm="12" :lg="6">
        <ElCard shadow="never" class="stat-card" :class="card.className">
          <div class="stat-card__label">{{ card.label }}</div>
          <div class="stat-card__value">{{ card.value }}</div>
          <div class="stat-card__desc">{{ card.desc }}</div>
        </ElCard>
      </ElCol>
    </ElRow>

    <!-- 趋势图 -->
    <ElRow :gutter="16">
      <ElCol :xs="24" :lg="12">
        <ElCard shadow="never" class="chart-card">
          <div class="chart-card__head">
            <div>
              <h4 class="chart-card__title">下注 / 派奖 / 抽水趋势</h4>
              <p class="sb-muted">单位：元（按日汇总，含所选结束日期当天）</p>
            </div>
          </div>
          <ArtLineChart
            v-if="hasTrendData"
            height="300px"
            :data="betTrendData"
            :xAxisData="trendDates"
            :showLegend="true"
            :showAreaColor="false"
            :showAxisLine="false"
          />
          <ElEmpty v-else description="所选区间暂无每日统计数据" :image-size="80" />
        </ElCard>
      </ElCol>
      <ElCol :xs="24" :lg="12">
        <ElCard shadow="never" class="chart-card">
          <div class="chart-card__head">
            <div>
              <h4 class="chart-card__title">卡密充值 / 提现 / 手续费趋势</h4>
              <p class="sb-muted">单位：元（提现按已打款口径，以统计接口为准）</p>
            </div>
          </div>
          <ArtLineChart
            v-if="hasTrendData"
            height="300px"
            :data="fundTrendData"
            :xAxisData="trendDates"
            :showLegend="true"
            :showAreaColor="false"
            :showAxisLine="false"
          />
          <ElEmpty v-else description="所选区间暂无每日统计数据" :image-size="80" />
        </ElCard>
      </ElCol>
    </ElRow>

    <!-- 每日明细 -->
    <ElCard shadow="never" class="sb-table-card">
      <div class="sb-toolbar">
        <div class="sb-toolbar-left">
          <span class="sb-section-title" style="margin: 0">每日统计明细</span>
          <span class="sb-muted">共 {{ dailyStats.length }} 天</span>
        </div>
        <div class="sb-toolbar-right">
          <ElButton :loading="loading" @click="loadAll">刷新</ElButton>
        </div>
      </div>
      <ElTable v-loading="loading" :data="dailyStats" border stripe max-height="460">
        <ElTableColumn prop="date" label="日期" width="120" fixed />
        <ElTableColumn label="下注总额" min-width="120" align="right">
          <template #default="{ row }">{{ fenToYuan(row.betAmount, true) }}</template>
        </ElTableColumn>
        <ElTableColumn label="抽水收入" min-width="120" align="right">
          <template #default="{ row }">
            <span class="sb-money sb-money--in">{{ fenToYuan(row.rakeIncome, true) }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="派奖总额" min-width="120" align="right">
          <template #default="{ row }">{{ fenToYuan(row.payoutAmount, true) }}</template>
        </ElTableColumn>
        <ElTableColumn label="流局退款" min-width="120" align="right">
          <template #default="{ row }">{{ fenToYuan(row.voidRefundAmount, true) }}</template>
        </ElTableColumn>
        <ElTableColumn label="卡密充值" min-width="120" align="right">
          <template #default="{ row }">{{ fenToYuan(row.cardRechargeAmount, true) }}</template>
        </ElTableColumn>
        <ElTableColumn label="提现总额" min-width="120" align="right">
          <template #default="{ row }">{{ fenToYuan(row.withdrawAmount, true) }}</template>
        </ElTableColumn>
        <ElTableColumn label="提现手续费" min-width="120" align="right">
          <template #default="{ row }">{{ fenToYuan(row.withdrawFeeAmount, true) }}</template>
        </ElTableColumn>
        <ElTableColumn label="新增用户" width="100" align="center">
          <template #default="{ row }">{{ row.newUserCount ?? '-' }}</template>
        </ElTableColumn>
      </ElTable>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { fetchDailyStats, fetchStatsOverview } from '@/api/sportbet-admin'
  import type { DailyStat, StatsOverview } from '@/types/sportbet'
  import { fenToYuan } from '@/utils/sportbet'

  defineOptions({ name: 'Console' })

  const pad = (num: number) => String(num).padStart(2, '0')
  const toDateString = (date: Date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

  const daysAgo = (days: number) => {
    const date = new Date()
    date.setDate(date.getDate() - days)
    return date
  }

  const defaultRange = (): [string, string] => [toDateString(daysAgo(6)), toDateString(new Date())]

  const dateRange = ref<[string, string] | null>(defaultRange())
  const loading = ref(false)
  const overview = ref<StatsOverview | null>(null)
  const dailyStats = ref<DailyStat[]>([])

  const shortcuts = [
    { text: '近 7 天', value: () => [daysAgo(6), new Date()] },
    { text: '近 30 天', value: () => [daysAgo(29), new Date()] },
    {
      text: '本月',
      value: () => [new Date(new Date().getFullYear(), new Date().getMonth(), 1), new Date()]
    }
  ]

  const statCards = computed(() => {
    const data = overview.value
    const fen = (value?: number) => fenToYuan(value ?? 0, true)
    return [
      {
        label: '下注总额',
        value: fen(data?.totalBetAmount),
        desc: `注单数 ${data?.betOrderCount ?? '-'} 笔 · 抽水时即扣`,
        className: ''
      },
      {
        label: '抽水收入',
        value: fen(data?.totalRakeIncome),
        desc: '下注时按固化的抽水比例计提',
        className: 'stat-card--success'
      },
      {
        label: '派奖总额',
        value: fen(data?.totalPayoutAmount),
        desc: '中奖注单派奖合计（向下取整到分）',
        className: ''
      },
      {
        label: '流局退款',
        value: fen(data?.totalVoidRefundAmount),
        desc: '含下注时已扣抽水的全额退款',
        className: ''
      },
      {
        label: '卡密充值总额',
        value: fen(data?.totalCardRechargeAmount),
        desc: '卡密兑换成功入账金额合计',
        className: ''
      },
      {
        label: '提现总额',
        value: fen(data?.totalWithdrawAmount),
        desc: '含待审核 / 待复核 / 待打款 / 已打款（不含已拒绝）',
        className: ''
      },
      {
        label: '提现手续费总额',
        value: fen(data?.totalWithdrawFeeAmount),
        desc: '最终审核通过进入待打款时扣除',
        className: 'stat-card--success'
      },
      {
        label: '用户数',
        value: String(data?.userCount ?? 0),
        desc: '平台注册用户总数',
        className: ''
      },
      {
        label: '待审核提现',
        value: String(data?.pendingWithdrawCount ?? 0),
        desc: `待复核 ${data?.recheckWithdrawCount ?? 0} · 待打款 ${data?.waitingPayCount ?? 0}`,
        className: (data?.pendingWithdrawCount ?? 0) > 0 ? 'stat-card--warning' : ''
      },
      {
        label: '待结算赛事',
        value: String(data?.pendingSettleMatchCount ?? 0),
        desc: `异常待人工处理 ${data?.abnormalMatchCount ?? 0} 场`,
        className: (data?.pendingSettleMatchCount ?? 0) > 0 ? 'stat-card--warning' : ''
      }
    ]
  })

  const trendDates = computed(() => dailyStats.value.map((item) => (item.date || '').slice(5)))

  const toYuan = (fen: number) => Number((Number(fen || 0) / 100).toFixed(2))

  const hasTrendData = computed(() => dailyStats.value.length > 0)

  const betTrendData = computed(() => [
    {
      name: '下注总额',
      data: dailyStats.value.map((item) => toYuan(item.betAmount)),
      showAreaColor: true,
      smooth: true
    },
    {
      name: '派奖总额',
      data: dailyStats.value.map((item) => toYuan(item.payoutAmount)),
      smooth: true
    },
    {
      name: '抽水收入',
      data: dailyStats.value.map((item) => toYuan(item.rakeIncome)),
      smooth: true
    }
  ])

  const fundTrendData = computed(() => [
    {
      name: '卡密充值',
      data: dailyStats.value.map((item) => toYuan(item.cardRechargeAmount)),
      showAreaColor: true,
      smooth: true
    },
    {
      name: '提现总额',
      data: dailyStats.value.map((item) => toYuan(item.withdrawAmount)),
      smooth: true
    },
    {
      name: '提现手续费',
      data: dailyStats.value.map((item) => toYuan(item.withdrawFeeAmount)),
      smooth: true
    }
  ])

  const buildParams = () => {
    const [startDate, endDate] = dateRange.value || []
    return {
      startDate: startDate || undefined,
      endDate: endDate || undefined
    }
  }

  const loadAll = async () => {
    if (
      dateRange.value &&
      dateRange.value.length === 2 &&
      dateRange.value[0] &&
      dateRange.value[1]
    ) {
      if (dateRange.value[0] > dateRange.value[1]) {
        ElMessage.warning('开始日期不能晚于结束日期')
        return
      }
    }
    loading.value = true
    try {
      const params = buildParams()
      const [overviewRes, dailyRes] = await Promise.all([
        fetchStatsOverview(params),
        fetchDailyStats(params)
      ])
      overview.value = overviewRes || null
      dailyStats.value = dailyRes || []
    } finally {
      loading.value = false
    }
  }

  const resetRange = () => {
    dateRange.value = defaultRange()
    loadAll()
  }

  onMounted(() => {
    loadAll()
  })
</script>

<style scoped>
  .dash-head {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    align-items: center;
    justify-content: space-between;
  }

  .dash-title {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    color: var(--art-gray-900);
  }

  .dash-filter {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .stat-card {
    margin-bottom: 16px;
    border-radius: 10px;
  }

  .stat-card__label {
    font-size: 13px;
    color: var(--art-gray-500);
  }

  .stat-card__value {
    margin: 8px 0 6px;
    font-size: 22px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--art-gray-900);
  }

  .stat-card__desc {
    font-size: 12px;
    line-height: 1.5;
    color: var(--art-gray-500);
  }

  .stat-card--success .stat-card__value {
    color: var(--el-color-success);
  }

  .stat-card--warning {
    border-color: color-mix(in srgb, var(--el-color-warning) 45%, transparent);
  }

  .stat-card--warning .stat-card__value {
    color: var(--el-color-warning);
  }

  .chart-card {
    margin-bottom: 16px;
  }

  .chart-card__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .chart-card__title {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    color: var(--art-gray-800);
  }
</style>
