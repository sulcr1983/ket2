<script setup lang="ts">
/**
 * 首页（spec 12 §4.1 + D-088/D-089/D-090）
 * - 品牌栏：logo + 品牌名 + slogan + 我的入口
 * - 背单词主行动卡（深色实底 + 进度 + 继续上次）
 * - 真题/读课文/口语：锁定态（可见不可点，D-087）
 * - 词库区：商店 / 词汇表 / 错题本
 * - 宠物陪伴区：小尺寸、不遮挡主卡
 * - 不设"今日任务卡"，不做跨模块任务聚合（D-090）
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppStateView from '@/ui/components/AppStateView.vue'
import { useApp } from '@/ui/composables/useApp'
import { getPetView, type PetView } from '@/services/pet/read'
import { evaluateResume, type ResumeEvaluation } from '@/services/learning/resume'
import { remainingNewQuota } from '@/services/learning/queue'
import { getLearningSettings } from '@/services/settings'

const router = useRouter()
const app = useApp()
const { current, packMeta, packDetail, ready, hasPack } = app

const pet = ref<PetView>()
const resume = ref<ResumeEvaluation>()
const remaining = ref<number>()

/** 锁定的三个模块（spec 12 §3.1：只做锁定态，不设可点空页） */
const LOCKED = [
  { key: 'exam', label: '真题', icon: 'exam' },
  { key: 'read', label: '读课文', icon: 'reading' },
  { key: 'speak', label: '口语', icon: 'speaking' },
]

const overallPct = computed(() => {
  const ratio = packDetail.value?.overall.ratio
  return typeof ratio === 'number' ? Math.round(ratio * 100) : 0
})

const metaLine = computed(() => {
  const m = packMeta.value
  if (!m) return ''
  const parts = m.partCount > 0 ? ` · ${m.partCount} 个 Part` : ''
  return `${m.wordCount} 词${parts}`
})

onMounted(async () => {
  await app.boot()
  const db = app.db.value
  if (!db || !current.value) return

  const [petView, settings, resumeEval] = await Promise.all([
    getPetView(db),
    getLearningSettings(db),
    evaluateResume(db),
  ])
  pet.value = petView
  remaining.value = await remainingNewQuota(db, current.value.packId, settings.wordPerDay)
  resume.value = resumeEval
})

function goLearning() {
  const packId = current.value?.packId
  if (!packId) return
  router.push({
    name: packMeta.value?.partCount ? 'parts' : 'guide',
    params: { packId },
  })
}
</script>

<template>
  <div class="page">
    <header class="brand">
      <img class="brand__logo" src="/assets/generated/logo@2x.webp" alt="" />
      <span class="brand__text">
        <span class="brand__name">小S英语</span>
        <span class="brand__slogan">我家的私人英语教练</span>
      </span>
      <UButton
        class="brand__me"
        color="primary"
        variant="ghost"
        square
        aria-label="我的"
        icon="i-ph-gear-six"
        @click="router.push({ name: 'me' })"
      />
    </header>

    <div class="home">
      <!-- 首次启动要装内容包（实测约 11s），必须给出进度反馈，不能干等 -->
      <div v-if="!ready" class="boot" role="status" aria-live="polite">
        <img class="boot__art" src="/assets/generated/emptyshelf@2x.webp" alt="" />
        <p class="boot__title">正在准备学习内容</p>
        <p class="boot__text">首次打开要装一次词库，之后就不用再等了。</p>
        <div class="boot__bar"><span class="boot__fill" /></div>
      </div>

      <AppStateView
        v-else-if="!hasPack"
        state="empty"
        empty-title="还没有内容包"
        empty-text="装一个词库就可以开始。"
        empty-action="去词库商店"
        @empty-action="router.push({ name: 'packs' })"
      />

      <template v-else>
        <div class="main-card">
          <span class="main-card__head">
            <img class="main-card__art" src="/assets/generated/flashcards@2x.webp" alt="" />
            <span class="main-card__titles">
              <span class="main-card__name">背单词</span>
              <span class="main-card__sub">{{ current?.meta.name }}</span>
            </span>
          </span>

          <span class="main-card__meta">{{ metaLine }}</span>

          <span class="main-card__progress">
            <span class="main-card__bar">
              <span class="main-card__fill" :style="{ width: overallPct + '%' }" />
            </span>
            <span class="main-card__pct">{{ overallPct }}%</span>
          </span>

          <UButton
            class="main-card__cta"
            color="primary"
            variant="solid"
            size="md"
            :label="resume?.status === 'ok' ? '继续上次' : '开始学习'"
            trailing-icon="i-ph-arrow-right"
            @click="goLearning"
          />
          <span v-if="typeof remaining === 'number'" class="main-card__quota">
            今日还剩 {{ remaining }} 个新词
          </span>
        </div>

        <section class="locked" aria-label="即将开放的模块">
          <div v-for="item in LOCKED" :key="item.key" class="locked__item">
            <img class="locked__art" :src="`/assets/generated/${item.icon}@2x.webp`" alt="" />
            <span class="locked__label">{{ item.label }}</span>
            <span class="locked__hint">
              <UIcon name="i-ph-lock-simple" />
              即将开放
            </span>
          </div>
        </section>

        <section class="entries" aria-label="词库">
          <button class="entry" type="button" @click="router.push({ name: 'packs' })">
            <img class="entry__art" src="/assets/generated/pack@2x.webp" alt="" />
            <span class="entry__text">
              <span class="entry__name">词库商店</span>
              <span class="entry__sub">换一个词库学</span>
            </span>
            <UIcon class="entry__arrow" name="i-ph-caret-right" />
          </button>
          <button class="entry" type="button" @click="router.push({ name: 'vocab' })">
            <img class="entry__art" src="/assets/generated/vocab@2x.webp" alt="" />
            <span class="entry__text">
              <span class="entry__name">词汇表</span>
              <span class="entry__sub">{{ metaLine }}</span>
            </span>
            <UIcon class="entry__arrow" name="i-ph-caret-right" />
          </button>
          <button class="entry" type="button" @click="router.push({ name: 'wrongbook' })">
            <img class="entry__art" src="/assets/generated/wrongbook@2x.webp" alt="" />
            <span class="entry__text">
              <span class="entry__name">错题本</span>
              <span class="entry__sub">把错的捡回来</span>
            </span>
            <UIcon class="entry__arrow" name="i-ph-caret-right" />
          </button>
        </section>

        <section v-if="pet?.enabled" class="pet" aria-label="宠物">
          <img class="pet__art" src="/assets/generated/lumi-idle@2x.webp" alt="" />
          <span class="pet__text">
            <span class="pet__name">{{ pet.state.name || 'Lumi' }} 陪着你</span>
            <span class="pet__stats">
              能量 {{ Math.round(pet.state.energy) }} · 星星 {{ pet.state.totalStars }} · 连签 {{ pet.state.dayStreak }} 天
            </span>
          </span>
        </section>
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

/* ---------- 品牌栏 ---------- */
.brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: calc(var(--space-3) + env(safe-area-inset-top, 0px)) var(--page-pad) var(--space-3);
  background: var(--color-primary);
}

.brand__logo {
  width: var(--icon-btn);
  height: var(--icon-btn);
  border-radius: var(--radius-ctl);
  object-fit: contain;
  flex: 0 0 auto;
}

.brand__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.brand__name {
  font-size: var(--fs-h3);
  font-weight: var(--fw-bold);
  color: var(--color-on-primary);
  line-height: 1.2;
}

.brand__slogan {
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  color: var(--color-on-dark-base);
}

.brand__me {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--icon-btn);
  height: var(--icon-btn);
  border: 0;
  border-radius: var(--radius-ctl);
  background: var(--color-on-dark-faint);
  color: var(--color-on-primary);
  font-size: var(--icon-md);
  cursor: pointer;
  flex: 0 0 auto;
}

/* ---------- 内容 ---------- */
.home {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1 1 auto;
  padding: var(--space-4) var(--page-pad) var(--space-6);
}

/* 首次启动引导（安装内容包，实测约 11s） */
.boot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  flex: 1 1 auto;
  padding: var(--space-6) 0;
  text-align: center;
}

.boot__art {
  width: var(--ill-empty);
  height: var(--ill-empty);
  object-fit: contain;
}

.boot__title {
  margin: 0;
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.boot__text {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.boot__bar {
  width: 160px;
  height: 6px;
  margin-top: var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  overflow: hidden;
}

/* 不确定进度：来回跑的条，比假百分比诚实 */
.boot__fill {
  display: block;
  width: 40%;
  height: 100%;
  border-radius: var(--radius-pill);
  background: var(--color-primary);
  animation: boot-slide 1.2s var(--ease-out) infinite;
}

@keyframes boot-slide {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(350%);
  }
}

.main-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: 100%;
  padding: var(--space-4);
  border: 0;
  border-radius: var(--radius-card);
  background: linear-gradient(150deg, var(--color-primary) 0%, var(--color-primary-deep) 100%);
  box-shadow: var(--shadow-float);
  color: var(--color-on-primary);
  text-align: left;
}

.main-card__head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.main-card__art {
  width: var(--ill-mini);
  height: var(--ill-mini);
  object-fit: contain;
  flex: 0 0 auto;
}

.main-card__titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.main-card__name {
  font-size: var(--fs-h2);
  font-weight: var(--fw-bold);
  line-height: 1.2;
}

.main-card__sub {
  font-size: var(--fs-meta);
  color: var(--color-on-dark-base);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.main-card__meta {
  font-size: var(--fs-meta);
  color: var(--color-on-dark-base);
}

.main-card__progress {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.main-card__bar {
  flex: 1;
  height: 8px;
  border-radius: var(--radius-pill);
  background: var(--color-on-dark-faint);
  overflow: hidden;
}

.main-card__fill {
  display: block;
  height: 100%;
  border-radius: var(--radius-pill);
  background: var(--color-on-dark-highlight);
  /* 0% 时也给一条可见的起点，否则用户不知道有进度条 */
  min-width: 6px;
}

.main-card__pct {
  font-size: var(--fs-meta);
  font-weight: var(--fw-bold);
  color: var(--color-on-dark-strong);
}

/* 深色卡上的高亮 CTA：UButton 自身的 color 变体只有 7 种，
   没有"深底高亮"这个语义，因此用令牌覆盖背景/文字，
   仍不写死任何色值（全部引用 tokens.css）。 */
.main-card__cta {
  align-self: flex-start;
  margin-top: var(--space-1);
  border-radius: var(--radius-pill);
  background: var(--color-on-dark-highlight);
  color: var(--color-on-dark-highlight-text);
}

.main-card__cta:hover {
  background: var(--c-mint-200);
}

.main-card__quota {
  font-size: var(--fs-meta);
  color: var(--color-on-dark-base);
}

/* 锁定模块 */
.locked {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-2);
}

.locked__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: var(--space-3) var(--space-2);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.locked__art {
  width: var(--icon-btn);
  height: var(--icon-btn);
  object-fit: contain;
  opacity: 0.5;
}

.locked__label {
  font-size: var(--fs-body);
  font-weight: var(--fw-semibold);
  color: var(--color-text-muted);
}

.locked__hint {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

/* 词库入口 */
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

/* 宠物 */
.pet {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-card);
  background: var(--color-accent-mint-container);
}

.pet__art {
  width: var(--ill-card);
  height: var(--ill-card);
  object-fit: contain;
  flex: 0 0 auto;
}

.pet__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.pet__name {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.pet__stats {
  font-size: var(--fs-meta);
  color: var(--color-text-muted);
}
</style>
