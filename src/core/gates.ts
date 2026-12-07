export const LEARNING_GATES = ['recognition', 'card', 'reading', 'spelling'] as const
export type LearningGate = (typeof LEARNING_GATES)[number]
export type GateState = 'on' | 'off'
export type GateModules = Partial<Record<LearningGate, GateState>>
export type ResolvedGateModules = Record<LearningGate, GateState>

export type GatePreset = 'full' | 'recognition-only' | 'recognition-spelling'

export const GATE_PRESETS: Record<GatePreset, GateModules> = {
  full: { recognition: 'on', card: 'on', reading: 'on', spelling: 'on' },
  'recognition-only': { recognition: 'on', card: 'off', reading: 'off', spelling: 'off' },
  'recognition-spelling': { recognition: 'on', card: 'off', reading: 'off', spelling: 'on' },
}

export interface ResolveGateInput {
  globalModules?: GateModules
  packModules?: GateModules
  sessionModules?: GateModules
  stepOrder?: LearningGate[]
}

export interface ResolvedGateConfig {
  modules: ResolvedGateModules
  stepOrder: LearningGate[]
}

function isGate(value: unknown): value is LearningGate {
  return typeof value === 'string' && (LEARNING_GATES as readonly string[]).includes(value)
}

function isState(value: unknown): value is GateState {
  return value === 'on' || value === 'off'
}

export function normalizeGateModules(value: unknown): GateModules {
  if (!value || typeof value !== 'object') return {}
  const modules: GateModules = {}
  for (const [gate, state] of Object.entries(value as Record<string, unknown>)) {
    if (isGate(gate) && isState(state)) modules[gate] = state
  }
  return modules
}

export function normalizeStepOrder(order: unknown): LearningGate[] {
  const seen = new Set<LearningGate>()
  const result: LearningGate[] = []
  for (const gate of Array.isArray(order) ? order : []) {
    if (!isGate(gate) || seen.has(gate)) continue
    seen.add(gate)
    result.push(gate)
  }
  for (const gate of LEARNING_GATES) {
    if (!seen.has(gate)) result.push(gate)
  }
  return result
}

export function assertGateModules(value: unknown): asserts value is GateModules {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('gate modules must be an object')
  }
  for (const [gate, state] of Object.entries(value as Record<string, unknown>)) {
    if (!isGate(gate)) throw new Error(`unknown gate: ${gate}`)
    if (!isState(state)) throw new Error(`invalid gate state: ${gate}`)
    if (gate === 'recognition' && state === 'off') {
      throw new Error('recognition gate cannot be disabled')
    }
  }
}

export function assertStepOrder(order: unknown): asserts order is LearningGate[] {
  if (!Array.isArray(order) || order.length === 0) {
    throw new Error('stepOrder must be a non-empty array')
  }
  const seen = new Set<LearningGate>()
  for (const gate of order) {
    if (!isGate(gate)) throw new Error(`stepOrder contains an unknown gate: ${String(gate)}`)
    if (seen.has(gate)) throw new Error(`stepOrder contains a duplicate gate: ${gate}`)
    seen.add(gate)
  }
  if (!seen.has('recognition')) {
    throw new Error('stepOrder must contain recognition (cannot be disabled)')
  }
}

function stateFrom(layer: GateModules | undefined, gate: LearningGate): GateState | undefined {
  const state = layer?.[gate]
  return isState(state) ? state : undefined
}

export function resolveGateConfig(input: ResolveGateInput = {}): ResolvedGateConfig {
  const modules = {} as ResolvedGateModules
  for (const gate of LEARNING_GATES) {
    modules[gate] =
      stateFrom(input.sessionModules, gate) ??
      stateFrom(input.packModules, gate) ??
      stateFrom(input.globalModules, gate) ??
      'on'
  }
  if (modules.recognition !== 'on') {
    throw new Error('recognition gate cannot be disabled')
  }
  return {
    modules,
    stepOrder: normalizeStepOrder(input.stepOrder).filter((gate) => modules[gate] === 'on'),
  }
}
