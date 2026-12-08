<script setup lang="ts">
/**
 * 内容包详情（spec 12 §4.4 / 契约 §6.3 §6.4）
 * - 封面 + 包名 + 阶段/版本
 * - 进度（整体）
 * - Part 列表（有 Part 时）/ 学习说明 + 开始（无 Part 时）
 * - 操作：使用（切换当前包）/ 卸载（二次确认，保留学习历史）
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppBar from '@/ui/components/AppBar.vue'
import AppStateView from '@/ui/components/AppStateView.vue'
import { useApp } from '@/ui/composables/useApp'
import { getPackDetail, setCurrentPack, type PackDetailView } from '@/services/content/catalog'
import { uninstallPack } from '@/services/content/update'

const route = useRoute()
const router = useRouter()
const app = useApp()

const packId = computed(() => String(route.params.packId ?? ''))
const loading = ref(true)
const error = ref('')
const detail = ref<PackDetailView>()
const busy = ref(false)
const confirmUninstall = ref(false)

const isCurrent = computed(() => packId.value === app.currentPackId.value)
const meta = computed(() => (packId.value === app.currentPackId.value ? app.packMeta.value : undefined))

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
    router.push({ name: 'guide', params: { packId: packId.value } })
  }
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
  <div class="page">
    <AppBar back title="内容包" />

    <AppStateView v-if="loading" state="loading" />
    <AppStateView v-else-if="error" state="error" :error-detail="error" @retry="load" />

    <div v-else-if="detail" class="body">
      <section class="hero">
        <img class="hero__cover" src="/assets/generated/pack@2x.webp" alt="" />
        <span class="hero__text">
          <span class="hero__name">{{ detail.pack.name ?? packId }}</span>
          <span class="hero__meta">{{ sizeLine }} · v{{ detail.pack.version }}</span>
          <span class="hero__chips">
            <span v-if="isCurrent" class="chip chip--mint">正在使用</span>
            <span v-else class="chip">已安装</span>
          </span>
        </span>
      </section>

      <section class="card">
        <div class="row row--between">
          <span class="card__title">整体进度</span>
          <span class="card__num">{{ overallPct }}%</span>
        </div>
        <div class="bar"><span class="bar__fill" :style="{ width: overallPct + '%' }" /></div>
        <p class="meta">已学 {{ detail.overall.seen }} / {{ detail.overall.total }} 词</p>
      </section>

      <!-- 有 Part -->
      <section v-if="detail.parts.length" class="parts">
        <div class="row row--between">
          <span class="card__title">Part 列表</span>
          <button class="link" type="button" @click="router.push({ name: 'parts', params: { packId } })">
            查看全部
            <UIcon name="i-ph-caret-right" />
          </button>
        </div>
        <button
          v-for="p in detail.parts"
          :key="p.partId"
          class="part"
          type="button"
          @click="router.push({ name: 'guide', params: { packId } })"
        >
          <span class="part__text">
            <span class="part__name">{{ p.name }}</span>
            <span class="part__sub">{{ partTheme(p) }}</span>
          </span>
          <span class="part__right">
            <span class="part__pct">{{ Math.round(p.ratio * 100) }}%</span>
            <span v-if="p.done" class="chip chip--mint">已完成</span>
            <span v-else class="chip">{{ p.seen > 0 ? '进行中' : '未开始' }}</span>
          </span>
        </button>
      </section>

      <!-- 无 Part -->
      <section v-else class="card">
        <span class="card__title">学习说明</span>
        <p class="muted">这个词库不分 Part，一次学完。</p>
      </section>

      <section class="actions">
        <button v-if="isCurrent" class="btn btn--primary" type="button" @click="startLearn">
          继续学习
        </button>
        <button v-else class="btn btn--primary" type="button" :disabled="busy" @click="useThis">
          {{ busy ? '切换中…' : '使用这个词库' }}
        </button>

        <button v-if="!confirmUninstall" class="btn btn--ghost" type="button" @click="confirmUninstall = true">
          卸载内容包
        </button>
        <div v-else class="danger">
          <p class="danger__text">卸载只删除词库文件，**学习记录会保留**。确定卸载？</p>
          <div class="danger__row">
            <button class="btn btn--danger" type="button" :disabled="busy" @click="doUninstall">
              {{ busy ? '卸载中…' : '确定卸载' }}
            </button>
            <button class="btn btn--ghost" type="button" @click="confirmUninstall = false">取消</button>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1 1 auto;
  padding: var(--space-4) var(--page-pad) var(--space-6);
  overflow-y: auto;
}

.hero {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-card);
  background: var(--color-accent-mint-container);
}

.hero__cover {
  width: 96px;
  height: 96px;
  object-fit: contain;
  flex: 0 0 auto;
}

.hero__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.hero__name {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.hero__meta {
  font-size: var(--fs-meta);
  color: var(--color-text-muted);
}

.hero__chips {
  display: flex;
  gap: var(--space-1);
  margin-top: 2px;
}

.card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.card__title {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.card__num {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-primary);
}

.row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.row--between {
  justify-content: space-between;
}

.bar {
  height: 8px;
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  overflow: hidden;
}

.bar__fill {
  display: block;
  height: 100%;
  min-width: 6px;
  border-radius: var(--radius-pill);
  background: var(--color-primary);
}

.meta,
.muted {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.parts {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.part {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  width: 100%;
  padding: var(--space-3);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  text-align: left;
  cursor: pointer;
}

.part__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.part__name {
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.part__sub {
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
}

.part__right {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: 0 0 auto;
}

.part__pct {
  font-size: var(--fs-meta);
  font-weight: var(--fw-bold);
  color: var(--color-text-muted);
}

.chip {
  padding: 2px var(--space-2);
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  color: var(--color-text-muted);
}

.chip--mint {
  background: var(--color-accent-mint-container);
  color: var(--color-primary);
}

.link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  cursor: pointer;
}

.actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.btn {
  min-height: var(--tap-min);
  padding: 0 var(--space-5);
  border: 1px solid transparent;
  border-radius: var(--radius-pill);
  font-size: var(--fs-body);
  font-weight: var(--fw-bold);
  cursor: pointer;
}

.btn--primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.btn--ghost {
  background: transparent;
  border-color: var(--color-line);
  color: var(--color-text-muted);
}

.btn--danger {
  background: var(--color-coral-700);
  color: #fff;
}

.btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.danger {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius-card);
  background: var(--color-accent-coral-container, var(--color-surface-muted));
}

.danger__text {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-muted);
  line-height: 1.5;
}

.danger__row {
  display: flex;
  gap: var(--space-2);
}
</style>
