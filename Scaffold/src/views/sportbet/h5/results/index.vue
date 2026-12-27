<template>
  <div class="h5-narrow">
    <div class="h5-page-head">
      <h1 class="h5-page-head__title">赛果</h1>
      <span class="h5-muted">仅展示已结算赛事</span>
    </div>

    <div class="h5-seg">
      <button
        v-for="item in categoryOptions"
        :key="item.value"
        type="button"
        class="h5-seg__item"
        :class="{ 'is-active': category === item.value }"
        @click="changeCategory(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <div v-if="sports.length > 0" class="h5-chip-row">
      <button
        type="button"
        class="h5-chip"
        :class="{ 'is-active': sportId === '' }"
        @click="selectSport('')"
      >
        全部项目
      </button>
      <button
        v-for="sport in sports"
        :key="sport.id"
        type="button"
        class="h5-chip"
        :class="{ 'is-active': sportId === sport.id }"
        @click="selectSport(sport.id)"
      >
        {{ sport.name }}
      </button>
    </div>

    <template v-if="loading && results.length === 0">
      <div class="h5-empty">赛果加载中...</div>
    </template>
    <template v-else-if="results.length === 0">
      <div class="h5-empty">
        {{ category === 'SPORTS' ? '暂无体育赛事赛果' : '暂无已结算赛事' }}
      </div>
    </template>
    <template v-else>
      <MatchCard v-for="match in results" :key="match.id" :match="match" mode="result" />
      <button
        v-if="hasMore"
        type="button"
        class="h5-load-more"
        :disabled="loadingMore"
        @click="loadMore"
      >
        {{ loadingMore ? '加载中...' : '加载更多' }}
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
  import { fetchPublicMatches, fetchPublicSports } from '@/api/sportbet-public'
  import MatchCard from '../components/MatchCard.vue'
  import type { Category, MatchItem, SportItem } from '@/types/sportbet'

  defineOptions({ name: 'H5Results' })

  const categoryOptions: Array<{ label: string; value: Category }> = [
    { label: '电竞', value: 'ESPORTS' },
    { label: '体育', value: 'SPORTS' }
  ]

  const PAGE_SIZE = 10

  const category = ref<Category>('ESPORTS')
  const sports = ref<SportItem[]>([])
  const sportId = ref('')

  const results = ref<MatchItem[]>([])
  const page = ref(1)
  const total = ref(0)
  const loading = ref(false)
  const loadingMore = ref(false)

  const hasMore = computed(() => results.value.length < total.value)

  const loadSports = async () => {
    try {
      sports.value = (await fetchPublicSports(category.value)) || []
    } catch {
      sports.value = []
    }
  }

  const loadResults = async () => {
    loading.value = true
    try {
      const res = await fetchPublicMatches({
        category: category.value,
        sportId: sportId.value || undefined,
        status: 'SETTLED',
        page: 1,
        size: PAGE_SIZE
      })
      results.value = res.records || []
      total.value = res.total || 0
      page.value = 1
    } catch {
      results.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  const loadMore = async () => {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
    try {
      const nextPage = page.value + 1
      const res = await fetchPublicMatches({
        category: category.value,
        sportId: sportId.value || undefined,
        status: 'SETTLED',
        page: nextPage,
        size: PAGE_SIZE
      })
      results.value = [...results.value, ...(res.records || [])]
      total.value = res.total || 0
      page.value = nextPage
    } finally {
      loadingMore.value = false
    }
  }

  const changeCategory = (next: Category) => {
    if (category.value === next) return
    category.value = next
    sportId.value = ''
    results.value = []
    total.value = 0
    loadSports()
    loadResults()
  }

  const selectSport = (id: string) => {
    sportId.value = id
    loadResults()
  }

  onMounted(() => {
    loadSports()
    loadResults()
  })
</script>
