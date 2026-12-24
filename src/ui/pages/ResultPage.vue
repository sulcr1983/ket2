<script setup lang="ts">
/**
 * 结果页（原型 jade-v3.html `data-screen="result"` / spec 12 §4.11 / spec 14 §4.2 / 契约 §5.3 §9.2 §11.3）
 *
 * 结构与类名**直接采用原型**（screen / lightbar / content--split / col-a / col-b /
 * card--center / ill--result / stars / result-stats / weak-row / checkbox / chip），
 * 页面不写任何 scoped 样式、不写死色值/字号/间距（spec 14 §8.2）。
 *
 * 数据来源：四关收尾时 `useLearningSession.finish()` 产出的 `SessionOutcome`。
 * 结算：仅 new|review 调 settleSession；drill/browse 不结算、不弹奖励。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useLastOutcome, setLastReward, type SessionOutcome } from '@/ui/composables/useLearningSession'
import { settleSession } from '@/services/pet/settle'
import { getEntry } from '@/services/content/read'
import { resultNextHint } from '@/ui/composables/resultNextHint'
import { userText } from '@/ui/composables/errorText'

const app = useApp()
const router = useRouter()
const last = useLastOutcome()

const outcome = ref<SessionOutcome>()
const loading = ref(true)
const error = ref('')

/** 结算结果（drill/browse 为 undefined） */
const settle = ref<Awaited<ReturnType<typeof settleSession>>>()
/** 薄弱词（eid → 词形；取不到就只显示薄弱度） */
const weakWords = ref<Array<{ eid: string; score: number; word?: string }>>([])
/** 可取消部分：默认全选（spec 12 §4.11「专项复习薄弱词（可取消部分）」） */
const selected = ref<Set<string>>(new Set())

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
      settle.value = await settleSession(db, {
        kind: raw.kind,
        summary: {
          completed: raw.summary.completed,
          accuracy: raw.summary.accuracy,
          durationMs: raw.summary.durationMs,
        },
        opId: `op_${app.deviceId.value}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        deviceId: app.deviceId.value,
      })
    }

    weakWords.value = await Promise.all(
      raw.summary.weakWords.map(async (w) => {
        if (!db) return { ...w }
        const entry = await getEntry(db, w.eid).catch(() => undefined)
        return entry?.w ? { ...w, word: entry.w } : { ...w }
      }),
    )
    selected.value = new Set(weakWords.value.map((w) => w.eid))
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
})

const stars = computed(() => Math.max(0, Math.min(3, settle.value?.stars ?? 0)))
const isNewKind = computed(() => outcome.value?.kind === 'new')
const isReviewKind = computed(() => outcome.value?.kind === 'review')
const wrongAnswerCount = computed(() =>
  Math.max(0, (outcome.value?.summary.completed ?? 0) - (outcome.value?.summary.correct ?? 0)),
)
/** 宠物关闭时仍显示结算结果（不写 pet；spec 01 §8.4）。 */
const hasReward = computed(
  () => settle.value?.settled === true || settle.value?.reason === 'disabled',
)

const accuracyText = computed(() => {
  const s = outcome.value?.summary
  if (!s || s.completed === 0) return '—'
  return `${Math.round(s.accuracy * 100)}%`
})

/** 真实用时：不足 60 秒显示秒，否则「分:秒」 */
const durationText = computed(() => {
  const ms = outcome.value?.summary.durationMs ?? 0
  const totalSec = Math.max(0, Math.round(ms / 1000))
  if (totalSec < 60) return `${totalSec} 秒`
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${String(s).padStart(2, '0')}`
})

const titleText = computed(() => {
  const n = outcome.value?.summary.completed ?? 0
  return isNewKind.value ? `今天这 ${n} 个词走完啦` : `这次复习了 ${n} 个词`
})

const subText = computed(() =>
  resultNextHint({
    weakCount: weakWords.value.length,
    // 只有结算成功（或宠物关闭但结算结果可用）才渲染「查看收获」按钮，提示必须与按钮一致
    settled: hasReward.value,
  }),
)

const selectedCount = computed(() => selected.value.size)

function toggle(eid: string): void {
  const next = new Set(selected.value)
  if (next.has(eid)) next.delete(eid)
  else next.add(eid)
  selected.value = next
}

function goReward(): void {
  const s = settle.value
  const o = outcome.value
  if (!s || !hasReward.value || !o) return
  setLastReward({
    kind: o.kind,
    stars: s.stars,
    energyDelta: s.energyDelta,
    dayStreak: s.dayStreak ?? 0,
    accuracy: o.summary.accuracy,
    completed: o.summary.completed,
    skipped: o.summary.skipped,
    durationMs: o.summary.durationMs,
    partCompleted: Boolean(o.partCompleted),
    packId: o.packId,
    ...(o.partId ? { partId: o.partId } : {}),
  })
  router.replace({ name: 'reward' })
}

function drillAll(): void {
  const o = outcome.value
  if (!o) return
  router.replace({
    name: 'quiz',
    params: { packId: o.packId },
    query: { kind: 'drill', eids: o.eids.join(',') },
  })
}

function drillWeak(): void {
  const o = outcome.value
  if (!o || selectedCount.value === 0) return
  router.replace({
    name: 'quiz',
    params: { packId: o.packId },
    query: { kind: 'drill', eids: [...selected.value].join(',') },
  })
}

function drillReviewWrong(): void {
  const o = outcome.value
  if (!o || weakWords.value.length === 0) return
  router.replace({
    name: 'quiz',
    params: { packId: o.packId },
    query: { kind: 'drill', eids: weakWords.value.map((word) => word.eid).join(',') },
  })
}

function backToPack(): void {
  const o = outcome.value
  if (!o) {
    router.replace({ name: 'words' })
    return
  }
  router.replace({ name: 'pack', params: { packId: o.packId } })
}

function backToWords(): void {
  router.replace({ name: 'words' })
}
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="backToWords">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">本轮完成</div>
      </div>
    </div>

    <div class="content content--split content--vcenter content--col-b-plain content--col-b">
      <div v-if="loading" class="col-a">
        <section class="card card--center">
          <p class="muted">正在汇总…</p>
        </section>
      </div>

      <div v-else-if="error" class="col-a">
        <section class="card card--center" role="alert">
          <h2 class="card__title">结果暂时打不开</h2>
          <p class="muted">{{ error }}</p>
          <button class="btn btn--primary btn--block" type="button" @click="backToWords">
            回到背单词
          </button>
        </section>
      </div>

      <div v-else-if="!outcome" class="col-a">
        <section class="card card--center">
          <!-- 空态必须有插画（D-125 / spec 14 §9）：与错题本、背单词空态同用 emptyshelf 档 -->
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <h2 class="card__title">没有找到本次结果</h2>
          <p class="muted">结果只在学习结束时显示，关闭后不提供重看入口。</p>
          <button class="btn btn--primary btn--block" type="button" @click="backToWords">
            回到背单词
          </button>
        </section>
      </div>

      <template v-else>
        <div class="col-a">
          <section class="card card--center">
            <img class="ill ill--result" src="/assets/generated/medal@2x.webp" alt="" width="128" height="128" loading="lazy" decoding="async" />
            <div v-if="stars > 0" class="stars" aria-hidden="true">
              <UIcon v-for="n in stars" :key="n" name="i-ph-star-fill" />
            </div>
            <h2 class="card__title">
              <span class="result-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="result-check__t" d="M5 13 L10 18 L20 6" /></svg></span>
              {{ titleText }}
            </h2>
            <p class="muted">{{ subText }}</p>

            <div class="result-stats">
              <div class="stat stat--mint">
                <div class="stat__value">{{ outcome.summary.completed }}</div>
                <div class="stat__label">完成</div>
              </div>
              <template v-if="isReviewKind">
                <div class="stat stat--sky">
                  <div class="stat__value">{{ outcome.summary.correct }}</div>
                  <div class="stat__label">答对</div>
                </div>
                <div class="stat stat--amber">
                  <div class="stat__value">{{ wrongAnswerCount }}</div>
                  <div class="stat__label">答错</div>
                </div>
                <div class="stat stat--violet">
                  <div class="stat__value">{{ durationText }}</div>
                  <div class="stat__label">用时</div>
                </div>
              </template>
              <template v-else>
                <div class="stat stat--sky">
                  <div class="stat__value">{{ accuracyText }}</div>
                  <div class="stat__label">正确率</div>
                </div>
                <div class="stat stat--amber">
                  <div class="stat__value">{{ outcome.summary.skipped }}</div>
                  <div class="stat__label">跳过</div>
                </div>
                <div class="stat stat--violet">
                  <div class="stat__value">{{ durationText }}</div>
                  <div class="stat__label">用时</div>
                </div>
              </template>
            </div>
          </section>
        </div>

        <div class="col-b">
          <template v-if="isNewKind && weakWords.length > 0">
            <p class="section-title">本次薄弱词</p>
            <p class="meta">
              薄弱度越高越需要再练；跳过的词不进这里，它们在错题本。
            </p>
            <section class="card list">
              <div v-for="w in weakWords" :key="w.eid" class="weak-row">
                <button
                  class="checkbox"
                  :class="{ 'is-on': selected.has(w.eid) }"
                  type="button"
                  :aria-label="`选择 ${w.word ?? w.eid}`"
                  @click="toggle(w.eid)"
                />
                <span class="grow">
                  <b>{{ w.word ?? w.eid }}</b>
                  <span class="list__sub">薄弱度 {{ w.score }}</span>
                </span>
                <span class="chip chip--amber">再练一次</span>
              </div>
            </section>
          </template>

          <button
            v-if="hasReward"
            class="btn btn--primary btn--block"
            type="button"
            @click="goReward"
          >
            查看收获
          </button>
          <button
            v-if="isReviewKind && weakWords.length > 0"
            class="btn btn--secondary btn--block"
            type="button"
            @click="drillReviewWrong"
          >
            重练答错词（{{ weakWords.length }}）
          </button>
          <button
            v-if="!isReviewKind"
            class="btn btn--secondary btn--block"
            type="button"
            @click="drillAll"
          >
            重新练习本次全部单词
          </button>
          <button
            v-if="isNewKind && selectedCount > 0"
            class="btn btn--secondary btn--block"
            type="button"
            @click="drillWeak"
          >
            专项复习薄弱词（{{ selectedCount }}）
          </button>
          <button class="btn btn--ghost btn--block" type="button" @click="backToPack">
            返回内容包
          </button>
        </div>
      </template>
    </div>
  </section>
</template>
