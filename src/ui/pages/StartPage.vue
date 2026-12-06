<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { localDayKey } from '@/kernel/day'
import { createOpId } from '@/kernel/opid'
import type { PoolEntry } from '@/core/pack'
import {
  getCard,
  getInstalledPack,
  getPackEntries,
  type PackRecord,
} from '@/services/content/read'
import { installPackFromUrl } from '@/services/content/install'
import { submitFirstAnswer } from '@/services/learning/answer'
import { appDb, getOrCreateDeviceId } from '@/services/system/db'
import { readStorageStatus } from '@/services/system/status'

const PACK_ID = 'ket-core'
const pack = ref<PackRecord>()
const entry = ref<PoolEntry>()
const entries = ref<PoolEntry[]>([])
const card = ref<Record<string, unknown>>()
const options = ref<string[]>([])
const correctOption = ref('')
const phase = ref<'loading' | 'idle' | 'installing' | 'ready' | 'error'>('loading')
const answered = ref(false)
const correct = ref<boolean | null>(null)
const message = ref('')
const storageCards = ref(0)
const opId = ref('')
const db = ref<IDBDatabase>()

const stateLabels = ['New', 'Learning', 'Review', 'Relearning']

function optionOf(item: PoolEntry): string {
  return item.senses?.[0]?.zh ?? item.zh ?? item.w
}

function buildOptions(current: PoolEntry, all: PoolEntry[]): string[] {
  const answer = optionOf(current)
  const distractors = [...new Set(
    all
      .filter((item) => item.eid !== current.eid)
      .map(optionOf)
      .filter((text) => text && text !== answer),
  )].slice(0, 3)
  return [answer, ...distractors].sort(() => Math.random() - 0.5)
}

async function load() {
  phase.value = 'loading'
  message.value = ''
  try {
    const database = await appDb()
    db.value = database
    const installedPack = await getInstalledPack(database, PACK_ID)
    const status = await readStorageStatus()
    storageCards.value = status.cards
    pack.value = installedPack
    if (!installedPack) {
      phase.value = 'idle'
      return
    }
    const loadedEntries = await getPackEntries(database, installedPack)
    entries.value = loadedEntries
    entry.value = loadedEntries[0]
    if (!entry.value) {
      phase.value = 'error'
      message.value = '词库包没有可用词条'
      return
    }
    correctOption.value = optionOf(entry.value)
    options.value = buildOptions(entry.value, loadedEntries)
    card.value = await getCard(database, `w:${PACK_ID}:${entry.value.eid}`)
    answered.value = Boolean(card.value)
    phase.value = 'ready'
  } catch (error) {
    phase.value = 'error'
    message.value = error instanceof Error ? error.message : '初始化失败'
  }
}

async function install() {
  if (!db.value || phase.value === 'installing') return
  phase.value = 'installing'
  message.value = '正在校验并安装真实词库…'
  try {
    await installPackFromUrl(db.value)
    await load()
  } catch (error) {
    phase.value = 'error'
    message.value = error instanceof Error ? error.message : '安装失败'
  }
}

async function answer(option: string) {
  if (!db.value || !entry.value || answered.value || phase.value !== 'ready') return
  const isCorrect = option === correctOption.value
  try {
    const deviceId = await getOrCreateDeviceId(db.value)
    opId.value ||= createOpId(deviceId)
    const result = await submitFirstAnswer(db.value, {
      packId: PACK_ID,
      eid: entry.value.eid,
      correct: isCorrect,
      opId: opId.value,
      deviceId,
      wordDayKey: `wordDay:${PACK_ID}:${localDayKey()}`,
    })
    card.value = result.card
    correct.value = isCorrect
    answered.value = true
    storageCards.value = (await readStorageStatus()).cards
    message.value = result.duplicate ? '重复提交已忽略' : '首答已写入'
  } catch (error) {
    message.value = error instanceof Error ? error.message : '提交失败'
  }
}

function stateText(): string {
  const state = Number(card.value?.state)
  return stateLabels[state] ?? 'Unknown'
}

function dueText(): string {
  const due = card.value?.due
  return typeof due === 'string' ? new Date(due).toLocaleString('zh-CN') : '—'
}

onMounted(load)
</script>

<template>
  <main class="min-h-dvh bg-[var(--app-bg)] px-6 py-10 text-[var(--app-ink)]">
    <div class="mx-auto flex min-h-[70dvh] max-w-3xl flex-col justify-between">
      <header>
        <p class="text-sm tracking-[0.2em] text-[var(--app-muted)]">小S英语 V3 · S3-2</p>
        <h1 class="mt-3 text-4xl font-semibold tracking-tight">第一条背词纵切</h1>
        <p class="mt-4 max-w-xl text-base leading-7 text-[var(--app-muted)]">
          真实 ket-core 82 词 · 校验安装 · 识别首答 · FSRS 写入
        </p>
      </header>

      <section v-if="phase === 'loading'" class="mt-10 rounded-2xl border border-[var(--app-line)] bg-white/70 p-6">
        读取本地词库…
      </section>

      <section v-else-if="phase === 'idle'" class="mt-10 rounded-2xl border border-[var(--app-line)] bg-white/70 p-6">
        <p class="text-sm text-[var(--app-muted)]">尚未安装词库</p>
        <h2 class="mt-2 text-2xl font-semibold">ket-core · 82 词</h2>
        <p class="mt-2 text-sm text-[var(--app-muted)]">将校验 pack SHA、池 SHA 和 24,079 条池覆盖。</p>
        <button
          class="mt-5 rounded-xl bg-[var(--app-ink)] px-5 py-3 text-sm font-medium text-white"
          @click="install"
        >
          安装真实词库
        </button>
      </section>

      <section v-else-if="phase === 'installing'" class="mt-10 rounded-2xl border border-[var(--app-line)] bg-white/70 p-6">
        {{ message || '安装中…' }}
      </section>

      <section v-else-if="phase === 'error'" class="mt-10 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800">
        {{ message }}
      </section>

      <section v-else class="mt-10">
        <div class="rounded-2xl border border-[var(--app-line)] bg-white/80 p-6 shadow-sm">
          <div class="flex items-center justify-between text-xs uppercase tracking-widest text-[var(--app-muted)]">
            <span>识别 · en2zh</span>
            <span>卡片 {{ storageCards }} 张</span>
          </div>
          <p class="mt-6 text-5xl font-semibold tracking-tight">{{ entry?.w }}</p>
          <p class="mt-2 text-sm text-[var(--app-muted)]">{{ entry?.ph }}</p>

          <div class="mt-6 grid gap-3 sm:grid-cols-2">
            <button
              v-for="option in options"
              :key="option"
              class="rounded-xl border p-4 text-left text-sm transition disabled:opacity-60"
              :class="answered && option === correctOption
                ? 'border-emerald-400 bg-emerald-50'
                : 'border-[var(--app-line)] bg-white hover:border-[var(--app-ink)]'"
              :disabled="answered"
              @click="answer(option)"
            >
              {{ option }}
            </button>
          </div>

          <p v-if="answered" class="mt-6 rounded-xl bg-[var(--app-mint)]/50 p-4 text-sm">
            首答已记录：{{ correct === null ? '刷新恢复' : correct ? '答对 / Good' : '答错 / Again' }}。
            卡片状态 {{ stateText() }}，下次到期 {{ dueText() }}。
          </p>
          <p v-else-if="message" class="mt-4 text-sm text-[var(--app-muted)]">{{ message }}</p>
        </div>

        <p class="mt-4 text-xs text-[var(--app-muted)]">
          刷新页面会重新读取 IndexedDB；这张卡不会重复创建 review。
        </p>
      </section>

      <footer class="mt-10 border-t border-[var(--app-line)] pt-5 text-sm text-[var(--app-muted)]">
        本页只做一条纵切；未接入朗读、拼写、错词、结算、同步。
      </footer>
    </div>
  </main>
</template>
