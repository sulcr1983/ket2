<script setup lang="ts">
/**
 * Part 列表（原型 jade-v3.html `data-screen="parts"` / spec 12 §4.5 / spec 14 §3.12）
 *
 * 结构**直接采用原型**（lightbar / content--center / card--tint card--row / parts-grid /
 * card--row card--current / part__theme / part__right / part__pct），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 文档冲突处理：原型 Part 卡写着「41 词」，但 PRODUCT §2.3、spec 12 §4.5、spec 14 §3.12
 * 三处都明确「不显示总词数 / 预计时间」。按 D-080 冲突优先级（PRODUCT/docs 高于原型），
 * 这里**不显示词数**，只显示主题。
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { partTheme } from '@/ui/composables/partTheme'
import { getPackDetail, type PackDetailView } from '@/services/content/catalog'

const route = useRoute()
const router = useRouter()
const app = useApp()

const packId = computed(() => String(route.params.packId ?? ''))
const loading = ref(true)
const error = ref('')
const detail = ref<PackDetailView>()

const packName = computed(() => detail.value?.pack.name ?? '')

/** 默认高亮：优先进行中的 Part，否则第一个未完成 Part（spec 12 §4.5） */
const currentPartId = computed(() => {
  const parts = detail.value?.parts ?? []
  return (
    parts.find((p) => !p.done && p.seen > 0)?.partId ??
    parts.find((p) => !p.done)?.partId ??
    undefined
  )
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    detail.value = await getPackDetail(db, packId.value)
    if (!detail.value) error.value = '这个内容包不在本机。'
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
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
          <span class="topbar__sub">{{ packName }}</span>
        </div>
      </div>
    </div>

    <div class="content content--center">
      <div v-if="loading" class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 3" :key="i" class="skeleton" />
        <p class="meta">正在准备 Part…</p>
      </div>

      <div v-else-if="error" class="empty">
        <p class="empty__title">Part 列表没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="load">重试</button>
      </div>

      <template v-else-if="detail">
        <section class="card card--tint card--row">
          <img class="ill ill--mini" src="/assets/generated/calendar@2x.webp" alt="" />
          <span class="grow">
            <span class="entry__name">不锁后续 Part</span>
            <span class="entry__sub">可以先学任意一个；已完成的 Part 也能重学。</span>
          </span>
        </section>

        <div class="parts-grid">
          <button
            v-for="p in detail.parts"
            :key="p.partId"
            class="card card--row"
            :class="{ 'card--current': p.partId === currentPartId }"
            type="button"
            @click="openPart(p.partId)"
          >
            <span class="grow">
              <b>{{ p.name }}</b>
              <span class="part__theme">{{ partTheme(p.theme) }}</span>
            </span>
            <span class="stack stack--sm part__right">
              <span v-if="p.done" class="chip chip--mint">已完成 · 可重学</span>
              <span v-else-if="p.seen > 0" class="chip chip--mint">进行中</span>
              <span v-else class="chip">未开始</span>
              <span class="part__pct">{{ Math.round(p.ratio * 100) }}%</span>
            </span>
          </button>
        </div>

        <p class="meta center">共 {{ detail.parts.length }} 个 Part</p>
      </template>
    </div>
  </section>
</template>
