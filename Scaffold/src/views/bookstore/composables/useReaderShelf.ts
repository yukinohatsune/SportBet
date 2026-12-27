/**
 * 读者端 - 书架 mock 数据（详情页「加入书架」与书架页共用）
 *
 * 首次访问用 MOCK_SHELF 作为初始数据，之后读写 localStorage（reader-shelf-mock），
 * 保证详情页加入书架后、书架页与刷新后状态一致；
 * 后端书架接口就绪后，删除本文件并把调用方改为 API 请求。
 *
 * @module views/bookstore/composables/useReaderShelf
 */
import { ref, watch } from 'vue'
import { MOCK_BOOKS } from '../data/books'
import { MOCK_SHELF } from '../data/reading'
import type { Book, ShelfItem } from '../types'

const STORAGE_KEY = 'reader-shelf-mock'

/** localStorage 中保存的精简结构（只存 id 与加入日期） */
interface ShelfRecord {
  id: number
  addedAt: string
}

const formatToday = (): string => {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** 读取本地书架；没有存储记录时用 mock 书架作为初始数据 */
function loadShelf(): ShelfItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return [...MOCK_SHELF]
    const records = JSON.parse(raw) as ShelfRecord[]
    return records
      .map(({ id, addedAt }) => {
        const book = MOCK_BOOKS.find((item) => item.id === id)
        return book ? { ...book, addedAt } : null
      })
      .filter((item): item is ShelfItem => item !== null)
  } catch {
    return [...MOCK_SHELF]
  }
}

/** 模块级单例：详情页与书架页共享同一份数据 */
const shelfBooks = ref<ShelfItem[]>(loadShelf())

watch(
  shelfBooks,
  (value) => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(value.map(({ id, addedAt }) => ({ id, addedAt })))
    )
  },
  { deep: true }
)

export function useReaderShelf() {
  const isInShelf = (bookId: number): boolean => shelfBooks.value.some((item) => item.id === bookId)

  /** 加入书架，已在书架中时返回 false */
  const addBook = (book: Book): boolean => {
    if (isInShelf(book.id)) return false
    shelfBooks.value = [{ ...book, addedAt: formatToday() }, ...shelfBooks.value]
    return true
  }

  const removeBook = (bookId: number): void => {
    shelfBooks.value = shelfBooks.value.filter((item) => item.id !== bookId)
  }

  return { shelfBooks, isInShelf, addBook, removeBook }
}
