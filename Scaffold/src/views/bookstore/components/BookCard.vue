<!-- 读者端 - 书籍卡片 -->
<template>
  <article class="book-card" @click="emit('click', book)">
    <div class="book-card__cover">
      <BookCover :book="book" />
      <span v-if="rank" class="book-card__rank" :class="{ 'is-top': rank <= 3 }">
        {{ rank }}
      </span>
      <button
        v-if="removable"
        type="button"
        class="book-card__remove"
        title="移出书架"
        @click.stop="emit('remove', book)"
      >
        <ArtSvgIcon icon="ri:close-line" />
      </button>
    </div>

    <div class="book-card__info">
      <h3 class="book-card__title" :title="book.title">{{ book.title }}</h3>
      <p class="book-card__author">
        {{ book.author }}
        <span class="book-card__rating">
          <ArtSvgIcon icon="ri:star-fill" />
          {{ book.rating.toFixed(1) }}
        </span>
      </p>
      <div class="book-card__meta">
        <span class="book-card__tag">{{ book.tags[0] }}</span>
        <span>{{ formatWordCount(book.wordCount) }}</span>
        <span :class="book.status === 'serial' ? 'is-serial' : 'is-finished'">
          {{ book.status === 'serial' ? '连载中' : '已完结' }}
        </span>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
  import BookCover from './BookCover.vue'
  import { formatWordCount } from '../utils'
  import type { Book } from '../types'

  defineOptions({ name: 'BookCard' })

  withDefaults(
    defineProps<{
      book: Book
      /** 排行榜名次 */
      rank?: number
      /** 是否显示移除按钮 */
      removable?: boolean
    }>(),
    { rank: 0, removable: false }
  )

  const emit = defineEmits<{
    (e: 'click', book: Book): void
    (e: 'remove', book: Book): void
  }>()
</script>

<style lang="scss" scoped>
  .book-card {
    cursor: pointer;

    &:hover {
      .book-card__cover :deep(.book-cover) {
        transform: translateY(-4px);
        box-shadow:
          0 14px 28px rgb(15 23 42 / 22%),
          inset 0 0 0 1px rgb(255 255 255 / 14%);
      }

      .book-card__title {
        color: var(--el-color-primary);
      }
    }

    &__cover {
      position: relative;

      :deep(.book-cover) {
        transition:
          transform 0.25s ease,
          box-shadow 0.25s ease;
      }
    }

    &__rank {
      position: absolute;
      top: -6px;
      left: -6px;
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 24px;
      height: 24px;
      padding: 0 5px;
      font-size: 12px;
      font-weight: 700;
      font-style: italic;
      color: #fff;
      background: linear-gradient(135deg, #94a3b8, #64748b);
      border-radius: 8px 8px 8px 2px;
      box-shadow: 0 4px 10px rgb(15 23 42 / 25%);

      &.is-top {
        background: linear-gradient(135deg, #f59e0b, #ef4444);
      }
    }

    &__remove {
      position: absolute;
      top: 8px;
      right: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      font-size: 13px;
      color: #fff;
      cursor: pointer;
      background: rgb(15 23 42 / 45%);
      border: none;
      border-radius: 50%;
      opacity: 0;
      transition: all 0.2s;

      &:hover {
        background: rgb(239 68 68 / 90%);
      }
    }

    &:hover &__remove {
      opacity: 1;
    }

    &__info {
      padding: 10px 2px 0;
    }

    &__title {
      overflow: hidden;
      font-size: 14px;
      font-weight: 600;
      color: var(--art-gray-900);
      text-overflow: ellipsis;
      white-space: nowrap;
      transition: color 0.2s;
    }

    &__author {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-top: 5px;
      font-size: 12px;
      color: var(--art-gray-500);
    }

    &__rating {
      display: inline-flex;
      gap: 2px;
      align-items: center;
      color: #f59e0b;

      :deep(svg) {
        font-size: 11px;
      }
    }

    &__meta {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-top: 7px;
      font-size: 11px;
      color: var(--art-gray-500);

      .is-serial {
        color: var(--el-color-primary);
      }

      .is-finished {
        color: #10b981;
      }
    }

    &__tag {
      padding: 1px 6px;
      color: var(--art-gray-600);
      background: var(--art-gray-100);
      border-radius: 4px;
    }
  }
</style>
