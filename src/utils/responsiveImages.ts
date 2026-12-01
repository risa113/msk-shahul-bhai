const AVIF_BASENAMES = new Set([
  'poster-hero.webp',
  '01-closed-handi.webp',
  '02-lid-opening.webp',
  '03-steam-reveal.webp',
  '04-mutton-macro.webp',
  '05-signature-serving.webp',
  '06-plated-mutton-biryani.webp',
  '07-chicken-biryani.webp',
  '08-final-hero.webp',
  'msk-shahul-bhai-biryani-founder.webp',
  'msk-shahul-bhai-biryani-tirunelveli-hero.webp',
  'msk-shahul-bhai-dum-mutton-biryani-tirunelveli.webp',
  'msk-shahul-bhai-restaurant-melapalayam-ambience.webp',
  'msk-shahul-bhai-wedding-catering-tirunelveli.webp',
  'msk-shahul-bhai-marriage-catering-melapalayam.webp',
  'msk-shahul-bhai-feast-platter-tirunelveli.webp',
  'msk-shahul-bhai-whole-spice-biryani-craft.webp',
  'msk-shahul-bhai-biryani-salna-gravy-tirunelveli.webp',
  'msk-shahul-bhai-restaurant-beverages.webp',
  'msk-shahul-bhai-chicken-biryani-tirunelveli.webp',
  'msk-shahul-bhai-alfaham-mandi-tirunelveli.webp',
])

const NO_SMALL_VARIANT_BASENAMES = new Set([
  'msk-shahul-bhai-biryani-logo.webp',
  'msk-shahul-bhai-thokku-biryani-melapalayam.webp',
])

export interface ResponsiveImageSources {
  avifSrcSet?: string
  webpSrcSet?: string
  fallbackSrc: string
}

export function getResponsiveImageSources(
  src: string,
  fullWidth: number
): ResponsiveImageSources {
  if (!src.endsWith('.webp')) {
    return { fallbackSrc: src }
  }

  const fileName = src.split('/').pop()?.split('?')[0] ?? ''
  const hasSmall = fullWidth > 640 && !NO_SMALL_VARIANT_BASENAMES.has(fileName)
  const smWebp = src.replace(/\.webp$/, '-sm.webp')
  const webpSrcSet = hasSmall ? `${smWebp} 640w, ${src} ${fullWidth}w` : undefined

  if (AVIF_BASENAMES.has(fileName)) {
    const fullAvif = src.replace(/\.webp$/, '.avif')
    const smAvif = src.replace(/\.webp$/, '-sm.avif')
    const avifSrcSet = hasSmall
      ? `${smAvif} 640w, ${fullAvif} ${fullWidth}w`
      : fullAvif
    return {
      avifSrcSet,
      webpSrcSet: webpSrcSet ?? `${src} ${fullWidth}w`,
      fallbackSrc: src,
    }
  }

  return {
    webpSrcSet,
    fallbackSrc: src,
  }
}

export function hasAvifVariant(relativePath: string): boolean {
  const fileName = relativePath.split('/').pop() ?? ''
  return AVIF_BASENAMES.has(fileName)
}

export function hasSmallVariant(relativePath: string, width: number): boolean {
  const fileName = relativePath.split('/').pop() ?? ''
  return width > 640 && !NO_SMALL_VARIANT_BASENAMES.has(fileName)
}

