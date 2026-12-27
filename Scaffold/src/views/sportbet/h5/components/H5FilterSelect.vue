<template>
  <div ref="rootRef" class="h5-filter-select">
    <button
      type="button"
      class="h5-filter-select__trigger"
      :class="{ 'is-open': open }"
      aria-haspopup="listbox"
      :aria-expanded="open"
      @click="open = !open"
    >
      <span class="h5-filter-select__icon">
        <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true">
          <rect x="1.5" y="1.5" width="5.2" height="5.2" rx="1.4" />
          <rect x="9.3" y="1.5" width="5.2" height="5.2" rx="1.4" />
          <rect x="1.5" y="9.3" width="5.2" height="5.2" rx="1.4" />
          <rect x="9.3" y="9.3" width="5.2" height="5.2" rx="1.4" />
        </svg>
      </span>
      <span class="h5-filter-select__label">{{ currentLabel }}</span>
      <svg
        class="h5-filter-select__arrow"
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
      <div class="h5-filter-select__mask" @click="open = false"></div>
      <div class="h5-filter-select__menu" role="listbox">
        <button
          v-for="item in options"
          :key="item.value"
          type="button"
          role="option"
          class="h5-filter-select__option"
          :class="{ 'is-active': modelValue === item.value }"
          :aria-selected="modelValue === item.value"
          @click="choose(item.value)"
        >
          <span class="h5-filter-select__option-name">{{ item.label }}</span>
          <svg
            v-if="modelValue === item.value"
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
        <div v-if="options.length === 0" class="h5-filter-select__empty">暂无可选项</div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
  defineOptions({ name: 'H5FilterSelect' })

  const props = withDefaults(
    defineProps<{
      modelValue: string
      options: ReadonlyArray<{ label: string; value: string }>
      placeholder?: string
    }>(),
    { placeholder: '请选择' }
  )

  const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

  const open = ref(false)
  const rootRef = ref<HTMLElement | null>(null)

  const currentLabel = computed(
    () => props.options.find((item) => item.value === props.modelValue)?.label || props.placeholder
  )

  watch(
    () => props.modelValue,
    () => {
      open.value = false
    }
  )

  // 点击组件外部任意区域时收起（遮罩可能被顶栏等更高层级元素遮挡）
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

  const choose = (value: string) => {
    open.value = false
    if (value !== props.modelValue) emit('update:modelValue', value)
  }
</script>

<style scoped>
  .h5-filter-select {
    position: relative;
    z-index: 20;
    margin-bottom: 10px;
  }

  .h5-filter-select__trigger {
    position: relative;
    z-index: 3;
    display: flex;
    gap: 8px;
    align-items: center;
    width: 100%;
    padding: 8px 12px 8px 9px;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--h5-text);
    text-align: left;
    cursor: pointer;
    background: linear-gradient(180deg, rgb(255 255 255 / 4%), transparent), var(--h5-bg-2);
    border: 1px solid var(--h5-border-strong);
    border-radius: 12px;
    transition:
      border-color 0.2s,
      background-color 0.2s;
  }

  .h5-filter-select__trigger:hover,
  .h5-filter-select__trigger.is-open {
    border-color: rgb(16 185 129 / 55%);
  }

  .h5-filter-select__icon {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    color: var(--h5-primary-2);
    background: rgb(16 185 129 / 14%);
    border-radius: 8px;
  }

  .h5-filter-select__label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-filter-select__arrow {
    flex-shrink: 0;
    color: var(--h5-muted);
    transition:
      transform 0.2s,
      color 0.2s;
  }

  .h5-filter-select__trigger.is-open .h5-filter-select__arrow {
    color: var(--h5-primary-2);
    transform: rotate(180deg);
  }

  .h5-filter-select__mask {
    position: fixed;
    inset: 0;
    z-index: 1;
  }

  .h5-filter-select__menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    left: 0;
    z-index: 2;
    max-height: min(300px, 50vh);
    padding: 6px;
    overflow-y: auto;
    background: var(--h5-card);
    border: 1px solid var(--h5-border-strong);
    border-radius: 12px;
    box-shadow: 0 16px 40px rgb(0 0 0 / 45%);
    animation: h5-filter-select-pop 0.16s ease-out;
  }

  @keyframes h5-filter-select-pop {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }

    to {
      opacity: 1;
      transform: none;
    }
  }

  .h5-filter-select__option {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 9px 10px;
    font: inherit;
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

  .h5-filter-select__option:hover {
    color: #fff;
    background: rgb(255 255 255 / 5%);
  }

  .h5-filter-select__option.is-active {
    font-weight: 700;
    color: var(--h5-primary-2);
    background: rgb(16 185 129 / 12%);
  }

  .h5-filter-select__option-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-filter-select__empty {
    padding: 12px;
    font-size: 12px;
    color: var(--h5-muted);
    text-align: center;
  }
</style>
