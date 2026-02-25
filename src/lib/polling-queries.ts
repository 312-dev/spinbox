/**
 * Batched queries for the polling system.
 *
 * Replaces N+1 query patterns in polling.ts with bulk lookups
 * and a single-query completion sweep. All data needed during
 * a poll cycle is pre-loaded into a ProcessingContext object
 * that provides O(1) lookups.
 */

import { db } from '@/db';
import {
  playlists,
  playlistMembers,
  playlistTracks,
  trackListens,
  trackReactions,
  users,
  circles,
  circleMembers,
} from '@/db/schema';
import { eq, and, isNull, isNotNull, inArray, ne } from 'drizzle-orm';

// ─── Types ───────────────────────────────────────────────────────────────────

type PlaylistRow = typeof playlists.$inferSelect;
type PlaylistMemberRow = typeof playlistMembers.$inferSelect;
type PlaylistTrackRow = typeof playlistTracks.$inferSelect;
type TrackListenRow = typeof trackListens.$inferSelect;
type TrackReactionRow = typeof trackReactions.$inferSelect;
type UserRow = typeof users.$inferSelect;

export interface CompletedTrackInfo {
  track: PlaylistTrackRow;
  playlist: PlaylistRow;
}

export interface ProcessingContext {
  /** Active playlist tracks indexed by spotifyTrackId (one track ID can appear in multiple playlists) */
  tracksBySpotifyId: Map<string, PlaylistTrackRow[]>;
  /** All playlist tracks (active + archived) indexed by spotifyTrackId */
  allTracksBySpotifyId: Map<string, PlaylistTrackRow[]>;
  /** Set of `playlistId:userId` for O(1) membership checks */
  membershipSet: Set<string>;
  /** Map of `playlistId:trackId:userId` → listen record */
  listenMap: Map<string, TrackListenRow>;
  /** Map of `playlistId:trackId:userId` → reaction record */
  reactionMap: Map<string, TrackReactionRow>;
  /** Map of playlistId → playlist record */
  playlistMap: Map<string, PlaylistRow>;
  /** Map of userId → user record */
  userMap: Map<string, UserRow>;
  /** All playlist members grouped by playlistId */
  membersByPlaylist: Map<string, PlaylistMemberRow[]>;
  /** Helper: check if a user is a member of a playlist */
  isPlaylistMember: (playlistId: string, userId: string) => boolean;
  /** Helper: find a listen record */
  findListen: (playlistId: string, trackId: string, userId: string) => TrackListenRow | undefined;
  /** Helper: find a reaction record */
  findReaction: (
    playlistId: string,
    trackId: string,
    userId: string
  ) => TrackReactionRow | undefined;
  /** Helper: get a playlist by ID */
  getPlaylist: (playlistId: string) => PlaylistRow | undefined;
  /** Helper: get a user by ID */
  getUser: (userId: string) => UserRow | undefined;
  /** Helper: get members of a playlist (excluding a specific user) */
  getOtherMembers: (playlistId: string, excludeUserId: string) => PlaylistMemberRow[];
}

// ─── Bulk Pre-loader ─────────────────────────────────────────────────────────

/**
 * Pre-load all data needed for a poll cycle into memory.
 * Runs 7 bulk queries at cycle start (once, not per-user/per-track).
 *
 * At 100 circles × 5 users × 50 active tracks = ~25,000 rows total,
 * which comfortably fits in memory (~50-100MB).
 */
export async function preloadProcessingData(): Promise<ProcessingContext> {
  // Run independent queries in parallel
  const [
    activeTracksResult,
    allTracksResult,
    allMemberships,
    allListens,
    allReactions,
    allPlaylists,
    allUsers,
  ] = await Promise.all([
    // 1. All active playlist tracks
    db.query.playlistTracks.findMany({
      where: isNull(playlistTracks.removedAt),
    }),
    // 2. All playlist tracks (including archived, for recently-played matching)
    db.query.playlistTracks.findMany({}),
    // 3. All playlist memberships
    db.query.playlistMembers.findMany({}),
    // 4. All track listens
    db.query.trackListens.findMany({}),
    // 5. All track reactions
    db.query.trackReactions.findMany({}),
    // 6. All playlists
    db.query.playlists.findMany({}),
    // 7. All users
    db.query.users.findMany({}),
  ]);

  // Index active tracks by spotifyTrackId
  const tracksBySpotifyId = new Map<string, PlaylistTrackRow[]>();
  for (const track of activeTracksResult) {
    const list = tracksBySpotifyId.get(track.spotifyTrackId) ?? [];
    list.push(track);
    tracksBySpotifyId.set(track.spotifyTrackId, list);
  }

  // Index ALL tracks by spotifyTrackId (for recently-played matching against archived tracks)
  const allTracksBySpotifyId = new Map<string, PlaylistTrackRow[]>();
  for (const track of allTracksResult) {
    const list = allTracksBySpotifyId.get(track.spotifyTrackId) ?? [];
    list.push(track);
    allTracksBySpotifyId.set(track.spotifyTrackId, list);
  }

  // Membership set for O(1) lookups
  const membershipSet = new Set(allMemberships.map((m) => `${m.playlistId}:${m.userId}`));

  // Listen map
  const listenMap = new Map(
    allListens.map((l) => [`${l.playlistId}:${l.spotifyTrackId}:${l.userId}`, l])
  );

  // Reaction map
  const reactionMap = new Map(
    allReactions.map((r) => [`${r.playlistId}:${r.spotifyTrackId}:${r.userId}`, r])
  );

  // Playlist map
  const playlistMap = new Map(allPlaylists.map((p) => [p.id, p]));

  // User map
  const userMap = new Map(allUsers.map((u) => [u.id, u]));

  // Members by playlist
  const membersByPlaylist = new Map<string, PlaylistMemberRow[]>();
  for (const m of allMemberships) {
    const list = membersByPlaylist.get(m.playlistId) ?? [];
    list.push(m);
    membersByPlaylist.set(m.playlistId, list);
  }

  return {
    tracksBySpotifyId,
    allTracksBySpotifyId,
    membershipSet,
    listenMap,
    reactionMap,
    playlistMap,
    userMap,
    membersByPlaylist,
    isPlaylistMember: (playlistId, userId) => membershipSet.has(`${playlistId}:${userId}`),
    findListen: (playlistId, trackId, userId) =>
      listenMap.get(`${playlistId}:${trackId}:${userId}`),
    findReaction: (playlistId, trackId, userId) =>
      reactionMap.get(`${playlistId}:${trackId}:${userId}`),
    getPlaylist: (playlistId) => playlistMap.get(playlistId),
    getUser: (userId) => userMap.get(userId),
    getOtherMembers: (playlistId, excludeUserId) =>
      (membersByPlaylist.get(playlistId) ?? []).filter((m) => m.userId !== excludeUserId),
  };
}

// ─── Engagement helpers ─────────────────────────────────────────────────────

/** Check if a single member has engaged with a track (full listen or any reaction). */
function hasMemberEngaged(
  ctx: ProcessingContext,
  playlistId: string,
  spotifyTrackId: string,
  userId: string
): boolean {
  const listen = ctx.findListen(playlistId, spotifyTrackId, userId);
  if (listen && !listen.wasSkipped) return true;
  const reaction = ctx.findReaction(playlistId, spotifyTrackId, userId);
  return !!reaction;
}

// ─── Batched Completion Sweep ────────────────────────────────────────────────

/**
 * Find all active tracks where every non-adder member has engaged
 * (full listen or any reaction). Uses the pre-loaded ProcessingContext
 * instead of individual queries per track.
 *
 * This replaces the O(activeTracks * 4) query pattern of
 * checkAndRemoveAllCompletedTracks + checkAndRemoveIfComplete
 * with O(1) lookups against pre-loaded data.
 */
export function findCompletedTracks(ctx: ProcessingContext): CompletedTrackInfo[] {
  const completed: CompletedTrackInfo[] = [];

  for (const [, tracks] of ctx.tracksBySpotifyId) {
    for (const track of tracks) {
      const result = checkTrackCompletion(track, ctx);
      if (result) completed.push(result);
    }
  }

  return completed;
}

/** Check if a single track qualifies as completed; returns info or null. */
function checkTrackCompletion(
  track: PlaylistTrackRow,
  ctx: ProcessingContext
): CompletedTrackInfo | null {
  if (track.completedAt) return null;
  if (track.pendingTrackId !== null) return null;

  const playlist = ctx.getPlaylist(track.playlistId);
  if (!playlist) return null;

  const otherMembers = ctx.getOtherMembers(track.playlistId, track.addedByUserId);
  if (otherMembers.length === 0) return null;

  const allEngaged = otherMembers.every((m) =>
    hasMemberEngaged(ctx, track.playlistId, track.spotifyTrackId, m.userId)
  );

  return allEngaged ? { track, playlist } : null;
}

/**
 * Check if a single track is complete, using the ProcessingContext.
 * Used for inline completion checks after recording a listen.
 */
export function isTrackComplete(track: PlaylistTrackRow, ctx: ProcessingContext): boolean {
  const otherMembers = ctx.getOtherMembers(track.playlistId, track.addedByUserId);
  if (otherMembers.length === 0) return false;

  return otherMembers.every((m) =>
    hasMemberEngaged(ctx, track.playlistId, track.spotifyTrackId, m.userId)
  );
}

// ─── Batched Delayed Track Removal Query ─────────────────────────────────────

/**
 * Find all tracks pending delayed removal (completedAt set, removedAt null)
 * with their playlist data, using a single JOIN query.
 */
export async function findDelayedTracks(): Promise<
  Array<{ track: PlaylistTrackRow; playlist: PlaylistRow }>
> {
  const result = await db
    .select({
      track: playlistTracks,
      playlist: playlists,
    })
    .from(playlistTracks)
    .innerJoin(playlists, eq(playlists.id, playlistTracks.playlistId))
    .where(and(isNull(playlistTracks.removedAt), isNotNull(playlistTracks.completedAt)));

  return result;
}

// ─── Active Circle Query ─────────────────────────────────────────────────────

/**
 * Get all circles that have playlists with active tracks and healthy members.
 * Returns distinct circleIds.
 */
export async function getActiveCircleIds(): Promise<string[]> {
  const result = await db
    .selectDistinct({ circleId: playlists.circleId })
    .from(playlists)
    .innerJoin(playlistTracks, eq(playlistTracks.playlistId, playlists.id))
    .innerJoin(circles, eq(circles.id, playlists.circleId))
    .where(and(isNull(playlistTracks.removedAt), eq(circles.appStatus, 'active')));

  return result.map((r) => r.circleId);
}

/**
 * Get all (userId, circleId) pairs for users in playlists with active tracks,
 * grouped by circleId. Only includes healthy circle memberships.
 */
export async function getActivePairsByCircle(): Promise<
  Map<string, Array<{ userId: string; circleId: string }>>
> {
  const activeTrackPlaylistIds = await db
    .selectDistinct({ playlistId: playlistTracks.playlistId })
    .from(playlistTracks)
    .where(isNull(playlistTracks.removedAt));

  if (activeTrackPlaylistIds.length === 0) return new Map();

  const playlistIds = activeTrackPlaylistIds.map((r) => r.playlistId);

  const activePairs = await db
    .selectDistinct({
      userId: playlistMembers.userId,
      circleId: playlists.circleId,
    })
    .from(playlistMembers)
    .innerJoin(playlists, eq(playlistMembers.playlistId, playlists.id))
    .innerJoin(circles, eq(playlists.circleId, circles.id))
    .innerJoin(
      circleMembers,
      and(
        eq(circleMembers.userId, playlistMembers.userId),
        eq(circleMembers.circleId, playlists.circleId)
      )
    )
    .where(
      and(
        inArray(playlistMembers.playlistId, playlistIds),
        eq(circles.appStatus, 'active'),
        eq(circleMembers.tokenStatus, 'healthy'),
        ne(circleMembers.refreshToken, '')
      )
    );

  // Group by circleId
  const byCircle = new Map<string, Array<{ userId: string; circleId: string }>>();
  for (const pair of activePairs) {
    const list = byCircle.get(pair.circleId) ?? [];
    list.push(pair);
    byCircle.set(pair.circleId, list);
  }

  return byCircle;
}
