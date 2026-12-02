import { useEffect, useRef, useState } from 'react'

export type InViewState = 'ssr' | 'waiting' | 'visible'

interface UseRepeatInViewOptions {
  /** Keep visible once revealed instead of resetting off-screen (default: false) */
  once?: boolean
  /** Fraction of element required to trigger reveal (default: 0.01) */
  threshold?: number
  /** Viewport margin for early entry trigger (default: '0px 0px 8% 0px') */
  rootMargin?: string
  /** Visible pixel height threshold for tall sections (default: 8) */
  minIntersectHeight?: number
  /** Skip observer and keep visible immediately */
  disabled?: boolean
}

type ObserverEntryHandler = (entry: IntersectionObserverEntry) => void

interface PooledObserver {
  observer: IntersectionObserver
  handlers: Map<Element, ObserverEntryHandler>
}

const observerPool = new Map<string, PooledObserver>()

// Fallback scroll sync ensures fast mobile flick scrolls never leave elements stuck invisible.
const waitingSyncRegistry = new Map<Element, () => void>()
let fallbackListenersAttached = false
let fallbackRafId = 0

function runWaitingVisibilitySync() {
  fallbackRafId = 0
  if (waitingSyncRegistry.size === 0) return
  const vh = window.innerHeight || document.documentElement.clientHeight || 800
  for (const checkFn of Array.from(waitingSyncRegistry.values())) {
    checkFn()
  }
  void vh
}

function scheduleWaitingSync() {
  if (fallbackRafId !== 0 || waitingSyncRegistry.size === 0) return
  fallbackRafId = window.requestAnimationFrame(runWaitingVisibilitySync)
}

function registerWaitingSync(el: Element, checkFn: () => void): () => void {
  waitingSyncRegistry.set(el, checkFn)
  if (!fallbackListenersAttached) {
    window.addEventListener('scroll', scheduleWaitingSync, { passive: true })
    window.addEventListener('touchmove', scheduleWaitingSync, { passive: true })
    window.addEventListener('resize', scheduleWaitingSync, { passive: true })
    fallbackListenersAttached = true
  }
  return () => {
    waitingSyncRegistry.delete(el)
    if (waitingSyncRegistry.size === 0 && fallbackListenersAttached) {
      window.removeEventListener('scroll', scheduleWaitingSync)
      window.removeEventListener('touchmove', scheduleWaitingSync)
      window.removeEventListener('resize', scheduleWaitingSync)
      fallbackListenersAttached = false
      if (fallbackRafId !== 0) {
        window.cancelAnimationFrame(fallbackRafId)
        fallbackRafId = 0
      }
    }
  }
}

function getPooledObserver(threshold: number, rootMargin: string): PooledObserver {
  const key = `${threshold}|${rootMargin}`
  const existing = observerPool.get(key)
  if (existing) return existing

  const handlers = new Map<Element, ObserverEntryHandler>()
  const thresholds = threshold > 0 ? [0, threshold] : [0]

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const handler = handlers.get(entry.target)
        if (handler) handler(entry)
      }
    },
    { threshold: thresholds, rootMargin }
  )

  const poolEntry: PooledObserver = { observer, handlers }
  observerPool.set(key, poolEntry)
  return poolEntry
}

function subscribeElement(
  el: Element,
  threshold: number,
  rootMargin: string,
  handler: ObserverEntryHandler
): () => void {
  const { observer, handlers } = getPooledObserver(threshold, rootMargin)
  handlers.set(el, handler)
  observer.observe(el)

  return () => {
    handlers.delete(el)
    observer.unobserve(el)
    if (handlers.size === 0) {
      observer.disconnect()
      observerPool.delete(`${threshold}|${rootMargin}`)
    }
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Repeatable Intersection Observer hook with SSR visibility, pooled observers,
 * fast-scroll mobile fallback sync, and reduced-motion safety.
 */
export function useRepeatInView<T extends HTMLElement = HTMLDivElement>(
  options: UseRepeatInViewOptions = {}
) {
  const {
    once = false,
    threshold = 0.01,
    rootMargin = '0px 0px 8% 0px',
    minIntersectHeight = 8,
    disabled = false,
  } = options

  const ref = useRef<T | null>(null)
  const [state, setState] = useState<InViewState>('ssr')

  useEffect(() => {
    const el = ref.current
    if (!el) return

    if (disabled || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      setState('visible')
      return
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionPrefChange = (event: MediaQueryListEvent) => {
      if (event.matches) setState('visible')
    }
    mediaQuery.addEventListener?.('change', onMotionPrefChange)

    const isTouchViewport = window.innerWidth < 1024
    const effectiveRootMargin =
      isTouchViewport && rootMargin.includes('-') ? '0px 0px 4% 0px' : rootMargin
    const effectiveThreshold = isTouchViewport ? Math.min(threshold, 0.015) : threshold
    const effectiveMinHeight = isTouchViewport ? Math.min(minIntersectHeight, 8) : minIntersectHeight

    const rect = el.getBoundingClientRect()
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 800
    const initiallyVisible = rect.bottom > 0 && rect.top < viewportHeight * 1.05

    setState(initiallyVisible ? 'visible' : 'waiting')

    let hasRevealedOnce = initiallyVisible

    const checkRectFallback = () => {
      if (mediaQuery.matches) {
        setState('visible')
        return
      }
      const r = el.getBoundingClientRect()
      const vh = window.innerHeight || document.documentElement.clientHeight || 800
      if (r.bottom > 0 && r.top < vh * 1.04) {
        hasRevealedOnce = true
        setState('visible')
      }
    }

    const unregisterFallback = registerWaitingSync(el, checkRectFallback)

    const unsubscribe = subscribeElement(el, effectiveThreshold, effectiveRootMargin, (entry) => {
      if (mediaQuery.matches) {
        setState('visible')
        return
      }

      const vh = window.innerHeight || document.documentElement.clientHeight || 800
      const bRect = entry.boundingClientRect
      const isEntering =
        entry.isIntersecting &&
        (entry.intersectionRatio > 0 ||
          entry.intersectionRect.height >= effectiveMinHeight ||
          bRect.top < vh * 1.04 ||
          bRect.height === 0)

      if (isEntering) {
        hasRevealedOnce = true
        setState('visible')
        if (once) {
          unsubscribe()
          unregisterFallback()
        }
      } else if (!entry.isIntersecting && !once && (bRect.top > vh + 48 || bRect.bottom < -48)) {
        hasRevealedOnce = false
        setState('waiting')
      } else if (once && hasRevealedOnce) {
        setState('visible')
      }
    })

    return () => {
      unsubscribe()
      unregisterFallback()
      mediaQuery.removeEventListener?.('change', onMotionPrefChange)
    }
  }, [once, threshold, rootMargin, minIntersectHeight, disabled])

  return {
    ref,
    state,
    isVisible: state === 'visible' || state === 'ssr',
  }
}
