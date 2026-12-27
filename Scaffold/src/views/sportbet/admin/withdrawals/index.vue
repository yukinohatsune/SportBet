<template>
  <div class="sb-page">
    <ElCard class="sb-filter-card" shadow="never">
      <div class="sb-tip" style="margin-bottom: 12px">
        <template v-if="publicConfig">
          提现规则：最低提现 <b>{{ fenToYuan(publicConfig.withdrawMinAmount, true) }}</b
          >， 手续费 <b>{{ formatRate(publicConfig.withdrawFeeRateBp) }}</b> + 单笔最低
          <b>{{ fenToYuan(publicConfig.withdrawFeeMin, true) }}</b> + 单笔最高
          <b>{{ fenToYuan(publicConfig.withdrawFeeMax, true) }}</b
          >（申请时固化，最终审核通过进入待打款时从冻结金额内扣除）， 单笔 ≥
          <b>{{ fenToYuan(publicConfig.withdrawRecheckThreshold, true) }}</b> 须 super 复核，
          单日上限 <b>{{ fenToYuan(publicConfig.withdrawDailyLimit, true) }}</b
          >， 允许网络：<b>{{ publicConfig.withdrawCryptoNetworks?.join(' / ') || 'USDT-TRC20' }}</b
          >。 收款账号为申请时快照，线下打款前请务必人工核对。
          <div
            v-if="usdtRate"
            class="usdt-rate-bar"
            :class="{ 'usdt-rate-bar--warn': usdtRateAbnormal }"
          >
            当前参考汇率：1 USDT ≈ ¥<span class="usdt-rate-value">{{ usdtRate.usdtCnyRate }}</span>
            （美元官方汇率中间价 · {{ usdtRateStatusText }}，非 USDT
            场外成交价，仅供参考，实际以线下打款为准）
            <template v-if="usdtRateAbnormal">。注意：{{ usdtRateAbnormalText }}</template>
          </div>
        </template>
        <template v-else>提现规则加载中…</template>
      </div>
      <ElForm :inline="true" class="sb-filter-form" @submit.prevent>
        <ElFormItem label="关键词">
          <ElInput
            v-model.trim="query.keyword"
            clearable
            placeholder="用户名 / 邮箱 / 地址"
            style="width: 240px"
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
      <ElTabs v-model="activeStatus" @tab-change="handleTabChange">
        <ElTabPane
          v-for="tab in statusTabs"
          :key="tab.value"
          :label="tab.label"
          :name="tab.value"
        />
      </ElTabs>
      <div class="sb-toolbar">
        <div class="sb-toolbar-left">
          <span class="sb-muted">
            当前筛选共 {{ page.total }} 条记录；待复核单仅 super 可操作。
          </span>
        </div>
        <div class="sb-toolbar-right">
          <ElButton :loading="loading" @click="loadList()">刷新</ElButton>
        </div>
      </div>
      <ElTable v-loading="loading" :data="list" border stripe>
        <ElTableColumn label="用户" min-width="140">
          <template #default="{ row }">
            <div class="user-cell">
              <span class="user-cell__name">{{ row.username || '-' }}</span>
              <span v-if="row.email" class="sb-muted">{{ row.email }}</span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="提现金额" width="130" align="right">
          <template #default="{ row }">
            <span class="sb-money">{{ fenToYuan(row.amount, true) }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="手续费 / 实际打款" width="160" align="right">
          <template #default="{ row }">
            <div class="fee-cell">
              <span class="sb-muted">
                手续费 {{ fenToYuan(row.feeAmount, true) }}（{{ formatRate(row.feeRateBp) }}）
              </span>
              <span class="sb-money sb-money--out">
                实付 {{ fenToYuan(actualPay(row), true) }}
              </span>
              <span v-if="usdtRate" class="sb-muted" :class="{ 'usdt-warn': usdtRateAbnormal }">
                ≈ {{ cnyFenToUsdt(actualPay(row), usdtRate.usdtCnyRate) }} USDT
              </span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="收款信息（快照）" min-width="320">
          <template #default="{ row }">
            <div class="account-cell">
              <ElTag size="small" effect="plain">
                {{ row.cryptoCurrency }}-{{ row.cryptoNetwork }}
              </ElTag>
              <ElTooltip :content="row.cryptoAddress" placement="top">
                <span class="sb-ellipsis sb-code account-address">{{ row.cryptoAddress }}</span>
              </ElTooltip>
              <ElButton
                v-if="row.cryptoAddress"
                link
                type="primary"
                size="small"
                title="复制完整收款地址"
                @click.stop="copyText(row.cryptoAddress, '收款地址')"
              >
                复制
              </ElButton>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="状态" width="100" align="center">
          <template #default="{ row }">
            <ElTag :type="statusTag(row.status)" size="small">
              {{ WITHDRAW_STATUS_LABEL[row.status as WithdrawalStatus] || row.status }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="申请时间" width="160">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <ElButton link type="primary" @click="openDetail(row)">详情</ElButton>
            <template v-if="row.status === 'PENDING'">
              <ElButton link type="success" @click="handleApprove(row)">通过</ElButton>
              <ElButton link type="danger" @click="handleReject(row)">拒绝</ElButton>
            </template>
            <template v-else-if="row.status === 'RECHECK'">
              <ElButton
                link
                type="warning"
                :disabled="!isSuper"
                :title="isSuper ? '' : '仅 super 可复核'"
                @click="openRecheckDialog(row)"
              >
                复核
              </ElButton>
            </template>
            <template v-else-if="row.status === 'WAITING_PAY'">
              <ElButton link type="primary" @click="handlePaid(row)">标记已打款</ElButton>
            </template>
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
          @size-change="loadList(1)"
          @current-change="loadList()"
        />
      </div>
    </ElCard>

    <!-- 详情抽屉 -->
    <ElDrawer v-model="detailVisible" title="提现单详情" size="600px" destroy-on-close>
      <div v-loading="detailLoading" class="detail-body">
        <template v-if="detail">
          <div class="detail-head">
            <div class="detail-head__amount">
              <span class="sb-muted">提现金额</span>
              <span class="detail-head__num">{{ fenToYuan(detail.amount, true) }}</span>
            </div>
            <ElTag :type="statusTag(detail.status)" size="large">
              {{ WITHDRAW_STATUS_LABEL[detail.status] || detail.status }}
            </ElTag>
          </div>

          <h4 class="sb-section-title">资金与手续费</h4>
          <ElDescriptions :column="2" border size="small">
            <ElDescriptionsItem label="提现金额">{{
              fenToYuan(detail.amount, true)
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="手续费率">{{
              formatRate(detail.feeRateBp)
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="手续费">{{
              fenToYuan(detail.feeAmount, true)
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="实际打款金额">
              <span class="sb-money sb-money--out">{{ fenToYuan(actualPay(detail), true) }}</span>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="申请时间">{{
              formatDateTime(detail.createdAt, true)
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="手续费扣除时间">
              {{ detail.feeChargedAt ? formatDateTime(detail.feeChargedAt, true) : '-' }}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="用户备注" :span="2">{{
              detail.remark || '-'
            }}</ElDescriptionsItem>
          </ElDescriptions>

          <h4 class="sb-section-title" style="margin-top: 16px"
            >收款账号（申请时快照，线下打款请人工核对）</h4
          >
          <ElDescriptions :column="1" border size="small">
            <ElDescriptionsItem label="币种">{{ detail.cryptoCurrency }}</ElDescriptionsItem>
            <ElDescriptionsItem label="网络 / 链">{{ detail.cryptoNetwork }}</ElDescriptionsItem>
            <ElDescriptionsItem label="收款地址">
              <span class="sb-code address-block">{{ detail.cryptoAddress }}</span>
              <ElButton
                v-if="detail.cryptoAddress"
                link
                type="primary"
                size="small"
                class="copy-btn"
                @click="copyText(detail.cryptoAddress, '收款地址')"
              >
                复制
              </ElButton>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="折合 USDT（参考）">
              <template v-if="usdtRate">
                <span class="sb-money" :class="{ 'usdt-warn': usdtRateAbnormal }"
                  >≈ {{ cnyFenToUsdt(actualPay(detail), usdtRate.usdtCnyRate) }} USDT</span
                >
                <span class="sb-muted usdt-note" :class="{ 'usdt-warn': usdtRateAbnormal }">
                  按美元官方汇率中间价近似折算（1 USDT ≈ ¥{{ usdtRate.usdtCnyRate }}，{{
                    usdtRateStatusText
                  }}），非 USDT 场外成交价，仅供参考
                  <template v-if="usdtRateAbnormal">；{{ usdtRateAbnormalText }}</template>
                </span>
              </template>
              <span v-else class="sb-muted">汇率暂不可用</span>
            </ElDescriptionsItem>
          </ElDescriptions>

          <h4 class="sb-section-title" style="margin-top: 16px">用户与风控信息</h4>
          <ElDescriptions :column="2" border size="small">
            <ElDescriptionsItem label="用户名">{{ detail.username || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="邮箱">{{ detail.email || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="可用余额">
              {{ fenToYuan(detail.walletAvailableBalance, true) }}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="冻结余额">
              {{ fenToYuan(detail.walletFrozenBalance, true) }}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="待打码金额">
              {{ fenToYuan(detail.walletPendingWagerAmount, true) }}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="有效流水">
              {{
                detail.validTurnoverAmount != null
                  ? fenToYuan(detail.validTurnoverAmount, true)
                  : '-'
              }}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="最近卡密兑换">
              {{ detail.lastCardRedeemAt ? formatDateTime(detail.lastCardRedeemAt, true) : '-' }}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="当日累计提现">
              {{ fenToYuan(detail.todayWithdrawnAmount, true) }}
            </ElDescriptionsItem>
          </ElDescriptions>

          <h4 class="sb-section-title" style="margin-top: 16px">处理记录</h4>
          <ElDescriptions :column="1" border size="small">
            <ElDescriptionsItem label="审核">
              {{ detail.auditedByName || detail.auditedBy || '-' }} /
              {{ detail.auditedAt ? formatDateTime(detail.auditedAt, true) : '-' }}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="复核">
              {{ detail.recheckByName || detail.recheckBy || '-' }} /
              {{ detail.recheckAt ? formatDateTime(detail.recheckAt, true) : '-' }}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="打款">
              {{ detail.paidByName || detail.paidBy || '-' }} /
              {{ detail.paidAt ? formatDateTime(detail.paidAt, true) : '-' }}
            </ElDescriptionsItem>
            <ElDescriptionsItem label="拒绝原因">
              <span :class="{ 'sb-money--out': detail.rejectReason }">{{
                detail.rejectReason || '-'
              }}</span>
            </ElDescriptionsItem>
          </ElDescriptions>
        </template>
      </div>
      <template #footer>
        <template v-if="detail">
          <template v-if="detail.status === 'PENDING'">
            <ElButton type="success" @click="handleApprove(detail)">审核通过</ElButton>
            <ElButton type="danger" @click="handleReject(detail)">拒绝</ElButton>
          </template>
          <template v-else-if="detail.status === 'RECHECK'">
            <ElButton type="warning" :disabled="!isSuper" @click="openRecheckDialog(detail)">
              {{ isSuper ? 'super 复核' : '仅 super 可复核' }}
            </ElButton>
          </template>
          <template v-else-if="detail.status === 'WAITING_PAY'">
            <ElButton type="primary" @click="handlePaid(detail)">标记已打款</ElButton>
          </template>
          <ElButton @click="detailVisible = false">关闭</ElButton>
        </template>
      </template>
    </ElDrawer>

    <!-- super 复核弹窗 -->
    <ElDialog v-model="recheckVisible" title="大额提现复核（super）" width="500px" destroy-on-close>
      <template v-if="recheckTarget">
        <div class="recheck-summary">
          <div>用户：{{ recheckTarget.username || recheckTarget.userId }}</div>
          <div>
            提现金额：<b>{{ fenToYuan(recheckTarget.amount, true) }}</b
            >，手续费 {{ fenToYuan(recheckTarget.feeAmount, true) }}，实际打款
            <b>{{ fenToYuan(actualPay(recheckTarget), true) }}</b>
          </div>
          <div class="sb-muted">
            收款账号：{{ recheckTarget.cryptoCurrency }}-{{ recheckTarget.cryptoNetwork }}
            {{ recheckTarget.cryptoAddress }}
            <ElButton
              v-if="recheckTarget.cryptoAddress"
              link
              type="primary"
              size="small"
              class="copy-btn"
              @click="copyText(recheckTarget.cryptoAddress, '收款地址')"
            >
              复制
            </ElButton>
          </div>
        </div>
        <ElForm label-width="90px">
          <ElFormItem label="复核结果">
            <ElRadioGroup v-model="recheckForm.approved">
              <ElRadio :value="true">复核通过（进入待打款并扣手续费）</ElRadio>
              <ElRadio :value="false">复核拒绝（全额解冻退回）</ElRadio>
            </ElRadioGroup>
          </ElFormItem>
          <ElFormItem :label="recheckForm.approved ? '复核备注' : '拒绝原因'">
            <ElInput
              v-model.trim="recheckForm.remark"
              type="textarea"
              :rows="3"
              maxlength="200"
              show-word-limit
              :placeholder="recheckForm.approved ? '选填' : '必填：请填写拒绝原因'"
            />
          </ElFormItem>
        </ElForm>
      </template>
      <template #footer>
        <ElButton @click="recheckVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitRecheck">提交复核</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    approveWithdrawal,
    fetchAdminWithdrawalDetail,
    fetchAdminWithdrawals,
    markWithdrawalPaid,
    recheckWithdrawal,
    rejectWithdrawal
  } from '@/api/sportbet-admin'
  import { fetchPublicConfig, fetchUsdtRate } from '@/api/sportbet-public'
  import { useUserStore } from '@/store/modules/user'
  import type {
    ExchangeRateInfo,
    PublicConfig,
    WithdrawalAdminDetail,
    WithdrawalItem,
    WithdrawalStatus
  } from '@/types/sportbet'
  import {
    WITHDRAW_STATUS_LABEL,
    cnyFenToUsdt,
    fenToYuan,
    formatDateTime,
    formatRate
  } from '@/utils/sportbet'

  defineOptions({ name: 'WithdrawalAudit' })

  const userStore = useUserStore()
  const isSuper = computed(() => !!userStore.info?.roles?.includes('R_SUPER'))

  const publicConfig = ref<PublicConfig | null>(null)
  const usdtRate = ref<ExchangeRateInfo | null>(null)

  const loading = ref(false)
  const detailLoading = ref(false)
  const submitting = ref(false)
  const list = ref<WithdrawalAdminDetail[]>([])
  const activeStatus = ref<WithdrawalStatus | 'ALL'>('PENDING')
  const query = reactive({ keyword: '' })
  const page = reactive({ current: 1, size: 20, total: 0 })

  const statusTabs: Array<{ label: string; value: WithdrawalStatus | 'ALL' }> = [
    { label: '待审核', value: 'PENDING' },
    { label: '待复核', value: 'RECHECK' },
    { label: '待打款', value: 'WAITING_PAY' },
    { label: '已打款', value: 'PAID' },
    { label: '已拒绝', value: 'REJECTED' },
    { label: '全部', value: 'ALL' }
  ]

  const statusTag = (
    status: WithdrawalStatus
  ): 'success' | 'warning' | 'info' | 'danger' | 'primary' => {
    if (status === 'PENDING') return 'warning'
    if (status === 'RECHECK') return 'danger'
    if (status === 'WAITING_PAY') return 'primary'
    if (status === 'PAID') return 'success'
    return 'info'
  }

  const actualPay = (row: Pick<WithdrawalItem, 'amount' | 'feeAmount'>) =>
    Math.max(0, Number(row.amount || 0) - Number(row.feeAmount || 0))

  // 复制完整文本（收款地址可能被省略号截断，避免手工抄写出错）
  const copyText = async (raw?: string | null, label = '内容') => {
    const value = (raw || '').trim()
    if (!value) return
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = value
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(textarea)
        if (!ok) throw new Error('copy failed')
      }
      ElMessage.success(`${label}已复制`)
    } catch {
      ElMessage.error('复制失败，请手动选择文本复制')
    }
  }

  const loadConfig = async () => {
    try {
      publicConfig.value = await fetchPublicConfig()
    } catch {
      publicConfig.value = null
    }
  }

  const loadUsdtRate = async () => {
    try {
      usdtRate.value = await fetchUsdtRate()
    } catch {
      // 汇率获取失败时不展示折算提示
      usdtRate.value = null
    }
  }

  /** 参考汇率常规区间（系统配置 usdt_rate_min / usdt_rate_max，缺省 6~8.5）：超出区间或行情获取失败均视为异常，用红色加粗警告 */
  const usdtRateMin = computed(() => publicConfig.value?.usdtRateMin ?? 6)
  const usdtRateMax = computed(() => publicConfig.value?.usdtRateMax ?? 8.5)

  const usdtRateAbnormal = computed(() => {
    const rateInfo = usdtRate.value
    if (!rateInfo) return false
    if (!rateInfo.live) return true
    const value = Number(rateInfo.usdtCnyRate)
    return (
      !Number.isFinite(value) ||
      value <= 0 ||
      value < usdtRateMin.value ||
      value > usdtRateMax.value
    )
  })

  /** 参考汇率状态说明（实时行情 / 上次成功汇率 / 系统兜底汇率） */
  const usdtRateStatusText = computed(() => {
    const rateInfo = usdtRate.value
    if (!rateInfo) return ''
    if (rateInfo.live) return `行情 ${formatDateTime(rateInfo.updatedAt)}`
    if (rateInfo.fallbackSource === 'LAST') {
      return `行情获取失败，使用上次成功汇率（获取于 ${formatDateTime(rateInfo.updatedAt)}）`
    }
    return '行情获取失败，使用系统兜底参考汇率'
  })

  const usdtRateAbnormalText = computed(() => {
    const rateInfo = usdtRate.value
    if (!rateInfo) return ''
    if (!rateInfo.live) {
      return rateInfo.fallbackSource === 'LAST'
        ? '当前非实时行情（上次成功汇率），请人工核实后再打款'
        : '当前非实时行情（系统兜底参考汇率），请人工核实后再打款'
    }
    const value = Number(rateInfo.usdtCnyRate)
    if (!Number.isFinite(value) || value <= 0) return '汇率数据无效，请人工核实后再打款'
    if (value < usdtRateMin.value || value > usdtRateMax.value) {
      return `汇率偏离常规区间（${usdtRateMin.value}~${usdtRateMax.value}），请人工核实后再打款`
    }
    return ''
  })

  const loadList = async (nextPage?: number) => {
    if (nextPage) page.current = nextPage
    loading.value = true
    try {
      const res = await fetchAdminWithdrawals({
        status: activeStatus.value === 'ALL' ? '' : activeStatus.value,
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

  const handleTabChange = () => {
    loadList(1)
  }

  const resetQuery = () => {
    query.keyword = ''
    loadList(1)
  }

  // ==================== 详情 ====================
  const detailVisible = ref(false)
  const detail = ref<WithdrawalAdminDetail | null>(null)

  const openDetail = async (row: WithdrawalAdminDetail) => {
    detailVisible.value = true
    detail.value = row
    detailLoading.value = true
    try {
      detail.value = await fetchAdminWithdrawalDetail(row.id)
    } finally {
      detailLoading.value = false
    }
  }

  const refreshAfterAction = async (id?: string) => {
    await loadList()
    if (detailVisible.value && detail.value && (!id || detail.value.id === id)) {
      try {
        detail.value = await fetchAdminWithdrawalDetail(detail.value.id)
      } catch {
        detailVisible.value = false
      }
    }
  }

  // ==================== 审核通过 ====================
  const handleApprove = async (row: WithdrawalAdminDetail) => {
    const threshold = publicConfig.value?.withdrawRecheckThreshold ?? 1000000
    const needRecheck = row.amount >= threshold
    const message = needRecheck
      ? `提现金额 ${fenToYuan(row.amount, true)} ≥ 复核阈值 ${fenToYuan(threshold, true)}，审核通过后将进入「待复核」，不扣手续费，须 super 复核通过后再进入待打款。确定通过吗？`
      : `审核通过后将进入「待打款」，从冻结金额中扣除手续费 ${fenToYuan(row.feeAmount, true)}，实际待打款 ${fenToYuan(actualPay(row), true)}。确定通过吗？`
    try {
      await ElMessageBox.confirm(message, '审核通过', {
        type: 'warning',
        confirmButtonText: '确认通过',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await approveWithdrawal(row.id)
    ElMessage.success(needRecheck ? '已通过，进入待复核' : '已通过，进入待打款')
    await refreshAfterAction(row.id)
  }

  // ==================== 拒绝 ====================
  const handleReject = async (row: WithdrawalAdminDetail) => {
    let reason = ''
    try {
      const res = await ElMessageBox.prompt(
        `拒绝提现单（${fenToYuan(row.amount, true)}）后，冻结金额将全额解冻退回用户可用余额，不收取手续费。请填写拒绝原因：`,
        '拒绝提现',
        {
          type: 'warning',
          confirmButtonText: '确认拒绝',
          cancelButtonText: '取消',
          inputType: 'textarea',
          inputPlaceholder: '必填：拒绝原因（用户可见）',
          inputValidator: (value: string) => {
            if (!value || !value.trim()) return '请填写拒绝原因'
            if (value.trim().length > 200) return '拒绝原因不能超过 200 字'
            return true
          }
        }
      )
      reason = res.value.trim()
    } catch {
      return
    }
    await rejectWithdrawal(row.id, reason)
    ElMessage.success('已拒绝，冻结金额已全额退回')
    await refreshAfterAction(row.id)
  }

  // ==================== super 复核 ====================
  const recheckVisible = ref(false)
  const recheckTarget = ref<WithdrawalAdminDetail | null>(null)
  const recheckForm = reactive({ approved: true, remark: '' })

  const openRecheckDialog = (row: WithdrawalAdminDetail) => {
    if (!isSuper.value) {
      ElMessage.warning('仅 super 可复核大额提现')
      return
    }
    recheckTarget.value = row
    recheckForm.approved = true
    recheckForm.remark = ''
    recheckVisible.value = true
  }

  const submitRecheck = async () => {
    if (!recheckTarget.value) return
    if (!recheckForm.approved && !recheckForm.remark.trim()) {
      ElMessage.warning('复核拒绝必须填写拒绝原因')
      return
    }
    submitting.value = true
    try {
      const target = recheckTarget.value
      await recheckWithdrawal(target.id, {
        approved: recheckForm.approved,
        remark: recheckForm.remark || undefined
      })
      ElMessage.success(
        recheckForm.approved ? '复核通过，已进入待打款并扣手续费' : '已复核拒绝，冻结金额已全额退回'
      )
      recheckVisible.value = false
      await refreshAfterAction(target.id)
    } finally {
      submitting.value = false
    }
  }

  // ==================== 标记已打款 ====================
  // 打款确认文案中的 USDT 折算提示（无汇率时不追加）
  const usdtConfirmHint = (row: WithdrawalAdminDetail) => {
    if (!usdtRate.value) return ''
    const amountText = cnyFenToUsdt(actualPay(row), usdtRate.value.usdtCnyRate)
    const suffix = usdtRate.value.live
      ? '美元官方汇率中间价'
      : usdtRate.value.fallbackSource === 'LAST'
        ? '行情获取失败，使用上次成功汇率'
        : '行情不可用，按系统兜底参考汇率'
    const warn = usdtRateAbnormal.value ? `\n注意：${usdtRateAbnormalText.value}` : ''
    return `\n折合 USDT（参考）：≈ ${amountText} USDT（1 USDT ≈ ¥${usdtRate.value.usdtCnyRate}，${suffix}，非 USDT 场外价；以实际打款为准）${warn}`
  }

  const paidConfirmMessage = (row: WithdrawalAdminDetail) => {
    const amountLine = `实际打款金额：${fenToYuan(actualPay(row), true)}`
    const irreversibleLine = '确认后剩余冻结金额将被扣减（资金离开系统），操作不可撤销。'
    return `请确认已按以下快照账号完成线下打款：
币种 / 网络：${row.cryptoCurrency}-${row.cryptoNetwork}
收款地址：${row.cryptoAddress}
${amountLine}${usdtConfirmHint(row)}
${irreversibleLine}`
  }

  const handlePaid = async (row: WithdrawalAdminDetail) => {
    try {
      await ElMessageBox.confirm(paidConfirmMessage(row), '标记已打款', {
        type: 'warning',
        confirmButtonText: '确认已打款',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await markWithdrawalPaid(row.id)
    ElMessage.success('已标记为已打款')
    await refreshAfterAction(row.id)
  }

  onMounted(async () => {
    await Promise.all([loadConfig(), loadUsdtRate(), loadList(1)])
  })
</script>

<style scoped>
  .user-cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .user-cell__name {
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .fee-cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
    align-items: flex-end;
  }

  .account-cell {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .account-address {
    display: inline-block;
    max-width: 170px;
  }

  .copy-btn {
    height: auto;
    padding: 0;
    margin-left: 6px;
    vertical-align: baseline;
  }

  .usdt-note {
    margin-left: 8px;
    font-size: 12px;
  }

  .usdt-rate-bar {
    margin-top: 6px;
    font-weight: 600;
    color: var(--art-gray-700);
  }

  .usdt-rate-value {
    font-weight: 700;
  }

  .usdt-rate-bar--warn {
    font-weight: 700;
    color: var(--el-color-danger);
  }

  .usdt-warn {
    font-weight: 700;
    color: var(--el-color-danger);
  }

  .detail-body {
    min-height: 200px;
  }

  .detail-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px;
    margin-bottom: 16px;
    background: var(--art-gray-100);
    border-radius: 8px;
  }

  .detail-head__amount {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .detail-head__num {
    font-size: 24px;
    font-weight: 700;
    color: var(--art-gray-900);
  }

  .address-block {
    display: inline-block;
    word-break: break-all;
    white-space: normal;
  }

  .recheck-summary {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 12px;
    margin-bottom: 14px;
    font-size: 13px;
    line-height: 1.7;
    color: var(--art-gray-700);
    word-break: break-all;
    background: var(--art-gray-100);
    border-radius: 8px;
  }
</style>
