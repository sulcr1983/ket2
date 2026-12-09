<script setup lang="ts">
/**
 * 统计（MVP-1 最小版，原型 jade-v3.html `data-screen="stats"` / spec 12 §4.15 / 契约 §9.0）
 *
 * 结构**直接采用原型**（hero--stats / content--float content--split content--stats /
 * stats + card--sky/amber/violet / card--tint 扩展位 / card--row 入口），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 口径：只算 reviews 表，drill/browse 不计入；accuracy === null 显示「—」，不显示 0%。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { getMinimalStats, type MinimalStats } from '@/services/stats'
import { getPetView, type PetView } from '@/services/pet/read'

const router = useRouter()
const app = useApp()

const loading = ref(true)
const error = ref('')
const stats = ref<MinimalStats>()
const pet = ref<PetView>()

const cards = computed(() => {
  const t = stats.value?.today
  if (!t) return []
  return [
    { label: '今日新学', value: String(t.newLearned), tone: 'sky' },
    { label: '今日复习', value: String(t.reviewed), tone: 'violet' },
    {
      label: '正确率',
      value: t.accuracy === null ? '—' : `${Math.round(t.accuracy * 100)}%`,
      tone: 'amber',
    },
    { label: '连续天数', value: `${stats.value?.dayStreak ?? 0} 天`, tone: 'tint' },
  ]
})

const emptyHint = computed(() => {
  const t = stats.value?.today
  if (!t) return false
  return t.total === 0
})

const heroMeta = computed(() => {
  const t = stats.value?.today
  if (!t) return ''
  return `今日已学 ${t.newLearned + t.reviewed} 词 · 连续 ${stats.value?.dayStreak ?? 0} 天`
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const [s, p] = await Promise.all([getMinimalStats(db), getPetView(db)])
    stats.value = s
    pet.value = p
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="screen screen--page">
    <div class="hero hero--img hero--stats">
      <div class="topbar">
        <div class="topbar__title">统计</div>
      </div>
      <div class="hero__body">
        <div class="hero__text">
          <p class="hero__meta">{{ heroMeta }}</p>
        </div>
      </div>
    </div>

    <div v-if="loading" class="content content--stats">
      <div class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在汇总…</p>
      </div>
    </div>

    <div v-else-if="error" class="content content--stats">
      <div class="empty">
        <p class="empty__title">统计没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="load">重试</button>
      </div>
    </div>

    <div v-else class="content content--float content--split content--stats">
      <div class="col-a">
        <div class="stats">
          <div v-for="c in cards" :key="c.label" class="card" :class="`card--${c.tone}`">
            <div class="stat__value">{{ c.value }}</div>
            <div class="stat__label">{{ c.label }}</div>
          </div>
        </div>

        <div v-if="emptyHint" class="banner">
          <UIcon name="i-ph-info" />
          <span>今日还没开始学习，学完一轮就有数据了。</span>
        </div>

        <section class="card card--tint stats-future">
          <img class="ill ill--stats" src="/assets/generated/calendar@2x.webp" alt="" />
          <div class="stack stack--sm center">
            <b>统计扩展位</b>
            <p class="meta">周视图、曲线、题型正确率以后再加，这里先留位置。</p>
          </div>
        </section>
      </div>

      <div class="col-b">
        <button class="card card--row" type="button" @click="router.push({ name: 'vocab' })">
          <span class="tileicon tileicon--sky"><UIcon name="i-ph-book-open" /></span>
          <span class="grow">
            <span class="entry__name">词汇表</span>
            <span class="entry__sub">{{ app.packMeta.value?.wordCount ?? 0 }} 词</span>
          </span>
          <UIcon name="i-ph-caret-right" />
        </button>

        <section v-if="pet?.enabled" class="card card--row pet-card" aria-label="宠物状态">
          <img class="pet__img" src="/assets/generated/lumi-idle@2x.webp" alt="宠物 Lumi" />
          <span class="grow">
            <span class="entry__name">Lumi 的状态</span>
            <span class="entry__sub">
              能量 {{ Math.round(pet.state.energy) }} · 星星 {{ pet.state.totalStars }} · 连签
              {{ pet.state.dayStreak }} 天
            </span>
            <div class="progress">
              <div class="progress__fill" :style="{ '--p': Math.round(pet.state.energy) + '%' }" />
            </div>
          </span>
        </section>

        <p class="meta">统计只算正常学习与复习，刷题和浏览不计入。数据都在本机，不上传。</p>
      </div>
    </div>
  </section>
</template>
