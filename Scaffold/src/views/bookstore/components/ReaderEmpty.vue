<!-- 读者端 - 空状态 -->
<template>
  <div class="reader-empty">
    <div class="reader-empty__icon">
      <ArtSvgIcon :icon="icon" />
    </div>
    <p class="reader-empty__title">{{ title }}</p>
    <p v-if="desc" class="reader-empty__desc">{{ desc }}</p>
    <div v-if="$slots.default" class="reader-empty__action">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
  defineOptions({ name: 'ReaderEmpty' })

  withDefaults(
    defineProps<{
      icon?: string
      title: string
      desc?: string
    }>(),
    { icon: 'ri:inbox-archive-line' }
  )
</script>

<style lang="scss" scoped>
  .reader-empty {
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: center;
    justify-content: center;
    padding: 72px 24px;
    text-align: center;
    background: var(--default-box-color);
    border: 1px dashed var(--art-gray-300);
    border-radius: 16px;

    &__icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 64px;
      height: 64px;
      margin-bottom: 4px;
      font-size: 28px;
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
      border-radius: 50%;
    }

    &__title {
      font-size: 15px;
      font-weight: 500;
      color: var(--art-gray-800);
    }

    &__desc {
      font-size: 13px;
      color: var(--art-gray-500);
    }

    &__action {
      margin-top: 8px;
    }
  }
</style>
