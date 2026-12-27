/**
 * 读者端书籍分类
 *
 * @module views/bookstore/data/categories
 */
import type { BookCategory } from '../types'

export interface CategoryOption {
  /** 分类名 */
  name: BookCategory
  /** 分类图标（Remix Icon） */
  icon: string
  /** 分类描述 */
  desc: string
}

/** 全部书籍分类 */
export const BOOK_CATEGORIES: CategoryOption[] = [
  { name: '玄幻', icon: 'ri:sword-line', desc: '剑与灵气的东方幻想' },
  { name: '都市', icon: 'ri:building-2-line', desc: '烟火人间与逆袭人生' },
  { name: '科幻', icon: 'ri:rocket-2-line', desc: '星辰大海与未来想象' },
  { name: '历史', icon: 'ri:ancient-gate-line', desc: '庙堂江湖与王朝风云' },
  { name: '悬疑', icon: 'ri:search-eye-line', desc: '迷雾重重的推理现场' },
  { name: '言情', icon: 'ri:heart-3-line', desc: '心动瞬间与温柔岁月' }
]

/** 分类名列表 */
export const CATEGORY_NAMES: BookCategory[] = BOOK_CATEGORIES.map((item) => item.name)
