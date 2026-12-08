<script setup lang="ts">
/**
 * Part 列表（spec 12 §4.5）
 * - Part 卡：名称、主题、完成状态、百分比
 * - 不显示总词数与预计时间（spec 14 §3.12）
 * - 不锁后续 Part，可进任意一个；已完成可重学
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppBar from '@/ui/components/AppBar.vue'
import AppStateView from '@/ui/components/AppStateView.vue'
import { useApp } from '@/ui/composables/useApp'
import { getPackDetail, type PackDetailView } from '@/services/content/catalog'

const route = useRoute()
const router = useRouter()
const app = useApp()

const packId = computed(() => String(route.params.packId ?? ''))
const loading = ref(true)
const error = ref('')
const detail = ref<PackDetailView>()

const packName = computed(() => detail.value?.pack.name ?? '')

async function load() {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    detail.value = await getPackDetail(db, packId.value)
    if (!detail.value) error.value = '这个内容包不在本机。'
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

function openPart(partId: string) {
  router.push({ name: 'guide', params: { packId: packId.value }, query: { part: partId } })
}

/** Part 主题：服务给的是内部标识（如 ket-core），转成用户能看的中文 */
function partTheme(p: { theme?: string }): string {
  const t = p.theme
  if (!t) return '核心词'
  if (t.includes('core')) return '核心词'
  if (t.includes('phrase')) return '短语'
  if (t.includes('academic')) return '学术词'
  if (t.includes('topic')) return '主题词'
  return '词汇'
}

onMounted(load)
</script>

<template>
  <div class="page">
    <AppBar back title="Part 列表" :subtitle="packName" />

    <AppStateView v-if="loading" state="loading" />
    <AppStateView v-else-if="error" state="error" :error-detail="error" @retry="load" />

    <div v-else-if="detail" class="body">
      <section class="notice">
        <UIcon name="i-ph-info" />
        <span>不锁后续 Part，可以先学任意一个；已完成的 Part 也能重学。</span>
      </section>

      <div class="parts">
        <button
          v-for="p in detail.parts"
          :key="p.partId"
          class="part"
          :class="{ 'is-current': !p.done && p.seen > 0 }"
          type="button"
          @click="openPart(p.partId)"
        >
          <span class="part__text">
            <span class="part__name">{{ p.name }}</span>
            <span class="part__sub">{{ partTheme(p) }}</span>
          </span>
          <span class="part__right">
            <span class="part__pct">{{ Math.round(p.ratio * 100) }}%</span>
            <span v-if="p.done" class="chip chip--mint">已完成 · 可重学</span>
            <span v-else-if="p.seen > 0" class="chip chip--mint">进行中</span>
            <span v-else class="chip">未开始</span>
          </span>
        </button>
      </div>

      <p class="total">共 {{ detail.parts.length }} 个 Part</p>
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

.notice {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius-row);
  background: var(--color-accent-mint-container);
  color: var(--color-text-muted);
  font-size: var(--fs-meta);
  line-height: 1.5;
}

.parts {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.part {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-4) var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  text-align: left;
  cursor: pointer;
}

.part.is-current {
  border-color: var(--color-primary);
  box-shadow: inset 0 0 0 1px var(--color-primary);
}

.part__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.part__name {
  font-size: var(--fs-h3);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.part__sub {
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.part__right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex: 0 0 auto;
}

.part__pct {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-primary);
}

.chip {
  padding: 2px var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  color: var(--color-text-muted);
  white-space: nowrap;
}

.chip--mint {
  background: var(--color-accent-mint-container);
  color: var(--color-primary);
}

.total {
  margin: 0;
  text-align: center;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}
</style>
