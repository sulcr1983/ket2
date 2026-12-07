import { get, put } from '@/platform/idb'

export interface PetSettings {
  petEnabled: boolean
  petName?: string
}

interface PetSettingsRecord {
  k: string
  petEnabled?: boolean
  petName?: string
}

function normalize(record: PetSettingsRecord | undefined): PetSettings {
  const name = typeof record?.petName === 'string' ? record.petName.trim() : ''
  return {
    petEnabled: record?.petEnabled !== false,
    petName: name || undefined,
  }
}

export async function getPetSettings(db: IDBDatabase): Promise<PetSettings> {
  return normalize(await get<PetSettingsRecord>(db, 'settings', 'pet'))
}

export interface PetSettingsPatch {
  petEnabled?: boolean
  petName?: string | null
}

export async function updatePetSettings(
  db: IDBDatabase,
  patch: PetSettingsPatch,
): Promise<PetSettings> {
  if (patch.petEnabled !== undefined && typeof patch.petEnabled !== 'boolean') {
    throw new Error('petEnabled must be boolean')
  }
  if (patch.petName !== undefined && patch.petName !== null && typeof patch.petName !== 'string') {
    throw new Error('petName must be a string or null')
  }

  const existing = (await get<PetSettingsRecord>(db, 'settings', 'pet')) ?? { k: 'pet' }
  const merged: PetSettingsRecord = { ...existing, k: 'pet' }
  if (patch.petEnabled !== undefined) merged.petEnabled = patch.petEnabled
  if (patch.petName !== undefined) {
    const name = patch.petName === null ? '' : patch.petName.trim()
    if (name) merged.petName = name
    else delete merged.petName
  }

  const next = normalize(merged)
  await put(db, 'settings', {
    ...merged,
    petEnabled: next.petEnabled,
    ...(next.petName ? { petName: next.petName } : {}),
  })
  return next
}
