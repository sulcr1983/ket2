<script setup lang="ts">
/**
 * 单词详情页（D-242 修订，用户 2026-12-22 拍板）：词汇表 / 词卡「查看详情」统一跳这里。
 *
 * 取代原「手机底部 Sheet + 横屏右侧常驻栏」——根治横屏「左空右满」，详情独占整页、居中限宽。
 * 数据只走 listVocabulary（当前包，含学习状态），不直写 IDB；复用 WordDetailPanel 展示全字段。
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import WordDetailPanel from '@/ui/components/WordDetailPanel.vue'
import { listVocabulary, setFavorite, type VocabularyItem } from '@/services/learning/library'
import { getWordMedia, type WordMedia } from '@/services/content/media'
import { get } from '@/platform/idb'
import type { PoolEntry } from '@/core/pack'
import { userText } from '@/ui/composables/errorText'

const app = useApp()
const route = useRoute()
const router = useRouter()
const backNav = useBackNav()

const BUCKET_LABEL: Record<string, string> = {
  new: '未掌握',
  learning: '学习中',
  mastered: '已掌握',
}

const loading = ref(true)
const error = ref('')
const actionError = ref('')
const busy = ref('')
const item = ref<VocabularyItem | null>(null)
const image = ref('')
const media = ref<WordMedia | null>(null)

const eid = computed(() => String(route.query.eid ?? ''))
const sourceName = computed(() => app.current.value?.meta.name ?? item.value?.packId ?? '当前词库')
const isLearned = computed(() => {
  const it = item.value
  if (!it) return false
  return it.bucket !== 'new' || it.wrongCount > 0 || Number(it.card?.reps ?? 0) > 0
})

/** 多例句：kidEx 优先，其次池 examples、义项例句（去重，最多 4 条），保留 AI 标记 */
const examples = computed(() => {
  const it = item.value
  if (!it) return []
  const seen = new Set<string>()
  const out: Array<{ en: string; zh?: string; ai?: boolean }> = []
  const push = (en?: string, zh?: string, ai?: boolean) => {
    const key = (en ?? '').trim().toLowerCase()
    if (!key || seen.has(key)) return
    seen.add(key)
    out.push({ en: en!.trim(), zh: zh?.trim(), ai })
  }
  if (it.kidEx?.en) push(it.kidEx.en, it.kidEx.zh, false)
  for (const ex of it.examples ?? []) push(ex.en, ex.zh, ex.aiGenerated)
  for (const s of it.senses ?? []) push(s.ex?.en, s.ex?.zh, false)
  return out.slice(0, 4)
})

/** 全池 entries 兜底映射：词不在当前包 listVocabulary（跨包/复习/迁移）时，仍按全池词条只读展示 */
function entryToItem(e: PoolEntry, packId: string): VocabularyItem {
  const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)
  const strs = (v: unknown): string[] | undefined =>
    Array.isArray(v) ? (v.filter((x) => typeof x === 'string') as string[]) : undefined
  const num = (v: unknown): string | number | undefined =>
    typeof v === 'string' || typeof v === 'number' ? v : undefined
  const senses = (e.senses ?? []).map((s) => {
    const ex = (s.ex ?? {}) as Record<string, unknown>
    return { pos: str(s.pos), zh: str(s.zh), kid: str(s.kid), ex: { en: str(ex.en), zh: str(ex.zh) } }
  })
  const examples = (Array.isArray(e.examples) ? (e.examples as Array<Record<string, unknown>>) : [])
    .map((x) => ({ en: str(x.en) ?? '', zh: str(x.zh), src: str(x.src), aiGenerated: x.aiGenerated === true }))
    .filter((x) => x.en)
  return {
    packId,
    eid: e.eid,
    slug: e.slug,
    w: e.w,
    ph: str(e.ph),
    zh: str(e.zh) ?? senses[0]?.zh ?? '',
    zhMore: strs(e.zhMore),
    defEn: strs(e.defEn),
    forms: str(e.forms),
    examTags: strs(e.examTags),
    examples,
    collocations: strs(e.collocations),
    cefr: str(e.cefr),
    synonyms: strs(e.synonyms),
    antonyms: strs(e.antonyms),
    wordFamily: strs(e.wordFamily),
    kidZh: str(e.kidZh),
    frq: num(e.frq),
    collins: num(e.collins),
    bnc: num(e.bnc),
    senses,
    bucket: 'new',
    wrong: false,
    wrongCount: 0,
    fav: false,
  }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  actionError.value = ''
  item.value = null
  image.value = ''
  media.value = null
  try {
    await app.boot()
    const db = app.db.value
    if (!db) {
      error.value = '数据库还没准备好'
      return
    }
    const id = eid.value
    if (!id) {
      error.value = '缺少单词标识'
      return
    }
    const list = await listVocabulary(db, { eid: id })
    let found = list[0] ?? null
    if (!found) {
      // 词不在当前包（跨包学习 / 复习 / 旧池迁移）：回退全池 entries，详情页不空
      const entry = await get<PoolEntry>(db, 'entries', id)
      if (entry?.w) found = entryToItem(entry, app.currentPackId.value ?? '')
    }
    if (!found) {
      error.value = '这个词暂时不在你的词库里'
      return
    }
    item.value = found
    const mediaData: WordMedia | null = await getWordMedia(db, id).catch(() => null)
    media.value = mediaData
    image.value = mediaData?.image ?? ''
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

async function toggleFav(v: VocabularyItem): Promise<void> {
  const db = app.db.value
  const packId = app.currentPackId.value ?? v.packId
  if (!db || !packId || busy.value) return
  busy.value = v.eid
  actionError.value = ''
  try {
    await setFavorite(db, { packId, eid: v.eid, fav: !v.fav })
    await load()
  } catch (e) {
    actionError.value = userText(e)
  } finally {
    busy.value = ''
  }
}

function drill(v: VocabularyItem): void {
  const packId = app.currentPackId.value ?? v.packId
  if (!packId) return
  router.push({ name: 'quiz', params: { packId }, query: { kind: 'drill', eids: v.eid } })
}

function back(): void {
  // 有应用内历史就回真实来路（从词汇表或词卡进来都能正确返回）
  backNav.back({ name: 'vocab' })
}

/** 是否从学习流（词卡关「查看详情」）进入：只有这里才显示「接下一个」 */
const fromLearn = computed(() => route.query.from === 'learn')

/** 详情页底部「接下一个」：回到学习流并自动继续（进入下一关 / 下一个单词）。 */
function goNext(): void {
  const packIdParam = String(route.query.packId ?? '')
  if (!packIdParam) {
    router.back()
    return
  }
  const q: Record<string, string> = { autoNext: '1' }
  for (const key of ['kind', 'part', 'skip', 'eids', 'resume'] as const) {
    if (route.query[key]) q[key] = String(route.query[key])
  }
  void router.push({ name: 'card', params: { packId: packIdParam }, query: q })
}

onMounted(load)
// 同页换词（如未来加「上/下一个」或从不同入口复用组件）时 eid 变，必须重新 load，否则停在旧词
watch(() => route.query.eid, (id) => { if (id) void load() })
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          单词详情
          <span class="topbar__sub">{{ sourceName }}</span>
        </div>
      </div>
    </div>

    <div class="content content--word-detail">
      <div v-if="loading" class="stack" role="status" aria-busy="true">
        <div v-for="i in 3" :key="i" class="skeleton" />
        <p class="meta">正在读取单词…</p>
      </div>

      <div v-else-if="error" class="empty" role="alert">
        <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
        <p class="empty__title">没能打开这个单词</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--secondary" type="button" @click="back">返回词汇表</button>
      </div>

      <div v-else-if="item" class="word-detail">
        <p v-if="actionError" class="banner banner--error" role="alert">
          <UIcon name="i-ph-warning-circle-fill" />
          <span>{{ actionError }}</span>
        </p>
        <WordDetailPanel
          :item="item"
          :image="image"
          :word-audio="media?.wordAudio"
          :example-audio="media?.exampleAudio"
          :examples="examples"
          :source-name="sourceName"
          :bucket-label="BUCKET_LABEL[item.bucket]"
          :is-learned="isLearned"
          :show-next="fromLearn"
          @favorite="toggleFav"
          @drill="drill"
          @next="goNext"
        />
      </div>
    </div>
  </section>
</template>
