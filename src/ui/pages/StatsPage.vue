<script setup lang="ts">
/**
 * 统计（MVP-1 最小版，spec 12 §4.15 / 契约 §9.0）
 * - 今日：新学 / 复习 / 正确率
 * - 连签天数
 * - 口径注意：只算 reviews 表，drill/browse 不计入；
 *   accuracy === null 显示「—」，不显示 0%
 */
import { computed, onMounted, ref } from 'vue'
import AppHero from '@/ui/components/AppHero.vue'
import AppBar from '@/ui/components/AppBar.vue'
import AppStateView from '@/ui/components/AppStateView.vue'
import { useApp } from '@/ui/composables/useApp'
import { getMinimalStats, type MinimalStats } from '@/services/stats'
import { getPetView, type PetView } from '@/services/pet/read'

const app = useApp()

const loading = ref(true)
const error = ref('')
const stats = ref<MinimalStats>()
const pet = ref<PetView>()

const cards = computed(() => {
  const t = stats.value?.today
  if (!t) return []
  return [
    { label: '今日新学', value: String(t.newLearned), tone: 'mint' },
    { label: '今日复习', value: String(t.reviewed), tone: 'sky' },
    {
      label: '正确率',
      value: t.accuracy === null ? '—' : `${Math.round(t.accuracy * 100)}%`,
      tone: 'amber',
    },
    { label: '连签', value: `${stats.value?.dayStreak ?? 0} 天`, tone: 'violet' },
  ]
})

const emptyHint = computed(() => {
  const t = stats.value?.today
  if (!t) return false
  return t.total === 0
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
  <div class="page">
    <AppHero image="stats" title="统计" :subtitle="stats?.today.dayKey ?? ''" compact />

    <AppStateView v-if="loading" state="loading" />
    <AppStateView v-else-if="error" state="error" :error-detail="error" @retry="load" />

    <div v-else class="body">
      <section class="grid">
        <div v-for="c in cards" :key="c.label" class="tile" :class="`tile--${c.tone}`">
          <span class="tile__value">{{ c.value }}</span>
          <span class="tile__label">{{ c.label }}</span>
        </div>
      </section>

      <section v-if="emptyHint" class="hint">
        <UIcon name="i-ph-info" />
        <span>今日还没开始学习，学完一轮就有数据了。</span>
      </section>

      <section v-if="pet?.enabled" class="pet-card">
        <span class="section-title">Lumi 的状态</span>
        <div class="pet-row">
          <span class="pet-kv">
            <span class="pet-k">能量</span>
            <span class="pet-v">{{ Math.round(pet.state.energy) }}</span>
          </span>
          <span class="pet-kv">
            <span class="pet-k">星星</span>
            <span class="pet-v">{{ pet.state.totalStars }}</span>
          </span>
          <span class="pet-kv">
            <span class="pet-k">连签</span>
            <span class="pet-v">{{ pet.state.dayStreak }} 天</span>
          </span>
        </div>
      </section>

      <p class="note">
        统计只算正常学习与复习，刷题和浏览不计入。数据都在本机，不上传。
      </p>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1 1 auto;
  padding: var(--space-4) var(--page-pad) var(--space-6);
  justify-content: center;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2);
}

.tile {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: var(--space-4) var(--space-3);
  border-radius: var(--radius-card);
  border: 1px solid var(--color-line);
  background: var(--color-surface);
}

.tile__value {
  font-size: var(--fs-num);
  font-weight: var(--fw-bold);
  line-height: 1.1;
  color: var(--color-text);
}

.tile__label {
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.tile--mint {
  background: var(--color-accent-mint-container);
  border-color: var(--color-accent-mint-border);
}

.tile--sky {
  background: var(--color-accent-sky-container);
  border-color: var(--color-accent-sky-border);
}

.tile--amber {
  background: var(--color-accent-amber-container);
  border-color: var(--color-accent-amber-border);
}

.tile--violet {
  background: var(--color-accent-violet-container);
  border-color: var(--color-accent-violet-border);
}

.hint {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius-row);
  background: var(--color-surface-muted);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
}

.pet-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.section-title {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.pet-row {
  display: flex;
  gap: var(--space-4);
  flex-wrap: wrap;
}

.pet-kv {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pet-k {
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.pet-v {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.note {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
  line-height: 1.6;
}
</style>
