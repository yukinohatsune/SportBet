/**
 * 读者端展示工具
 *
 * @module views/bookstore/utils
 */

/**
 * 格式化字数
 */
export function formatWordCount(count: number): string {
  if (count >= 10000) {
    const wan = count / 10000
    return `${wan >= 100 ? wan.toFixed(0) : wan.toFixed(1)} 万字`
  }
  return `${count} 字`
}

/**
 * 格式化人气值
 */
export function formatPopularity(count: number): string {
  if (count >= 10000) {
    return `${(count / 10000).toFixed(1)} 万`
  }
  return String(count)
}
