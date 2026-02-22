/**
 * Periodic task scheduling for the polling system.
 *
 * Handles: saved-track auto-like checks, playlist audit, liked-playlist sync,
 * and token keepalive. Each task runs on its own N-cycle counter.
 */

import { db } from '@/db';
import { circleMembers } from '@/db/schema';
import { and, isNotNull, ne, eq, lt } from 'drizzle-orm';
import { TokenInvalidError, AppInvalidError, refreshAccessToken } from './spotify';
import { logger } from '@/lib/logger';
import { spotifyConfig } from '@/lib/spotify-config';
import { isCircleRateLimited, isCircleOverBudget } from '@/lib/spotify-budget';
import {
  runPlaylistAudit,
  syncAllLikedPlaylists,
  checkSavedTracksForAutoLike,
} from '@/lib/polling-audit';

// ─── Cycle counters (in-memory) ──────────────────────────────────────────────

let savedCheckCycleCount = 0;
let auditCycleCount = 0;
let likedSyncCycleCount = 0;
let tokenKeepaliveCycleCount = 0;

// ─── Periodic Tasks ─────────────────────────────────────────────────────────

/**
 * Run all periodic tasks (gated by cycle counters).
 *
 * Refactored: each task is a standalone runner to keep complexity low.
 */
export async function runPeriodicTasks(
  _pairsByCircle: Map<string, Array<{ userId: string; circleId: string }>>
): Promise<void> {
  await runSavedTracksCheck();
  await runAuditCheck();
  await runLikedSyncCheck();
  await runTokenKeepaliveCheck();
}

/** Check saved tracks for auto-like on its cycle schedule. */
async function runSavedTracksCheck(): Promise<void> {
  savedCheckCycleCount++;
  if (savedCheckCycleCount < spotifyConfig.savedCheckEveryNCycles) return;

  savedCheckCycleCount = 0;
  try {
    await checkSavedTracksForAutoLike();
  } catch (error) {
    logger.error({ error }, '[Swapify] Saved tracks auto-like check error');
  }
}

/** Run playlist audit on its cycle schedule. */
async function runAuditCheck(): Promise<void> {
  auditCycleCount++;
  if (auditCycleCount < spotifyConfig.auditEveryNCycles) return;

  auditCycleCount = 0;
  try {
    const auditResult = await runPlaylistAudit();
    const hasRemovals = auditResult.unauthorizedRemoved > 0 || auditResult.overLimitRemoved > 0;
    if (hasRemovals) {
      logger.info(
        `[Swapify] Audit: ${auditResult.unauthorizedRemoved} unauthorized removed, ${auditResult.overLimitRemoved} over-limit removed`
      );
    }
  } catch (error) {
    logger.error({ error }, '[Swapify] Playlist audit error');
  }
}

/** Sync liked playlists on its cycle schedule. */
async function runLikedSyncCheck(): Promise<void> {
  likedSyncCycleCount++;
  if (likedSyncCycleCount < spotifyConfig.likedSyncEveryNCycles) return;

  likedSyncCycleCount = 0;
  try {
    await syncAllLikedPlaylists();
  } catch (error) {
    logger.error({ error }, '[Swapify] Liked playlist sync error');
  }
}

/** Refresh stale tokens on its cycle schedule. */
async function runTokenKeepaliveCheck(): Promise<void> {
  tokenKeepaliveCycleCount++;
  if (tokenKeepaliveCycleCount < spotifyConfig.tokenKeepaliveEveryNCycles) return;

  tokenKeepaliveCycleCount = 0;
  try {
    const refreshed = await refreshStaleTokens();
    if (refreshed > 0) {
      logger.info(`[Swapify] Token keepalive: refreshed ${refreshed} stale tokens`);
    }
  } catch (error) {
    logger.error({ error }, '[Swapify] Token keepalive sweep error');
  }
}

// ─── Token Keepalive ────────────────────────────────────────────────────────

/**
 * Proactively refresh tokens for ALL circle members whose access tokens
 * are within 10 minutes of expiry. This covers hosts, inactive members,
 * and anyone not currently in a playlist with active tracks — ensuring
 * their refresh tokens stay rotated and valid.
 */
async function refreshStaleTokens(): Promise<number> {
  const expiryThreshold = Math.floor(Date.now() / 1000) + 600; // 10 minutes from now

  const staleMembers = await db.query.circleMembers.findMany({
    where: and(
      isNotNull(circleMembers.refreshToken),
      ne(circleMembers.refreshToken, ''),
      eq(circleMembers.tokenStatus, 'healthy'),
      lt(circleMembers.tokenExpiresAt, expiryThreshold)
    ),
    with: { circle: true },
  });

  // Filter to members in active circles
  const activeStaleMembers = staleMembers.filter((m) => m.circle.appStatus === 'active');
  if (activeStaleMembers.length === 0) return 0;

  const delayMs = spotifyConfig.devMode ? 3000 : 1000;
  let refreshed = 0;

  for (const member of activeStaleMembers) {
    if (isCircleRateLimited(member.circleId) || isCircleOverBudget(member.circleId)) continue;

    await refreshSingleToken(member.userId, member.circleId);
    refreshed++;

    if (refreshed < activeStaleMembers.length) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  return refreshed;
}

/** Refresh a single member's token, handling errors. */
async function refreshSingleToken(userId: string, circleId: string): Promise<void> {
  try {
    await refreshAccessToken(userId, circleId);
  } catch (error) {
    if (error instanceof AppInvalidError) {
      const { markCircleInvalid } = await import('@/lib/circle-health');
      await markCircleInvalid(circleId);
      logger.warn({ circleId }, '[Swapify] Token keepalive: circle app invalid');
      return;
    }
    if (error instanceof TokenInvalidError) {
      const { markMemberNeedsReauth } = await import('@/lib/circle-health');
      await markMemberNeedsReauth(userId, circleId);
      logger.warn(
        { userId, circleId },
        '[Swapify] Token keepalive: token invalid, marked needs_reauth'
      );
      return;
    }
    logger.error({ error, userId, circleId }, '[Swapify] Token keepalive refresh error');
  }
}
