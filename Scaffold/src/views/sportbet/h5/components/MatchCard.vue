<template>
  <RouterLink
    :to="`/h5/match/${match.id}`"
    class="h5-match-card"
    style="display: block; text-decoration: none"
  >
    <div class="h5-match-card__top">
      <div class="h5-match-card__league">
        <span
          class="h5-tag"
          :class="match.category === 'ESPORTS' ? 'h5-tag--primary' : 'h5-tag--info'"
        >
          {{ CATEGORY_LABEL[match.category] || match.category }}
        </span>
        <span>{{ match.sportName || '-' }}</span>
        <span v-if="match.leagueName">· {{ match.leagueName }}</span>
      </div>
      <span class="h5-tag" :class="statusClass">
        {{ MATCH_STATUS_LABEL[match.status] || match.status }}
      </span>
    </div>

    <div class="h5-match-card__teams">
      <span class="h5-match-card__team">{{ match.homeTeam }}</span>
      <template v-if="mode === 'result' && hasScore">
        <span class="h5-match-card__score">{{ match.homeScore }} : {{ match.awayScore }}</span>
      </template>
      <template v-else>
        <span class="h5-match-card__vs">{{ FORMAT_LABEL[match.format] || match.format }}</span>
      </template>
      <span class="h5-match-card__team h5-match-card__team--away">{{ match.awayTeam }}</span>
    </div>

    <div class="h5-match-card__foot">
      <span>{{ match.name }}</span>
      <span v-if="mode === 'result'" class="h5-tag h5-tag--warn">
        {{ resultText }}
      </span>
      <span v-else-if="match.status === 'ONGOING'" class="h5-tag h5-tag--warn"
        >进行中 · 已封盘</span
      >
      <span v-else>{{ startText }}</span>
    </div>
  </RouterLink>
</template>

<script setup lang="ts">
  import type { MatchItem } from '@/types/sportbet'
  import {
    CATEGORY_LABEL,
    FORMAT_LABEL,
    MATCH_STATUS_LABEL,
    formatDateTime,
    winnerTextOf
  } from '@/utils/sportbet'

  defineOptions({ name: 'H5MatchCard' })

  const props = withDefaults(
    defineProps<{
      match: MatchItem
      mode?: 'upcoming' | 'result'
    }>(),
    { mode: 'upcoming' }
  )

  const hasScore = computed(() => props.match.homeScore != null && props.match.awayScore != null)

  const statusClass = computed(() => {
    const status = props.match.status
    if (status === 'ONGOING') return 'h5-tag--warn'
    if (status === 'NOT_STARTED') return 'h5-tag--info'
    if (status === 'SETTLED') return 'h5-tag--muted'
    return 'h5-tag--danger'
  })

  const resultText = computed(() => {
    if (props.match.status === 'CANCELED') return '已取消'
    return winnerTextOf(props.match) || '已完赛'
  })

  const startText = computed(() => formatDateTime(props.match.startTime))
</script>
