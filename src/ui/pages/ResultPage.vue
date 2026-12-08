<script setup lang="ts">
/**
 * 结果页（spec 12 §4.11 / spec 14 §4.2 / 契约 §5.3 §9.2 §11.3）
 *
 * 数据来源：四关收尾时 `useLearningSession.finish()` 产出的 `SessionOutcome`，
 * 通过路由 `state` 传入（hash 路由下 query 只适合标量）。
 *
 * 职责边界（契约 §11.3）：
 * - 展示：完成数 / 正确率 / 跳过数 / 真实用时 / 薄弱词（跳过词不进薄弱词）
 * - 结算：仅 new|review 调 settleSession；drill/browse 不结算、不弹奖励
 * - 不自己算正确率（summary 已由 core/result 算好）
 *
 * 硬规则：跳过词不在薄弱词列表；用时用真实测量值；无数据时不假装有数据。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppBar from '@/ui/components/AppBar.vue'
import AppStateView from '@/ui/components/AppStateView.vue'
import { useApp } from '@/ui/composables/useApp'
import { useLastOutcome, setLastReward, type SessionOutcome } from '@/ui/composables/useLearningSession'
import { settleSession } from '@/services/pet/settle'
import { getEntry } from '@/services/content/read'

const app = useApp()
const router = useRouter()
const last = useLastOutcome()

const outcome = ref<SessionOutcome>()
const loading = ref(true)
const error = ref('')

/** 结算结果（drill/browse 为 undefined，不展示奖励入口） */
const settle = ref<Awaited<ReturnType<typeof settleSession>>>()
/** 薄弱词词形（eid → 单词），失败就只显示词数 */
const weakWords = ref<Array<{ eid: string; score: number; word?: string }>>([])

/** 会话结束由四关写入单例；刷新页面则单例丢失，显示显式空态而不是崩溃 */
onMounted(async () => {
  try {
    const raw: SessionOutcome | undefined = last.outcome.value
    if (!raw) {
      loading.value = false
      return
    }
    outcome.value = raw

    const db = app.db.value
    if (db && (raw.kind === 'new' || raw.kind === 'review')) {
      const deviceId = app.deviceId.value
      settle.value = await settleSession(db, {
        kind: raw.kind,
        summary: {
          completed: raw.summary.completed,
          accuracy: raw.summary.accuracy,
          durationMs: raw.summary.durationMs,
        },
        opId: `op_${deviceId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        deviceId,
      })
    }

    weakWords.value = await Promise.all(
      raw.summary.weakWords.map(async (w) => {
        if (!db) return { ...w }
        const entry = await getEntry(db, w.eid).catch(() => undefined)
        return entry?.w ? { ...w, word: entry.w } : { ...w }
      }),
    )
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
})

const isNewKind = computed(() => outcome.value?.kind === 'new')

const accuracyText = computed(() => {
  const s = outcome.value?.summary
  if (!s || s.completed === 0) return '—'
  return `${Math.round(s.accuracy * 100)}%`
})

/** 真实用时：不足 60 秒显示秒，否则「分秒」 */
const durationText = computed(() => {
  const ms = outcome.value?.summary.durationMs ?? 0
  const totalSec = Math.max(0, Math.round(ms / 1000))
  if (totalSec < 60) return `${totalSec} 秒`
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return s > 0 ? `${m} 分 ${s} 秒` : `${m} 分钟`
})

const canShowReward = computed(() => Boolean(settle.value?.settled))

function goReward(): void {
  const s = settle.value
  const o = outcome.value
  if (!s?.settled || !o) return
  // 奖励页只读展示，不再二次结算（契约 §9.2 幂等，但语义上应只结算一次）
  setLastReward({
    kind: o.kind,
    stars: s.stars,
    energyDelta: s.energyDelta,
    dayStreak: s.dayStreak ?? 0,
    accuracy: o.summary.accuracy,
    completed: o.summary.completed,
    partCompleted: Boolean(o.partCompleted),
    packId: o.packId,
    ...(o.partId ? { partId: o.partId } : {}),
  })
  router.replace({ name: 'reward' })
}

function backToWords(): void {
  router.replace({ name: 'words' })
}

/** 薄弱词专项重练（drill 不评 FSRS，契约 §11.3） */
function drillWeak(): void {
  const o = outcome.value
  if (!o || weakWords.value.length === 0) return
  router.replace({
    name: 'quiz',
    params: { packId: o.packId },
    query: { kind: 'drill', eids: weakWords.value.map((w) => w.eid).join(',') },
  })
}
</script>

<template>
  <div class="page">
    <AppBar :back="true" title="学习结果" />

    <div class="page__body">
      <AppStateView
        v-if="loading"
        tone="loading"
        title="正在汇总"
        text="马上就好"
      />

      <AppStateView
        v-else-if="error"
        tone="error"
        title="结果暂时打不开"
        :text="error"
        action-label="回到背单词"
        @action="backToWords"
      />

      <AppStateView
        v-else-if="!outcome"
        tone="empty"
        title="没有找到本次结果"
        text="结果只在学习结束时显示，关闭后不提供重看入口。"
        action-label="回到背单词"
        @action="backToWords"
      />

      <template v-else>
        <section class="card" aria-labelledby="result-title">
          <h1 id="result-title" class="card__title">本次学习完成</h1>
          <p class="card__sub">
            {{ isNewKind ? '新词学习' : outcome.kind === 'review' ? '复习' : '专项重练' }}
          </p>

          <div class="tiles">
            <div class="tile tile--mint">
              <span class="tile__value">{{ outcome.summary.completed }}</span>
              <span class="tile__label">完成</span>
            </div>
            <div class="tile tile--sky">
              <span class="tile__value">{{ accuracyText }}</span>
              <span class="tile__label">正确率</span>
            </div>
            <div class="tile tile--amber">
              <span class="tile__value">{{ outcome.summary.skipped }}</span>
              <span class="tile__label">跳过</span>
            </div>
            <div class="tile tile--violet">
              <span class="tile__value">{{ durationText }}</span>
              <span class="tile__label">用时</span>
            </div>
          </div>
        </section>

        <section v-if="isNewKind && weakWords.length > 0" class="card">
          <h2 class="card__heading">本次薄弱词</h2>
          <p class="card__note">跳过的单词不在这里，它们已加入错词本。</p>
          <ul class="weak">
            <li v-for="w in weakWords" :key="w.eid" class="weak__item">
              {{ w.word ?? w.eid }}
            </li>
          </ul>
        </section>

        <section v-if="isNewKind && weakWords.length > 0" class="card">
          <h2 class="card__heading">想再练一练？</h2>
          <button class="btn btn--ghost" type="button" @click="drillWeak">
            专项复习本次薄弱词（{{ weakWords.length }} 个）
          </button>
          <p class="card__note">专项复习不会改变复习计划。</p>
        </section>

        <div class="actions">
          <button
            v-if="canShowReward"
            class="btn btn--primary"
            type="button"
            @click="goReward"
          >
            领取奖励
          </button>
          <button class="btn" :class="canShowReward ? 'btn--ghost' : 'btn--primary'" type="button" @click="backToWords">
            回到背单词
          </button>
        </div>
      </template>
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
  gap: var(--space-2);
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

.card__heading {
  margin: 0;
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.card__note {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
  line-height: 1.6;
}

.tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.tile {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--space-3);
  border: 1px solid transparent;
  border-radius: var(--radius-row);
}

.tile__value {
  font-size: var(--fs-title);
  font-weight: var(--fw-bold);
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

.weak {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.weak__item {
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill);
  background: var(--color-accent-amber-container);
  color: var(--color-text);
  font-size: var(--fs-meta);
  font-weight: var(--fw-bold);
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

.btn:active {
  transform: scale(0.98);
}
</style>
