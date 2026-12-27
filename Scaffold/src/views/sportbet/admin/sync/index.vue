<template>
  <div class="sb-page">
    <ElRow :gutter="16">
      <ElCol :xs="24" :sm="12" :lg="6">
        <ElCard shadow="never" class="status-card">
          <div class="status-card__label">最近一次同步</div>
          <div class="status-card__value">
            <template v-if="latestLog">
              <ElTag :type="resultTag(latestLog.result)" size="small">
                {{ resultLabel(latestLog.result) }}
              </ElTag>
              <span class="status-card__time">{{ formatDateTime(latestLog.startedAt) }}</span>
            </template>
            <span v-else class="sb-muted">暂无记录</span>
          </div>
          <div class="status-card__desc">数据源：PandaScore（电竞）</div>
        </ElCard>
      </ElCol>
      <ElCol :xs="24" :sm="12" :lg="6">
        <ElCard shadow="never" class="status-card">
          <div class="status-card__label">最近成功同步</div>
          <div class="status-card__value">
            <span v-if="latestSuccess" class="status-card__time">
              {{ formatDateTime(latestSuccess.startedAt, true) }}
            </span>
            <span v-else class="sb-muted">暂无成功记录</span>
          </div>
          <div class="status-card__desc">
            <template v-if="latestSuccess">
              新建 {{ latestSuccess.createdMatches }} 场 / 更新
              {{ latestSuccess.updatedMatches }} 场
            </template>
            <template v-else>等待首次同步</template>
          </div>
        </ElCard>
      </ElCol>
      <ElCol :xs="24" :sm="12" :lg="6">
        <ElCard shadow="never" class="status-card">
          <div class="status-card__label">最近失败 / 进行中</div>
          <div class="status-card__value">
            <span v-if="latestFailed" class="sb-money sb-money--out">
              {{ formatDateTime(latestFailed.startedAt) }}
            </span>
            <span v-else-if="runningLog" class="status-card__time">同步进行中…</span>
            <span v-else class="sb-muted">无异常</span>
          </div>
          <div class="status-card__desc">失败时自动退避重试，不影响已有赛事</div>
        </ElCard>
      </ElCol>
      <ElCol :xs="24" :sm="12" :lg="6">
        <ElCard shadow="never" class="status-card">
          <div class="status-card__label">同步间隔</div>
          <div class="status-card__value status-card__value--strong">60 秒（默认）</div>
          <div class="status-card__desc">可在「系统参数」中调整 pandascore 同步间隔</div>
        </ElCard>
      </ElCol>
    </ElRow>

    <ElCard class="sb-filter-card" shadow="never">
      <ElForm :inline="true" class="sb-filter-form" @submit.prevent>
        <ElFormItem label="数据源">
          <ElSelect v-model="query.source" clearable placeholder="全部" style="width: 170px">
            <ElOption label="PandaScore（电竞）" value="PANDASCORE" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="结果">
          <ElSelect v-model="query.result" clearable placeholder="全部" style="width: 130px">
            <ElOption label="进行中" value="RUNNING" />
            <ElOption label="成功" value="SUCCESS" />
            <ElOption label="失败" value="FAILED" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" @click="loadLogs(1)">查询</ElButton>
          <ElButton @click="resetQuery">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <ElCard class="sb-table-card" shadow="never">
      <div class="sb-toolbar">
        <div class="sb-toolbar-left">
          <ElButton type="primary" :loading="triggering" @click="handleTrigger">
            手动触发同步（PandaScore）
          </ElButton>
          <ElButton :loading="loading" @click="loadLogs()">刷新</ElButton>
        </div>
        <div class="sb-toolbar-right">
          <span class="sb-muted">每 15 秒自动刷新最近同步状态</span>
          <ElSwitch v-model="autoRefresh" size="small" />
        </div>
      </div>
      <div class="sb-tip">
        定时轮询自动拉取电竞未开始 / 进行中 / 已结束比赛，按「数据源 + 外部 ID」去重并自动上架；
        已结束且比分齐全并经确认窗口复查后自动结算，canceled / postponed
        自动流局退款，异常标记待人工处理。 本期仅接入 PandaScore（英雄联盟 / 王者荣耀 / CS2 / DOTA2
        / 无畏契约）。API 令牌仅通过本地配置注入，不在页面展示。
      </div>
      <ElTable v-loading="loading" :data="logs" border stripe>
        <ElTableColumn label="数据源" width="140">
          <template #default="{ row }">
            <ElTag size="small" effect="plain">
              {{ sourceLabel(row.source) }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="触发方式" width="110">
          <template #default="{ row }">
            <span>{{ row.triggerType === 'MANUAL' ? '手动' : '定时' }}</span>
            <span v-if="row.triggerByName" class="sb-muted">（{{ row.triggerByName }}）</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="结果" width="100" align="center">
          <template #default="{ row }">
            <ElTag :type="resultTag(row.result)" size="small">{{ resultLabel(row.result) }}</ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="开始时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.startedAt, true) }}</template>
        </ElTableColumn>
        <ElTableColumn label="结束时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.finishedAt, true) }}</template>
        </ElTableColumn>
        <ElTableColumn label="耗时" width="90" align="center">
          <template #default="{ row }">{{ durationText(row) }}</template>
        </ElTableColumn>
        <ElTableColumn label="新建 / 更新" width="120" align="center">
          <template #default="{ row }">
            <span class="sb-money--in">{{ row.createdMatches }}</span>
            /
            <span>{{ row.updatedMatches }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="错误信息" min-width="240">
          <template #default="{ row }">
            <ElTooltip v-if="row.errorMessage" :content="row.errorMessage" placement="top">
              <span class="sb-ellipsis error-text">{{ row.errorMessage }}</span>
            </ElTooltip>
            <span v-else class="sb-muted">-</span>
          </template>
        </ElTableColumn>
      </ElTable>
      <div class="sb-pagination">
        <ElPagination
          v-model:current-page="page.current"
          v-model:page-size="page.size"
          :total="page.total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          background
          @size-change="loadLogs(1)"
          @current-change="loadLogs()"
        />
      </div>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { fetchSyncLogs, triggerSync } from '@/api/sportbet-admin'
  import type { SyncLogItem, SyncResult, SyncSource } from '@/types/sportbet'
  import { formatDateTime } from '@/utils/sportbet'

  defineOptions({ name: 'DataSourceSync' })

  const loading = ref(false)
  const triggering = ref(false)
  const autoRefresh = ref(true)
  const logs = ref<SyncLogItem[]>([])
  const query = reactive<{ source: SyncSource | ''; result: SyncResult | '' }>({
    source: '',
    result: ''
  })
  const page = reactive({ current: 1, size: 20, total: 0 })

  const latestLog = computed(() => logs.value[0])
  const latestSuccess = computed(() => logs.value.find((item) => item.result === 'SUCCESS'))
  const latestFailed = computed(() => logs.value.find((item) => item.result === 'FAILED'))
  const runningLog = computed(() => logs.value.find((item) => item.result === 'RUNNING'))

  const sourceLabel = (source: string) => {
    const map: Record<string, string> = {
      PANDASCORE: 'PandaScore',
      FOOTBALL_DATA: 'football-data',
      BALLDONTLIE: 'BALLDONTLIE'
    }
    return map[source] || source
  }

  const resultLabel = (result: string) => {
    const map: Record<string, string> = {
      RUNNING: '进行中',
      SUCCESS: '成功',
      FAILED: '失败'
    }
    return map[result] || result || '-'
  }

  const resultTag = (result: string): 'primary' | 'success' | 'danger' => {
    if (result === 'SUCCESS') return 'success'
    if (result === 'FAILED') return 'danger'
    return 'primary'
  }

  const durationText = (row: SyncLogItem) => {
    if (!row.finishedAt) return row.result === 'RUNNING' ? '进行中' : '-'
    const start = new Date(row.startedAt).getTime()
    const end = new Date(row.finishedAt).getTime()
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return '-'
    const seconds = Math.round((end - start) / 1000)
    return seconds < 60 ? `${seconds} 秒` : `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`
  }

  const loadLogs = async (nextPage?: number) => {
    if (nextPage) page.current = nextPage
    loading.value = true
    try {
      const res = await fetchSyncLogs({
        source: query.source,
        result: query.result,
        page: page.current,
        size: page.size
      })
      logs.value = res.records || []
      page.total = res.total || 0
    } finally {
      loading.value = false
    }
  }

  const resetQuery = () => {
    query.source = ''
    query.result = ''
    loadLogs(1)
  }

  const handleTrigger = async () => {
    try {
      await ElMessageBox.confirm(
        '将立即手动触发一次 PandaScore 同步：拉取赛程 / 状态 / 最终比分并更新赛事（不会清除已有赛事）。确定继续吗？',
        '手动触发同步',
        { type: 'info', confirmButtonText: '开始同步', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    triggering.value = true
    try {
      const log = await triggerSync('PANDASCORE')
      ElMessage.success(
        log?.result === 'FAILED'
          ? '同步已触发但返回失败，请查看日志'
          : '同步已触发，请稍后刷新查看结果'
      )
      await loadLogs(1)
    } finally {
      triggering.value = false
    }
  }

  let timer: ReturnType<typeof setInterval> | null = null
  watch(autoRefresh, (enabled) => {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
    if (enabled) {
      timer = setInterval(() => {
        if (!loading.value && !triggering.value) loadLogs()
      }, 15000)
    }
  })

  onMounted(() => {
    loadLogs(1)
    timer = setInterval(() => {
      if (!loading.value && !triggering.value) loadLogs()
    }, 15000)
  })

  onBeforeUnmount(() => {
    if (timer) clearInterval(timer)
  })
</script>

<style scoped>
  .status-card__label {
    font-size: 13px;
    color: var(--art-gray-500);
  }

  .status-card__value {
    display: flex;
    gap: 8px;
    align-items: center;
    min-height: 32px;
    margin: 10px 0 6px;
    font-size: 16px;
    font-weight: 600;
  }

  .status-card__value--strong {
    font-size: 20px;
  }

  .status-card__time {
    font-size: 14px;
    font-weight: 500;
    color: var(--art-gray-700);
  }

  .status-card__desc {
    font-size: 12px;
    line-height: 1.6;
    color: var(--art-gray-500);
  }

  .error-text {
    display: inline-block;
    max-width: 100%;
    color: var(--el-color-danger);
  }
</style>
