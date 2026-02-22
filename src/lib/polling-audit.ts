/**
 * Playlist audit and liked-playlist sync for the polling system.
 *
 * Handles: detecting externally-added tracks, enforcing per-user limits,
 * adopting valid external adds, syncing liked playlists, and library-save
 * auto-like detection.
 */

import { db } from '@/db';
import { playlists, playlistMembers, playlistTracks, trackReactions, users } from '@/db/schema';
import { eq, and, isNull, isNotNull } from 'drizzle-orm';
import {
  getPlaylistItems,
  removeItemsFromPlaylist,
  addItemsToPlaylist,
  checkSavedTracks,
  TokenInvalidError,
} from './spotify';
import { generateId } from './utils';
import { logger } from '@/lib/logger';
import { isCircleRateLimited, isCircleOverBudget } from '@/lib/spotify-budget';
import { isPlaylistMemberDb, setAutoReaction } from '@/lib/polling-tracks';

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
      logger.error({ error, playlistId }, '[Swapify] Audit error for playlist');
    }
  }

  return counters;
}

/**
 * Audit a single playlist for externally-added tracks.
 *
 * Refactored: external item classification extracted into helpers
 * to reduce cognitive complexity.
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
  let adopted = 0;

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
    } else if (result === 'adopted') {
      adopted++;
    }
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
      logger.error({ error }, '[Swapify] Failed to remove unauthorized/over-limit tracks');
    }
  }

  // Auto-sort playlist tracks when new tracks were adopted (fire-and-forget)
  if (adopted > 0) {
    import('./playlist-sort').then(({ sortPlaylistTracks }) => {
      sortPlaylistTracks(playlistId).catch(() => {});
    });
  }
}

/**
 * Classify a single external Spotify item.
 * Returns 'remove' if the item should be removed, 'adopted' if adopted into DB, or 'skip' if no action.
 */
async function classifyExternalItem(
  spotifyItem: Awaited<ReturnType<typeof getPlaylistItems>>[number],
  playlistId: string,
  playlist: typeof playlists.$inferSelect,
  localTracks: Array<typeof playlistTracks.$inferSelect>,
  counters: { unauthorizedRemoved: number; overLimitRemoved: number }
): Promise<'remove' | 'adopted' | 'skip'> {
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

  // Valid member, under limit — adopt the external add into our DB
  return await adoptExternalTrack(playlistId, spotifyItem, appUser.id);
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

/** Adopt an externally-added track into the local DB. */
async function adoptExternalTrack(
  playlistId: string,
  spotifyItem: Awaited<ReturnType<typeof getPlaylistItems>>[number],
  userId: string
): Promise<'adopted' | 'skip'> {
  try {
    await db.insert(playlistTracks).values({
      id: generateId(),
      playlistId,
      spotifyTrackUri: spotifyItem.item.uri,
      spotifyTrackId: spotifyItem.item.id,
      trackName: spotifyItem.item.name,
      artistName: spotifyItem.item.artists.map((a) => a.name).join(', '),
      albumName: spotifyItem.item.album?.name || null,
      albumImageUrl: spotifyItem.item.album?.images?.[0]?.url || null,
      durationMs: spotifyItem.item.duration_ms || null,
      addedByUserId: userId,
    });
    return 'adopted';
  } catch {
    // Unique constraint violation — already tracked
    return 'skip';
  }
}

// ─── Liked Playlist Sync ─────────────────────────────────────────────────

/** Clear all liked-playlist sync columns when the destination no longer exists. */
async function clearDeletedLikedPlaylist(playlistId: string, userId: string): Promise<void> {
  const membership = await db.query.playlistMembers.findFirst({
    where: and(eq(playlistMembers.playlistId, playlistId), eq(playlistMembers.userId, userId)),
  });
  if (membership) {
    await db
      .update(playlistMembers)
      .set({ likedPlaylistId: null, likedSyncMode: null, likedPlaylistName: null })
      .where(eq(playlistMembers.id, membership.id));
  }
}

/** Batch-add and batch-remove URIs on a Spotify playlist (100 at a time). */
async function applyPlaylistDiff(
  userId: string,
  circleId: string,
  spotifyPlaylistId: string,
  toAdd: string[],
  toRemove: string[]
): Promise<void> {
  for (let i = 0; i < toAdd.length; i += 100) {
    await addItemsToPlaylist(userId, circleId, spotifyPlaylistId, toAdd.slice(i, i + 100));
  }
  for (let i = 0; i < toRemove.length; i += 100) {
    await removeItemsFromPlaylist(userId, circleId, spotifyPlaylistId, toRemove.slice(i, i + 100));
  }
}

export async function syncLikedPlaylist(
  userId: string,
  circleId: string,
  playlistId: string,
  likedPlaylistId: string,
  mode: 'created' | 'funnel' = 'created'
): Promise<boolean> {
  // Get user's liked reactions
  const likedReactions = await db.query.trackReactions.findMany({
    where: and(
      eq(trackReactions.playlistId, playlistId),
      eq(trackReactions.userId, userId),
      eq(trackReactions.reaction, 'thumbs_up')
    ),
  });

  const likedTrackIds = new Set(likedReactions.map((r) => r.spotifyTrackId));

  // Get track URIs for liked tracks
  const allTracks = await db.query.playlistTracks.findMany({
    where: eq(playlistTracks.playlistId, playlistId),
  });
  const desiredUris = new Set<string>();
  for (const t of allTracks) {
    if (likedTrackIds.has(t.spotifyTrackId)) {
      desiredUris.add(t.spotifyTrackUri);
    }
  }

  // Get current Spotify playlist contents
  let spotifyItems: Awaited<ReturnType<typeof getPlaylistItems>>;
  try {
    spotifyItems = await getPlaylistItems(userId, circleId, likedPlaylistId);
  } catch (error) {
    if (String(error).includes('404') || String(error).includes('Not Found')) {
      await clearDeletedLikedPlaylist(playlistId, userId);
      return false;
    }
    throw error;
  }

  const spotifyUris = new Set(spotifyItems.map((item) => item.item.uri));

  // Diff — funnel mode is additive only (never remove tracks from the destination)
  const toAdd = [...desiredUris].filter((uri) => !spotifyUris.has(uri));
  const toRemove =
    mode === 'created' ? [...spotifyUris].filter((uri) => !desiredUris.has(uri)) : [];

  await applyPlaylistDiff(userId, circleId, likedPlaylistId, toAdd, toRemove);

  return true;
}

export async function syncAllLikedPlaylists(): Promise<void> {
  const membersWithLiked = await db.query.playlistMembers.findMany({
    where: isNotNull(playlistMembers.likedPlaylistId),
  });

  for (const member of membersWithLiked) {
    const playlist = await db.query.playlists.findFirst({
      where: eq(playlists.id, member.playlistId),
    });
    if (!playlist) continue;

    if (isCircleRateLimited(playlist.circleId) || isCircleOverBudget(playlist.circleId)) break;

    try {
      const syncMode = (member.likedSyncMode as 'created' | 'funnel') ?? 'created';
      await syncLikedPlaylist(
        member.userId,
        playlist.circleId,
        member.playlistId,
        member.likedPlaylistId!,
        syncMode
      );
    } catch (error) {
      if (error instanceof TokenInvalidError) {
        logger.warn(`[Swapify] Token invalid for user ${member.userId} during liked sync`);
        continue;
      }
      logger.error({ error, userId: member.userId }, '[Swapify] Liked sync error for member');
    }
  }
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
