/**
 * 读者端 - 无限滚动
 *
 * 列表数据按批渲染：在列表底部放一个哨兵元素（sentinelRef），
 * 滚动到哨兵附近时自动追加下一批；数据源（筛选/排序/路线）变化时自动重置。
 *
 * 用法：
 * const { visibleItems, hasMore, sentinelRef } = useInfiniteScroll(source, { pageSize: 15 })
 * <div v-if="hasMore" ref="sentinelRef">加载中…</div>
 *
 * TODO: 后端接口接入后，可在 onLoad 中改为分页请求（page/size 由 composable 维护）。
 *
 * @module views/bookstore/composables/useInfiniteScroll
 */
import { computed, nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue'

interface InfiniteScrollOptions {
  /** 每批渲染条数 */
  pageSize?: number
  /** 距离视口底部多远开始加载下一批 */
  rootMargin?: string
}

export function useInfiniteScroll<T>(source: Ref<T[]>, options: InfiniteScrollOptions = {}) {
  const { pageSize = 20, rootMargin = '240px 0px' } = options

  /** 当前已渲染条数 */
  const loaded = ref(pageSize)
  const sentinelRef = ref<HTMLElement | null>(null)

  const visibleItems = computed(() => source.value.slice(0, loaded.value))
  const hasMore = computed(() => loaded.value < source.value.length)

  const loadMore = (): void => {
    if (!hasMore.value) return
    loaded.value = Math.min(loaded.value + pageSize, source.value.length)
  }

  const reset = (): void => {
    loaded.value = pageSize
  }

  // 数据源变化（筛选、排序、切换到另一本书）时回到第一批
  watch(source, reset, { flush: 'sync' })

  let observer: IntersectionObserver | null = null
  let observed: Element | null = null

  const disconnect = (): void => {
    observer?.disconnect()
    observer = null
    observed = null
  }

  const connect = (): void => {
    disconnect()
    const el = sentinelRef.value
    if (!el) return
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore()
      },
      { rootMargin }
    )
    observer.observe(el)
    observed = el
  }

  // 哨兵元素随 hasMore 增删，重建观察
  watch(
    [sentinelRef, hasMore],
    ([el]) => {
      if (el && el !== observed) connect()
      else if (!el) disconnect()
    },
    { flush: 'post' }
  )

  // 首屏内容不足一屏时（哨兵仍在视口内），自动补足，避免 IntersectionObserver 只触发一次
  watch(loaded, () => {
    if (!hasMore.value) return
    nextTick(() => {
      const el = sentinelRef.value
      if (!el) return
      if (el.getBoundingClientRect().top < window.innerHeight) loadMore()
    })
  })

  onBeforeUnmount(disconnect)

  return { visibleItems, hasMore, sentinelRef, loadMore, reset }
}
