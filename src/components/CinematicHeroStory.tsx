import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, ChevronDown, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BRAND, assetUrl } from '../data/restaurant'
import { MagneticWrap } from './MotionSection'

const TOTAL_FRAMES = 120
const START_FRAME_INDEX = 6
const FRAME_WIDTH = 1920
const FRAME_HEIGHT = 1080
const STAGE_BG = '#3F0913'
const SAFE_WIDTH_RATIO = 0.86
const SAFE_HEIGHT_RATIO = 0.9
const MAX_CONCURRENT_PRELOADS = 6

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function buildPriorityOrder(total: number, startIndex: number): number[] {
  const seen = new Set<number>()
  const order: number[] = []
  const push = (idx: number) => {
    if (idx >= startIndex && idx < total && !seen.has(idx)) {
      seen.add(idx)
      order.push(idx)
    }
  }

  push(startIndex)
  push(total - 1)
  for (let i = startIndex; i < total; i += 8) push(i)
  for (let i = startIndex; i < total; i += 2) push(i)
  for (let i = startIndex + 1; i < total; i += 2) push(i)
  return order
}

function findNearestLoadedIndex(targetIdx: number, loaded: ReadonlyArray<boolean>): number {
  if (loaded[targetIdx]) return targetIdx
  const total = loaded.length
  for (let offset = 1; offset < total; offset++) {
    const prev = targetIdx - offset
    if (prev >= 0 && loaded[prev]) return prev
    const next = targetIdx + offset
    if (next < total && loaded[next]) return next
  }
  return -1
}

/**
 * Computes scroll-driven camera zoom and horizontal focal position so the
 * background animation visibly drags from the left kitchen across Shahul Bhai
 * to the biryani platter & logo, then pulls back into the full uncropped banner.
 */
function getCameraPose(progress: number, isPortrait: boolean): { zoom: number; focalX: number } {
  const peakZoom = isPortrait ? 1.24 : 1.12
  const midZoom = isPortrait ? 1.15 : 1.07

  if (progress < 0.14) {
    const t = smoothstep(0, 0.14, progress)
    return { zoom: lerp(1.0, peakZoom, t), focalX: lerp(0.51, 0.22, t) }
  }
  if (progress < 0.52) {
    const t = smoothstep(0.14, 0.52, progress)
    return { zoom: peakZoom, focalX: lerp(0.22, 0.8, t) }
  }
  if (progress < 0.78) {
    const t = smoothstep(0.52, 0.78, progress)
    return { zoom: lerp(peakZoom, midZoom, t), focalX: lerp(0.8, 0.62, t) }
  }
  if (progress < 0.92) {
    const t = smoothstep(0.78, 0.92, progress)
    return { zoom: lerp(midZoom, 1.0, t), focalX: lerp(0.62, 0.51, t) }
  }
  return { zoom: 1.0, focalX: 0.51 }
}

function drawBurgundyBackdrop(
  ctx: CanvasRenderingContext2D,
  stageW: number,
  stageH: number,
  alpha: number
) {
  if (alpha <= 0.002) return
  ctx.save()
  ctx.globalAlpha = clamp(alpha, 0, 1)

  const baseGrad = ctx.createLinearGradient(0, 0, stageW * 0.4, stageH)
  baseGrad.addColorStop(0, '#6E1423')
  baseGrad.addColorStop(0.45, '#540D1A')
  baseGrad.addColorStop(1, '#32060E')
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, 0, stageW, stageH)

  const glowX = stageW < stageH ? stageW * 0.5 : stageW * 0.68
  const glowY = stageW < stageH ? stageH * 0.46 : stageH * 0.48
  const glowRadius = Math.max(stageW, stageH) * 0.65
  const aura = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, glowRadius)
  aura.addColorStop(0, 'rgba(216, 171, 103, 0.2)')
  aura.addColorStop(0.42, 'rgba(138, 33, 50, 0.24)')
  aura.addColorStop(1, 'rgba(42, 4, 11, 0)')
  ctx.fillStyle = aura
  ctx.fillRect(0, 0, stageW, stageH)

  if (stageW >= 1024) {
    const leftGlow = ctx.createRadialGradient(
      stageW * 0.24,
      stageH * 0.45,
      0,
      stageW * 0.24,
      stageH * 0.45,
      stageW * 0.38
    )
    leftGlow.addColorStop(0, 'rgba(216, 171, 103, 0.1)')
    leftGlow.addColorStop(1, 'rgba(42, 4, 11, 0)')
    ctx.fillStyle = leftGlow
    ctx.fillRect(0, 0, stageW, stageH)
  }

  ctx.restore()
}

function drawPannedSafeFrame(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  stageW: number,
  stageH: number,
  zoom: number,
  focalX: number,
  burgundyVeilAlpha: number
) {
  if (stageW <= 0 || stageH <= 0) return

  const imgW = image.naturalWidth || FRAME_WIDTH
  const imgH = image.naturalHeight || FRAME_HEIGHT
  const isPortrait = stageW < stageH

  ctx.fillStyle = STAGE_BG
  ctx.fillRect(0, 0, stageW, stageH)

  if (burgundyVeilAlpha < 0.996) {
    const coverScale = Math.max(stageW / imgW, stageH / imgH)
    const maxSafeScale = Math.min(
      stageW / (imgW * SAFE_WIDTH_RATIO),
      stageH / (imgH * SAFE_HEIGHT_RATIO)
    )
    const baseScale = Math.min(coverScale, maxSafeScale)

    let scale = baseScale * zoom
    if (isPortrait && zoom > 1.001) {
      const zoomMix = clamp((zoom - 1) / 0.24, 0, 1)
      const portraitPanScale = Math.max(baseScale * zoom, (stageH * 0.5) / imgH)
      scale = lerp(baseScale, portraitPanScale, zoomMix)
    }

    const drawW = imgW * scale
    const drawH = imgH * scale

    const drawX =
      drawW > stageW
        ? (stageW - drawW) * clamp(focalX, 0, 1)
        : stageW * 0.5 - drawW * 0.51

    const verticalAnchor = isPortrait ? 0.48 : 0.45
    const drawY = (stageH - drawH) * verticalAnchor

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, drawX, drawY, drawW, drawH)

    // Subtle narrow edge feathering only on exposed letterbox boundaries into burgundy STAGE_BG
    const featherSide = 14
    const featherTB = 8

    if (drawX > 1) {
      const g = ctx.createLinearGradient(drawX, 0, drawX + featherSide, 0)
      g.addColorStop(0, STAGE_BG)
      g.addColorStop(1, 'rgba(63, 9, 19, 0)')
      ctx.fillStyle = g
      ctx.fillRect(drawX, Math.max(0, drawY), featherSide, drawH)
    }

    const rightEdge = drawX + drawW
    if (rightEdge < stageW - 1) {
      const g = ctx.createLinearGradient(rightEdge - featherSide, 0, rightEdge, 0)
      g.addColorStop(0, 'rgba(63, 9, 19, 0)')
      g.addColorStop(1, STAGE_BG)
      ctx.fillStyle = g
      ctx.fillRect(rightEdge - featherSide, Math.max(0, drawY), featherSide, drawH)
    }

    if (drawY > 1) {
      const g = ctx.createLinearGradient(0, drawY, 0, drawY + featherTB)
      g.addColorStop(0, STAGE_BG)
      g.addColorStop(1, 'rgba(63, 9, 19, 0)')
      ctx.fillStyle = g
      ctx.fillRect(Math.max(0, drawX), drawY, drawW, featherTB)
    }

    const bottomEdge = drawY + drawH
    if (bottomEdge < stageH - 1) {
      const g = ctx.createLinearGradient(0, bottomEdge - featherTB, 0, bottomEdge)
      g.addColorStop(0, 'rgba(63, 9, 19, 0)')
      g.addColorStop(1, STAGE_BG)
      ctx.fillStyle = g
      ctx.fillRect(Math.max(0, drawX), bottomEdge - featherTB, drawW, featherTB)
    }
  }

  drawBurgundyBackdrop(ctx, stageW, stageH, burgundyVeilAlpha)
}

export function CinematicHeroStory() {
  const trackRef = useRef<HTMLElement | null>(null)
  const stickyRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const introOverlayRef = useRef<HTMLDivElement | null>(null)
  const midCueRef = useRef<HTMLDivElement | null>(null)
  const finalOverlayRef = useRef<HTMLDivElement | null>(null)
  const progressBarRef = useRef<HTMLDivElement | null>(null)

  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const sync = () => setReducedMotion(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  useEffect(() => {
    if (reducedMotion) return

    const track = trackRef.current
    const sticky = stickyRef.current
    const stage = stageRef.current
    const canvas = canvasRef.current
    if (!track || !sticky || !stage || !canvas) return

    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    let isDestroyed = false
    let rafId = 0
    let lastTime = 0
    let stageW = 0
    let stageH = 0
    let lastDrawnFrame = -1
    let lastDrawnZoom = -1
    let lastDrawnFocalX = -1
    let lastDrawnVeilAlpha = -1

    const useSmallTier = window.innerWidth < 768
    const suffix = useSmallTier ? '-sm.webp' : '.webp'
    const frameUrls = Array.from({ length: TOTAL_FRAMES }, (_, idx) =>
      assetUrl(`animations/msk-hero/frame-${String(idx).padStart(3, '0')}${suffix}`)
    )

    const images: Array<HTMLImageElement | null> = new Array(TOTAL_FRAMES).fill(null)
    const loaded: boolean[] = new Array(TOTAL_FRAMES).fill(false)

    const measureProgress = (): number => {
      const rect = track.getBoundingClientRect()
      const maxScrollable = Math.max(track.offsetHeight - sticky.offsetHeight, 1)
      return clamp(-rect.top / maxScrollable, 0, 1)
    }

    let targetProgress = measureProgress()
    let smoothProgress = targetProgress

    const updateOverlays = (progress: number) => {
      const introAlpha = 1 - smoothstep(0.02, 0.17, progress)
      const introShift = (1 - introAlpha) * -22

      const midCueAlpha =
        progress > 0.14 && progress < 0.84
          ? smoothstep(0.14, 0.24, progress) * (1 - smoothstep(0.72, 0.84, progress))
          : 0

      const finalAlpha = smoothstep(0.84, 0.96, progress)
      const finalShift = (1 - finalAlpha) * 18

      if (introOverlayRef.current) {
        introOverlayRef.current.style.opacity = introAlpha.toFixed(3)
        introOverlayRef.current.style.transform = `translate3d(0, ${introShift.toFixed(1)}px, 0)`
        introOverlayRef.current.style.pointerEvents = introAlpha > 0.25 ? 'auto' : 'none'
      }

      if (midCueRef.current) {
        midCueRef.current.style.opacity = midCueAlpha.toFixed(3)
      }

      if (finalOverlayRef.current) {
        finalOverlayRef.current.style.opacity = finalAlpha.toFixed(3)
        finalOverlayRef.current.style.transform = `translate3d(0, ${finalShift.toFixed(1)}px, 0)`
        finalOverlayRef.current.style.pointerEvents = finalAlpha > 0.25 ? 'auto' : 'none'
      }

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress.toFixed(4)})`
      }
    }

    const getDesiredFrameIndex = (progress: number): number => {
      const seqT = clamp((clamp(progress, 0, 1) - 0.02) / 0.98, 0, 1)
      return Math.round(START_FRAME_INDEX + seqT * (TOTAL_FRAMES - 1 - START_FRAME_INDEX))
    }

    const renderFrame = (force = false) => {
      if (stageW <= 0 || stageH <= 0) return

      const clampedProgress = clamp(smoothProgress, 0, 1)
      const desiredIndex = getDesiredFrameIndex(clampedProgress)
      const drawIndex = findNearestLoadedIndex(desiredIndex, loaded)
      const isPortrait = stageW < stageH
      const { zoom, focalX } = getCameraPose(clampedProgress, isPortrait)
      const burgundyVeilAlpha = 1 - smoothstep(0.02, 0.19, clampedProgress)

      if (drawIndex === -1 || burgundyVeilAlpha >= 0.996) {
        if (force || lastDrawnFrame !== -2 || Math.abs(lastDrawnVeilAlpha - 1) >= 0.002) {
          drawBurgundyBackdrop(ctx, stageW, stageH, 1)
          lastDrawnFrame = -2
          lastDrawnZoom = zoom
          lastDrawnFocalX = focalX
          lastDrawnVeilAlpha = 1
        }
        return
      }

      if (
        !force &&
        drawIndex === lastDrawnFrame &&
        Math.abs(zoom - lastDrawnZoom) < 0.0008 &&
        Math.abs(focalX - lastDrawnFocalX) < 0.0008 &&
        Math.abs(burgundyVeilAlpha - lastDrawnVeilAlpha) < 0.002
      ) {
        return
      }

      const img = images[drawIndex]
      if (!img) return

      drawPannedSafeFrame(ctx, img, stageW, stageH, zoom, focalX, burgundyVeilAlpha)
      lastDrawnFrame = drawIndex
      lastDrawnZoom = zoom
      lastDrawnFocalX = focalX
      lastDrawnVeilAlpha = burgundyVeilAlpha
    }

    const syncCanvasSize = () => {
      const rect = stage.getBoundingClientRect()
      const nextW = Math.max(1, Math.round(rect.width))
      const nextH = Math.max(1, Math.round(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)

      stageW = nextW
      stageH = nextH

      const pixelW = Math.round(nextW * dpr)
      const pixelH = Math.round(nextH * dpr)
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW
        canvas.height = pixelH
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      renderFrame(true)
    }

    const tick = (now: number) => {
      rafId = 0
      if (isDestroyed) return

      const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 60
      lastTime = now

      const diff = targetProgress - smoothProgress
      if (Math.abs(diff) < 0.0002) {
        smoothProgress = targetProgress
        lastTime = 0
      } else {
        const damping = 1 - Math.exp(-11 * dt)
        smoothProgress += diff * damping
        rafId = window.requestAnimationFrame(tick)
      }

      updateOverlays(smoothProgress)
      renderFrame()
    }

    const scheduleTick = () => {
      if (rafId === 0 && !isDestroyed) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const onScroll = () => {
      targetProgress = measureProgress()
      scheduleTick()
    }

    const onResize = () => {
      syncCanvasSize()
      targetProgress = measureProgress()
      scheduleTick()
    }

    syncCanvasSize()
    updateOverlays(smoothProgress)

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null
    resizeObserver?.observe(stage)

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('touchmove', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    window.visualViewport?.addEventListener('resize', onResize)

    const queue = buildPriorityOrder(TOTAL_FRAMES, START_FRAME_INDEX)
    let cursor = 0

    const loadNext = () => {
      if (isDestroyed || cursor >= queue.length) return
      const idx = queue[cursor++]
      const img = new Image()
      img.decoding = 'async'
      img.src = frameUrls[idx]
      images[idx] = img

      const markLoaded = () => {
        if (isDestroyed) return
        loaded[idx] = true
        const desired = getDesiredFrameIndex(smoothProgress)
        if (
          lastDrawnFrame < START_FRAME_INDEX ||
          Math.abs(idx - desired) <= Math.abs(lastDrawnFrame - desired)
        ) {
          renderFrame(true)
        }
        loadNext()
      }

      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(markLoaded, markLoaded)
        } else {
          markLoaded()
        }
      }
      img.onerror = () => {
        loadNext()
      }
    }

    const workers = Math.min(MAX_CONCURRENT_PRELOADS, queue.length)
    for (let i = 0; i < workers; i++) {
      loadNext()
    }

    return () => {
      isDestroyed = true
      if (rafId !== 0) window.cancelAnimationFrame(rafId)
      resizeObserver?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('touchmove', onScroll)
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
    }
  }, [reducedMotion])

  // Accessible static hero view when OS Reduced Motion is enabled
  if (reducedMotion) {
    return (
      <section
        aria-label="MSK Shahul Bhai Biryani – Taste Tradition Together"
        className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-gradient-to-b from-[#6E1423] via-[#4C0B17] to-[#2B060D] pt-20 pb-8 text-white sm:pt-24 sm:pb-10"
      >
        <div className="mx-auto hidden w-full max-w-7xl px-5 pt-4 text-center sm:px-8 portrait:block">
          <h1 className="font-serif text-3xl leading-tight font-extrabold text-white">
            THE TASTE THAT BRINGS <em className="text-gold italic">EVERYONE TOGETHER.</em>
          </h1>
        </div>

        <div className="relative my-auto w-full flex-1 flex items-center justify-center px-0 lg:px-6">
          <img
            src={assetUrl('animations/msk-hero/final-banner.webp')}
            srcSet={`${assetUrl('animations/msk-hero/final-banner-sm.webp')} 800w, ${assetUrl('animations/msk-hero/final-banner.webp')} 1280w`}
            sizes="100vw"
            alt="Shahul Bhai with steaming biryani platter and MSK Shahul Bhai Biryani banner"
            width={FRAME_WIDTH}
            height={FRAME_HEIGHT}
            fetchPriority="high"
            className="mx-auto max-h-[76svh] w-full max-w-7xl object-contain"
          />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 px-5 sm:flex-row sm:px-8 sm:pr-44 lg:px-10">
          <p className="hidden text-xs tracking-[0.16em] text-gold-soft uppercase lg:block">
            {BRAND.areaSummary}
          </p>
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Link
              to="/menu/"
              className="inline-flex min-h-[44px] items-center justify-center gap-2.5 rounded-lg border border-gold/60 bg-brand-primary px-5 py-2.5 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-md"
            >
              <span>EXPLORE OUR MENU</span>
              <ArrowRight className="h-4 w-4 text-gold-soft" />
            </Link>
            <Link
              to="/about/#visit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-gold/55 bg-white px-5 py-2.5 text-xs font-semibold tracking-[0.14em] text-brand-deep uppercase shadow-md"
            >
              <MapPin className="h-4 w-4 text-brand-primary" />
              <span>CONTACT US</span>
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      ref={trackRef}
      aria-label="MSK Shahul Bhai Biryani interactive scroll hero showcase"
      className="relative h-[300svh] bg-[#3F0913] sm:h-[320svh] lg:h-[340svh]"
    >
      <div
        ref={stickyRef}
        className="sticky top-0 h-[100svh] w-full overflow-hidden bg-gradient-to-b from-[#6E1423] via-[#540D1A] to-[#32060E]"
      >
        {/* Scroll-Scrubbed & Smoothly Panned Canvas Stage (clears 72px fixed header) */}
        <div ref={stageRef} className="absolute inset-x-0 top-[72px] bottom-0">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Scroll-driven animation assembling the MSK Shahul Bhai Biryani kitchen, chef Shahul Bhai, steaming biryani platter, and brand banner"
            className="block h-full w-full"
          />
        </div>

        {/* Opening Editorial Intro (0% -> 16%, symmetrical two-column royal layout on desktop, centerpiece on mobile) */}
        <div
          ref={introOverlayRef}
          className="pointer-events-auto absolute inset-x-0 top-[68px] bottom-3 z-20 mx-auto flex max-w-7xl flex-col justify-between px-4 pt-2 pb-2 min-[360px]:top-[76px] sm:bottom-6 sm:px-8 sm:pt-5 sm:pb-3 lg:px-10"
        >
          <div className="my-auto grid w-full grid-cols-1 items-center gap-3 min-[360px]:gap-3.5 sm:gap-6 lg:grid-cols-12 lg:gap-10">
            {/* Editorial Headline & Heritage Callout */}
            <div className="mx-auto max-w-xl text-center lg:col-span-5 lg:mx-0 lg:text-left">
              <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-gold/55 bg-[#3F0913]/85 px-2.5 py-1 backdrop-blur-md min-[360px]:mb-2 min-[360px]:gap-2 min-[360px]:px-3 sm:mb-4 sm:gap-2.5 sm:px-3.5 sm:py-1.5 [@media(max-height:540px)]:hidden">
                <span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-gold" />
                <span className="font-royal text-[8.5px] font-semibold tracking-[0.18em] text-gold-soft uppercase min-[360px]:text-[9px] min-[360px]:tracking-[0.22em] sm:text-[11px]">
                  THE ART OF BIRYANI · EST. {BRAND.establishedYear}
                </span>
              </div>

              <h1 className="font-serif text-[1.6rem] leading-[1.04] font-extrabold tracking-tight text-white drop-shadow-[0_4px_20px_rgba(32,4,9,0.75)] min-[360px]:text-[1.9rem] sm:text-5xl lg:text-[4.1rem]">
                MORE THAN{' '}
                <em className="font-luxury msk-gold-foil inline-block whitespace-nowrap text-[1.15em] font-bold italic tracking-normal lg:block">
                  A Meal.
                </em>
              </h1>

              <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-cream/95 drop-shadow-[0_2px_12px_rgba(32,4,9,0.72)] min-[360px]:mt-1.5 min-[360px]:text-xs sm:mt-4 sm:text-lg lg:mx-0 [@media(max-height:520px)]:hidden">
                A tradition of flavour, crafted with passion.
              </p>

              <div className="mt-5 hidden items-center gap-3 border-t border-gold/25 pt-4 text-[10px] font-semibold tracking-[0.16em] whitespace-nowrap text-gold-soft/85 uppercase lg:flex">
                <span>Dum Biryani</span>
                <span aria-hidden="true" className="text-gold">
                  ◆
                </span>
                <span>Mandi 6:30 PM</span>
                <span aria-hidden="true" className="text-gold">
                  ◆
                </span>
                <span>Royal Catering</span>
              </div>
            </div>

            {/* Imperial Royal Shop Nameplate filling the opening burgundy canvas */}
            <div className="lg:col-span-7">
              <div className="relative mx-auto w-full max-w-[296px] overflow-hidden rounded-[1.35rem] border border-gold/40 bg-gradient-to-br from-[#5D101E]/78 via-[#3B0812]/72 to-[#220308]/86 px-4 py-3.5 text-center shadow-[0_28px_72px_-16px_rgba(16,2,5,0.85)] backdrop-blur-md min-[360px]:max-w-[350px] min-[360px]:rounded-[1.5rem] min-[360px]:px-5 min-[360px]:py-4 sm:max-w-[500px] sm:rounded-[2.1rem] sm:px-9 sm:py-7 lg:mr-0 lg:ml-auto lg:max-w-[575px] lg:py-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_34%,rgba(216,171,103,0.18),transparent_68%)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 rounded-[1rem] border border-gold/22 min-[360px]:rounded-[1.15rem] sm:inset-3.5 sm:rounded-[1.6rem]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3.5 left-3.5 h-1.5 w-1.5 rotate-45 bg-gold/75 sm:top-5 sm:left-5"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3.5 right-3.5 h-1.5 w-1.5 rotate-45 bg-gold/75 sm:top-5 sm:right-5"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3.5 left-3.5 h-1.5 w-1.5 rotate-45 bg-gold/75 sm:bottom-5 sm:left-5"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3.5 bottom-3.5 h-1.5 w-1.5 rotate-45 bg-gold/75 sm:right-5 sm:bottom-5"
                />

                <div className="relative mx-auto flex items-center justify-center gap-2.5 min-[360px]:gap-3 sm:gap-4 [@media(max-height:520px)]:hidden">
                  <span className="h-[1px] w-8 bg-gradient-to-r from-transparent to-gold/70 min-[360px]:w-10 sm:w-16" />
                  <div className="relative flex items-center justify-center">
                    <span
                      aria-hidden="true"
                      className="msk-crest-aura pointer-events-none absolute inset-[-6px] rounded-full bg-[radial-gradient(circle,rgba(216,171,103,0.34),transparent_70%)]"
                    />
                    <img
                      src={BRAND.logoPath}
                      alt="MSK Shahul Bhai Biryani Royal Crest"
                      width={56}
                      height={70}
                      className="relative h-8 w-auto rounded-full object-contain drop-shadow-[0_4px_14px_rgba(24,3,7,0.7)] min-[360px]:h-9 sm:h-14"
                    />
                  </div>
                  <span className="h-[1px] w-8 bg-gradient-to-l from-transparent to-gold/70 min-[360px]:w-10 sm:w-16" />
                </div>

                <p className="font-royal relative mt-1 text-[7.5px] font-semibold tracking-[0.28em] text-gold-soft/90 uppercase min-[360px]:mt-1.5 min-[360px]:text-[8px] min-[360px]:tracking-[0.38em] sm:mt-3 sm:text-[11px]">
                  ROYAL DUM HERITAGE · EST. {BRAND.establishedYear}
                </p>

                <div className="relative mt-1 sm:mt-2.5">
                  <span className="font-royal block text-[9px] font-bold tracking-[0.46em] text-gold-soft min-[360px]:text-[10px] min-[360px]:tracking-[0.54em] sm:text-sm">
                    M · S · K
                  </span>
                  <span className="font-luxury msk-gold-foil mt-0.5 block px-1 text-[2rem] leading-[0.95] font-bold italic tracking-[0.01em] min-[360px]:text-[2.45rem] sm:text-[3.85rem] lg:text-[4.35rem]">
                    Shahul Bhai
                  </span>
                  <span className="font-royal mt-0.5 block text-[1.05rem] font-extrabold tracking-[0.28em] text-white drop-shadow-[0_4px_14px_rgba(20,3,6,0.75)] min-[360px]:text-[1.2rem] min-[360px]:tracking-[0.36em] sm:mt-1 sm:text-[1.95rem] lg:text-[2.2rem]">
                    BIRYANI
                  </span>
                </div>

                <div className="relative mx-auto my-1.5 flex max-w-xs items-center justify-center gap-2 min-[360px]:my-2 min-[360px]:gap-2.5 sm:my-3.5 [@media(max-height:520px)]:hidden">
                  <span className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-gold/55 to-gold/80" />
                  <span className="font-royal text-[7.5px] font-semibold tracking-[0.22em] text-gold uppercase min-[360px]:text-[8px] min-[360px]:tracking-[0.26em] sm:text-[9px]">
                    BIRYANI &amp; CATERING
                  </span>
                  <span className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-gold/55 to-gold/80" />
                </div>

                <p className="font-luxury relative text-[13px] leading-snug font-semibold italic tracking-wide text-cream/95 min-[360px]:text-[14px] sm:text-xl">
                  &ldquo;{BRAND.heritageTagline}&rdquo;
                </p>

                <p className="relative mt-0.5 text-[7.5px] font-semibold tracking-[0.2em] text-gold/85 uppercase min-[360px]:mt-1 min-[360px]:text-[8px] min-[360px]:tracking-[0.24em] sm:mt-2 sm:text-[10px]">
                  {BRAND.locality} · {BRAND.city}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-1.5 pr-11 pb-0.5 min-[360px]:gap-2 min-[360px]:pr-0 min-[360px]:pb-1 sm:flex-row sm:gap-2.5 sm:pr-44 sm:pb-2">
            <span className="hidden text-[10px] font-semibold tracking-[0.22em] text-cream/75 uppercase sm:inline">
              Melapalayam, Tirunelveli · Authentic Dum Handi
            </span>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-gold/50 bg-[#3F0913]/85 px-3 py-1 text-[8.5px] font-semibold tracking-[0.14em] text-gold-soft uppercase backdrop-blur-md min-[360px]:gap-2.5 min-[360px]:px-4 min-[360px]:py-1.5 min-[360px]:text-[10px] min-[360px]:tracking-[0.2em] sm:py-2 sm:text-[11px]">
              <span>SCROLL TO EXPERIENCE</span>
              <ChevronDown className="animate-scroll-cue h-3.5 w-3.5 text-gold" />
            </div>
            <a
              href="#brand-intro"
              onClick={(e) => {
                e.preventDefault()
                document.getElementById('brand-intro')?.scrollIntoView({ behavior: 'smooth' })
              }}
              className="text-[9.5px] font-semibold tracking-[0.14em] text-cream/80 underline decoration-gold/50 underline-offset-4 transition-colors hover:text-gold-soft min-[360px]:text-[10px] min-[360px]:tracking-[0.16em]"
            >
              Skip to Kitchen Story
            </a>
          </div>
        </div>

        {/* Quiet Scroll Cue during Mid-Assembly Pan (15% -> 84%) */}
        <div
          ref={midCueRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center pr-14 sm:pr-44"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-[#3F0913]/78 px-3.5 py-1 text-[10px] font-medium tracking-[0.2em] text-gold-soft/90 uppercase backdrop-blur-sm">
            <span>Scroll to reveal</span>
            <ArrowDown className="h-3 w-3 text-gold" />
          </span>
        </div>

        {/* Final Assembled Banner Overlay (84% -> 100%): clear of Chef & MSK Shahul Bhai Biryani */}
        <div
          ref={finalOverlayRef}
          style={{ opacity: 0, pointerEvents: 'none' }}
          className="absolute inset-x-0 top-[70px] bottom-4 z-20 mx-auto flex max-w-7xl flex-col justify-between px-4 pt-2 pb-1 min-[360px]:top-[76px] min-[360px]:bottom-5 min-[360px]:px-5 sm:px-8 lg:justify-end lg:px-10"
        >
          {/* Mobile Portrait Top Heading (sits in upper dark space above uncropped banner) */}
          <div className="mx-auto hidden max-w-md text-center portrait:block">
            <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-gold/55 bg-[#3F0913]/85 px-3 py-1 backdrop-blur-md min-[360px]:mb-2">
              <img
                src={BRAND.logoPath}
                alt="MSK Shahul Bhai Biryani emblem"
                width={24}
                height={30}
                className="h-4 w-auto rounded-full object-contain min-[360px]:h-5"
              />
              <span className="font-royal text-[8.5px] font-bold tracking-[0.16em] text-gold-soft uppercase min-[360px]:text-[9px] min-[360px]:tracking-[0.18em]">
                MSK SHAHUL BHAI BIRYANI
              </span>
            </div>
            <h2 className="font-serif text-[1.25rem] leading-[1.1] font-extrabold text-white drop-shadow-[0_4px_16px_rgba(26,4,8,0.9)] min-[360px]:text-[1.45rem] sm:text-2xl">
              THE TASTE THAT BRINGS{' '}
              <em className="font-luxury msk-gold-foil text-[1.12em] font-bold italic">
                Everyone Together.
              </em>
            </h2>
          </div>

          {/* Bottom Dock Actions (positioned cleanly below artwork on both desktop & mobile) */}
          <div className="mr-12 flex flex-col items-center justify-between gap-2 rounded-2xl border border-gold/30 bg-[#2B060D]/84 px-3 py-2.5 backdrop-blur-md min-[360px]:mr-14 min-[360px]:gap-2.5 min-[360px]:px-3.5 sm:mr-36 sm:flex-row sm:gap-3 sm:px-5 sm:py-3.5">
            <div className="flex w-full flex-wrap items-center justify-center gap-2 min-[360px]:gap-2.5 sm:w-auto sm:justify-start">
              <MagneticWrap className="flex-1 sm:flex-initial" strength={3.5}>
                <Link
                  to="/menu/"
                  className="msk-btn group inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-gold/65 bg-brand-primary px-3.5 py-2 text-[10px] font-semibold tracking-[0.12em] text-white uppercase shadow-md hover:bg-brand-secondary min-[360px]:gap-2.5 min-[360px]:px-5 min-[360px]:text-[11px] min-[360px]:tracking-[0.14em] sm:w-auto"
                >
                  <span>EXPLORE OUR MENU</span>
                  <ArrowRight className="msk-arrow-right h-3.5 w-3.5 shrink-0 text-gold-soft" />
                </Link>
              </MagneticWrap>
              <MagneticWrap className="flex-1 sm:flex-initial" strength={3.5}>
                <Link
                  to="/about/#visit"
                  className="msk-btn inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-gold/55 bg-white/95 px-3.5 py-2 text-[10px] font-semibold tracking-[0.12em] text-brand-deep uppercase shadow-md hover:bg-cream min-[360px]:px-5 min-[360px]:text-[11px] min-[360px]:tracking-[0.14em] sm:w-auto"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
                  <span>CONTACT US</span>
                </Link>
              </MagneticWrap>
            </div>

            <a
              href="#brand-intro"
              onClick={(e) => {
                e.preventDefault()
                document.getElementById('brand-intro')?.scrollIntoView({ behavior: 'smooth' })
              }}
              className="inline-flex items-center gap-2 text-center text-[10px] font-semibold tracking-[0.12em] text-gold-soft uppercase transition-colors hover:text-white min-[360px]:tracking-[0.16em] sm:tracking-[0.18em]"
            >
              <span>Explore Full Kitchen Story</span>
              <ArrowDown className="animate-scroll-cue h-3.5 w-3.5 shrink-0" />
            </a>
          </div>
        </div>

        {/* Subtle Bottom Gold Progress Indicator */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px] bg-white/10"
        >
          <div
            ref={progressBarRef}
            className="h-full origin-left bg-gradient-to-r from-gold via-gold-soft to-white will-change-transform"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </div>
    </section>
  )
}
