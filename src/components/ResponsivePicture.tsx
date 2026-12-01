import { getResponsiveImageSources } from '../utils/responsiveImages'

interface ResponsivePictureProps {
  src: string
  alt: string
  width: number
  height: number
  sizes?: string
  className?: string
  pictureClassName?: string
  loading?: 'lazy' | 'eager'
  decoding?: 'async' | 'sync' | 'auto'
  fetchPriority?: 'high' | 'low' | 'auto'
}

export function ResponsivePicture({
  src,
  alt,
  width,
  height,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 45vw',
  className = '',
  pictureClassName = 'block h-full w-full',
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
}: ResponsivePictureProps) {
  const sources = getResponsiveImageSources(src, width)

  return (
    <picture className={pictureClassName}>
      {sources.avifSrcSet && (
        <source type="image/avif" srcSet={sources.avifSrcSet} sizes={sizes} />
      )}
      {sources.webpSrcSet && (
        <source type="image/webp" srcSet={sources.webpSrcSet} sizes={sizes} />
      )}
      <img
        src={sources.fallbackSrc}
        srcSet={sources.webpSrcSet}
        sizes={sources.webpSrcSet ? sizes : undefined}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        className={className}
      />
    </picture>
  )
}

