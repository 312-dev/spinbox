'use client';

import { useState, useEffect } from 'react';
import {
  extractColors,
  rgbaCss,
  darken,
  saturate,
  type ExtractedColors,
} from '@/lib/color-extract';

export interface AlbumColorStyle {
  /** Radial gradient for the header background */
  backgroundImage: string;
  /** Whether colors have been extracted (vs. fallback) */
  isExtracted: boolean;
  /** Raw extracted colors (null if using fallback) */
  colors: ExtractedColors | null;
}

/**
 * Hook that extracts dominant colors from an album/playlist image
 * and returns a CSS gradient string for the page background.
 *
 * Falls back to the default Arctic Aurora gradient if extraction fails
 * or no image URL is provided.
 */
const EMPTY: AlbumColorStyle = { backgroundImage: '', isExtracted: false, colors: null };

export function useAlbumColors(imageUrl: string | null): AlbumColorStyle {
  const [result, setResult] = useState<AlbumColorStyle>(EMPTY);

  useEffect(() => {
    if (!imageUrl) {
      return;
    }

    let cancelled = false;

    extractColors(imageUrl).then((colors) => {
      if (cancelled) return;

      if (!colors) {
        setResult(EMPTY);
        return;
      }

      // Amplify saturation so dull/muted tones become vivid blooms
      const vivid1 = saturate(colors.primary, 2.4);
      const vivid2 = saturate(colors.secondary, 2);

      const gradient = [
        // Dark-to-transparent fade on top — keeps the lower half readable
        `linear-gradient(180deg, rgba(6,6,6,0) 0%, rgba(6,6,6,0.92) 72%)`,
        // Main atmospheric bloom — saturated primary punches up from the top
        `radial-gradient(ellipse 110% 58% at 50% -5%, ${rgbaCss(vivid1, 0.88)} 0%, transparent 65%)`,
        // Right-corner secondary light source
        `radial-gradient(ellipse 72% 72% at 108% 2%, ${rgbaCss(vivid2, 0.65)} 0%, transparent 55%)`,
        // Left-corner opposing glow for depth
        `radial-gradient(ellipse 62% 56% at -12% 18%, ${rgbaCss(darken(vivid1, 0.75), 0.52)} 0%, transparent 50%)`,
        // Mid-screen depth haze keeps the colours alive past the fold
        `radial-gradient(ellipse 88% 46% at 50% 44%, ${rgbaCss(vivid1, 0.16)} 0%, transparent 55%)`,
        // Subtle bottom echo so it doesn't go fully black-on-black
        `radial-gradient(ellipse 100% 28% at 50% 100%, ${rgbaCss(vivid2, 0.11)} 0%, transparent 40%)`,
      ].join(', ');

      setResult({
        backgroundImage: gradient,
        isExtracted: true,
        colors,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  // Derive empty when no URL (avoids setState-in-effect for reset)
  return imageUrl ? result : EMPTY;
}

export interface CardTint {
  /** Subtle left-edge gradient for row background */
  background: string;
  /** Accent color for the vibe text */
  vibeColor: string;
}

const EMPTY_TINT: CardTint = { background: '', vibeColor: '' };

/**
 * Lightweight hook that extracts a subtle tint from a playlist/album image
 * for use in list cards. Returns a gentle left-edge gradient and accent color.
 */
export function useCardTint(imageUrl: string | null): CardTint {
  const [tint, setTint] = useState<CardTint>(EMPTY_TINT);

  useEffect(() => {
    if (!imageUrl) return;
    let cancelled = false;

    extractColors(imageUrl).then((colors) => {
      if (cancelled || !colors) return;

      const [r, g, b] = colors.primary;
      setTint({
        background: `linear-gradient(135deg, rgba(${r}, ${g}, ${b}, 0.12) 0%, transparent 60%)`,
        vibeColor: `rgba(${r}, ${g}, ${b}, 0.85)`,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  return imageUrl ? tint : EMPTY_TINT;
}
