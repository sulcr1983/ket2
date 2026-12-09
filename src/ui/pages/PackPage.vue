<script setup lang="ts">
/**
 * 内容包详情（原型 jade-v3.html `data-screen="pack"` / spec 12 §4.4 / 契约 §6.3 §6.4）
 *
 * 结构**直接采用原型**（lightbar / content--split / card card--row / ill--packcover /
 * card__title / chip / pack__desc / progress / section-title / link / card--current /
 * part__theme / part__right / part__pct / details / btn--danger），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * - 封面 + 包名 + 版本/状态 chips
 * - 进度（整体）
 * - Part 列表（有 Part）/ 学习说明（无 Part）
 * - 操作：使用（切换当前包）/ 卸载（二次确认，保留学习历史）
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import SheetShell from '@/ui/components/SheetShell.vue'
import { getPackDetail, setCurrentPack, type PackDetailView } from '@/services/content/catalog'
import { listAvailablePacks, type AvailablePack } from '@/services/content/catalog-source'
import { downloadPack } from '@/services/content/download'
import { get } from '@/platform/idb'
import { applyPendingUpdate, discardPendingUpdate, uninstallPack } from '@/services/content/update'

const route = useRoute()
const router = useRouter()
const app = useApp()
const backNav = useBackNav()

const packId = computed(() => String(route.params.packId ?? ''))
const loading = ref(true)
const error = ref('')
const detail = ref<PackDetailView>()
const available = ref<AvailablePack>()
const busy = ref(false)
const confirmUninstall = ref(false)
const pendingUpdate = ref(false)
const packMessage = ref('')

const isCurrent = computed(() => packId.value === app.currentPackId.value)

const overallPct = computed(() => {
  const r = detail.value?.overall.ratio
  return typeof r === 'number' ? Math.round(r * 100) : 0
})

const sizeLine = computed(() => {
  const d = detail.value
  if (!d) return ''
  const parts = d.parts.length > 0 ? ` · ${d.parts.length} 个 Part` : ''
  return `${d.overall.total} 词${parts}`
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    detail.value = await getPackDetail(db, packId.value)
    if (!detail.value) error.value = '这个内容包不在本机，可能已被卸载。'
    const list = await listAvailablePacks(db)
    available.value = list.find((pack) => pack.packId === packId.value)
    pendingUpdate.value = Boolean(
      await get(db, 'backups', `pendingUpdate:${packId.value}`),
    )
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

async function useThis() {
  const db = app.db.value
  if (!db || busy.value) return
  busy.value = true
  try {
    const view = await setCurrentPack(db, packId.value)
    app.applyCurrent(view)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

async function updatePack(): Promise<void> {
  const db = app.db.value
  const target = available.value
  if (!db || !target || busy.value) return
  busy.value = true
  packMessage.value = ''
  try {
    const result = await downloadPack(db, {
      packId: target.packId,
      version: target.version,
      baseUrl: target.baseUrl,
      deferApply: true,
    })
    if (result.reason === 'cellular-confirmation') {
      packMessage.value = '当前不在 Wi-Fi，确认后可用流量下载'
    } else if (result.reason === 'insufficient-space') {
      const need = result.requiredBytes ? `${(result.requiredBytes / 1048576).toFixed(1)} MB` : '未知'
      const free = result.freeBytes ? `${(result.freeBytes / 1048576).toFixed(1)} MB` : '未知'
      packMessage.value = `空间不足：需要 ${need}，可用 ${free}`
    } else if (result.staged) {
      pendingUpdate.value = true
      packMessage.value = '新版本已下载，可立即更新或稍后再说。'
    } else if (result.skipped && result.reason === 'installed') {
      packMessage.value = '已经是最新版本'
    } else {
      await load()
      await app.reloadCurrent()
      packMessage.value = '内容包已更新'
    }
  } catch (e) {
    packMessage.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

async function applyUpdate(): Promise<void> {
  const db = app.db.value
  if (!db || busy.value) return
  busy.value = true
  packMessage.value = ''
  try {
    const result = await applyPendingUpdate(db, packId.value)
    if (!result.applied && result.reason === 'no-staged') {
      packMessage.value = '没有待应用的更新，请重新下载'
    } else {
      pendingUpdate.value = false
      await load()
      await app.reloadCurrent()
      packMessage.value = `已切换到新版本 v${result.version ?? ''}`
    }
  } catch (e) {
    packMessage.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

async function deferUpdate(): Promise<void> {
  const db = app.db.value
  if (!db) return
  await discardPendingUpdate(db, packId.value)
  pendingUpdate.value = false
  packMessage.value = '已稍后处理更新'
}

async function doUninstall() {
  const db = app.db.value
  if (!db || busy.value) return
  busy.value = true
  try {
    await uninstallPack(db, packId.value)
    await app.reloadCurrent()
    confirmUninstall.value = false
    await router.replace({ name: 'packs' })
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

function startLearn() {
  if (!detail.value) return
  if (detail.value.parts.length > 0) {
    router.push({ name: 'parts', params: { packId: packId.value } })
  } else {
    router.push({ name: 'quiz', params: { packId: packId.value }, query: { kind: 'new' } })
  }
}

function openPart(partId: string) {
  router.push({
    name: 'quiz',
    params: { packId: packId.value },
    query: { kind: 'new', part: partId },
  })
}

function back(): void {
  // 有应用内历史就回真实来路（从商店、我的或结果页进来都能正确返回）
  backNav.back({ name: 'packs' })
}

/** Part 主题：服务给的是内部标识（如 ket-core），转成用户能看的中文 */
function partTheme(p: { theme?: string }): string {
  const t = p.theme
  if (!t) return '核心词'
  if (t.includes('core')) return '核心词'
  if (t.includes('phrase')) return '短语'
  if (t.includes('academic')) return '学术词'
  if (t.includes('topic')) return '主题词'
  return '词汇'
}

onMounted(load)
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">内容包</div>
        <button
          v-if="detail"
          class="iconbtn iconbtn--plain"
          type="button"
          aria-label="卸载"
          @click="confirmUninstall = true"
        >
          <UIcon name="i-ph-trash" />
        </button>
      </div>
    </div>

    <div v-if="loading" class="content">
      <div class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 3" :key="i" class="skeleton" />
        <p class="meta">正在读取内容包…</p>
      </div>
    </div>

    <div v-else-if="error" class="content">
      <div class="empty">
        <p class="empty__title">内容包没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="load">重试</button>
      </div>
    </div>

    <div v-else-if="detail" class="content content--split">
      <div class="col-a">
        <section class="card card--row">
          <img class="ill--packcover" src="/assets/generated/pack@2x.webp" alt="" />
          <span class="grow">
            <span class="card__title">{{ detail.pack.name ?? packId }}</span>
            <span class="row">
              <span class="chip">v{{ detail.pack.version }}</span>
              <span class="chip chip--mint">{{ isCurrent ? '正在使用' : '已安装' }}</span>
            </span>
            <span class="pack__desc">{{ sizeLine }}</span>
          </span>
        </section>

        <section class="card">
          <div class="row row--between">
            <b>整体进度</b>
            <b>{{ overallPct }}%</b>
          </div>
          <div class="progress">
            <div class="progress__fill" :style="{ '--p': overallPct + '%' }" />
          </div>
          <p class="meta">已学 {{ detail.overall.seen }} / {{ detail.overall.total }} 词</p>
        </section>
      </div>

      <div class="col-b">
        <template v-if="detail.parts.length">
          <div class="row row--between">
            <p class="section-title">Part 列表</p>
            <button
              class="link"
              type="button"
              @click="router.push({ name: 'parts', params: { packId } })"
            >
              查看全部
              <UIcon name="i-ph-caret-right" />
            </button>
          </div>

          <button
            v-for="p in detail.parts"
            :key="p.partId"
            class="card card--row"
            :class="{ 'card--current': !p.done && p.seen > 0 }"
            type="button"
            @click="openPart(p.partId)"
          >
            <span class="grow">
              <b>{{ p.name }}</b>
              <span class="part__theme">{{ partTheme(p) }}</span>
            </span>
            <span class="stack stack--sm part__right">
              <span class="chip" :class="p.done || p.seen > 0 ? 'chip--mint' : ''">
                {{ p.done ? '已完成' : p.seen > 0 ? '进行中' : '未开始' }}
              </span>
              <span class="part__pct">{{ Math.round(p.ratio * 100) }}%</span>
            </span>
          </button>
        </template>

        <template v-else>
          <p class="section-title">学习说明</p>
          <section class="card">
            <p class="muted">这个词库不分 Part，一次学完。</p>
          </section>
        </template>

        <section class="card">
          <details class="details">
            <summary>版本与更新说明</summary>
            <p class="meta">
              v{{ detail.pack.version }}：内容包版本不可变，更新会升版本号；旧版本保留可回滚。
            </p>
          </details>
        </section>

        <section v-if="available?.state === 'needsUpdate' || pendingUpdate" class="card stack stack--sm">
          <span class="card__title">有新版本</span>
          <p class="meta">
            目录版本 v{{ available?.version }}。更新会先下载暂存，切换前保留旧版快照。
          </p>
          <div class="row">
            <button
              v-if="pendingUpdate"
              class="btn btn--primary btn--sm"
              type="button"
              :disabled="busy"
              @click="applyUpdate"
            >
              {{ busy ? '更新中…' : '立即更新' }}
            </button>
            <button
              v-if="pendingUpdate"
              class="btn btn--secondary btn--sm"
              type="button"
              :disabled="busy"
              @click="deferUpdate"
            >
              稍后
            </button>
            <button
              v-else
              class="btn btn--secondary btn--sm"
              type="button"
              :disabled="busy"
              @click="updatePack"
            >
              {{ busy ? '下载中…' : '下载更新' }}
            </button>
          </div>
          <p v-if="packMessage" class="meta">{{ packMessage }}</p>
        </section>

        <button v-if="isCurrent" class="btn btn--primary btn--block" type="button" @click="startLearn">
          继续学习
        </button>
        <button
          v-else
          class="btn btn--primary btn--block"
          type="button"
          :disabled="busy"
          @click="useThis"
        >
          {{ busy ? '切换中…' : '使用这个词库' }}
        </button>

        <button class="btn btn--danger btn--block" type="button" @click="confirmUninstall = true">
          卸载内容包
        </button>

        <!-- 危险操作走 Sheet（spec 14 §3.9）：写明影响与可恢复方式 -->
        <SheetShell v-model:open="confirmUninstall" title="卸载内容包">
          <span class="card__title">卸载「{{ detail.pack.name ?? packId }}」？</span>
          <p class="meta">
            只删除这个词库的文件，学习记录会保留。卸载后可以随时在词库商店重新安装恢复。
          </p>
          <div class="row">
            <button
              class="btn btn--danger btn--sm grow"
              type="button"
              :disabled="busy"
              @click="doUninstall"
            >
              {{ busy ? '卸载中…' : '确定卸载' }}
            </button>
            <button
              class="btn btn--secondary btn--sm"
              type="button"
              :disabled="busy"
              @click="confirmUninstall = false"
            >
              取消
            </button>
          </div>
        </SheetShell>
      </div>
    </div>
  </section>
</template>
