<template>
  <div class="sb-page">
    <ElCard class="sb-filter-card" shadow="never">
      <ElForm :inline="true" class="sb-filter-form" @submit.prevent>
        <ElFormItem label="所属项目">
          <ElSelect
            v-model="query.sportId"
            clearable
            filterable
            placeholder="全部项目"
            style="width: 160px"
          >
            <ElOption
              v-for="item in allSports"
              :key="item.id"
              :label="item.name"
              :value="item.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="状态">
          <ElSelect v-model="query.status" clearable placeholder="全部" style="width: 170px">
            <ElOption
              v-for="item in statusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="数据来源">
          <ElSelect v-model="query.dataSource" clearable placeholder="全部" style="width: 160px">
            <ElOption
              v-for="item in dataSourceOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="关键词">
          <ElInput
            v-model.trim="query.keyword"
            clearable
            placeholder="赛事 / 战队名称"
            style="width: 190px"
            @keyup.enter="loadList(1)"
          />
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" @click="loadList(1)">查询</ElButton>
          <ElButton @click="resetQuery">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <ElCard class="sb-table-card" shadow="never">
      <div class="sb-toolbar">
        <div class="sb-toolbar-left">
          <ElButton type="primary" @click="openMatchDialog()">新增赛事</ElButton>
        </div>
        <div class="sb-toolbar-right">
          <ElButton :loading="loading" @click="loadList()">刷新</ElButton>
        </div>
      </div>
      <div class="sb-tip">
        人工录入赛事用于补录或未接入数据源的项目；数据源同步赛事（PandaScore）由后台定时拉取，仅可维护状态
        / 补录比分 / 取消。
        已有注单的赛事只能取消（自动触发该场全部盘口流局全额退款），不能删除。「盘口配置」可按场次微调选项与排序。
      </div>
      <ElTable v-loading="loading" :data="list" border stripe>
        <ElTableColumn label="赛事名称" min-width="220">
          <template #default="{ row }">
            <div class="match-name">
              <span class="match-name__title">{{ row.name }}</span>
              <span v-if="row.leagueName" class="sb-muted">{{ row.leagueName }}</span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="分类 / 项目" width="130">
          <template #default="{ row }">
            <ElTag :type="row.category === 'ESPORTS' ? 'primary' : 'warning'" size="small">
              {{ CATEGORY_LABEL[row.category as Category] || row.category }}
            </ElTag>
            <div class="sb-muted" style="margin-top: 4px">
              {{ row.sportName || sportName(row.sportId) }}
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="对阵" min-width="180">
          <template #default="{ row }">
            <span class="team-text">{{ row.homeTeam }}</span>
            <span class="vs-text">VS</span>
            <span class="team-text">{{ row.awayTeam }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="赛制" width="80" align="center">
          <template #default="{ row }">
            {{ FORMAT_LABEL[row.format as MatchFormat] || row.format }}
          </template>
        </ElTableColumn>
        <ElTableColumn label="开赛时间" width="155">
          <template #default="{ row }">{{ formatDateTime(row.startTime) }}</template>
        </ElTableColumn>
        <ElTableColumn label="状态" width="150">
          <template #default="{ row }">
            <ElTag :type="MATCH_STATUS_TAG[row.status as MatchStatus] || 'info'" size="small">
              {{ MATCH_STATUS_LABEL[row.status as MatchStatus] || row.status }}
            </ElTag>
            <ElTooltip v-if="row.abnormalReason" :content="row.abnormalReason" placement="top">
              <ElTag type="danger" size="small" effect="plain" style="margin-left: 4px">异常</ElTag>
            </ElTooltip>
          </template>
        </ElTableColumn>
        <ElTableColumn label="最终比分" width="100" align="center">
          <template #default="{ row }">
            <span v-if="hasScore(row)" class="score-text">
              {{ row.homeScore }} : {{ row.awayScore }}
            </span>
            <span v-else class="sb-muted">-</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="数据来源" width="120">
          <template #default="{ row }">
            <ElTag size="small" effect="plain">
              {{ DATA_SOURCE_LABEL[row.dataSource as DataSource] || row.dataSource }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="注单数" width="80" align="center">
          <template #default="{ row }">
            <span :class="{ 'sb-money': row.betCount }">{{ row.betCount ?? 0 }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <ElButton
              link
              type="primary"
              :disabled="row.dataSource !== 'MANUAL' || isLocked(row)"
              @click="openMatchDialog(row)"
            >
              编辑
            </ElButton>
            <ElButton link type="primary" @click="goMarkets(row)">盘口</ElButton>
            <ElButton
              v-if="row.status === 'FINISHED'"
              link
              type="warning"
              @click="goSettlement(row)"
            >
              结算
            </ElButton>
            <ElDropdown trigger="click" @command="(cmd: string) => handleCommand(cmd, row)">
              <ElButton link type="primary">
                更多<ElIcon class="el-icon--right"><ArrowDown /></ElIcon>
              </ElButton>
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem v-if="!isTerminal(row)" command="status">
                    修改状态
                  </ElDropdownItem>
                  <ElDropdownItem v-if="!isTerminal(row)" command="result">
                    录入比分
                  </ElDropdownItem>
                  <ElDropdownItem v-if="!isTerminal(row)" command="cancel" divided>
                    取消赛事（流局退款）
                  </ElDropdownItem>
                  <ElDropdownItem command="delete" :disabled="isLocked(row)" divided>
                    删除赛事
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </template>
        </ElTableColumn>
      </ElTable>
      <div class="sb-pagination">
        <ElPagination
          v-model:current-page="page.current"
          v-model:page-size="page.size"
          :total="page.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          background
          @size-change="loadList(1)"
          @current-change="loadList()"
        />
      </div>
    </ElCard>

    <!-- 新增 / 编辑赛事 -->
    <ElDialog
      v-model="matchDialogVisible"
      :title="matchForm.id ? '编辑赛事' : '新增赛事'"
      width="620px"
      destroy-on-close
    >
      <ElForm ref="matchFormRef" :model="matchForm" :rules="matchRules" label-width="90px">
        <ElFormItem label="所属项目" prop="sportId">
          <ElSelect
            v-model="matchForm.sportId"
            filterable
            placeholder="请选择项目"
            style="width: 100%"
            @change="handleSportChange"
          >
            <ElOption
              v-for="item in allSports"
              :key="item.id"
              :label="item.name"
              :value="item.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="赛事名称" prop="name">
          <ElInput
            v-model.trim="matchForm.name"
            maxlength="100"
            placeholder="如：2026 全球总决赛 T1 vs GEN"
          />
        </ElFormItem>
        <ElRow :gutter="12">
          <ElCol :span="12">
            <ElFormItem label="队伍一" prop="homeTeam">
              <ElInput
                v-model.trim="matchForm.homeTeam"
                maxlength="64"
                placeholder="左侧队伍，如 T1"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="队伍二" prop="awayTeam">
              <ElInput
                v-model.trim="matchForm.awayTeam"
                maxlength="64"
                placeholder="右侧队伍，如 GEN"
              />
            </ElFormItem>
          </ElCol>
        </ElRow>
        <ElRow :gutter="12">
          <ElCol :span="12">
            <ElFormItem label="赛制" prop="format">
              <ElSelect v-model="matchForm.format" style="width: 100%">
                <ElOption
                  v-for="item in formatOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="联赛">
              <ElInput v-model.trim="matchForm.leagueName" maxlength="64" placeholder="选填" />
            </ElFormItem>
          </ElCol>
        </ElRow>
        <ElFormItem label="开赛时间" prop="startTime">
          <ElDatePicker
            v-model="matchForm.startTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="选择开赛时间"
            style="width: 100%"
          />
        </ElFormItem>
        <div class="sb-tip">
          创建赛事时会按项目配置自动生成胜负盘与对应赛制的比分盘选项；开赛时间到达后自动封盘（以服务器时间为准）。
        </div>
      </ElForm>
      <template #footer>
        <ElButton @click="matchDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitMatch">保存</ElButton>
      </template>
    </ElDialog>

    <!-- 修改状态 -->
    <ElDialog v-model="statusDialogVisible" title="修改赛事状态" width="480px" destroy-on-close>
      <div v-if="currentMatch" class="dialog-match">
        {{ currentMatch.name }}（{{ currentMatch.homeTeam }} vs {{ currentMatch.awayTeam }}）
      </div>
      <ElForm label-width="90px">
        <ElFormItem label="赛事状态">
          <ElRadioGroup v-model="statusForm.status">
            <ElRadio value="NOT_STARTED">未开始</ElRadio>
            <ElRadio value="ONGOING">进行中</ElRadio>
            <ElRadio value="FINISHED">已结束</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
      </ElForm>
      <div class="sb-tip">
        「进行中」仅用于前台展示状态（不展示实时比分）并封盘；「已结束」后可录入最终比分并进入结算。
        取消赛事请使用「取消赛事（流局退款）」，会自动将全部盘口流局并全额退款。
      </div>
      <template #footer>
        <ElButton @click="statusDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitStatus">确定</ElButton>
      </template>
    </ElDialog>

    <!-- 录入比分 -->
    <ElDialog v-model="resultDialogVisible" title="录入最终比分" width="460px" destroy-on-close>
      <div v-if="currentMatch" class="dialog-match">
        {{ currentMatch.name }}（{{ currentMatch.homeTeam }} vs {{ currentMatch.awayTeam }}）
      </div>
      <ElForm label-width="90px">
        <ElFormItem label="最终比分">
          <div class="score-input">
            <div class="score-input__cell">
              <span class="score-input__team" :title="currentMatch?.homeTeam">
                {{ currentMatch?.homeTeam }}
              </span>
              <ElInputNumber
                v-model="resultForm.homeScore"
                :min="0"
                :max="99"
                controls-position="right"
              />
            </div>
            <span class="score-input__sep">:</span>
            <div class="score-input__cell">
              <span class="score-input__team" :title="currentMatch?.awayTeam">
                {{ currentMatch?.awayTeam }}
              </span>
              <ElInputNumber
                v-model="resultForm.awayScore"
                :min="0"
                :max="99"
                controls-position="right"
              />
            </div>
          </div>
        </ElFormItem>
      </ElForm>
      <div class="sb-tip">
        比分按「队伍一 :
        队伍二」顺序录入，用于赛果判定与人工结算；修改比分不会自动结算，请前往「赛果录入与结算」确认命中选项。
      </div>
      <template #footer>
        <ElButton @click="resultDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitResult">保存比分</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ArrowDown } from '@element-plus/icons-vue'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { useRouter } from 'vue-router'
  import {
    addMatch,
    cancelMatch,
    deleteMatch,
    fetchAdminMatches,
    fetchAdminSports,
    updateMatch,
    updateMatchResult,
    updateMatchStatus
  } from '@/api/sportbet-admin'
  import type {
    Category,
    DataSource,
    MatchFormat,
    MatchItem,
    MatchSavePayload,
    MatchStatus,
    SportItem
  } from '@/types/sportbet'
  import {
    CATEGORY_LABEL,
    DATA_SOURCE_LABEL,
    FORMAT_LABEL,
    MATCH_STATUS_LABEL,
    MATCH_STATUS_TAG,
    formatDateTime
  } from '@/utils/sportbet'

  defineOptions({ name: 'MatchManage' })

  interface MatchRow extends MatchItem {
    betCount?: number
  }

  const router = useRouter()

  const loading = ref(false)
  const submitting = ref(false)
  const list = ref<MatchRow[]>([])
  const allSports = ref<SportItem[]>([])
  const page = reactive({ current: 1, size: 20, total: 0 })
  const query = reactive<{
    sportId: string
    status: MatchStatus | ''
    dataSource: DataSource | ''
    keyword: string
  }>({
    sportId: '',
    status: '',
    dataSource: '',
    keyword: ''
  })

  const statusOptions: Array<{ label: string; value: MatchStatus }> = [
    { label: '未开始', value: 'NOT_STARTED' },
    { label: '进行中', value: 'ONGOING' },
    { label: '已结束（待结算）', value: 'FINISHED' },
    { label: '已结算', value: 'SETTLED' },
    { label: '已取消', value: 'CANCELED' }
  ]

  const dataSourceOptions: Array<{ label: string; value: DataSource }> = [
    { label: '人工录入', value: 'MANUAL' },
    { label: 'PandaScore', value: 'PANDASCORE' },
    { label: 'football-data.org', value: 'FOOTBALL_DATA' },
    { label: 'BALLDONTLIE', value: 'BALLDONTLIE' }
  ]

  const sportName = (id: string) => allSports.value.find((item) => item.id === id)?.name || '-'

  const hasScore = (row: MatchRow) => row.homeScore != null && row.awayScore != null

  const isTerminal = (row: MatchRow) => row.status === 'SETTLED' || row.status === 'CANCELED'

  const isLocked = (row: MatchRow) => row.status === 'SETTLED' || (row.betCount ?? 0) > 0

  const loadSports = async () => {
    try {
      const res = await fetchAdminSports({ page: 1, size: 200 })
      allSports.value = res.records || []
    } catch {
      allSports.value = []
    }
  }

  const loadList = async (nextPage?: number) => {
    if (nextPage) page.current = nextPage
    loading.value = true
    try {
      const res = await fetchAdminMatches({
        sportId: query.sportId,
        status: query.status,
        dataSource: query.dataSource,
        keyword: query.keyword,
        page: page.current,
        size: page.size
      })
      list.value = res.records || []
      page.total = res.total || 0
    } finally {
      loading.value = false
    }
  }

  const resetQuery = () => {
    query.sportId = ''
    query.status = ''
    query.dataSource = ''
    query.keyword = ''
    loadList(1)
  }

  // ==================== 新增 / 编辑 ====================
  const matchDialogVisible = ref(false)
  const matchFormRef = ref<FormInstance>()
  const matchForm = reactive({
    id: '',
    category: 'ESPORTS' as Category,
    sportId: '',
    name: '',
    homeTeam: '',
    awayTeam: '',
    leagueName: '',
    format: 'BO3' as MatchFormat,
    startTime: ''
  })

  const matchRules: FormRules = {
    sportId: [{ required: true, message: '请选择所属项目', trigger: 'change' }],
    name: [{ required: true, message: '请输入赛事名称', trigger: 'blur' }],
    homeTeam: [{ required: true, message: '请输入队伍一名称', trigger: 'blur' }],
    awayTeam: [{ required: true, message: '请输入队伍二名称', trigger: 'blur' }],
    format: [{ required: true, message: '请选择赛制', trigger: 'change' }],
    startTime: [{ required: true, message: '请选择开赛时间', trigger: 'change' }]
  }

  const formatOptions = computed(() =>
    matchForm.category === 'ESPORTS'
      ? [
          { label: 'BO1', value: 'BO1' },
          { label: 'BO3', value: 'BO3' },
          { label: 'BO5', value: 'BO5' }
        ]
      : [
          { label: '全场', value: 'FULL' },
          { label: 'BO1', value: 'BO1' },
          { label: 'BO3', value: 'BO3' },
          { label: 'BO5', value: 'BO5' }
        ]
  )

  const normalizeTime = (value?: string | null) =>
    value ? value.replace('T', ' ').slice(0, 19) : ''

  const handleSportChange = (sportId: string) => {
    const sport = allSports.value.find((item) => item.id === sportId)
    if (sport) matchForm.category = sport.category
    if (matchForm.category === 'ESPORTS' && matchForm.format === 'FULL') {
      matchForm.format = 'BO3'
    }
    if (matchForm.category === 'SPORTS' && matchForm.format !== 'FULL') {
      matchForm.format = 'FULL'
    }
  }

  const openMatchDialog = (row?: MatchRow) => {
    if (row) {
      Object.assign(matchForm, {
        id: row.id,
        category: row.category,
        sportId: row.sportId,
        name: row.name,
        homeTeam: row.homeTeam,
        awayTeam: row.awayTeam,
        leagueName: row.leagueName || '',
        format: row.format,
        startTime: normalizeTime(row.startTime)
      })
    } else {
      Object.assign(matchForm, {
        id: '',
        category: 'ESPORTS',
        sportId: '',
        name: '',
        homeTeam: '',
        awayTeam: '',
        leagueName: '',
        format: 'BO3',
        startTime: ''
      })
    }
    matchDialogVisible.value = true
    nextTick(() => matchFormRef.value?.clearValidate())
  }

  const submitMatch = async () => {
    if (!matchFormRef.value) return
    const valid = await matchFormRef.value.validate().catch(() => false)
    if (!valid) return
    const payload: MatchSavePayload = {
      category: matchForm.category,
      sportId: matchForm.sportId,
      name: matchForm.name,
      homeTeam: matchForm.homeTeam,
      awayTeam: matchForm.awayTeam,
      leagueName: matchForm.leagueName || undefined,
      format: matchForm.format,
      startTime: matchForm.startTime
    }
    submitting.value = true
    try {
      if (matchForm.id) {
        await updateMatch(matchForm.id, payload)
        ElMessage.success('赛事已更新')
      } else {
        await addMatch(payload)
        ElMessage.success('赛事已创建')
      }
      matchDialogVisible.value = false
      await loadList()
    } finally {
      submitting.value = false
    }
  }

  // ==================== 状态 / 比分 / 取消 / 删除 ====================
  const statusDialogVisible = ref(false)
  const resultDialogVisible = ref(false)
  const currentMatch = ref<MatchRow | null>(null)
  const statusForm = reactive<{ status: MatchStatus }>({ status: 'NOT_STARTED' })
  const resultForm = reactive({ homeScore: 0, awayScore: 0 })

  const handleCommand = (command: string, row: MatchRow) => {
    currentMatch.value = row
    if (command === 'status') {
      statusForm.status =
        row.status === 'SETTLED' || row.status === 'CANCELED' ? 'NOT_STARTED' : row.status
      statusDialogVisible.value = true
    } else if (command === 'result') {
      resultForm.homeScore = Number(row.homeScore ?? 0)
      resultForm.awayScore = Number(row.awayScore ?? 0)
      resultDialogVisible.value = true
    } else if (command === 'cancel') {
      handleCancel(row)
    } else if (command === 'delete') {
      handleDelete(row)
    }
  }

  const submitStatus = async () => {
    if (!currentMatch.value) return
    submitting.value = true
    try {
      await updateMatchStatus(currentMatch.value.id, statusForm.status)
      ElMessage.success('赛事状态已更新')
      statusDialogVisible.value = false
      await loadList()
    } finally {
      submitting.value = false
    }
  }

  const submitResult = async () => {
    if (!currentMatch.value) return
    if (resultForm.homeScore == null || resultForm.awayScore == null) {
      ElMessage.warning('请输入完整比分')
      return
    }
    submitting.value = true
    try {
      await updateMatchResult(currentMatch.value.id, {
        homeScore: Number(resultForm.homeScore),
        awayScore: Number(resultForm.awayScore)
      })
      ElMessage.success('最终比分已保存')
      resultDialogVisible.value = false
      await loadList()
    } finally {
      submitting.value = false
    }
  }

  const handleCancel = async (row: MatchRow) => {
    try {
      await ElMessageBox.confirm(
        `确定取消赛事「${row.name}」吗？取消后该场全部盘口将自动流局并全额退款（含下注时已扣抽水），操作不可撤销。`,
        '取消赛事',
        { type: 'warning', confirmButtonText: '确认取消赛事', cancelButtonText: '再想想' }
      )
    } catch {
      return
    }
    await cancelMatch(row.id)
    ElMessage.success('赛事已取消，相关盘口已流局退款')
    await loadList()
  }

  const handleDelete = async (row: MatchRow) => {
    if (isLocked(row)) {
      ElMessage.warning('已有注单或已结算的赛事不可删除，只能取消赛事')
      return
    }
    try {
      await ElMessageBox.confirm(
        `确定删除赛事「${row.name}」吗？其盘口与选项将一并删除，操作不可恢复。`,
        '删除赛事',
        { type: 'error', confirmButtonText: '确认删除', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    await deleteMatch(row.id)
    ElMessage.success('赛事已删除')
    await loadList()
  }

  const goMarkets = (row: MatchRow) => {
    router.push({ path: '/sportbet/markets', query: { matchId: row.id } })
  }

  const goSettlement = (row: MatchRow) => {
    router.push({ path: '/sportbet/settlement', query: { matchId: row.id } })
  }

  onMounted(async () => {
    await loadSports()
    await loadList(1)
  })
</script>

<style scoped>
  .match-name {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .match-name__title {
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .team-text {
    font-weight: 500;
  }

  .vs-text {
    margin: 0 6px;
    font-size: 11px;
    color: var(--art-gray-400);
  }

  .score-text {
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    color: var(--el-color-primary);
  }

  .dialog-match {
    padding: 8px 12px;
    margin-bottom: 14px;
    font-size: 13px;
    color: var(--art-gray-700);
    background: var(--art-gray-100);
    border-radius: 6px;
  }

  .score-input {
    display: flex;
    gap: 10px;
    align-items: flex-end;
  }

  .score-input__cell {
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: center;
    width: 130px;
  }

  .score-input__cell :deep(.el-input-number) {
    width: 100%;
  }

  .score-input__team {
    max-width: 130px;
    overflow: hidden;
    font-size: 12px;
    color: var(--art-gray-600);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .score-input__sep {
    margin-bottom: 6px;
    font-size: 18px;
    font-weight: 700;
    color: var(--art-gray-500);
  }
</style>
