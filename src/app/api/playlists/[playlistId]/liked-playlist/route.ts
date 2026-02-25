import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { db } from '@/db';
import { playlists, playlistMembers, playlistTracks, trackReactions } from '@/db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { createPlaylist, addItemsToPlaylist, getPlaylistDetails } from '@/lib/spotify';
import { handleSpotifyError } from '@/lib/spotify-errors';

/** Verify that the user is a playlist member; returns membership or an error response. */
async function requireMembership(playlistId: string, userId: string) {
  const membership = await db.query.playlistMembers.findFirst({
    where: and(eq(playlistMembers.playlistId, playlistId), eq(playlistMembers.userId, userId)),
  });
  if (!membership) {
    return { error: NextResponse.json({ error: 'Not a member' }, { status: 403 }) } as const;
  }
  return { membership } as const;
}

/** If the user already has a liked playlist that still exists on Spotify, return it. */
async function checkExistingLikedPlaylist(
  membership: typeof playlistMembers.$inferSelect,
  userId: string,
  circleId: string
): Promise<NextResponse | null> {
  if (!membership.likedPlaylistId) return null;

  try {
    await getPlaylistDetails(userId, circleId, membership.likedPlaylistId);
    return NextResponse.json({
      spotifyPlaylistId: membership.likedPlaylistId,
      spotifyPlaylistUrl: `https://open.spotify.com/playlist/${membership.likedPlaylistId}`,
      mode: membership.likedSyncMode ?? 'created',
      playlistName: membership.likedPlaylistName,
    });
  } catch {
    // Playlist was deleted on Spotify — clear and let caller recreate
    await db
      .update(playlistMembers)
      .set({ likedPlaylistId: null, likedSyncMode: null, likedPlaylistName: null })
      .where(eq(playlistMembers.id, membership.id));
    return null;
  }
}

/** Collect unique Spotify URIs for tracks the user has liked in this playlist. */
async function getLikedTrackUris(playlistId: string, userId: string): Promise<string[]> {
  const likedReactions = await db.query.trackReactions.findMany({
    where: and(
      eq(trackReactions.playlistId, playlistId),
      eq(trackReactions.userId, userId),
      eq(trackReactions.reaction, 'thumbs_up')
    ),
  });
  if (likedReactions.length === 0) return [];

  const likedTrackIds = new Set(likedReactions.map((r) => r.spotifyTrackId));
  const tracks = await db.query.playlistTracks.findMany({
    where: eq(playlistTracks.playlistId, playlistId),
  });

  return [
    ...new Set(
      tracks.filter((t) => likedTrackIds.has(t.spotifyTrackId)).map((t) => t.spotifyTrackUri)
    ),
  ];
}

/** Add URIs to a Spotify playlist in 100-item batches. */
async function populateLikedPlaylist(
  userId: string,
  circleId: string,
  spotifyPlaylistId: string,
  uris: string[]
): Promise<NextResponse | null> {
  for (let i = 0; i < uris.length; i += 100) {
    try {
      await addItemsToPlaylist(userId, circleId, spotifyPlaylistId, uris.slice(i, i + 100));
    } catch (err) {
      const errorResponse = handleSpotifyError(err);
      if (errorResponse) return errorResponse;
      throw err;
    }
  }
  return null;
}

/** Check that a Spotify playlist ID is NOT already a managed Playlist (loop prevention). */
async function isSpinbox(spotifyPlaylistId: string): Promise<boolean> {
  const match = await db.query.playlists.findFirst({
    where: eq(playlists.spotifyPlaylistId, spotifyPlaylistId),
  });
  return !!match;
}

// POST /api/playlists/[playlistId]/liked-playlist — create/funnel liked Spotify playlist
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ playlistId: string }> }
) {
  const user = await requireAuth();
  const { playlistId } = await params;

  const memberResult = await requireMembership(playlistId, user.id);
  if ('error' in memberResult) return memberResult.error;
  const { membership } = memberResult;

  const playlist = await db.query.playlists.findFirst({
    where: eq(playlists.id, playlistId),
  });
  if (!playlist) {
    return NextResponse.json({ error: 'Playlist not found' }, { status: 404 });
  }

  // If user already has a liked playlist, verify it still exists
  const existingResponse = await checkExistingLikedPlaylist(membership, user.id, playlist.circleId);
  if (existingResponse) return existingResponse;

  // Parse body to determine mode
  const body = await request.json().catch(() => ({}));
  const mode = (body.mode as string) || 'created';

  if (mode === 'funnel') {
    return handleFunnelMode(body, user.id, playlist, membership, playlistId);
  }
  return handleCreatedMode(user.id, playlist, membership, playlistId);
}

/** Handle "funnel" mode: route liked tracks to an existing Spotify playlist. */
async function handleFunnelMode(
  body: Record<string, unknown>,
  userId: string,
  playlist: typeof playlists.$inferSelect,
  membership: typeof playlistMembers.$inferSelect,
  playlistId: string
) {
  const funnelPlaylistId = body.funnelPlaylistId as string | undefined;
  const funnelPlaylistName = body.funnelPlaylistName as string | undefined;

  if (!funnelPlaylistId) {
    return NextResponse.json(
      { error: 'funnelPlaylistId is required for funnel mode' },
      { status: 400 }
    );
  }

  // Loop prevention: destination must not be any Playlist
  if (await isSpinbox(funnelPlaylistId)) {
    return NextResponse.json(
      { error: 'Cannot funnel to a managed playlist — this would create a sync loop' },
      { status: 400 }
    );
  }

  // Verify the user can access the destination playlist
  try {
    await getPlaylistDetails(userId, playlist.circleId, funnelPlaylistId);
  } catch (err) {
    const errorResponse = handleSpotifyError(err);
    if (errorResponse) return errorResponse;
    return NextResponse.json(
      { error: 'Cannot access this playlist. Make sure you own it or it is collaborative.' },
      { status: 400 }
    );
  }

  // Store on membership
  await db
    .update(playlistMembers)
    .set({
      likedPlaylistId: funnelPlaylistId,
      likedSyncMode: 'funnel',
      likedPlaylistName: funnelPlaylistName || null,
    })
    .where(eq(playlistMembers.id, membership.id));

  // Initial population: add liked tracks to the destination (additive only)
  const uris = await getLikedTrackUris(playlistId, userId);
  if (uris.length > 0) {
    const populateError = await populateLikedPlaylist(
      userId,
      playlist.circleId,
      funnelPlaylistId,
      uris
    );
    if (populateError) return populateError;
  }

  return NextResponse.json({
    spotifyPlaylistId: funnelPlaylistId,
    spotifyPlaylistUrl: `https://open.spotify.com/playlist/${funnelPlaylistId}`,
    mode: 'funnel',
    playlistName: funnelPlaylistName,
  });
}

/** Handle "created" mode: create a new dedicated Spotify playlist for likes. */
async function handleCreatedMode(
  userId: string,
  playlist: typeof playlists.$inferSelect,
  membership: typeof playlistMembers.$inferSelect,
  playlistId: string
) {
  let spotifyPlaylist;
  try {
    spotifyPlaylist = await createPlaylist(
      userId,
      playlist.circleId,
      `${playlist.name} Likes`,
      `Tracks I liked from ${playlist.name} on Spinbox`,
      { collaborative: false }
    );
  } catch (err) {
    const errorResponse = handleSpotifyError(err);
    if (errorResponse) return errorResponse;
    throw err;
  }

  const playlistName = `${playlist.name} Likes`;

  // Store on membership — use conditional update to prevent race condition:
  // only set likedPlaylistId if it's still NULL (another request didn't win first)
  const updateResult = await db
    .update(playlistMembers)
    .set({
      likedPlaylistId: spotifyPlaylist.id,
      likedSyncMode: 'created',
      likedPlaylistName: playlistName,
    })
    .where(and(eq(playlistMembers.id, membership.id), isNull(playlistMembers.likedPlaylistId)))
    .returning({ id: playlistMembers.id });

  if (updateResult.length === 0) {
    // Another concurrent request already created a liked playlist — return it
    const refreshed = await db.query.playlistMembers.findFirst({
      where: eq(playlistMembers.id, membership.id),
    });
    if (refreshed?.likedPlaylistId) {
      return NextResponse.json({
        spotifyPlaylistId: refreshed.likedPlaylistId,
        spotifyPlaylistUrl: `https://open.spotify.com/playlist/${refreshed.likedPlaylistId}`,
        mode: refreshed.likedSyncMode ?? 'created',
        playlistName: refreshed.likedPlaylistName,
      });
    }
  }

  // Initial population: get all liked track URIs and add them
  const uris = await getLikedTrackUris(playlistId, userId);
  if (uris.length > 0) {
    const populateError = await populateLikedPlaylist(
      userId,
      playlist.circleId,
      spotifyPlaylist.id,
      uris
    );
    if (populateError) return populateError;
  }

  return NextResponse.json({
    spotifyPlaylistId: spotifyPlaylist.id,
    spotifyPlaylistUrl: `https://open.spotify.com/playlist/${spotifyPlaylist.id}`,
    mode: 'created',
    playlistName,
  });
}

// DELETE /api/playlists/[playlistId]/liked-playlist — stop syncing
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ playlistId: string }> }
) {
  const user = await requireAuth();
  const { playlistId } = await params;

  const memberResult = await requireMembership(playlistId, user.id);
  if ('error' in memberResult) return memberResult.error;
  const { membership } = memberResult;

  await db
    .update(playlistMembers)
    .set({ likedPlaylistId: null, likedSyncMode: null, likedPlaylistName: null })
    .where(eq(playlistMembers.id, membership.id));

  return NextResponse.json({ success: true });
}
