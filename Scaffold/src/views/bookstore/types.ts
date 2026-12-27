/**
 * 读者端（书城）类型定义
 *
 * 当前数据来自本地 mock，后续接入后端时仅需替换数据来源，页面与组件无需改动。
 *
 * @module views/bookstore/types
 */

/** 书籍分类 */
export type BookCategory = '玄幻' | '都市' | '科幻' | '历史' | '悬疑' | '言情'

/** 分类筛选值（含"全部"） */
export type CategoryValue = BookCategory | '全部'

/** 连载状态 */
export type BookStatus = 'serial' | 'finished'

/** 书籍 */
export interface Book {
  /** 书籍 ID */
  id: number
  /** 书名 */
  title: string
  /** 作者 */
  author: string
  /** 分类 */
  category: BookCategory
  /** 标签 */
  tags: string[]
  /** 简介 */
  intro: string
  /** 连载状态 */
  status: BookStatus
  /** 总字数 */
  wordCount: number
  /** 人气值 */
  popularity: number
  /** 评分（10 分制） */
  rating: number
  /** 最近更新日期 */
  updatedAt: string
}

/** 书架条目 */
export interface ShelfItem extends Book {
  /** 加入书架日期 */
  addedAt: string
}

/** 观看历史条目 */
export interface HistoryItem {
  /** 书籍 */
  book: Book
  /** 最后阅读章节 */
  lastChapter: string
  /** 阅读进度（0-100） */
  progress: number
  /** 最后阅读时间（展示文案） */
  readAt: string
}

/** 章节 */
export interface Chapter {
  /** 章节 ID（mock 中由书籍 ID 与序号组合，保证全站唯一） */
  id: number
  /** 全书章节序号（从 1 开始） */
  index: number
  /** 章节名 */
  title: string
  /** 本章字数 */
  wordCount: number
  /** 更新日期 */
  updatedAt: string
}
