<!-- 读者端 - 阅读器（章节正文 / 目录 / 字号 / 背景主题） -->
<template>
  <div v-if="book && chapter" class="reader" :class="`is-${theme}`">
    <!-- 顶部工具栏 -->
    <header class="reader-toolbar">
      <div class="reader-toolbar__left">
        <button type="button" class="reader-tool-btn" title="返回详情" @click="backToDetail">
          <ArtSvgIcon icon="ri:arrow-left-line" />
        </button>
        <div class="reader-toolbar__book">
          <p class="reader-toolbar__title">{{ book.title }}</p>
          <p class="reader-toolbar__meta">第 {{ chapterIndex }} / {{ chapters.length }} 章</p>
        </div>
      </div>

      <div class="reader-toolbar__right">
        <button
          type="button"
          class="reader-tool-btn reader-font-btn"
          title="减小字号"
          :disabled="fontSize <= 14"
          @click="changeFontSize(-1)"
        >
          A−
        </button>
        <span class="reader-font-value">{{ fontSize }}</span>
        <button
          type="button"
          class="reader-tool-btn reader-font-btn"
          title="增大字号"
          :disabled="fontSize >= 24"
          @click="changeFontSize(1)"
        >
          A+
        </button>

        <span class="reader-toolbar__divider"></span>

        <button
          v-for="item in THEMES"
          :key="item.value"
          type="button"
          class="reader-theme-dot"
          :class="[`is-${item.value}`, { 'is-active': theme === item.value }]"
          :title="item.label"
          @click="setTheme(item.value)"
        ></button>

        <button
          type="button"
          class="reader-tool-btn reader-catalog-btn"
          @click="catalogOpen = true"
        >
          <ArtSvgIcon icon="ri:menu-line" />
          <span>目录</span>
        </button>
      </div>
    </header>

    <!-- 正文 -->
    <main class="reader-main">
      <article class="reader-article" :style="{ fontSize: `${fontSize}px` }">
        <h1 class="reader-chapter-title">第 {{ chapter.index }} 章 {{ chapter.title }}</h1>
        <p class="reader-chapter-meta">
          本章 {{ chapter.wordCount }} 字 · 更新于 {{ chapter.updatedAt }}
        </p>
        <p v-for="(paragraph, index) in paragraphs" :key="index" class="reader-paragraph">
          {{ paragraph }}
        </p>
      </article>

      <nav class="reader-page-nav">
        <button
          type="button"
          class="reader-nav-btn"
          :disabled="chapterIndex <= 1"
          @click="goChapter(chapterIndex - 1)"
        >
          <ArtSvgIcon icon="ri:arrow-left-s-line" />
          上一章
        </button>
        <button type="button" class="reader-nav-btn" @click="catalogOpen = true">目录</button>
        <button
          type="button"
          class="reader-nav-btn is-primary"
          :disabled="chapterIndex >= chapters.length"
          @click="goChapter(chapterIndex + 1)"
        >
          下一章
          <ArtSvgIcon icon="ri:arrow-right-s-line" />
        </button>
      </nav>
    </main>

    <!-- 章节目录抽屉 -->
    <ElDrawer v-model="catalogOpen" title="章节目录" :size="drawerSize" direction="rtl">
      <div class="reader-catalog">
        <p class="reader-catalog__desc"> {{ book.title }} · 共 {{ chapters.length }} 章 </p>
        <div class="reader-catalog__list">
          <button
            v-for="item in chapters"
            :key="item.id"
            type="button"
            class="reader-catalog__item"
            :class="{ 'is-current': item.index === chapterIndex }"
            @click="selectChapter(item.index)"
          >
            <span class="reader-catalog__name">第 {{ item.index }} 章 {{ item.title }}</span>
            <span class="reader-catalog__date">{{ item.updatedAt }}</span>
          </button>
        </div>
      </div>
    </ElDrawer>
  </div>

  <div v-else class="reader reader--empty is-dark">
    <ReaderEmpty title="未找到这本书" desc="链接可能已失效，去书库看看其他好书吧">
      <ElButton type="primary" @click="goLibrary">返回书库</ElButton>
    </ReaderEmpty>
  </div>
</template>

<script setup lang="ts">
  import ReaderEmpty from '../components/ReaderEmpty.vue'
  import { MOCK_BOOKS } from '../data/books'
  import { getBookChapters } from '../data/chapters'
  import { getChapterContent } from '../data/content'
  import { READER_HOME_PATH } from '@/utils/sys/role'

  defineOptions({ name: 'BookstoreReader' })

  type ReaderTheme = 'light' | 'sepia' | 'dark'

  const THEMES: { value: ReaderTheme; label: string }[] = [
    { value: 'light', label: '日间' },
    { value: 'sepia', label: '护眼' },
    { value: 'dark', label: '夜间' }
  ]

  const READER_THEME_KEY = 'reader-theme'
  const READER_FONT_KEY = 'reader-font-size'

  const isReaderTheme = (value: string | null): value is ReaderTheme =>
    THEMES.some((item) => item.value === value)

  const route = useRoute()
  const router = useRouter()

  const bookId = computed(() => Number(route.params.id))
  const book = computed(() => MOCK_BOOKS.find((item) => item.id === bookId.value))
  const chapters = computed(() => (book.value ? getBookChapters(book.value) : []))

  /** 路由中的章节序号（越界时收敛到合法范围） */
  const rawIndex = computed(() => Number(route.params.index))
  const chapterIndex = computed(() => {
    const total = chapters.value.length || 1
    const value = Math.trunc(rawIndex.value)
    return Number.isFinite(value) ? Math.min(Math.max(value, 1), total) : 1
  })
  const chapter = computed(() => chapters.value[chapterIndex.value - 1])
  const paragraphs = computed(() =>
    book.value && chapter.value ? getChapterContent(book.value, chapter.value) : []
  )

  /** 阅读背景（独立于站点主题，仅作用于阅读器） */
  const savedTheme = localStorage.getItem(READER_THEME_KEY)
  const theme = ref<ReaderTheme>(isReaderTheme(savedTheme) ? savedTheme : 'dark')
  const fontSize = ref(18)

  const savedFontSize = Number(localStorage.getItem(READER_FONT_KEY))
  if (Number.isFinite(savedFontSize) && savedFontSize >= 14 && savedFontSize <= 24) {
    fontSize.value = savedFontSize
  }

  watch(theme, (value) => localStorage.setItem(READER_THEME_KEY, value))
  watch(fontSize, (value) => localStorage.setItem(READER_FONT_KEY, String(value)))

  const setTheme = (value: ReaderTheme): void => {
    theme.value = value
  }

  const changeFontSize = (delta: number): void => {
    fontSize.value = Math.min(24, Math.max(14, fontSize.value + delta))
  }

  /** 章节目录抽屉 */
  const catalogOpen = ref(false)
  const isMobile = ref(false)
  const drawerSize = computed(() => (isMobile.value ? '86%' : '380px'))

  const updateViewport = (): void => {
    isMobile.value = window.innerWidth <= 640
  }

  const goChapter = (index: number): void => {
    if (index < 1 || index > chapters.value.length) return
    catalogOpen.value = false
    router.replace({ name: 'BookstoreReader', params: { id: bookId.value, index } })
  }

  const selectChapter = (index: number): void => {
    goChapter(index)
  }

  const backToDetail = (): void => {
    router.push(`${READER_HOME_PATH}/book/${bookId.value}`)
  }

  const goLibrary = (): void => {
    router.push(`${READER_HOME_PATH}/library`)
  }

  // 非法章节号（如 0、非数字）纠正回合法 URL
  watch([rawIndex, () => chapters.value.length], () => {
    if (!chapters.value.length) return
    if (!Number.isFinite(rawIndex.value) || rawIndex.value !== chapterIndex.value) {
      router.replace({
        name: 'BookstoreReader',
        params: { id: bookId.value, index: chapterIndex.value }
      })
    }
  })

  // 切换章节后回到页首
  watch(chapterIndex, () => {
    window.scrollTo(0, 0)
  })

  /** 键盘：← 上一章，→ 下一章，Esc 关闭目录 */
  const onKeydown = (event: KeyboardEvent): void => {
    if (catalogOpen.value) {
      if (event.key === 'Escape') catalogOpen.value = false
      return
    }
    if (event.key === 'ArrowLeft') goChapter(chapterIndex.value - 1)
    else if (event.key === 'ArrowRight') goChapter(chapterIndex.value + 1)
  }

  onMounted(() => {
    updateViewport()
    window.addEventListener('resize', updateViewport)
    window.addEventListener('keydown', onKeydown)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('resize', updateViewport)
    window.removeEventListener('keydown', onKeydown)
  })
</script>

<style lang="scss" scoped>
  .reader {
    --r-bg: #fff;
    --r-surface: #fff;
    --r-text: #23262d;
    --r-sub: #7b8290;
    --r-border: #e6e8ec;

    min-height: 100vh;
    color: var(--r-text);
    background: var(--r-bg);
    transition:
      background-color 0.2s,
      color 0.2s;

    &.is-sepia {
      --r-bg: #f4ead5;
      --r-surface: #fbf5e6;
      --r-text: #443a2a;
      --r-sub: #8a7c63;
      --r-border: #e3d5b8;
    }

    &.is-dark {
      --r-bg: #121315;
      --r-surface: #191a1d;
      --r-text: #c9ccd1;
      --r-sub: #7d828b;
      --r-border: #2a2c31;
    }

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 80px 24px;
    }
  }

  .reader-toolbar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    min-height: 56px;
    padding: 8px 20px;
    background: color-mix(in srgb, var(--r-surface) 92%, transparent);
    border-bottom: 1px solid var(--r-border);
    backdrop-filter: blur(8px);

    @media (width <= 640px) {
      padding: 8px 14px;
    }

    &__left,
    &__right {
      display: flex;
      gap: 6px;
      align-items: center;
    }

    &__left {
      min-width: 0;
    }

    &__book {
      min-width: 0;
    }

    &__title {
      overflow: hidden;
      font-size: 14px;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &__meta {
      margin-top: 1px;
      font-size: 11px;
      color: var(--r-sub);
    }

    &__divider {
      width: 1px;
      height: 16px;
      margin: 0 4px;
      background: var(--r-border);
    }
  }

  .reader-tool-btn {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    justify-content: center;
    min-width: 32px;
    height: 32px;
    padding: 0 6px;
    font-size: 14px;
    color: var(--r-sub);
    cursor: pointer;
    background: transparent;
    border: none;
    border-radius: 8px;
    transition:
      color 0.2s,
      background-color 0.2s;

    &:hover:not(:disabled) {
      color: var(--r-text);
      background: color-mix(in srgb, var(--r-text) 8%, transparent);
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.4;
    }

    @media (width <= 640px) {
      min-width: 28px;
      height: 28px;
    }
  }

  .reader-font-btn {
    font-size: 12px;
    font-weight: 600;
  }

  .reader-font-value {
    min-width: 20px;
    font-size: 11px;
    color: var(--r-sub);
    text-align: center;
  }

  .reader-theme-dot {
    width: 16px;
    height: 16px;
    padding: 0;
    margin: 0 2px;
    cursor: pointer;
    border: 1px solid var(--r-border);
    border-radius: 50%;
    transition: box-shadow 0.2s;

    &.is-light {
      background: #fff;
    }

    &.is-sepia {
      background: #f4ead5;
    }

    &.is-dark {
      background: #22252a;
    }

    &.is-active {
      box-shadow: 0 0 0 2px var(--el-color-primary);
    }
  }

  .reader-catalog-btn {
    font-size: 13px;
  }

  .reader-main {
    max-width: 800px;
    padding: 40px 24px 72px;
    margin: 0 auto;

    @media (width <= 640px) {
      padding: 26px 18px 56px;
    }
  }

  .reader-article {
    line-height: 2.1;

    @media (width <= 640px) {
      line-height: 1.95;
    }
  }

  .reader-chapter-title {
    font-size: 1.4em;
    font-weight: 700;
    line-height: 1.5;
  }

  .reader-chapter-meta {
    margin-top: 10px;
    font-size: 12px;
    color: var(--r-sub);
  }

  .reader-paragraph {
    margin-top: 18px;
    text-align: justify;
    text-indent: 2em;
  }

  .reader-page-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    justify-content: center;
    margin-top: 52px;
  }

  .reader-nav-btn {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    justify-content: center;
    min-width: 104px;
    height: 40px;
    padding: 0 18px;
    font-size: 14px;
    color: var(--r-text);
    cursor: pointer;
    background: color-mix(in srgb, var(--r-text) 5%, transparent);
    border: 1px solid var(--r-border);
    border-radius: 10px;
    transition:
      border-color 0.2s,
      background-color 0.2s;

    &:hover:not(:disabled) {
      border-color: var(--el-color-primary);
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.4;
    }

    &.is-primary {
      color: #fff;
      background: var(--el-color-primary);
      border-color: var(--el-color-primary);

      &:hover:not(:disabled) {
        background: var(--el-color-primary-light-3);
        border-color: var(--el-color-primary-light-3);
      }
    }
  }

  // 抽屉内容（抽屉挂到 body，样式不依赖 .reader 作用域）
  .reader-catalog {
    &__desc {
      margin-bottom: 10px;
      font-size: 12px;
      color: var(--art-gray-500);
    }

    &__list {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    &__item {
      display: flex;
      gap: 10px;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 8px 10px;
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

      &.is-current {
        font-weight: 600;
        color: var(--el-color-primary);
        background: var(--el-color-primary-light-9);
      }
    }

    &__name {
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
