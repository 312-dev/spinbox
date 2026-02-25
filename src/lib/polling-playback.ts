/**
 * User playback fetching and processing for the polling system.
 *
 * Handles: fetching Spotify playback data (with token cascade),
 * per-circle processing of cached playback, and fully-disconnected
 * user handling.
 */

import { db } from '@/db';
import { circleMembers, users } from '@/db/schema';
import { eq, and, ne, inArray } from 'drizzle-orm';
import {
  getRecentlyPlayed,
  getCurrentPlayback,
  TokenInvalidError,
  AppInvalidError,
} from './spotify';
import { sendEmail } from './email';
import type { SpotifyRecentlyPlayedItem } from '@/types/spotify';
import { logger } from '@/lib/logger';
import type { ProcessingContext } from '@/lib/polling-queries';
import {
  type PlaybackSnapshot,
  handleTrackSwitchDetection,
  processRecentlyPlayed,
} from '@/lib/polling-tracks';

const SNAPSHOT_STALE_MS = 15 * 60 * 1000; // 15 minutes — discard stale snapshots to avoid false skips

export interface UserPlaybackCache {
  recentTracks: SpotifyRecentlyPlayedItem[];
  playback: Awaited<ReturnType<typeof getCurrentPlayback>>;
  sourceCircleId: string;
}

// ─── Phase 1: User-Scoped Fetch (deduplicated) ─────────────────────────────

/**
 * Fetch Spotify playback data for a user using the best available token.
 * Cascades through the user's circle memberships on failure.
 * Returns null if all tokens are exhausted (user fully disconnected).
 *
 * Refactored: helper functions reduce cognitive complexity.
 */
export async function fetchUserPlayback(
  userId: string,
  allPairs: { userId: string; circleId: string }[]
): Promise<UserPlaybackCache | null> {
  const userCircleIds = [
    ...new Set(allPairs.filter((p) => p.userId === userId).map((p) => p.circleId)),
  ];

  const memberships = await getHealthyMemberships(userId, userCircleIds);
  if (memberships.length === 0) return null;

  const cursorToUse = computeMinCursor(memberships);
  const hasExistingSnapshot = memberships.some((m) => m.lastPlaybackJson);

  const result = await tryFetchWithCascade(userId, memberships, cursorToUse, hasExistingSnapshot);
  if (result) return result;

  // All tokens exhausted — user is fully disconnected
  await handleFullyDisconnectedUser(userId);
  return null;
}

/** Get all healthy memberships for a user, ordered by freshest token. */
async function getHealthyMemberships(userId: string, circleIds: string[]) {
  return db.query.circleMembers.findMany({
    where: and(
      eq(circleMembers.userId, userId),
      inArray(circleMembers.circleId, circleIds),
      ne(circleMembers.refreshToken, ''),
      eq(circleMembers.tokenStatus, 'healthy')
    ),
    with: { circle: true },
    orderBy: (cm, { desc }) => [desc(cm.tokenExpiresAt)],
  });
}

/** Compute the minimum poll cursor across all memberships so no circle misses listens. */
function computeMinCursor(
  memberships: Array<{ lastPollCursor: number | null }>
): number | undefined {
  let minCursor: number | undefined;
  for (const m of memberships) {
    const cursor = m.lastPollCursor ?? 0;
    if (minCursor === undefined || cursor < minCursor) {
      minCursor = cursor;
    }
  }
  return minCursor || undefined;
}

/** Try fetching playback data from each circle's token in order (cascade on failure). */
async function tryFetchWithCascade(
  userId: string,
  memberships: Awaited<ReturnType<typeof getHealthyMemberships>>,
  cursorToUse: number | undefined,
  hasExistingSnapshot: boolean
): Promise<UserPlaybackCache | null> {
  for (const membership of memberships) {
    if (membership.circle.appStatus !== 'active') continue;

    const result = await attemptFetchForCircle(
      userId,
      membership.circleId,
      cursorToUse,
      hasExistingSnapshot
    );

    if (result === 'cascade') continue;
    return result; // either UserPlaybackCache or null (non-recoverable error)
  }
  return null; // all exhausted
}

/**
 * Attempt to fetch playback for a single circle membership.
 * Returns:
 * - UserPlaybackCache on success
 * - 'cascade' to try the next membership
 * - null on non-recoverable error
 */
async function attemptFetchForCircle(
  userId: string,
  circleId: string,
  cursorToUse: number | undefined,
  hasExistingSnapshot: boolean
): Promise<UserPlaybackCache | 'cascade' | null> {
  try {
    const recentTracks = await getRecentlyPlayed(userId, circleId, cursorToUse);

    let playback: Awaited<ReturnType<typeof getCurrentPlayback>> = null;
    if (hasExistingSnapshot || recentTracks.length > 0) {
      try {
        playback = await getCurrentPlayback(userId, circleId);
      } catch {
        // Non-critical
      }
    }

    return { recentTracks, playback, sourceCircleId: circleId };
  } catch (error) {
    return await handleFetchError(error, userId, circleId);
  }
}

/** Handle fetch errors: cascade on token/app issues, fail on others. */
async function handleFetchError(
  error: unknown,
  userId: string,
  circleId: string
): Promise<'cascade' | null> {
  if (error instanceof AppInvalidError) {
    const { markCircleInvalid } = await import('@/lib/circle-health');
    await markCircleInvalid(circleId);
    logger.warn({ circleId }, '[Spinbox] Circle marked invalid during polling');
    return 'cascade';
  }
  if (error instanceof TokenInvalidError) {
    const { markMemberNeedsReauth } = await import('@/lib/circle-health');
    await markMemberNeedsReauth(userId, circleId);
    logger.warn({ userId, circleId }, '[Spinbox] Token invalid, membership marked needs_reauth');
    return 'cascade';
  }
  // Other errors (rate limit, network) — don't cascade, fail for this user
  logger.error({ error, userId, circleId }, 'Error fetching playback');
  return null;
}

// ─── Phase 2: Circle-Scoped Processing ──────────────────────────────────────

/**
 * Process cached playback data for a specific user+circle pair.
 * No Spotify API calls — uses data from Phase 1 + ProcessingContext.
 */
export async function processUserForCircle(
  userId: string,
  circleId: string,
  cached: UserPlaybackCache,
  ctx: ProcessingContext
): Promise<{ listensRecorded: number; skipsDetected: number }> {
  const counters = { listensRecorded: 0, skipsDetected: 0 };

  // Read circle membership for lastPlaybackJson and lastPollCursor (per-circle, not in ctx)
  const member = await db.query.circleMembers.findFirst({
    where: and(eq(circleMembers.userId, userId), eq(circleMembers.circleId, circleId)),
  });
  if (!member) return counters;

  const user = ctx.getUser(userId);
  if (!user) return counters;

  const { recentTracks, playback } = cached;

  // Parse last playback snapshot from THIS circle's membership
  const lastPlayback = parsePlaybackSnapshot(member.lastPlaybackJson);

  const currentTrackId = playback?.item?.id ?? null;
  const isCurrentlyPlaying = playback?.is_playing ?? false;

  // Skip detection (same logic, using THIS circle's snapshot)
  const snapshotFresh = lastPlayback && Date.now() - lastPlayback.capturedAt < SNAPSHOT_STALE_MS;
  if (
    snapshotFresh &&
    isCurrentlyPlaying &&
    lastPlayback &&
    currentTrackId !== lastPlayback.trackId
  ) {
    await handleTrackSwitchDetection(
      userId,
      user.autoNegativeReactions,
      lastPlayback,
      recentTracks,
      counters,
      ctx
    );
  }

  // Process recently played
  const latestCursor = await processRecentlyPlayed(
    userId,
    recentTracks,
    member.lastPollCursor ?? 0,
    counters,
    ctx
  );

  // Update cursor on THIS circle's membership
  if (latestCursor > (member.lastPollCursor ?? 0)) {
    await db
      .update(circleMembers)
      .set({ lastPollCursor: latestCursor })
      .where(and(eq(circleMembers.userId, userId), eq(circleMembers.circleId, circleId)));
  }

  // Save playback snapshot on THIS circle's membership
  if (isCurrentlyPlaying && playback?.item) {
    const snapshot: PlaybackSnapshot = {
      trackId: playback.item.id,
      progressMs: playback.progress_ms ?? 0,
      durationMs: playback.item.duration_ms,
      capturedAt: Date.now(),
    };
    await db
      .update(circleMembers)
      .set({ lastPlaybackJson: JSON.stringify(snapshot) })
      .where(and(eq(circleMembers.userId, userId), eq(circleMembers.circleId, circleId)));
  }

  return counters;
}

/** Safely parse a playback snapshot from JSON, returning null on invalid data. */
function parsePlaybackSnapshot(json: string | null): PlaybackSnapshot | null {
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// ─── Fully Disconnected User Handling ───────────────────────────────────────

/**
 * Handle a user who has exhausted all tokens across all circles.
 * Sends one deduplicated email (24h cooldown).
 */
export async function handleFullyDisconnectedUser(userId: string): Promise<void> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) return;

  // 24-hour email deduplication
  if (user.lastDisconnectEmailAt) {
    const hoursSince = (Date.now() - user.lastDisconnectEmailAt.getTime()) / (1000 * 60 * 60);
    if (hoursSince < 24) {
      logger.info(
        { userId, hoursSince: hoursSince.toFixed(1) },
        '[Spinbox] Skipping disconnect email — sent recently'
      );
      return;
    }
  }

  // Send account-critical email (bypasses notification prefs)
  if (user.email) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://spinbox.312.dev';
    await sendEmail(
      user.email,
      "You've been disconnected from Spinbox",
      "We couldn't reach Spotify on your behalf. This can happen if your session expired, you revoked access, or a circle host updated their Spotify app. Please log in to Spinbox to reconnect your account.",
      `${appUrl}/dashboard`,
      user.id,
      'Reconnect'
    ).catch((err) => {
      logger.error({ error: err, userId }, '[Spinbox] Failed to send disconnect email');
    });
  }

  // Update deduplication timestamp
  await db.update(users).set({ lastDisconnectEmailAt: new Date() }).where(eq(users.id, userId));

  logger.warn({ userId }, '[Spinbox] User fully disconnected — email sent');
}
