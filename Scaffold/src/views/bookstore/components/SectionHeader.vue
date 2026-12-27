<!-- 读者端 - 区块标题 -->
<template>
  <div class="section-header">
    <div class="section-header__main">
      <h2 class="section-header__title">{{ title }}</h2>
      <p v-if="subtitle" class="section-header__subtitle">{{ subtitle }}</p>
    </div>
    <RouterLink v-if="moreTo" :to="moreTo" class="section-header__more">
      {{ moreText }}
      <ArtSvgIcon icon="ri:arrow-right-s-line" />
    </RouterLink>
  </div>
</template>

<script setup lang="ts">
  defineOptions({ name: 'SectionHeader' })

  withDefaults(
    defineProps<{
      title: string
      subtitle?: string
      moreTo?: string
      moreText?: string
    }>(),
    { moreText: '查看全部' }
  )
</script>

<style lang="scss" scoped>
  .section-header {
    display: flex;
    gap: 16px;
    align-items: flex-end;
    justify-content: space-between;
    margin-bottom: 18px;

    &__title {
      font-size: 19px;
      font-weight: 600;
      color: var(--art-gray-900);
    }

    &__subtitle {
      margin-top: 4px;
      font-size: 12px;
      color: var(--art-gray-500);
    }

    &__more {
      display: inline-flex;
      gap: 2px;
      align-items: center;
      font-size: 13px;
      color: var(--art-gray-500);
      text-decoration: none;
      transition: color 0.2s;

      &:hover {
        color: var(--el-color-primary);
      }
    }
  }
</style>
