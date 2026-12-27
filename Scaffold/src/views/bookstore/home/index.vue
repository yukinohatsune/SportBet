<!-- 读者端 - 书城首页（按分类 TOP 推荐） -->
<template>
  <div class="reader-home">
    <!-- 首屏 -->
    <section class="home-hero">
      <div class="home-hero__content">
        <p class="home-hero__eyebrow">LYCORIS · 阅读新世界</p>
        <h1 class="home-hero__title">发现你的下一本好书</h1>
        <p class="home-hero__subtitle"> 六大分类人气榜单持续更新，从东方幻想读到星辰大海。 </p>

        <div class="home-hero__search">
          <ElInput
            v-model.trim="keyword"
            size="large"
            placeholder="搜索书名 / 作者 / 标签"
            clearable
            @keyup.enter="goLibrary"
          >
            <template #prefix>
              <ArtSvgIcon icon="ri:search-line" class="text-g-500" />
            </template>
          </ElInput>
          <ElButton type="primary" size="large" @click="goLibrary">搜索</ElButton>
        </div>

        <div class="home-hero__categories">
          <button
            v-for="item in BOOK_CATEGORIES"
            :key="item.name"
            type="button"
            class="home-hero__category"
            @click="goCategory(item.name)"
          >
            <ArtSvgIcon :icon="item.icon" />
            {{ item.name }}
          </button>
        </div>
      </div>

      <div class="home-hero__decor" aria-hidden="true">
        <div class="decor-ring decor-ring--lg"></div>
        <div class="decor-ring decor-ring--sm"></div>
        <div class="decor-book"> <span></span><span></span><span></span> </div>
      </div>
    </section>

    <!-- 分类 TOP 推荐 -->
    <section v-for="section in visibleSections" :key="section.name" class="home-section">
      <SectionHeader
        :title="`${section.name} TOP`"
        :subtitle="section.desc"
        :more-to="libraryPath(section.name)"
        more-text="查看全部"
      />
      <div class="home-grid">
        <BookCard
          v-for="(book, index) in section.books"
          :key="book.id"
          :book="book"
          :rank="index + 1"
          @click="openBook"
        />
      </div>
    </section>

    <div v-if="hasMore" ref="sentinelRef" class="home-sentinel">
      <span class="home-sentinel__spinner"></span>
      正在加载更多
    </div>
    <p v-else class="home-end">已加载全部 {{ sections.length }} 个分类榜单</p>

    <ReaderBackTop />
  </div>
</template>

<script setup lang="ts">
  import BookCard from '../components/BookCard.vue'
  import ReaderBackTop from '../components/ReaderBackTop.vue'
  import SectionHeader from '../components/SectionHeader.vue'
  import { BOOK_CATEGORIES } from '../data/categories'
  import { getCategoryTop } from '../data/books'
  import { useInfiniteScroll } from '../composables/useInfiniteScroll'
  import { READER_HOME_PATH } from '@/utils/sys/role'
  import type { Book, BookCategory } from '../types'

  defineOptions({ name: 'BookstoreHome' })

  const router = useRouter()
  const keyword = ref('')

  /** 每个分类取人气 TOP4，作为无限滚动的数据源 */
  const sections = ref(
    BOOK_CATEGORIES.map((item) => ({
      ...item,
      books: getCategoryTop(item.name, 4)
    }))
  )

  // 与书库一致：不做分页，每批渲染 2 个分类榜单，滚动到底部自动追加
  const {
    visibleItems: visibleSections,
    hasMore,
    sentinelRef
  } = useInfiniteScroll(sections, { pageSize: 2 })

  const libraryPath = (category?: BookCategory) =>
    `${READER_HOME_PATH}/library${category ? `?category=${encodeURIComponent(category)}` : ''}`

  const goLibrary = () => {
    router.push({
      path: `${READER_HOME_PATH}/library`,
      query: keyword.value ? { keyword: keyword.value } : {}
    })
  }

  const goCategory = (category: BookCategory) => {
    router.push(libraryPath(category))
  }

  /** 打开书籍详情页 */
  const openBook = (book: Book) => {
    router.push(`${READER_HOME_PATH}/book/${book.id}`)
  }
</script>

<style lang="scss" scoped>
  .home-hero {
    position: relative;
    padding: 54px 48px;
    overflow: hidden;
    background:
      radial-gradient(900px 240px at 20% -20%, var(--el-color-primary-light-7), transparent 70%),
      var(--default-box-color);
    border: 1px solid var(--art-gray-300);
    border-radius: 20px;

    @media (width <= 640px) {
      padding: 36px 20px;
    }

    &__content {
      position: relative;
      z-index: 1;
      max-width: 620px;
    }

    &__eyebrow {
      font-size: 12px;
      letter-spacing: 2px;
      color: var(--el-color-primary);
    }

    &__title {
      margin-top: 12px;
      font-size: 34px;
      font-weight: 700;
      color: var(--art-gray-900);

      @media (width <= 640px) {
        font-size: 26px;
      }
    }

    &__subtitle {
      margin-top: 12px;
      font-size: 14px;
      color: var(--art-gray-600);
    }

    &__search {
      display: flex;
      gap: 12px;
      max-width: 520px;
      margin-top: 26px;

      :deep(.el-input__wrapper),
      :deep(.el-button) {
        border-radius: 10px;
      }
    }

    &__categories {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 22px;
    }

    &__category {
      display: inline-flex;
      gap: 5px;
      align-items: center;
      padding: 5px 13px;
      font-size: 12px;
      color: var(--art-gray-600);
      cursor: pointer;
      background: color-mix(in srgb, var(--default-box-color) 70%, transparent);
      border: 1px solid var(--art-gray-300);
      border-radius: 999px;
      transition: all 0.2s;

      :deep(svg) {
        font-size: 12px;
      }

      &:hover {
        color: var(--el-color-primary);
        border-color: var(--el-color-primary-light-5);
      }
    }

    &__decor {
      position: absolute;
      top: 0;
      right: 0;
      width: 40%;
      height: 100%;
      pointer-events: none;
    }
  }

  .decor-ring {
    position: absolute;
    border: 1px solid var(--el-color-primary-light-7);
    border-radius: 50%;

    &--lg {
      top: -70px;
      right: -40px;
      width: 240px;
      height: 240px;
    }

    &--sm {
      top: 120px;
      right: 140px;
      width: 90px;
      height: 90px;
      background: color-mix(in srgb, var(--el-color-primary-light-9) 60%, transparent);
    }
  }

  .decor-book {
    position: absolute;
    right: 70px;
    bottom: 40px;
    display: flex;
    gap: 6px;
    transform: rotate(-8deg);

    span {
      width: 16px;
      height: 84px;
      background: linear-gradient(180deg, var(--el-color-primary-light-5), var(--el-color-primary));
      border-radius: 4px;
      opacity: 0.7;

      &:nth-child(2) {
        height: 104px;
        margin-top: -20px;
        opacity: 0.9;
      }

      &:nth-child(3) {
        height: 72px;
        margin-top: 12px;
        opacity: 0.5;
      }
    }

    @media (width <= 900px) {
      display: none;
    }
  }

  .home-section {
    margin-top: 44px;
  }

  .home-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 22px 18px;

    @media (width <= 900px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .home-sentinel {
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
      animation: home-spin 0.8s linear infinite;
    }
  }

  @keyframes home-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .home-end {
    padding: 26px 0 10px;
    font-size: 12px;
    color: var(--art-gray-400);
    text-align: center;
  }
</style>
