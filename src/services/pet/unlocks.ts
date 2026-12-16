/**
 * 宠物解锁与装扮（T-105 / D-209 / spec 09 §3.4）。
 *
 * - `applyPetUnlocks`：按门槛补记新解锁（幂等，没变化就不写）。
 * - `equipPetItem`：装扮 / 取消装扮（只能装扮已解锁的装饰）。
 * - `getPetShop`：宠物小屋的完整视图（目录 + 是否解锁 + 还差多少）。
 * 门槛式解锁不扣减星星与能量；解锁集合只增不减。
 */
import {
  PET_ITEMS,
  evaluateUnlocks,
  itemById,
  missingFor,
  normalizeUnlocks,
  sameUnlocks,
  type PetItem,
  type PetUnlocks,
} from '@/core/pet-unlocks'
import { get, idbRequest, txDone } from '@/platform/idb'
import { normalizePet } from './read'

export interface PetShopItem extends PetItem {
  unlocked: boolean
  equipped: boolean
  /** 距离解锁还差多少（已解锁为 0）。 */
  missing: number
}

export interface PetShop {
  items: PetShopItem[]
  unlocked: PetUnlocks
  equipped: string | null
  totalStars: number
  energy: number
}

export async function applyPetUnlocks(db: IDBDatabase): Promise<PetUnlocks> {
  const tx = db.transaction('pet', 'readwrite')
  const done = txDone(tx)
  const store = tx.objectStore('pet')
  const raw = (await idbRequest(store.get('state'))) as Record<string, unknown> | undefined
  const state = normalizePet(raw)
  const current = normalizeUnlocks(raw?.unlocked)
  const next = evaluateUnlocks({
    totalStars: state.totalStars,
    energy: state.energy,
    unlocked: raw?.unlocked,
  })
  if (!sameUnlocks(current, next)) {
    await idbRequest(store.put({ ...(raw ?? {}), k: 'state', unlocked: next }))
  }
  await done
  return next
}

export async function equipPetItem(
  db: IDBDatabase,
  id: string | null,
  now = Date.now(),
): Promise<void> {
  const item = id === null ? undefined : itemById(id)
  if (id !== null && !item) throw new Error(`unknown pet item: ${id}`)
  if (item && item.kind !== 'deco') throw new Error(`pet item is not a decoration: ${id}`)

  const tx = db.transaction('pet', 'readwrite')
  const done = txDone(tx)
  const store = tx.objectStore('pet')
  const raw = (await idbRequest(store.get('state'))) as Record<string, unknown> | undefined
  const state = normalizePet(raw)
  const unlocked = evaluateUnlocks({
    totalStars: state.totalStars,
    energy: state.energy,
    unlocked: raw?.unlocked,
  })
  if (item && !unlocked.deco.includes(item.id)) throw new Error(`pet item not unlocked: ${id}`)
  await idbRequest(
    store.put({ ...(raw ?? {}), k: 'state', unlocked, equipped: item?.id ?? null, equippedAt: now }),
  )
  await done
}

export async function getPetShop(db: IDBDatabase): Promise<PetShop> {
  const raw = await get<Record<string, unknown>>(db, 'pet', 'state')
  const state = normalizePet(raw)
  const progress = { totalStars: state.totalStars, energy: state.energy }
  const unlocked = evaluateUnlocks({ ...progress, unlocked: raw?.unlocked })
  const equipped =
    typeof raw?.equipped === 'string' && unlocked.deco.includes(raw.equipped) ? raw.equipped : null
  return {
    items: PET_ITEMS.map((item) => ({
      ...item,
      unlocked: unlocked[item.kind === 'deco' ? 'deco' : 'acts'].includes(item.id),
      equipped: equipped === item.id,
      missing: missingFor(item, progress),
    })),
    unlocked,
    equipped,
    totalStars: state.totalStars,
    energy: state.energy,
  }
}
