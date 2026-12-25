<script setup lang="ts">
/**
 * 口语场景说明（原型 19 屏 / spec 03 §3 第 1 条 / spec 14 §4.2；T-160）
 *
 * 进入场景先看角色 / 目标 / 轮次预览，点「开始对话」才建会话：
 * `startSpeakingSession` 同场景已有未完成会话时直接续用（spec 15 §15.4）。
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import { usePageState, type PageState } from '@/ui/composables/usePageState'
import { createOpId } from '@/kernel/opid'
import type { SpeakingScene } from '@/core/pack'
import type { SpeakingSession } from '@/core/speaking'
import {
  getSpeakingPackMeta,
  getSpeakingScene,
  speakingImageUrl,
} from '@/services/content/speaking'
import { getLatestActiveSpeakingSession, startSpeakingSession } from '@/services/speaking/session'
import { userText } from '@/ui/composables/errorText'

const route = useRoute()
const router = useRouter()
const app = useApp()
const backNav = useBackNav()

const packId = computed(() => String(route.params.packId ?? ''))
const sceneId = computed(() => String(route.params.sceneId ?? ''))

const loading = ref(true)
const error = ref('')
const scene = ref<SpeakingScene>()
const packBaseUrl = ref('')
const active = ref<SpeakingSession>()
const starting = ref(false)
const actionError = ref('')

const pageState = computed<PageState>(() => (loading.value ? 'loading' : error.value ? 'error' : ''))
usePageState(pageState)

const modeLabel = computed(() => (scene.value?.mode === 'part2' ? 'Part 2' : 'Part 1'))
const partnerName = computed(() => (scene.value?.mode === 'part2' ? '同伴' : '考官'))
const partnerHint = computed(() =>
  scene.value?.mode === 'part2' ? '先开口问，你来接话' : '一问一答，用完整句子回答',
)
const goalText = computed(() => {
  const first = scene.value?.turns[0]
  if (first?.tip) return first.tip
  return `把 ${scene.value?.turns.length ?? 0} 轮都答完；参考表达不要求逐字一样。`
})
const sceneMeta = computed(() => {
  const turns = scene.value?.turns.length ?? 0
  return `${modeLabel.value} · ${turns} 轮 · ${partnerName.value}先开口，你来接话`
})
const imageUrl = computed(() => {
  const img = scene.value?.img
  return img ? speakingImageUrl(img, packBaseUrl.value) : ''
})
const startLabel = computed(() => {
  if (starting.value) return '正在准备…'
  const session = active.value
  return session ? `继续对话（已答 ${session.turnIndex} 轮）` : '开始对话'
})

function exit(): void {
  backNav.back({ name: 'speaking' })
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  scene.value = undefined
  active.value = undefined
  actionError.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const found = await getSpeakingScene(db, sceneId.value)
    if (!found) {
      error.value = '这个场景已经不在本机了。'
      return
    }
    const meta = await getSpeakingPackMeta(db, packId.value)
    if (!meta) {
      error.value = '口语包还没安装，回口语首页装一下。'
      return
    }
    scene.value = found
    packBaseUrl.value = meta.baseUrl
    active.value = await getLatestActiveSpeakingSession(db, found.sceneId)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

async function start(): Promise<void> {
  const db = app.db.value
  const found = scene.value
  if (!db || !found || starting.value) return
  starting.value = true
  actionError.value = ''
  try {
    const started = await startSpeakingSession(db, {
      packId: packId.value,
      sceneId: found.sceneId,
      opId: createOpId(app.deviceId.value),
      deviceId: app.deviceId.value,
    })
    await router.push({ name: 'speakingSession', params: { sessionId: started.session.sessionId } })
  } catch (e) {
    actionError.value = `没能开始对话：${userText(e)}`
  } finally {
    starting.value = false
  }
}

watch([packId, sceneId], () => {
  void load()
}, { immediate: true })
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="exit">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          场景说明
          <span class="topbar__sub">{{ scene ? `${scene.topic} · ${modeLabel}` : '口语' }}</span>
        </div>
      </div>
    </div>

    <div class="content content--split content--brief content--col-b-plain content--col-b content--detail">
      <template v-if="scene">
        <div class="col-a">
          <div v-if="actionError" class="banner banner--error" role="alert">
            <UIcon name="i-ph-warning-circle-fill" />
            <span>{{ actionError }}</span>
          </div>

          <section class="card">
            <img v-if="imageUrl" class="scene-img" :src="imageUrl" :alt="`${scene.topic}场景图`" width="800" height="600" loading="lazy" decoding="async" />
            <span class="card__title">{{ scene.topic }}</span>
            <p class="meta">{{ sceneMeta }}</p>
          </section>

          <section class="card">
            <span class="card__title">角色与目标</span>
            <div class="list">
              <div class="list__item">
                <span class="tileicon tileicon--sky"><UIcon name="i-ph-student" /></span>
                <span class="grow">
                  <span class="entry__name">{{ partnerName }}</span>
                  <span class="entry__sub">{{ partnerHint }}</span>
                </span>
              </div>
              <div class="list__item">
                <span class="tileicon tileicon--mint"><UIcon name="i-ph-target" /></span>
                <span class="grow">
                  <span class="entry__name">你的目标</span>
                  <span class="entry__sub">{{ goalText }}</span>
                </span>
              </div>
            </div>
          </section>

          <section class="card">
            <span class="card__title">轮次预览</span>
            <div class="list">
              <div v-for="(turn, index) in scene.turns" :key="turn.turnId" class="list__item">
                <b class="part__pct">{{ index + 1 }}</b>
                <span class="grow"><span class="meta">{{ turn.prompt }}</span></span>
              </div>
            </div>
          </section>

          <!-- 主操作吸底常驻：长内容时不被底部 tabbar 遮住（用户反馈） -->
          <button
            class="btn btn--primary btn--block scene-cta"
            type="button"
            :disabled="starting"
            @click="start"
          >
            {{ startLabel }}
          </button>
        </div>

        <div class="col-b">
          <section class="card card--amber">
            <p class="section-title">录音说明</p>
            <p class="meta">点麦克风时才申请权限；说完再点一下，停止后自动提交评测。</p>
            <p class="meta">不想录音可以用文字回答，流程一样能走完。</p>
          </section>

          <section v-if="scene.points.length" class="card">
            <p class="section-title">可用词</p>
            <div class="row row--wrap">
              <span v-for="point in scene.points" :key="point" class="chip">{{ point }}</span>
            </div>
          </section>
        </div>

        <aside class="col-b--detail" aria-label="评分口径">
          <section class="card card--tint">
            <p class="section-title">评分口径</p>
            <p class="meta">完成预设轮次即完成；评分只作反馈，不改 FSRS。</p>
            <p class="meta">服务不可用时显示“未评分”，不认定未掌握。</p>
          </section>
        </aside>
      </template>

      <div class="state-view" data-state="loading" role="status" aria-live="polite">
        <span v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取场景…</p>
      </div>

      <div class="state-view" data-state="error">
        <div class="empty" role="alert">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">场景没能加载</p>
          <p class="meta">{{ error }}</p>
          <button class="btn btn--primary" type="button" @click="router.push({ name: 'speaking' })">
            回口语首页
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
