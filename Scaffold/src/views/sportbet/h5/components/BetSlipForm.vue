<template>
  <div class="bet-slip-form">
    <div class="h5-sheet__body">
      <div class="bet-sheet-info">
        <div>{{ matchName }}</div>
        <div class="h5-muted">
          {{ marketDisplayTitle(market) }} ·
          <strong style="color: #fff">{{ option.optionValue }}</strong>
        </div>
        <div v-if="isMyPicked" class="h5-muted" style="margin-top: 4px; color: var(--h5-gold)">
          已押该选项，本次为追加下注
        </div>
      </div>

      <div class="h5-field">
        <label class="h5-label">可用余额：¥{{ fenToYuan(wallet?.availableBalance ?? 0) }}</label>
        <div class="h5-input-row">
          <input
            v-model="amountYuan"
            class="h5-input"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.01"
            placeholder="请输入下注金额（元）"
          />
          <span class="h5-muted">元</span>
        </div>
      </div>

      <div class="h5-chip-row">
        <button
          v-for="amount in quickAmounts"
          :key="amount"
          type="button"
          class="h5-chip"
          :class="{ 'is-active': amountYuan === String(amount) }"
          @click="amountYuan = String(amount)"
        >
          ¥{{ amount }}
        </button>
      </div>

      <div class="bet-sheet-calc">
        <div class="bet-sheet-calc__row">
          <span class="h5-muted">下注金额</span>
          <span class="h5-money">¥{{ fenToYuan(amountFen) }}</span>
        </div>
        <div class="bet-sheet-calc__row">
          <span class="h5-muted">抽水（{{ formatRate(rakeRate) }}）</span>
          <span class="h5-muted">¥{{ fenToYuan(rakeAmount) }}</span>
        </div>
        <div class="bet-sheet-calc__row">
          <span class="h5-muted">净入池</span>
          <span class="h5-money">¥{{ fenToYuan(netAmount) }}</span>
        </div>
        <div class="bet-sheet-calc__row">
          <span class="h5-muted">预计参考赔率（含本金）</span>
          <span class="h5-option__odds">{{ estimatedOdds }}</span>
        </div>
      </div>

      <div v-if="blockReason" class="h5-tip h5-tip--danger" style="margin: 10px 0 0">
        {{ blockReason }}
      </div>
      <div
        v-else-if="amountError && amountYuan"
        class="h5-tip h5-tip--warn"
        style="margin: 10px 0 0"
      >
        {{ amountError }}
      </div>
      <div class="h5-muted" style="margin-top: 10px">
        参考赔率随奖池动态变化，最终以结算时奖池为准；下注后不可撤销。
      </div>
    </div>

    <div class="h5-sheet__foot">
      <button
        type="button"
        class="h5-btn h5-btn--block"
        :disabled="submitting || !!blockReason || !!amountError"
        @click="handleSubmit"
      >
        {{ submitting ? '提交中...' : `确认下注 ¥${fenToYuan(amountFen)}` }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { fetchMyBets, fetchMyWallet, placeBet } from '@/api/sportbet-user'
  import { useUserStore } from '@/store/modules/user'
  import type { BetOrderItem, Market, MarketOption, WalletOverview } from '@/types/sportbet'
  import {
    calcReferenceOdds,
    fenToYuan,
    formatRate,
    marketDisplayTitle,
    yuanToFen
  } from '@/utils/sportbet'

  defineOptions({ name: 'H5BetSlipForm' })

  const props = withDefaults(
    defineProps<{
      matchId: string
      matchName: string
      market: Market
      option: MarketOption
      rakeRateBp?: number
    }>(),
    { rakeRateBp: 500 }
  )

  const emit = defineEmits<{
    (e: 'placed'): void
    (e: 'close'): void
    (e: 'busy', value: boolean): void
  }>()

  const userStore = useUserStore()
  const { isLogin } = storeToRefs(userStore)

  const wallet = ref<WalletOverview | null>(null)
  const myBets = ref<BetOrderItem[]>([])
  const amountYuan = ref('')
  const submitting = ref(false)
  const quickAmounts = [10, 50, 100, 500, 1000]

  const rakeRate = computed(() => props.rakeRateBp ?? 500)

  const amountFen = computed(() => yuanToFen(amountYuan.value))
  const rakeAmount = computed(() =>
    amountFen.value > 0 ? Math.ceil((amountFen.value * rakeRate.value) / 10000) : 0
  )
  const netAmount = computed(() => Math.max(0, amountFen.value - rakeAmount.value))

  const amountError = computed(() => {
    const raw = amountYuan.value.trim()
    if (!raw) return '请输入下注金额'
    if (!/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(raw)) return '金额格式不正确（最多两位小数）'
    if (amountFen.value <= 0) return '下注金额必须大于 0'
    if (wallet.value && amountFen.value > wallet.value.availableBalance) return '可用余额不足'
    return ''
  })

  const estimatedOdds = computed(() => {
    const total = props.market.totalPool + netAmount.value
    const pool = props.option.poolAmount + netAmount.value
    return calcReferenceOdds(total, pool, rakeRate.value)
  })

  /** 同盘口互斥：每个盘口取一条待结算注单的已选选项 */
  const picked = computed(() => {
    const bet = myBets.value.find(
      (item) => item.status === 'PENDING' && item.marketId === props.market.id && item.optionId
    )
    if (!bet) return null
    return { optionId: bet.optionId, optionValue: bet.optionValue || '' }
  })

  const isMyPicked = computed(() => !!picked.value && picked.value.optionId === props.option.id)

  const blockReason = computed(() => {
    if (picked.value && picked.value.optionId !== props.option.id) {
      return `同盘口已押「${picked.value.optionValue || '其他选项'}」，仅可追加已选选项`
    }
    if (props.market.status !== 'OPEN') return '盘口已封盘，无法下注'
    if (props.option.status !== 'ACTIVE') return '该选项已不可下注'
    return ''
  })

  const loadWallet = async () => {
    if (!isLogin.value) {
      wallet.value = null
      return
    }
    try {
      wallet.value = await fetchMyWallet()
    } catch {
      // 忽略钱包加载失败，下注时后端会强校验
    }
  }

  const loadMyBets = async () => {
    if (!isLogin.value) {
      myBets.value = []
      return
    }
    try {
      const res = await fetchMyBets({ matchId: props.matchId, page: 1, size: 50 })
      myBets.value = res.records || []
    } catch {
      myBets.value = []
    }
  }

  const handleSubmit = async () => {
    if (blockReason.value) {
      ElMessage.warning(blockReason.value)
      return
    }
    if (amountError.value) {
      ElMessage.warning(amountError.value)
      return
    }
    submitting.value = true
    emit('busy', true)
    try {
      await placeBet({
        matchId: props.matchId,
        marketId: props.market.id,
        optionId: props.option.id,
        amount: amountFen.value
      })
      ElMessage.success('下注成功')
      window.dispatchEvent(new CustomEvent('sportbet:wallet-refresh'))
      emit('placed')
      emit('close')
    } catch {
      // 业务错误已由 HTTP 拦截器统一提示
    } finally {
      submitting.value = false
      emit('busy', false)
    }
  }

  onMounted(() => {
    loadWallet()
    loadMyBets()
  })
</script>

<style scoped>
  .bet-sheet-info {
    padding: 10px 12px;
    margin-bottom: 12px;
    font-size: 14px;
    font-weight: 600;
    color: #fff;
    background: var(--h5-bg-2);
    border: 1px solid var(--h5-border);
    border-radius: 10px;
  }

  .bet-sheet-calc {
    padding: 10px 12px;
    background: var(--h5-bg-2);
    border: 1px solid var(--h5-border);
    border-radius: 10px;
  }

  .bet-sheet-calc__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 0;
    font-size: 13px;
  }
</style>
