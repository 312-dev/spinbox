/**
 * Per-circle Spotify rate limit and API budget tracking.
 *
 * Spotify rate limits are per Client ID. Each circle has its own Client ID,
 * so rate limit state and API call budgets must be tracked independently
 * per circle. A 429 from Circle A should have zero effect on Circle B.
 *
 * Rate limit state is persisted to disk so it survives server restarts.
 * Budget tracking (rolling call window) is in-memory only.
 */

import { logger } from '@/lib/logger';
import { spotifyConfig } from '@/lib/spotify-config';

const WINDOW_MS = 30_000;
const RATE_LIMIT_FILE = './data/spotify-rate-limits.json';

interface CircleBudgetState {
  callTimestamps: number[];
  rateLimitedUntil: number;
}

// In-memory per-circle state
const circleStates = new Map<string, CircleBudgetState>();

function getState(circleId: string): CircleBudgetState {
  let state = circleStates.get(circleId);
  if (!state) {
    state = { callTimestamps: [], rateLimitedUntil: 0 };
    circleStates.set(circleId, state);
  }
  return state;
}

function pruneOldCalls(state: CircleBudgetState): void {
  const cutoff = Date.now() - WINDOW_MS;
  while (state.callTimestamps.length > 0 && state.callTimestamps[0]! < cutoff) {
    state.callTimestamps.shift();
  }
}

// ─── Rate Limiting (per-circle) ──────────────────────────────────────────────

/** Returns true if the given circle is currently rate-limited by Spotify. */
export function isCircleRateLimited(circleId: string): boolean {
  return Date.now() < getState(circleId).rateLimitedUntil;
}

/** Returns ms remaining until the circle's rate limit expires, or 0 if not limited. */
export function circleRateLimitRemainingMs(circleId: string): number {
  return Math.max(0, getState(circleId).rateLimitedUntil - Date.now());
}

/** Set the rate limit cooldown for a specific circle. Persists to disk. */
export function setCircleRateLimited(circleId: string, untilMs: number): void {
  getState(circleId).rateLimitedUntil = untilMs;
  persistRateLimits();
  const remainSec = Math.ceil((untilMs - Date.now()) / 1000);
  logger.warn({ circleId, remainSec }, '[Spotify] Circle rate limited');
}

/** Clear the rate limit for a specific circle. */
export function clearCircleRateLimit(circleId: string): void {
  getState(circleId).rateLimitedUntil = 0;
  persistRateLimits();
  logger.info({ circleId }, '[Spotify] Circle rate limit cleared');
}

/** Check if ANY circle is currently rate-limited. */
export function isAnyCircleRateLimited(): boolean {
  const now = Date.now();
  for (const [, state] of circleStates) {
    if (now < state.rateLimitedUntil) return true;
  }
  return false;
}

/** Get all currently rate-limited circles with their remaining time. */
export function getRateLimitedCircles(): Array<{ circleId: string; remainingMs: number }> {
  const now = Date.now();
  const result: Array<{ circleId: string; remainingMs: number }> = [];
  for (const [circleId, state] of circleStates) {
    if (now < state.rateLimitedUntil) {
      result.push({ circleId, remainingMs: state.rateLimitedUntil - now });
    }
  }
  return result;
}

// ─── API Budget Tracking (per-circle) ────────────────────────────────────────

/** Record that a Spotify API call was just made for a specific circle. */
export function trackCircleApiCall(circleId: string): void {
  const state = getState(circleId);
  state.callTimestamps.push(Date.now());
  pruneOldCalls(state);
}

/** Get number of Spotify API calls in the current 30-second window for a circle. */
export function getCircleCallsInWindow(circleId: string): number {
  const state = getState(circleId);
  pruneOldCalls(state);
  return state.callTimestamps.length;
}

/** Check if a circle is at or over its API call budget. */
export function isCircleOverBudget(circleId: string): boolean {
  return getCircleCallsInWindow(circleId) >= spotifyConfig.apiCallBudget;
}

/** Check if a circle is approaching its budget (80%+ used). */
export function isCircleApproachingBudget(circleId: string): boolean {
  return getCircleCallsInWindow(circleId) >= spotifyConfig.apiCallBudget * 0.8;
}

/**
 * Wait until a circle has budget available, or throw if we can't get it
 * within a reasonable time.
 */
export async function waitForCircleBudget(circleId: string, maxWaitMs = 10_000): Promise<void> {
  const start = Date.now();
  while (isCircleOverBudget(circleId)) {
    if (Date.now() - start > maxWaitMs) {
      logger.error(
        `[Spotify] Circle ${circleId} API budget exhausted (${getCircleCallsInWindow(circleId)}/${spotifyConfig.apiCallBudget} in 30s window)`
      );
      throw new Error(`Circle ${circleId} API call budget exceeded — try again shortly`);
    }
    await new Promise((r) => setTimeout(r, 1_000));
  }

  if (isCircleApproachingBudget(circleId)) {
    logger.warn(
      `[Spotify] Circle ${circleId} approaching API budget: ${getCircleCallsInWindow(circleId)}/${spotifyConfig.apiCallBudget} calls in 30s window`
    );
  }
}

// ─── Persistence ─────────────────────────────────────────────────────────────

let persistTimeout: ReturnType<typeof setTimeout> | null = null;

/** Debounced persist of rate limit state to disk. */
function persistRateLimits(): void {
  if (persistTimeout) clearTimeout(persistTimeout);
  persistTimeout = setTimeout(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fs = require('fs');
      const dir = './data';
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      const data: Record<string, number> = {};
      const now = Date.now();
      for (const [circleId, state] of circleStates) {
        if (state.rateLimitedUntil > now) {
          data[circleId] = state.rateLimitedUntil;
        }
      }
      fs.writeFileSync(RATE_LIMIT_FILE, JSON.stringify(data));
    } catch {
      // Non-fatal — worst case we lose state on restart
    }
  }, 500);
}

/** Load persisted rate limit state from disk. Call on startup. */
export function loadRateLimits(): void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs');
    const raw = fs.readFileSync(RATE_LIMIT_FILE, 'utf8');
    const data = JSON.parse(raw) as Record<string, number>;
    const now = Date.now();
    let restored = 0;

    for (const [circleId, untilMs] of Object.entries(data)) {
      if (typeof untilMs === 'number' && untilMs > now) {
        getState(circleId).rateLimitedUntil = untilMs;
        restored++;
      }
    }

    if (restored > 0) {
      logger.info(`[Spotify] Restored rate limit state for ${restored} circle(s)`);
    }
  } catch {
    // File doesn't exist or invalid — start fresh
  }
}

/** Reset all in-memory circle state. For testing only. */
export function _resetAllCircleState(): void {
  circleStates.clear();
}

// Load on module initialization
loadRateLimits();
