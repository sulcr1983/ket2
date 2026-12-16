/**
 * 家庭空间与设备绑定（T-104b / D-207 / spec 08 §3.2）。
 *
 * 绑定信息（familyId / 设备令牌）存 `secrets(k='sync')`：不导出、不进同步、不进备份。
 * 绑定码 24 小时有效、一次性；撤销设备只让它的令牌失效，不远程清空它的本地数据。
 */
import { get, put, remove } from '@/platform/idb'
import { requestJson, type ApiOptions } from './http-transport'

export interface SyncBinding {
  familyId: string
  deviceId: string
  deviceToken: string
  deviceName: string
  boundAt: number
}

export interface FamilyDevice {
  id: string
  name: string
  createdAt: number
  lastSeenAt: number
  revokedAt: number | null
  current: boolean
}

export interface FamilyInfo {
  familyId: string
  rev: number
  devices: FamilyDevice[]
  bind: { expiresAt: number } | null
}

export interface CreateFamilyResult {
  familyId: string
  deviceId: string
  deviceToken: string
  bindCode: string
  bindCodeExpiresAt: number
}

export interface BindFamilyResult {
  familyId: string
  deviceId: string
  deviceToken: string
  rev: number
}

interface SecretRecord {
  k: string
  familyId?: string
  deviceId?: string
  deviceToken?: string
  deviceName?: string
  boundAt?: number
}

const KEY = 'sync'

export async function getSyncBinding(db: IDBDatabase): Promise<SyncBinding | null> {
  const record = await get<SecretRecord>(db, 'secrets', KEY)
  if (!record?.familyId || !record.deviceToken) return null
  return {
    familyId: record.familyId,
    deviceId: record.deviceId ?? '',
    deviceToken: record.deviceToken,
    deviceName: record.deviceName ?? '',
    boundAt: Number(record.boundAt ?? 0),
  }
}

export async function saveSyncBinding(db: IDBDatabase, binding: SyncBinding): Promise<void> {
  await put(db, 'secrets', { k: KEY, ...binding })
}

export async function clearSyncBinding(db: IDBDatabase): Promise<void> {
  await remove(db, 'secrets', KEY)
}

/** 默认设备名：只给个可辨认的起点，用户可在绑定时改名。 */
export function defaultDeviceName(): string {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  if (/iPad/i.test(ua)) return 'iPad'
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (/Android/i.test(ua)) return 'Android 设备'
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac'
  if (/Windows/i.test(ua)) return 'Windows 电脑'
  return '这台设备'
}

function expectObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('sync response invalid')
  }
  return value as Record<string, unknown>
}

function expectString(value: unknown): string {
  if (typeof value !== 'string' || !value) throw new Error('sync response invalid')
  return value
}

function expectNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('sync response invalid')
  return value
}

export async function createFamily(
  deviceName: string,
  options: ApiOptions = {},
): Promise<CreateFamilyResult> {
  const body = expectObject(
    await requestJson('/v1/family/create', { method: 'POST', body: { deviceName } }, options),
  )
  return {
    familyId: expectString(body.familyId),
    deviceId: expectString(body.deviceId),
    deviceToken: expectString(body.deviceToken),
    bindCode: expectString(body.bindCode),
    bindCodeExpiresAt: expectNumber(body.bindCodeExpiresAt),
  }
}

export async function bindFamily(
  bindCode: string,
  deviceName: string,
  options: ApiOptions = {},
): Promise<BindFamilyResult> {
  const body = expectObject(
    await requestJson('/v1/family/bind', { method: 'POST', body: { bindCode, deviceName } }, options),
  )
  return {
    familyId: expectString(body.familyId),
    deviceId: expectString(body.deviceId),
    deviceToken: expectString(body.deviceToken),
    rev: expectNumber(body.rev),
  }
}

export async function fetchFamilyInfo(token: string, options: ApiOptions = {}): Promise<FamilyInfo> {
  const body = expectObject(await requestJson('/v1/family', { method: 'GET', token }, options))
  const devices = Array.isArray(body.devices) ? body.devices : []
  const bind = body.bind && typeof body.bind === 'object' ? (body.bind as Record<string, unknown>) : null
  return {
    familyId: expectString(body.familyId),
    rev: expectNumber(body.rev),
    devices: devices.map((raw) => {
      const device = expectObject(raw)
      return {
        id: expectString(device.id),
        name: typeof device.name === 'string' ? device.name : '',
        createdAt: Number(device.createdAt ?? 0),
        lastSeenAt: Number(device.lastSeenAt ?? 0),
        revokedAt: typeof device.revokedAt === 'number' ? device.revokedAt : null,
        current: device.current === true,
      }
    }),
    bind: bind && typeof bind.expiresAt === 'number' ? { expiresAt: bind.expiresAt } : null,
  }
}

/** 重新生成绑定码；`clear: true` 只把现有绑定码作废。 */
export async function regenerateBindCode(
  token: string,
  options: ApiOptions & { clear?: boolean } = {},
): Promise<{ bindCode: string | null; bindCodeExpiresAt: number | null }> {
  const body = expectObject(
    await requestJson(
      '/v1/family/bindcode',
      { method: 'POST', token, body: { clear: options.clear === true } },
      options,
    ),
  )
  return {
    bindCode: typeof body.bindCode === 'string' ? body.bindCode : null,
    bindCodeExpiresAt: typeof body.bindCodeExpiresAt === 'number' ? body.bindCodeExpiresAt : null,
  }
}

export async function revokeDevice(
  token: string,
  deviceId: string,
  options: ApiOptions = {},
): Promise<void> {
  await requestJson('/v1/family/revoke', { method: 'POST', token, body: { deviceId } }, options)
}

/** 轮换本机令牌；返回新令牌（调用方负责保存）。 */
export async function rotateDeviceToken(token: string, options: ApiOptions = {}): Promise<string> {
  const body = expectObject(await requestJson('/v1/family/rotate', { method: 'POST', token }, options))
  return expectString(body.deviceToken)
}

/** 删除云端数据（影响所有设备）；`familyId` 是二次确认，必须由用户输入。 */
export async function deleteCloudData(
  token: string,
  familyId: string,
  options: ApiOptions = {},
): Promise<{ deleted: number; remaining: boolean }> {
  const body = expectObject(
    await requestJson('/v1/family/data', { method: 'DELETE', token, body: { confirm: familyId } }, options),
  )
  return { deleted: Number(body.deleted ?? 0), remaining: body.remaining === true }
}
