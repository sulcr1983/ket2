const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567'

export function createOpId(deviceId: string): string {
  const device = deviceId.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8).padEnd(4, 'x')
  const time = Date.now().toString(36).replace(/[^a-z0-9]/g, '').slice(-10).padStart(4, '0')
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  const random = [...bytes].map((byte) => BASE32[byte % 32]).join('')
  return `op_${device}_${time}_${random}`
}
