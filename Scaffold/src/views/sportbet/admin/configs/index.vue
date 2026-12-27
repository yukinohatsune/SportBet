<template>
  <div class="sb-page">
    <ElCard class="sb-filter-card" shadow="never">
      <ElTabs v-model="activeTab">
        <ElTabPane label="系统参数" name="configs" />
        <ElTabPane label="审计日志" name="audit" />
      </ElTabs>
      <ElForm v-if="activeTab === 'audit'" :inline="true" class="sb-filter-form" @submit.prevent>
        <ElFormItem label="操作类型">
          <ElSelect
            v-model="auditQuery.action"
            clearable
            filterable
            placeholder="全部"
            style="width: 220px"
          >
            <ElOption
              v-for="item in actionOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="对象类型">
          <ElSelect
            v-model="auditQuery.targetType"
            clearable
            filterable
            placeholder="全部"
            style="width: 170px"
          >
            <ElOption
              v-for="item in targetTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" @click="loadAuditLogs(1)">查询</ElButton>
          <ElButton @click="resetAuditQuery">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <!-- 系统参数 -->
    <ElCard v-if="activeTab === 'configs'" class="sb-table-card" shadow="never">
      <div class="sb-toolbar">
        <div class="sb-toolbar-left">
          <span class="sb-muted">
            参数采用 key-value 存储；金额类以「分」存储（页面按元展示），比例类以万分比存储（500 =
            5%）。
          </span>
        </div>
        <div class="sb-toolbar-right">
          <ElButton :loading="configLoading" @click="loadConfigs">刷新</ElButton>
        </div>
      </div>
      <ElAlert
        v-if="!canEdit"
        type="warning"
        :closable="false"
        show-icon
        title="仅 super（超级管理员）可修改系统参数；当前账号仅可查看。"
      />
      <div class="sb-tip">
        修改后立即对新业务生效：抽水比例仅对之后的新下注生效（已下注单按原比例结算）；提现手续费规则仅对之后提交的提现申请生效（已提交申请按固化手续费计算）。
        所有修改均记录操作人、修改前后值与时间，可在「审计日志」查看。
      </div>
      <ElTable v-loading="configLoading" :data="configs" border stripe>
        <ElTableColumn label="参数" min-width="190">
          <template #default="{ row }">
            <div class="config-cell">
              <span class="config-cell__label">{{ metaOf(row).label }}</span>
              <span class="sb-code">{{ row.configKey }}</span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="当前值" min-width="150">
          <template #default="{ row }">
            <span class="config-value">{{ displayConfigValue(row) }}</span>
            <span class="sb-muted config-raw">原始值 {{ row.configValue }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="说明" min-width="280">
          <template #default="{ row }">
            <span class="sb-muted">{{ row.description || metaOf(row).tip }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="最近修改" width="200">
          <template #default="{ row }">
            <div v-if="row.updatedAt" class="config-cell">
              <span>{{ row.updatedByName || row.updatedBy || '-' }}</span>
              <span class="sb-muted">{{ formatDateTime(row.updatedAt, true) }}</span>
            </div>
            <span v-else class="sb-muted">-</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <ElButton
              link
              type="primary"
              :disabled="!canEdit"
              :title="canEdit ? '' : '仅 super 可修改'"
              @click="openEditDialog(row)"
            >
              修改
            </ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
    </ElCard>

    <!-- 审计日志 -->
    <ElCard v-else class="sb-table-card" shadow="never">
      <div class="sb-toolbar">
        <div class="sb-toolbar-left">
          <span class="sb-muted"
            >记录后台敏感操作（结算、提现审核 / 复核 / 打款、作废卡密、人工调账、修改参数等）</span
          >
        </div>
        <div class="sb-toolbar-right">
          <ElButton :loading="auditLoading" @click="loadAuditLogs()">刷新</ElButton>
        </div>
      </div>
      <ElTable v-loading="auditLoading" :data="auditLogs" border stripe>
        <ElTableColumn label="时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt, true) }}</template>
        </ElTableColumn>
        <ElTableColumn label="操作人" width="130">
          <template #default="{ row }">{{ row.operatorName || row.operatorId || '-' }}</template>
        </ElTableColumn>
        <ElTableColumn label="操作类型" width="180">
          <template #default="{ row }">
            <ElTag size="small" effect="plain">{{ actionLabel(row.action) }}</ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="对象类型" width="130">
          <template #default="{ row }">
            <span>{{ targetTypeLabel(row.targetType) }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="对象 ID" width="180">
          <template #default="{ row }">
            <span v-if="row.targetId" class="sb-code">{{ row.targetId }}</span>
            <span v-else class="sb-muted">-</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="详情" min-width="320">
          <template #default="{ row }">
            <ElTooltip v-if="row.detail" :content="row.detail" placement="top">
              <span class="sb-ellipsis detail-text">{{ row.detail }}</span>
            </ElTooltip>
            <span v-else class="sb-muted">-</span>
          </template>
        </ElTableColumn>
      </ElTable>
      <div class="sb-pagination">
        <ElPagination
          v-model:current-page="auditPage.current"
          v-model:page-size="auditPage.size"
          :total="auditPage.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          background
          @size-change="loadAuditLogs(1)"
          @current-change="loadAuditLogs()"
        />
      </div>
    </ElCard>

    <!-- 修改参数弹窗 -->
    <ElDialog
      v-model="editVisible"
      :title="editingRow ? `修改参数：${metaOf(editingRow).label}` : '修改参数'"
      width="520px"
      destroy-on-close
    >
      <template v-if="editingRow">
        <div class="edit-current">
          <span class="sb-code">{{ editingRow.configKey }}</span>
          <span class="sb-muted">
            当前值：{{ displayConfigValue(editingRow) }}（原始值 {{ editingRow.configValue }}）
          </span>
        </div>
        <ElForm label-width="110px">
          <ElFormItem :label="inputLabel(metaOf(editingRow))">
            <ElInputNumber
              v-if="metaOf(editingRow).type === 'percent'"
              v-model="editForm.percent"
              :min="0"
              :max="10"
              :step="0.1"
              :precision="2"
              controls-position="right"
              style="width: 180px"
            />
            <ElInputNumber
              v-else-if="metaOf(editingRow).type === 'money'"
              v-model="editForm.money"
              :min="0"
              :step="1"
              :precision="2"
              controls-position="right"
              style="width: 200px"
            />
            <ElInputNumber
              v-else-if="metaOf(editingRow).type === 'int'"
              v-model="editForm.intValue"
              :min="metaOf(editingRow).min ?? 0"
              :max="metaOf(editingRow).max ?? 86400"
              :step="10"
              controls-position="right"
              style="width: 180px"
            />
            <ElInputNumber
              v-else-if="metaOf(editingRow).type === 'rate'"
              v-model="editForm.rateValue"
              :min="metaOf(editingRow).min ?? 5"
              :max="metaOf(editingRow).max ?? 10"
              :step="0.1"
              :precision="metaOf(editingRow).precision ?? 2"
              controls-position="right"
              style="width: 180px"
            />
            <ElInput
              v-else
              v-model.trim="editForm.textValue"
              :placeholder="
                metaOf(editingRow).type === 'list'
                  ? '多个网络用英文逗号分隔，如 USDT-TRC20'
                  : '请输入 http(s) 链接，如 https://example.com/cards'
              "
            />
          </ElFormItem>
        </ElForm>
        <div class="sb-tip">
          {{ metaOf(editingRow).tip }}
          <template v-if="metaOf(editingRow).type === 'percent'">
            当前输入 {{ editForm.percent ?? 0 }}% 对应存储值
            {{ Math.round((editForm.percent ?? 0) * 100) }}。
          </template>
          <template v-else-if="metaOf(editingRow).type === 'money'">
            当前输入 {{ editForm.money ?? 0 }} 元 对应存储值 {{ yuanToFen(editForm.money) }} 分。
          </template>
        </div>
      </template>
      <template #footer>
        <ElButton @click="editVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="saving" @click="submitEdit">保存修改</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { fetchAuditLogs, fetchSystemConfigs, updateSystemConfig } from '@/api/sportbet-admin'
  import { useUserStore } from '@/store/modules/user'
  import type { AuditLogItem, SystemConfigItem } from '@/types/sportbet'
  import { fenToYuan, formatDateTime, formatRate, yuanToFen } from '@/utils/sportbet'

  defineOptions({ name: 'SystemConfig' })

  const userStore = useUserStore()
  const canEdit = computed(() => !!userStore.info?.roles?.includes('R_SUPER'))

  const activeTab = ref<'configs' | 'audit'>('configs')

  interface ConfigMeta {
    label: string
    type: 'percent' | 'money' | 'int' | 'rate' | 'list' | 'url'
    tip: string
    min?: number
    max?: number
    /** rate 类型小数位数（默认 2） */
    precision?: number
  }

  const CONFIG_META: Record<string, ConfigMeta> = {
    rake_rate_bp: {
      label: '抽水比例',
      type: 'percent',
      tip: '默认 5%，可配范围 0%–10%。下注时固化到注单，修改仅对之后的新下注生效。',
      min: 0,
      max: 1000
    },
    withdraw_fee_rate_bp: {
      label: '提现手续费率',
      type: 'percent',
      tip: '默认 1%，可配范围 0%–10%；费率设为 0 时免手续费。申请时固化到提现单，修改仅对之后的新申请生效。',
      min: 0,
      max: 1000
    },
    withdraw_fee_min: {
      label: '单笔最低手续费',
      type: 'money',
      tip: '默认 8 元；手续费 = min(max(ceil(金额 × 费率), 最低), 最高)，保存时须满足最低 ≤ 最高。',
      min: 0
    },
    withdraw_fee_max: {
      label: '单笔最高手续费',
      type: 'money',
      tip: '默认 50 元；须不低于单笔最低手续费。',
      min: 0
    },
    withdraw_daily_limit: {
      label: '提现单日上限',
      type: 'money',
      tip: '默认 50,000 元；按当日提交的提现申请金额累计（含待审核 / 待复核 / 待打款 / 已打款，不含已拒绝）。',
      min: 0
    },
    withdraw_recheck_threshold: {
      label: '大额复核阈值',
      type: 'money',
      tip: '默认 10,000 元；单笔 ≥ 阈值须经 super 复核通过后才能进入待打款并扣手续费。',
      min: 0
    },
    usdt_rate_min: {
      label: 'USDT 参考汇率下限',
      type: 'rate',
      tip: '默认 6，可配范围 5–10，支持两位小数；管理端提现审核页参考汇率低于该值时以红色加粗字体警告。须小于上限，修改后立即生效。',
      min: 5,
      max: 10
    },
    usdt_rate_max: {
      label: 'USDT 参考汇率上限',
      type: 'rate',
      tip: '默认 8.5，可配范围 5–10，支持两位小数；管理端提现审核页参考汇率高于该值时以红色加粗字体警告。须大于下限，修改后立即生效。',
      min: 5,
      max: 10
    },
    usdt_rate_fallback: {
      label: 'USDT 参考汇率兜底值',
      type: 'rate',
      precision: 4,
      tip: '默认 6.8，可配范围 5–10，支持最多四位小数；实时行情获取失败且无上次成功汇率时作为折算与异常警告的兜底参考值（行情正常时不使用）。修改后立即生效。',
      min: 5,
      max: 10
    },
    pandascore_sync_interval_seconds: {
      label: 'PandaScore 同步间隔',
      type: 'int',
      tip: '电竞数据源定时轮询间隔（秒），建议 60–300 秒；修改后下一个调度周期生效。',
      min: 30,
      max: 3600
    },
    withdraw_crypto_networks: {
      label: '提现网络白名单',
      type: 'list',
      tip: '逗号分隔的网络标识，默认 USDT-TRC20；V1 仅限低成本网络，不开放 BTC / ERC20 等高费网络；修改前请评估链上转账成本与最低手续费。'
    },
    card_purchase_url: {
      label: '卡密购买地址',
      type: 'url',
      tip: 'H5 卡密充值弹窗中向尚未购买卡密的用户展示「前往购买卡密」跳转链接；须以 http:// 或 https:// 开头（≤ 255 字符），留空则不展示购买入口；修改后立即生效。'
    }
  }

  const metaOf = (row: SystemConfigItem): ConfigMeta =>
    CONFIG_META[row.configKey] || { label: row.configKey, type: 'list', tip: '自定义参数' }

  const displayConfigValue = (row: SystemConfigItem) => {
    const meta = metaOf(row)
    const raw = row.configValue
    if (meta.type === 'percent') return formatRate(Number(raw))
    if (meta.type === 'money') return fenToYuan(Number(raw), true)
    if (meta.type === 'int') return `${raw} 秒`
    if (meta.type === 'rate') return `¥${raw} / USDT`
    if (meta.type === 'url') return raw || '未配置（不展示购买入口）'
    return raw || '-'
  }

  const inputLabel = (meta: ConfigMeta) => {
    if (meta.type === 'percent') return `${meta.label}（%）`
    if (meta.type === 'money') return `${meta.label}（元）`
    if (meta.type === 'int') return `${meta.label}（秒）`
    if (meta.type === 'rate') return `${meta.label}（元 / USDT）`
    return meta.label
  }

  // ==================== 参数列表 ====================
  const configLoading = ref(false)
  const configs = ref<SystemConfigItem[]>([])
  const saving = ref(false)
  const editVisible = ref(false)
  const editingRow = ref<SystemConfigItem | null>(null)
  const editForm = reactive<{
    percent: number | undefined
    money: number | undefined
    intValue: number | undefined
    rateValue: number | undefined
    textValue: string
  }>({
    percent: undefined,
    money: undefined,
    intValue: undefined,
    rateValue: undefined,
    textValue: ''
  })

  const loadConfigs = async () => {
    configLoading.value = true
    try {
      configs.value = (await fetchSystemConfigs()) || []
    } finally {
      configLoading.value = false
    }
  }

  const openEditDialog = (row: SystemConfigItem) => {
    if (!canEdit.value) {
      ElMessage.warning('仅 super 可修改系统参数')
      return
    }
    editingRow.value = row
    const meta = metaOf(row)
    const raw = row.configValue
    editForm.percent = undefined
    editForm.money = undefined
    editForm.intValue = undefined
    editForm.rateValue = undefined
    editForm.textValue = raw || ''
    if (meta.type === 'percent') editForm.percent = Number(raw) / 100
    else if (meta.type === 'money') editForm.money = Number(raw) / 100
    else if (meta.type === 'int') editForm.intValue = Number(raw)
    else if (meta.type === 'rate') editForm.rateValue = Number(raw)
    editVisible.value = true
  }

  const currentConfigValue = (key: string) =>
    configs.value.find((item) => item.configKey === key)?.configValue

  const submitEdit = async () => {
    if (!editingRow.value) return
    const row = editingRow.value
    const meta = metaOf(row)
    let nextValueText = ''
    let newRaw = ''

    if (meta.type === 'percent') {
      if (editForm.percent == null || Number.isNaN(editForm.percent)) {
        ElMessage.warning('请输入有效的比例值')
        return
      }
      const bp = Math.round(editForm.percent * 100)
      const max = meta.max ?? 1000
      if (bp < 0 || bp > max) {
        ElMessage.warning(`比例需在 0% – ${formatRate(max)} 之间`)
        return
      }
      newRaw = String(bp)
      nextValueText = `${formatRate(bp)}`
    } else if (meta.type === 'money') {
      if (editForm.money == null || Number.isNaN(editForm.money)) {
        ElMessage.warning('请输入有效的金额')
        return
      }
      if (editForm.money < 0) {
        ElMessage.warning('金额不能为负数')
        return
      }
      const fen = yuanToFen(editForm.money)
      newRaw = String(fen)
      nextValueText = fenToYuan(fen, true)

      // 校验最低 ≤ 最高
      const minValue =
        row.configKey === 'withdraw_fee_min'
          ? fen
          : Number(currentConfigValue('withdraw_fee_min') ?? 800)
      const maxValue =
        row.configKey === 'withdraw_fee_max'
          ? fen
          : Number(currentConfigValue('withdraw_fee_max') ?? 5000)
      if (row.configKey === 'withdraw_fee_min' || row.configKey === 'withdraw_fee_max') {
        if (minValue > maxValue) {
          ElMessage.warning('单笔最低手续费不能高于单笔最高手续费，请先调整另一项')
          return
        }
      }
      if (row.configKey === 'withdraw_recheck_threshold') {
        const limit = Number(currentConfigValue('withdraw_daily_limit') ?? 5000000)
        if (fen > limit) {
          ElMessage.warning(`大额复核阈值不应高于单日上限 ${fenToYuan(limit, true)}`)
          return
        }
      }
      if (row.configKey === 'withdraw_daily_limit') {
        const threshold = Number(currentConfigValue('withdraw_recheck_threshold') ?? 1000000)
        if (fen < threshold) {
          ElMessage.warning(`单日上限不应低于大额复核阈值 ${fenToYuan(threshold, true)}`)
          return
        }
      }
    } else if (meta.type === 'int') {
      if (editForm.intValue == null || Number.isNaN(editForm.intValue)) {
        ElMessage.warning('请输入有效的整数')
        return
      }
      const intValue = Math.round(editForm.intValue)
      if (intValue < (meta.min ?? 0) || intValue > (meta.max ?? 86400)) {
        ElMessage.warning(`间隔需在 ${meta.min ?? 0} – ${meta.max ?? 86400} 秒之间`)
        return
      }
      newRaw = String(intValue)
      nextValueText = `${intValue} 秒`
    } else if (meta.type === 'rate') {
      if (editForm.rateValue == null || Number.isNaN(editForm.rateValue)) {
        ElMessage.warning('请输入有效的参考汇率')
        return
      }
      const factor = 10 ** (meta.precision ?? 2)
      const rateValue = Math.round(editForm.rateValue * factor) / factor
      if (rateValue < 5 || rateValue > 10) {
        ElMessage.warning('参考汇率需在 5 – 10 之间')
        return
      }
      const minRate =
        row.configKey === 'usdt_rate_min'
          ? rateValue
          : Number(currentConfigValue('usdt_rate_min') ?? 6)
      const maxRate =
        row.configKey === 'usdt_rate_max'
          ? rateValue
          : Number(currentConfigValue('usdt_rate_max') ?? 8.5)
      if (row.configKey === 'usdt_rate_min' || row.configKey === 'usdt_rate_max') {
        if (minRate >= maxRate) {
          ElMessage.warning('USDT 参考汇率下限必须小于上限，请先调整另一项')
          return
        }
      }
      newRaw = String(rateValue)
      nextValueText = `¥${newRaw} / USDT`
    } else if (meta.type === 'url') {
      const url = editForm.textValue.trim()
      if (url.length > 255) {
        ElMessage.warning('链接长度不能超过 255 个字符')
        return
      }
      if (url && !/^https?:\/\/[^\s]+$/i.test(url)) {
        ElMessage.warning('请输入以 http:// 或 https:// 开头的有效链接')
        return
      }
      newRaw = url
      nextValueText = url || '未配置（不展示购买入口）'
    } else {
      const items = editForm.textValue
        .split(/[,，\s]+/)
        .map((item) => item.trim().toUpperCase())
        .filter(Boolean)
      if (!items.length) {
        ElMessage.warning('请至少填写一个允许的提现网络，如 USDT-TRC20')
        return
      }
      const invalid = items.find((item) => !/^[A-Z0-9_]+-[A-Z0-9_]+$/.test(item))
      if (invalid) {
        ElMessage.warning(`网络标识格式不正确：${invalid}（示例：USDT-TRC20）`)
        return
      }
      if (items.some((item) => ['BTC', 'ERC20', 'ETH'].includes(item.split('-')[1] || ''))) {
        ElMessage.warning('仅允许配置低成本网络，不开放 BTC / ERC20 等高费网络')
        return
      }
      newRaw = items.join(',')
      nextValueText = newRaw
    }

    if (newRaw === String(row.configValue)) {
      ElMessage.info('参数值未发生变化')
      return
    }

    try {
      await ElMessageBox.confirm(
        `参数「${meta.label}」（${row.configKey}）
修改前：${displayConfigValue(row)}（${row.configValue}）
修改后：${nextValueText}（${newRaw}）
${row.configKey === 'rake_rate_bp' ? '抽水比例修改仅对之后的新下注生效，已下注单按原比例结算。' : ''}
${row.configKey.startsWith('withdraw_') ? '提现规则修改仅对之后提交的提现申请生效，已提交申请按固化规则计算。' : ''}
${row.configKey === 'card_purchase_url' ? '卡密购买地址修改后立即在 H5 卡密充值弹窗生效。' : ''}
${row.configKey === 'usdt_rate_fallback' ? '兜底汇率仅在实时行情获取失败且无上次成功汇率时用于折算与告警，修改后立即生效。' : ''}
${row.configKey === 'usdt_rate_min' || row.configKey === 'usdt_rate_max' ? 'USDT 汇率异常警告区间修改后立即在提现审核页生效（仅影响警告提示，不改变实际折算金额）。' : ''}
确定保存修改吗？`,
        '确认修改系统参数',
        { type: 'warning', confirmButtonText: '确认修改', cancelButtonText: '取消' }
      )
    } catch {
      return
    }

    saving.value = true
    try {
      await updateSystemConfig(row.configKey, newRaw)
      ElMessage.success('参数已更新，已记录审计日志')
      editVisible.value = false
      await loadConfigs()
    } finally {
      saving.value = false
    }
  }

  // ==================== 审计日志 ====================
  const auditLoading = ref(false)
  const auditLogs = ref<AuditLogItem[]>([])
  const auditPage = reactive({ current: 1, size: 20, total: 0 })
  const auditQuery = reactive({ action: '', targetType: '' })

  const actionOptions = [
    { value: 'SETTLE_MATCH', label: '结算赛事（人工）' },
    { value: 'AUTO_SETTLE_MATCH', label: '自动结算赛事' },
    { value: 'CANCEL_MATCH', label: '取消赛事' },
    { value: 'APPROVE_WITHDRAWAL', label: '提现审核通过' },
    { value: 'REJECT_WITHDRAWAL', label: '提现审核拒绝' },
    { value: 'RECHECK_WITHDRAWAL', label: '提现大额复核' },
    { value: 'MARK_WITHDRAW_PAID', label: '提现标记已打款' },
    { value: 'ADJUST_BALANCE', label: '人工调账' },
    { value: 'CREATE_CARD_BATCH', label: '创建卡密批次' },
    { value: 'VOID_CARD_KEY', label: '作废卡密' },
    { value: 'BATCH_VOID_CARD_KEYS', label: '批量作废卡密' },
    { value: 'UPDATE_CONFIG', label: '修改系统参数' },
    { value: 'TRIGGER_SYNC', label: '手动触发同步' }
  ]

  const targetTypeOptions = [
    { value: 'MATCH', label: '赛事' },
    { value: 'WITHDRAWAL', label: '提现单' },
    { value: 'WALLET', label: '钱包 / 用户' },
    { value: 'CARD_BATCH', label: '卡密批次' },
    { value: 'CARD_KEY', label: '卡密' },
    { value: 'SYSTEM_CONFIG', label: '系统参数' },
    { value: 'SYNC_LOG', label: '同步任务' }
  ]

  const actionLabel = (action: string) =>
    actionOptions.find((item) => item.value === action)?.label || action || '-'

  const targetTypeLabel = (type: string) =>
    targetTypeOptions.find((item) => item.value === type)?.label || type || '-'

  const loadAuditLogs = async (nextPage?: number) => {
    if (nextPage) auditPage.current = nextPage
    auditLoading.value = true
    try {
      const res = await fetchAuditLogs({
        action: auditQuery.action,
        targetType: auditQuery.targetType,
        page: auditPage.current,
        size: auditPage.size
      })
      auditLogs.value = res.records || []
      auditPage.total = res.total || 0
    } finally {
      auditLoading.value = false
    }
  }

  const resetAuditQuery = () => {
    auditQuery.action = ''
    auditQuery.targetType = ''
    loadAuditLogs(1)
  }

  watch(activeTab, (tab) => {
    if (tab === 'audit') {
      loadAuditLogs(1)
    }
  })

  onMounted(() => {
    loadConfigs()
  })
</script>

<style scoped>
  .config-cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .config-cell__label {
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .config-value {
    display: block;
    font-size: 15px;
    font-weight: 700;
    color: var(--el-color-primary);
  }

  .config-raw {
    display: block;
  }

  .detail-text {
    display: inline-block;
    max-width: 100%;
  }

  .edit-current {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px;
    margin-bottom: 14px;
    background: var(--art-gray-100);
    border-radius: 8px;
  }
</style>
