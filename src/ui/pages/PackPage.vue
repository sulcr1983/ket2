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
  router.push({ name: 'packs' })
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
      <div class="empty">
        <p class="empty__title">正在读取内容包…</p>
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

        <div v-if="confirmUninstall" class="card card--tint stack stack--sm">
          <p class="meta">卸载只删除词库文件，学习记录会保留。确定卸载？</p>
          <div class="row">
            <button
              class="btn btn--danger btn--sm"
              type="button"
              :disabled="busy"
              @click="doUninstall"
            >
              {{ busy ? '卸载中…' : '确定卸载' }}
            </button>
            <button
              class="btn btn--secondary btn--sm"
              type="button"
              @click="confirmUninstall = false"
            >
              取消
            </button>
          </div>
        </div>
        <button
          v-else
          class="btn btn--danger btn--block"
          type="button"
          @click="confirmUninstall = true"
        >
          卸载内容包
        </button>
      </div>
    </div>
  </section>
</template>
