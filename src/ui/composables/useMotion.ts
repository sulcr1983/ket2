/**
 * 全局指针微交互（D-xxx · 2026-12-24）：按钮 Ripple 涟漪 + 入口卡 3D 倾斜。
 *
 * 纯增强，不改任何业务逻辑；只在「有精细指针且未开启减少动态」时启用，
 * 触屏与 `prefers-reduced-motion` 下完全不生效。视觉仍全部走 components.css 的令牌。
 */
export function installPointerEffects(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => {}

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  if (reduce) return () => {}
  const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches === true

  // ---------- Ripple 涟漪 ----------
  function onPointerDown(e: PointerEvent): void {
    const target = e.target as HTMLElement | null
    const btn = target?.closest?.('.btn') as HTMLElement | null
    if (!btn || btn.hasAttribute('disabled') || btn.getAttribute('aria-disabled') === 'true') return
    // 排除内部嵌了下拉/弹层的按钮（容器加了 .is-no-ripple，避免 overflow 裁剪子元素）
    if (btn.classList.contains('is-no-ripple')) return
    const rect = btn.getBoundingClientRect()
    const size = Math.max(rect.width, rect.height)
    const ink = document.createElement('span')
    const light = btn.classList.contains('btn--primary') || btn.classList.contains('btn--danger')
    ink.className = 'btn__ink ' + (light ? 'btn__ink--light' : 'btn__ink--dark')
    ink.style.width = ink.style.height = size + 'px'
    ink.style.left = e.clientX - rect.left - size / 2 + 'px'
    ink.style.top = e.clientY - rect.top - size / 2 + 'px'
    btn.appendChild(ink)
    window.setTimeout(() => ink.remove(), 620)
  }

  // ---------- 3D 倾斜（仅桌面精细指针） ----------
  let tiltEl: HTMLElement | null = null
  let raf = 0
  let last: PointerEvent | null = null
  function applyTilt(): void {
    raf = 0
    if (!tiltEl || !last) return
    const r = tiltEl.getBoundingClientRect()
    const px = (last.clientX - r.left) / r.width - 0.5
    const py = (last.clientY - r.top) / r.height - 0.5
    tiltEl.style.transform = `perspective(700px) rotateX(${(-py * 8).toFixed(2)}deg) rotateY(${(px * 10).toFixed(2)}deg)`
  }
  function onPointerMove(e: PointerEvent): void {
    if (!finePointer) return
    const el = (e.target as HTMLElement | null)?.closest?.('.mod-card, .card--float') as HTMLElement | null
    if (el !== tiltEl) {
      if (tiltEl) tiltEl.style.transform = ''
      tiltEl = el
    }
    if (!tiltEl) return
    last = e
    if (!raf) raf = requestAnimationFrame(applyTilt)
  }
  function onPointerOut(e: PointerEvent): void {
    if (tiltEl && (!e.relatedTarget || !tiltEl.contains(e.relatedTarget as Node))) {
      tiltEl.style.transform = ''
      tiltEl = null
    }
  }

  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('pointermove', onPointerMove)
  document.addEventListener('pointerout', onPointerOut)
  return () => {
    document.removeEventListener('pointerdown', onPointerDown)
    document.removeEventListener('pointermove', onPointerMove)
    document.removeEventListener('pointerout', onPointerOut)
    if (raf) cancelAnimationFrame(raf)
    if (tiltEl) tiltEl.style.transform = ''
  }
}
