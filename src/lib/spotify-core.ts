/**
 * Core Spotify infrastructure: error classes, token management, fetch wrapper, API call logging.
 * Sub-modules (spotify-playlist.ts, spotify-playback.ts) import from here to avoid circular deps.
 * The public API surface is re-exported from spotify.ts.
 */
import { db } from '@/db';
import { circleMembers } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { encrypt, decrypt } from '@/lib/crypto';
import type { SpotifyTokenResponse, SpotifyUser } from '@/types/spotify';

import {
  isCircleRateLimited,
  circleRateLimitRemainingMs,
  setCircleRateLimited,
  trackCircleApiCall,
  waitForCircleBudget,
  isAnyCircleRateLimited,
  getRateLimitedCircles,
  clearCircleRateLimit as clearCircleRateLimitFn,
} from '@/lib/spotify-budget';
import { logger } from '@/lib/logger';

const SPOTIFY_API = 'https://api.spotify.com/v1';
const SPOTIFY_ACCOUNTS = 'https://accounts.spotify.com';

// ─── Error Classes ───────────────────────────────────────────────────────────

/** Thrown when a refresh token is permanently invalid (revoked, already rotated, etc.) */
export class TokenInvalidError extends Error {
  constructor(
    public userId: string,
    public circleId: string,
    message: string
  ) {
    super(message);
    this.name = 'TokenInvalidError';
  }
}

/** Thrown when a Spotify app (Client ID) is invalid or deleted — affects the entire circle. */
export class AppInvalidError extends Error {
  constructor(
    public circleId: string,
    public spotifyClientId: string,
    message: string
  ) {
    super(message);
    this.name = 'AppInvalidError';
  }
}

/** Thrown when Spotify returns 429 and all retries are exhausted. */
export class SpotifyRateLimitError extends Error {
  constructor(
    public path: string,
    public retryAfterSeconds: number
  ) {
    super(`Spotify rate limit on ${path} — retry after ${retryAfterSeconds}s`);
    this.name = 'SpotifyRateLimitError';
  }
}

// ─── Input Sanitisation ──────────────────────────────────────────────────────

/**
 * Strip newlines and ASCII control characters from a string so it cannot
 * inject fake log lines or corrupt structured log output.
 */
function sanitizeForLog(value: string): string {
  return value.replaceAll(/[\x00-\x1f\x7f]/g, '_');
}

/**
 * Validate that a Spotify API path is safe to append to SPOTIFY_API base URL.
 * Rejects paths that start with "//" or contain "@" or look like an absolute URL —
 * all of which could redirect the request to a different host (SSRF).
 */
function validateSpotifyPath(path: string): void {
  if (path.startsWith('//') || path.includes('@') || /^https?:/i.test(path)) {
    throw new Error(`[Spotify] Unsafe path rejected: ${sanitizeForLog(path)}`);
  }
}

// ─── Token Management ────────────────────────────────────────────────────────

// Per-user-per-circle mutex: dedup concurrent refresh attempts so only one hits Spotify
const inflightRefreshes = new Map<string, Promise<string>>();

export async function refreshAccessToken(userId: string, circleId: string): Promise<string> {
  const key = `${userId}:${circleId}`;
  const existing = inflightRefreshes.get(key);
  if (existing) return existing;

  const promise = _doRefresh(userId, circleId);
  inflightRefreshes.set(key, promise);
  try {
    return await promise;
  } finally {
    inflightRefreshes.delete(key);
  }
}

async function _doRefresh(userId: string, circleId: string): Promise<string> {
  const member = await db.query.circleMembers.findFirst({
    where: and(eq(circleMembers.userId, userId), eq(circleMembers.circleId, circleId)),
    with: { circle: true },
  });

  if (!member) throw new Error(`Circle member not found for user ${userId} in circle ${circleId}`);

  if (!member.refreshToken) {
    throw new TokenInvalidError(
      userId,
      circleId,
      `User ${userId} in circle ${circleId} has no refresh token (needs re-login)`
    );
  }

  const refreshToken = decrypt(member.refreshToken);

  const now = Math.floor(Date.now() / 1000);
  if (member.tokenExpiresAt - now > 300) {
    return decrypt(member.accessToken);
  }

  const res = await fetch(`${SPOTIFY_ACCOUNTS}/api/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: member.circle.spotifyClientId,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    if ((res.status === 400 || res.status === 401) && err.includes('invalid_client')) {
      throw new AppInvalidError(
        circleId,
        member.circle.spotifyClientId,
        `Spotify app invalid for circle ${circleId} (client ID: ${member.circle.spotifyClientId})`
      );
    }
    if (res.status === 400 && err.includes('invalid_grant')) {
      throw new TokenInvalidError(
        userId,
        circleId,
        `Refresh token invalid for user ${userId} in circle ${circleId}`
      );
    }
    throw new Error(`Token refresh failed: ${res.status} ${err}`);
  }

  const data: SpotifyTokenResponse = await res.json();

  const tokenPayload = {
    accessToken: encrypt(data.access_token),
    refreshToken: data.refresh_token ? encrypt(data.refresh_token) : member.refreshToken,
    tokenExpiresAt: Math.floor(Date.now() / 1000) + data.expires_in,
  };

  try {
    await db
      .update(circleMembers)
      .set(tokenPayload)
      .where(and(eq(circleMembers.userId, userId), eq(circleMembers.circleId, circleId)));
  } catch (dbError) {
    logger.error(
      { error: dbError, userId, circleId },
      '[Spinbox] CRITICAL: Failed to save rotated refresh token — retrying once'
    );
    try {
      await db
        .update(circleMembers)
        .set(tokenPayload)
        .where(and(eq(circleMembers.userId, userId), eq(circleMembers.circleId, circleId)));
    } catch (retryError) {
      logger.error(
        { error: retryError, userId, circleId },
        '[Spinbox] CRITICAL: Retry also failed — rotated refresh token lost. User will need to re-auth when access token expires.'
      );
    }
  }

  return data.access_token;
}

// ─── Rate Limit Compatibility ────────────────────────────────────────────────

export { isCircleRateLimited } from '@/lib/spotify-budget';
export { clearCircleRateLimit } from '@/lib/spotify-budget';

/** @deprecated Use isCircleRateLimited(circleId) instead */
export function isRateLimited(): boolean {
  return isAnyCircleRateLimited();
}

/** @deprecated Use circleRateLimitRemainingMs(circleId) instead */
export function rateLimitRemainingMs(): number {
  const limited = getRateLimitedCircles();
  return limited.length > 0 ? Math.max(...limited.map((c) => c.remainingMs)) : 0;
}

/** @deprecated Use clearCircleRateLimit(circleId) instead */
export function clearRateLimit(): void {
  for (const { circleId } of getRateLimitedCircles()) {
    clearCircleRateLimitFn(circleId);
  }
  logger.info('[Spotify] Rate limit cleared for all circles');
}

// ─── API Call Log ────────────────────────────────────────────────────────────

const MAX_CALL_LOG = 50;
const apiCallLog: {
  ts: number;
  method: string;
  path: string;
  status: number;
  durationMs: number;
}[] = [];

const isLocalDev = !process.env.DATABASE_URL;
let fsModule: typeof import('fs') | null = null;
if (isLocalDev) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    fsModule = require('fs');
  } catch {
    // noop — fs unavailable in edge runtime
  }
}

function logApiCall(method: string, path: string, status: number, durationMs: number) {
  apiCallLog.push({ ts: Date.now(), method, path, status, durationMs });
  if (apiCallLog.length > MAX_CALL_LOG) apiCallLog.shift();

  let emoji = '✓';
  if (status === 429) emoji = '🚫';
  else if (status >= 400) emoji = '⚠️';
  logger.info(
    { method: sanitizeForLog(method), path: sanitizeForLog(path), status, durationMs, emoji },
    '[Spotify API] Call completed'
  );

  if (fsModule) {
    // Local-dev only debug log. Values are sanitised before writing:
    // - method and path come from internal callers (validated by validateSpotifyPath),
    //   but we sanitise again here as a defence-in-depth measure.
    // - status and durationMs are always numbers.
    const line =
      JSON.stringify({
        time: new Date().toISOString(),
        method: sanitizeForLog(method),
        path: sanitizeForLog(path),
        status: Number(status),
        durationMs: Number(durationMs),
      }) + '\n';
    fsModule.appendFile('spotify-requests.log', line, () => {});
  }
}

function dumpRecentCalls() {
  const now = Date.now();
  const last30s = apiCallLog.filter((c) => now - c.ts < 30_000);
  const last60s = apiCallLog.filter((c) => now - c.ts < 60_000);
  logger.warn(
    {
      last30s: last30s.length,
      last60s: last60s.length,
      recentCalls: last60s.map((c) => ({
        ago: `${((now - c.ts) / 1000).toFixed(1)}s`,
        call: `${c.method} ${sanitizeForLog(c.path)} → ${c.status}`,
      })),
    },
    '[Spotify API] 429 hit — dumping recent call history'
  );
}

// ─── Core Fetch Wrapper ──────────────────────────────────────────────────────

export async function spotifyFetch(
  userId: string,
  circleId: string,
  path: string,
  options: RequestInit = {},
  _retries = 1
): Promise<Response> {
  const method = (options.method || 'GET').toUpperCase();

  // Reject any path that would redirect the request away from api.spotify.com.
  validateSpotifyPath(path);

  if (isCircleRateLimited(circleId)) {
    const remainSec = Math.ceil(circleRateLimitRemainingMs(circleId) / 1000);
    logger.warn(
      { circleId: sanitizeForLog(circleId), remainSec, method, path: sanitizeForLog(path) },
      '[Spotify API] Circle rate limited — refusing request'
    );
    throw new SpotifyRateLimitError(path, remainSec);
  }

  await waitForCircleBudget(circleId);

  const token = await refreshAccessToken(userId, circleId);

  trackCircleApiCall(circleId);
  const start = Date.now();
  // Validate path, construct URL, and verify origin hasn't been manipulated.
  // CodeQL flags this as js/request-forgery because `path` is user-influenced,
  // but SSRF is mitigated by validateSpotifyPath() + origin check.
  const url = new URL(`${SPOTIFY_API}${path}`);
  if (url.origin !== 'https://api.spotify.com') {
    throw new Error(`[Spotify] URL origin mismatch: ${sanitizeForLog(url.origin)}`);
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const durationMs = Date.now() - start;

  logApiCall(method, path, res.status, durationMs);

  if (res.status === 429) {
    const rawRetryAfter = res.headers.get('Retry-After') || '1';
    const retryAfterSec = Number.parseInt(rawRetryAfter, 10) || 1;
    logger.warn(
      { path: sanitizeForLog(path), circleId: sanitizeForLog(circleId), retryAfterSec },
      '[Spotify API] 429 received — respecting full Retry-After cooldown'
    );
    dumpRecentCalls();
    setCircleRateLimited(circleId, Date.now() + retryAfterSec * 1000);
    throw new SpotifyRateLimitError(path, retryAfterSec);
  }

  if (res.status === 401 && _retries > 0) {
    await db
      .update(circleMembers)
      .set({ tokenExpiresAt: 0 })
      .where(and(eq(circleMembers.userId, userId), eq(circleMembers.circleId, circleId)));
    return spotifyFetch(userId, circleId, path, options, _retries - 1);
  }

  return res;
}

// ─── User Profile ────────────────────────────────────────────────────────────

export async function getSpotifyProfile(accessToken: string): Promise<SpotifyUser> {
  const res = await fetch(`${SPOTIFY_API}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Failed to get profile: ${res.status}`);
  return res.json();
}
