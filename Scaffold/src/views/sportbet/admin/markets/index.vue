<template>
  <div class="sb-page">
    <ElCard class="sb-filter-card" shadow="never">
      <ElForm :inline="true" class="sb-filter-form" @submit.prevent>
        <ElFormItem label="选择赛事">
          <ElSelect
            v-model="selectedMatchId"
            filterable
            placeholder="请选择赛事"
            style="width: 380px"
            :loading="matchLoading"
            @change="handleMatchChange"
          >
            <ElOption
              v-for="item in matchOptions"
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
            刷新盘口
          </ElButton>
          <ElButton
            v-if="detail"
            type="success"
            :disabled="!canAddMarket"
            @click="openMarketDialog"
          >
            新增小盘口
          </ElButton>
          <ElButton @click="goMatches">返回赛事管理</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <ElCard v-if="detail" shadow="never" class="match-card">
      <div class="match-card__head">
        <div>
          <div class="match-card__title">
            {{ detail.name }}
            <ElTag
              :type="MATCH_STATUS_TAG[detail.status] || 'info'"
              size="small"
              style="margin-left: 8px"
            >
              {{ MATCH_STATUS_LABEL[detail.status] || detail.status }}
            </ElTag>
            <ElTag
              v-if="detail.abnormalReason"
              type="danger"
              size="small"
              effect="plain"
              style="margin-left: 6px"
            >
              异常：{{ detail.abnormalReason }}
            </ElTag>
          </div>
          <div class="match-card__meta">
            <span>{{ CATEGORY_LABEL[detail.category] || detail.category }}</span>
            <span>·</span>
            <span>{{ detail.sportName || sportName(detail.sportId) }}</span>
            <span>·</span>
            <span>{{ FORMAT_LABEL[detail.format] || detail.format }}</span>
            <span>·</span>
            <span>开赛 {{ formatDateTime(detail.startTime) }}</span>
            <span>·</span>
            <span>来源 {{ DATA_SOURCE_LABEL[detail.dataSource] || detail.dataSource }}</span>
            <template v-if="hasScore">
              <span>·</span>
              <span class="score-text">比分 {{ detail.homeScore }} : {{ detail.awayScore }}</span>
            </template>
          </div>
        </div>
        <div class="match-card__teams">
          <span>{{ detail.homeTeam }}</span>
          <span class="vs">VS</span>
          <span>{{ detail.awayTeam }}</span>
        </div>
      </div>
      <div class="sb-tip" style="margin-top: 12px">
        盘口按项目 / 赛制模板在创建赛事时自动生成总盘口（胜负盘 / 比分盘）；未开始的 BO1 / BO3 / BO5
        赛事可按小局新增小盘口（每一小局仅胜负盘，默认选项为双方队名，可修改），小盘口无注单或奖池时可删除，总盘口（胜负盘
        / 比分盘）不可删除。未开赛且无注单时可人工增删选项、调整排序与分组。 参考赔率（含本金）=
        盘口净奖池 × (1 − 当前抽水 {{ formatRate(rakeRateBp) }}) ÷
        选项净池额，仅供展示，以结算时奖池为准。 封盘后前台不可下注；已结算 /
        已流局盘口不可修改；小盘口所属小局若未进行（如 BO5 提前结束），结算时将自动流局退款。
      </div>
    </ElCard>

    <div v-loading="detailLoading">
      <ElEmpty
        v-if="!detailLoading && detail && !detail.markets?.length"
        description="该赛事暂无盘口"
      />
      <ElCard
        v-for="market in detail?.markets || []"
        :key="market.id"
        shadow="never"
        class="market-card sb-table-card"
      >
        <div class="sb-toolbar">
          <div class="sb-toolbar-left">
            <span class="market-card__title">{{ marketDisplayTitle(market) }}</span>
            <ElTag v-if="isSmallMarketType(market.type)" type="primary" size="small" effect="plain">
              小盘口
            </ElTag>
            <ElTag :type="marketTag(market.status)" size="small">
              {{ MARKET_STATUS_LABEL[market.status] || market.status }}
            </ElTag>
            <span class="sb-muted">
              总奖池（净）<b class="sb-money">{{ fenToYuan(market.totalPool, true) }}</b>
            </span>
            <span v-if="market.settledAt" class="sb-muted">
              结算时间 {{ formatDateTime(market.settledAt, true) }}
            </span>
          </div>
          <div class="sb-toolbar-right">
            <ElButton
              v-if="market.status === 'OPEN'"
              size="small"
              type="warning"
              plain
              @click="handleToggleMarket(market, 'CLOSED')"
            >
              人工封盘
            </ElButton>
            <ElButton
              v-if="market.status === 'CLOSED'"
              size="small"
              type="success"
              plain
              @click="handleToggleMarket(market, 'OPEN')"
            >
              重新开放
            </ElButton>
            <ElButton
              v-if="market.status === 'OPEN' || market.status === 'CLOSED'"
              size="small"
              type="primary"
              @click="openOptionDialog(market)"
            >
              新增选项
            </ElButton>
            <ElButton
              v-if="isSmallMarketType(market.type)"
              size="small"
              type="danger"
              plain
              :disabled="!canDeleteMarket(market)"
              @click="handleDeleteMarket(market)"
            >
              删除盘口
            </ElButton>
          </div>
        </div>
        <ElTable :data="market.options || []" border stripe>
          <ElTableColumn prop="sort" label="排序" width="70" align="center" />
          <ElTableColumn label="分组" width="130">
            <template #default="{ row }">
              <span>{{ row.groupName || '-' }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="选项" min-width="150">
            <template #default="{ row }">
              <span class="option-value">{{ row.optionValue }}</span>
              <ElTag
                v-if="market.winningOptionId && market.winningOptionId === row.id"
                type="success"
                size="small"
                style="margin-left: 6px"
              >
                命中
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn label="选项代码" width="120">
            <template #default="{ row }">
              <span class="sb-muted">{{ row.optionCode || '-' }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="状态" width="90" align="center">
            <template #default="{ row }">
              <ElTag :type="optionTag(row.status)" size="small">
                {{ OPTION_STATUS_LABEL[row.status as OptionStatus] || row.status }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn label="选项池（净）" width="130" align="right">
            <template #default="{ row }">
              <span class="sb-money">{{ fenToYuan(row.poolAmount, true) }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="参考赔率" width="110" align="center">
            <template #default="{ row }">
              <span class="odds-text">
                {{ calcReferenceOdds(market.totalPool, row.poolAmount, rakeRateBp) }}
              </span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="140" fixed="right">
            <template #default="{ row }">
              <ElButton
                link
                type="primary"
                :disabled="!isEditableMarket(market)"
                @click="openOptionDialog(market, row)"
              >
                编辑
              </ElButton>
              <ElButton
                link
                type="danger"
                :disabled="!isEditableMarket(market)"
                @click="handleDeleteOption(market, row)"
              >
                删除
              </ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
      </ElCard>
    </div>

    <!-- 选项弹窗 -->
    <ElDialog
      v-model="optionDialogVisible"
      :title="optionForm.id ? '编辑盘口选项' : '新增盘口选项'"
      width="480px"
      destroy-on-close
    >
      <div v-if="activeMarket" class="dialog-match">
        {{ marketDisplayTitle(activeMarket) }} · 当前选项 {{ activeMarket.options?.length || 0 }} 个
      </div>
      <ElForm ref="optionFormRef" :model="optionForm" :rules="optionRules" label-width="90px">
        <ElFormItem label="选项文本" prop="optionValue">
          <ElInput
            v-model.trim="optionForm.optionValue"
            maxlength="64"
            placeholder="如 队伍名 / 平局 / 2:0 / 其他"
          />
        </ElFormItem>
        <ElFormItem label="分组">
          <ElInput
            v-model.trim="optionForm.groupName"
            maxlength="32"
            placeholder="选填，如 队伍一胜 / 平局 / 队伍二胜"
          />
        </ElFormItem>
        <ElFormItem label="选项代码">
          <ElInput
            v-model.trim="optionForm.optionCode"
            maxlength="32"
            placeholder="选填，如 TEAM1 / DRAW / TEAM2 / 2:0"
          />
        </ElFormItem>
        <ElFormItem label="排序" prop="sort">
          <ElInputNumber v-model="optionForm.sort" :min="0" :max="999" controls-position="right" />
        </ElFormItem>
      </ElForm>
      <div class="sb-tip">
        选项文本为前台展示与结算判定使用；同盘口选项文本请勿重复。已有注单后不要随意修改选项文本，避免影响赛果核对。
      </div>
      <template #footer>
        <ElButton @click="optionDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitOption">保存</ElButton>
      </template>
    </ElDialog>

    <!-- 新增小盘口弹窗 -->
    <ElDialog v-model="marketDialogVisible" title="新增小盘口" width="520px" destroy-on-close>
      <div v-if="detail" class="dialog-match">
        {{ detail.name }} · {{ FORMAT_LABEL[detail.format] || detail.format }}
      </div>
      <ElForm ref="marketFormRef" :model="marketForm" :rules="marketRules" label-width="90px">
        <ElFormItem label="所属局号" prop="gameNo">
          <ElSelect v-model="marketForm.gameNo" placeholder="请选择第几局" style="width: 100%">
            <ElOption v-for="n in gameNoOptions" :key="n" :label="`第 ${n} 局`" :value="n" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="初始选项" prop="optionsText">
          <ElInput
            v-model="marketForm.optionsText"
            type="textarea"
            :rows="5"
            placeholder="每行一个选项，至少 2 个且不重复"
          />
        </ElFormItem>
      </ElForm>
      <div class="sb-tip">
        小盘口为每一小局仅一个胜负盘，展示名称为「第 N 局 ·
        胜负盘」，同一局仅可创建一个。默认选项为双方队名，可按实际赛事修改。小盘口不参与按比分自动预选，结算时需管理员手动指定命中选项或流局；若最终比分显示该局未进行（如
        BO5 3:0 提前结束的第 4、5 局），结算时将自动按流局全额退款处理。
      </div>
      <template #footer>
        <ElButton @click="marketDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitMarket">保存</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { useRoute, useRouter } from 'vue-router'
  import {
    addMarketOption,
    createMarket,
    deleteMarket,
    deleteMarketOption,
    fetchAdminMatchDetail,
    fetchAdminMatches,
    fetchAdminSports,
    updateMarketOption,
    updateMarketStatus
  } from '@/api/sportbet-admin'
  import type {
    Market,
    MarketOption,
    MatchDetail,
    MatchItem,
    MarketStatus,
    OptionStatus,
    SportItem
  } from '@/types/sportbet'
  import {
    CATEGORY_LABEL,
    DATA_SOURCE_LABEL,
    FORMAT_LABEL,
    MARKET_STATUS_LABEL,
    MATCH_STATUS_LABEL,
    MATCH_STATUS_TAG,
    OPTION_STATUS_LABEL,
    calcReferenceOdds,
    defaultSmallMarketOptions,
    fenToYuan,
    formatDateTime,
    formatRate,
    isSmallMarketType,
    marketDisplayTitle
  } from '@/utils/sportbet'

  defineOptions({ name: 'MarketConfig' })

  const route = useRoute()
  const router = useRouter()

  const matchLoading = ref(false)
  const detailLoading = ref(false)
  const submitting = ref(false)
  const matchOptions = ref<MatchItem[]>([])
  const sports = ref<SportItem[]>([])
  const selectedMatchId = ref('')
  const detail = ref<MatchDetail | null>(null)

  const rakeRateBp = computed(() => detail.value?.rakeRateBp ?? 500)

  /** 可开设小盘口的局号范围（按赛制；全场赛制不支持小盘口） */
  const gameNoOptions = computed<number[]>(() => {
    const format = detail.value?.format
    if (format === 'BO1') return [1]
    if (format === 'BO3') return [1, 2, 3]
    if (format === 'BO5') return [1, 2, 3, 4, 5]
    return []
  })

  const canAddMarket = computed(
    () => detail.value?.status === 'NOT_STARTED' && gameNoOptions.value.length > 0
  )

  const hasScore = computed(
    () => detail.value?.homeScore != null && detail.value?.awayScore != null
  )

  const sportName = (id: string) => sports.value.find((item) => item.id === id)?.name || '-'

  const matchLabel = (item: MatchItem) =>
    `${item.name}（${item.homeTeam} vs ${item.awayTeam}）· ${MATCH_STATUS_LABEL[item.status] || item.status}`

  const marketTag = (status: MarketStatus): 'success' | 'warning' | 'info' | 'danger' => {
    if (status === 'OPEN') return 'success'
    if (status === 'CLOSED') return 'warning'
    if (status === 'SETTLED') return 'info'
    return 'danger'
  }

  const optionTag = (status: OptionStatus): 'success' | 'info' | 'danger' | 'warning' => {
    if (status === 'WON') return 'success'
    if (status === 'VOID') return 'warning'
    if (status === 'LOST') return 'info'
    return 'success'
  }

  const isEditableMarket = (market: Market) =>
    market.status === 'OPEN' || market.status === 'CLOSED'

  const canDeleteMarket = (market: Market) =>
    isSmallMarketType(market.type) && isEditableMarket(market) && !(market.totalPool > 0)

  const loadMatches = async () => {
    matchLoading.value = true
    try {
      const res = await fetchAdminMatches({ page: 1, size: 200 })
      matchOptions.value = res.records || []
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

  const loadDetail = async () => {
    if (!selectedMatchId.value) {
      detail.value = null
      return
    }
    detailLoading.value = true
    try {
      detail.value = await fetchAdminMatchDetail(selectedMatchId.value)
    } finally {
      detailLoading.value = false
    }
  }

  const handleMatchChange = (id: string) => {
    router.replace({ path: route.path, query: { matchId: id } })
    loadDetail()
  }

  const goMatches = () => {
    router.push('/sportbet/matches')
  }

  const handleToggleMarket = async (market: Market, status: 'OPEN' | 'CLOSED') => {
    const actionText = status === 'CLOSED' ? '人工封盘' : '重新开放'
    try {
      await ElMessageBox.confirm(
        status === 'CLOSED'
          ? `确定对「${marketDisplayTitle(market)}」执行人工封盘吗？封盘后前台将不可下注。`
          : `确定重新开放「${marketDisplayTitle(market)}」吗？仅未开赛且未到开赛时间的赛事可正常下注。`,
        actionText,
        { type: 'warning', confirmButtonText: '确定', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    await updateMarketStatus(market.id, status)
    ElMessage.success(`${actionText}成功`)
    await loadDetail()
  }

  // ==================== 选项弹窗 ====================
  const optionDialogVisible = ref(false)
  const optionFormRef = ref<FormInstance>()
  const activeMarket = ref<Market | null>(null)
  const optionForm = reactive({
    id: '',
    optionValue: '',
    optionCode: '',
    groupName: '',
    sort: 0
  })

  const optionRules: FormRules = {
    optionValue: [{ required: true, message: '请输入选项文本', trigger: 'blur' }],
    sort: [{ required: true, message: '请输入排序', trigger: 'blur' }]
  }

  const openOptionDialog = (market: Market, option?: MarketOption) => {
    activeMarket.value = market
    if (option) {
      Object.assign(optionForm, {
        id: option.id,
        optionValue: option.optionValue,
        optionCode: option.optionCode || '',
        groupName: option.groupName || '',
        sort: option.sort ?? 0
      })
    } else {
      const maxSort = (market.options || []).reduce((max, item) => Math.max(max, item.sort ?? 0), 0)
      Object.assign(optionForm, {
        id: '',
        optionValue: '',
        optionCode: '',
        groupName: '',
        sort: maxSort + 1
      })
    }
    optionDialogVisible.value = true
    nextTick(() => optionFormRef.value?.clearValidate())
  }

  const submitOption = async () => {
    if (!optionFormRef.value || !activeMarket.value) return
    const valid = await optionFormRef.value.validate().catch(() => false)
    if (!valid) return
    const payload = {
      optionValue: optionForm.optionValue,
      optionCode: optionForm.optionCode || undefined,
      groupName: optionForm.groupName || undefined,
      sort: optionForm.sort
    }
    submitting.value = true
    try {
      if (optionForm.id) {
        await updateMarketOption(optionForm.id, payload)
        ElMessage.success('选项已更新')
      } else {
        await addMarketOption(activeMarket.value.id, payload)
        ElMessage.success('选项已新增')
      }
      optionDialogVisible.value = false
      await loadDetail()
    } finally {
      submitting.value = false
    }
  }

  const handleDeleteOption = async (market: Market, option: MarketOption) => {
    try {
      await ElMessageBox.confirm(
        `确定删除选项「${option.optionValue}」吗？已有注单的选项通常不允许删除，请以后端校验为准。`,
        '删除选项',
        { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    await deleteMarketOption(option.id)
    ElMessage.success('选项已删除')
    await loadDetail()
  }

  // ==================== 新增 / 删除小盘口 ====================
  const marketDialogVisible = ref(false)
  const marketFormRef = ref<FormInstance>()
  const marketForm = reactive<{
    gameNo: number | undefined
    optionsText: string
  }>({
    gameNo: undefined,
    optionsText: ''
  })

  const parseOptionLines = (raw: string) =>
    raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => !!line)

  const validateOptionLines = (_rule: any, value: any, callback: (error?: Error) => void) => {
    const lines = parseOptionLines(String(value || ''))
    if (lines.length < 2) {
      callback(new Error('请至少填写 2 个选项（每行一个）'))
      return
    }
    if (new Set(lines).size !== lines.length) {
      callback(new Error('选项文本不能重复'))
      return
    }
    if (lines.some((line) => line.length > 50)) {
      callback(new Error('单个选项文本不能超过 50 个字符'))
      return
    }
    callback()
  }

  const marketRules: FormRules = {
    gameNo: [{ required: true, message: '请选择所属局号', trigger: 'change' }],
    optionsText: [{ validator: validateOptionLines, trigger: 'blur' }]
  }

  const openMarketDialog = () => {
    const d = detail.value
    Object.assign(marketForm, {
      gameNo: undefined,
      optionsText: defaultSmallMarketOptions(d?.homeTeam, d?.awayTeam).join('\n')
    })
    marketDialogVisible.value = true
    nextTick(() => marketFormRef.value?.clearValidate())
  }

  const submitMarket = async () => {
    if (!marketFormRef.value || !detail.value) return
    const valid = await marketFormRef.value.validate().catch(() => false)
    if (!valid) return
    if (marketForm.gameNo == null) return
    submitting.value = true
    try {
      await createMarket(detail.value.id, {
        gameNo: marketForm.gameNo,
        type: 'GAME_WINNER',
        options: parseOptionLines(marketForm.optionsText)
      })
      ElMessage.success('小盘口已新增')
      marketDialogVisible.value = false
      await loadDetail()
    } finally {
      submitting.value = false
    }
  }

  const handleDeleteMarket = async (market: Market) => {
    try {
      await ElMessageBox.confirm(
        `确定删除小盘口「${marketDisplayTitle(market)}」吗？已有注单或奖池的盘口不可删除。`,
        '删除小盘口',
        { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    await deleteMarket(market.id)
    ElMessage.success('盘口已删除')
    await loadDetail()
  }

  watch(
    () => route.query.matchId,
    (matchId) => {
      const id = typeof matchId === 'string' ? matchId : ''
      if (id !== selectedMatchId.value) {
        selectedMatchId.value = id
        loadDetail()
      }
    },
    { immediate: true }
  )

  onMounted(async () => {
    await Promise.all([loadMatches(), loadSports()])
  })
</script>

<style scoped>
  .match-card__head {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    align-items: center;
    justify-content: space-between;
  }

  .match-card__title {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
    font-size: 16px;
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .match-card__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-top: 8px;
    font-size: 13px;
    color: var(--art-gray-500);
  }

  .match-card__teams {
    display: flex;
    gap: 10px;
    align-items: center;
    font-size: 17px;
    font-weight: 700;
    color: var(--art-gray-800);
  }

  .match-card__teams .vs {
    font-size: 12px;
    font-weight: 500;
    color: var(--art-gray-400);
  }

  .score-text {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--el-color-primary);
  }

  .market-card {
    margin-bottom: 16px;
  }

  .market-card__title {
    font-size: 15px;
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .option-value {
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .odds-text {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--el-color-warning);
  }

  .dialog-match {
    padding: 8px 12px;
    margin-bottom: 14px;
    font-size: 13px;
    color: var(--art-gray-700);
    background: var(--art-gray-100);
    border-radius: 6px;
  }
</style>
