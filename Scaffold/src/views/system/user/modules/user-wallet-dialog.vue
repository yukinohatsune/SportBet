<template>
  <ElDialog
    :model-value="visible"
    title="用户钱包与人工调账"
    width="760px"
    destroy-on-close
    @update:model-value="handleVisibleChange"
  >
    <div v-loading="loading" class="wallet-body">
      <div class="user-summary">
        <div>
          <span class="user-summary__name">{{
            user?.username || walletInfo?.username || '-'
          }}</span>
          <span class="sb-muted" style="margin-left: 8px">{{
            user?.email || walletInfo?.email || ''
          }}</span>
        </div>
        <ElTag
          :type="(user?.status ?? walletInfo?.status ?? 1) === 1 ? 'success' : 'danger'"
          size="small"
        >
          {{
            (user?.status ?? walletInfo?.status ?? 1) === 1
              ? '正常'
              : '已封禁（禁止下注 / 提现 / 兑换）'
          }}
        </ElTag>
      </div>

      <template v-if="wallet">
        <ElRow :gutter="12">
          <ElCol :span="6">
            <div class="wallet-stat">
              <span class="wallet-stat__label">可用余额</span>
              <span class="wallet-stat__value">{{ fenToYuan(wallet.availableBalance, true) }}</span>
            </div>
          </ElCol>
          <ElCol :span="6">
            <div class="wallet-stat">
              <span class="wallet-stat__label">冻结余额</span>
              <span class="wallet-stat__value">{{ fenToYuan(wallet.frozenBalance, true) }}</span>
            </div>
          </ElCol>
          <ElCol :span="6">
            <div class="wallet-stat">
              <span class="wallet-stat__label">待打码金额</span>
              <span class="wallet-stat__value wallet-stat__value--warn">
                {{ fenToYuan(wallet.pendingWagerAmount, true) }}
              </span>
            </div>
          </ElCol>
          <ElCol :span="6">
            <div class="wallet-stat">
              <span class="wallet-stat__label">可提现金额</span>
              <span class="wallet-stat__value wallet-stat__value--ok">
                {{ fenToYuan(wallet.withdrawableAmount, true) }}
              </span>
            </div>
          </ElCol>
        </ElRow>
        <div class="sb-muted wallet-extra">
          累计充值 {{ fenToYuan(wallet.totalRecharge, true) }} · 累计下注
          {{ fenToYuan(wallet.totalBet, true) }} · 累计派奖
          {{ fenToYuan(wallet.totalPayout, true) }} · 最近卡密兑换
          {{ wallet.lastCardRedeemAt ? formatDateTime(wallet.lastCardRedeemAt, true) : '-' }}
        </div>
      </template>
      <ElEmpty v-else-if="!loading" description="该用户暂无钱包账户" :image-size="60" />

      <h4 class="sb-section-title" style="margin-top: 18px">人工调账</h4>
      <div class="sb-tip" style="margin-bottom: 12px">
        人工调账用于结算错误补偿、客服补偿、异常处理或违规扣回：直接增减用户可用余额，必填原因，
        并同步写入资金流水（ADJUST）与审计日志（操作人、时间、原因）。<b>调账不计入有效流水、不增加待打码金额</b>，
        减少余额不得超过当前可用余额。操作不可撤销，请谨慎执行。
      </div>
      <ElForm label-width="90px" @submit.prevent>
        <ElFormItem label="调账方向">
          <ElRadioGroup v-model="adjustForm.direction">
            <ElRadio value="INCREASE">增加余额</ElRadio>
            <ElRadio value="DECREASE">减少余额</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="调账金额">
          <ElInputNumber
            v-model="adjustForm.amountYuan"
            :min="0.01"
            :step="10"
            :precision="2"
            controls-position="right"
            style="width: 200px"
          />
          <span class="sb-muted" style="margin-left: 8px">元（= {{ previewFen }} 分）</span>
        </ElFormItem>
        <ElFormItem label="调账原因">
          <ElInput
            v-model.trim="adjustForm.reason"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-word-limit
            placeholder="必填：例如 结算差额补偿 / 客服补偿 / 违规扣回（将写入资金流水与审计日志）"
          />
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" :loading="submitting" @click="submitAdjust">提交调账</ElButton>
          <ElButton :disabled="loading" @click="refreshData">刷新钱包</ElButton>
        </ElFormItem>
      </ElForm>

      <h4 class="sb-section-title" style="margin-top: 12px">该用户最近调账记录</h4>
      <ElTable
        v-loading="recordsLoading"
        :data="records"
        border
        stripe
        size="small"
        max-height="240"
      >
        <ElTableColumn label="时间" width="160">
          <template #default="{ row }">{{ formatDateTime(row.createdAt, true) }}</template>
        </ElTableColumn>
        <ElTableColumn label="方向" width="80" align="center">
          <template #default="{ row }">
            <ElTag :type="row.direction === 'INCREASE' ? 'success' : 'danger'" size="small">
              {{ ADJUST_DIRECTION_LABEL[row.direction as AdjustmentDirection] || row.direction }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="金额" width="130" align="right">
          <template #default="{ row }">
            <span
              class="sb-money"
              :class="row.direction === 'INCREASE' ? 'sb-money--in' : 'sb-money--out'"
            >
              {{ row.direction === 'INCREASE' ? '+' : '-' }}{{ fenToYuan(row.amount, true) }}
            </span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="原因" min-width="180">
          <template #default="{ row }">{{ row.reason }}</template>
        </ElTableColumn>
        <ElTableColumn label="操作人" width="110">
          <template #default="{ row }">{{ row.operatorName || row.operatorId || '-' }}</template>
        </ElTableColumn>
      </ElTable>
    </div>
    <template #footer>
      <ElButton @click="handleVisibleChange(false)">关闭</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { adjustUserBalance, fetchAdjustmentRecords, fetchUserWallet } from '@/api/sportbet-admin'
  import type { AdjustmentDirection, AdjustmentRecord, UserWalletInfo } from '@/types/sportbet'
  import { ADJUST_DIRECTION_LABEL, fenToYuan, formatDateTime, yuanToFen } from '@/utils/sportbet'

  defineOptions({ name: 'UserWalletDialog' })

  interface UserLike {
    id: string
    username?: string
    email?: string
    status?: number
  }

  const props = defineProps<{
    visible: boolean
    user: UserLike | null
  }>()

  const emit = defineEmits<{
    (e: 'update:visible', value: boolean): void
    (e: 'changed'): void
  }>()

  const loading = ref(false)
  const recordsLoading = ref(false)
  const submitting = ref(false)
  const walletInfo = ref<UserWalletInfo | null>(null)
  const records = ref<AdjustmentRecord[]>([])
  const adjustForm = reactive<{
    direction: AdjustmentDirection
    amountYuan: number | undefined
    reason: string
  }>({
    direction: 'INCREASE',
    amountYuan: undefined,
    reason: ''
  })

  const wallet = computed(() => walletInfo.value?.wallet || null)

  const previewFen = computed(() => yuanToFen(adjustForm.amountYuan))

  const handleVisibleChange = (value: boolean) => {
    emit('update:visible', value)
  }

  const loadWallet = async () => {
    if (!props.user?.id) return
    loading.value = true
    try {
      walletInfo.value = await fetchUserWallet(props.user.id)
    } finally {
      loading.value = false
    }
  }

  const loadRecords = async () => {
    if (!props.user?.id) return
    recordsLoading.value = true
    try {
      const res = await fetchAdjustmentRecords({
        userId: props.user.id,
        page: 1,
        size: 20
      })
      records.value = res.records || []
    } finally {
      recordsLoading.value = false
    }
  }

  const refreshData = async () => {
    await Promise.all([loadWallet(), loadRecords()])
  }

  const resetForm = () => {
    adjustForm.direction = 'INCREASE'
    adjustForm.amountYuan = undefined
    adjustForm.reason = ''
  }

  const submitAdjust = async () => {
    if (!props.user?.id || !props.user?.username) return
    const amountFen = previewFen.value
    if (!amountFen || amountFen <= 0) {
      ElMessage.warning('请输入大于 0 的调账金额')
      return
    }
    if (!adjustForm.reason) {
      ElMessage.warning('请填写调账原因')
      return
    }
    if (adjustForm.reason.length > 200) {
      ElMessage.warning('调账原因不能超过 200 字')
      return
    }
    const available = wallet.value?.availableBalance ?? 0
    if (adjustForm.direction === 'DECREASE' && amountFen > available) {
      ElMessage.warning(`减少金额不能超过当前可用余额 ${fenToYuan(available, true)}`)
      return
    }
    const directionText = ADJUST_DIRECTION_LABEL[adjustForm.direction]
    try {
      await ElMessageBox.confirm(
        `用户：${props.user.username}
调账方向：${directionText}
调账金额：${fenToYuan(amountFen, true)}
当前可用余额：${fenToYuan(available, true)}
调账后可用余额：${fenToYuan(
          adjustForm.direction === 'INCREASE' ? available + amountFen : available - amountFen,
          true
        )}
调账原因：${adjustForm.reason}
调账不计入有效流水、不增加待打码金额，且不可撤销。确认提交吗？`,
        '二次确认：人工调账',
        { type: 'warning', confirmButtonText: '确认调账', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    submitting.value = true
    try {
      await adjustUserBalance(props.user.id, {
        direction: adjustForm.direction,
        amount: amountFen,
        reason: adjustForm.reason
      })
      ElMessage.success('人工调账成功，已记流水与审计日志')
      resetForm()
      await refreshData()
      emit('changed')
    } finally {
      submitting.value = false
    }
  }

  watch(
    () => props.visible,
    (visible) => {
      if (visible) {
        walletInfo.value = null
        records.value = []
        resetForm()
        refreshData()
      }
    },
    { immediate: true }
  )
</script>

<style scoped>
  .wallet-body {
    min-height: 200px;
  }

  .user-summary {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    padding: 10px 12px;
    margin-bottom: 12px;
    background: var(--art-gray-100);
    border-radius: 8px;
  }

  .user-summary__name {
    font-size: 15px;
    font-weight: 600;
    color: var(--art-gray-800);
  }

  .wallet-stat {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px;
    border: 1px solid var(--art-gray-200);
    border-radius: 8px;
  }

  .wallet-stat__label {
    font-size: 12px;
    color: var(--art-gray-500);
  }

  .wallet-stat__value {
    font-size: 17px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--art-gray-900);
  }

  .wallet-stat__value--warn {
    color: var(--el-color-warning);
  }

  .wallet-stat__value--ok {
    color: var(--el-color-success);
  }

  .wallet-extra {
    margin-top: 10px;
    line-height: 1.7;
  }
</style>
