import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { db } from '@/db';
import { pendingTracks, playlistMembers } from '@/db/schema';
import { eq, and } from 'drizzle-orm';

// GET /api/playlists/[playlistId]/pending — pending tracks awaiting votes for this playlist
export async function GET(
  _req: NextRequest,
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

  const pending = await db.query.pendingTracks.findMany({
    where: and(eq(pendingTracks.playlistId, playlistId), eq(pendingTracks.status, 'pending')),
    with: {
      submittedBy: { columns: { id: true, displayName: true, avatarUrl: true } },
      votes: { columns: { userId: true, vote: true } },
    },
    orderBy: pendingTracks.submittedAt,
  });

  const result = pending.map((t) => {
    const userVote = t.votes.find((v) => v.userId === user.id)?.vote ?? null;
    const thumbsUp = t.votes.filter((v) => v.vote === 'thumbs_up').length;
    const thumbsDown = t.votes.filter((v) => v.vote === 'thumbs_down').length;
    return {
      id: t.id,
      spotifyTrackId: t.spotifyTrackId,
      spotifyTrackUri: t.spotifyTrackUri,
      trackName: t.trackName,
      artistName: t.artistName,
      albumName: t.albumName,
      albumImageUrl: t.albumImageUrl,
      durationMs: t.durationMs,
      submittedBy: t.submittedBy,
      submittedAt: t.submittedAt,
      votingDeadlineAt: t.votingDeadlineAt,
      userVote,
      voteTally: { thumbsUp, thumbsDown, total: t.votes.length },
      hasVoted: userVote !== null,
      isSubmitter: t.submittedByUserId === user.id,
    };
  });

  return NextResponse.json({ pendingTracks: result });
}
