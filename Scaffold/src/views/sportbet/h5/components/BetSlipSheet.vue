<template>
  <div>
    <div class="h5-sheet-mask" @click="handleClose"></div>
    <div class="h5-sheet">
      <div class="h5-sheet__head">
        <h3 class="h5-sheet__title">确认下注</h3>
        <button type="button" class="h5-sheet__close" @click="handleClose">✕</button>
      </div>
      <BetSlipForm
        :match-id="matchId"
        :match-name="matchName"
        :market="market"
        :option="option"
        :rake-rate-bp="rakeRateBp"
        @placed="emit('placed')"
        @close="emit('close')"
        @busy="busy = $event"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
  import BetSlipForm from './BetSlipForm.vue'
  import type { Market, MarketOption } from '@/types/sportbet'

  defineOptions({ name: 'H5BetSlipSheet' })

  withDefaults(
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
    (e: 'close'): void
    (e: 'placed'): void
  }>()

  /** 提交中禁止点击遮罩/关闭按钮误关投注单 */
  const busy = ref(false)

  const handleClose = () => {
    if (busy.value) return
    emit('close')
  }
</script>
