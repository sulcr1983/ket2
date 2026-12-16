/**
 * 应用级单例：DB 连接 + 启动引导 + 首启资源准备 + 当前内容包
 *
 * 为什么要单独一层：
 * - 服务层每个函数都要传 db，页面不该各自 openDatabase（契约 §0）
 * - bootstrapApp 只该跑一次，但多个页面都要用它的结果（契约 §9.1.3）
 * - 当前包会被首页/背单词/学习四关多处读取
 * - 首启资源准备（词池 + 入门词包）也要只跑一次，并把进度交给首页显示（D-204）
 *
 * 依据：docs/spec/15-服务层UI契约.md §0 / §6.3 / §9.1.3；D-204
 */
import { computed, readonly, ref } from 'vue'
import { appDb } from '@/services/system/db'
import { bootstrapApp } from '@/services/system/bootstrap'
import { prepareFirstRun, type PrepareStage } from '@/services/system/first-run'
import { runRetentionCleanup } from '@/services/system/retention'
import { getCurrentPack, type CurrentPackView } from '@/services/content/catalog'
import { getPoolMeta, type PoolMeta } from '@/services/content/read'
import { syncWithCloud } from '@/services/sync/cloud'
import { getSyncBinding } from '@/services/sync/family'
import { userText } from './errorText'

const db = ref<IDBDatabase>()
const deviceId = ref('')
const current = ref<CurrentPackView>()
const pool = ref<PoolMeta>()
const ready = ref(false)
const error = ref<string>()

/** 首启资源准备进度（D-204）：`idle` 表示还没开始或失败后待重试。 */
const prepareState = ref<{ stage: 'idle' | PrepareStage; pct: number; message: string }>({
  stage: 'idle',
  pct: 0,
  message: '',
})
const prepareError = ref('')

/** 只跑一次；并发调用共享同一个 promise */
let bootPromise: Promise<void> | undefined

/**
 * 后台云同步（T-104b / spec 08 §2.1）：只在已绑定且在线时跑。
 * 失败静默——记录留在待同步队列里按退避重试，不阻断学习。
 */
async function backgroundSync(): Promise<void> {
  const database = db.value
  if (!database || navigator.onLine === false) return
  if (!(await getSyncBinding(database))) return
  await syncWithCloud(database)
}

if (typeof window !== 'undefined') {
  // 网络恢复后继续（spec 08 §2.1）。
  window.addEventListener('online', () => {
    void backgroundSync()
  })
}

async function prepare(): Promise<void> {
  const database = db.value
  if (!database) return
  prepareError.value = ''
  try {
    await prepareFirstRun(database, {
      onProgress: (progress) => {
        prepareState.value = { stage: progress.stage, pct: progress.pct, message: progress.message }
      },
    })
    prepareState.value = { stage: 'done', pct: 100, message: '' }
  } catch (e) {
    prepareError.value = userText(e, '学习资源没准备好，检查网络后重试。')
    prepareState.value = { stage: 'idle', pct: 0, message: '' }
  }
}

async function boot(): Promise<void> {
  if (bootPromise) return bootPromise

  bootPromise = (async () => {
    try {
      const database = await appDb()
      db.value = database

      const result = await bootstrapApp(database, { installStarter: false })
      deviceId.value = result.deviceId

      // D-204：首次打开自动下载基础词池 + 入门词包，首页显示进度，不需要用户点按钮。
      await prepare()

      // 服务层保证：未设置过时回退到第一个已安装包，无包时 undefined
      current.value = await getCurrentPack(database)
      pool.value = await getPoolMeta(database)
      ready.value = true
      // 数据保留清理（D-219）：每天最多一次，后台执行，失败不影响学习。
      void runRetentionCleanup(database).catch(() => undefined)
      void backgroundSync()
    } catch (e) {
      error.value = userText(e)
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

/** 首启准备失败后的显式重试。 */
async function retryPrepare(): Promise<void> {
  await prepare()
  await reloadCurrent()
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
    /** 基础词池（D-094：首启装池；D-204：改为自动装） */
    pool: readonly(pool),
    poolReady: computed(() => Boolean(pool.value)),
    /** 正在准备首启资源（首页显示进度页，不显示下载按钮）。 */
    preparing: computed(
      () => !ready.value || (prepareState.value.stage !== 'done' && !prepareError.value),
    ),
    prepareState: readonly(prepareState),
    prepareError: readonly(prepareError),
    boot,
    applyCurrent,
    reloadCurrent,
    retryPrepare,
  }
}
