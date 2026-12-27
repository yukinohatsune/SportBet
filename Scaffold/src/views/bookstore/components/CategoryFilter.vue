<!-- 读者端 - 分类筛选 -->
<template>
  <div class="category-filter">
    <button
      type="button"
      class="category-filter__item"
      :class="{ 'is-active': modelValue === '全部' }"
      @click="select('全部')"
    >
      全部
    </button>
    <button
      v-for="item in categories"
      :key="item.name"
      type="button"
      class="category-filter__item"
      :class="{ 'is-active': modelValue === item.name }"
      @click="select(item.name)"
    >
      <ArtSvgIcon :icon="item.icon" />
      {{ item.name }}
    </button>
  </div>
</template>

<script setup lang="ts">
  import type { CategoryOption } from '../data/categories'
  import type { CategoryValue } from '../types'

  defineOptions({ name: 'CategoryFilter' })

  defineProps<{
    modelValue: CategoryValue
    categories: CategoryOption[]
  }>()

  const emit = defineEmits<{
    (e: 'update:modelValue', value: CategoryValue): void
  }>()

  const select = (value: CategoryValue) => {
    emit('update:modelValue', value)
  }
</script>

<style lang="scss" scoped>
  .category-filter {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;

    &__item {
      display: inline-flex;
      gap: 5px;
      align-items: center;
      padding: 6px 14px;
      font-size: 13px;
      color: var(--art-gray-600);
      cursor: pointer;
      background: var(--default-box-color);
      border: 1px solid var(--art-gray-300);
      border-radius: 999px;
      transition: all 0.2s;

      :deep(svg) {
        font-size: 13px;
      }

      &:hover {
        color: var(--el-color-primary);
        border-color: var(--el-color-primary-light-5);
      }

      &.is-active {
        font-weight: 500;
        color: #fff;
        background: var(--el-color-primary);
        border-color: var(--el-color-primary);
      }
    }
  }
</style>
