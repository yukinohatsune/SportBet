<template>
  <div class="h5-narrow">
    <div class="h5-page-head">
      <h1 class="h5-page-head__title">提现申请</h1>
      <button type="button" class="h5-wd-account-link" @click="showAccountDialog = true">
        收款地址 ›
      </button>
    </div>

    <div v-if="loading && !overview" class="h5-empty">提现信息加载中...</div>

    <template v-else-if="overview">
      <!-- 钱包概览 -->
      <div class="h5-card">
        <div class="h5-card__title">
          <span>账户金额</span>
          <button
            type="button"
            class="h5-btn h5-btn--ghost h5-btn--sm"
            :disabled="refreshing"
            @click="loadOverview()"
          >
            {{ refreshing ? '刷新中...' : '刷新' }}
          </button>
        </div>
        <div class="h5-stat-grid">
          <div class="h5-stat">
            <span class="h5-stat__label">可提现金额</span>
            <span class="h5-stat__value h5-stat__value--gold">
              ¥{{ fenToYuan(overview.wallet.withdrawableAmount) }}
            </span>
          </div>
          <div class="h5-stat">
            <span class="h5-stat__label">可用余额</span>
            <span class="h5-stat__value h5-stat__value--green">
              ¥{{ fenToYuan(overview.wallet.availableBalance) }}
            </span>
          </div>
          <div class="h5-stat">
            <span class="h5-stat__label">冻结金额</span>
            <span class="h5-stat__value">¥{{ fenToYuan(overview.wallet.frozenBalance) }}</span>
          </div>
          <div class="h5-stat">
            <span class="h5-stat__label">待打码金额</span>
            <span class="h5-stat__value">¥{{ fenToYuan(overview.wallet.pendingWagerAmount) }}</span>
          </div>
        </div>
        <div class="h5-withdraw-today">
          <span>今日已提现 ¥{{ fenToYuan(overview.todayWithdrawnAmount) }}</span>
          <span>
            单日上限 ¥{{ fenToYuan(overview.config.withdrawDailyLimit) }}（剩余 ¥{{
              fenToYuan(todayRemaining)
            }}）
          </span>
        </div>
      </div>

      <div v-if="cooldownActive" class="h5-tip h5-tip--danger">
        卡密充值冷却中：最近一次卡密充值后 24 小时内不可提现，剩余
        <strong>{{ remainingText }}</strong
        >，冷却结束时间 {{ formatDateTime(overview.cooldownEndAt, true) }}。
      </div>

      <!-- 提现表单 -->
      <div class="h5-card">
        <div class="h5-card__title">
          <span>申请提现</span>
        </div>

        <!-- 提现方式（仅支持 USDT 一种方式） -->
        <div class="h5-field">
          <div class="h5-label">提现方式</div>
          <div class="h5-withdraw-method">
            <span class="h5-tag h5-tag--primary">USDT</span>
            <span class="h5-muted">仅支持 USDT 收款，管理员线下打款</span>
          </div>
        </div>

        <!-- USDT 收款账号选择（提交时快照所选账号） -->
        <div class="h5-withdraw-account">
          <div class="h5-label" style="margin-bottom: 6px"> USDT 收款账号（提交时自动快照） </div>
          <template v-if="accounts.length > 0">
            <H5Select
              v-model="selectedOptionLabel"
              :options="accountOptionLabels"
              placeholder="请选择收款账号"
            />
            <template v-if="selectedAccount">
              <div style="display: flex; gap: 6px; align-items: center; margin: 8px 0 4px">
                <span class="h5-tag h5-tag--primary">
                  {{ selectedAccount.cryptoCurrency }}-{{ selectedAccount.cryptoNetwork }}
                </span>
                <span v-if="selectedAccount.isDefault" class="h5-tag h5-tag--info">默认</span>
                <span v-if="!accountInWhitelist" class="h5-tag h5-tag--danger">不在白名单</span>
              </div>
              <div class="h5-withdraw-account__addr">{{ selectedAccount.cryptoAddress }}</div>
            </template>
          </template>
          <template v-else>
            <div class="h5-muted" style="margin-bottom: 8px">尚未设置收款账号</div>
            <button
              type="button"
              class="h5-btn h5-btn--gold h5-btn--sm"
              @click="showAccountDialog = true"
            >
              去设置收款账号
            </button>
          </template>
        </div>

        <div class="h5-field">
          <label class="h5-label">
            提现金额（最低 ¥{{ fenToYuan(overview.config.withdrawMinAmount) }}）
          </label>
          <div class="h5-input-row">
            <input
              v-model="amountYuan"
              class="h5-input"
              type="number"
              inputmode="decimal"
              min="0"
              step="0.01"
              placeholder="请输入提现金额（元）"
              :disabled="!!blockReason"
            />
            <span class="h5-muted">元</span>
          </div>
        </div>

        <div class="h5-chip-row">
          <button type="button" class="h5-chip" @click="setAllAmount">可提现全部</button>
          <button
            v-for="quick in quickAmounts"
            :key="quick"
            type="button"
            class="h5-chip"
            :class="{ 'is-active': amountYuan === String(quick) }"
            @click="amountYuan = String(quick)"
          >
            ¥{{ quick }}
          </button>
        </div>

        <div class="h5-sheet-calc">
          <div class="h5-sheet-calc__row">
            <span class="h5-muted">提现金额</span>
            <span class="h5-money">¥{{ fenToYuan(amountFen) }}</span>
          </div>
          <div class="h5-sheet-calc__row">
            <span class="h5-muted">手续费</span>
            <span class="h5-money">¥{{ fenToYuan(feeAmount) }}</span>
          </div>
          <div class="h5-sheet-calc__row">
            <span class="h5-muted">实际到账（打款金额）</span>
            <span class="h5-money h5-money--gold">¥{{ fenToYuan(actualPay) }}</span>
          </div>
          <template v-if="usdtRate">
            <div v-if="actualPay > 0" class="h5-sheet-calc__row">
              <span class="h5-muted">参考折合 USDT</span>
              <span class="h5-money"
                >≈ {{ cnyFenToUsdt(actualPay, usdtRate.usdtCnyRate) }} USDT</span
              >
            </div>
            <div class="h5-muted" style="margin-top: 4px">
              参考汇率：1 USDT ≈ ¥{{ usdtRate.usdtCnyRate }}（{{ usdtRateHint }}），非 USDT
              场外成交价，汇率每日波动，实际打款数量以管理员线下打款为准。
            </div>
          </template>
          <div class="h5-muted" style="margin-top: 4px">
            手续费规则：{{ feeRuleText }}；手续费在审核通过进入待打款时从冻结金额中扣除，实际打款 =
            提现金额 − 手续费。
          </div>
        </div>

        <div v-if="needRecheck" class="h5-tip h5-tip--warn" style="margin: 10px 0 0">
          单笔提现 ≥ ¥{{ fenToYuan(overview.config.withdrawRecheckThreshold) }}
          需超级管理员复核，审核时间可能延长。
        </div>

        <div class="h5-field" style="margin-top: 12px">
          <label class="h5-label">备注（选填）</label>
          <input
            v-model="remark"
            class="h5-input"
            type="text"
            maxlength="200"
            placeholder="可填写备注信息"
            :disabled="!!blockReason"
          />
        </div>

        <div v-if="blockReason" class="h5-tip h5-tip--danger" style="margin-bottom: 10px">
          {{ blockReason }}
        </div>
        <div v-else-if="amountError" class="h5-tip h5-tip--warn" style="margin-bottom: 10px">
          {{ amountError }}
        </div>

        <button
          type="button"
          class="h5-btn h5-btn--block"
          :disabled="!canSubmit"
          @click="handleSubmit"
        >
          {{ submitting ? '提交中...' : '提交提现申请' }}
        </button>
      </div>

      <!-- 提现规则 -->
      <div class="h5-card">
        <div class="h5-card__title">
          <span>提现规则</span>
        </div>
        <ul class="h5-rule-list">
          <li
            >最低提现 ¥{{ fenToYuan(overview.config.withdrawMinAmount) }}；单日提现上限 ¥{{
              fenToYuan(overview.config.withdrawDailyLimit)
            }}。</li
          >
          <li>手续费规则：{{ feeRuleText }}。</li>
          <li>每笔卡密充值后 24 小时内不可申请提现（以最近一次充值时间起算）。</li>
          <li>可提现金额 = 可用余额 − 待打码金额；卡密充值需完成 1 倍有效打码后才可提现。</li>
          <li
            >单笔提现 ≥ ¥{{
              fenToYuan(overview.config.withdrawRecheckThreshold)
            }}
            需超级管理员复核。</li
          >
          <li>提交申请后金额立即冻结；审核拒绝将全额解冻退回可用余额。</li>
          <li>
            提现方式仅支持 USDT
            收款：提现时从已保存的收款账号中选择，提交时快照所选账号的币种、网络与地址；仅支持白名单网络：{{
              whitelistText
            }}。
          </li>
          <li>
            线下打款按 USDT 折算：实际到账金额 ÷ 参考汇率（当前 1 USDT ≈ ¥{{
              usdtRate?.usdtCnyRate ?? '-'
            }}，按美元官方汇率中间价近似折算，非 USDT
            场外成交价），页面折算仅供参考，具体打款数量以管理员线下打款为准。
          </li>
        </ul>
      </div>
    </template>

    <!-- 提现记录 -->
    <div class="h5-card">
      <div class="h5-card__title">
        <span>提现记录</span>
      </div>
      <div v-if="recordsLoading && records.length === 0" class="h5-empty">加载中...</div>
      <div v-else-if="records.length === 0" class="h5-empty">暂无提现记录</div>
      <template v-else>
        <div v-for="item in records" :key="item.id" class="h5-wd-record">
          <div class="h5-wd-record__head">
            <span class="h5-money h5-money--gold">¥{{ fenToYuan(item.amount) }}</span>
            <span class="h5-wd-record__tags">
              <span class="h5-tag" :class="withdrawStatusClass(item.status)">
                {{ WITHDRAW_STATUS_LABEL[item.status] || item.status }}
              </span>
            </span>
          </div>
          <div class="h5-muted">
            手续费 ¥{{ fenToYuan(item.feeAmount) }}（{{ formatRate(item.feeRateBp) }}）· 实到账 ¥{{
              fenToYuan(Math.max(0, item.amount - item.feeAmount))
            }}
          </div>
          <div class="h5-muted h5-wd-record__addr">
            {{ item.cryptoCurrency }}-{{ item.cryptoNetwork }} · {{ item.cryptoAddress }}
          </div>
          <div v-if="item.remark" class="h5-muted">备注：{{ item.remark }}</div>
          <div v-if="item.rejectReason" class="h5-muted" style="color: var(--h5-danger)">
            拒绝原因：{{ item.rejectReason }}
          </div>
          <div class="h5-wd-record__foot">
            <span>申请 {{ formatDateTime(item.createdAt, true) }}</span>
            <span v-if="item.paidAt">打款 {{ formatDateTime(item.paidAt, true) }}</span>
            <span v-else-if="item.auditedAt">审核 {{ formatDateTime(item.auditedAt, true) }}</span>
          </div>
        </div>
        <button
          v-if="hasMore"
          type="button"
          class="h5-load-more"
          :disabled="recordsLoadingMore"
          @click="loadMoreRecords"
        >
          {{ recordsLoadingMore ? '加载中...' : '加载更多' }}
        </button>
      </template>
    </div>

    <CryptoAccountDialog
      v-if="showAccountDialog"
      @close="showAccountDialog = false"
      @changed="handleAccountChanged"
    />
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { fetchUsdtRate } from '@/api/sportbet-public'
  import { applyWithdrawal, fetchMyWithdrawals, fetchWithdrawOverview } from '@/api/sportbet-user'
  import type {
    CryptoAccount,
    ExchangeRateInfo,
    WithdrawalItem,
    WithdrawalStatus,
    WithdrawOverview
  } from '@/types/sportbet'
  import {
    WITHDRAW_STATUS_LABEL,
    calcWithdrawFee,
    cnyFenToUsdt,
    fenToYuan,
    formatDateTime,
    formatRate,
    yuanToFen
  } from '@/utils/sportbet'
  import CryptoAccountDialog from '../components/CryptoAccountDialog.vue'
  import H5Select from '../components/H5Select.vue'

  defineOptions({ name: 'H5Withdraw' })

  const PAGE_SIZE = 10
  const quickAmounts = [100, 500, 1000, 5000]

  const overview = ref<WithdrawOverview | null>(null)
  const loading = ref(true)
  const refreshing = ref(false)
  const loadedAt = ref(Date.now())
  const nowTs = ref(Date.now())
  const showAccountDialog = ref(false)
  const selectedAccountId = ref('')

  const amountYuan = ref('')
  const remark = ref('')
  const submitting = ref(false)
  const usdtRate = ref<ExchangeRateInfo | null>(null)

  const records = ref<WithdrawalItem[]>([])
  const recordsPage = ref(1)
  const recordsTotal = ref(0)
  const recordsLoading = ref(false)
  const recordsLoadingMore = ref(false)

  let timer: ReturnType<typeof setInterval> | null = null

  const hasMore = computed(() => records.value.length < recordsTotal.value)

  const amountFen = computed(() => yuanToFen(amountYuan.value))

  const feeAmount = computed(() => {
    const cfg = overview.value?.config
    if (!cfg) return 0
    return calcWithdrawFee(
      amountFen.value,
      cfg.withdrawFeeRateBp,
      cfg.withdrawFeeMin,
      cfg.withdrawFeeMax
    )
  })

  const actualPay = computed(() => Math.max(0, amountFen.value - feeAmount.value))

  const feeRuleText = computed(() => {
    const cfg = overview.value?.config
    if (!cfg) return '-'
    if (!cfg.withdrawFeeRateBp) return '免手续费'
    return `${formatRate(cfg.withdrawFeeRateBp)}，最低 ¥${fenToYuan(cfg.withdrawFeeMin)}，最高 ¥${fenToYuan(cfg.withdrawFeeMax)}`
  })

  const todayRemaining = computed(() => {
    const o = overview.value
    if (!o) return 0
    return Math.max(0, o.config.withdrawDailyLimit - o.todayWithdrawnAmount)
  })

  const remainingSeconds = computed(() => {
    const o = overview.value
    if (!o) return 0
    const elapsed = Math.floor((nowTs.value - loadedAt.value) / 1000)
    let base = 0
    if (o.cooldownRemainingSeconds != null) {
      base = o.cooldownRemainingSeconds
    } else if (o.cooldownEndAt) {
      base = Math.max(0, Math.floor((parseTime(o.cooldownEndAt) - loadedAt.value) / 1000))
    }
    return Math.max(0, base - elapsed)
  })

  const cooldownActive = computed(() => {
    const o = overview.value
    if (!o || !o.inCooldown) return false
    if (o.cooldownRemainingSeconds != null) return remainingSeconds.value > 0
    if (o.cooldownEndAt) return parseTime(o.cooldownEndAt) > nowTs.value
    return true
  })

  const remainingText = computed(() => {
    const total = remainingSeconds.value
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const seconds = total % 60
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
  })

  const accounts = computed<CryptoAccount[]>(() => overview.value?.accounts || [])

  const accountOptionBase = (account: CryptoAccount) => {
    const name = account.label || '收款账号'
    const tail = account.cryptoAddress.slice(-4)
    return `${name} · ${account.cryptoCurrency}-${account.cryptoNetwork} · 尾号${tail}`
  }

  /** 下拉选项文本（同名同尾号时追加序号保证可区分） */
  const accountOptionLabels = computed(() => {
    const used = new Map<string, number>()
    return accounts.value.map((account) => {
      const base = accountOptionBase(account)
      const count = (used.get(base) || 0) + 1
      used.set(base, count)
      return count === 1 ? base : `${base} (${count})`
    })
  })

  const selectedAccount = computed(() => {
    const id = selectedAccountId.value
    return accounts.value.find((a) => a.id === id) || null
  })

  const selectedOptionLabel = computed({
    get: () => {
      const index = accounts.value.findIndex((a) => a.id === selectedAccountId.value)
      return index >= 0 ? accountOptionLabels.value[index] : ''
    },
    set: (label: string) => {
      const index = accountOptionLabels.value.indexOf(label)
      if (index >= 0) selectedAccountId.value = accounts.value[index].id || ''
    }
  })

  const syncSelectedAccount = () => {
    const list = accounts.value
    if (list.length === 0) {
      selectedAccountId.value = ''
      return
    }
    if (selectedAccountId.value && list.some((a) => a.id === selectedAccountId.value)) return
    const defaultId = overview.value?.defaultAccountId
    const fallback = list.find((a) => a.id === defaultId) || list[0]
    selectedAccountId.value = fallback?.id || ''
  }

  const accountInWhitelist = computed(() => {
    const o = overview.value
    const acc = selectedAccount.value
    if (!o || !acc) return false
    const pair = `${acc.cryptoCurrency}-${acc.cryptoNetwork}`
    return (o.config.withdrawCryptoNetworks || []).includes(pair)
  })

  const whitelistText = computed(() => {
    const list = overview.value?.config.withdrawCryptoNetworks || []
    return list.length > 0 ? list.join('、') : '未配置'
  })

  const needRecheck = computed(() => {
    const cfg = overview.value?.config
    if (!cfg) return false
    if (!cfg.withdrawRecheckThreshold || cfg.withdrawRecheckThreshold <= 0) return false
    return amountFen.value >= cfg.withdrawRecheckThreshold
  })

  const baseBlockReason = computed(() => {
    const o = overview.value
    if (!o) return ''
    if (cooldownActive.value) {
      return `卡密充值冷却中，剩余 ${remainingText.value}，冷却结束后方可申请提现`
    }
    if (o.wallet.withdrawableAmount < o.config.withdrawMinAmount) {
      return `可提现金额不足最低提现额 ¥${fenToYuan(o.config.withdrawMinAmount)}`
    }
    if (todayRemaining.value <= 0) return '今日提现额度已用完，请明日再试'
    return ''
  })

  const blockReason = computed(() => {
    if (baseBlockReason.value) return baseBlockReason.value
    if (accounts.value.length === 0) return '尚未设置收款账号，请先设置后再申请提现'
    if (!selectedAccount.value) return '请选择收款账号'
    if (!accountInWhitelist.value) return '所选收款账号网络不在提现白名单内，请先修改收款账号'
    return ''
  })

  const amountError = computed(() => {
    const o = overview.value
    const raw = amountYuan.value.trim()
    if (!raw || !o) return ''
    if (!/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(raw)) return '金额格式不正确（最多两位小数）'
    const fen = amountFen.value
    if (fen <= 0) return '提现金额必须大于 0'
    if (fen < o.config.withdrawMinAmount) {
      return `最低提现金额为 ¥${fenToYuan(o.config.withdrawMinAmount)}`
    }
    if (fen > o.wallet.withdrawableAmount) {
      return `超过可提现金额 ¥${fenToYuan(o.wallet.withdrawableAmount)}`
    }
    if (fen > todayRemaining.value) {
      return `超过今日剩余提现额度 ¥${fenToYuan(todayRemaining.value)}`
    }
    return ''
  })

  const canSubmit = computed(() => {
    if (submitting.value) return false
    if (!amountYuan.value.trim() || amountFen.value <= 0) return false
    if (amountError.value || blockReason.value) return false
    return true
  })

  const parseTime = (value?: string | null): number => {
    if (!value) return 0
    const normalized = value.includes('T') ? value : value.replace(' ', 'T')
    const ts = new Date(normalized).getTime()
    return Number.isFinite(ts) ? ts : 0
  }

  const withdrawStatusClass = (status: WithdrawalStatus) => {
    if (status === 'PAID') return 'h5-tag--primary'
    if (status === 'PENDING' || status === 'WAITING_PAY') return 'h5-tag--warn'
    if (status === 'RECHECK') return 'h5-tag--info'
    return 'h5-tag--danger'
  }

  /** 参考汇率来源说明（实时行情 / 上次成功汇率 / 系统兜底汇率） */
  const usdtRateHint = computed(() => {
    const rateInfo = usdtRate.value
    if (!rateInfo) return ''
    if (rateInfo.live) return `美元官方汇率中间价 ${formatDateTime(rateInfo.updatedAt)}`
    if (rateInfo.fallbackSource === 'LAST') {
      return `行情暂不可用，按上次成功汇率（获取于 ${formatDateTime(rateInfo.updatedAt)}）`
    }
    return '行情暂不可用，按系统兜底参考汇率'
  })

  const loadUsdtRate = async () => {
    try {
      usdtRate.value = await fetchUsdtRate()
    } catch {
      // 汇率获取失败时不展示折算提示
      usdtRate.value = null
    }
  }

  const loadOverview = async (silent = false) => {
    if (!silent) {
      if (!overview.value) loading.value = true
      refreshing.value = true
    }
    try {
      overview.value = await fetchWithdrawOverview()
      syncSelectedAccount()
      loadedAt.value = Date.now()
      nowTs.value = Date.now()
    } catch {
      // 忽略
    } finally {
      loading.value = false
      refreshing.value = false
    }
  }

  const handleAccountChanged = () => {
    loadOverview(true)
  }

  const loadRecords = async () => {
    recordsLoading.value = true
    try {
      const res = await fetchMyWithdrawals({ page: 1, size: PAGE_SIZE })
      records.value = res.records || []
      recordsTotal.value = res.total || 0
      recordsPage.value = 1
    } catch {
      records.value = []
      recordsTotal.value = 0
    } finally {
      recordsLoading.value = false
    }
  }

  const loadMoreRecords = async () => {
    if (recordsLoadingMore.value || !hasMore.value) return
    recordsLoadingMore.value = true
    try {
      const nextPage = recordsPage.value + 1
      const res = await fetchMyWithdrawals({ page: nextPage, size: PAGE_SIZE })
      records.value = [...records.value, ...(res.records || [])]
      recordsTotal.value = res.total || 0
      recordsPage.value = nextPage
    } finally {
      recordsLoadingMore.value = false
    }
  }

  const refreshAll = async () => {
    await Promise.all([loadOverview(true), loadRecords()])
  }

  const setAllAmount = () => {
    const o = overview.value
    if (!o) return
    const maxFen = Math.max(0, Math.min(o.wallet.withdrawableAmount, todayRemaining.value))
    amountYuan.value = maxFen > 0 ? String(Number((maxFen / 100).toFixed(2))) : ''
  }

  const handleSubmit = async () => {
    const o = overview.value
    if (!o) return
    if (blockReason.value) {
      ElMessage.warning(blockReason.value)
      return
    }
    if (amountError.value) {
      ElMessage.warning(amountError.value)
      return
    }
    const account = selectedAccount.value
    if (!account?.id) {
      ElMessage.warning('请选择收款账号')
      return
    }
    const summary = `提现金额 ¥${fenToYuan(amountFen.value)}，手续费 ¥${fenToYuan(feeAmount.value)}，实际到账 ¥${fenToYuan(actualPay.value)}。`
    const accountName = account.label
      ? `${account.label}（${account.cryptoCurrency}-${account.cryptoNetwork}）`
      : `${account.cryptoCurrency}-${account.cryptoNetwork}`
    const payText = `USDT 收款账号 ${accountName}：${account.cryptoAddress}。`
    try {
      await ElMessageBox.confirm(
        `${summary}${payText}提交后金额立即冻结，审核拒绝将全额解冻退回。确定提交提现申请吗？`,
        '确认提现',
        {
          confirmButtonText: '确认提交',
          cancelButtonText: '取消',
          type: 'warning'
        }
      )
    } catch {
      return
    }
    submitting.value = true
    try {
      await applyWithdrawal({
        amount: amountFen.value,
        accountId: account.id,
        remark: remark.value.trim() || undefined
      })
      ElMessage.success('提现申请已提交，金额已冻结')
      amountYuan.value = ''
      remark.value = ''
      await refreshAll()
    } finally {
      submitting.value = false
    }
  }

  watch(remainingSeconds, (val, oldVal) => {
    if (oldVal > 0 && val === 0 && overview.value?.inCooldown) {
      loadOverview(true)
    }
  })

  onMounted(() => {
    loadOverview()
    loadRecords()
    loadUsdtRate()
    timer = setInterval(() => {
      nowTs.value = Date.now()
    }, 1000)
  })

  onBeforeUnmount(() => {
    if (timer) clearInterval(timer)
  })
</script>

<style scoped>
  .h5-withdraw-method {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .h5-wd-account-link {
    padding: 0;
    margin-left: auto;
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    color: var(--h5-primary-2);
    cursor: pointer;
    background: transparent;
    border: 0;
  }

  .h5-withdraw-today {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    justify-content: space-between;
    padding-top: 10px;
    margin-top: 10px;
    font-size: 12px;
    color: var(--h5-muted);
    border-top: 1px dashed var(--h5-border);
  }

  .h5-withdraw-account {
    padding: 10px 12px;
    margin-bottom: 12px;
    background: var(--h5-bg-2);
    border: 1px solid var(--h5-border);
    border-radius: 10px;
  }

  .h5-withdraw-account__addr {
    font-family: ui-monospace, sfmono-regular, menlo, monaco, consolas, monospace;
    font-size: 12px;
    line-height: 1.6;
    color: var(--h5-text);
    word-break: break-all;
  }

  .h5-sheet-calc {
    padding: 10px 12px;
    background: var(--h5-bg-2);
    border: 1px solid var(--h5-border);
    border-radius: 10px;
  }

  .h5-sheet-calc__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 0;
    font-size: 13px;
  }

  .h5-wd-record {
    padding: 12px 0;
    border-bottom: 1px dashed var(--h5-border);
  }

  .h5-wd-record:last-child {
    border-bottom: 0;
  }

  .h5-wd-record__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;
  }

  .h5-wd-record__tags {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }

  .h5-wd-record__addr {
    word-break: break-all;
  }

  .h5-wd-record__foot {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    justify-content: space-between;
    margin-top: 6px;
    font-size: 11px;
    color: var(--h5-muted);
  }

  .h5-rule-list {
    padding-left: 18px;
    margin: 0;
    font-size: 12px;
    line-height: 1.9;
    color: var(--h5-text-2);
  }
</style>
