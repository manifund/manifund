import { Image } from '@tiptap/extension-image'
import clsx from 'clsx'
import { getImageProps } from 'next/image'
import { useState } from 'react'
import { canOptimizeImage } from '@/utils/images'

export const BasicImage = Image.extend({
  renderReact: (attrs: any) => <img loading="lazy" {...attrs} />,
})

export const DisplayImage = Image.extend({
  renderReact: (attrs: any) => <ExpandingImage {...attrs} />,
})

// Shown at most 512px tall inside a ~720px column, so a 768px-wide rendition (1536px on retina) is plenty
const SIZES = '(max-width: 768px) 100vw, 768px'

// Images uploaded to our storage go through next/image's optimizer (resized WebP, cached at the CDN).
// Their dimensions aren't stored, so the box stays CSS-sized and only src/srcSet come from next/image;
// if the optimizer can't serve one (an SVG, say), fall back to the original file.
function ExpandingImage(props: { src: string; alt?: string; title?: string }) {
  const { src, alt, title } = props
  const [expanded, setExpanded] = useState(false)
  const [fallback, setFallback] = useState(false)
  const optimized =
    canOptimizeImage(src) && !fallback
      ? getImageProps({ src, alt: alt ?? '', width: 1536, height: 1024, sizes: SIZES }).props
      : null

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      loading="lazy"
      decoding="async"
      alt={alt ?? ''}
      title={title}
      src={optimized?.src ?? src}
      srcSet={optimized?.srcSet}
      sizes={optimized?.sizes}
      onError={optimized ? () => setFallback(true) : undefined}
      onClick={() => setExpanded((expanded) => !expanded)}
      className={clsx(
        'cursor-pointer object-contain',
        expanded ? 'min-h-[256px] md:min-h-[512px]' : 'h-[256px] md:h-[512px]'
      )}
      height={expanded ? undefined : 512}
    />
  )
}
