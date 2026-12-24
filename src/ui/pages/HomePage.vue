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
 * - 真题：已上线入口（T-152）；读课文：已上线入口（T-156）；口语：已上线入口（T-160）
 * - 词库区：商店 / 词汇表 / 错题本；宠物陪伴区（D-089）
 * - 不设"今日任务卡"，不做跨模块任务聚合（D-090）
 */
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { getPetView, type PetView } from '@/services/pet/read'
import { applyPetUnlocks } from '@/services/pet/unlocks'
import { itemById } from '@/core/pet-unlocks'
import SheetShell from '@/ui/components/SheetShell.vue'
import PetHouse from '@/ui/components/PetHouse.vue'
import { evaluateResume, type ResumeEvaluation } from '@/services/learning/resume'
import { remainingNewQuota, buildReviewSessionPlan } from '@/services/learning/queue'
import { listWrongBook } from '@/services/learning/library'
import { getLearningSettings } from '@/services/settings'
import { STARTER_PACK_ID } from '@/services/content/starter'

const router = useRouter()
const app = useApp()
const { current, packMeta, packDetail, hasPack, pool, preparing, prepareState, prepareError } = app

/** D-266：当前用的是首启自动装的入门词库（ket-core-parts）——非用户自选，需要一层「可更换」的说明。 */
const isStarter = computed(() => current.value?.packId === STARTER_PACK_ID)
/** D-266：首页「入门词库」一次性轻提示的关闭记忆（纯 UI 偏好，不写 IDB/学习数据）。 */
const STARTER_HINT_KEY = 'ket2:home-starter-hint-seen'
const starterHintDismissed = ref(false)
function dismissStarterHint(): void {
  starterHintDismissed.value = true
  try {
    localStorage.setItem(STARTER_HINT_KEY, '1')
  } catch {
    /* 隐私模式下 localStorage 可能不可写，忽略即可，不影响使用 */
  }
}

// D-211：宠物视图只整体替换，shallowRef 避免深度代理
const pet = shallowRef<PetView>()
const petHouseOpen = ref(false)
/** 点宠物的彩蛋：轻跳 + 冒爱心/星星；纯展示不改数据，reduced-motion 下跳过 */
const petStage = ref<HTMLElement | null>(null)
function petPlay(): void {
  const stage = petStage.value
  if (!stage) return
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  if (reduce) return
  const img = stage.querySelector('.pet__img')
  img?.animate(
    [
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(-12px) scale(1.12)' },
      { transform: 'translateY(0) scale(1)' },
    ],
    { duration: 700, easing: 'cubic-bezier(.34,1.56,.64,1)' },
  )
  const host = stage.querySelector('.pet-burst') as HTMLElement | null
  if (!host) return
  host.innerHTML = ''
  const icons = ['❤️', '⭐', '✨', '💚']
  for (let i = 0; i < 5; i += 1) {
    const s = document.createElement('span')
    s.textContent = icons[i % icons.length]
    s.style.setProperty('--dx', (Math.random() * 44 - 22).toFixed(0) + 'px')
    s.style.setProperty('--d', (0.8 + Math.random() * 0.4).toFixed(2) + 's')
    host.appendChild(s)
  }
  window.setTimeout(() => {
    host.innerHTML = ''
  }, 1300)
}
const equippedItem = computed(() => itemById(pet.value?.state.equipped))

async function reloadPet(): Promise<void> {
  const db = app.db.value
  if (!db) return
  pet.value = await getPetView(db)
}
const resume = ref<ResumeEvaluation>()
const remaining = ref<number>()
/** V2 首页口径：今日新词 x/y + 复习到期数，让主卡信息完整 */
const wordPerDay = ref<number>()
const reviewDue = ref<number | null>(null)
/** 词库工具箱的真实数字（D-197）：已学词数来自已加载的 packDetail，错词数单独读一次错题本。 */
const wrongCount = ref<number | null>(null)

/** 首次进入自动准备学习资源（D-204）：只显示进度，不让用户点按钮。 */
const preparePct = computed(() => prepareState.value.pct)
const prepareMessage = computed(() => prepareState.value.message || '正在准备学习资源')

async function retryPrepare(): Promise<void> {
  await app.retryPrepare()
}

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

const ctaText = computed(() =>
  resume.value?.status === 'ok' ? '继续上次' : '开始学习',
)

const seenCount = computed(() => packDetail.value?.overall.seen ?? 0)
const wrongLabel = computed(() => {
  if (wrongCount.value === null) return '查看错词'
  return wrongCount.value > 0 ? `${wrongCount.value} 个错词` : '没有错词'
})

onMounted(async () => {
  try {
    starterHintDismissed.value = localStorage.getItem(STARTER_HINT_KEY) === '1'
  } catch {
    /* localStorage 不可用时按未关闭处理即可 */
  }
  await app.boot()
  const db = app.db.value
  if (!db || !current.value) return

  const [petView, settings, resumeEval, wrongs] = await Promise.all([
    applyPetUnlocks(db).then(() => getPetView(db)),
    getLearningSettings(db),
    evaluateResume(db),
    listWrongBook(db).catch(() => null),
  ])
  pet.value = petView
  wordPerDay.value = settings.wordPerDay
  wrongCount.value = wrongs ? wrongs.length : null
  // D-211：剩余额度与到期队列互不依赖，并行读取
  const [remainingCount, plan] = await Promise.all([
    remainingNewQuota(db, current.value.packId, settings.wordPerDay),
    buildReviewSessionPlan(db, current.value.packId).catch(() => null),
  ])
  remaining.value = remainingCount
  reviewDue.value = plan ? plan.items.length + (plan.more ?? 0) : null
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
        <img class="brand__logo" src="/assets/generated/logo@2x.webp" alt="" width="44" height="44" decoding="async" />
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

    <!-- D-266：首启自动装的入门词库并非用户自选，首次进入给一条可关闭的轻提示，讲清来源与更换入口 -->
    <div v-if="isStarter && !starterHintDismissed" class="home-notice">
      <div class="banner banner--ok" role="status">
        <span class="grow">已为你备好 KET 核心词入门包。想学自己的词库，可去「词库商店」一键更换。</span>
        <button class="btn btn--secondary btn--sm" type="button" @click="router.push({ name: 'packs' })">
          去词库商店
        </button>
        <button class="iconbtn iconbtn--plain" type="button" aria-label="关闭提示" @click="dismissStarterHint">
          <UIcon name="i-ph-x" />
        </button>
      </div>
    </div>

    <div class="content content--home content--bento">
      <div class="col-a" data-reveal style="--i: 0">
        <!-- D-204：首启自动准备（基础词池 + 入门词包），只给真实进度，不让用户点按钮 -->
        <div v-if="preparing" class="card card--primary mod-main" role="status" aria-live="polite">
          <div class="mod-main__head">
            <img class="mod-main__art" src="/assets/generated/flashcards@2x.webp" alt="" width="64" height="64" decoding="async" />
            <span class="grow">
              <span class="mod-main__name">正在准备学习资源</span>
              <span class="mod-main__sub">{{ prepareMessage }}</span>
            </span>
          </div>

          <div class="mod-main__stats">
            <span class="mod-main__meta">全词池 24,079 词 · 约 7.9MB（已压缩）</span>
            <span class="mod-main__meta">只需准备一次，之后离线也能学</span>
          </div>

          <div class="progress progress--on-dark">
            <div class="progress__fill" :style="{ '--p': preparePct + '%' }" />
          </div>
          <p class="mod-main__meta">{{ preparePct }}%</p>
        </div>

        <!-- 准备失败：可见错误 + 重试，不静默卡住 -->
        <div v-else-if="prepareError" class="card card--primary mod-main" role="alert">
          <div class="mod-main__head">
            <img class="mod-main__art" src="/assets/generated/flashcards@2x.webp" alt="" width="64" height="64" decoding="async" />
            <span class="grow">
              <span class="mod-main__name">学习资源没准备好</span>
              <span class="mod-main__sub">{{ prepareError }}</span>
            </span>
          </div>

          <button class="mod-main__cta" type="button" @click="retryPrepare">重试</button>
        </div>

        <!-- 没有任何已装词库（例如用户把词库都删了）：去商店选 -->
        <div v-else-if="!hasPack" class="card card--primary mod-main">
          <div class="mod-main__head">
            <img class="mod-main__art" src="/assets/generated/flashcards@2x.webp" alt="" width="64" height="64" decoding="async" />
            <span class="grow">
              <span class="mod-main__name">词池已就绪</span>
              <span class="mod-main__sub">去词库商店选一个词库开始</span>
            </span>
          </div>

          <div class="mod-main__stats">
            <span class="mod-main__meta">
              全词池 {{ pool?.count?.toLocaleString() ?? '24,079' }} 词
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
              <img class="mod-main__art" src="/assets/generated/flashcards@2x.webp" alt="" width="64" height="64" decoding="async" />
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

            <p v-if="isStarter" class="mod-main__hint">
              <UIcon name="i-ph-gift" />
              入门词库 · 可在「词库商店」换成你自己的
            </p>

            <div class="progress progress--on-dark">
              <div class="progress__fill" :style="{ '--p': overallPct + '%' }" />
            </div>

            <button class="mod-main__cta" type="button" @click="goLearning">
              {{ ctaText }}
              <UIcon name="i-ph-caret-right" />
            </button>
          </div>

          <p class="section-title">更多模块</p>
          <div class="mods-locked" aria-label="其他模块">
            <!-- 真题已上线（T-152）：可点，进模块首页；与锁定入口同栅格 -->
            <button class="mod-card" type="button" @click="router.push({ name: 'exam' })">
              <img src="/assets/generated/exam@2x.webp" alt="" loading="lazy" decoding="async" />
              <span class="mod-card__name">真题</span>
              <span class="mod-card__meta">去练习</span>
            </button>
            <!-- 读课文已上线（T-156）：可点，进模块首页 -->
            <button class="mod-card" type="button" @click="router.push({ name: 'reading' })">
              <img src="/assets/generated/reading@2x.webp" alt="" loading="lazy" decoding="async" />
              <span class="mod-card__name">读课文</span>
              <span class="mod-card__meta">去阅读</span>
            </button>
            <!-- 口语已上线（T-160）：可点，进模块首页 -->
            <button class="mod-card" type="button" @click="router.push({ name: 'speaking' })">
              <img src="/assets/generated/speaking@2x.webp" alt="" loading="lazy" decoding="async" />
              <span class="mod-card__name">口语</span>
              <span class="mod-card__meta">去练习</span>
            </button>
          </div>
        </template>
      </div>

      <div class="col-b" data-reveal style="--i: 1">
        <!-- 词库工具箱（D-197）：宫格而不是设置式列表，每格带真实数字；
             还没选词库时只留「词库商店」，不摆没有数据的死入口（D-087）。 -->
        <section class="card vocab-card" aria-label="词库">
          <p class="section-title">词库</p>
          <div class="tools" :class="{ 'tools--single': !hasPack }">
            <button
              class="tool"
              :class="{ 'tool--row': !hasPack }"
              type="button"
              @click="router.push({ name: 'packs' })"
            >
              <span class="tileicon tileicon--sky"><UIcon name="i-ph-package-fill" /></span>
              <span class="tool__text">
                <span class="tool__name">词库商店</span>
                <span class="tool__meta">换词书</span>
              </span>
              <UIcon v-if="!hasPack" name="i-ph-caret-right" />
            </button>
            <button
              v-if="hasPack"
              class="tool"
              type="button"
              @click="router.push({ name: 'vocab' })"
            >
              <span class="tileicon tileicon--violet"><UIcon name="i-ph-book-open-fill" /></span>
              <span class="tool__text">
                <span class="tool__name">词汇表</span>
                <span class="tool__meta">已学 {{ seenCount }} 词</span>
              </span>
            </button>
            <button
              v-if="hasPack"
              class="tool"
              type="button"
              @click="router.push({ name: 'wrongbook' })"
            >
              <span class="tileicon tileicon--amber"><UIcon name="i-ph-warning-circle-fill" /></span>
              <span class="tool__text">
                <span class="tool__name">错题本</span>
                <span class="tool__meta">{{ wrongLabel }}</span>
              </span>
            </button>
          </div>
          <p v-if="!hasPack" class="meta">选好词库后，这里会出现词汇表和错题本。</p>
        </section>

        <section v-if="pet?.enabled" class="card card--row pet-card" aria-label="宠物">
          <div
            ref="petStage"
            class="pet-house__stage"
            role="button"
            tabindex="0"
            aria-label="和 Lumi 打招呼"
            @click="petPlay"
            @keydown.enter="petPlay"
            @keydown.space.prevent="petPlay"
          >
            <img class="pet__img" src="/assets/generated/lumi-idle@2x.webp" alt="宠物 Lumi" width="64" height="64" loading="lazy" decoding="async" />
            <span
              v-if="equippedItem"
              class="pet-house__badge"
              :class="`pet-house__badge--${equippedItem.tone ?? 'mint'}`"
              :aria-label="`已装扮：${equippedItem.label}`"
            >
              <UIcon :name="equippedItem.icon" />
            </span>
            <span class="pet-burst" aria-hidden="true"></span>
          </div>
          <span class="grow">
            <span class="entry__name">{{ pet.state.name || 'Lumi' }} 陪着你</span>
            <span class="entry__sub">
              连续 {{ pet.state.dayStreak }} 天 · 能量 {{ Math.round(pet.state.energy) }}/100
            </span>
            <div class="progress">
              <div class="progress__fill" :style="{ '--p': Math.round(pet.state.energy) + '%' }" />
            </div>
            <button class="btn btn--secondary btn--sm" type="button" @click="petHouseOpen = true">
              宠物小屋
            </button>
          </span>
          <span class="stars" aria-hidden="true">
            <UIcon v-for="n in 3" :key="n" name="i-ph-star-fill" />
          </span>
        </section>

        <button
          class="lookup-dock card card--float card--sky"
          type="button"
          @click="router.push({ name: 'lookup' })"
        >
          <span class="tileicon tileicon--sky"><UIcon name="i-ph-magnifying-glass" /></span>
          <span class="grow">
            <span class="entry__name">查单词 · 全词池</span>
            <span class="entry__sub">{{ pool?.count?.toLocaleString() ?? '24,079' }} 词 · 查词不写学习记录</span>
          </span>
          <UIcon name="i-ph-caret-right" />
        </button>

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

    <SheetShell v-model:open="petHouseOpen" title="宠物小屋">
      <p class="card__title">宠物小屋</p>
      <PetHouse @changed="reloadPet" />
    </SheetShell>
  </section>
</template>
