<script setup lang="ts">
/**
 * 背单词模块首页（spec 12 §4.2 / 契约 §11.1）
 * - 主卡片：学习新词（今日剩余额度 / Part 进度）
 * - 次卡片：复习（到期数量）
 * - 词库列表入口 + 词汇表 / 错题本
 * - 右上：背词设置入口（D-089）
 * - 无新词额度时主卡显示"今日新词已完成"，仍可复习
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppHero from '@/ui/components/AppHero.vue'
import AppBar from '@/ui/components/AppBar.vue'
import AppStateView from '@/ui/components/AppStateView.vue'
import { useApp } from '@/ui/composables/useApp'
import { remainingNewQuota } from '@/services/learning/queue'
import { evaluateResume, type ResumeEvaluation } from '@/services/learning/resume'
import { getLearningSettings } from '@/services/settings'

const router = useRouter()
const app = useApp()
const { current, packMeta, packDetail } = app

const loading = ref(true)
const error = ref('')
const remaining = ref<number | null>(null)
const quotaPerDay = ref<number>(0)
const resume = ref<ResumeEvaluation>()
/** 复习到期数：契约里的 review 队列测试用 —— 单列一个轻量入口，没有接口时留空 */
const reviewDue = ref<number | null>(null)

const metaLine = computed(() => {
  const m = packMeta.value
  if (!m) return ''
  return `${m.wordCount} 词${m.partCount ? ` · ${m.partCount} 个 Part` : ''}`
})

const overallPct = computed(() => {
  const r = packDetail.value?.overall.ratio
  return typeof r === 'number' ? Math.round(r * 100) : 0
})

const quotaText = computed(() => {
  if (remaining.value === null) return '额度未知'
  if (remaining.value <= 0) return '今日新词已完成'
  return `今日还剩 ${remaining.value} 个新词`
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db || !current.value) {
      loading.value = false
      return
    }
    const settings = await getLearningSettings(db)
    quotaPerDay.value = settings.wordPerDay
    remaining.value = await remainingNewQuota(db, current.value.packId, settings.wordPerDay)
    resume.value = await evaluateResume(db)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

function startNew() {
  const packId = current.value?.packId
  if (!packId) return
  router.push({ name: packMeta.value?.partCount ? 'parts' : 'guide', params: { packId } })
}

function continueLast() {
  const rec = resume.value?.session
  const packId = rec?.packId ?? current.value?.packId
  if (!packId) return
  // 必须带回 kind/part，否则会话会被按 new + 无 Part 重建，续练点与队列对不上
  const kind = rec?.kind === 'review' || rec?.kind === 'drill' ? rec.kind : 'new'
  router.push({
    name: 'quiz',
    params: { packId },
    query: {
      kind,
      ...(rec?.partId ? { part: rec.partId } : {}),
    },
  })
}

onMounted(load)
</script>

<template>
  <div class="page">
    <AppHero image="words" title="背单词" :subtitle="current?.meta.name ?? ''" compact>
      <template #actions>
        <UButton
          color="neutral"
          variant="ghost"
          square
          aria-label="背词设置"
          icon="i-ph-sliders-horizontal"
          class="hero-action"
          @click="router.push({ name: 'me' })"
        />
      </template>
    </AppHero>

    <AppStateView v-if="loading" state="loading" />
    <AppStateView v-else-if="error" state="error" :error-detail="error" @retry="load" />
    <AppStateView
      v-else-if="!current"
      state="empty"
      empty-title="还没有内容包"
      empty-text="先去词库商店装一个词库。"
      empty-action="去词库商店"
      @empty-action="router.push({ name: 'packs' })"
    />

    <div v-else class="body">
      <!-- 主卡：学习新词 -->
      <button class="card card--main" type="button" @click="startNew">
        <span class="card__head">
          <span class="card__titles">
            <span class="card__name">
              {{ remaining !== null && remaining <= 0 ? '今日新词已完成' : '学习新词' }}
            </span>
            <span class="card__sub">{{ metaLine }}</span>
          </span>
          <span class="card__pct">{{ overallPct }}%</span>
        </span>
        <span class="bar"><span class="bar__fill" :style="{ width: overallPct + '%' }" /></span>
        <span class="card__foot">
          <span class="card__quota">{{ quotaText }}</span>
          <span class="card__cta">去学习</span>
          <UIcon class="card__cta-icon" name="i-ph-arrow-right" />
        </span>
      </button>

      <!-- 次卡：复习 -->
      <button class="card card--ghost" type="button" @click="startNew">
        <span class="card__titles">
          <span class="card__name">复习</span>
          <span class="card__sub">
            {{ reviewDue === null ? '到期数量稍后可见' : reviewDue > 0 ? `还有 ${reviewDue} 个到期` : '暂时没有到期的词' }}
          </span>
        </span>
        <UIcon class="card__arrow" name="i-ph-caret-right" />
      </button>

      <!-- 继续上次（仅当有可续练会话） -->
      <button v-if="resume?.status === 'ok'" class="resume" type="button" @click="continueLast">
        <UIcon name="i-ph-play-circle" />
        <span class="resume__text">继续上次学到一半的进度</span>
        <UIcon name="i-ph-caret-right" />
      </button>

      <!-- 入口组 -->
      <section class="entries">
        <button class="entry" type="button" @click="router.push({ name: 'packs' })">
          <img class="entry__art" src="/assets/generated/pack-64@2x.webp" alt="" />
          <span class="entry__text">
            <span class="entry__name">全部词库</span>
            <span class="entry__sub">换一个词库学</span>
          </span>
          <UIcon class="entry__arrow" name="i-ph-caret-right" />
        </button>
        <button class="entry" type="button" @click="router.push({ name: 'vocab' })">
          <img class="entry__art" src="/assets/generated/vocab-64@2x.webp" alt="" />
          <span class="entry__text">
            <span class="entry__name">词汇表</span>
            <span class="entry__sub">{{ metaLine }}</span>
          </span>
          <UIcon class="entry__arrow" name="i-ph-caret-right" />
        </button>
        <button class="entry" type="button" @click="router.push({ name: 'wrongbook' })">
          <img class="entry__art" src="/assets/generated/wrongbook-64@2x.webp" alt="" />
          <span class="entry__text">
            <span class="entry__name">错题本</span>
            <span class="entry__sub">把错的捡回来</span>
          </span>
          <UIcon class="entry__arrow" name="i-ph-caret-right" />
        </button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.hero-action {
  color: var(--color-on-primary);
  flex: 0 0 auto;
}

.page {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.iconbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--icon-btn);
  height: var(--icon-btn);
  border: 0;
  border-radius: var(--radius-ctl);
  background: transparent;
  color: var(--color-text-muted);
  font-size: var(--icon-md);
  cursor: pointer;
}

.body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1 1 auto;
  padding: var(--space-4) var(--page-pad) var(--space-6);
  /* 内容不足一屏时整体居中，避免"顶部一坨 + 底部大空"（S5 同款问题） */
  justify-content: center;
}

.card {
  display: flex;
  width: 100%;
  flex: 0 0 auto;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  text-align: left;
  cursor: pointer;
}

/* 主卡 */
.card--main {
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 0;
  background: linear-gradient(150deg, var(--color-primary) 0%, var(--color-primary-deep) 100%);
  box-shadow: var(--shadow-float);
  color: var(--color-on-primary);
}

.card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}

.card__titles {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.card--main .card__name {
  font-size: var(--fs-h2);
  font-weight: var(--fw-bold);
  color: var(--color-on-primary);
}

.card--main .card__sub {
  font-size: var(--fs-meta);
  color: var(--color-on-dark-base);
}

.card__pct {
  font-size: var(--fs-h2);
  font-weight: var(--fw-bold);
  color: var(--color-on-dark-highlight);
  flex: 0 0 auto;
}

.bar {
  height: 8px;
  border-radius: var(--radius-pill);
  background: var(--color-on-dark-faint);
  overflow: hidden;
}

.bar__fill {
  display: block;
  height: 100%;
  min-width: 6px;
  border-radius: var(--radius-pill);
  background: var(--color-on-dark-highlight);
}

.card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.card__quota {
  font-size: var(--fs-meta);
  color: var(--color-on-dark-base);
}

.card__cta {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-pill);
  background: var(--color-on-dark-highlight);
  color: var(--color-on-dark-highlight-text);
  font-size: var(--fs-body);
  font-weight: var(--fw-bold);
}

/* 次卡 */
.card--ghost {
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
}

.card--ghost .card__name {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.card--ghost .card__sub {
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.card__arrow {
  color: var(--color-text-subtle);
  font-size: var(--icon-sm);
  flex: 0 0 auto;
}

/* 续练 */
.resume {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  padding: var(--space-3);
  border: 1px solid var(--color-accent-mint-border);
  border-radius: var(--radius-card);
  background: var(--color-accent-mint-container);
  color: var(--color-primary);
  font-size: var(--fs-body);
  font-weight: var(--fw-semibold);
  cursor: pointer;
}

.resume__text {
  flex: 1;
  text-align: left;
}

/* 入口 */
.entries {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.entry {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  text-align: left;
  cursor: pointer;
}

.entry__art {
  width: var(--ill-card);
  height: var(--ill-card);
  object-fit: contain;
  flex: 0 0 auto;
}

.entry__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.entry__name {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.entry__sub {
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry__arrow {
  color: var(--color-text-subtle);
  font-size: var(--icon-sm);
  flex: 0 0 auto;
}
</style>
