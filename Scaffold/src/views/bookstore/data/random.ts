/**
 * 读者端 mock 数据使用的确定性随机工具
 *
 * 同一 seed 每次生成结果一致，保证章节列表、正文等内容在刷新后不变化。
 *
 * @module views/bookstore/data/random
 */

/** 生成可复现的伪随机数（同一 seed 每次序列一致） */
export function createRandom(seed: number): () => number {
  let state = seed % 2147483647
  if (state <= 0) state += 2147483646
  return () => {
    state = (state * 16807) % 2147483647
    return (state - 1) / 2147483646
  }
}

/** Fisher-Yates 洗牌（使用传入的确定性随机源） */
export function shuffle<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}
