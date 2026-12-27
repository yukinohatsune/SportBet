/**
 * 读者端 - 书库筛选逻辑（分类 / 关键词 / 状态 / 排序）
 *
 * 列表不做分页，由 useInfiniteScroll 分批渲染。
 *
 * TODO: 书籍接口接入后，将 MOCK_BOOKS 替换为接口数据来源。
 *
 * @module views/bookstore/composables/useLibraryFilter
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { MOCK_BOOKS } from '../data/books'
import { CATEGORY_NAMES } from '../data/categories'
import type { BookStatus, CategoryValue } from '../types'

export type BookStatusFilter = 'all' | BookStatus
export type BookSortKey = 'popularity' | 'updatedAt' | 'wordCount'

const isCategory = (value: unknown): value is CategoryValue =>
  typeof value === 'string' && (value === '全部' || (CATEGORY_NAMES as string[]).includes(value))

export function useLibraryFilter() {
  const route = useRoute()
  const router = useRouter()

  const category = ref<CategoryValue>(
    isCategory(route.query.category) ? route.query.category : '全部'
  )
  const keyword = ref(typeof route.query.keyword === 'string' ? route.query.keyword : '')
  const status = ref<BookStatusFilter>('all')
  const sortBy = ref<BookSortKey>('popularity')

  /** 过滤 + 排序后的书籍 */
  const filteredBooks = computed(() => {
    const kw = keyword.value.trim().toLowerCase()
    const list = MOCK_BOOKS.filter((book) => {
      const matchCategory = category.value === '全部' || book.category === category.value
      const matchStatus = status.value === 'all' || book.status === status.value
      const matchKeyword =
        !kw ||
        [book.title, book.author, ...book.tags].some((text) => text.toLowerCase().includes(kw))
      return matchCategory && matchStatus && matchKeyword
    })

    return [...list].sort((a, b) => {
      if (sortBy.value === 'wordCount') return b.wordCount - a.wordCount
      if (sortBy.value === 'updatedAt') return b.updatedAt.localeCompare(a.updatedAt)
      return b.popularity - a.popularity
    })
  })

  // 分类同步到 URL，便于首页"查看全部"等入口直接定位
  watch(category, (value) => {
    router.replace({
      query: { ...route.query, category: value === '全部' ? undefined : value }
    })
  })

  // 外部导航（如首页分类入口）同步到当前筛选
  watch(
    () => route.query.category,
    (value) => {
      const next: CategoryValue = isCategory(value) ? value : '全部'
      if (next !== category.value) {
        category.value = next
      }
    }
  )

  // 外部导航（如顶部搜索框）同步到关键词
  watch(
    () => route.query.keyword,
    (value) => {
      const next = typeof value === 'string' ? value : ''
      if (next !== keyword.value) {
        keyword.value = next
      }
    }
  )

  return {
    category,
    keyword,
    status,
    sortBy,
    filteredBooks
  }
}
