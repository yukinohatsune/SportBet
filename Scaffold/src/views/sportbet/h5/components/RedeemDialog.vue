<template>
  <div class="h5-modal-mask" @click.self="emit('close')">
    <div class="h5-modal" role="dialog" aria-modal="true" aria-label="卡密充值">
      <div class="h5-modal__head">
        <h3 class="h5-modal__title">卡密充值</h3>
        <button type="button" class="h5-modal__close" aria-label="关闭" @click="emit('close')">
          ✕
        </button>
      </div>
      <div class="h5-modal__body">
        <div class="h5-stat-grid" style="margin-bottom: 12px">
          <div class="h5-stat">
            <span class="h5-stat__label">可用余额</span>
            <span class="h5-stat__value h5-stat__value--green">
              ¥{{ fenToYuan(wallet?.availableBalance ?? 0) }}
            </span>
          </div>
          <div class="h5-stat">
            <span class="h5-stat__label">待打码金额</span>
            <span class="h5-stat__value h5-stat__value--gold">
              ¥{{ fenToYuan(wallet?.pendingWagerAmount ?? 0) }}
            </span>
          </div>
        </div>

        <template v-if="result">
          <div class="h5-tip" style="border-color: rgb(16 185 129 / 45%)">
            <div style="margin-bottom: 6px; font-weight: 700; color: var(--h5-primary-2)">
              充值成功
            </div>
            <div>卡密面额：¥{{ fenToYuan(result.faceValue) }}</div>
            <div>当前可用余额：¥{{ fenToYuan(result.availableBalance) }}</div>
            <div>当前待打码金额：¥{{ fenToYuan(result.pendingWagerAmount) }}</div>
          </div>
          <button type="button" class="h5-btn h5-btn--block" @click="result = null">
            继续充值
          </button>
        </template>

        <template v-else>
          <div class="h5-field">
            <label class="h5-label">卡密卡号</label>
            <input
              v-model="cardNo"
              class="h5-input"
              type="text"
              placeholder="请输入卡密卡号"
              maxlength="64"
              autocomplete="off"
              spellcheck="false"
              @keyup.enter="handleRedeem"
            />
          </div>
          <div class="h5-muted" style="margin-bottom: 12px">
            一码一用，充值后立即失效；充值金额等额计入待打码金额，需完成 1 倍有效打码后方可提现，且
            24 小时内不可申请提现。
          </div>
          <button
            type="button"
            class="h5-btn h5-btn--block"
            :disabled="submitting || !cardNo.trim()"
            @click="handleRedeem"
          >
            {{ submitting ? '充值中...' : '立即充值' }}
          </button>
          <div v-if="purchaseUrl" class="h5-redeem-buy">
            <span class="h5-muted">还没有卡密？</span>
            <a
              class="h5-redeem-buy__link"
              :href="purchaseUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              前往购买卡密 ›
            </a>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { fetchPublicConfig } from '@/api/sportbet-public'
  import { fetchMyWallet, redeemCardKey } from '@/api/sportbet-user'
  import type { PublicConfig, WalletOverview } from '@/types/sportbet'
  import { fenToYuan } from '@/utils/sportbet'

  defineOptions({ name: 'H5RedeemDialog' })

  const emit = defineEmits<{ (e: 'close'): void }>()

  const cardNo = ref('')
  const submitting = ref(false)
  const wallet = ref<WalletOverview | null>(null)
  const config = ref<PublicConfig | null>(null)
  const result = ref<{
    cardKeyId: string
    faceValue: number
    availableBalance: number
    pendingWagerAmount: number
  } | null>(null)

  const loadWallet = async () => {
    try {
      wallet.value = await fetchMyWallet()
    } catch {
      // 忽略
    }
  }

  const loadConfig = async () => {
    try {
      config.value = await fetchPublicConfig()
    } catch {
      // 忽略
    }
  }

  /** 卡密购买地址（系统参数 card_purchase_url；仅允许 http(s) 链接） */
  const purchaseUrl = computed(() => {
    const raw = config.value?.cardPurchaseUrl?.trim() || ''
    return /^https?:\/\/[^\s]+$/i.test(raw) ? raw : ''
  })

  const handleRedeem = async () => {
    const value = cardNo.value.trim()
    if (!value) {
      ElMessage.warning('请输入卡密卡号')
      return
    }
    if (submitting.value) return
    submitting.value = true
    try {
      const data = await redeemCardKey(value)
      result.value = data
      cardNo.value = ''
      ElMessage.success('卡密充值成功')
      window.dispatchEvent(new CustomEvent('sportbet:wallet-refresh'))
      await loadWallet()
    } finally {
      submitting.value = false
    }
  }

  onMounted(() => {
    loadWallet()
    loadConfig()
  })
</script>
