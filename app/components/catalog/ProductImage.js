'use client';

import { useState } from 'react';
import Image from 'next/image';
import { FALLBACK_IMAGE, isOptimizedImageSrc } from '@/app/lib/commerce.mjs';

export default function ProductImage({
  src,
  alt,
  fill = false,
  width,
  height,
  sizes,
  priority = false,
  className = '',
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const candidate = src && src !== failedSrc ? src : FALLBACK_IMAGE;
  const unoptimized = !isOptimizedImageSrc(candidate);

  if (fill) {
    return (
      <Image
        src={candidate}
        alt={alt || 'Apparel product image'}
        fill
        sizes={sizes || '100vw'}
        priority={priority}
        unoptimized={unoptimized}
        className={className}
        onError={() => {
          if (candidate !== FALLBACK_IMAGE) setFailedSrc(candidate);
        }}
      />
    );
  }

  return (
    <Image
      src={candidate}
      alt={alt || 'Apparel product image'}
      width={width || 400}
      height={height || 500}
      sizes={sizes}
      priority={priority}
      unoptimized={unoptimized}
      className={className}
      onError={() => {
        if (candidate !== FALLBACK_IMAGE) setFailedSrc(candidate);
      }}
    />
  );
}
