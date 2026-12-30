<script setup lang="ts">
/**
 * 查词（D-242）：全词池只读查询；命中后复用 WordDetailPanel 展示完整详情。
 *
 * 口径：
 * - 数据源只有 lookupWord（只读 entries 全池），不写学习数据；
 * - 收藏沿用 setFavorite 的现有口径——收藏到当前词库，目标包未覆盖时明确提示，不新建 store；
 * - 查词页不进入学习队列，不改变原有学习流程。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import WordDetailPanel from '@/ui/components/WordDetailPanel.vue'
import { lookupWord, type WordLookupResult } from '@/services/reading/lookup'
import { listFavorites, listVocabulary, setFavorite, type VocabularyItem } from '@/services/learning/library'
import { getWordMedia, type WordMedia } from '@/services/content/media'
import { userText } from '@/ui/composables/errorText'
import { showAppToast } from '@/ui/composables/appToast'
import type { PoolEntry } from '@/core/pack'

const app = useApp()
/** 词池可用性直接复用 useApp 的首启资源状态（D-204）：判断必须以「本地词池是否可用」为主，而非网络状态。 */
const { poolReady, preparing, prepareError } = app
const router = useRouter()
const backNav = useBackNav()

const keyword = ref('')
const busy = ref(false)
const message = ref('')
const result = ref<WordLookupResult | null>(null)
const image = ref('')
const media = ref<WordMedia | null>(null)
const fav = ref(false)
/** 命中词是否属于当前词库包：决定「加入复习」可用还是提示先添加（D-242） */
const inPack = ref(false)

const entry = computed<PoolEntry | undefined>(() => result.value?.entry)

/** PoolEntry → VocabularyItem：只读展示所需字段，缺失留空，不伪造 */
const detailItem = computed<VocabularyItem | null>(() => {
  const e = entry.value
  if (!e) return null
  const strs = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  const rawEx = Array.isArray(e.examples) ? (e.examples as Array<Record<string, unknown>>) : []
  return {
    packId: app.currentPackId.value ?? '',
    eid: e.eid,
    slug: typeof e.slug === 'string' ? e.slug : undefined,
    w: e.w,
    ph: typeof e.ph === 'string' ? e.ph : '',
    zh: typeof e.zh === 'string' ? e.zh : e.senses?.[0]?.zh ?? '',
    zhMore: strs(e.zhMore),
    defEn: strs(e.defEn),
    forms: typeof e.forms === 'string' ? e.forms : '',
    examTags: strs(e.examTags),
    cefr: typeof e.cefr === 'string' ? e.cefr : '',
    collocations: strs(e.collocations),
    synonyms: strs(e.synonyms),
    antonyms: strs(e.antonyms),
    wordFamily: strs(e.wordFamily),
    frq: typeof e.frq === 'string' || typeof e.frq === 'number' ? e.frq : undefined,
    collins: typeof e.collins === 'string' || typeof e.collins === 'number' ? e.collins : undefined,
    bnc: typeof e.bnc === 'string' || typeof e.bnc === 'number' ? e.bnc : undefined,
    kidZh: typeof e.kidZh === 'string' ? e.kidZh : '',
    examples: rawEx
      .map((x) => ({
        en: typeof x.en === 'string' ? x.en : '',
        zh: typeof x.zh === 'string' ? x.zh : '',
        src: typeof x.src === 'string' ? x.src : '',
        aiGenerated: x.aiGenerated === true,
      }))
      .filter((x) => x.en),
    bucket: 'new',
    wrong: false,
    wrongCount: 0,
    fav: fav.value,
  }
})

const examples = computed(() =>
  (detailItem.value?.examples ?? []).slice(0, 4).map((x) => ({ en: x.en, zh: x.zh, ai: x.aiGenerated })),
)
const sourceName = computed(() => app.pool.value?.ver ? `全词池 ${app.pool.value.ver}` : '全词池')
/** 词池可用时给真实词数；未就绪时绝不给虚假数字（问题02：不再回退硬编码 24,079）。 */
const poolLabel = computed(() => {
  const count = app.pool.value?.count
  if (typeof count === 'number') return `全词池 ${count.toLocaleString()} 词`
  return preparing.value ? '词池准备中' : '全词池'
})

async function search(): Promise<void> {
  const kw = keyword.value.trim()
  message.value = ''
  result.value = null
  image.value = ''
  media.value = null
  fav.value = false
  if (!kw) return
  // 问题02：词池未就绪时区分「准备中 / 准备失败 / 已有本地词池」，绝不误报「词条不存在」。
  // 已有本地词池（poolReady）时照常查询，保证断网也能离线查词。
  if (!poolReady.value) {
    if (preparing.value) {
      message.value = '正在准备词典，请稍候…'
      return
    }
    message.value = prepareError.value
      ? '词典暂时不可用，请检查网络后重试。'
      : '词典还没准备好，请稍后再试。'
    return
  }
  const db = app.db.value
  if (!db) return
  busy.value = true
  try {
    const r = await lookupWord(db, kw)
    result.value = r
    if (r.status === 'missing') return
    const e = r.entry as PoolEntry
    const mediaData: WordMedia | null = await getWordMedia(db, e.eid).catch(() => null)
    media.value = mediaData
    image.value = mediaData?.image ?? ''
    // 命中词是否属于当前词库包：决定「加入复习」可用还是提示先添加（D-242）
    const currentId = app.currentPackId.value
    inPack.value = false
    if (currentId) {
      const packItems = await listVocabulary(db, { packId: currentId }).catch(() => [])
      inPack.value = packItems.some((i) => i.eid === e.eid)
      const favs = await listFavorites(db, { packId: currentId })
      fav.value = favs.some((i) => i.eid === e.eid)
    }
  } catch (e) {
    message.value = userText(e, '查词失败')
  } finally {
    busy.value = false
  }
}

async function toggleFavorite(item: VocabularyItem): Promise<void> {
  const db = app.db.value
  const packId = app.currentPackId.value
  if (!db || !packId || busy.value) return
  busy.value = true
  message.value = ''
  try {
    await setFavorite(db, { packId, eid: item.eid, fav: !fav.value })
    fav.value = !fav.value
    showAppToast(fav.value ? '已收藏到当前词库' : '已取消收藏', fav.value ? 'ok' : 'info')
  } catch (e) {
    showAppToast(`没能收藏：${userText(e)}`, 'error')
  } finally {
    busy.value = false
  }
}

function drill(item: VocabularyItem): void {
  const packId = app.currentPackId.value
  if (!packId) return
  // 包外词不在当前学习队列，直接跳转会进空态；与收藏口径一致，先提示添加（D-242）
  if (!inPack.value) {
    message.value = '这个词还不在当前词库里，先收藏（加入当前词库）后再复习。'
    return
  }
  router.push({ name: 'quiz', params: { packId }, query: { kind: 'drill', eids: item.eid } })
}

/** 词池准备失败后的显式重试（复用 useApp.retryPrepare，重试并刷新当前包/词池元信息）。 */
async function retryPrepare(): Promise<void> {
  message.value = ''
  await app.retryPrepare()
}

onMounted(() => app.boot())
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="backNav.back({ name: 'home' })">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          查单词
          <span class="topbar__sub">{{ poolLabel }}</span>
        </div>
      </div>
    </div>

    <div class="content">
      <label class="search">
        <UIcon name="i-ph-magnifying-glass" />
        <input
          v-model="keyword"
          class="input"
          type="search"
          placeholder="输入英文单词或中文释义"
          aria-label="输入英文单词或中文释义"
          autocomplete="off"
          @keyup.enter="search"
        />
        <button class="btn btn--primary btn--sm" type="button" :disabled="busy || !keyword.trim()" @click="search">
          {{ busy ? '查询中' : '查词' }}
        </button>
      </label>

      <!-- 问题02：词池未就绪时的明确状态——准备中提示 / 失败可重试；不误导为「词条不存在」 -->
      <div
        v-if="!poolReady && (preparing || prepareError)"
        class="banner"
        :class="prepareError ? 'banner--error' : 'banner--ok'"
        role="status"
      >
        <UIcon name="i-ph-info" />
        <span class="grow">{{ preparing ? '正在准备词典，请稍候…' : '词典暂时不可用，检查网络后重试。' }}</span>
        <button v-if="prepareError" class="btn btn--secondary btn--sm" type="button" @click="retryPrepare">
          重试
        </button>
      </div>

      <p v-if="message" class="meta" role="status">{{ message }}</p>

      <div v-if="result?.status === 'missing'" class="card" role="status">
        <p class="card__title">没找到这个词</p>
        <p class="meta">词池里暂时没有 “{{ result.word }}”，换个写法试试。</p>
      </div>

      <WordDetailPanel
        v-if="detailItem"
        :item="detailItem"
        :image="image"
        :word-audio="media?.wordAudio"
        :example-audio="media?.exampleAudio"
        :examples="examples"
        :source-name="sourceName"
        bucket-label="只读查询"
        @favorite="toggleFavorite"
        @drill="drill"
      />

      <div v-else-if="!result" class="card card--tint">
        <p class="card__title">查生词，看详细释义</p>
        <p class="meta">输入单词，查看释义、词形和例句。</p>
      </div>
    </div>
  </section>
</template>
