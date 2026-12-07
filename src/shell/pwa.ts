import { registerSW } from 'virtual:pwa-register'

type UpdateApplier = (apply: () => Promise<void>) => void

let applyUpdate: (() => Promise<void>) | null = null
let updateHandler: UpdateApplier | null = null

export function registerAppShell(): void {
  const update = registerSW({
    immediate: true,
    onNeedRefresh() {
      applyUpdate = () => update(true)
      updateHandler?.(applyUpdate)
    },
  })
}

export function onAppUpdateReady(handler: UpdateApplier): () => void {
  updateHandler = handler
  if (applyUpdate) handler(applyUpdate)
  return () => {
    if (updateHandler === handler) updateHandler = null
  }
}

export async function applyAppUpdate(): Promise<void> {
  await applyUpdate?.()
}
