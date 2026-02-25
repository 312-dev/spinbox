import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, getSession } from '@/lib/auth';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { db } from '@/db';
import {
  playlists,
  playlistMembers,
  trackListens,
  playlistTracks,
  circleMembers,
} from '@/db/schema';
import { eq, desc, and, isNull, sql, max } from 'drizzle-orm';
import {
  createPlaylist,
  uploadPlaylistImage,
  getPlaylistDetails,
  updatePlaylistDetails,
  getPlaylistItems,
  addItemsToPlaylist,
  followPlaylist,
} from '@/lib/spotify';
import { isCircleRateLimited } from '@/lib/spotify-budget';
import { handleSpotifyError } from '@/lib/spotify-errors';
import { generateId, generateInviteCode, getFirstName, formatPlaylistName } from '@/lib/utils';
import { logger } from '@/lib/logger';

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Fire-and-forget notification to circle members about a new playlist. */
function notifyCircleAboutNewSpinbox(
  circleId: string,
  userId: string,
  displayName: string,
  playlistName: string,
  playlistId: string
) {
  import('@/lib/notifications').then(({ notifyCircleMembers }) => {
    notifyCircleMembers(
      circleId,
      userId,
      {
        title: 'New playlist created',
        body: `${displayName} created "${playlistName}"`,
        url: `${process.env.NEXT_PUBLIC_APP_URL}/playlist/${playlistId}`,
      },
      'newSpinbox'
    );
  });
}

/** Insert playlist record + auto-enroll ALL circle members as playlist_members.
 *  Fire-and-forget: each non-owner member follows the Spotify playlist on their account.
 */
async function insertPlaylistAndEnrollCircle(
  playlistId: string,
  values: {
    name: string;
    description: string | null;
    spotifyPlaylistId: string;
    ownerId: string;
    circleId: string;
    inviteCode: string;
    imageUrl: string | null;
  }
) {
  await db.insert(playlists).values({ id: playlistId, ...values });

  // Enroll all current circle members (not just the owner)
  const allMembers = await db.query.circleMembers.findMany({
    where: eq(circleMembers.circleId, values.circleId),
    columns: { userId: true },
  });

  await db.insert(playlistMembers).values(
    allMembers.map((m) => ({
      id: generateId(),
      playlistId,
      userId: m.userId,
    }))
  );

  // Fire-and-forget: have non-owner members follow the Spotify playlist
  for (const m of allMembers) {
    if (m.userId === values.ownerId) continue;
    followPlaylist(m.userId, values.circleId, values.spotifyPlaylistId).catch(() => {});
  }
}

/** Fetch the full playlist record with relations after creation. */
async function fetchPlaylistWithRelations(playlistId: string) {
  return db.query.playlists.findFirst({
    where: eq(playlists.id, playlistId),
    with: { owner: true, members: { with: { user: true } } },
  });
}

/** Bulk-insert Spotify track items into the local DB for a playlist. */
async function bulkInsertTracks(
  sourceTracks: Awaited<ReturnType<typeof getPlaylistItems>>,
  playlistId: string,
  userId: string
) {
  if (sourceTracks.length === 0) return;
  await db.insert(playlistTracks).values(
    sourceTracks.map((item) => ({
      id: generateId(),
      playlistId,
      spotifyTrackUri: item.item.uri,
      spotifyTrackId: item.item.id,
      trackName: item.item.name,
      artistName: item.item.artists.map((a) => a.name).join(', '),
      albumName: item.item.album?.name || null,
      albumImageUrl: item.item.album?.images?.[0]?.url || null,
      durationMs: item.item.duration_ms || null,
      addedByUserId: userId,
    }))
  );
}

// ---------------------------------------------------------------------------
// Import helpers
// ---------------------------------------------------------------------------

/** Copy the cover image from a source Spotify playlist to a target playlist. */
async function copyPlaylistCoverImage(
  userId: string,
  circleId: string,
  targetSpotifyPlaylistId: string,
  sourceImageUrl: string
) {
  try {
    const imgRes = await fetch(sourceImageUrl);
    if (!imgRes.ok) return;
    const imgBuffer = await imgRes.arrayBuffer();
    const base64 = Buffer.from(imgBuffer).toString('base64');
    // Spotify accepts up to 256KB base64 JPEG
    if (base64.length <= 256 * 1024) {
      await uploadPlaylistImage(userId, circleId, targetSpotifyPlaylistId, base64);
    }
  } catch {
    // Non-critical — playlist will use Spotify's auto-generated mosaic
  }
}

/** Handle import-mode "update": make existing playlist collaborative + private. */
async function handleImportUpdate(
  userId: string,
  circleId: string,
  importSpotifyPlaylistId: string,
  sourceDetails: { name: string; description: string | null; imageUrl: string | null },
  name: string | undefined,
  description: string | undefined
) {
  await updatePlaylistDetails(userId, circleId, importSpotifyPlaylistId, {
    collaborative: true,
    public: false,
  });
  return {
    targetSpotifyPlaylistId: importSpotifyPlaylistId,
    playlistName: name || sourceDetails.name,
    playlistDescription: description ?? sourceDetails.description,
    playlistImageUrl: sourceDetails.imageUrl,
  };
}

/** Handle import-mode "duplicate": create new playlist + copy tracks + copy image. */
async function handleImportDuplicate(
  userId: string,
  circleId: string,
  sourceDetails: { name: string; description: string | null; imageUrl: string | null },
  sourceTracks: Awaited<ReturnType<typeof getPlaylistItems>>,
  name: string | undefined,
  description: string | undefined
) {
  const newName = name || sourceDetails.name;
  const spotifyPlaylist = await createPlaylist(
    userId,
    circleId,
    newName,
    description ?? sourceDetails.description ?? undefined
  );
  const targetSpotifyPlaylistId = spotifyPlaylist.id;

  // Copy tracks in batches of 100
  const uris = sourceTracks.map((item) => item.item.uri);
  for (let i = 0; i < uris.length; i += 100) {
    await addItemsToPlaylist(userId, circleId, targetSpotifyPlaylistId, uris.slice(i, i + 100));
  }

  // Copy cover image from source playlist
  if (sourceDetails.imageUrl) {
    await copyPlaylistCoverImage(userId, circleId, targetSpotifyPlaylistId, sourceDetails.imageUrl);
  }

  return {
    targetSpotifyPlaylistId,
    playlistName: newName,
    playlistDescription: description ?? sourceDetails.description,
    playlistImageUrl: sourceDetails.imageUrl,
  };
}

/** Import an existing Spotify playlist into Spinbox. */
async function handleImportPlaylist(
  userId: string,
  displayName: string,
  circleId: string,
  body: {
    name?: string;
    description?: string;
    importSpotifyPlaylistId: string;
    importMode?: string;
  }
): Promise<NextResponse> {
  const { importSpotifyPlaylistId, importMode, name, description } = body;

  if (!importMode || !['update', 'duplicate'].includes(importMode)) {
    return NextResponse.json(
      { error: 'importMode must be "update" or "duplicate"' },
      { status: 400 }
    );
  }

  // Check not already imported in ANY circle (prevents cross-circle Playlist linking)
  const alreadyImported = await db.query.playlists.findFirst({
    where: eq(playlists.spotifyPlaylistId, importSpotifyPlaylistId),
  });
  if (alreadyImported) {
    return NextResponse.json({ error: 'This playlist is already imported' }, { status: 409 });
  }

  // Fetch source playlist info and tracks
  const sourceDetails = await getPlaylistDetails(userId, circleId, importSpotifyPlaylistId);
  const sourceTracks = await getPlaylistItems(userId, circleId, importSpotifyPlaylistId);

  const importResult =
    importMode === 'update'
      ? await handleImportUpdate(
          userId,
          circleId,
          importSpotifyPlaylistId,
          sourceDetails,
          name,
          description
        )
      : await handleImportDuplicate(
          userId,
          circleId,
          sourceDetails,
          sourceTracks,
          name,
          description
        );

  // Create DB record + auto-join owner
  const playlistId = generateId();
  const inviteCode = generateInviteCode();
  await insertPlaylistAndEnrollCircle(playlistId, {
    name: importResult.playlistName,
    description: importResult.playlistDescription,
    spotifyPlaylistId: importResult.targetSpotifyPlaylistId,
    ownerId: userId,
    circleId,
    inviteCode,
    imageUrl: importResult.playlistImageUrl,
  });

  // Bulk insert tracks into DB
  await bulkInsertTracks(sourceTracks, playlistId, userId);

  const playlist = await fetchPlaylistWithRelations(playlistId);

  notifyCircleAboutNewSpinbox(circleId, userId, displayName, importResult.playlistName, playlistId);

  return NextResponse.json({ ...playlist, inviteCode });
}

// ---------------------------------------------------------------------------
// Create-new-playlist helper
// ---------------------------------------------------------------------------

/** Create a brand-new Spotify playlist for Spinbox. */
async function handleCreatePlaylist(
  userId: string,
  displayName: string,
  circleId: string,
  body: { name?: string; description?: string; imageBase64?: string }
): Promise<NextResponse> {
  const defaultName = body.name || formatPlaylistName([getFirstName(displayName)]);
  const playlistId = generateId();
  const inviteCode = generateInviteCode();

  // Create Spotify playlist
  const spotifyPlaylist = await createPlaylist(userId, circleId, defaultName, body.description);

  // Upload cover image if provided
  let imageUrl: string | null = null;
  if (body.imageBase64) {
    await uploadPlaylistImage(userId, circleId, spotifyPlaylist.id, body.imageBase64);
    const details = await getPlaylistDetails(userId, circleId, spotifyPlaylist.id);
    imageUrl = details.imageUrl;
  }

  await insertPlaylistAndEnrollCircle(playlistId, {
    name: defaultName,
    description: body.description || null,
    spotifyPlaylistId: spotifyPlaylist.id,
    ownerId: userId,
    circleId,
    inviteCode,
    imageUrl,
  });

  const playlist = await fetchPlaylistWithRelations(playlistId);

  notifyCircleAboutNewSpinbox(circleId, userId, displayName, defaultName, playlistId);

  return NextResponse.json({
    ...playlist,
    inviteCode,
    spotifyUrl: spotifyPlaylist.external_urls.spotify,
  });
}

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------

// GET /api/playlists — list user's playlists
export async function GET() {
  const user = await requireAuth();

  const [memberships, userListens, trackAggregates] = await Promise.all([
    db.query.playlistMembers.findMany({
      where: eq(playlistMembers.userId, user.id),
      with: {
        playlist: {
          with: {
            owner: true,
            members: { with: { user: true } },
          },
        },
      },
      orderBy: desc(playlistMembers.joinedAt),
    }),
    db.query.trackListens.findMany({
      where: eq(trackListens.userId, user.id),
    }),
    // Single aggregation query: compute activeTrackCount and lastTrackDate per playlist
    db
      .select({
        playlistId: playlistTracks.playlistId,
        activeTrackCount: sql<number>`count(*)`.as('active_track_count'),
        lastTrackDate: max(playlistTracks.addedAt).as('last_track_date'),
      })
      .from(playlistTracks)
      .where(isNull(playlistTracks.removedAt))
      .groupBy(playlistTracks.playlistId),
  ]);

  // Build lookup maps for efficient access
  const trackStatsMap = new Map(
    trackAggregates.map((row) => [
      row.playlistId,
      {
        activeTrackCount: Number(row.activeTrackCount),
        lastTrackDate: row.lastTrackDate ? new Date(row.lastTrackDate) : null,
      },
    ])
  );

  const listenedSet = new Set(userListens.map((l) => `${l.playlistId}:${l.spotifyTrackId}`));

  // Compute unplayedCount per playlist: we need the active track details for this.
  // Fetch active tracks for all user playlists in a single query.
  const userPlaylistIds = memberships.map((m) => m.playlistId);
  const allActiveTracks =
    userPlaylistIds.length > 0
      ? await db.query.playlistTracks.findMany({
          where: and(
            sql`${playlistTracks.playlistId} IN ${userPlaylistIds}`,
            isNull(playlistTracks.removedAt)
          ),
        })
      : [];

  // Group active tracks by playlist for unplayed count calculation
  const activeTracksByPlaylist = new Map<string, typeof allActiveTracks>();
  for (const track of allActiveTracks) {
    const existing = activeTracksByPlaylist.get(track.playlistId) ?? [];
    existing.push(track);
    activeTracksByPlaylist.set(track.playlistId, existing);
  }

  const result = memberships.map((m) => {
    const stats = trackStatsMap.get(m.playlist.id);
    const activeTrackCount = stats?.activeTrackCount ?? 0;
    const lastTrackDate = stats?.lastTrackDate ?? null;

    const playlistActiveTracks = activeTracksByPlaylist.get(m.playlist.id) ?? [];
    const unplayedCount = playlistActiveTracks.filter(
      (t) => t.addedByUserId !== user.id && !listenedSet.has(`${m.playlist.id}:${t.spotifyTrackId}`)
    ).length;

    const lastUpdatedAt = (lastTrackDate ?? m.playlist.createdAt).toISOString();

    return {
      ...m.playlist,
      creatorName: m.playlist.owner?.displayName ?? null,
      memberCount: m.playlist.members.length,
      activeTrackCount,
      unplayedCount,
      lastUpdatedAt,
      members: m.playlist.members.map((mem) => ({
        id: mem.user.id,
        displayName: mem.user.displayName,
        avatarUrl: mem.user.avatarUrl,
      })),
    };
  });

  return NextResponse.json(result);
}

// POST /api/playlists — create a new playlist
export async function POST(request: NextRequest) {
  const user = await requireAuth();

  const limited = checkRateLimit(`mutation:${user.id}`, RATE_LIMITS.mutation);
  if (limited) return limited;

  const session = await getSession();
  const circleId = session.activeCircleId;
  if (!circleId) {
    return NextResponse.json({ error: 'No active circle selected' }, { status: 400 });
  }

  // Verify user is actually a member of the active circle
  const circleMembership = await db.query.circleMembers.findFirst({
    where: and(eq(circleMembers.circleId, circleId), eq(circleMembers.userId, user.id)),
  });
  if (!circleMembership) {
    return NextResponse.json({ error: 'Not a member of this circle' }, { status: 403 });
  }

  // Creating/importing a playlist always requires Spotify — fail fast if rate-limited
  if (isCircleRateLimited(circleId)) {
    return NextResponse.json(
      { error: 'Spotify rate-limited — please try again later', rateLimited: true },
      { status: 429 }
    );
  }

  const body = await request.json();

  try {
    if (body.importSpotifyPlaylistId) {
      return await handleImportPlaylist(user.id, user.displayName, circleId, body);
    }
    return await handleCreatePlaylist(user.id, user.displayName, circleId, body);
  } catch (err) {
    const errorResponse = handleSpotifyError(err);
    if (errorResponse) return errorResponse;

    logger.error({ error: err }, 'Failed to create/import playlist');
    const errObj = err as Record<string, unknown>;
    const message = err instanceof Error ? err.message : 'Unknown error';
    const detail = errObj?.cause ?? errObj?.detail ?? errObj?.code ?? null;
    return NextResponse.json({ error: message, detail }, { status: 500 });
  }
}
