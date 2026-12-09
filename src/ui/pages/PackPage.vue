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
import { partTheme } from '@/ui/composables/partTheme'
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
/** 未安装包的安装状态（FE-010） */
const installing = ref(false)
const installPct = ref(0)
const installError = ref('')
let installController: AbortController | null = null

const isCurrent = computed(() => packId.value === app.currentPackId.value)
const isAvailable = computed(
  () => !detail.value && available.value?.state === 'available',
)

const availableSizeLine = computed(() => {
  const a = available.value
  if (!a) return ''
  const size =
    a.rawBytes <= 0
      ? ''
      : a.rawBytes >= 1048576
        ? ` · ${(a.rawBytes / 1048576).toFixed(1)} MB`
        : ` · ${Math.max(1, Math.round(a.rawBytes / 1024))} KB`
  const parts = a.partCount ? ` · ${a.partCount} 个 Part` : ''
  return `${a.count} 词${parts}${size}`
})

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
    const list = await listAvailablePacks(db)
    available.value = list.find((pack) => pack.packId === packId.value)
    // 未安装包也有详情：从在线目录取元信息；只有目录里也没有时才报错。
    if (!detail.value && !available.value) {
      error.value = '这个内容包不在本机，目录里也没有找到。'
    }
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
    // D-109：显式切换当前词库后回首页，主卡立即显示新包。
    await router.replace({ name: 'home' })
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

/** 未安装包从详情直接安装：进度可见，失败可重试。 */
async function installFromDetail(): Promise<void> {
  const db = app.db.value
  const target = available.value
  if (!db || !target || installing.value) return
  installing.value = true
  installPct.value = 0
  installError.value = ''
  packMessage.value = ''
  installController = new AbortController()
  try {
    const result = await downloadPack(db, {
      packId: target.packId,
      version: target.version,
      baseUrl: target.baseUrl,
      signal: installController.signal,
      onProgress: (p) => {
        if (typeof p.total !== 'number' || p.total <= 0) return
        const ratio = p.received / p.total
        // D-112：下载阶段 0–90%，entries 写入阶段 90–99%
        installPct.value =
          p.phase === 'entries'
            ? 90 + Math.min(9, Math.round(ratio * 9))
            : Math.min(90, Math.round(ratio * 90))
      },
    })
    if (result.reason === 'cellular-confirmation') {
      installError.value = '当前不在 Wi-Fi，确认后可用流量下载'
    } else if (result.reason === 'insufficient-space') {
      const need = result.requiredBytes ? `${(result.requiredBytes / 1048576).toFixed(1)} MB` : '未知'
      const free = result.freeBytes ? `${(result.freeBytes / 1048576).toFixed(1)} MB` : '未知'
      installError.value = `空间不足：需要 ${need}，可用 ${free}`
    } else {
      installPct.value = 100
      await load()
      await app.reloadCurrent()
      packMessage.value = `已安装「${target.name}」`
    }
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      installError.value = '已取消安装，没有写入任何内容。'
    } else {
      installError.value = e instanceof Error ? e.message : String(e)
    }
  } finally {
    installing.value = false
    installController = null
  }
}

/** 取消下载：中止 fetch，已下载字节不写库，不产生半装。 */
function cancelInstall(): void {
  installController?.abort()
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

onMounted(load)
</script>

<template>
  <section class="screen">
    <div class="hero hero--img hero--pack">
      <div class="topbar">
        <button class="btn btn--secondary btn--sm" type="button" aria-label="返回词库商店" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
          返回
        </button>
        <div class="topbar__title">内容包</div>
        <button
          v-if="detail"
          class="iconbtn"
          type="button"
          aria-label="卸载"
          @click="confirmUninstall = true"
        >
          <UIcon name="i-ph-trash" />
        </button>
      </div>
      <div class="hero__body">
        <div class="hero__text">
          <p class="hero__meta">下载后可离线学习 · 学习记录保存在本机</p>
        </div>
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
            <span class="row row--wrap">
              <span class="chip">v{{ detail.pack.version }}</span>
              <span class="chip chip--mint">{{ isCurrent ? '正在使用' : '已安装' }}</span>
              <span v-if="available?.stage" class="chip chip--outline">
                {{ available.stage }} · {{ available.category }}
              </span>
            </span>
            <span class="pack__desc">{{ sizeLine }}</span>
            <span v-if="available?.intro" class="pack__intro">{{ available.intro }}</span>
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
              <span class="part__theme">{{ partTheme(p.theme) }}</span>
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

        <button class="btn btn--secondary btn--block" type="button" @click="back">
          返回词库商店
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

    <!-- 未安装：从在线目录展示元信息并允许直接安装（FE-010） -->
    <div v-else-if="isAvailable && available" class="content content--split">
      <div class="col-a">
        <section class="card card--row">
          <img class="ill--packcover" src="/assets/generated/pack@2x.webp" alt="" />
          <span class="grow">
            <span class="card__title">{{ available.name }}</span>
            <span class="row row--wrap">
              <span class="chip">v{{ available.version }}</span>
              <span class="chip chip--outline">未安装</span>
              <span v-if="available.stage" class="chip chip--outline">
                {{ available.stage }} · {{ available.category }}
              </span>
            </span>
            <span class="pack__desc">{{ availableSizeLine }}</span>
            <span v-if="available.intro" class="pack__intro">{{ available.intro }}</span>
          </span>
        </section>

        <section class="card">
          <span class="card__title">安装后</span>
          <p class="meta">下载一次后离线也能学；安装只增加词库文件，不会清空已有学习记录。</p>
        </section>
      </div>

      <div class="col-b">
        <section class="card stack stack--sm">
          <span class="card__title">安装这个词库</span>
          <p class="meta">{{ availableSizeLine }}。安装后可查看 Part 并开始学习。</p>
          <div class="progress">
            <div class="progress__fill" :style="{ '--p': installPct + '%' }" />
          </div>
          <p v-if="installError" class="banner banner--error" role="alert">{{ installError }}</p>
          <button
            v-if="installing"
            class="btn btn--secondary btn--block"
            type="button"
            @click="cancelInstall"
          >
            取消安装（{{ installPct }}%）
          </button>
          <button
            v-else
            class="btn btn--primary btn--block"
            type="button"
            @click="installFromDetail"
          >
            安装
          </button>
          <button class="btn btn--secondary btn--block" type="button" @click="back">
            返回词库商店
          </button>
        </section>
      </div>
    </div>
  </section>
</template>
