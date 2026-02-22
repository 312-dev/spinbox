import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { db } from '@/db';
import { playlists, playlistMembers, playlistTracks } from '@/db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import {
  getPlaylistItems,
  getPlaylistDetails,
  TokenInvalidError,
  AppInvalidError,
  SpotifyRateLimitError,
} from '@/lib/spotify';
import { isCircleRateLimited } from '@/lib/spotify-budget';
import { generateId } from '@/lib/utils';

/** Map a Spotify error to an appropriate JSON response, or return null to re-throw. */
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

/** Compute metadata diff between Spotify details and local playlist record. */
function buildMetadataDiff(
  spotifyDetails: { name: string; description: string | null; imageUrl: string | null },
  playlist: { name: string; description: string | null; imageUrl: string | null }
): { name?: string; description?: string | null; imageUrl?: string | null } {
  const changes: { name?: string; description?: string | null; imageUrl?: string | null } = {};

  if (spotifyDetails.name !== playlist.name) {
    changes.name = spotifyDetails.name;
  }
  // Only overwrite description if Spotify has a non-empty value that differs
  // (prevents Spotify's delayed processing from nulling out a just-set description)
  if (spotifyDetails.description && spotifyDetails.description !== playlist.description) {
    changes.description = spotifyDetails.description;
  }
  // Always prefer Spotify's CDN URL over a local data URL
  if (spotifyDetails.imageUrl && spotifyDetails.imageUrl !== playlist.imageUrl) {
    changes.imageUrl = spotifyDetails.imageUrl;
  }

  return changes;
}

/** Add tracks that exist on Spotify but not in the local DB. */
async function addNewTracks(
  spotifyItems: Awaited<ReturnType<typeof getPlaylistItems>>,
  localTrackUris: Set<string>,
  playlistId: string,
  userId: string
): Promise<number> {
  let added = 0;
  for (const spotifyItem of spotifyItems) {
    const track = spotifyItem.item;
    if (localTrackUris.has(track.uri)) continue;

    try {
      await db.insert(playlistTracks).values({
        id: generateId(),
        playlistId: playlistId,
        spotifyTrackUri: track.uri,
        spotifyTrackId: track.id,
        trackName: track.name,
        artistName: track.artists.map((a) => a.name).join(', '),
        albumName: track.album?.name || null,
        albumImageUrl: track.album?.images?.[0]?.url || null,
        durationMs: track.duration_ms || null,
        addedByUserId: userId,
      });
      added++;
    } catch {
      // Unique constraint — skip
    }
  }
  return added;
}

/** Mark local tracks as removed if they no longer exist on the Spotify playlist. */
async function removeStaleLocalTracks(
  localTracks: { id: string; spotifyTrackUri: string }[],
  spotifyTrackUris: Set<string>
): Promise<number> {
  let removed = 0;
  for (const localTrack of localTracks) {
    if (spotifyTrackUris.has(localTrack.spotifyTrackUri)) continue;
    await db
      .update(playlistTracks)
      .set({ removedAt: new Date(), removalReason: 'sync' })
      .where(eq(playlistTracks.id, localTrack.id));
    removed++;
  }
  return removed;
}

// POST /api/playlists/[playlistId]/tracks/sync — sync playlist items from Spotify
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ playlistId: string }> }
) {
  const user = await requireAuth();
  const { playlistId } = await params;

  // Verify membership
  const membership = await db.query.playlistMembers.findFirst({
    where: and(eq(playlistMembers.playlistId, playlistId), eq(playlistMembers.userId, user.id)),
  });
  if (!membership) {
    return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  }

  const playlist = await db.query.playlists.findFirst({
    where: eq(playlists.id, playlistId),
  });
  if (!playlist) {
    return NextResponse.json({ error: 'Playlist not found' }, { status: 404 });
  }

  // If rate-limited, skip sync — user can retry later
  if (isCircleRateLimited(playlist.circleId)) {
    return NextResponse.json(
      { error: 'Spotify rate-limited — sync unavailable right now', rateLimited: true },
      { status: 429 }
    );
  }

  // Fetch playlist metadata + items from Spotify in parallel
  let spotifyDetails;
  let spotifyItems;
  try {
    [spotifyDetails, spotifyItems] = await Promise.all([
      getPlaylistDetails(playlist.ownerId, playlist.circleId, playlist.spotifyPlaylistId),
      getPlaylistItems(playlist.ownerId, playlist.circleId, playlist.spotifyPlaylistId),
    ]);
  } catch (err) {
    const errorResponse = handleSpotifyError(err);
    if (errorResponse) return errorResponse;
    throw err;
  }

  // Check if metadata changed on Spotify and update local DB
  const metadataChanges = buildMetadataDiff(spotifyDetails, playlist);

  if (Object.keys(metadataChanges).length > 0) {
    await db.update(playlists).set(metadataChanges).where(eq(playlists.id, playlistId));
  }

  // Get our active tracks
  const localTracks = await db.query.playlistTracks.findMany({
    where: and(eq(playlistTracks.playlistId, playlistId), isNull(playlistTracks.removedAt)),
  });

  const localTrackUris = new Set(localTracks.map((t) => t.spotifyTrackUri));
  const spotifyTrackUris = new Set(spotifyItems.map((i) => i.item.uri));

  const added = await addNewTracks(spotifyItems, localTrackUris, playlistId, user.id);
  const removed = await removeStaleLocalTracks(localTracks, spotifyTrackUris);

  // Auto-sort playlist tracks if tracks changed (fire-and-forget)
  if (added > 0 || removed > 0) {
    import('@/lib/playlist-sort').then(({ sortPlaylistTracks }) => {
      sortPlaylistTracks(playlistId).catch(() => {});
    });
  }

  return NextResponse.json({
    added,
    removed,
    ...(Object.keys(metadataChanges).length > 0 && { metadata: metadataChanges }),
  });
}
