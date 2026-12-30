<script setup lang="ts">
/**
 * 游戏页内统一词库入口（Game QA Round 1.2）。
 *
 * 五款游戏共用：显示当前游戏词库、就地切换、进入词库商店。
 * 只操作游戏词库指针 `currentGamePackId`，绝不触碰背词 `currentPackId`（D-348 / D-337）。
 * 切换后按新 packId 重建当前游戏页（游戏页在 setup 阶段读取 route.params.packId）。
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { listAvailablePacks, type AvailablePack } from '@/services/content/catalog-source'
import { setGamePackId } from '@/services/content/catalog'

const props = defineProps<{ packName?: string }>()

const route = useRoute()
const router = useRouter()
const app = useApp()

const packs = ref<AvailablePack[]>([])
const current = ref(String(route.params.packId ?? ''))
const switching = ref(false)

const installed = computed(() => packs.value.filter((p) => p.state !== 'available'))
const label = computed(() => {
  const hit = installed.value.find((p) => p.packId === current.value)
  return hit?.name || props.packName || '当前词库'
})

onMounted(async () => {
  let db = app.db.value
  if (!db) {
    try {
      await app.boot()
    } catch {
      return
    }
    db = app.db.value
  }
  if (!db) return
  try {
    const all = await listAvailablePacks(db)
    packs.value = all.filter((p) => p.state !== 'available')
  } catch {
    packs.value = []
  }
})

async function onChange(event: Event): Promise<void> {
  const next = (event.target as HTMLSelectElement).value
  if (!next || next === current.value || switching.value) return
  switching.value = true
  const db = app.db.value
  if (db) {
    try {
      await setGamePackId(db, next)
    } catch {
      /* 指针写失败不阻断切换 */
    }
  }
  const target = route.path.replace(/\/games\/[^/]+\//, `/games/${next}/`)
  window.location.hash = `#${target}`
  window.location.reload()
}

function goStore(): void {
  void router.push({ name: 'packs' })
}
</script>

<template>
  <div class="gp-pack">
    <label v-if="installed.length > 0" class="gh-packbar">
      <UIcon name="i-ph-books" />
      <select
        class="gh-select"
        :value="current"
        aria-label="切换游戏词库"
        :disabled="switching"
        @change="onChange"
      >
        <option v-for="p in installed" :key="p.packId" :value="p.packId">{{ p.name }}</option>
      </select>
    </label>
    <span v-else class="gh-packbar"><UIcon name="i-ph-books" /> {{ label }}</span>
    <button
      class="gp-pack__store"
      type="button"
      aria-label="去词库商店下载更多词库"
      title="去词库商店"
      @click="goStore"
    >
      <UIcon name="i-ph-storefront" />
    </button>
  </div>
</template>
