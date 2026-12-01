import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, ChevronDown, MapPin, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BRAND, assetUrl } from '../data/restaurant'
import { MagneticWrap } from './MotionSection'

const TOTAL_SEQUENCE_FRAMES = 60
const TOTAL_BEATS = 12

interface LoadedImageEntry {
  img: HTMLImageElement
  loaded: boolean
  failed: boolean
}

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

/** Envelope fading smoothly in across [inStart..inEnd], holding, and fading out across [outStart..outEnd] */
function beatEnvelope(
  beat: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number
): number {
  if (beat < inStart || beat > outEnd) return 0
  if (beat < inEnd) return smoothstep(inStart, inEnd, beat)
  if (beat > outStart) return 1 - smoothstep(outStart, outEnd, beat)
  return 1
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cw: number,
  ch: number,
  scale = 1,
  focalX = 0.5,
  focalY = 0.5,
  alpha = 1
) {
  if (!img.complete || img.naturalWidth === 0 || alpha <= 0.004) return

  const iw = img.naturalWidth
  const ih = img.naturalHeight
  const imgAspect = iw / ih
  const canvasAspect = cw / ch

  ctx.save()
  ctx.globalAlpha = clamp(alpha, 0, 1)

  // Portrait video frames rendered onto wide landscape viewport: studio ambient backdrop + feathered portrait subject
  if (imgAspect < canvasAspect * 0.78) {
    // Subtle dark tinted studio reflection filling widescreen edges cleanly
    const bgScale = Math.max(cw / iw, ch / ih) * scale * 1.16
    const bgW = iw * bgScale
    const bgH = ih * bgScale
    ctx.save()
    ctx.globalAlpha = clamp(alpha * 0.14, 0, 1)
    ctx.drawImage(img, (cw - bgW) * 0.5, (ch - bgH) * 0.48, bgW, bgH)
    ctx.restore()

    // Deep burgundy wash over extended sides so food remains crisp centerpiece
    const sideGrad = ctx.createLinearGradient(0, 0, cw, 0)
    sideGrad.addColorStop(0, `rgba(26, 4, 9, ${0.96 * alpha})`)
    sideGrad.addColorStop(0.32, `rgba(26, 4, 9, ${0.52 * alpha})`)
    sideGrad.addColorStop(0.5, `rgba(26, 4, 9, ${0.08 * alpha})`)
    sideGrad.addColorStop(0.68, `rgba(26, 4, 9, ${0.52 * alpha})`)
    sideGrad.addColorStop(1, `rgba(26, 4, 9, ${0.96 * alpha})`)
    ctx.fillStyle = sideGrad
    ctx.fillRect(0, 0, cw, ch)

    // Centered crisp portrait hero stage with deep edge feathering
    const fgH = ch * scale
    const fgW = fgH * imgAspect
    const fgX = (cw - fgW) * focalX
    const fgY = (ch - fgH) * focalY

    ctx.drawImage(img, fgX, fgY, fgW, fgH)

    // Wide feathered seam masks along portrait boundaries on widescreen
    const featherW = Math.min(fgW * 0.36, 170)
    const leftEdge = ctx.createLinearGradient(fgX - 4, 0, fgX + featherW, 0)
    leftEdge.addColorStop(0, `rgba(26, 4, 9, ${0.98 * alpha})`)
    leftEdge.addColorStop(0.35, `rgba(26, 4, 9, ${0.65 * alpha})`)
    leftEdge.addColorStop(1, 'rgba(26, 4, 9, 0)')
    ctx.fillStyle = leftEdge
    ctx.fillRect(Math.max(0, fgX - 4), 0, featherW + 4, ch)

    const rightEdge = ctx.createLinearGradient(fgX + fgW - featherW, 0, fgX + fgW + 4, 0)
    rightEdge.addColorStop(0, 'rgba(26, 4, 9, 0)')
    rightEdge.addColorStop(0.65, `rgba(26, 4, 9, ${0.65 * alpha})`)
    rightEdge.addColorStop(1, `rgba(26, 4, 9, ${0.98 * alpha})`)
    ctx.fillStyle = rightEdge
    ctx.fillRect(fgX + fgW - featherW, 0, featherW + 4, ch)

    ctx.restore()
    return
  }

  // Standard aspect-matched cover render (portrait clip on mobile, landscape plates on desktop, smart focal point on mobile plates)
  const baseScale = Math.max(cw / iw, ch / ih) * scale
  const dw = iw * baseScale
  const dh = ih * baseScale
  const dx = (cw - dw) * focalX
  const dy = (ch - dh) * focalY
  ctx.drawImage(img, dx, dy, dw, dh)
  ctx.restore()
}

export function CinematicHeroStory() {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const fallbackVideoRef = useRef<HTMLVideoElement | null>(null)
  const progressBarRef = useRef<HTMLDivElement | null>(null)
  const beatCounterRef = useRef<HTMLSpanElement | null>(null)
  const posterLayerRef = useRef<HTMLDivElement | null>(null)
  const beatOverlayRefs = useRef<Array<HTMLDivElement | null>>([])
  const chickenChipRef = useRef<HTMLSpanElement | null>(null)
  const muttonChipRef = useRef<HTMLSpanElement | null>(null)

  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const update = () => setReducedMotion(mq.matches)
    update()
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [])

  useEffect(() => {
    if (reducedMotion) return

    const track = trackRef.current
    const canvas = canvasRef.current
    if (!track || !canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const isMobileWidth = () => window.innerWidth < 768
    const useSmallTier = isMobileWidth()

    const cache = new Map<string, LoadedImageEntry>()
    const seqUrls = Array.from({ length: TOTAL_SEQUENCE_FRAMES }, (_, idx) => {
      const suffix = useSmallTier ? '-sm.webp' : '.webp'
      return assetUrl(`animations/msk-biryani/frames/frame-${String(idx).padStart(3, '0')}${suffix}`)
    })
    const plateUrls = {
      serving: assetUrl(`images/story/05-signature-serving${useSmallTier ? '-sm.webp' : '.webp'}`),
      mutton: assetUrl(`images/story/06-plated-mutton-biryani${useSmallTier ? '-sm.webp' : '.webp'}`),
      chicken: assetUrl(`images/story/07-chicken-biryani${useSmallTier ? '-sm.webp' : '.webp'}`),
      finalHero: assetUrl(`images/story/08-final-hero${useSmallTier ? '-sm.webp' : '.webp'}`),
    }

    let isDestroyed = false
    let needsDraw = true
    let hasPaintedFirstFrame = false

    const loadUrl = (url: string): Promise<void> =>
      new Promise((resolve) => {
        if (isDestroyed || cache.has(url)) {
          resolve()
          return
        }
        const img = new Image()
        img.decoding = 'async'
        const entry: LoadedImageEntry = { img, loaded: false, failed: false }
        cache.set(url, entry)

        img.onload = () => {
          entry.loaded = true
          needsDraw = true
          resolve()
        }
        img.onerror = () => {
          entry.failed = true
          resolve()
        }
        img.src = url
      })

    const getNearestLoadedSeq = (targetIndex: number): LoadedImageEntry | null => {
      const clamped = clamp(Math.round(targetIndex), 0, TOTAL_SEQUENCE_FRAMES - 1)
      const exact = cache.get(seqUrls[clamped])
      if (exact?.loaded) return exact

      for (let offset = 1; offset < TOTAL_SEQUENCE_FRAMES; offset++) {
        if (clamped - offset >= 0) {
          const prev = cache.get(seqUrls[clamped - offset])
          if (prev?.loaded) return prev
        }
        if (clamped + offset < TOTAL_SEQUENCE_FRAMES) {
          const next = cache.get(seqUrls[clamped + offset])
          if (next?.loaded) return next
        }
      }
      return null
    }

    const getLoadedOrFallback = (url: string, fallbackFrameIdx = 59): LoadedImageEntry | null => {
      const entry = cache.get(url)
      if (entry?.loaded) return entry
      return getNearestLoadedSeq(fallbackFrameIdx)
    }

    // Progressive staggered preloading queue:
    // Priority 0: Keyframe stride across the 60 video frames + signature serving plate
    // Priority 1: Remaining intermediate video frames in batches of 4
    // Priority 2: Late plates (Mutton, Chicken, Final Hero)
    const runProgressiveLoader = async () => {
      const priorityIndices = [0, 6, 12, 18, 24, 30, 35, 38, 44, 50, 55, 59]
      await Promise.all(priorityIndices.map((idx) => loadUrl(seqUrls[idx])))
      if (isDestroyed) return

      // Preload serving & final plates cleanly early so fast scrolling never hits a black frame
      void loadUrl(plateUrls.serving)

      const remainingIndices: number[] = []
      const prioritySet = new Set(priorityIndices)
      for (let i = 1; i < TOTAL_SEQUENCE_FRAMES; i++) {
        if (!prioritySet.has(i)) remainingIndices.push(i)
      }

      for (let i = 0; i < remainingIndices.length; i += 4) {
        if (isDestroyed) return
        const chunk = remainingIndices.slice(i, i + 4)
        await Promise.all(chunk.map((idx) => loadUrl(seqUrls[idx])))
      }

      if (isDestroyed) return
      await Promise.all([
        loadUrl(plateUrls.mutton),
        loadUrl(plateUrls.chicken),
        loadUrl(plateUrls.finalHero),
      ])
    }

    void runProgressiveLoader()

    // Resize canvas safely capped at DPR 2
    let viewW = window.innerWidth
    let viewH = window.innerHeight
    const syncCanvasSize = () => {
      viewW = canvas.clientWidth || window.innerWidth
      viewH = canvas.clientHeight || window.innerHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const pw = Math.round(viewW * dpr)
      const ph = Math.round(viewH * dpr)
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw
        canvas.height = ph
        needsDraw = true
      }
    }
    syncCanvasSize()

    // Ambient floating ember / aromatic spice specks (lightweight pooled array, 0 allocations per frame)
    const embers = Array.from({ length: 16 }, (_, idx) => ({
      x: ((idx * 37) % 96) / 100 + 0.02,
      y: ((idx * 61) % 90) / 100 + 0.05,
      size: 1.2 + (idx % 3) * 0.75,
      speed: 0.014 + (idx % 4) * 0.005,
      phase: idx * 1.15,
    }))

    let targetBeat = 0
    let smoothBeat = 0
    let isInViewport = true
    let rafId = 0

    const computeScrollTarget = () => {
      const rect = track.getBoundingClientRect()
      const maxScrollable = Math.max(track.offsetHeight - window.innerHeight, 1)
      const scrolled = clamp(-rect.top, 0, maxScrollable)
      const normalized = scrolled / maxScrollable
      targetBeat = normalized * TOTAL_BEATS
    }

    const updateBeatHud = (beat: number) => {
      const activeRanges: Array<[number, number, number, number, number]> = [
        // Beat 01 (0-0.5): immediately visible at load, fades cleanly between 0.35 and 0.95
        [-0.5, 0.0, 0.35, 0.95, 0],
        // Beat 02 (0.5-2.5): subtle caption while handi opens
        [0.95, 1.45, 2.1, 2.5, 1],
        // Beat 03 (2.5-3.5): The Aroma / Magic is in the Dum
        [2.3, 2.7, 3.3, 3.7, 2],
        // Beat 04 (3.5-5.5): Mutton Macro / Crafted for Cravings
        [3.65, 4.15, 5.15, 5.6, 3],
        // Beat 05 (5.5-7.5): Signature Serving / Made to Be Savoured
        [5.6, 6.1, 7.1, 7.55, 4],
        // Beat 06 (7.5-9.0): The Feast / Mutton & Chicken Biryani
        [7.45, 7.85, 8.75, 9.15, 5],
        // Beat 07 (9.0-10.5): 10 Years of Catering Experience
        [9.05, 9.45, 10.2, 10.58, 6],
        // Beat 08 (10.5-12.0): Final Brand Hero & CTAs (stays solid until 12.5)
        [10.45, 10.88, 12.5, 13.0, 7],
      ]

      for (const [inS, inE, outS, outE, idx] of activeRanges) {
        const el = beatOverlayRefs.current[idx]
        if (!el) continue
        const alpha = beatEnvelope(beat, inS, inE, outS, outE)
        const slideOffset =
          idx === 0
            ? lerp(0, -18, 1 - alpha)
            : idx === 7
              ? lerp(22, 0, smoothstep(inS, inE, beat))
              : beat < inE
                ? lerp(22, 0, smoothstep(inS, inE, beat))
                : lerp(0, -16, 1 - alpha)

        el.style.opacity = alpha.toFixed(3)
        el.style.transform = `translate3d(0, ${slideOffset.toFixed(1)}px, 0)`
        el.style.pointerEvents = alpha > 0.35 ? 'auto' : 'none'
      }

      // Highlight Mutton vs Chicken badge smoothly across Beat 06 (7.5 -> 9.0)
      if (muttonChipRef.current && chickenChipRef.current) {
        const muttonActive = beat >= 7.35 && beat < 8.3
        const chickenActive = beat >= 8.2 && beat <= 9.25
        muttonChipRef.current.dataset.active = muttonActive ? 'true' : 'false'
        chickenChipRef.current.dataset.active = chickenActive ? 'true' : 'false'
      }

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${clamp(beat / TOTAL_BEATS, 0, 1).toFixed(4)})`
      }
      if (beatCounterRef.current) {
        const stepIdx =
          beat < 0.85
            ? 1
            : beat < 2.4
              ? 2
              : beat < 3.65
                ? 3
                : beat < 5.6
                  ? 4
                  : beat < 7.5
                    ? 5
                    : beat < 9.05
                      ? 6
                      : beat < 10.5
                        ? 7
                        : 8
        beatCounterRef.current.textContent = `0${stepIdx} / 08`
      }
    }

    const renderScene = (beat: number, timeSec: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const cw = canvas.width
      const ch = canvas.height
      if (cw === 0 || ch === 0) return

      ctx.fillStyle = '#1A0409'
      ctx.fillRect(0, 0, cw, ch)

      const isCompact = viewW < 1024

      // Helper: Draw interpolated MP4 sequence frame `seqFloat`
      const drawSequenceAt = (seqFloat: number, scale: number, alpha = 1) => {
        const clamped = clamp(seqFloat, 0, TOTAL_SEQUENCE_FRAMES - 1)
        const idxA = Math.floor(clamped)
        const idxB = Math.min(idxA + 1, TOTAL_SEQUENCE_FRAMES - 1)
        const frac = clamped - idxA

        const entryA = getNearestLoadedSeq(idxA)
        const entryB = idxA !== idxB ? cache.get(seqUrls[idxB]) : null

        if (entryA?.loaded) {
          drawCoverImage(ctx, entryA.img, cw, ch, scale, 0.5, 0.52, alpha)
        }
        if (entryB?.loaded && frac > 0.02) {
          drawCoverImage(ctx, entryB.img, cw, ch, scale, 0.5, 0.52, alpha * frac)
        }
      }

      // STORY TIMELINE FRAME ROUTING (Beats 0 -> 12)
      if (beat < 5.5) {
        // BEATS 01–04: Pure Uploaded Video Sequence Scrubbing (0 -> 59)
        let seqPos = 0
        let camScale = 1
        if (beat < 0.5) {
          seqPos = 0
          camScale = lerp(1.0, 1.03, beat / 0.5)
        } else if (beat < 2.5) {
          const t = (beat - 0.5) / 2.0
          seqPos = lerp(0, 35, t)
          camScale = lerp(1.03, 1.045, t)
        } else if (beat < 3.5) {
          const t = (beat - 2.5) / 1.0
          seqPos = lerp(35, 38, t)
          camScale = lerp(1.045, 1.065, t)
        } else {
          const t = (beat - 3.5) / 2.0
          seqPos = lerp(38, 59, t)
          camScale = lerp(1.065, 1.1, t)
        }
        drawSequenceAt(seqPos, camScale, 1)
      } else if (beat < 7.5) {
        // BEAT 05: Seamless cross-blend from Macro end frame -> Signature Serving Spoon
        const t = (beat - 5.5) / 2.0
        const blendIn = smoothstep(0.0, 0.25, t)
        if (blendIn < 0.995) {
          drawSequenceAt(59, lerp(1.1, 1.14, blendIn), 1 - blendIn)
        }
        const servingEntry = getLoadedOrFallback(plateUrls.serving, 59)
        if (servingEntry?.loaded) {
          const focalX = isCompact ? 0.58 : 0.5
          drawCoverImage(ctx, servingEntry.img, cw, ch, lerp(1.08, 1.01, t), focalX, 0.5, blendIn)
        }
      } else if (beat < 9.0) {
        // BEAT 06: Signature Serving -> Plated Mutton Biryani -> Chicken Biryani
        const t = (beat - 7.5) / 1.5
        const plateIn = smoothstep(0.0, 0.22, t)
        if (plateIn < 0.995) {
          const servingEntry = getLoadedOrFallback(plateUrls.serving, 59)
          if (servingEntry?.loaded) {
            drawCoverImage(ctx, servingEntry.img, cw, ch, lerp(1.01, 1.04, plateIn), isCompact ? 0.58 : 0.5, 0.5, 1 - plateIn)
          }
        }

        const dishSwap = smoothstep(0.42, 0.62, t)
        const muttonEntry = getLoadedOrFallback(plateUrls.mutton, 59)
        const chickenEntry = getLoadedOrFallback(plateUrls.chicken, 59)

        if (muttonEntry?.loaded && dishSwap < 0.995) {
          const fx = isCompact ? 0.44 : 0.5
          drawCoverImage(
            ctx,
            muttonEntry.img,
            cw,
            ch,
            lerp(1.05, 1.01, t),
            fx,
            0.52,
            plateIn * (1 - dishSwap)
          )
        }
        if (chickenEntry?.loaded && dishSwap > 0.005) {
          const fx = isCompact ? 0.44 : 0.5
          drawCoverImage(
            ctx,
            chickenEntry.img,
            cw,
            ch,
            lerp(1.04, 1.01, t),
            fx,
            0.52,
            dishSwap
          )
        }
      } else if (beat < 10.5) {
        // BEAT 07: Camera pulls back into Final Restaurant Brand Composition
        const t = (beat - 9.0) / 1.5
        const morph = smoothstep(0.05, 0.45, t)
        if (morph < 0.995) {
          const chickenEntry = getLoadedOrFallback(plateUrls.chicken, 59)
          if (chickenEntry?.loaded) {
            drawCoverImage(ctx, chickenEntry.img, cw, ch, lerp(1.01, 0.98, morph), isCompact ? 0.46 : 0.5, 0.52, 1 - morph)
          }
        }
        const finalEntry = getLoadedOrFallback(plateUrls.finalHero, 59)
        if (finalEntry?.loaded) {
          // On compact portrait screens shift focalX toward ~66% so right-side platters stay centered; desktop keeps full asymmetric composition cleanly (negative space on left 41%)
          const fx = isCompact ? 0.67 : 0.5
          drawCoverImage(ctx, finalEntry.img, cw, ch, lerp(1.1, 1.025, t), fx, 0.52, morph)
        }
      } else {
        // BEAT 08: Settle smoothly on Final Brand Composition
        const t = clamp((beat - 10.5) / 1.5, 0, 1)
        const finalEntry = getLoadedOrFallback(plateUrls.finalHero, 59)
        if (finalEntry?.loaded) {
          const fx = isCompact ? 0.67 : 0.5
          drawCoverImage(ctx, finalEntry.img, cw, ch, lerp(1.025, 1.0, t), fx, 0.52, 1)
        }
      }

      // Subtle atmospheric dark burgundy radial vignette + readable left/bottom scrim
      const radGrad = ctx.createRadialGradient(cw * 0.56, ch * 0.5, cw * 0.14, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.8)
      radGrad.addColorStop(0, 'rgba(38, 7, 13, 0)')
      radGrad.addColorStop(0.7, 'rgba(28, 5, 10, 0.36)')
      radGrad.addColorStop(1, 'rgba(19, 3, 7, 0.72)')
      ctx.fillStyle = radGrad
      ctx.fillRect(0, 0, cw, ch)

      if (!hasPaintedFirstFrame) {
        const firstReady = getNearestLoadedSeq(Math.round(clamp(beat, 0, TOTAL_SEQUENCE_FRAMES - 1)))
        if (firstReady?.loaded) {
          hasPaintedFirstFrame = true
          canvas.style.opacity = '1'
          if (posterLayerRef.current) {
            posterLayerRef.current.style.opacity = '0'
          }
        }
      }

      // Top nav blending veil
      const topVeil = ctx.createLinearGradient(0, 0, 0, ch * 0.24)
      topVeil.addColorStop(0, 'rgba(26, 4, 9, 0.72)')
      topVeil.addColorStop(1, 'rgba(26, 4, 9, 0)')
      ctx.fillStyle = topVeil
      ctx.fillRect(0, 0, cw, ch * 0.24)

      // Beat 07-08 extra readable dark left veil on desktop / subtle bottom-top veil on mobile
      if (beat > 8.9) {
        const b8Strength = smoothstep(8.9, 10.3, beat)
        if (!isCompact) {
          const leftScrim = ctx.createLinearGradient(0, 0, cw * 0.58, 0)
          leftScrim.addColorStop(0, `rgba(24, 4, 8, ${0.86 * b8Strength})`)
          leftScrim.addColorStop(0.65, `rgba(24, 4, 8, ${0.58 * b8Strength})`)
          leftScrim.addColorStop(1, 'rgba(24, 4, 8, 0)')
          ctx.fillStyle = leftScrim
          ctx.fillRect(0, 0, cw * 0.58, ch)
        } else {
          const mobScrim = ctx.createLinearGradient(0, 0, 0, ch)
          mobScrim.addColorStop(0, `rgba(24, 4, 8, ${0.78 * b8Strength})`)
          mobScrim.addColorStop(0.45, `rgba(24, 4, 8, ${0.32 * b8Strength})`)
          mobScrim.addColorStop(1, `rgba(24, 4, 8, ${0.82 * b8Strength})`)
          ctx.fillStyle = mobScrim
          ctx.fillRect(0, 0, cw, ch)
        }
      }

      // Subtle drifting warm saffron spice / steam light motes inside viewport
      const emberAlpha = beat > 0.6 && beat < 11.6 ? 0.36 : 0.2
      ctx.save()
      for (const e of embers) {
        const yNorm = (e.y - ((timeSec * e.speed) % 1) + 1) % 1
        const driftX = e.x + Math.sin(timeSec * 0.7 + e.phase) * 0.012
        const px = driftX * cw
        const py = yNorm * ch
        const fade = Math.sin(yNorm * Math.PI)
        ctx.fillStyle = `rgba(243, 211, 154, ${(emberAlpha * fade).toFixed(3)})`
        ctx.beginPath()
        ctx.arc(px, py, e.size * dpr, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    let lastTime = performance.now()
    const tick = (now: number) => {
      if (isDestroyed) return
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      computeScrollTarget()
      const diff = targetBeat - smoothBeat
      const followRate = Math.min(1, dt * 11)
      if (Math.abs(diff) > 0.0008) {
        smoothBeat += diff * followRate
        needsDraw = true
      } else if (smoothBeat !== targetBeat) {
        smoothBeat = targetBeat
        needsDraw = true
      }

      if (isInViewport) {
        // Gentle slow ember refresh keeps scene alive without heavy work when idle
        if (needsDraw || now % 50 < 20) {
          renderScene(smoothBeat, now / 1000)
          updateBeatHud(smoothBeat)
          needsDraw = false
        }
      }

      if (isInViewport) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        rafId = 0
      }
    }

    const startLoop = () => {
      if (rafId === 0 && !isDestroyed && isInViewport && !document.hidden) {
        lastTime = performance.now()
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isInViewport = entry.isIntersecting
          if (isInViewport) {
            needsDraw = true
            startLoop()
          }
        }
      },
      { threshold: 0, rootMargin: '120px 0px 120px 0px' }
    )
    io.observe(track)

    const onScroll = () => {
      computeScrollTarget()
      needsDraw = true
      if (isInViewport) startLoop()
    }

    const onResize = () => {
      syncCanvasSize()
      computeScrollTarget()
      needsDraw = true
    }

    const onVisibilityChange = () => {
      if (!document.hidden && isInViewport) {
        needsDraw = true
        startLoop()
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)

    computeScrollTarget()
    smoothBeat = targetBeat
    updateBeatHud(smoothBeat)
    startLoop()

    return () => {
      isDestroyed = true
      io.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (rafId !== 0) window.cancelAnimationFrame(rafId)
      cache.clear()
    }
  }, [reducedMotion])

  const setOverlayRef = (index: number) => (el: HTMLDivElement | null) => {
    beatOverlayRefs.current[index] = el
  }

  // Accessible & Reduced-Motion Direct Hero View
  if (reducedMotion) {
    return (
      <section
        aria-label="MSK Shahul Bhai Biryani – The Art of Biryani"
        className="relative flex min-h-[100svh] items-center overflow-hidden bg-brand-deep pt-24 pb-16 text-white sm:pt-32"
      >
        <div className="pointer-events-none absolute inset-0">
          <picture className="block h-full w-full">
            <source
              type="image/avif"
              srcSet={`${assetUrl('images/story/08-final-hero-sm.avif')} 640w, ${assetUrl('images/story/08-final-hero.avif')} 1376w`}
              sizes="100vw"
            />
            <img
              src={assetUrl('images/story/08-final-hero.webp')}
              alt="Signature Mutton Biryani and Chicken Biryani served at MSK Shahul Bhai Biryani in Tirunelveli"
              width={1376}
              height={768}
              fetchPriority="high"
              className="h-full w-full object-cover object-[66%_center] lg:object-center"
            />
          </picture>
          <div className="hero-scrim-burgundy absolute inset-0" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="max-w-xl space-y-6">
            <div className="inline-flex items-center gap-3 rounded-full border border-gold/55 bg-brand-deep/85 px-4 py-2">
              <img
                src={BRAND.logoPath}
                alt="MSK Shahul Bhai Biryani Crest"
                width={36}
                height={44}
                className="h-9 w-auto rounded-full object-contain"
              />
              <span className="text-[11px] font-semibold tracking-[0.2em] text-gold-soft uppercase">
                MSK SHAHUL BHAI BIRYANI
              </span>
            </div>
            <h1 className="font-serif text-4xl leading-[1.08] font-extrabold text-white sm:text-5xl lg:text-6xl">
              THE TASTE THAT BRINGS{' '}
              <em className="text-gold italic">EVERYONE TOGETHER.</em>
            </h1>
            <p className="text-sm leading-relaxed text-cream/90 sm:text-lg">
              Experience the richness of authentic biryani and the tradition of great hospitality.
            </p>
            <div className="flex flex-wrap gap-3.5 pt-2">
              <Link
                to="/menu/"
                className="inline-flex min-h-[48px] items-center gap-3 rounded-lg border border-gold/60 bg-brand-primary px-6 py-3 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-md"
              >
                <span>EXPLORE OUR MENU</span>
                <ArrowRight className="h-4 w-4 text-gold-soft" />
              </Link>
              <Link
                to="/about/#visit"
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-lg border border-gold/50 bg-white px-6 py-3 text-xs font-semibold tracking-[0.14em] text-brand-deep uppercase shadow-md"
              >
                <MapPin className="h-4 w-4 text-brand-primary" />
                <span>CONTACT US</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      ref={trackRef}
      aria-label="MSK Shahul Bhai Biryani – The Art of Biryani Scroll Experience"
      className="relative h-[920svh] bg-[#1A0409] md:h-[1080svh] lg:h-[1200vh]"
    >
      {/* Hidden progressive video asset metadata hook preserving uploaded MP4 source */}
      <video
        ref={fallbackVideoRef}
        src={assetUrl('animations/msk-biryani/clip-biryani-story.mp4')}
        poster={assetUrl('animations/msk-biryani/poster-hero.webp')}
        muted
        playsInline
        preload="none"
        aria-hidden="true"
        className="hidden"
      />

      {/* Sticky Full-Screen Pinned Cinema Stage */}
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#1A0409]">
        {/* Eager LCP Poster Layer rendered immediately before first WebP canvas frame */}
        <div
          ref={posterLayerRef}
          className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
        >
          <picture className="block h-full w-full">
            <source
              type="image/avif"
              srcSet={`${assetUrl('animations/msk-biryani/poster-hero-sm.avif')} 420w, ${assetUrl('animations/msk-biryani/poster-hero.avif')} 720w`}
              sizes="(max-width: 767px) 100vw, 720px"
            />
            <source
              type="image/webp"
              srcSet={`${assetUrl('animations/msk-biryani/poster-hero-sm.webp')} 420w, ${assetUrl('animations/msk-biryani/poster-hero.webp')} 720w`}
              sizes="(max-width: 767px) 100vw, 720px"
            />
            <img
              src={assetUrl('animations/msk-biryani/poster-hero.webp')}
              alt="Hammered copper biryani handi at MSK Shahul Bhai Biryani in Tirunelveli"
              width={720}
              height={1280}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className="mx-auto h-full w-full max-w-[100vw] object-cover lg:w-auto lg:object-contain"
            />
          </picture>
          <div className="hero-scrim-burgundy absolute inset-0" />
        </div>

        {/* High-FPS Scrubbing & Keyframe Compositing Canvas */}
        <canvas
          ref={canvasRef}
          className="pointer-events-none relative z-10 block h-full w-full transition-opacity duration-300"
          style={{ opacity: 0 }}
        />

        {/* Subtle Atmospheric Cinema Light Beams */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-64 bg-gradient-to-b from-gold/10 via-transparent to-transparent opacity-60"
        />

        {/* ============================================================
            SCROLL-SYNCHRONIZED TYPOGRAPHY BEATS (01 – 08)
           ============================================================ */}
        <div className="pointer-events-none absolute inset-0 z-20 mx-auto max-w-7xl px-5 pt-20 pb-8 sm:px-8 sm:pt-28 lg:px-10">
          {/* BEAT 01 (0 – 0.5): GRAND ARRIVAL */}
          <div
            ref={setOverlayRef(0)}
            className="absolute inset-x-5 top-20 bottom-7 flex flex-col justify-between sm:inset-x-8 sm:top-28 lg:inset-x-10"
            style={{ opacity: 1, pointerEvents: 'auto' }}
          >
            <div className="mx-auto max-w-2xl text-center lg:mx-0 lg:text-left">
              <div className="mb-4 inline-flex items-center gap-2.5 rounded-full border border-gold/60 bg-[#25060D]/80 px-3.5 py-1.5 backdrop-blur-md">
                <img
                  src={BRAND.logoPath}
                  alt="MSK Shahul Bhai Crest Logo"
                  width={28}
                  height={35}
                  className="h-6 w-auto rounded-full object-contain sm:h-7"
                />
                <span className="text-[10px] font-semibold tracking-[0.2em] text-gold-soft uppercase sm:text-[11px]">
                  THE ART OF BIRYANI · MSK SHAHUL BHAI
                </span>
              </div>

              <h1 className="font-serif text-[2.25rem] leading-[1.04] font-extrabold tracking-tight text-white drop-shadow-[0_4px_20px_rgba(18,3,6,0.92)] sm:text-5xl lg:text-[4.35rem]">
                MORE THAN <em className="text-gold italic">A MEAL.</em>
              </h1>

              <p className="mx-auto mt-3.5 max-w-md text-sm leading-relaxed text-cream/95 drop-shadow-[0_2px_12px_rgba(18,3,6,0.9)] sm:mt-5 sm:text-lg lg:mx-0">
                A tradition of flavour, crafted with passion.
              </p>
            </div>

            <div className="flex flex-col items-center justify-between gap-3 pb-3 sm:flex-row sm:pr-40">
              <span className="hidden text-[10px] font-semibold tracking-[0.22em] text-cream/75 uppercase sm:inline">
                Melapalayam, Tirunelveli · Authentic Dum Handi
              </span>
              <div className="inline-flex items-center gap-2.5 rounded-full border border-gold/45 bg-[#24060C]/80 px-4 py-2 text-[10px] font-semibold tracking-[0.22em] text-gold-soft uppercase backdrop-blur-md sm:text-[11px]">
                <span>SCROLL TO EXPERIENCE</span>
                <ChevronDown className="animate-scroll-cue h-3.5 w-3.5 text-gold" />
              </div>
              <a
                href="#brand-intro"
                className="text-[10px] font-semibold tracking-[0.18em] text-cream/75 underline decoration-gold/50 underline-offset-4 transition-colors hover:text-gold-soft"
              >
                Skip to Kitchen Story
              </a>
            </div>
          </div>

          {/* BEAT 02 (0.5 – 2.5): HANDI OPENING */}
          <div
            ref={setOverlayRef(1)}
            className="absolute inset-x-5 bottom-12 flex justify-center sm:inset-x-8 sm:bottom-14"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <div className="rounded-full border border-gold/45 bg-[#1F050A]/78 px-5 py-2.5 text-center backdrop-blur-md">
              <p className="text-[10px] font-semibold tracking-[0.24em] text-gold-soft uppercase sm:text-xs">
                Unsealing the Copper Handi · Pure Saffron Steam
              </p>
            </div>
          </div>

          {/* BEAT 03 (2.5 – 3.5): THE AROMA */}
          <div
            ref={setOverlayRef(2)}
            className="absolute inset-x-5 bottom-12 mx-auto max-w-2xl text-center sm:inset-x-8 sm:bottom-16 lg:left-10 lg:mx-0 lg:text-left"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <div className="mb-3 inline-flex items-center gap-2.5 rounded-full border border-gold/50 bg-[#24060C]/80 px-3.5 py-1 text-[10px] font-semibold tracking-[0.22em] text-gold-soft uppercase backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-gold" aria-hidden="true" />
              <span>Slow-Cooked Dum Aroma</span>
            </div>
            <h2 className="font-serif text-3xl leading-[1.06] font-extrabold text-white drop-shadow-[0_4px_22px_rgba(18,3,6,0.92)] sm:text-5xl lg:text-6xl">
              THE MAGIC IS <em className="text-gold italic">IN THE DUM.</em>
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-cream/95 drop-shadow-[0_2px_10px_rgba(18,3,6,0.9)] sm:text-lg lg:mx-0">
              Every grain tells a story of authentic flavour.
            </p>
          </div>

          {/* BEAT 04 (3.5 – 5.5): MUTTON REVEAL */}
          <div
            ref={setOverlayRef(3)}
            className="absolute inset-x-5 top-24 bottom-12 flex flex-col justify-between sm:inset-x-8 sm:top-28 sm:bottom-14 lg:inset-x-10"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <div className="max-w-xl text-center lg:text-left">
              <span className="inline-block rounded-full border border-gold/55 bg-[#24060C]/82 px-3.5 py-1 text-[10px] font-semibold tracking-[0.22em] text-gold-soft uppercase backdrop-blur-md">
                Signature Handi Macro
              </span>
              <h2 className="mt-3 font-serif text-3xl leading-[1.06] font-extrabold text-white drop-shadow-[0_4px_22px_rgba(18,3,6,0.95)] sm:text-5xl lg:text-[3.75rem]">
                CRAFTED FOR <em className="text-gold italic">CRAVINGS.</em>
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 lg:justify-start">
              {[
                'Aromatic Basmati Rice',
                'Rich Traditional Spices',
                'Tender Mutton',
              ].map((label) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-2 rounded-full border border-gold/60 bg-[#25060D]/82 px-4 py-2 text-[11px] font-semibold tracking-[0.12em] text-cream uppercase shadow-md backdrop-blur-md sm:text-xs"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          </div>

          {/* BEAT 05 (5.5 – 7.5): SIGNATURE SERVING */}
          <div
            ref={setOverlayRef(4)}
            className="absolute inset-x-5 bottom-12 mx-auto max-w-xl text-center sm:inset-x-8 sm:bottom-16 lg:left-10 lg:mx-0 lg:text-left"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <div className="inline-block rounded-2xl border border-gold/35 bg-[#1F050A]/72 px-5 py-4 backdrop-blur-md sm:px-7 sm:py-5">
              <span className="block text-[10px] font-semibold tracking-[0.24em] text-gold-soft uppercase">
                The Signature Serve
              </span>
              <h2 className="mt-2 font-serif text-3xl leading-[1.08] font-extrabold text-white sm:text-5xl">
                MADE TO BE <em className="text-gold italic">SAVOURED.</em>
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-cream/90 sm:text-base">
                Each brass spoonful carries long-grain saffron basmati and tender slow-braised mutton.
              </p>
            </div>
          </div>

          {/* BEAT 06 (7.5 – 9.0): THE FEAST */}
          <div
            ref={setOverlayRef(5)}
            className="absolute inset-x-5 bottom-12 flex flex-col items-center gap-4 text-center sm:inset-x-8 sm:bottom-16"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <span className="rounded-full border border-gold/45 bg-[#22060B]/80 px-4 py-1 text-[10px] font-semibold tracking-[0.24em] text-gold-soft uppercase backdrop-blur-md">
              Served Fresh From the Kitchen
            </span>
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <span
                ref={muttonChipRef}
                data-active="true"
                className="rounded-xl border border-gold/45 bg-[#22060B]/80 px-5 py-2.5 font-serif text-base font-bold tracking-[0.14em] text-cream/85 uppercase backdrop-blur-md transition-all duration-300 data-[active='true']:scale-105 data-[active='true']:border-gold data-[active='true']:bg-brand-primary data-[active='true']:text-white data-[active='true']:shadow-lg sm:text-xl"
              >
                MUTTON BIRYANI
              </span>
              <span
                ref={chickenChipRef}
                data-active="false"
                className="rounded-xl border border-gold/45 bg-[#22060B]/80 px-5 py-2.5 font-serif text-base font-bold tracking-[0.14em] text-cream/85 uppercase backdrop-blur-md transition-all duration-300 data-[active='true']:scale-105 data-[active='true']:border-gold data-[active='true']:bg-brand-primary data-[active='true']:text-white data-[active='true']:shadow-lg sm:text-xl"
              >
                CHICKEN BIRYANI
              </span>
            </div>
          </div>

          {/* BEAT 07 (9.0 – 10.5): BRAND REVEAL */}
          <div
            ref={setOverlayRef(6)}
            className="absolute inset-x-5 top-24 flex justify-center sm:inset-x-8 sm:top-32 lg:justify-start lg:left-10"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <div className="max-w-lg rounded-3xl border border-gold/50 bg-[#22050B]/82 p-6 text-center shadow-2xl backdrop-blur-md sm:p-8 lg:text-left">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-cream p-1.5 ring-2 ring-gold/75 lg:mx-0">
                <img
                  src={BRAND.logoPath}
                  alt="Official MSK Catering Service crest logo"
                  width={56}
                  height={68}
                  className="h-full w-auto object-contain"
                />
              </div>
              <span className="block text-[10px] font-semibold tracking-[0.24em] text-gold-soft uppercase">
                MSK Catering Service · Heritage &amp; Trust
              </span>
              <h2 className="mt-2.5 font-serif text-2xl leading-tight font-extrabold text-white sm:text-4xl">
                10 YEARS OF{' '}
                <em className="text-gold italic">CATERING EXPERIENCE</em>
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-cream/90 sm:text-sm">
                Bringing authentic handi biryani, hospitality, and reliable feast preparation to
                weddings and celebrations across Tirunelveli.
              </p>
            </div>
          </div>

          {/* BEAT 08 (10.5 – 12.0): FINAL HERO */}
          <div
            ref={setOverlayRef(7)}
            className="absolute inset-x-5 top-20 bottom-6 flex flex-col justify-between sm:inset-x-8 sm:top-28 lg:inset-x-10"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <div className="mt-1 mb-auto max-w-xl text-center lg:mx-0 lg:my-auto lg:text-left">
              <div className="mb-3 inline-flex items-center gap-3 rounded-full border border-gold/60 bg-[#24060C]/85 px-4 py-1.5 backdrop-blur-md sm:mb-4">
                <img
                  src={BRAND.logoPath}
                  alt="MSK Shahul Bhai Biryani official emblem"
                  width={32}
                  height={38}
                  className="h-6 w-auto rounded-full object-contain sm:h-8"
                />
                <span className="text-[10px] font-bold tracking-[0.2em] text-gold-soft uppercase sm:text-[11px]">
                  MSK SHAHUL BHAI BIRYANI
                </span>
              </div>

              <h2 className="font-serif text-[1.72rem] leading-[1.08] font-extrabold tracking-tight text-white drop-shadow-[0_4px_22px_rgba(18,3,6,0.95)] sm:text-5xl lg:text-[3.45rem]">
                THE TASTE THAT BRINGS{' '}
                <em className="text-gold italic">EVERYONE TOGETHER.</em>
              </h2>

              <p className="mx-auto mt-3 max-w-lg text-xs leading-relaxed text-cream/95 drop-shadow-[0_2px_10px_rgba(18,3,6,0.92)] sm:mt-4 sm:text-base lg:mx-0">
                Experience the richness of authentic biryani and the tradition of great hospitality.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-2.5 sm:mt-8 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-4 lg:justify-start">
                <MagneticWrap className="block w-full sm:inline-block sm:w-auto" strength={4}>
                  <Link
                    to="/menu/"
                    className="msk-btn group inline-flex min-h-[44px] w-full items-center justify-center gap-3 rounded-lg border border-gold/65 bg-brand-primary px-6 py-2.5 text-xs font-semibold tracking-[0.16em] text-white uppercase shadow-lg hover:bg-brand-secondary sm:min-h-[50px] sm:w-auto sm:py-3"
                  >
                    <span>EXPLORE OUR MENU</span>
                    <ArrowRight className="msk-arrow-right h-4 w-4 text-gold-soft" />
                  </Link>
                </MagneticWrap>

                <MagneticWrap className="block w-full sm:inline-block sm:w-auto" strength={4}>
                  <Link
                    to="/about/#visit"
                    className="msk-btn inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-gold/60 bg-white/95 px-6 py-2.5 text-xs font-semibold tracking-[0.16em] text-brand-deep uppercase shadow-lg hover:bg-cream sm:min-h-[50px] sm:w-auto sm:py-3"
                  >
                    <MapPin className="h-4 w-4 text-brand-primary" />
                    <span>CONTACT US</span>
                  </Link>
                </MagneticWrap>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gold/25 pt-3 pb-3 pr-16 text-[10px] tracking-[0.2em] text-cream/85 uppercase sm:pt-4 sm:pr-44 sm:text-[11px]">
              <span className="hidden sm:inline">{BRAND.areaSummary}</span>
              <a
                href="#brand-intro"
                className="mx-auto inline-flex items-center gap-2 text-gold-soft transition-colors hover:text-white sm:mx-0"
              >
                <span>Explore Full Kitchen Story</span>
                <ArrowDown className="animate-scroll-cue h-4 w-4" />
              </a>
              <span className="hidden md:inline">Dine-In · Evening Mandi · Catering</span>
            </div>
          </div>
        </div>

        {/* Minimal Fixed Cinema Story Progress Line at Bottom Viewport Edge (kept clear of bottom-right WhatsApp button) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-between px-4 pr-20 pb-2.5 sm:px-8 sm:pr-44"
        >
          <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/15">
            <div
              ref={progressBarRef}
              className="h-full origin-left bg-gradient-to-r from-gold via-gold-soft to-white will-change-transform"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
          <span
            ref={beatCounterRef}
            className="ml-3 font-sans text-[10px] font-semibold tracking-[0.18em] text-gold-soft/85 tabular-nums"
          >
            01 / 08
          </span>
        </div>
      </div>
    </section>
  )
}
