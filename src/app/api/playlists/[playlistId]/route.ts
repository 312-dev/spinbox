import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { db } from '@/db';
import { playlists, playlistMembers } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import {
  updatePlaylistDetails,
  uploadPlaylistImage,
  getPlaylistDetails,
  TokenInvalidError,
  AppInvalidError,
  SpotifyRateLimitError,
} from '@/lib/spotify';
import { VALID_REMOVAL_DELAYS, SORT_MODES, type SortMode, type RemovalDelay } from '@/lib/utils';
import { buildSpotifyDescription } from '@/lib/vibe-name';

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

/** Fetch the playlist and verify the requesting user is the owner. */
async function requirePlaylistOwner(playlistId: string, userId: string) {
  const playlist = await db.query.playlists.findFirst({
    where: eq(playlists.id, playlistId),
  });
  if (!playlist) {
    return { error: NextResponse.json({ error: 'Playlist not found' }, { status: 404 }) } as const;
  }
  if (playlist.ownerId !== userId) {
    return { error: NextResponse.json({ error: 'Not the owner' }, { status: 403 }) } as const;
  }
  return { playlist } as const;
}

/** Validate and collect DB field updates from the request body. Returns updates or an error response. */
function validateFieldUpdates(body: Record<string, unknown>): {
  updates: Partial<typeof playlists.$inferInsert>;
  error?: NextResponse;
} {
  const {
    name,
    description,
    maxTracksPerUser,
    maxTrackAgeDays,
    removalDelay,
    sortMode,
    autoReactionsEnabled,
  } = body;
  const updates: Partial<typeof playlists.$inferInsert> = {};

  if (name !== undefined) updates.name = name as string;
  if (description !== undefined) updates.description = description as string;

  const maxTracksError = validateMaxTracksPerUser(maxTracksPerUser, updates);
  if (maxTracksError) return { updates, error: maxTracksError };

  const ageError = validateMaxTrackAge(maxTrackAgeDays, updates);
  if (ageError) return { updates, error: ageError };

  const delayError = validateRemovalDelay(removalDelay, updates);
  if (delayError) return { updates, error: delayError };

  const sortError = validateSortMode(sortMode, updates);
  if (sortError) return { updates, error: sortError };

  const autoError = validateAutoReactions(autoReactionsEnabled, updates);
  if (autoError) return { updates, error: autoError };

  return { updates };
}

function validateMaxTracksPerUser(
  value: unknown,
  updates: Partial<typeof playlists.$inferInsert>
): NextResponse | null {
  if (value === undefined) return null;
  if (value === null) {
    updates.maxTracksPerUser = null;
    return null;
  }
  const parsed = Number.parseInt(value as string, 10);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 50) {
    return NextResponse.json({ error: 'Max tracks must be between 1 and 50' }, { status: 400 });
  }
  updates.maxTracksPerUser = parsed;
  return null;
}

function validateMaxTrackAge(
  value: unknown,
  updates: Partial<typeof playlists.$inferInsert>
): NextResponse | null {
  if (value === undefined) return null;
  const days = Number(value);
  if (!Number.isInteger(days) || days < 0 || days > 365) {
    return NextResponse.json({ error: 'Max track age must be 0-365 days' }, { status: 400 });
  }
  updates.maxTrackAgeDays = days;
  return null;
}

function validateRemovalDelay(
  value: unknown,
  updates: Partial<typeof playlists.$inferInsert>
): NextResponse | null {
  if (value === undefined) return null;
  if (!VALID_REMOVAL_DELAYS.includes(value as RemovalDelay)) {
    return NextResponse.json({ error: 'Invalid removal delay' }, { status: 400 });
  }
  updates.removalDelay = value as RemovalDelay;
  return null;
}

function validateSortMode(
  value: unknown,
  updates: Partial<typeof playlists.$inferInsert>
): NextResponse | null {
  if (value === undefined) return null;
  if (!SORT_MODES.includes(value as SortMode)) {
    return NextResponse.json({ error: 'Invalid sort mode' }, { status: 400 });
  }
  updates.sortMode = value as string;
  return null;
}

function validateAutoReactions(
  value: unknown,
  updates: Partial<typeof playlists.$inferInsert>
): NextResponse | null {
  if (value === undefined) return null;
  if (typeof value !== 'boolean') {
    return NextResponse.json({ error: 'autoReactionsEnabled must be a boolean' }, { status: 400 });
  }
  updates.autoReactionsEnabled = value;
  return null;
}

/** Push name/description changes to Spotify and upload cover image if provided. */
async function syncSpotifyDetails(
  userId: string,
  playlist: typeof playlists.$inferSelect,
  body: Record<string, unknown>,
  updates: Partial<typeof playlists.$inferInsert>
): Promise<NextResponse | null> {
  const spotifyUpdates: { name?: string; description?: string } = {};
  if (body.name) spotifyUpdates.name = body.name as string;
  if (body.description !== undefined) {
    spotifyUpdates.description = buildSpotifyDescription(
      body.description as string,
      playlist.vibeName
    );
  }

  try {
    if (Object.keys(spotifyUpdates).length > 0) {
      await updatePlaylistDetails(
        userId,
        playlist.circleId,
        playlist.spotifyPlaylistId,
        spotifyUpdates
      );
    }
    if (body.imageBase64) {
      await uploadPlaylistImage(
        userId,
        playlist.circleId,
        playlist.spotifyPlaylistId,
        body.imageBase64 as string
      );
      const details = await getPlaylistDetails(
        userId,
        playlist.circleId,
        playlist.spotifyPlaylistId
      );
      updates.imageUrl = details.imageUrl;
    }
  } catch (err) {
    const errorResponse = handleSpotifyError(err);
    if (errorResponse) return errorResponse;
    const message = err instanceof Error ? err.message : 'Spotify API error';
    return NextResponse.json({ error: message }, { status: 502 });
  }

  return null;
}

// GET /api/playlists/[playlistId] — playlist detail
export async function GET(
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
    with: {
      owner: true,
      members: { with: { user: true } },
    },
  });

  if (!playlist) {
    return NextResponse.json({ error: 'Playlist not found' }, { status: 404 });
  }

  return NextResponse.json({
    ...playlist,
    members: playlist.members.map((m) => ({
      id: m.user.id,
      displayName: m.user.displayName,
      avatarUrl: m.user.avatarUrl,
      joinedAt: m.joinedAt,
    })),
    isOwner: playlist.ownerId === user.id,
  });
}

// PATCH /api/playlists/[playlistId] — update playlist settings (owner only)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ playlistId: string }> }
) {
  const user = await requireAuth();
  const { playlistId } = await params;

  const ownerResult = await requirePlaylistOwner(playlistId, user.id);
  if ('error' in ownerResult) return ownerResult.error;
  const { playlist } = ownerResult;

  const body = await request.json();

  const { updates, error: validationError } = validateFieldUpdates(body);
  if (validationError) return validationError;

  // Sync name/description/image to Spotify
  const spotifyError = await syncSpotifyDetails(user.id, playlist, body, updates);
  if (spotifyError) return spotifyError;

  if (Object.keys(updates).length > 0) {
    await db.update(playlists).set(updates).where(eq(playlists.id, playlistId));
  }

  // Re-sort tracks if sort mode changed (fire-and-forget)
  if (body.sortMode !== undefined && body.sortMode !== playlist.sortMode) {
    import('@/lib/playlist-sort').then(({ sortPlaylistTracks }) => {
      sortPlaylistTracks(playlistId).catch(() => {});
    });
  }

  const updated = await db.query.playlists.findFirst({
    where: eq(playlists.id, playlistId),
    with: { owner: true, members: { with: { user: true } } },
  });

  return NextResponse.json(updated);
}

// DELETE /api/playlists/[playlistId] — delete playlist (owner only)
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ playlistId: string }> }
) {
  const user = await requireAuth();
  const { playlistId } = await params;

  const ownerResult = await requirePlaylistOwner(playlistId, user.id);
  if ('error' in ownerResult) return ownerResult.error;

  // Cascade delete handles members, tracks, listens
  await db.delete(playlists).where(eq(playlists.id, playlistId));

  return NextResponse.json({ success: true });
}
