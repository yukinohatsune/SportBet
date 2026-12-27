<!-- 读者端 - 书库（分类检索 / 关键词 / 状态 / 排序） -->
<template>
  <div class="reader-library">
    <header class="library-head">
      <div>
        <h1 class="library-head__title">书库</h1>
        <p class="library-head__desc">按分类与关键词检索，找到你想读的那一本</p>
      </div>
      <span class="library-head__count">
        共 <b>{{ filteredBooks.length }}</b> 本
      </span>
    </header>

    <section class="library-filter">
      <CategoryFilter v-model="category" :categories="BOOK_CATEGORIES" />

      <div class="library-filter__row">
        <ElSelect v-model="status" class="library-filter__select">
          <ElOption label="全部状态" value="all" />
          <ElOption label="连载中" value="serial" />
          <ElOption label="已完结" value="finished" />
        </ElSelect>

        <ElSelect v-model="sortBy" class="library-filter__select">
          <ElOption label="按人气排序" value="popularity" />
          <ElOption label="最近更新" value="updatedAt" />
          <ElOption label="字数最多" value="wordCount" />
        </ElSelect>
      </div>
    </section>

    <div v-if="visibleBooks.length" class="library-grid">
      <BookCard v-for="book in visibleBooks" :key="book.id" :book="book" @click="openBook" />
    </div>

    <ReaderEmpty
      v-else
      icon="ri:book-2-line"
      title="没有找到符合条件的书籍"
      desc="换个分类或关键词再试试"
    />

    <div v-if="hasMore" ref="sentinelRef" class="library-sentinel">
      <span class="library-sentinel__spinner"></span>
      正在加载更多
    </div>
    <p v-else-if="filteredBooks.length" class="library-end">
      已加载全部 {{ filteredBooks.length }} 本
    </p>

    <ReaderBackTop />
  </div>
</template>

<script setup lang="ts">
  import BookCard from '../components/BookCard.vue'
  import CategoryFilter from '../components/CategoryFilter.vue'
  import ReaderBackTop from '../components/ReaderBackTop.vue'
  import ReaderEmpty from '../components/ReaderEmpty.vue'
  import { BOOK_CATEGORIES } from '../data/categories'
  import { useInfiniteScroll } from '../composables/useInfiniteScroll'
  import { useLibraryFilter } from '../composables/useLibraryFilter'
  import { READER_HOME_PATH } from '@/utils/sys/role'
  import type { Book } from '../types'

  defineOptions({ name: 'BookstoreLibrary' })

  const router = useRouter()

  const { category, status, sortBy, filteredBooks } = useLibraryFilter()

  // 不做分页：每批 15 本，滚动到底部自动追加
  const {
    visibleItems: visibleBooks,
    hasMore,
    sentinelRef
  } = useInfiniteScroll(filteredBooks, { pageSize: 15 })

  /** 打开书籍详情页 */
  const openBook = (book: Book) => {
    router.push(`${READER_HOME_PATH}/book/${book.id}`)
  }
</script>

<style lang="scss" scoped>
  .library-head {
    display: flex;
    gap: 16px;
    align-items: flex-end;
    justify-content: space-between;

    &__title {
      font-size: 26px;
      font-weight: 700;
      color: var(--art-gray-900);
    }

    &__desc {
      margin-top: 6px;
      font-size: 13px;
      color: var(--art-gray-500);
    }

    &__count {
      font-size: 13px;
      color: var(--art-gray-500);

      b {
        font-size: 16px;
        color: var(--el-color-primary);
      }
    }
  }

  .library-filter {
    padding: 18px 20px;
    margin-top: 20px;
    background: var(--default-box-color);
    border: 1px solid var(--art-gray-300);
    border-radius: 14px;

    &__row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 14px;
    }

    &__select {
      width: 140px;
    }
  }

  .library-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 24px 18px;
    margin-top: 26px;

    @media (width <= 1100px) {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    @media (width <= 900px) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    @media (width <= 640px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .library-sentinel {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: center;
    padding: 26px 0 10px;
    font-size: 12px;
    color: var(--art-gray-500);

    &__spinner {
      width: 14px;
      height: 14px;
      border: 2px solid var(--art-gray-300);
      border-top-color: var(--el-color-primary);
      border-radius: 50%;
      animation: library-spin 0.8s linear infinite;
    }
  }

  @keyframes library-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .library-end {
    padding: 26px 0 10px;
    font-size: 12px;
    color: var(--art-gray-400);
    text-align: center;
  }
</style>
