<script setup lang="ts">
/**
 * 学习说明页（原型 jade-v3.html `data-screen="guide"` / spec 12 §4.4）
 *
 * 结构**直接采用原型**（lightbar / content--center / card card--row × 4 / ill--mini /
 * entry__sub / meta center / btn--primary btn--block），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 两个入口共用一页：
 * - 有 Part：从 Part 列表带 `?part=<partId>` 进入，说明后「开始」直接进会话
 * - 无 Part：从内容包详情进入，说明后「开始」进入第一关
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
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
  return p?.name ?? ''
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
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          学习说明
          <span v-if="partName" class="topbar__sub">{{ partName }}</span>
        </div>
      </div>
    </div>

    <div class="content content--center">
      <section class="card card--row">
        <img class="ill ill--mini" src="/assets/generated/flashcards@2x.webp" alt="" />
        <span class="grow">
          <b>识别</b>
          <span class="entry__sub">看单词选意思，先认个脸熟。</span>
        </span>
      </section>

      <section class="card card--row">
        <img class="ill ill--mini" src="/assets/generated/library-52@2x.webp" alt="" />
        <span class="grow">
          <b>词卡</b>
          <span class="entry__sub">看释义和例句，自己点继续。</span>
        </span>
      </section>

      <section class="card card--row">
        <img class="ill ill--mini" src="/assets/generated/speaking-44@2x.webp" alt="" />
        <span class="grow">
          <b>朗读</b>
          <span class="entry__sub">说出来会有评分，不满意可以再读。</span>
        </span>
      </section>

      <section class="card card--row">
        <img class="ill ill--mini" src="/assets/generated/plan@2x.webp" alt="" />
        <span class="grow">
          <b>拼写</b>
          <span class="entry__sub">连错 4 次会直接给答案。</span>
        </span>
      </section>

      <p class="meta center">任何一关都可以跳过，跳过的词会进错题本。</p>

      <div v-if="error" class="banner banner--error">
        <UIcon name="i-ph-warning-circle-fill" />
        <span>{{ error }}</span>
      </div>

      <button class="btn btn--primary btn--block" type="button" :disabled="starting" @click="start">
        {{ starting ? '正在准备…' : partName ? '开始这个 Part' : '开始学习' }}
      </button>
      <button class="btn btn--ghost btn--block" type="button" @click="back">返回</button>
    </div>
  </section>
</template>
