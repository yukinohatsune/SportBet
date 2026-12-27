<template>
  <div ref="rootRef" class="h5-dd" :class="{ 'is-open': open, 'is-disabled': disabled }">
    <button
      type="button"
      class="h5-dd__trigger"
      :class="{ 'is-open': open }"
      :disabled="disabled"
      aria-haspopup="listbox"
      :aria-expanded="open"
      @click="toggle"
    >
      <span class="h5-dd__value">{{ modelValue || placeholder }}</span>
      <svg
        class="h5-dd__arrow"
        viewBox="0 0 12 12"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M2.5 4.5 6 8l3.5-3.5" />
      </svg>
    </button>

    <template v-if="open">
      <div class="h5-dd__mask" @click="open = false"></div>
      <div class="h5-dd__menu" role="listbox">
        <button
          v-for="option in options"
          :key="option"
          type="button"
          role="option"
          class="h5-dd__option"
          :class="{ 'is-active': option === modelValue }"
          :aria-selected="option === modelValue"
          @click="choose(option)"
        >
          <span class="h5-dd__option-name">{{ option }}</span>
          <svg
            v-if="option === modelValue"
            viewBox="0 0 14 14"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M2.5 7.5l3 3 6-6.5" />
          </svg>
        </button>
        <div v-if="options.length === 0" class="h5-dd__empty">暂无可选项</div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
  defineOptions({ name: 'H5Select' })

  const props = withDefaults(
    defineProps<{
      modelValue: string
      options: string[]
      disabled?: boolean
      placeholder?: string
    }>(),
    { disabled: false, placeholder: '请选择' }
  )

  const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

  const open = ref(false)
  const rootRef = ref<HTMLElement | null>(null)

  const toggle = () => {
    if (props.disabled) return
    open.value = !open.value
  }

  const choose = (value: string) => {
    open.value = false
    if (value !== props.modelValue) emit('update:modelValue', value)
  }

  watch(
    () => props.disabled,
    (val) => {
      if (val) open.value = false
    }
  )

  // 点击组件外部任意区域时收起（弹窗等层叠场景下遮罩可能被覆盖）
  const handleDocPointerDown = (event: Event) => {
    const root = rootRef.value
    if (root && event.target instanceof Node && root.contains(event.target)) return
    open.value = false
  }

  watch(open, (val) => {
    if (val) document.addEventListener('pointerdown', handleDocPointerDown, true)
    else document.removeEventListener('pointerdown', handleDocPointerDown, true)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', handleDocPointerDown, true)
  })
</script>

<style scoped>
  .h5-dd {
    position: relative;
    z-index: 5;
  }

  .h5-dd.is-open {
    z-index: 15;
  }

  .h5-dd__trigger {
    position: relative;
    z-index: 3;
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 11px 12px;
    font-family: inherit;
    font-size: 14px;
    font-weight: 600;
    color: var(--h5-text);
    text-align: left;
    cursor: pointer;
    background: linear-gradient(180deg, rgb(255 255 255 / 4%), transparent), var(--h5-bg-2);
    border: 1px solid var(--h5-border-strong);
    border-radius: 10px;
    transition:
      border-color 0.2s,
      box-shadow 0.2s;
  }

  .h5-dd__trigger:hover:not(:disabled),
  .h5-dd__trigger.is-open {
    border-color: rgb(16 185 129 / 55%);
    box-shadow: 0 0 0 3px rgb(16 185 129 / 12%);
  }

  .h5-dd__trigger:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  .h5-dd__value {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-dd__arrow {
    flex-shrink: 0;
    color: var(--h5-muted);
    transition:
      transform 0.2s,
      color 0.2s;
  }

  .h5-dd__trigger.is-open .h5-dd__arrow {
    color: var(--h5-primary-2);
    transform: rotate(180deg);
  }

  .h5-dd__mask {
    position: fixed;
    inset: 0;
    z-index: 1;
  }

  .h5-dd__menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    left: 0;
    z-index: 2;
    max-height: 200px;
    padding: 6px;
    overflow-y: auto;
    background: var(--h5-card);
    border: 1px solid var(--h5-border-strong);
    border-radius: 12px;
    box-shadow: 0 16px 40px rgb(0 0 0 / 55%);
    animation: h5-dd-pop 0.16s ease-out;
  }

  @keyframes h5-dd-pop {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }

    to {
      opacity: 1;
      transform: none;
    }
  }

  .h5-dd__option {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 9px 10px;
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    color: var(--h5-text-2);
    text-align: left;
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 8px;
    transition:
      background-color 0.15s,
      color 0.15s;
  }

  .h5-dd__option:hover {
    color: #fff;
    background: rgb(255 255 255 / 5%);
  }

  .h5-dd__option.is-active {
    font-weight: 700;
    color: var(--h5-primary-2);
    background: rgb(16 185 129 / 12%);
  }

  .h5-dd__option-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-dd__empty {
    padding: 12px;
    font-size: 12px;
    color: var(--h5-muted);
    text-align: center;
  }
</style>
