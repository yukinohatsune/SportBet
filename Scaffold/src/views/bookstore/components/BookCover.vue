<!-- 读者端 - 书籍封面（纯 CSS 生成，无需图片资源） -->
<template>
  <div
    class="book-cover"
    :class="`book-cover--${size}`"
    :style="{ '--cover-from': palette[0], '--cover-to': palette[1] }"
  >
    <span class="book-cover__glow"></span>
    <span class="book-cover__category">{{ book.category }}</span>
    <h4 class="book-cover__title">{{ book.title }}</h4>
    <span class="book-cover__author">{{ book.author }}</span>
    <span class="book-cover__brand">LYCORIS</span>
  </div>
</template>

<script setup lang="ts">
  import type { Book, BookCategory } from '../types'

  defineOptions({ name: 'BookCover' })

  const props = withDefaults(
    defineProps<{
      book: Book
      size?: 'sm' | 'md' | 'lg'
    }>(),
    { size: 'md' }
  )

  /** 分类配色（封面主色） */
  const COVER_PALETTES: Record<BookCategory, [string, string]> = {
    玄幻: ['#3b2f72', '#8b5cf6'],
    都市: ['#1e3a8a', '#3b82f6'],
    科幻: ['#0f4c5c', '#22d3ee'],
    历史: ['#6b3f1d', '#d97706'],
    悬疑: ['#1f2937', '#64748b'],
    言情: ['#831843', '#fb7185']
  }

  const palette = computed<[string, string]>(
    () => COVER_PALETTES[props.book.category] ?? ['#334155', '#94a3b8']
  )
</script>

<style lang="scss" scoped>
  .book-cover {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    width: 100%;
    aspect-ratio: 3 / 4;
    padding: 14px 12px 12px;
    overflow: hidden;
    color: #fff;
    background: linear-gradient(145deg, var(--cover-from), var(--cover-to));
    border-radius: 10px;
    box-shadow:
      0 6px 18px rgb(15 23 42 / 16%),
      inset 0 0 0 1px rgb(255 255 255 / 12%);

    &::before {
      position: absolute;
      top: -30%;
      right: -35%;
      width: 110%;
      height: 80%;
      content: '';
      background: radial-gradient(circle, rgb(255 255 255 / 22%), transparent 65%);
    }

    &::after {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 7px;
      width: 1px;
      content: '';
      background: rgb(255 255 255 / 18%);
    }

    &__glow {
      position: absolute;
      bottom: -40%;
      left: -20%;
      width: 90%;
      height: 70%;
      background: radial-gradient(circle, rgb(0 0 0 / 22%), transparent 70%);
    }

    &__category {
      position: absolute;
      top: 10px;
      left: 12px;
      padding: 2px 7px;
      font-size: 10px;
      background: rgb(255 255 255 / 18%);
      border-radius: 4px;
      backdrop-filter: blur(4px);
    }

    &__title {
      position: relative;
      z-index: 1;
      display: -webkit-box;
      overflow: hidden;
      font-size: 16px;
      font-weight: 600;
      line-height: 1.35;
      letter-spacing: 1px;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }

    &__author {
      position: relative;
      z-index: 1;
      margin-top: 6px;
      font-size: 11px;
      color: rgb(255 255 255 / 72%);
    }

    &__brand {
      position: relative;
      z-index: 1;
      margin-top: 10px;
      font-size: 8px;
      letter-spacing: 2px;
      color: rgb(255 255 255 / 45%);
    }

    &--lg {
      padding: 22px 16px 16px;
      border-radius: 14px;

      .book-cover__category {
        top: 12px;
        left: 14px;
        font-size: 11px;
      }

      .book-cover__title {
        font-size: 24px;
      }

      .book-cover__author {
        margin-top: 8px;
        font-size: 13px;
      }

      .book-cover__brand {
        margin-top: 12px;
        font-size: 9px;
      }

      &::after {
        left: 9px;
      }
    }

    &--sm {
      width: 64px;
      min-width: 64px;
      padding: 8px 6px 6px;
      border-radius: 6px;

      .book-cover__category,
      .book-cover__author,
      .book-cover__brand {
        display: none;
      }

      .book-cover__title {
        font-size: 10px;
        letter-spacing: 0;
      }

      &::after {
        left: 4px;
      }
    }
  }
</style>
