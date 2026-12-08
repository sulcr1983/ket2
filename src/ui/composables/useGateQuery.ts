import type { GateModules, LearningGate } from '@/core/gates'

/**
 * 背词首页「本次关卡」的会话级覆盖（D-096）：
 * 关闭的关卡通过路由 `skip=card,spelling` 传给四关，只影响本次会话，不改全局设置。
 */
export function modulesFromSkip(skip: unknown): GateModules | undefined {
  const raw = Array.isArray(skip) ? skip.join(',') : String(skip ?? '')
  if (!raw) return undefined
  const off = new Set(
    raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  )
  const modules: GateModules = {}
  for (const gate of ['card', 'reading', 'spelling'] as LearningGate[]) {
    if (off.has(gate)) modules[gate] = 'off'
  }
  return Object.keys(modules).length ? modules : undefined
}
