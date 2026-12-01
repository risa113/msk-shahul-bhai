import { useEffect, useRef } from 'react'

interface ParallaxTarget {
  el: HTMLElement
  translateY: number
  scaleFrom: number
  scaleTo: number
}

const activeTargets = new Map<HTMLElement, ParallaxTarget>()
const observedTargets = new Set<HTMLElement>()
let sharedObserver: IntersectionObserver | null = null
let scrollListenerAttached = false
let rafId = 0

function getResponsiveFactor(): number {
  const width = window.innerWidth || 1024
  if (width < 768) return 0.38
  if (width < 1024) return 0.65
  return 1
}

function flushParallaxFrame() {
  rafId = 0
  if (activeTargets.size === 0) return

  const vh = window.innerHeight || document.documentElement.clientHeight || 800
  const factor = getResponsiveFactor()

  // Batch DOM reads before any style writes to prevent layout thrashing
  const updates: Array<{ el: HTMLElement; py: string; ps: string }> = []

  for (const target of activeTargets.values()) {
    const rect = target.el.getBoundingClientRect()
    const totalTravel = vh + rect.height
    const rawProgress = totalTravel > 0 ? (vh - rect.top) / totalTravel : 0.5
    const clamped = Math.max(0, Math.min(1, rawProgress))
    const centered = (clamped - 0.5) * 2 // -1 at bottom enter, +1 at top exit

    const py = centered * target.translateY * factor
    const scaleDelta = (target.scaleTo - target.scaleFrom) * factor
    const ps = target.scaleFrom + clamped * scaleDelta

    updates.push({
      el: target.el,
      py: `${py.toFixed(2)}px`,
      ps: ps.toFixed(4),
    })
  }

  for (const u of updates) {
    u.el.style.setProperty('--msk-py', u.py)
    u.el.style.setProperty('--msk-ps', u.ps)
  }
}

function scheduleParallaxUpdate() {
  if (rafId !== 0) return
  rafId = window.requestAnimationFrame(flushParallaxFrame)
}

function ensureSharedListeners(el: HTMLElement, config: ParallaxTarget): () => void {
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const targetEl = entry.target as HTMLElement
          const stored = targetEl.dataset.mskParallaxActive
          if (entry.isIntersecting) {
            if (!stored) targetEl.dataset.mskParallaxActive = '1'
            const cfg = targetConfigs.get(targetEl)
            if (cfg) activeTargets.set(targetEl, cfg)
            scheduleParallaxUpdate()
          } else {
            delete targetEl.dataset.mskParallaxActive
            activeTargets.delete(targetEl)
          }
        }
      },
      { rootMargin: '14% 0px 14% 0px', threshold: 0 }
    )
  }

  targetConfigs.set(el, config)
  observedTargets.add(el)
  sharedObserver.observe(el)

  if (!scrollListenerAttached) {
    window.addEventListener('scroll', scheduleParallaxUpdate, { passive: true })
    window.addEventListener('resize', scheduleParallaxUpdate, { passive: true })
    scrollListenerAttached = true
  }

  return () => {
    targetConfigs.delete(el)
    activeTargets.delete(el)
    observedTargets.delete(el)
    sharedObserver?.unobserve(el)

    if (observedTargets.size === 0) {
      sharedObserver?.disconnect()
      sharedObserver = null
      if (scrollListenerAttached) {
        window.removeEventListener('scroll', scheduleParallaxUpdate)
        window.removeEventListener('resize', scheduleParallaxUpdate)
        scrollListenerAttached = false
      }
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
    }
  }
}

const targetConfigs = new Map<HTMLElement, ParallaxTarget>()

interface UseScrollParallaxOptions {
  /** Max desktop vertical travel in px (+/-) across viewport transit */
  translateY?: number
  /** Starting image scale (desktop) */
  scaleFrom?: number
  /** Ending image scale (desktop) */
  scaleTo?: number
  disabled?: boolean
}

export function useScrollParallax<T extends HTMLElement = HTMLDivElement>(
  options: UseScrollParallaxOptions = {}
) {
  const {
    translateY = 16,
    scaleFrom = 1,
    scaleTo = 1.05,
    disabled = false,
  } = options

  const ref = useRef<T | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    if (disabled || reducedMotion || typeof IntersectionObserver === 'undefined') {
      el.style.setProperty('--msk-py', '0px')
      el.style.setProperty('--msk-ps', '1')
      return
    }

    const cleanup = ensureSharedListeners(el, {
      el,
      translateY,
      scaleFrom,
      scaleTo,
    })

    // Sync initial frame if element is already near viewport
    const rect = el.getBoundingClientRect()
    const vh = window.innerHeight || document.documentElement.clientHeight || 800
    if (rect.bottom > -vh * 0.14 && rect.top < vh * 1.14) {
      activeTargets.set(el, { el, translateY, scaleFrom, scaleTo })
      scheduleParallaxUpdate()
    }

    return cleanup
  }, [translateY, scaleFrom, scaleTo, disabled])

  return ref
}

