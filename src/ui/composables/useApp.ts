/**
 * 应用级单例：DB 连接 + 启动引导 + 当前内容包
 *
 * 为什么要单独一层：
 * - 服务层每个函数都要传 db，页面不该各自 openDatabase（契约 §0）
 * - bootstrapApp 只该跑一次，但多个页面都要用它的结果（契约 §9.1.3）
 * - 当前包会被首页/背单词/学习四关多处读取
 *
 * 依据：docs/spec/15-服务层UI契约.md §0 / §6.3 / §9.1.3
 */
import { computed, readonly, ref } from 'vue'
import { appDb } from '@/services/system/db'
import { bootstrapApp } from '@/services/system/bootstrap'
import { getCurrentPack, type CurrentPackView } from '@/services/content/catalog'
import { getPoolMeta, type PoolMeta } from '@/services/content/read'

const db = ref<IDBDatabase>()
const deviceId = ref('')
const current = ref<CurrentPackView>()
const pool = ref<PoolMeta>()
const ready = ref(false)
const error = ref<string>()

/** 只跑一次；并发调用共享同一个 promise */
let bootPromise: Promise<void> | undefined

async function boot(): Promise<void> {
  if (bootPromise) return bootPromise

  bootPromise = (async () => {
    try {
      const database = await appDb()
      db.value = database

      const result = await bootstrapApp(database, { installStarter: false })
      deviceId.value = result.deviceId

      // 服务层保证：未设置过时回退到第一个已安装包，无包时 undefined
      current.value = await getCurrentPack(database)
      pool.value = await getPoolMeta(database)
      ready.value = true
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      ready.value = true
    }
  })()

  return bootPromise
}

/** 切换包后刷新（服务层 setCurrentPack 已返回新视图，直接灌进来即可） */
function applyCurrent(view: CurrentPackView | undefined): void {
  current.value = view
}

async function reloadCurrent(): Promise<void> {
  const database = db.value
  if (!database) return
  current.value = await getCurrentPack(database)
  pool.value = await getPoolMeta(database)
}

export function useApp() {
  return {
    db: readonly(db),
    deviceId: readonly(deviceId),
    current: readonly(current),
    currentPackId: computed(() => current.value?.packId),
    packMeta: computed(() => current.value?.meta),
    packDetail: computed(() => current.value?.detail),
    ready: readonly(ready),
    error: readonly(error),
    hasPack: computed(() => Boolean(current.value)),
    /** 基础词池（D-094：首启只装池，不装默认包） */
    pool: readonly(pool),
    poolReady: computed(() => Boolean(pool.value)),
    /** 池未装 → 首页显示「下载基础词池」引导 */
    starterNeeded: computed(() => ready.value && !pool.value),
    boot,
    applyCurrent,
    reloadCurrent,
  }
}
