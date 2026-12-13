<script setup lang="ts">
/**
 * 首页（原型 jade-v3.html `data-screen="home"` / spec 12 §4.1 / D-088/D-089/D-090）
 *
 * 结构**直接采用原型**（hero--home / topbar--brand / content--split content--home /
 * card--primary mod-main / mods-locked / card list list--compact / card--row pet-card），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * - 品牌栏：logo + 品牌名 + slogan + 我的入口（D-088）
 * - 背单词主行动卡（深色实底 + 进度 + 继续上次）
 * - 真题/读课文/口语：锁定态（可见不可点，D-087）
 * - 词库区：商店 / 词汇表 / 错题本；宠物陪伴区（D-089）
 * - 不设"今日任务卡"，不做跨模块任务聚合（D-090）
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { getPetView, type PetView } from '@/services/pet/read'
import { evaluateResume, type ResumeEvaluation } from '@/services/learning/resume'
import { remainingNewQuota, buildReviewSessionPlan } from '@/services/learning/queue'
import { getLearningSettings } from '@/services/settings'
import { installPoolFromUrl, DEFAULT_POOL_MANIFEST } from '@/services/content/install'

const router = useRouter()
const app = useApp()
const { current, packMeta, packDetail, ready, hasPack, poolReady, pool } = app

const pet = ref<PetView>()
const resume = ref<ResumeEvaluation>()
const remaining = ref<number>()
/** V2 首页口径：今日新词 x/y + 复习到期数，让主卡信息完整 */
const wordPerDay = ref<number>()
const reviewDue = ref<number | null>(null)

/** 首次下载离线资源（用户点按钮才开始，避免一进来就静默拉 13MB） */
const installing = ref(false)
const progressPct = ref(0)
const downloadError = ref('')

async function startDownload() {
  const db = app.db.value
  if (!db || installing.value) return
  installing.value = true
  progressPct.value = 0
  downloadError.value = ''
  try {
    await installPoolFromUrl(db, {
      manifestPath: DEFAULT_POOL_MANIFEST,
      onProgress: (p) => {
        if (p.total > 0) {
          progressPct.value = Math.min(99, Math.round((p.loaded / p.total) * 100))
        }
      },
    })
    progressPct.value = 100
    await app.reloadCurrent()
  } catch (e) {
    downloadError.value = e instanceof Error ? e.message : String(e)
  } finally {
    installing.value = false
  }
}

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

/**
 * D-168（2026-12-11）：竖屏右列空洞 288px。填充用真实的 Part 进度——主卡只有
 * 整体进度一条，这里列出未完成的分段，是「接下来学哪段」的真实决策信息，
 * 不与主卡重复数字（D-148），也不是编造的装饰内容。数据来自已加载的 packDetail。
 */
const partRows = computed(() => {
  const parts = packDetail.value?.parts ?? []
  const undone = parts.filter((p) => !p.done)
  return (undone.length ? undone : parts).slice(0, 4)
})

const metaLine = computed(() => {
  const m = packMeta.value
  if (!m) return ''
  const parts = m.partCount > 0 ? ` · ${m.partCount} 个 Part` : ''
  return `${m.wordCount} 词${parts}`
})

const ctaText = computed(() =>
  resume.value?.status === 'ok' ? '继续上次' : '开始学习',
)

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
  wordPerDay.value = settings.wordPerDay
  remaining.value = await remainingNewQuota(db, current.value.packId, settings.wordPerDay)
  reviewDue.value = await buildReviewSessionPlan(db, current.value.packId)
    .then((plan) => plan.items.length + (plan.more ?? 0))
    .catch(() => null)
  resume.value = resumeEval
})

function goLearning() {
  // D-109 / spec 12 §4.1：首页只负责进入背单词页，由背单词页决定去 Part 还是识别关。
  if (!current.value?.packId) return
  router.push({ name: 'words' })
}
</script>

<template>
  <section class="screen">
    <div class="hero hero--img hero--home">
      <div class="topbar topbar--brand">
        <img class="brand__logo" src="/assets/generated/logo@2x.webp" alt="" />
        <span class="brand__text">
          <span class="brand__name">小S英语</span>
          <span class="brand__slogan">我家的私人英语教练</span>
        </span>
        <span class="grow" />
        <button class="iconbtn" type="button" aria-label="我的" @click="router.push({ name: 'me' })">
          <UIcon name="i-ph-gear-six" />
        </button>
      </div>
      <!-- D-119：首页 hero 整图铺底（hero-home-m/t），不再叠加 .hero__art 单体插画 -->
    </div>

    <div class="content content--split content--home">
      <div class="col-a" data-reveal style="--i: 0">
        <!-- 首次启动要装内容包（实测约 11s），必须给出反馈，不能干等 -->
        <div v-if="!ready" class="empty" role="status" aria-live="polite">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" />
          <p class="empty__title">正在准备学习内容</p>
          <p class="meta">首次打开要装一次词库，之后就不用再等了。</p>
          <div class="progress"><div class="progress__fill" :style="{ '--p': '40%' }" /></div>
        </div>

        <!-- 首次访问：说明这是 App、要下载离线资源，用户点按钮才开始 -->
        <!-- 无池：下载基础词池（D-094：首启只装池，不装任何默认包） -->
        <div v-else-if="!poolReady" class="card card--primary mod-main">
          <div class="mod-main__head">
            <img class="mod-main__art" src="/assets/generated/flashcards@2x.webp" alt="" />
            <span class="grow">
              <span class="mod-main__name">欢迎使用小S英语</span>
              <span class="mod-main__sub">先下载一次基础词池</span>
            </span>
          </div>

          <div class="mod-main__stats">
            <span class="mod-main__meta">基础词池 24,079 词 · 约 3.5MB（压缩后）</span>
            <span class="mod-main__meta">下载一次，之后离线也能学</span>
          </div>

          <div class="progress progress--on-dark">
            <div class="progress__fill" :style="{ '--p': progressPct + '%' }" />
          </div>

          <p v-if="downloadError" class="meta">{{ downloadError }}</p>

          <button
            class="mod-main__cta"
            type="button"
            :disabled="installing"
            @click="startDownload"
          >
            {{ installing ? `正在下载 ${progressPct}%` : '下载基础词池' }}
          </button>
        </div>

        <!-- 池已就绪但还没选词库：去商店 -->
        <div v-else-if="!hasPack" class="card card--primary mod-main">
          <div class="mod-main__head">
            <img class="mod-main__art" src="/assets/generated/flashcards@2x.webp" alt="" />
            <span class="grow">
              <span class="mod-main__name">词池已就绪</span>
              <span class="mod-main__sub">去词库商店选一个词库开始</span>
            </span>
          </div>

          <div class="mod-main__stats">
            <span class="mod-main__meta">
              基础词池 {{ pool?.count?.toLocaleString() ?? '24,079' }} 词
            </span>
            <span class="mod-main__meta">商店里有 83 个词库可选</span>
          </div>

          <button class="mod-main__cta" type="button" @click="router.push({ name: 'packs' })">
            去词库商店
          </button>
        </div>

        <template v-else>
          <div class="card card--primary mod-main">
            <div class="mod-main__head">
              <img class="mod-main__art" src="/assets/generated/flashcards@2x.webp" alt="" />
              <span class="grow">
                <span class="mod-main__name">背单词</span>
                <span class="mod-main__sub">{{ current?.meta.name }}</span>
              </span>
            </div>

            <div class="mod-main__stats">
              <span class="mod-main__meta">{{ metaLine }}</span>
              <span v-if="typeof remaining === 'number' && wordPerDay" class="mod-main__meta">
                今日新词 {{ Math.max(0, wordPerDay - remaining) }}/{{ wordPerDay }}
              </span>
              <span v-if="reviewDue !== null" class="mod-main__meta">
                {{ reviewDue > 0 ? `复习 ${reviewDue} 个到期` : '复习已清空' }}
              </span>
            </div>

            <div class="progress progress--on-dark">
              <div class="progress__fill" :style="{ '--p': overallPct + '%' }" />
            </div>

            <button class="mod-main__cta" type="button" @click="goLearning">
              {{ ctaText }}
              <UIcon name="i-ph-caret-right" />
            </button>
          </div>

          <p class="section-title">即将开放</p>
          <div class="mods-locked" aria-label="即将开放的模块">
            <div v-for="item in LOCKED" :key="item.key" class="mod--locked" aria-disabled="true">
              <img :src="`/assets/generated/${item.icon}-44@2x.webp`" alt="" />
              <b>{{ item.label }}</b>
              <span class="mod-lock">
                <UIcon name="i-ph-lock-simple" />
                即将开放
              </span>
            </div>
          </div>
        </template>
      </div>

      <div class="col-b" data-reveal style="--i: 1">
        <p class="section-title">词库</p>
        <div class="card list list--compact">
          <button class="list__item" type="button" @click="router.push({ name: 'packs' })">
            <span class="tileicon tileicon--sky"><UIcon name="i-ph-package-fill" /></span>
            <span class="grow">
              <span class="entry__name">词库商店</span>
              <span class="entry__sub">换一个词库学</span>
            </span>
            <UIcon name="i-ph-caret-right" />
          </button>
          <button class="list__item" type="button" @click="router.push({ name: 'vocab' })">
            <span class="tileicon tileicon--violet"><UIcon name="i-ph-book-open-fill" /></span>
            <span class="grow">
              <span class="entry__name">词汇表</span>
              <span class="entry__sub">{{ metaLine || '查看已学单词' }}</span>
            </span>
            <UIcon name="i-ph-caret-right" />
          </button>
          <button class="list__item" type="button" @click="router.push({ name: 'wrongbook' })">
            <span class="tileicon tileicon--amber"><UIcon name="i-ph-warning-circle-fill" /></span>
            <span class="grow">
              <span class="entry__name">错题本</span>
              <span class="entry__sub">把错的捡回来</span>
            </span>
            <UIcon name="i-ph-caret-right" />
          </button>
        </div>

        <section v-if="pet?.enabled" class="card card--row pet-card" aria-label="宠物">
          <img class="pet__img" src="/assets/generated/lumi-idle@2x.webp" alt="宠物 Lumi" />
          <span class="grow">
            <span class="entry__name">{{ pet.state.name || 'Lumi' }} 陪着你</span>
            <span class="entry__sub">
              连续 {{ pet.state.dayStreak }} 天 · 能量 {{ Math.round(pet.state.energy) }}/100
            </span>
            <div class="progress">
              <div class="progress__fill" :style="{ '--p': Math.round(pet.state.energy) + '%' }" />
            </div>
          </span>
          <span class="stars" aria-hidden="true">
            <UIcon v-for="n in 3" :key="n" name="i-ph-star-fill" />
          </span>
        </section>

        <!-- D-168：竖屏右列空洞 288px，用真实 Part 进度填充（主卡只有整体进度）。
             横屏该列变窄，此卡同样成立，不需另写断点。 -->
        <section v-if="partRows.length" class="card list list--compact">
          <p class="section-title">Part 进度</p>
          <button
            v-for="p in partRows"
            :key="p.partId"
            class="list__item"
            type="button"
            :aria-label="`${p.name}，已学 ${p.seen} / ${p.total} 词`"
            @click="current && router.push({ name: 'parts', params: { packId: current.packId } })"
          >
            <span class="tileicon tileicon--mint"><UIcon name="i-ph-book-open-fill" /></span>
            <span class="grow">
              <span class="entry__name">{{ p.name }}</span>
              <span class="entry__sub">{{ p.seen }}/{{ p.total }} 词</span>
            </span>
            <span class="chip chip--outline">{{ Math.round(p.ratio * 100) }}%</span>
          </button>
        </section>
      </div>

      <aside class="col-b--detail" aria-label="横屏学习概览">
        <section class="card card--tint">
          <p class="section-title">本轮概览</p>
          <p class="card__title">{{ current?.meta.name || '尚未选择词库' }}</p>
          <p class="meta">{{ metaLine || '选一个词库后开始学习' }}</p>
          <div class="progress">
            <div class="progress__fill" :style="{ '--p': overallPct + '%' }" />
          </div>
          <p class="meta">整体进度 {{ overallPct }}%</p>
        </section>

        <section class="card">
          <p class="section-title">今日安排</p>
          <p class="meta">
            新词剩余 {{ typeof remaining === 'number' ? Math.max(0, remaining) : '—' }}
          </p>
          <p class="meta">
            复习到期 {{ reviewDue === null ? '—' : reviewDue }}
          </p>
        </section>
      </aside>
    </div>
  </section>
</template>
