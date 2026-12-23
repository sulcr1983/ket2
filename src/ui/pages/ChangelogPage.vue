<script setup lang="ts">
/**
 * 更新记录（D-258 / spec 14 §3.9）
 *
 * - 数据源：先渲染内置 APP_CHANGELOG，再拉服务器 /content/changelog.json 替换；
 *   远端失败时保留内置并标注来源（离线回退）。
 * - 服务器最新版本高于当前应用：显示 .banner--warn + 「检查更新」主按钮，
 *   沿用 runUpdateCheck() 的自动更新流程（D-103：不出现「立即更新 / 稍后」）。
 * - 样式全部来自 components.css / patterns.css，本页不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  APP_CHANGELOG,
  compareVersion,
  fetchRemoteChangelog,
  type ChangelogEntry,
} from '@/shell/changelog'
import { getAppInfo } from '@/services/system/app-info'
import { runUpdateCheck, useUpdateCheck } from '@/ui/composables/updateCheck'

const HISTORY_PAGE = 6

const router = useRouter()
const { checking } = useUpdateCheck()

const localVersion = getAppInfo().version ?? '0.0.0'
const entries = ref<ChangelogEntry[]>([...APP_CHANGELOG])
const loading = ref(true)
const source = ref<'server' | 'builtin'>('builtin')
const historyLimit = ref(HISTORY_PAGE)

const latestLog = computed(() => entries.value[0])
const historyLogs = computed(() => entries.value.slice(1))
const visibleHistory = computed(() => historyLogs.value.slice(0, historyLimit.value))
const hiddenHistoryCount = computed(() => Math.max(0, historyLogs.value.length - historyLimit.value))
const hasMoreHistory = computed(() => hiddenHistoryCount.value > 0)
const remoteNewer = computed(
  () => compareVersion(latestLog.value?.version ?? localVersion, localVersion) > 0,
)
const sourceText = computed(() => {
  if (loading.value) return '正在获取服务器最新记录…'
  if (source.value === 'server') return `数据来源：服务器最新记录 · 最新 v${latestLog.value.version}`
  return '数据来源：内置回退（离线或服务器暂不可用）'
})

async function load(): Promise<void> {
  loading.value = true
  const remote = await fetchRemoteChangelog()
  if (remote && remote.length > 0) {
    entries.value = remote
    source.value = 'server'
  }
  loading.value = false
}

function back(): void {
  router.push({ name: 'me' })
}

function showMore(): void {
  historyLimit.value += HISTORY_PAGE
}

async function checkUpdate(): Promise<void> {
  await runUpdateCheck()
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
        <div class="topbar__title">更新记录</div>
      </div>
    </div>

    <div class="content content--changelog">
      <section class="card card--tint changelog-overview" aria-label="版本概览">
        <div class="row row--between">
          <span class="card__title">版本概览</span>
          <span class="chip chip--mint">当前 v{{ localVersion }}</span>
        </div>
        <p class="meta changelog-source" role="status" aria-live="polite">
          <UIcon
            v-if="source === 'server'"
            name="i-ph-cloud-arrow-up"
            class="changelog-source__icon"
          />
          <UIcon v-else name="i-ph-wifi-slash" class="changelog-source__icon" />
          <span>{{ sourceText }}</span>
        </p>
        <div v-if="remoteNewer" class="banner banner--warn changelog-banner" role="status">
          <UIcon name="i-ph-sparkle" class="changelog-banner__icon" />
          <span class="grow">
            服务器已有新版本 v{{ latestLog.version }}，当前是 v{{ localVersion }}。
          </span>
          <button
            class="btn btn--primary btn--sm"
            type="button"
            :disabled="checking"
            @click="checkUpdate"
          >
            {{ checking ? '正在检查…' : '检查更新' }}
          </button>
        </div>
        <p v-else-if="!loading" class="meta">已是最新版本。</p>
      </section>

      <section v-if="latestLog" class="card changelog-latest" aria-label="最新版本">
        <div class="row row--between">
          <span class="chip chip--mint">v{{ latestLog.version }}</span>
          <span class="meta">{{ latestLog.date }}</span>
        </div>
        <h2 class="changelog-title">{{ latestLog.title }}</h2>
        <ul class="changelog-items">
          <li v-for="item in latestLog.items" :key="item" class="changelog-item">
            <UIcon name="i-ph-sparkle" class="changelog-item__icon" />
            <span>{{ item }}</span>
          </li>
        </ul>
      </section>

      <section v-if="historyLogs.length" class="changelog-history" aria-label="历史版本">
        <h2 class="section-title">历史版本（{{ historyLogs.length }}）</h2>
        <div class="changelog-history__list">
          <details
            v-for="entry in visibleHistory"
            :key="entry.version"
            class="card changelog-entry"
          >
            <summary class="changelog-entry__summary">
              <span class="chip chip--outline changelog-entry__chip">v{{ entry.version }}</span>
              <span class="changelog-entry__title">{{ entry.title }}</span>
              <span class="meta changelog-entry__date">{{ entry.date }}</span>
              <UIcon name="i-ph-caret-right" class="changelog-entry__chevron" />
            </summary>
            <ul class="changelog-items">
              <li v-for="item in entry.items" :key="item" class="changelog-item">
                <UIcon name="i-ph-check" class="changelog-item__icon" />
                <span>{{ item }}</span>
              </li>
            </ul>
          </details>
        </div>
        <button
          v-if="hasMoreHistory"
          class="btn btn--secondary btn--sm changelog-more"
          type="button"
          @click="showMore"
        >
          显示更多历史版本（还有 {{ hiddenHistoryCount }} 个）
        </button>
      </section>
    </div>
  </section>
</template>
