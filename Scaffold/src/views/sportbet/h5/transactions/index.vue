<template>
  <div class="h5-side-grid" :class="{ 'is-desktop': isDesktop }">
    <!-- 宽屏左栏：流水类型侧边栏 -->
    <aside v-if="isDesktop" class="h5-tx__side">
      <div class="h5-card h5-side-card">
        <div class="h5-card__title">
          <span>流水类型</span>
        </div>
        <div class="h5-side-list">
          <button
            v-for="item in typeOptions"
            :key="item.value"
            type="button"
            class="h5-side-item"
            :class="{ 'is-active': typeFilter === item.value }"
            @click="selectType(item.value)"
          >
            <span class="h5-side-item__name">{{ item.label }}</span>
          </button>
        </div>
      </div>
    </aside>

    <!-- 主内容：资金流水列表 -->
    <section class="h5-tx__main">
      <div class="h5-page-head">
        <h1 class="h5-page-head__title">资金流水</h1>
        <span v-if="!loading && total > 0" class="h5-tx-total">共 {{ total }} 条</span>
      </div>

      <!-- 手机端：流水类型下拉筛选（与首页项目筛选下拉同款） -->
      <H5FilterSelect
        v-if="!isDesktop"
        :model-value="typeFilter"
        :options="typeOptions"
        @update:model-value="selectType"
      />

      <template v-if="loading && list.length === 0">
        <div class="h5-empty">流水加载中...</div>
      </template>
      <template v-else-if="list.length === 0">
        <div class="h5-empty">暂无资金流水</div>
      </template>
      <template v-else>
        <div v-for="item in list" :key="item.id" class="h5-card" style="margin-bottom: 10px">
          <div class="h5-tx-row">
            <div style="min-width: 0">
              <div class="h5-tx-title">
                {{ TRANSACTION_TYPE_LABEL[item.type] || item.type }}
              </div>
              <div class="h5-muted">{{ formatDateTime(item.createdAt, true) }}</div>
              <div v-if="item.remark" class="h5-muted">{{ item.remark }}</div>
              <div v-if="item.bizId" class="h5-muted" style="word-break: break-all">
                关联单号：{{ item.bizId }}
              </div>
            </div>
            <div style="flex-shrink: 0; text-align: right">
              <div class="h5-money" :class="amountClass(item.changeAmount)">
                {{ signedAmount(item.changeAmount) }}
              </div>
              <div v-if="item.frozenChange" class="h5-muted">
                冻结 {{ signedAmount(item.frozenChange) }}
              </div>
            </div>
          </div>
          <div class="h5-tx-after">
            <span>变动后可用 ¥{{ fenToYuan(item.availableAfter) }}</span>
            <span>冻结 ¥{{ fenToYuan(item.frozenAfter) }}</span>
          </div>
        </div>

        <button
          v-if="hasMore"
          type="button"
          class="h5-load-more"
          :disabled="loadingMore"
          @click="loadMore"
        >
          {{ loadingMore ? '加载中...' : '加载更多' }}
        </button>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { fetchMyTransactions } from '@/api/sportbet-user'
  import type { WalletTransaction } from '@/types/sportbet'
  import { TRANSACTION_TYPE_LABEL, fenToYuan, formatDateTime } from '@/utils/sportbet'
  import H5FilterSelect from '../components/H5FilterSelect.vue'

  defineOptions({ name: 'H5Transactions' })

  /** 提现大类筛选项：合并提现冻结 / 解冻 / 手续费 / 打款（账本仍按细粒度类型记录） */
  const WITHDRAW_TYPES = 'WITHDRAW_FREEZE,WITHDRAW_UNFREEZE,WITHDRAW_FEE,WITHDRAW_PAY'

  /** 筛选层按大类归并（账本类型不变，流水卡片仍展示具体类型名） */
  const typeOptions: Array<{ label: string; value: string }> = [
    { label: '全部', value: '' },
    { label: TRANSACTION_TYPE_LABEL.CARD_RECHARGE, value: 'CARD_RECHARGE' },
    { label: TRANSACTION_TYPE_LABEL.BET_PLACE, value: 'BET_PLACE' },
    { label: TRANSACTION_TYPE_LABEL.VOID_REFUND, value: 'VOID_REFUND' },
    { label: TRANSACTION_TYPE_LABEL.PAYOUT, value: 'PAYOUT' },
    { label: '提现', value: WITHDRAW_TYPES },
    { label: TRANSACTION_TYPE_LABEL.ADJUST, value: 'ADJUST' }
  ]

  const DESKTOP_MEDIA = '(min-width: 768px)'
  const PAGE_SIZE = 20

  /** 平板与 PC（≥768px）两栏布局开关：左栏流水类型侧边栏 / 右侧流水列表 */
  const isDesktop = ref(window.matchMedia(DESKTOP_MEDIA).matches)
  let desktopQuery: MediaQueryList | null = null

  const typeFilter = ref('')
  const list = ref<WalletTransaction[]>([])
  const page = ref(1)
  const total = ref(0)
  const loading = ref(false)
  const loadingMore = ref(false)

  const hasMore = computed(() => list.value.length < total.value)

  const handleDesktopChange = (event: MediaQueryListEvent) => {
    isDesktop.value = event.matches
  }

  const signedAmount = (fen: number) => {
    const value = Number(fen || 0)
    const sign = value > 0 ? '+' : value < 0 ? '-' : ''
    return `${sign}¥${fenToYuan(Math.abs(value))}`
  }

  const amountClass = (fen: number) => {
    if (fen > 0) return 'h5-money--in'
    if (fen < 0) return 'h5-money--out'
    return ''
  }

  const loadList = async () => {
    loading.value = true
    try {
      const res = await fetchMyTransactions({
        type: typeFilter.value || undefined,
        page: 1,
        size: PAGE_SIZE
      })
      list.value = res.records || []
      total.value = res.total || 0
      page.value = 1
    } catch {
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  const loadMore = async () => {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
    try {
      const nextPage = page.value + 1
      const res = await fetchMyTransactions({
        type: typeFilter.value || undefined,
        page: nextPage,
        size: PAGE_SIZE
      })
      list.value = [...list.value, ...(res.records || [])]
      total.value = res.total || 0
      page.value = nextPage
    } finally {
      loadingMore.value = false
    }
  }

  const selectType = (value: string) => {
    if (typeFilter.value === value) return
    typeFilter.value = value
    list.value = []
    total.value = 0
    loadList()
  }

  onMounted(() => {
    desktopQuery = window.matchMedia(DESKTOP_MEDIA)
    isDesktop.value = desktopQuery.matches
    desktopQuery.addEventListener('change', handleDesktopChange)
    loadList()
  })

  onBeforeUnmount(() => {
    if (desktopQuery) desktopQuery.removeEventListener('change', handleDesktopChange)
  })
</script>

<style scoped>
  /* 宽屏左栏：流水类型侧边栏（卡片与列表项样式复用全局 .h5-side-card / .h5-side-list / .h5-side-item） */
  .h5-tx__side {
    position: sticky;
    top: 68px;
  }

  .h5-tx__main {
    min-width: 0;
  }

  .h5-tx-total {
    margin-left: auto;
    font-size: 12px;
    color: var(--h5-muted);
  }

  .h5-tx-row {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    justify-content: space-between;
  }

  .h5-tx-title {
    margin-bottom: 3px;
    font-size: 14px;
    font-weight: 700;
    color: #fff;
  }

  .h5-tx-after {
    display: flex;
    gap: 14px;
    padding-top: 8px;
    margin-top: 8px;
    font-size: 11px;
    color: var(--h5-muted);
    border-top: 1px dashed var(--h5-border);
  }
</style>
