/**
 * Playlist audit and library-save auto-like for the polling system.
 *
 * Handles: detecting externally-added tracks, enforcing per-user limits,
 * routing valid external adds through the Spinbox voting flow, and
 * library-save auto-like detection.
 */

import { db } from '@/db';
import { playlists, playlistMembers, playlistTracks, trackReactions, users } from '@/db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import {
  getPlaylistItems,
  removeItemsFromPlaylist,
  checkSavedTracks,
  TokenInvalidError,
} from './spotify';
import { logger } from '@/lib/logger';
import { isCircleRateLimited, isCircleOverBudget } from '@/lib/spotify-budget';
import { isPlaylistMemberDb, setAutoReaction } from '@/lib/polling-tracks';
import { submitPendingTrack } from '@/lib/pending-tracks';

// ─── Playlist Audit (external add enforcement) ─────────────────────────

export async function runPlaylistAudit(): Promise<{
  unauthorizedRemoved: number;
  overLimitRemoved: number;
}> {
  const counters = { unauthorizedRemoved: 0, overLimitRemoved: 0 };

  const activeTrackPlaylistIds = await db
    .selectDistinct({ playlistId: playlistTracks.playlistId })
    .from(playlistTracks)
    .where(isNull(playlistTracks.removedAt));

  for (const { playlistId } of activeTrackPlaylistIds) {
    const playlist = await db.query.playlists.findFirst({
      where: eq(playlists.id, playlistId),
    });
    if (!playlist) continue;
    if (isCircleRateLimited(playlist.circleId) || isCircleOverBudget(playlist.circleId)) continue;

    try {
      await auditPlaylist(playlistId, counters);
    } catch (error) {
      logger.error({ error, playlistId }, '[Spinbox] Audit error for playlist');
    }
  }

  return counters;
}

/**
 * Audit a single playlist for externally-added tracks.
 * Valid external adds are routed through the Spinbox voting flow.
 */
async function auditPlaylist(
  playlistId: string,
  counters: { unauthorizedRemoved: number; overLimitRemoved: number }
): Promise<void> {
  const playlist = await db.query.playlists.findFirst({
    where: eq(playlists.id, playlistId),
  });
  if (!playlist) return;

  const spotifyItems = await getPlaylistItems(
    playlist.ownerId,
    playlist.circleId,
    playlist.spotifyPlaylistId
  );

  const localTracks = await db.query.playlistTracks.findMany({
    where: and(eq(playlistTracks.playlistId, playlistId), isNull(playlistTracks.removedAt)),
  });
  const localTrackUris = new Set(localTracks.map((t) => t.spotifyTrackUri));

  const externalItems = spotifyItems.filter((item) => !localTrackUris.has(item.item.uri));
  if (externalItems.length === 0) return;

  const urisToRemove: string[] = [];

  for (const spotifyItem of externalItems) {
    const result = await classifyExternalItem(
      spotifyItem,
      playlistId,
      playlist,
      localTracks,
      counters
    );

    if (result === 'remove') {
      urisToRemove.push(spotifyItem.item.uri);
    }
    // 'skip' — submitPendingTrack handled Spotify removal internally
  }

  if (urisToRemove.length > 0) {
    try {
      await removeItemsFromPlaylist(
        playlist.ownerId,
        playlist.circleId,
        playlist.spotifyPlaylistId,
        urisToRemove
      );
    } catch (error) {
      logger.error({ error }, '[Spinbox] Failed to remove unauthorized/over-limit tracks');
    }
  }
}

/**
 * Classify a single external Spotify item.
 * Returns 'remove' if the item should be removed, 'skip' if handled or no action needed.
 */
async function classifyExternalItem(
  spotifyItem: Awaited<ReturnType<typeof getPlaylistItems>>[number],
  playlistId: string,
  playlist: typeof playlists.$inferSelect,
  localTracks: Array<typeof playlistTracks.$inferSelect>,
  counters: { unauthorizedRemoved: number; overLimitRemoved: number }
): Promise<'remove' | 'skip'> {
  const appUser = await db.query.users.findFirst({
    where: eq(users.spotifyId, spotifyItem.added_by.id),
  });

  // Non-registered user — remove silently
  if (!appUser) {
    counters.unauthorizedRemoved++;
    return 'remove';
  }

  // Not a member of this playlist — remove silently
  const memberOfPlaylist = await isPlaylistMemberDb(playlistId, appUser.id);
  if (!memberOfPlaylist) {
    counters.unauthorizedRemoved++;
    return 'remove';
  }

  // Check per-user track limit
  if (isOverUserTrackLimit(playlist, localTracks, appUser.id)) {
    counters.overLimitRemoved++;
    notifyTrackLimitExceeded(appUser.id, spotifyItem, playlist, playlistId);
    return 'remove';
  }

  // Valid member, under limit — route through Spinbox voting flow
  const result = await submitPendingTrack(
    playlistId,
    playlist.circleId,
    appUser.id,
    {
      spotifyTrackUri: spotifyItem.item.uri,
      spotifyTrackId: spotifyItem.item.id,
      trackName: spotifyItem.item.name,
      artistName: spotifyItem.item.artists.map((a) => a.name).join(', '),
      albumName: spotifyItem.item.album?.name || null,
      albumImageUrl: spotifyItem.item.album?.images?.[0]?.url || null,
      durationMs: spotifyItem.item.duration_ms || null,
    },
    playlist.spotifyPlaylistId,
    playlist.ownerId
  );

  if ('pendingTrackId' in result) {
    // submitPendingTrack removes the track from Spotify internally
    return 'skip';
  }
  // Validation failed (duplicate pending, previously rejected) — remove from Spotify
  return 'remove';
}

/** Check whether the user has reached the per-user active track limit. */
function isOverUserTrackLimit(
  playlist: typeof playlists.$inferSelect,
  localTracks: Array<typeof playlistTracks.$inferSelect>,
  userId: string
): boolean {
  if (playlist.maxTracksPerUser === null) return false;
  const activeCount = localTracks.filter((t) => t.addedByUserId === userId).length;
  return activeCount >= playlist.maxTracksPerUser;
}

/** Send notification when a track is removed due to per-user limit. */
function notifyTrackLimitExceeded(
  userId: string,
  spotifyItem: Awaited<ReturnType<typeof getPlaylistItems>>[number],
  playlist: typeof playlists.$inferSelect,
  playlistId: string
): void {
  import('@/lib/notifications').then(({ notify }) => {
    notify(
      userId,
      {
        title: 'Track removed',
        body: `Your track "${spotifyItem.item.name}" by ${spotifyItem.item.artists.map((a) => a.name).join(', ')} was removed from "${playlist.name}" because you've reached the limit of ${playlist.maxTracksPerUser} active track${playlist.maxTracksPerUser === 1 ? '' : 's'} per member.`,
        url: `${process.env.NEXT_PUBLIC_APP_URL}/playlist/${playlistId}`,
      },
      'trackRemoved'
    );
  });
}

// ─── Library Save Detection (auto-like) ─────────────────────────────────

/**
 * For each active playlist track, check if non-adder members have saved
 * it to their Spotify library. If so, auto-like it.
 * Batches up to 50 track IDs per Spotify API call.
 */
export async function checkSavedTracksForAutoLike(): Promise<void> {
  const activeTracks = await db.query.playlistTracks.findMany({
    where: isNull(playlistTracks.removedAt),
  });

  if (activeTracks.length === 0) return;

  // Group tracks by playlist
  const tracksByPlaylist = new Map<string, (typeof activeTracks)[number][]>();
  for (const track of activeTracks) {
    const list = tracksByPlaylist.get(track.playlistId) ?? [];
    list.push(track);
    tracksByPlaylist.set(track.playlistId, list);
  }

  // Get all existing thumbs_up reactions so we can skip tracks already liked
  const existingUpReactions = await db.query.trackReactions.findMany({
    where: eq(trackReactions.reaction, 'thumbs_up'),
  });
  const upReactionKeys = new Set(
    existingUpReactions.map((r) => `${r.playlistId}:${r.spotifyTrackId}:${r.userId}`)
  );

  for (const [playlistId, tracks] of tracksByPlaylist) {
    const playlist = await db.query.playlists.findFirst({
      where: eq(playlists.id, playlistId),
    });
    if (!playlist) continue;

    if (isCircleRateLimited(playlist.circleId) || isCircleOverBudget(playlist.circleId)) continue;

    // Skip playlists where the host has disabled auto-reactions
    if (!playlist.autoReactionsEnabled) continue;

    const members = await db.query.playlistMembers.findMany({
      where: eq(playlistMembers.playlistId, playlistId),
    });

    for (const member of members) {
      if (isCircleRateLimited(playlist.circleId) || isCircleOverBudget(playlist.circleId)) break;
      await checkMemberSavedTracks(
        playlistId,
        playlist.circleId,
        tracks,
        member.userId,
        upReactionKeys
      );
    }
  }
}

/** Check whether a single member has saved any of the given playlist tracks to their library. */
async function checkMemberSavedTracks(
  playlistId: string,
  circleId: string,
  tracks: (typeof playlistTracks.$inferSelect)[],
  userId: string,
  upReactionKeys: Set<string>
): Promise<void> {
  const uncheckedTracks = tracks.filter(
    (t) =>
      t.addedByUserId !== userId &&
      !upReactionKeys.has(`${playlistId}:${t.spotifyTrackId}:${userId}`)
  );

  if (uncheckedTracks.length === 0) return;

  // Batch check in groups of 50 (Spotify API limit)
  for (let i = 0; i < uncheckedTracks.length; i += 50) {
    if (isCircleRateLimited(circleId)) break;

    const batch = uncheckedTracks.slice(i, i + 50);
    try {
      const savedFlags = await checkSavedTracks(
        userId,
        circleId,
        batch.map((t) => t.spotifyTrackId)
      );
      for (let j = 0; j < batch.length; j++) {
        const track = batch[j];
        if (savedFlags[j] && track) {
          await setAutoReaction(playlistId, track.spotifyTrackId, userId, 'thumbs_up');
        }
      }
    } catch (error) {
      if (error instanceof TokenInvalidError) return;
      // Rate limited or other transient error — skip batch
    }
  }
}
