'use client';

import { useSyncExternalStore } from 'react';

// Module-level cache — tile generated once, reused across all instances
let noiseTileUrl: string | null = null;

function generateNoiseTile(): string {
  if (noiseTileUrl) return noiseTileUrl;

  const size = 64; // small tile, scaled up via CSS for visible grain
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imageData = ctx.createImageData(size, size);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
  noiseTileUrl = canvas.toDataURL('image/png');
  return noiseTileUrl;
}

// Track noise tile URL via useSyncExternalStore (avoids setState-in-effect)
const tileSubscribe = () => () => {};
function getTileSnapshot() {
  if (!noiseTileUrl && typeof document !== 'undefined') {
    generateNoiseTile();
  }
  return noiseTileUrl;
}
function getTileServerSnapshot() {
  return null;
}

// Track dark mode via useSyncExternalStore (avoids setState-in-effect)
const darkListeners = new Set<() => void>();
let darkSnapshot = true;

function subscribeDark(cb: () => void) {
  if (darkListeners.size === 0) {
    const html = document.documentElement;
    const update = () => {
      darkSnapshot = html.classList.contains('dark');
      darkListeners.forEach((l) => l());
    };
    const observer = new MutationObserver(update);
    observer.observe(html, { attributes: true, attributeFilter: ['class'] });
    update();
  }
  darkListeners.add(cb);
  return () => darkListeners.delete(cb);
}
function getDarkSnapshot() {
  return darkSnapshot;
}
function getDarkServerSnapshot() {
  return true;
}

/**
 * Animated film grain overlay.
 * Generates a noise tile once, then uses pure CSS animation to flicker it.
 * Position: absolute within the parent — parent needs `relative overflow-hidden`.
 * Sits at z-[1]; give text/buttons `relative z-10` to pop above.
 */
export default function FilmGrain({ opacity = 0.06 }: { opacity?: number }) {
  const tileUrl = useSyncExternalStore(tileSubscribe, getTileSnapshot, getTileServerSnapshot);
  const isDark = useSyncExternalStore(subscribeDark, getDarkSnapshot, getDarkServerSnapshot);

  if (!tileUrl) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[1] noise-flicker"
      style={{
        opacity: isDark ? opacity : opacity * 0.5,
        mixBlendMode: isDark ? 'soft-light' : 'multiply',
        backgroundImage: `url(${tileUrl})`,
        backgroundRepeat: 'repeat',
        backgroundSize: '192px 192px',
      }}
    />
  );
}
