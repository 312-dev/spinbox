'use client';

import {
  memo,
  forwardRef,
  useImperativeHandle,
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from 'react';
import { useReducedMotion } from 'motion/react';
import type { ChartAlbum } from '@/lib/charts';

/* ── Constants ── */
const TILE_COUNT = 50;
const PATTERN_LENGTH = 14;
const LARGE_INDICES = new Set([0, 5, 9]);
const FLIP_DURATION = 800; // ms — CSS transition duration
const FLIP_COOLDOWN = FLIP_DURATION + 100; // ms before tile can flip again
const FLIP_INTERVAL_MIN = 1500; // ms between flips (min)
const FLIP_INTERVAL_MAX = 2500; // ms between flips (max)

/* ── Wind / breeze spring physics ── */
const WIND_RADIUS = 250; // px — cursor influence radius
const WIND_FORCE = 4000; // directional push force at distance=0
const PULL_FORCE = 600; // subtle inward pull toward cursor center
const SPRING_K = 240; // high stiffness — stiff paper, snaps back fast
const SPRING_D = 20; // high damping — ~1 crisp overshoot, not wobbly
const MAX_ANGLE = 20; // degrees — paper doesn't flex far
const SETTLE_ANGLE = 0.1; // degrees — below this, tile is "at rest"
const SETTLE_VEL = 0.3; // degrees/s — velocity threshold for settling

/* ── Per-tile physics step (extracted for readability) ── */

interface TileSpring {
  aY: number;
  vY: number;
  aX: number;
  vX: number;
}

interface WindInput {
  mx: number;
  my: number;
  vx: number;
  vy: number;
}

/** Compute wind forces from cursor proximity + velocity for a single tile. */
function computeWindForce(
  center: { x: number; y: number } | undefined,
  wind: WindInput
): { forceX: number; forceY: number } {
  if (!center) return { forceX: 0, forceY: 0 };

  const { mx, my, vx, vy } = wind;
  const speed = Math.sqrt(vx * vx + vy * vy);
  const dx = center.x - mx;
  const dy = center.y - my;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist >= WIND_RADIUS) return { forceX: 0, forceY: 0 };

  const t = 1 - dist / WIND_RADIUS;
  const influence = t * t; // quadratic falloff
  const normSpeed = Math.min(speed * 10, 1);

  let forceY = 0;
  let forceX = 0;

  // Directional push — cards swing in cursor movement direction
  if (normSpeed > 0.03) {
    const dirX = speed > 0.01 ? vx / speed : 0;
    const dirY = speed > 0.01 ? vy / speed : 0;
    forceY += dirX * normSpeed * influence * WIND_FORCE;
    forceX += -dirY * normSpeed * influence * WIND_FORCE * 0.8;
  }

  // Inward pull — cards tilt toward cursor center (like a magnet)
  const pullNormX = dist > 1 ? dx / dist : 0;
  const pullNormY = dist > 1 ? dy / dist : 0;
  forceY += -pullNormX * influence * PULL_FORCE;
  forceX += pullNormY * influence * PULL_FORCE * 0.6;

  return { forceX, forceY };
}

/** Apply spring physics to a tile and write its DOM transform. Returns true if still active. */
function updateTilePhysics(
  s: TileSpring,
  center: { x: number; y: number } | undefined,
  wind: WindInput,
  dt: number,
  el: HTMLDivElement | null
): boolean {
  const { forceX, forceY } = computeWindForce(center, wind);

  // Skip fully settled tiles with no wind acting on them
  const isAtRest = s.aY === 0 && s.vY === 0 && s.aX === 0 && s.vX === 0;
  if (forceY === 0 && forceX === 0 && isAtRest) return false;

  // Spring physics: accel = windForce - stiffness * angle - damping * velocity
  s.vY += (forceY - SPRING_K * s.aY - SPRING_D * s.vY) * dt;
  s.vX += (forceX - SPRING_K * s.aX - SPRING_D * s.vX) * dt;
  s.aY = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, s.aY + s.vY * dt));
  s.aX = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, s.aX + s.vX * dt));

  // Settle check — snap to rest when oscillation is tiny and no wind
  const settled =
    forceY === 0 &&
    forceX === 0 &&
    Math.abs(s.aY) < SETTLE_ANGLE &&
    Math.abs(s.vY) < SETTLE_VEL &&
    Math.abs(s.aX) < SETTLE_ANGLE &&
    Math.abs(s.vX) < SETTLE_VEL;

  if (settled) {
    s.aY = 0;
    s.vY = 0;
    s.aX = 0;
    s.vX = 0;
    if (el?.style.transform) el.style.transform = '';
    return false;
  }

  if (el) {
    el.style.transform = `perspective(600px) rotateY(${s.aY.toFixed(2)}deg) rotateX(${s.aX.toFixed(2)}deg)`;
  }
  return true;
}

/* ── FlipTile ── */

interface FlipTileHandle {
  flip: (nextUrl: string) => void;
}

interface FlipTileProps {
  initialFront: string;
  initialBack: string;
  isLarge: boolean;
}

const FlipTile = memo(
  forwardRef<FlipTileHandle, FlipTileProps>(function FlipTile(
    { initialFront, initialBack, isLarge },
    ref
  ) {
    const [frontUrl, setFrontUrl] = useState(initialFront);
    const [backUrl, setBackUrl] = useState(initialBack);
    const [showBack, setShowBack] = useState(false);
    const radius = isLarge ? 14 : 10;

    useImperativeHandle(ref, () => ({
      flip(nextUrl: string) {
        if (showBack) {
          // Currently showing back — update front (hidden), flip to front
          setFrontUrl(nextUrl);
          setShowBack(false);
        } else {
          // Currently showing front — update back (hidden), flip to back
          setBackUrl(nextUrl);
          setShowBack(true);
        }
      },
    }));

    return (
      <div className="flip-tile" style={{ perspective: 800 }}>
        <div
          className="flip-tile-inner"
          style={{
            transition: `transform ${FLIP_DURATION}ms ease-in-out`,
            transform: showBack ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={frontUrl}
            alt=""
            loading="lazy"
            draggable={false}
            className="flip-tile-face"
            style={{ borderRadius: radius }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={backUrl}
            alt=""
            loading="lazy"
            draggable={false}
            className="flip-tile-face flip-tile-face-back"
            style={{ borderRadius: radius }}
          />
        </div>
      </div>
    );
  })
);

/* ── AlbumMosaic ── */

interface AlbumMosaicProps {
  albums: ChartAlbum[];
}

export default function AlbumMosaic({ albums }: AlbumMosaicProps) {
  const reducedMotion = useReducedMotion();
  const urls = useMemo(() => albums.map((a) => a.artworkUrl), [albums]);

  // Build stable tile data — first TILE_COUNT unique URLs for tiles,
  // remaining URLs go into the spare pool for flipping
  const { tiles, initialSpare } = useMemo(() => {
    const unique = [...new Set(urls)];
    const tileUrls = unique.slice(0, TILE_COUNT);
    const spare = unique.slice(TILE_COUNT);

    const tileData = tileUrls.map((url, i) => ({
      front: url,
      // Back face gets a spare image if available, otherwise offset from tiles
      back:
        spare[i % Math.max(spare.length, 1)] ??
        tileUrls[(i + Math.floor(tileUrls.length / 2)) % tileUrls.length]!,
      isLarge: LARGE_INDICES.has(i % PATTERN_LENGTH),
    }));

    return { tiles: tileData, initialSpare: spare };
  }, [urls]);

  // Refs for imperative flip calls
  const tileRefs = useRef<(FlipTileHandle | null)[]>([]);
  const flippingSet = useRef(new Set<number>());

  // Visibility tracking — only flip tiles that are on-screen
  const visibleTilesRef = useRef(new Set<number>());
  const tileWrapperRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Pool tracking — which URL is currently visible on each tile, and spare pool
  const displayedRef = useRef<Map<number, string>>(new Map());
  const sparePoolRef = useRef<string[]>([]);

  // Initialize pool tracking on mount / when tiles change
  useEffect(() => {
    const displayed = new Map<number, string>();
    tiles.forEach((t, i) => displayed.set(i, t.front));
    displayedRef.current = displayed;
    sparePoolRef.current = [...initialSpare];
  }, [tiles, initialSpare]);

  // IntersectionObserver — track which tiles are in the viewport
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset.idx);
          if (Number.isNaN(idx)) continue;
          if (entry.isIntersecting) {
            visibleTilesRef.current.add(idx);
          } else {
            visibleTilesRef.current.delete(idx);
          }
        }
      },
      { threshold: 0 }
    );

    for (const el of tileWrapperRefs.current) {
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [tiles]);

  // Orchestrator — picks a random tile to flip at randomized intervals
  useEffect(() => {
    if (reducedMotion || tiles.length === 0) return;

    const cooldownTimers: ReturnType<typeof setTimeout>[] = [];
    let mainTimer: ReturnType<typeof setTimeout>;

    function scheduleNext() {
      const delay = FLIP_INTERVAL_MIN + Math.random() * (FLIP_INTERVAL_MAX - FLIP_INTERVAL_MIN);

      mainTimer = setTimeout(() => {
        // Need spare images to swap in
        if (sparePoolRef.current.length === 0) {
          scheduleNext();
          return;
        }

        // Build list of visible tiles not currently mid-flip
        const available: number[] = [];
        for (let i = 0; i < tiles.length; i++) {
          if (!flippingSet.current.has(i) && visibleTilesRef.current.has(i)) available.push(i);
        }
        if (available.length === 0) {
          scheduleNext();
          return;
        }

        const idx = available[Math.floor(Math.random() * available.length)]!;

        // Pick a random image from the spare pool
        const spareIdx = Math.floor(Math.random() * sparePoolRef.current.length);
        const nextUrl = sparePoolRef.current[spareIdx]!;

        // Return the tile's current image to the spare pool
        const currentUrl = displayedRef.current.get(idx);
        sparePoolRef.current.splice(spareIdx, 1);
        if (currentUrl) sparePoolRef.current.push(currentUrl);

        // Update tracking and trigger flip
        displayedRef.current.set(idx, nextUrl);
        flippingSet.current.add(idx);
        tileRefs.current[idx]?.flip(nextUrl);

        const ct = setTimeout(() => {
          flippingSet.current.delete(idx);
        }, FLIP_COOLDOWN);
        cooldownTimers.push(ct);

        scheduleNext();
      }, delay);
    }

    scheduleNext();

    return () => {
      clearTimeout(mainTimer);
      cooldownTimers.forEach(clearTimeout);
    };
  }, [reducedMotion, tiles]);

  /* ── Wind / breeze effect — spring physics ── */
  const gridRef = useRef<HTMLDivElement>(null);
  const tileCentersRef = useRef<{ x: number; y: number }[]>([]);
  const mouseState = useRef({ x: -9999, y: -9999, vx: 0, vy: 0 });
  const lastMouse = useRef({ x: 0, y: 0, t: 0 });
  const springsRef = useRef<{ aY: number; vY: number; aX: number; vX: number }[]>([]);
  const windRaf = useRef(0);
  const animatingRef = useRef(false);
  const lastFrameRef = useRef(0);

  // Initialize spring state per tile
  useEffect(() => {
    springsRef.current = tiles.map(() => ({ aY: 0, vY: 0, aX: 0, vX: 0 }));
  }, [tiles]);

  // Cache tile center positions relative to the grid
  useEffect(() => {
    function cacheCenters() {
      const grid = gridRef.current;
      if (!grid) return;
      const gr = grid.getBoundingClientRect();
      tileCentersRef.current = tileWrapperRefs.current.map((el) => {
        if (!el) return { x: 0, y: 0 };
        const r = el.getBoundingClientRect();
        return {
          x: r.left - gr.left + r.width / 2,
          y: r.top - gr.top + r.height / 2,
        };
      });
    }
    const t = setTimeout(cacheCenters, 100);
    window.addEventListener('resize', cacheCenters);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', cacheCenters);
    };
  }, [tiles]);

  // Physics animation loop — runs while any tile is swinging.
  // Uses a ref so the rAF self-reference doesn't trigger "used before defined".
  const animateFnRef = useRef<() => void>(() => {});

  useEffect(() => {
    animateFnRef.current = () => {
      const now = performance.now();
      const dt = Math.min((now - lastFrameRef.current) / 1000, 0.04); // cap at 40ms
      lastFrameRef.current = now;

      const wind: WindInput = mouseState.current;
      const centers = tileCentersRef.current;
      const springs = springsRef.current;
      let anyActive = false;

      for (let i = 0; i < springs.length; i++) {
        const s = springs[i];
        if (!s) continue;
        const active = updateTilePhysics(
          s,
          centers[i],
          wind,
          dt,
          tileWrapperRefs.current[i] ?? null
        );
        if (active) anyActive = true;
      }

      if (anyActive) {
        windRaf.current = requestAnimationFrame(animateFnRef.current);
      } else {
        animatingRef.current = false;
        windRaf.current = 0;
      }
    };
  });

  // Kick the animation loop if not already running
  const ensureAnimating = useCallback(() => {
    if (!animatingRef.current) {
      animatingRef.current = true;
      lastFrameRef.current = performance.now();
      windRaf.current = requestAnimationFrame(animateFnRef.current);
    }
  }, []);

  // Document-level mousemove — updates cursor state and kicks animation
  useEffect(() => {
    if (reducedMotion) return;

    function onMove(e: MouseEvent) {
      const grid = gridRef.current;
      if (!grid) return;
      const gr = grid.getBoundingClientRect();
      const x = e.clientX - gr.left;
      const y = e.clientY - gr.top;
      const now = performance.now();
      const dt = Math.max(now - lastMouse.current.t, 1);

      const rawVx = (x - lastMouse.current.x) / dt;
      const rawVy = (y - lastMouse.current.y) / dt;

      // Exponential moving average for smooth velocity
      mouseState.current.vx = mouseState.current.vx * 0.55 + rawVx * 0.45;
      mouseState.current.vy = mouseState.current.vy * 0.55 + rawVy * 0.45;
      mouseState.current.x = x;
      mouseState.current.y = y;
      lastMouse.current = { x, y, t: now };

      ensureAnimating();
    }

    document.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      document.removeEventListener('mousemove', onMove);
      if (windRaf.current) cancelAnimationFrame(windRaf.current);
      animatingRef.current = false;
    };
  }, [reducedMotion, ensureAnimating]);

  return (
    <div className="relative h-full w-full overflow-hidden" aria-hidden="true">
      <div
        ref={gridRef}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gridAutoRows: 88,
          gridAutoFlow: 'dense',
          gap: 6,
        }}
      >
        {tiles.map((tile, i) => (
          <div
            key={i}
            data-idx={i}
            ref={(el) => {
              tileWrapperRefs.current[i] = el;
            }}
            style={{
              gridColumn: tile.isLarge ? 'span 2' : undefined,
              gridRow: tile.isLarge ? 'span 2' : undefined,
            }}
          >
            <FlipTile
              ref={(el) => {
                tileRefs.current[i] = el;
              }}
              initialFront={tile.front}
              initialBack={tile.back}
              isLarge={tile.isLarge}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
