import { memo, useState } from 'react';

/** Lazy-loaded image that fades in once decoded. Grid cards pass the small thumbnail; the detail view uses the full image. */
export const LazyImage = memo(function LazyImage({ src, alt }: { src?: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);
  return <img className={`lazy-image ${loaded ? 'is-loaded' : ''}`} loading="lazy" decoding="async" src={src} alt={alt} onLoad={() => setLoaded(true)} />;
});
