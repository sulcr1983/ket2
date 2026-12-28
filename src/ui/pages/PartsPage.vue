<script setup lang="ts">
/**
 * Part 列表（D-205 重设计）
 *
 * 三端各自成立，不再是「同一份单列布局换宽度」：
 * - 手机：主区（规则 / 整体进度 / Part 卡片）叠侧栏（接下来学 + 今日额度），单列；
 * - 平板竖屏：主区 + 侧栏两栏；
 * - 平板横屏：主区 + 侧栏（接下来学）+ 右侧常驻「今日额度」辅助栏（`.detail-inline` 与它互斥）。
 *
 * 进度口径（D-202）：已首答过的新词数 ÷ Part 词数，与「掌握 / 复习过」无关；
 * 没到 100% 时在卡片与侧栏里说清原因（今日额度用完 / 还有词没学）。
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { partTheme } from '@/ui/composables/partTheme'
import { getPackDetail, type PackDetailView } from '@/services/content/catalog'
import { remainingNewQuota } from '@/services/learning/queue'
import { startReviewRound } from '@/services/learning/part-review'
import { getLearningSettings } from '@/services/settings'
import { partGapReason, partWords, pickFocusPartId, type PartProgress } from '@/core/part'
import { userText } from '@/ui/composables/errorText'

const route = useRoute()
const router = useRouter()
const app = useApp()

const packId = computed(() => String(route.params.packId ?? ''))
const loading = ref(true)
const error = ref('')
const detail = ref<PackDetailView>()
const remaining = ref<number | null>(null)
const wordPerDay = ref<number | null>(null)

const packName = computed(() => detail.value?.pack.name ?? '')

/** 默认高亮（D-333）：进行中 → 第一个未完成 → 到期最多 → 第一个 Part */
const currentPartId = computed(() => pickFocusPartId(detail.value?.parts ?? []))

const roundStartedAt = computed(() => detail.value?.progressMeta?.roundStartedAt)
const roundReviewing = ref(false)

/** 本轮复习进度：已复习 Part 数 / Part 总数（未开始轮次时 X = 0） */
const roundSummary = computed(() => {
  const parts = detail.value?.parts ?? []
  const reviewed = parts.filter((p) => p.round === 'reviewed').length
  return { reviewed, total: parts.length, allDone: parts.length > 0 && reviewed >= parts.length }
})

const focusPart = computed(() => {
  const parts = detail.value?.parts ?? []
  return parts.find((p) => p.partId === currentPartId.value) ?? parts[0]
})
const focusGapText = computed(() => {
  const part = focusPart.value
  if (!part) return ''
  const reason = partGapReason(part, remaining.value)
  if (reason === 'done') return '这个 Part 的词都首答过了，可以重学一遍。'
  if (reason === 'quota') return `今日新词额度已用完，还剩 ${part.unseen} 个新词。`
  return `还剩 ${part.unseen} 个新词没学。`
})

const quotaText = computed(() => {
  if (remaining.value === null) return '今日额度稍后可见'
  if (remaining.value <= 0) return '今日新词额度已用完'
  return `今日还剩 ${remaining.value} 个新词`
})

const roundHintText = computed(() => {
  if (!roundStartedAt.value) return '还没有开始新一轮复习；点按钮把本轮起点记下来。'
  if (roundSummary.value.allDone) return '本轮全部复习完成，可以开始下一轮。'
  return `本轮已复习 ${roundSummary.value.reviewed}/${roundSummary.value.total} 个 Part。`
})

function partStatus(part: PartProgress): string {
  if (part.done) return '已完成 · 可重学'
  return part.seen > 0 ? '进行中' : '未开始'
}

/** 本轮状态（D-333）：未开始轮次返回空串（卡片只显示完成状态）。 */
function roundStateText(part: PartProgress): string {
  if (part.round === 'reviewed') return '本轮已复习'
  if (part.round === 'pending') return '本轮未复习'
  return ''
}

/** 按 Part 复习（D-333）：只取该 Part 的到期卡；到期 0 不进入空会话。 */
function openReview(partId: string) {
  const part = detail.value?.parts.find((p) => p.partId === partId)
  if (!part || (part.due ?? 0) <= 0) return
  router.push({
    name: 'quiz',
    params: { packId: packId.value },
    query: { kind: 'review', part: partId },
  })
}

/** 开始新一轮复习：写 roundStartedAt = now（可逆、不删数据、不写 FSRS）。 */
async function startNewRound() {
  const db = app.db.value
  if (!db || roundReviewing.value) return
  roundReviewing.value = true
  try {
    await startReviewRound(db, packId.value)
    await load()
  } catch (e) {
    error.value = userText(e)
  } finally {
    roundReviewing.value = false
  }
}

/** 查看词表：跳到词汇表页（按当前词库筛选），替代在侧栏平铺词 chip。 */
function viewWords(): void {
  router.push({ name: 'vocab' })
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    detail.value = await getPackDetail(db, packId.value)
    if (!detail.value) {
      error.value = '这个内容包不在本机。'
      return
    }
    const settings = await getLearningSettings(db)
    wordPerDay.value = settings.wordPerDay
    remaining.value = await remainingNewQuota(db, packId.value, settings.wordPerDay)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

function openPart(partId: string) {
  router.push({
    name: 'quiz',
    params: { packId: packId.value },
    query: {
      kind: 'new',
      part: partId,
      ...(route.query.skip ? { skip: String(route.query.skip) } : {}),
    },
  })
}

/**
 * 已完成 Part 的「重学这个 Part」：整段按 `drill` 走一遍。
 *
 * 走 drill 而非 new：drill 只写 `events(words/drill)`，**零 FSRS、不结算**，
 * 因此可从头重练而不动既有掌握度与复习排期（这正是用户要的「重头再来」且安全）。
 */
function openRestart(partId: string) {
  const pack = detail.value?.pack
  if (!pack) return
  const eids = partWords(pack, partId).map((word) => word.eid)
  if (!eids.length) return
  router.push({
    name: 'quiz',
    params: { packId: packId.value },
    query: {
      kind: 'drill',
      eids: eids.join(','),
      ...(route.query.skip ? { skip: String(route.query.skip) } : {}),
    },
  })
}

function back(): void {
  // D-119：Part 列表的返回目标是背单词首页（不是内容包详情）
  router.push({ name: 'words' })
}

// D-119：/pack/A/parts → /pack/B/parts 会复用组件，必须按 packId 重新加载
watch(packId, () => void load(), { immediate: true })
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          Part 列表
          <span class="topbar__sub">{{ packName }}<template v-if="detail"> · 已学 {{ detail.overall.seen }}/{{ detail.overall.total }} 词</template></span>
        </div>
      </div>
    </div>

    <div class="content content--split content--col-b-plain content--col-b content--detail content--parts">
      <div v-if="loading" class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 3" :key="i" class="skeleton" />
        <p class="meta">正在准备 Part…</p>
      </div>

      <div v-else-if="error" class="empty" role="alert">
        <p class="empty__title">Part 列表没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="load">重试</button>
      </div>

      <template v-else-if="detail">
        <div class="col-a">
          <section class="card card--tint card--row">
            <img class="ill ill--mini" src="/assets/generated/calendar@2x.webp" alt="" width="52" height="52" loading="lazy" decoding="async" />
            <span class="grow">
              <span class="entry__name">不锁后续 Part</span>
              <span class="entry__sub">可以先学任意一个；已完成的 Part 也能重学。</span>
              <span class="entry__sub">
                进度 = 这个 Part 里已经首答过的新词数 ÷ 全部词数；答对答错都算，复习不重复计。
              </span>
            </span>
          </section>

          <section class="card card--tint card--row">
            <span class="grow">
              <span class="entry__name">本轮复习 {{ roundSummary.reviewed }}/{{ roundSummary.total }}</span>
              <span class="entry__sub">{{ roundHintText }}</span>
            </span>
            <button
              class="btn btn--secondary btn--sm"
              type="button"
              :disabled="roundReviewing"
              @click="startNewRound"
            >
              开始新一轮复习
            </button>
          </section>

          <div class="parts-grid parts-grid--restart">
            <div
              v-for="p in detail.parts"
              :key="p.partId"
              class="part-item"
            >
              <button
                class="card"
                :class="{ 'card--current': p.partId === currentPartId }"
                type="button"
                @click="openPart(p.partId)"
              >
                <span class="row row--between">
                  <b>{{ p.name }}</b>
                  <span class="chip" :class="{ 'chip--mint': p.done || p.seen > 0 }">
                    {{ partStatus(p) }}
                  </span>
                </span>
                <span class="part__theme">{{ partTheme(p.theme) }}</span>
                <div class="progress">
                  <div class="progress__fill" :style="{ '--p': Math.round(p.ratio * 100) + '%' }" />
                </div>
                <span class="row row--between">
                  <span class="meta">
                    已学 {{ p.seen }}/{{ p.total }}<template v-if="p.unseen > 0"> · 还差 {{ p.unseen }} 个</template>
                  </span>
                  <span class="part__pct">{{ Math.round(p.ratio * 100) }}%</span>
                </span>
                <span class="row row--between">
                  <span class="meta">
                    待复习 {{ p.due ?? 0 }} · 已掌握 {{ p.mastered ?? 0 }}/{{ p.total }}
                  </span>
                  <span v-if="roundStateText(p)" class="chip" :class="{ 'chip--mint': p.round === 'reviewed' }">
                    {{ roundStateText(p) }}
                  </span>
                </span>
              </button>
              <!-- 按 Part 复习（D-333）：到期 0 显示「暂无到期词」且不进入空会话 -->
              <button
                class="btn btn--secondary btn--sm btn--block"
                type="button"
                :disabled="(p.due ?? 0) <= 0"
                @click="openReview(p.partId)"
              >
                {{ (p.due ?? 0) > 0 ? `复习这个 Part · 到期 ${p.due} 词` : '暂无到期词' }}
              </button>
              <!-- 已完成 Part 才给「重学」：整段 drill 重练，零 FSRS -->
              <button
                v-if="p.done"
                class="btn btn--secondary btn--sm btn--block"
                type="button"
                @click="openRestart(p.partId)"
              >
                重学这个 Part
              </button>
            </div>
          </div>
        </div>

        <!-- 侧栏：手机叠在主区下方，竖屏 / 横屏成为右列（不是把单列拉宽） -->
        <div class="col-b">
          <section v-if="focusPart" class="card card--tint">
            <p class="section-title">接下来学</p>
            <p class="card__title">{{ focusPart.name }}</p>
            <p class="meta">{{ partTheme(focusPart.theme) }}</p>
            <p class="meta">{{ focusGapText }}</p>
            <button class="btn btn--secondary btn--block btn--sm" type="button" @click="viewWords">
              查看词表
            </button>
            <button
              class="btn btn--primary btn--block"
              type="button"
              @click="focusPart.done ? openRestart(focusPart.partId) : openPart(focusPart.partId)"
            >
              {{ focusPart.done ? '重学这个 Part' : '学这个 Part' }}
            </button>
          </section>

          <!-- 横屏右侧辅助栏的内容：竖屏 / 手机辅助栏隐藏时在列内显示（D-186），两侧互斥 -->
          <div class="detail-inline">
            <section class="card">
              <p class="section-title">今日额度</p>
              <p class="card__title">{{ quotaText }}</p>
              <p class="meta">每日额度 {{ wordPerDay ?? '—' }} 个新词。</p>
              <button
                class="btn btn--secondary btn--block"
                type="button"
                @click="router.push({ name: 'wordSettings' })"
              >
                去背词设置
              </button>
            </section>
          </div>
        </div>

        <!-- 横屏专用：第三分区（今日额度常驻，不弹 Sheet） -->
        <aside class="col-b--detail" aria-label="今日额度">
          <section class="card">
            <p class="section-title">今日额度</p>
            <p class="card__title">{{ quotaText }}</p>
            <p class="meta">每日额度 {{ wordPerDay ?? '—' }} 个新词。</p>
            <button
              class="btn btn--secondary btn--block"
              type="button"
              @click="router.push({ name: 'wordSettings' })"
            >
              去背词设置
            </button>
          </section>
        </aside>
      </template>
    </div>
  </section>
</template>
