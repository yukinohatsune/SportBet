<!-- 读者端 - 书籍详情（上部书籍信息 + 下部章节目录） -->
<template>
  <div v-if="book" class="book-detail">
    <nav class="book-crumb">
      <RouterLink :to="libraryPath" class="book-crumb__link">书库</RouterLink>
      <ArtSvgIcon icon="ri:arrow-right-s-line" class="book-crumb__sep" />
      <span>{{ book.category }}</span>
      <ArtSvgIcon icon="ri:arrow-right-s-line" class="book-crumb__sep" />
      <span class="book-crumb__current">{{ book.title }}</span>
    </nav>

    <!-- 上部：书籍信息 -->
    <section class="book-hero">
      <div class="book-hero__cover">
        <BookCover :book="book" size="lg" />
      </div>

      <div class="book-hero__main">
        <div class="book-hero__heading">
          <span class="book-hero__category">{{ book.category }}</span>
          <h1 class="book-hero__title">{{ book.title }}</h1>
        </div>

        <p class="book-hero__author">作者：{{ book.author }}</p>

        <div class="book-hero__stats">
          <span class="book-hero__rating">
            <ArtSvgIcon icon="ri:star-fill" />
            {{ book.rating.toFixed(1) }}
          </span>
          <span class="book-hero__dot"></span>
          <span>{{ formatWordCount(book.wordCount) }}</span>
          <span class="book-hero__dot"></span>
          <span :class="book.status === 'serial' ? 'is-serial' : 'is-finished'">
            {{ book.status === 'serial' ? '连载中' : '已完结' }}
          </span>
          <span class="book-hero__dot"></span>
          <span>人气 {{ formatPopularity(book.popularity) }}</span>
          <span class="book-hero__dot"></span>
          <span>最近更新 {{ book.updatedAt }}</span>
        </div>

        <div class="book-hero__tags">
          <span v-for="tag in book.tags" :key="tag">{{ tag }}</span>
        </div>

        <p class="book-hero__intro">{{ book.intro }}</p>

        <div class="book-hero__actions">
          <ElButton type="primary" size="large" @click="startRead">
            <ArtSvgIcon icon="ri:book-open-line" class="mr-1" />
            开始阅读
          </ElButton>
          <ElButton
            v-if="inShelf"
            size="large"
            type="success"
            plain
            title="点击移出书架"
            @click="removeShelf"
          >
            <ArtSvgIcon icon="ri:check-double-line" class="mr-1" />
            已在书架
          </ElButton>
          <ElButton v-else size="large" @click="addShelf">
            <ArtSvgIcon icon="ri:bookmark-3-line" class="mr-1" />
            加入书架
          </ElButton>
        </div>
      </div>
    </section>

    <!-- 下部：章节目录 -->
    <section class="chapter-panel">
      <header class="chapter-panel__head">
        <div>
          <h2 class="chapter-panel__title">章节目录</h2>
          <p class="chapter-panel__desc"
            >共 {{ chapters.length }} 章 · 最近更新 {{ book.updatedAt }}</p
          >
        </div>
        <ElButton size="small" text @click="toggleOrder">
          <ArtSvgIcon :icon="order === 'asc' ? 'ri:sort-asc' : 'ri:sort-desc'" class="mr-1" />
          {{ order === 'asc' ? '正序' : '倒序' }}
        </ElButton>
      </header>

      <div class="chapter-list">
        <button
          v-for="chapter in visibleChapters"
          :key="chapter.id"
          type="button"
          class="chapter-item"
          @click="openChapter(chapter)"
        >
          <span class="chapter-item__title">第 {{ chapter.index }} 章 {{ chapter.title }}</span>
          <span class="chapter-item__date">{{ chapter.updatedAt }}</span>
        </button>
      </div>

      <div v-if="hasMore" ref="sentinelRef" class="chapter-sentinel">
        <span class="chapter-sentinel__spinner"></span>
        正在加载更多章节
      </div>
      <p v-else class="chapter-end">已显示全部 {{ chapters.length }} 章</p>
    </section>
  </div>

  <ReaderEmpty v-else title="未找到这本书" desc="链接可能已失效，去书库看看其他好书吧">
    <ElButton type="primary" @click="goLibrary">返回书库</ElButton>
  </ReaderEmpty>

  <ReaderBackTop v-if="book" />
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import BookCover from '../components/BookCover.vue'
  import ReaderBackTop from '../components/ReaderBackTop.vue'
  import ReaderEmpty from '../components/ReaderEmpty.vue'
  import { MOCK_BOOKS } from '../data/books'
  import { getBookChapters } from '../data/chapters'
  import { useInfiniteScroll } from '../composables/useInfiniteScroll'
  import { useReaderShelf } from '../composables/useReaderShelf'
  import { formatPopularity, formatWordCount } from '../utils'
  import { READER_HOME_PATH } from '@/utils/sys/role'
  import { useUserStore } from '@/store/modules/user'
  import type { Chapter } from '../types'

  defineOptions({ name: 'BookstoreBookDetail' })

  const route = useRoute()
  const router = useRouter()
  const userStore = useUserStore()
  const { isLogin } = storeToRefs(userStore)

  const { isInShelf, addBook, removeBook } = useReaderShelf()

  const libraryPath = `${READER_HOME_PATH}/library`

  /** 当前书籍（mock 数据中按路由参数查找） */
  const book = computed(() => {
    const id = Number(route.params.id)
    return MOCK_BOOKS.find((item) => item.id === id)
  })

  /** 是否已在书架中（与书架页共用同一份 mock 数据） */
  const inShelf = computed(() => (book.value ? isInShelf(book.value.id) : false))

  /** 章节目录（mock 生成，后端就绪后改为请求） */
  const chapters = computed(() => (book.value ? getBookChapters(book.value) : []))

  const order = ref<'asc' | 'desc'>('asc')

  const orderedChapters = computed(() =>
    order.value === 'asc' ? chapters.value : [...chapters.value].reverse()
  )

  // 不做分页：每批 60 章，滚动到底部自动追加（换书/正倒序时自动重置）
  const {
    visibleItems: visibleChapters,
    hasMore,
    sentinelRef
  } = useInfiniteScroll(orderedChapters, { pageSize: 60 })

  const toggleOrder = (): void => {
    order.value = order.value === 'asc' ? 'desc' : 'asc'
  }

  // 切换到另一本书时恢复正序
  watch(
    () => route.params.id,
    () => {
      order.value = 'asc'
      scrollToTop()
    }
  )

  /** hash 路由会保留上一页滚动位置，进入详情页时回到顶部 */
  function scrollToTop(): void {
    window.scrollTo(0, 0)
  }

  onMounted(scrollToTop)

  const goLibrary = (): void => {
    router.push(libraryPath)
  }

  /** 开始阅读：从第一章进入阅读器 */
  const startRead = (): void => {
    const current = book.value
    if (!current) return
    router.push(`${READER_HOME_PATH}/read/${current.id}/1`)
  }

  /** 点击章节：直接进入对应章节的阅读器 */
  const openChapter = (chapter: Chapter): void => {
    const current = book.value
    if (!current) return
    router.push(`${READER_HOME_PATH}/read/${current.id}/${chapter.index}`)
  }

  /** 加入书架（mock：写入本地书架数据，按钮切换为「已在书架」） */
  const addShelf = (): void => {
    if (!isLogin.value) {
      ElMessage.warning('请先登录后再加入书架')
      router.push({ name: 'H5Login' })
      return
    }
    const current = book.value
    if (!current) return
    if (!addBook(current)) {
      ElMessage.info(`《${current.title}》已在书架中`)
      return
    }
    ElMessage.success(`已将《${current.title}》加入书架`)
  }

  /** 已在书架：点击后确认移出书架 */
  const removeShelf = async (): Promise<void> => {
    const current = book.value
    if (!current) return
    const confirmed = await ElMessageBox.confirm(
      `确定将《${current.title}》移出书架吗？`,
      '移出书架',
      { confirmButtonText: '移出', cancelButtonText: '取消', type: 'warning' }
    )
      .then(() => true)
      .catch(() => false)
    if (!confirmed) return
    removeBook(current.id)
    ElMessage.success('已移出书架')
  }
</script>

<style lang="scss" scoped>
  .book-crumb {
    display: flex;
    gap: 4px;
    align-items: center;
    font-size: 12px;
    color: var(--art-gray-500);

    &__link {
      color: inherit;
      text-decoration: none;
      transition: color 0.2s;

      &:hover {
        color: var(--el-color-primary);
      }
    }

    &__sep {
      font-size: 14px;
      color: var(--art-gray-400);
    }

    &__current {
      color: var(--art-gray-800);
    }
  }

  .book-hero {
    display: flex;
    gap: 28px;
    padding: 26px;
    margin-top: 14px;
    background: var(--default-box-color);
    border: 1px solid var(--art-gray-300);
    border-radius: 18px;

    @media (width <= 640px) {
      flex-direction: column;
      gap: 18px;
      padding: 20px;
    }

    &__cover {
      flex-shrink: 0;
      width: 200px;

      @media (width <= 640px) {
        width: 140px;
        margin: 0 auto;
      }
    }

    &__main {
      flex: 1;
      min-width: 0;
    }

    &__heading {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
    }

    &__category {
      padding: 2px 9px;
      font-size: 12px;
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
      border-radius: 999px;
    }

    &__title {
      font-size: 26px;
      font-weight: 700;
      color: var(--art-gray-900);

      @media (width <= 640px) {
        font-size: 22px;
      }
    }

    &__author {
      margin-top: 8px;
      font-size: 13px;
      color: var(--art-gray-600);
    }

    &__stats {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      margin-top: 14px;
      font-size: 13px;
      color: var(--art-gray-600);
    }

    &__rating {
      display: inline-flex;
      gap: 4px;
      align-items: center;
      font-weight: 600;
      color: #f59e0b;
    }

    &__dot {
      width: 3px;
      height: 3px;
      background: var(--art-gray-400);
      border-radius: 50%;
    }

    .is-serial {
      color: var(--el-color-primary);
    }

    .is-finished {
      color: #10b981;
    }

    &__tags {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 14px;

      span {
        padding: 3px 10px;
        font-size: 12px;
        color: var(--art-gray-600);
        background: var(--art-gray-100);
        border-radius: 6px;
      }
    }

    &__intro {
      margin-top: 16px;
      font-size: 13px;
      line-height: 1.9;
      color: var(--art-gray-600);
    }

    &__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 22px;
    }
  }

  .chapter-panel {
    padding: 22px 26px 26px;
    margin-top: 18px;
    background: var(--default-box-color);
    border: 1px solid var(--art-gray-300);
    border-radius: 18px;

    @media (width <= 640px) {
      padding: 18px;
    }

    &__head {
      display: flex;
      gap: 16px;
      align-items: flex-end;
      justify-content: space-between;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--art-gray-200);
    }

    &__title {
      font-size: 18px;
      font-weight: 600;
      color: var(--art-gray-900);
    }

    &__desc {
      margin-top: 6px;
      font-size: 12px;
      color: var(--art-gray-500);
    }
  }

  .chapter-sentinel {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: center;
    padding: 22px 0 6px;
    font-size: 12px;
    color: var(--art-gray-500);

    &__spinner {
      width: 14px;
      height: 14px;
      border: 2px solid var(--art-gray-300);
      border-top-color: var(--el-color-primary);
      border-radius: 50%;
      animation: chapter-spin 0.8s linear infinite;
    }
  }

  @keyframes chapter-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .chapter-end {
    padding: 20px 0 4px;
    font-size: 12px;
    color: var(--art-gray-400);
    text-align: center;
  }

  .chapter-list {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px 18px;
    margin-top: 14px;

    @media (width <= 900px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    @media (width <= 560px) {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .chapter-item {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 9px 10px;
    font-size: 13px;
    color: var(--art-gray-700);
    text-align: left;
    cursor: pointer;
    background: transparent;
    border: none;
    border-radius: 8px;
    transition:
      color 0.2s,
      background-color 0.2s;

    &:hover {
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
    }

    &__title {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &__date {
      flex-shrink: 0;
      font-size: 11px;
      color: var(--art-gray-400);
    }
  }
</style>
