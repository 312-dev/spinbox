/**
 * Main poll cycle orchestrator.
 *
 * This module coordinates the entire polling pipeline:
 *   1. Fetch playback data for all active users (Phase 1)
 *   2. Process user-circle pairs using cached data (Phase 2)
 *   3. Completion sweep (remove fully-listened tracks)
 *   4. Age-based track expiry
 *   5. Delayed track removal
 *   6. Periodic tasks (audit, liked sync, saved-track check, token keepalive)
 *
 * Implementation is split across focused modules:
 *   - polling-playback.ts — user playback fetching + per-circle processing
 *   - polling-tracks.ts   — track processing, listens, reactions, completion
 *   - polling-audit.ts    — playlist audit, liked sync, library-save detection
 *   - polling-periodic.ts — periodic task scheduling + token keepalive
 *   - polling-queries.ts  — batched DB queries + ProcessingContext
 */

import { logger } from '@/lib/logger';
import { isCircleRateLimited, isCircleOverBudget } from '@/lib/spotify-budget';
import { createLimiter } from '@/lib/concurrency';
import { getActivePairsByCircle, preloadProcessingData } from '@/lib/polling-queries';
import {
  fetchUserPlayback,
  processUserForCircle,
  type UserPlaybackCache,
} from '@/lib/polling-playback';
import {
  runCompletionSweep,
  checkAndRemoveExpiredTracks,
  checkAndRemoveDelayedTracksOptimized,
} from '@/lib/polling-tracks';
import { runPeriodicTasks } from '@/lib/polling-periodic';

// ─── Re-exports (preserve public API) ───────────────────────────────────────

export { setAutoReaction } from '@/lib/polling-tracks';
export { runPlaylistAudit, syncLikedPlaylist } from '@/lib/polling-audit';

// ─── Types ──────────────────────────────────────────────────────────────────

interface PollCycleResult {
  usersPolled: number;
  listensRecorded: number;
  skipsDetected: number;
  tracksRemoved: number;
}

// ─── Main Poll Cycle ────────────────────────────────────────────────────────

export async function runPollCycle(): Promise<PollCycleResult> {
  const totals: PollCycleResult = {
    usersPolled: 0,
    listensRecorded: 0,
    skipsDetected: 0,
    tracksRemoved: 0,
  };

  // 1. Get active pairs grouped by circle
  const pairsByCircle = await getActivePairsByCircle();
  if (pairsByCircle.size === 0) return totals;

  // 2. Pre-load all processing data (7 bulk queries)
  const ctx = await preloadProcessingData();

  // 3. Phase 1: Fetch playback for all users (parallel, 10 circles at a time)
  const userCache = await fetchAllUserPlayback(pairsByCircle);

  // 4. Phase 2: Process all user-circle pairs (DB-only, uses ctx)
  await processAllPairs(pairsByCircle, userCache, ctx, totals);

  // 5. Completion sweep (uses pre-loaded ctx — no N+1 queries)
  try {
    totals.tracksRemoved += await runCompletionSweep(ctx);
  } catch (error) {
    logger.error({ error }, '[Swapify] Completion sweep error');
  }

  // 6. Check for age-based track expiry
  const affectedPlaylistIds = new Set<string>();
  try {
    const { count, playlistIds } = await checkAndRemoveExpiredTracks();
    totals.tracksRemoved += count;
    playlistIds.forEach((id) => affectedPlaylistIds.add(id));
  } catch (error) {
    logger.error({ error }, '[Swapify] Expired track check error');
  }

  // 7. Delayed removal check
  try {
    const { count, playlistIds } = await checkAndRemoveDelayedTracksOptimized();
    totals.tracksRemoved += count;
    playlistIds.forEach((id) => affectedPlaylistIds.add(id));
  } catch (error) {
    logger.error({ error }, '[Swapify] Delayed track removal check error');
  }

  // Re-sort playlists that had tracks removed (from expiry + delayed removal)
  for (const playlistId of affectedPlaylistIds) {
    import('@/lib/playlist-sort').then(({ sortPlaylistTracks }) => {
      sortPlaylistTracks(playlistId).catch(() => {});
    });
  }

  // 8. Periodic tasks
  await runPeriodicTasks(pairsByCircle);

  return totals;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Phase 1: Fetch Spotify playback data for all active users.
 * Deduplicates across circles — each user is fetched once.
 */
async function fetchAllUserPlayback(
  pairsByCircle: Map<string, Array<{ userId: string; circleId: string }>>
): Promise<Map<string, UserPlaybackCache>> {
  const userCache = new Map<string, UserPlaybackCache>();
  const circleLimiter = createLimiter(10);

  await Promise.allSettled(
    [...pairsByCircle.entries()].map(([circleId, pairs]) =>
      circleLimiter(async () => {
        if (isCircleRateLimited(circleId)) {
          logger.debug(`[Swapify] Skipping circle ${circleId} — rate limited`);
          return;
        }

        const uniqueUserIds = [...new Set(pairs.map((p) => p.userId))];
        const userLimiter = createLimiter(3);

        await Promise.allSettled(
          uniqueUserIds.map((userId) =>
            userLimiter(async () => {
              if (isCircleRateLimited(circleId) || isCircleOverBudget(circleId)) return;
              if (userCache.has(userId)) return;
              const cached = await fetchUserPlayback(userId, [...pairsByCircle.values()].flat());
              if (cached) userCache.set(userId, cached);
            })
          )
        );
      })
    )
  );

  return userCache;
}

/**
 * Phase 2: Process all user-circle pairs using cached playback data.
 */
async function processAllPairs(
  pairsByCircle: Map<string, Array<{ userId: string; circleId: string }>>,
  userCache: Map<string, UserPlaybackCache>,
  ctx: Awaited<ReturnType<typeof preloadProcessingData>>,
  totals: PollCycleResult
): Promise<void> {
  for (const [circleId, pairs] of pairsByCircle) {
    for (const { userId } of pairs) {
      const cached = userCache.get(userId);
      if (!cached) continue;

      try {
        const result = await processUserForCircle(userId, circleId, cached, ctx);
        totals.usersPolled++;
        totals.listensRecorded += result.listensRecorded;
        totals.skipsDetected += result.skipsDetected;
      } catch (error) {
        logger.error({ error, userId, circleId }, 'Error processing user for circle');
      }
    }
  }
}
