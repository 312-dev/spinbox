/**
 * Track processing helpers for the polling system.
 *
 * Handles: skip detection, recently-played processing, listen recording,
 * auto-reactions, track completion/archival, age-based expiry, and
 * delayed removal.
 */

import { db } from '@/db';
import {
  playlists,
  playlistMembers,
  playlistTracks,
  trackListens,
  trackReactions,
} from '@/db/schema';
import { eq, and, isNull, inArray, gt, lt, sql } from 'drizzle-orm';
import { removeItemsFromPlaylist } from './spotify';
import { generateId, getRemovalDelayMs, type RemovalDelay } from './utils';
import type { SpotifyRecentlyPlayedItem } from '@/types/spotify';
import { logger } from '@/lib/logger';
import {
  findCompletedTracks,
  findDelayedTracks,
  type ProcessingContext,
} from '@/lib/polling-queries';

const SKIP_THRESHOLD = 0.5; // < 50% listened = skip

export interface PlaybackSnapshot {
  trackId: string;
  progressMs: number;
  durationMs: number;
  capturedAt: number;
}

// ─── Shared Helpers ─────────────────────────────────────────────────────────

/**
 * Direct DB membership check for code paths outside ProcessingContext
 * (audit, sync, etc.)
 */
export async function isPlaylistMemberDb(playlistId: string, userId: string): Promise<boolean> {
  const membership = await db.query.playlistMembers.findFirst({
    where: and(eq(playlistMembers.playlistId, playlistId), eq(playlistMembers.userId, userId)),
  });
  return !!membership;
}

async function findListenDb(playlistId: string, spotifyTrackId: string, userId: string) {
  return db.query.trackListens.findFirst({
    where: and(
      eq(trackListens.playlistId, playlistId),
      eq(trackListens.spotifyTrackId, spotifyTrackId),
      eq(trackListens.userId, userId)
    ),
  });
}

export async function recordFullListen(
  playlistId: string,
  spotifyTrackId: string,
  userId: string,
  listenedAt: Date,
  durationMs: number
): Promise<boolean> {
  const existing = await findListenDb(playlistId, spotifyTrackId, userId);

  if (existing) {
    // Upgrade skip -> full listen
    if (existing.wasSkipped) {
      await db
        .update(trackListens)
        .set({ wasSkipped: false, listenDurationMs: durationMs, listenedAt })
        .where(eq(trackListens.id, existing.id));
      return true;
    }
    // Increment listen count for repeat full listens
    await db
      .update(trackListens)
      .set({
        listenCount: sql`${trackListens.listenCount} + 1`,
        listenedAt,
      })
      .where(eq(trackListens.id, existing.id));
    return false; // return false so listensRecorded counter doesn't double-count first listens
  }

  try {
    await db.insert(trackListens).values({
      id: generateId(),
      playlistId,
      spotifyTrackId,
      userId,
      listenedAt,
      listenDurationMs: durationMs,
      wasSkipped: false,
    });
    return true;
  } catch {
    return false; // Unique constraint violation
  }
}

/**
 * Sets an auto-reaction for a user on a track.
 * - Won't overwrite manual reactions.
 * - thumbs_up upgrades a previous auto thumbs_down (skip -> library save).
 * - thumbs_down won't overwrite an existing auto thumbs_up.
 */
export async function setAutoReaction(
  playlistId: string,
  spotifyTrackId: string,
  userId: string,
  reaction: 'thumbs_up' | 'thumbs_down'
): Promise<void> {
  try {
    const existing = await db.query.trackReactions.findFirst({
      where: and(
        eq(trackReactions.playlistId, playlistId),
        eq(trackReactions.spotifyTrackId, spotifyTrackId),
        eq(trackReactions.userId, userId)
      ),
    });

    if (!existing) {
      await db.insert(trackReactions).values({
        id: generateId(),
        playlistId,
        spotifyTrackId,
        userId,
        reaction,
        isAuto: true,
      });
    } else if (existing.isAuto && reaction === 'thumbs_up' && existing.reaction === 'thumbs_down') {
      // Upgrade auto thumbs_down (from skip) to thumbs_up (library save)
      await db
        .update(trackReactions)
        .set({ reaction: 'thumbs_up' })
        .where(eq(trackReactions.id, existing.id));
    }
    // Don't overwrite manual reactions or downgrade auto thumbs_up
  } catch {
    // Ignore constraint violations
  }
}

// ─── Track Switch Detection (skip or partial listen) ────────────────────────

/**
 * Detect whether a user skipped or partially listened to a track that
 * disappeared from their current playback without appearing in recently played.
 *
 * Refactored from a single large function into helpers to reduce cognitive complexity.
 */
export async function handleTrackSwitchDetection(
  userId: string,
  autoNegativeReactions: boolean,
  lastPlayback: PlaybackSnapshot,
  recentTracks: SpotifyRecentlyPlayedItem[],
  counters: { listensRecorded: number; skipsDetected: number },
  ctx: ProcessingContext
): Promise<void> {
  const wasInRecentlyPlayed = recentTracks.some((p) => p.track.id === lastPlayback.trackId);
  if (wasInRecentlyPlayed || lastPlayback.durationMs <= 0) return;

  const listenRatio = lastPlayback.progressMs / lastPlayback.durationMs;
  const isSkip = listenRatio < SKIP_THRESHOLD;

  // Find matching active playlist tracks for the switched-away track (from ctx)
  const matchingPlaylistTracks = (ctx.tracksBySpotifyId.get(lastPlayback.trackId) ?? []).filter(
    (t) => t.addedByUserId !== userId
  );

  for (const playlistTrack of matchingPlaylistTracks) {
    if (!ctx.isPlaylistMember(playlistTrack.playlistId, userId)) continue;

    if (isSkip) {
      await handleSkipDetection(
        userId,
        autoNegativeReactions,
        lastPlayback,
        playlistTrack,
        counters,
        ctx
      );
    } else {
      await handlePartialListen(userId, lastPlayback, playlistTrack, counters);
    }
  }
}

/** Record a skip event and optionally auto-react with thumbs_down. */
async function handleSkipDetection(
  userId: string,
  autoNegativeReactions: boolean,
  lastPlayback: PlaybackSnapshot,
  playlistTrack: { playlistId: string; spotifyTrackId: string },
  counters: { skipsDetected: number },
  ctx: ProcessingContext
): Promise<void> {
  const existingListen = ctx.findListen(playlistTrack.playlistId, lastPlayback.trackId, userId);
  if (!existingListen) {
    try {
      await db.insert(trackListens).values({
        id: generateId(),
        playlistId: playlistTrack.playlistId,
        spotifyTrackId: lastPlayback.trackId,
        userId,
        listenedAt: new Date(),
        listenDurationMs: lastPlayback.progressMs,
        wasSkipped: true,
      });
      counters.skipsDetected++;
    } catch {
      // Ignore constraint violations
    }
  }

  // Auto thumbs_down for skip (if user has auto-negative enabled AND playlist allows it)
  if (!autoNegativeReactions) return;

  const playlist = ctx.getPlaylist(playlistTrack.playlistId);
  if (playlist?.autoReactionsEnabled) {
    await setAutoReaction(playlistTrack.playlistId, lastPlayback.trackId, userId, 'thumbs_down');
  }
}

/** Record a partial listen (>= 50%) that Spotify's recently-played missed. */
async function handlePartialListen(
  userId: string,
  lastPlayback: PlaybackSnapshot,
  playlistTrack: { playlistId: string },
  counters: { listensRecorded: number }
): Promise<void> {
  const recorded = await recordFullListen(
    playlistTrack.playlistId,
    lastPlayback.trackId,
    userId,
    new Date(),
    lastPlayback.progressMs
  );
  if (recorded) counters.listensRecorded++;
}

// ─── Recently Played Processing ─────────────────────────────────────────────

export async function processRecentlyPlayed(
  userId: string,
  recentTracks: SpotifyRecentlyPlayedItem[],
  currentCursor: number,
  counters: { listensRecorded: number },
  ctx: ProcessingContext
): Promise<number> {
  let latestCursor = currentCursor;

  for (const play of recentTracks) {
    const playedAtMs = new Date(play.played_at).getTime();
    if (playedAtMs > latestCursor) {
      latestCursor = playedAtMs;
    }

    // Find matching playlist tracks including archived (not added by this user) — from ctx
    const matchingTracks = (ctx.allTracksBySpotifyId.get(play.track.id) ?? []).filter(
      (t) => t.addedByUserId !== userId
    );

    for (const playlistTrack of matchingTracks) {
      if (!ctx.isPlaylistMember(playlistTrack.playlistId, userId)) continue;

      // Record or upgrade the listen (works for both active and archived tracks)
      const recorded = await recordFullListen(
        playlistTrack.playlistId,
        play.track.id,
        userId,
        new Date(play.played_at),
        play.track.duration_ms
      );
      if (recorded) counters.listensRecorded++;
    }
  }

  return latestCursor;
}

// ─── Completion & Archival ──────────────────────────────────────────────────

export async function removeAndArchiveTrack(
  track: typeof playlistTracks.$inferSelect,
  playlist: typeof playlists.$inferSelect,
  reason: 'completed' | 'expired' | 'sync' | 'audit' = 'completed'
): Promise<boolean> {
  try {
    await removeItemsFromPlaylist(playlist.ownerId, playlist.circleId, playlist.spotifyPlaylistId, [
      track.spotifyTrackUri,
    ]);
  } catch (error) {
    logger.error({ error }, 'Failed to remove track from Spotify playlist');
  }

  await db
    .update(playlistTracks)
    .set({ removedAt: new Date(), removalReason: reason })
    .where(eq(playlistTracks.id, track.id));

  return true;
}

/**
 * Batch-remove completed tracks from Spotify and DB.
 * Groups by playlist for efficient Spotify API calls (one call per playlist).
 * Tracks with non-immediate removal delay are marked completedAt only.
 */
export async function batchRemoveCompletedTracks(
  completed: Array<{
    track: typeof playlistTracks.$inferSelect;
    playlist: typeof playlists.$inferSelect;
  }>
): Promise<number> {
  if (completed.length === 0) return 0;

  // Separate immediate vs delayed removals
  const byPlaylist = new Map<
    string,
    { playlist: typeof playlists.$inferSelect; tracks: Array<typeof playlistTracks.$inferSelect> }
  >();
  const delayedTrackIds: string[] = [];

  for (const { track, playlist } of completed) {
    const delay = playlist.removalDelay as RemovalDelay;

    if (delay === 'immediate') {
      const existing = byPlaylist.get(track.playlistId) ?? { playlist, tracks: [] };
      existing.tracks.push(track);
      byPlaylist.set(track.playlistId, existing);
    } else {
      delayedTrackIds.push(track.id);
    }
  }

  // Batch mark delayed tracks as completed
  if (delayedTrackIds.length > 0) {
    await db
      .update(playlistTracks)
      .set({ completedAt: new Date() })
      .where(inArray(playlistTracks.id, delayedTrackIds));
  }

  // Batch remove from Spotify (one call per playlist)
  let count = 0;
  const affectedPlaylistIds = new Set<string>();

  for (const [playlistId, { playlist, tracks }] of byPlaylist) {
    const uris = tracks.map((t) => t.spotifyTrackUri);
    const trackIds = tracks.map((t) => t.id);

    try {
      await removeItemsFromPlaylist(
        playlist.ownerId,
        playlist.circleId,
        playlist.spotifyPlaylistId,
        uris
      );
    } catch (error) {
      logger.error({ error }, 'Failed to remove completed tracks from Spotify');
    }

    await db
      .update(playlistTracks)
      .set({ removedAt: new Date(), removalReason: 'completed' })
      .where(inArray(playlistTracks.id, trackIds));

    count += tracks.length;
    affectedPlaylistIds.add(playlistId);
  }

  // Re-sort affected playlists
  for (const playlistId of affectedPlaylistIds) {
    import('@/lib/playlist-sort').then(({ sortPlaylistTracks }) => {
      sortPlaylistTracks(playlistId).catch(() => {});
    });
  }

  return count;
}

// ─── Age-Based Track Expiry ────────────────────────────────────────────────

export async function checkAndRemoveExpiredTracks(): Promise<{
  count: number;
  playlistIds: Set<string>;
}> {
  const expiryPlaylists = await db.query.playlists.findMany({
    where: gt(playlists.maxTrackAgeDays, 0),
  });

  let count = 0;
  const playlistIds = new Set<string>();

  for (const playlist of expiryPlaylists) {
    const cutoff = new Date(Date.now() - playlist.maxTrackAgeDays * 24 * 60 * 60 * 1000);

    const oldTracks = await db.query.playlistTracks.findMany({
      where: and(
        eq(playlistTracks.playlistId, playlist.id),
        isNull(playlistTracks.removedAt),
        lt(playlistTracks.addedAt, cutoff)
      ),
    });

    for (const track of oldTracks) {
      const removed = await removeAndArchiveTrack(track, playlist, 'expired');
      if (removed) {
        count++;
        playlistIds.add(playlist.id);
      }
    }
  }

  return { count, playlistIds };
}

// ─── Delayed Track Removal (optimized) ──────────────────────────────────────

export async function checkAndRemoveDelayedTracksOptimized(): Promise<{
  count: number;
  playlistIds: Set<string>;
}> {
  const pendingWithPlaylist = await findDelayedTracks();
  let count = 0;
  const playlistIds = new Set<string>();

  for (const { track, playlist } of pendingWithPlaylist) {
    const delayMs = getRemovalDelayMs(playlist.removalDelay as RemovalDelay);
    const elapsed = Date.now() - track.completedAt!.getTime();
    if (elapsed >= delayMs) {
      const removed = await removeAndArchiveTrack(track, playlist);
      if (removed) {
        count++;
        playlistIds.add(track.playlistId);
      }
    }
  }

  return { count, playlistIds };
}

/**
 * Run the completion sweep using pre-loaded context.
 * Returns the number of tracks removed.
 */
export async function runCompletionSweep(ctx: ProcessingContext): Promise<number> {
  const completed = findCompletedTracks(ctx);
  return batchRemoveCompletedTracks(completed);
}
