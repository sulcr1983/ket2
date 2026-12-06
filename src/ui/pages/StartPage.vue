<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { readStorageStatus } from '@/services/system/status'

const storageState = ref<'loading' | 'ready' | 'error'>('loading')
const cards = ref(0)
const storageError = ref('')

onMounted(async () => {
  const status = await readStorageStatus()
  cards.value = status.cards
  storageState.value = status.ok ? 'ready' : 'error'
  storageError.value = status.error ?? ''
})
</script>

<template>
  <main class="min-h-dvh bg-[var(--app-bg)] px-6 py-10 text-[var(--app-ink)]">
    <div class="mx-auto flex min-h-[70dvh] max-w-3xl flex-col justify-between">
      <header>
        <p class="text-sm tracking-[0.2em] text-[var(--app-muted)]">小S英语 V3</p>
        <h1 class="mt-3 text-4xl font-semibold tracking-tight">S3 生产地基</h1>
        <p class="mt-4 max-w-xl text-base leading-7 text-[var(--app-muted)]">
          这是生产工程的最小启动页。接下来在这里接入词库安装、四关背词与真实设备验收。
        </p>
      </header>

      <section class="mt-10 grid gap-3 sm:grid-cols-2">
        <article class="rounded-2xl border border-[var(--app-line)] bg-white/70 p-5">
          <p class="text-xs uppercase tracking-widest text-[var(--app-muted)]">IndexedDB</p>
          <p class="mt-3 text-2xl font-semibold">
            <span v-if="storageState === 'loading'">检查中…</span>
            <span v-else-if="storageState === 'ready'">已就绪</span>
            <span v-else>不可用</span>
          </p>
          <p v-if="storageState === 'ready'" class="mt-2 text-sm text-[var(--app-muted)]">
            当前卡片 {{ cards }} 张
          </p>
          <p v-else-if="storageError" class="mt-2 text-sm text-red-700">{{ storageError }}</p>
        </article>

        <article class="rounded-2xl border border-[var(--app-line)] bg-white/70 p-5">
          <p class="text-xs uppercase tracking-widest text-[var(--app-muted)]">FSRS</p>
          <p class="mt-3 text-2xl font-semibold">ts-fsrs 5.4.2</p>
          <p class="mt-2 text-sm text-[var(--app-muted)]">Good / Again · 1m / 1d · fuzz off</p>
        </article>
      </section>

      <footer class="mt-10 border-t border-[var(--app-line)] pt-5 text-sm text-[var(--app-muted)]">
        第一条纵切：内置包 → 识别 → FSRS 写入 → 刷新恢复 → 导出/导入。
      </footer>
    </div>
  </main>
</template>
