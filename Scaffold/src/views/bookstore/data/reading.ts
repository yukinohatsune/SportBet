/**
 * 读者端书架 / 观看历史 mock 数据
 *
 * TODO: 后端书架、历史接口就绪后，删除本文件并改为 API 请求（保持类型不变）。
 *
 * @module views/bookstore/data/reading
 */
import { MOCK_BOOKS } from './books'
import { getBookChapters } from './chapters'
import type { HistoryItem, ShelfItem } from '../types'

const bookById = (id: number) => MOCK_BOOKS.find((book) => book.id === id)!

/** 从章节数据中取真实章节名，避免历史记录与阅读器章名不一致 */
const chapterLabel = (bookId: number, index: number): string => {
  const chapter = getBookChapters(bookById(bookId))[index - 1]
  return chapter ? `第 ${chapter.index} 章 ${chapter.title}` : `第 ${index} 章`
}

/** 书架 mock */
export const MOCK_SHELF: ShelfItem[] = [
  { ...bookById(2), addedAt: '2026-11-21' },
  { ...bookById(9), addedAt: '2026-11-23' },
  { ...bookById(13), addedAt: '2026-11-24' },
  { ...bookById(17), addedAt: '2026-11-26' },
  { ...bookById(22), addedAt: '2026-11-28' },
  { ...bookById(24), addedAt: '2026-11-30' }
]

/** 观看历史 mock */
export const MOCK_HISTORY: HistoryItem[] = [
  {
    book: bookById(1),
    lastChapter: chapterLabel(1, 128),
    progress: 62,
    readAt: '今天 14:32'
  },
  {
    book: bookById(17),
    lastChapter: chapterLabel(17, 46),
    progress: 35,
    readAt: '今天 11:08'
  },
  {
    book: bookById(9),
    lastChapter: chapterLabel(9, 203),
    progress: 78,
    readAt: '昨天 22:15'
  },
  {
    book: bookById(21),
    lastChapter: chapterLabel(21, 88),
    progress: 91,
    readAt: '昨天 19:40'
  },
  {
    book: bookById(13),
    lastChapter: chapterLabel(13, 57),
    progress: 24,
    readAt: '11-29 21:03'
  },
  {
    book: bookById(22),
    lastChapter: chapterLabel(22, 12),
    progress: 8,
    readAt: '11-28 20:11'
  }
]
