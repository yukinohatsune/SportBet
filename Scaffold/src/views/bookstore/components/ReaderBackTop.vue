<!-- 读者端 - 返回顶部（用于无限滚动列表页） -->
<template>
  <Transition name="reader-backtop">
    <button
      v-show="visible"
      type="button"
      class="reader-backtop"
      title="返回顶部"
      aria-label="返回顶部"
      @click="backToTop"
    >
      <ArtSvgIcon icon="ri:arrow-up-line" />
    </button>
  </Transition>
</template>

<script setup lang="ts">
  defineOptions({ name: 'ReaderBackTop' })

  const props = withDefaults(
    defineProps<{
      /** 滚动多少像素后出现 */
      threshold?: number
    }>(),
    { threshold: 360 }
  )

  const visible = ref(false)

  const onScroll = (): void => {
    visible.value = window.scrollY > props.threshold
  }

  const backToTop = (): void => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  onMounted(() => {
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
  })

  onBeforeUnmount(() => {
    window.removeEventListener('scroll', onScroll)
  })
</script>

<style lang="scss" scoped>
  .reader-backtop {
    position: fixed;
    right: 24px;
    bottom: 32px;
    z-index: 30;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 42px;
    height: 42px;
    font-size: 18px;
    color: var(--art-gray-600);
    cursor: pointer;
    background: var(--default-box-color);
    border: 1px solid var(--art-gray-300);
    border-radius: 50%;
    box-shadow: 0 6px 18px rgb(0 0 0 / 12%);
    transition:
      color 0.2s,
      border-color 0.2s,
      transform 0.2s;

    &:hover {
      color: var(--el-color-primary);
      border-color: var(--el-color-primary);
      transform: translateY(-2px);
    }

    @media (width <= 640px) {
      right: 14px;
      bottom: 20px;
      width: 38px;
      height: 38px;
    }
  }

  .reader-backtop-enter-active,
  .reader-backtop-leave-active {
    transition:
      opacity 0.2s,
      transform 0.2s;
  }

  .reader-backtop-enter-from,
  .reader-backtop-leave-to {
    opacity: 0;
    transform: translateY(8px);
  }
</style>
