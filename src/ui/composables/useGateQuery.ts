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

/** 解析 drill 的 `?eids=`（结果页/错题本/专项），空值返回 undefined。 */
export function eidsFromQuery(value: unknown): string[] | undefined {
  const raw = Array.isArray(value) ? value.join(',') : String(value ?? '')
  const eids = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  return eids.length ? eids : undefined
}
