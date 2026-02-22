import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { db } from '@/db';
import { playlistMembers, playlistTracks, trackReactions, users } from '@/db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { generateId } from '@/lib/utils';

/** Build a human-readable label for the reaction type. */
function reactionLabel(reaction: string): string {
  if (reaction === 'thumbs_up') return 'liked';
  if (reaction === 'thumbs_down') return 'passed on';
  return `reacted ${reaction} to`;
}

/** Fire-and-forget notification to the track adder about a new reaction. */
function notifyTrackOwner(
  track: { addedByUserId: string; trackName: string },
  user: { displayName: string },
  reaction: string,
  playlistId: string
) {
  const label = reactionLabel(reaction);
  import('@/lib/notifications').then(({ notify }) => {
    notify(
      track.addedByUserId,
      {
        title: 'New reaction',
        body: `${user.displayName} ${label} "${track.trackName}"`,
        url: `${process.env.NEXT_PUBLIC_APP_URL}/playlist/${playlistId}`,
      },
      'reactions'
    );
  });
}

/** Update the user's recent custom emojis list (max 3, most recent first). */
async function updateRecentEmojis(userId: string, reaction: string) {
  const isStandardReaction = reaction === 'thumbs_up' || reaction === 'thumbs_down';
  if (isStandardReaction) return;

  const currentUser = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  const recentEmojis: string[] = currentUser?.recentEmojis
    ? JSON.parse(currentUser.recentEmojis)
    : [];
  const updated = [reaction, ...recentEmojis.filter((e) => e !== reaction)].slice(0, 3);
  await db
    .update(users)
    .set({ recentEmojis: JSON.stringify(updated) })
    .where(eq(users.id, userId));
}

/** Insert a new reaction and optionally notify the track owner. */
async function insertReaction(
  playlistId: string,
  spotifyTrackId: string,
  userId: string,
  reaction: string,
  user: { displayName: string },
  track: { addedByUserId: string; trackName: string } | undefined
) {
  await db.insert(trackReactions).values({
    id: generateId(),
    playlistId,
    spotifyTrackId,
    userId,
    reaction,
    isAuto: false,
  });

  // Only notify on first reaction, not on changes
  if (track && track.addedByUserId !== userId) {
    notifyTrackOwner(track, user, reaction, playlistId);
  }
}

// POST /api/playlists/[playlistId]/reactions — add/update a reaction
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ playlistId: string }> }
) {
  const user = await requireAuth();
  const { playlistId } = await params;

  const membership = await db.query.playlistMembers.findFirst({
    where: and(eq(playlistMembers.playlistId, playlistId), eq(playlistMembers.userId, user.id)),
  });
  if (!membership) {
    return NextResponse.json({ error: 'Not a member' }, { status: 403 });
  }

  const body = await request.json();
  const { spotifyTrackId, reaction } = body;

  if (!spotifyTrackId || !reaction) {
    return NextResponse.json({ error: 'Missing spotifyTrackId or reaction' }, { status: 400 });
  }

  // Prevent reacting to your own track
  const track = await db.query.playlistTracks.findFirst({
    where: and(
      eq(playlistTracks.playlistId, playlistId),
      eq(playlistTracks.spotifyTrackId, spotifyTrackId),
      isNull(playlistTracks.removedAt)
    ),
  });
  if (track && track.addedByUserId === user.id) {
    return NextResponse.json({ error: 'Cannot react to your own track' }, { status: 403 });
  }

  // Check for existing reaction from this user on this track
  const existing = await db.query.trackReactions.findFirst({
    where: and(
      eq(trackReactions.playlistId, playlistId),
      eq(trackReactions.spotifyTrackId, spotifyTrackId),
      eq(trackReactions.userId, user.id)
    ),
  });

  if (existing) {
    // Update existing reaction — no notification (they already got one)
    await db
      .update(trackReactions)
      .set({ reaction, isAuto: false })
      .where(eq(trackReactions.id, existing.id));
  } else {
    await insertReaction(playlistId, spotifyTrackId, user.id, reaction, user, track);
  }

  await updateRecentEmojis(user.id, reaction);

  return NextResponse.json({ success: true });
}

// DELETE /api/playlists/[playlistId]/reactions — remove a reaction
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ playlistId: string }> }
) {
  const user = await requireAuth();
  const { playlistId } = await params;

  const body = await request.json();
  const { spotifyTrackId } = body;

  await db
    .delete(trackReactions)
    .where(
      and(
        eq(trackReactions.playlistId, playlistId),
        eq(trackReactions.spotifyTrackId, spotifyTrackId),
        eq(trackReactions.userId, user.id)
      )
    );

  return NextResponse.json({ success: true });
}
