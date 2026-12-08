<script setup lang="ts">
/**
 * 学习说明页（spec 12 §4.4「有 Part：Part 列表；无 Part：学习说明 + 开始学习」/ spec 02.2）
 *
 * 两个入口共用一页：
 * - 有 Part：从 Part 列表带 `?part=<partId>` 进入，说明后「开始学习」直接进会话
 * - 无 Part：从内容包详情进入，说明后「开始学习」进入第一关
 *
 * 为什么不把「开始」放在 Part 列表：spec 12 §5.1 首次打开流程是
 * 「第一个 Part → 学习说明 → 开始」，说明页是学习前的最后一步。
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppBar from '@/ui/components/AppBar.vue'
import { useApp } from '@/ui/composables/useApp'
import { firstGateRoute } from '@/ui/composables/useLearningSession'
import { getGateConfig } from '@/services/settings'
import type { PackMeta } from '@/services/content/read'

const app = useApp()
const route = useRoute()
const router = useRouter()

const packId = computed(() => String(route.params.packId ?? ''))
const partId = computed(() => (route.query.part ? String(route.query.part) : ''))

const meta = computed<PackMeta | undefined>(() => app.packMeta.value as PackMeta | undefined)

const partName = computed(() => {
  const p = meta.value?.parts.find((part) => part.partId === partId.value)
  return p?.name ?? '本部分'
})

const partWordCount = computed(() => {
  const p = meta.value?.parts.find((part) => part.partId === partId.value)
  return p?.wordCount ?? meta.value?.wordCount ?? 0
})

const starting = ref(false)
const error = ref('')

onMounted(async () => {
  await app.boot()
})

async function start(): Promise<void> {
  const db = app.db.value
  if (!db || starting.value) return
  starting.value = true
  error.value = ''
  try {
    const config = await getGateConfig(db, packId.value)
    const first = firstGateRoute(config)
    await router.push({
      name: first.route,
      params: { packId: packId.value },
      query: {
        kind: 'new',
        ...(partId.value ? { part: partId.value } : {}),
      },
    })
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
    starting.value = false
  }
}

function back(): void {
  // 有 Part 回 Part 列表；无 Part 回内容包详情
  if (partId.value) {
    void router.replace({ name: 'parts', params: { packId: packId.value } })
    return
  }
  void router.replace({ name: 'pack', params: { packId: packId.value } })
}
</script>

<template>
  <div class="page">
    <AppBar :back="true" title="学习说明" />

    <div class="page__body">
      <section class="card">
        <h1 class="card__title">
          {{ partId ? `即将学习 · ${partName}` : '即将开始学习' }}
        </h1>
        <p class="card__sub">{{ meta?.name ?? '当前词库' }} · {{ partWordCount }} 词</p>

        <ol class="steps">
          <li class="steps__item">
            <span class="steps__no">1</span>
            <span>先认出单词的意思（答错可以再选，直到答对或跳过）</span>
          </li>
          <li class="steps__item">
            <span class="steps__no">2</span>
            <span>看看词卡：音标、释义、例句和发音</span>
          </li>
          <li class="steps__item">
            <span class="steps__no">3</span>
            <span>跟着读一遍，可以录下来评分；不方便打分也能继续</span>
          </li>
          <li class="steps__item">
            <span class="steps__no">4</span>
            <span>自己拼一遍，拼错了可以重来</span>
          </li>
        </ol>

        <p class="card__note">中途离开会自动保存，下次可以接着学。</p>
      </section>

      <p v-if="error" class="error">{{ error }}</p>

      <div class="actions">
        <button class="btn btn--primary" type="button" :disabled="starting" @click="start">
          {{ starting ? '正在准备…' : '开始学习' }}
        </button>
        <button class="btn btn--ghost" type="button" @click="back">返回</button>
      </div>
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

.page__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1 1 auto;
  padding: var(--space-4) var(--page-pad);
}

.card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.card__title {
  margin: 0;
  font-size: var(--fs-title);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.card__sub {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.steps {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps__item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  font-size: var(--fs-body);
  line-height: 1.6;
  color: var(--color-text);
}

.steps__no {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--color-accent-mint-container);
  color: var(--color-text);
  font-size: var(--fs-meta);
  font-weight: var(--fw-bold);
}

.card__note {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.error {
  margin: 0;
  padding: var(--space-3);
  border-radius: var(--radius-row);
  background: var(--color-surface-muted);
  color: var(--color-text);
  font-size: var(--fs-meta);
}

.actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: auto;
  padding-top: var(--space-3);
}

.btn {
  min-height: var(--tap-min);
  padding: 0 var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--fs-body);
  font-weight: var(--fw-bold);
  cursor: pointer;
}

.btn--primary {
  border-color: transparent;
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.btn--ghost {
  background: transparent;
}

.btn:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
