import { useEffect, useState } from 'react';
import { getPixelSpriteDataUrl, getPixelSpriteSpec } from '../game/pixelSprites';

interface PixelSpriteProps {
  kind: 'operator' | 'enemy';
  id: string;
  size?: number;
  animate?: boolean;
  className?: string;
  altText?: string;
}

// Single shared animation clock across all animated PixelSprite instances
let sharedAlt = false;
let sharedTimer: number | null = null;
const animListeners = new Set<(val: boolean) => void>();

function subscribeAnim(cb: (val: boolean) => void): () => void {
  animListeners.add(cb);
  cb(sharedAlt);
  if (sharedTimer === null && typeof window !== 'undefined') {
    sharedTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      sharedAlt = !sharedAlt;
      for (const listener of animListeners) {
        listener(sharedAlt);
      }
    }, 520);
  }
  return () => {
    animListeners.delete(cb);
    if (animListeners.size === 0 && sharedTimer !== null) {
      window.clearInterval(sharedTimer);
      sharedTimer = null;
    }
  };
}

/**
 * Renders any operator or enemy pixel sprite sharply using cached tiny PNG data-URLs
 * with image-rendering: pixelated. Zero extra HTMLCanvasElement GPU contexts in DOM.
 */
export function PixelSprite({
  kind,
  id,
  size = 48,
  animate = false,
  className = '',
  altText,
}: PixelSpriteProps) {
  const spec = getPixelSpriteSpec(kind, id);
  const hasAlt = Boolean(spec.rowsAlt);
  const [alt, setAlt] = useState(false);

  useEffect(() => {
    if (!animate || !hasAlt) {
      setAlt(false);
      return;
    }
    return subscribeAnim(setAlt);
  }, [animate, hasAlt]);

  const src = getPixelSpriteDataUrl(kind, id, animate && hasAlt ? alt : false);

  return (
    <img
      src={src}
      width={spec.w}
      height={spec.h}
      alt={altText ?? id}
      draggable={false}
      decoding="async"
      className={`select-none object-contain shrink-0 pixelated ${className}`}
      style={{
        width: size,
        height: size,
        imageRendering: 'pixelated',
      }}
    />
  );
}
