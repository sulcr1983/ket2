export const MODULE_REGISTRY = [{ id: 'words', label: '背词' }] as const

export type ModuleId = (typeof MODULE_REGISTRY)[number]['id']
