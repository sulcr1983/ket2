<script setup lang="ts">
/**
 * 奖励页（原型 jade-v3.html `data-screen="reward"` / spec 14 §4.2「奖励页」/ 契约 §9.2）
 *
 * 结构与类名直接采用原型（hero / content--float / content--split / card--center /
 * pet__img--lg / stars / chip / progress / row--between），页面无 scoped 样式。
 *
 * 硬规则：不播放动画、不自动跳转、关闭后不提供重看入口（离开即清空单例）。
 * hero 背景图：`.hero--reward` 用 `assets/generated/reward@2x.webp` 整图铺底
 * + 顶部压暗渐变（D-122 决策 1）；素材早已存在，此前「生产无此素材」的注释已过时。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useLastReward } from '@/ui/composables/useLearningSession'
import { getPetView, type PetView } from '@/services/pet/read'
import { getPackDetail } from '@/services/content/catalog'

const app = useApp()
const router = useRouter()
const last = useLastReward()

const reward = ref(last.reward.value)
const pet = ref<PetView>()
const nextPartId = ref<string>()

const stars = computed(() => Math.max(0, Math.min(3, reward.value?.stars ?? 0)))

const accuracyText = computed(() => {
  const r = reward.value
  if (!r || r.completed === 0) return '—'
  return `${Math.round(r.accuracy * 100)}%`
})

const progressPct = computed(() => {
  const r = reward.value
  if (!r || r.completed === 0) return '0%'
  return `${Math.round(r.accuracy * 100)}%`
})

const durationText = computed(() => {
  const ms = reward.value?.durationMs ?? 0
  const totalSec = Math.max(0, Math.round(ms / 1000))
  if (totalSec < 60) return `${totalSec} 秒`
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m} 分 ${s} 秒`
})

const energyText = computed(() => {
  const d = reward.value?.energyDelta ?? 0
  return d >= 0 ? `能量 +${d}` : `能量 ${d}`
})

const heroMeta = computed(() => {
  const r = reward.value
  if (!r) return ''
  return r.partCompleted ? `Part 完成 · ${r.completed} 个词全部走完` : `本次学习 · ${r.completed} 个词`
})

async function loadRewardData(): Promise<void> {
  await app.boot().catch(() => undefined)
  const db = app.db.value
  if (!db) return
  pet.value = await getPetView(db).catch(() => undefined)
  const r = reward.value
  if (!r?.partCompleted) return
  const detail = await getPackDetail(db, r.packId).catch(() => undefined)
  if (!detail) return
  const ordered = [...detail.parts].sort((a, b) => a.order - b.order)
  const current = ordered.find((part) => part.partId === r.partId)
  const next =
    (current ? ordered.find((part) => part.order > current.order) : undefined) ??
    ordered.find((part) => !part.done)
  nextPartId.value = next?.partId
}

void loadRewardData()

/**
 * 进入即播放一次轻庆祝（D-xxx）：星星逐个弹入、宠物轻跳。
 * 只在结算进入这次触发一次；`prefers-reduced-motion` 下由 base.css 全局兜底归零。
 */
const celebrating = ref(false)
const displayStars = ref(0)
const confettiRef = ref<HTMLElement | null>(null)

/** 星星数字滚动（0 → 实际星数），三次方缓出，纯展示不写入 */
function countUpStars(to: number): void {
  const start = performance.now()
  const dur = 900
  const step = (t: number): void => {
    const p = Math.min(1, (t - start) / dur)
    displayStars.value = Math.round(to * (1 - Math.pow(1 - p, 3)))
    if (p < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

/** 一次性彩带：生成 26 个粒子，动画结束清空 DOM */
function burstConfetti(): void {
  const host = confettiRef.value
  if (!host) return
  const colors = [
    'var(--color-accent-mint-border)',
    'var(--color-accent-gold-bright)',
    'var(--color-accent-sky)',
    'var(--color-accent-amber)',
    'var(--color-accent-violet)',
  ]
  host.innerHTML = ''
  for (let i = 0; i < 26; i += 1) {
    const s = document.createElement('i')
    s.style.setProperty('--x', Math.random() * 100 + '%')
    s.style.setProperty('--c', colors[i % colors.length])
    s.style.setProperty('--r', Math.round(Math.random() * 360) + 'deg')
    s.style.setProperty('--d', (1.1 + Math.random() * 0.9).toFixed(2) + 's')
    host.appendChild(s)
  }
  window.setTimeout(() => {
    host.innerHTML = ''
  }, 2400)
}

onMounted(() => {
  requestAnimationFrame(() => {
    celebrating.value = true
    countUpStars(stars.value)
    burstConfetti()
  })
})

/** 离开即清空，保证「关闭后不提供重看入口」 */
onBeforeUnmount(() => {
  last.set(undefined)
})

function goNext(): void {
  const r = reward.value
  if (!r) return
  if (r.partCompleted) {
    if (nextPartId.value) {
      router.replace({
        name: 'quiz',
        params: { packId: r.packId },
        query: { kind: 'new', part: nextPartId.value },
      })
      return
    }
    router.replace({ name: 'parts', params: { packId: r.packId } })
    return
  }
  router.replace({ name: 'pack', params: { packId: r.packId } })
}

function backToPack(): void {
  const r = reward.value
  if (!r) {
    router.replace({ name: 'words' })
    return
  }
  router.replace({ name: 'pack', params: { packId: r.packId } })
}
</script>

<template>
  <section class="screen">
    <div class="hero hero--img hero--reward">
      <div class="topbar">
        <button class="iconbtn" type="button" aria-label="返回" @click="backToPack">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">收获</div>
      </div>
      <div class="hero__body">
        <div class="hero__text">
          <p class="hero__meta">{{ heroMeta }}</p>
        </div>
      </div>
    </div>

    <div class="content content--float content--split content--vcenter content--col-b-plain content--col-b">
      <div v-if="!reward" class="col-a">
        <section class="card card--center">
          <h2 class="card__title">没有可以领取的奖励</h2>
          <p class="muted">奖励只在学习结束时显示一次，关闭后不会重复出现。</p>
          <button class="btn btn--primary btn--block" type="button" @click="backToPack">
            回到背单词
          </button>
        </section>
      </div>

      <template v-else>
        <div class="col-a">
          <section class="card card--center" :class="{ 'reward-celebrate': celebrating }">
            <div ref="confettiRef" class="confetti" aria-hidden="true"></div>
            <img class="pet__img pet__img--lg" src="/assets/generated/lumi-win@2x.webp" alt="宠物 Lumi" width="120" height="120" loading="lazy" decoding="async" />
            <div v-if="stars > 0" class="stars" aria-hidden="true">
              <UIcon v-for="n in stars" :key="n" name="i-ph-star-fill" :style="{ '--i': n - 1 }" />
            </div>
            <div class="row">
              <span v-if="stars > 0" class="chip chip--amber">
                <UIcon name="i-ph-star-fill" />
                +{{ displayStars }} 颗星
              </span>
              <span class="chip chip--mint">
                <UIcon name="i-ph-lightning-fill" />
                {{ energyText }}
              </span>
              <span v-if="pet?.enabled && pet.state" class="chip chip--mint">
                宠物能量 {{ pet.state.energy }}
              </span>
            </div>
            <p class="meta">本次收获已记下，随时可以再来。</p>
          </section>
        </div>

        <div class="col-b">
          <section class="card stack stack--sm">
            <div class="row row--between">
              <b>本次表现</b>
              <span class="meta">正确率 {{ accuracyText }}</span>
            </div>
            <div class="progress">
              <div class="progress__fill" :style="{ '--p': progressPct }" />
            </div>
            <p class="meta">用时 {{ durationText }}，跳过 {{ reward.skipped ?? 0 }} 个。</p>
          </section>

          <button v-if="reward.partCompleted" class="btn btn--primary btn--block" type="button" @click="goNext">
            下一 Part
          </button>
          <button
            class="btn btn--block"
            :class="reward.partCompleted ? 'btn--ghost' : 'btn--primary'"
            type="button"
            @click="backToPack"
          >
            返回内容包
          </button>
        </div>
      </template>
    </div>
  </section>
</template>
