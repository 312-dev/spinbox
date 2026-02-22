import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { db } from '@/db';
import { playlists, playlistMembers, playlistTracks, trackReactions } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import {
  createPlaylist,
  addItemsToPlaylist,
  getPlaylistDetails,
  TokenInvalidError,
  AppInvalidError,
  SpotifyRateLimitError,
} from '@/lib/spotify';

/** Map known Spotify errors to JSON responses; returns null for unknown errors. */
function handleSpotifyError(err: unknown): NextResponse | null {
  if (err instanceof SpotifyRateLimitError) {
    return NextResponse.json(
      {
        error: 'Spotify is a bit busy right now. Please try again in a minute.',
        rateLimited: true,
      },
      { status: 429 }
    );
  }
  if (err instanceof AppInvalidError) {
    return NextResponse.json(
      { error: "This circle's Spotify app is no longer responding.", appInvalid: true },
      { status: 503 }
    );
  }
  if (err instanceof TokenInvalidError) {
    return NextResponse.json(
      { error: 'Your Spotify session has expired. Please reconnect.', needsReauth: true },
      { status: 401 }
    );
  }
  return null;
}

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
    });
  } catch {
    // Playlist was deleted on Spotify — clear and let caller recreate
    await db
      .update(playlistMembers)
      .set({ likedPlaylistId: null })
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

// POST /api/playlists/[playlistId]/liked-playlist — create or sync liked Spotify playlist
export async function POST(
  _request: NextRequest,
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

  // Create new Spotify playlist under this user's account
  let spotifyPlaylist;
  try {
    spotifyPlaylist = await createPlaylist(
      user.id,
      playlist.circleId,
      `${playlist.name} Likes`,
      `Tracks I liked from ${playlist.name} on Swapify`,
      { collaborative: false }
    );
  } catch (err) {
    const errorResponse = handleSpotifyError(err);
    if (errorResponse) return errorResponse;
    throw err;
  }

  // Store on membership
  await db
    .update(playlistMembers)
    .set({ likedPlaylistId: spotifyPlaylist.id })
    .where(eq(playlistMembers.id, membership.id));

  // Initial population: get all liked track URIs and add them
  const uris = await getLikedTrackUris(playlistId, user.id);
  if (uris.length > 0) {
    const populateError = await populateLikedPlaylist(
      user.id,
      playlist.circleId,
      spotifyPlaylist.id,
      uris
    );
    if (populateError) return populateError;
  }

  return NextResponse.json({
    spotifyPlaylistId: spotifyPlaylist.id,
    spotifyPlaylistUrl: `https://open.spotify.com/playlist/${spotifyPlaylist.id}`,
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
    .set({ likedPlaylistId: null })
    .where(eq(playlistMembers.id, membership.id));

  return NextResponse.json({ success: true });
}
