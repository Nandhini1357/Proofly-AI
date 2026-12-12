import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

interface SecureImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

/**
 * Renders generated assets directly and loads private uploaded product photos
 * through authenticated Bearer fetch -> object URL, with a clean CSS/SVG fallback.
 */
export function SecureImage({ src, alt, className = '', fallbackLabel }: SecureImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setFailed(false);

    if (!src) {
      setResolvedSrc(null);
      return;
    }

    if (src.startsWith('/api/documents/')) {
      authFetch(src)
        .then((res) => {
          if (!res.ok) throw new Error('Image fetch failed');
          return res.blob();
        })
        .then((blob) => {
          if (!active) return;
          objectUrl = URL.createObjectURL(blob);
          setResolvedSrc(objectUrl);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    } else {
      setResolvedSrc(src);
    }

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 ${className}`}
        aria-label={alt}
      >
        <Package className="w-8 h-8 mb-1.5 opacity-70" />
        {fallbackLabel && (
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 px-3 text-center truncate max-w-full">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
