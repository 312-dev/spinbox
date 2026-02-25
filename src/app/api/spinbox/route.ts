import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { db } from '@/db';
import { pendingTracks, circleMembers } from '@/db/schema';
import { eq, and, inArray } from 'drizzle-orm';

// GET /api/spinbox — all pending tracks awaiting the current user's vote
// Returns tracks grouped by circle, with submitter info and current vote tally.
export async function GET() {
  const user = await requireAuth();

  // Find all circles the user belongs to
  const memberships = await db.query.circleMembers.findMany({
    where: eq(circleMembers.userId, user.id),
    columns: { circleId: true },
  });
  if (memberships.length === 0) {
    return NextResponse.json({ pendingTracks: [] });
  }

  const circleIds = memberships.map((m) => m.circleId);

  // Get pending tracks from those circles that:
  // 1. Are still pending
  // 2. Were not submitted by this user
  const pending = await db.query.pendingTracks.findMany({
    where: and(eq(pendingTracks.status, 'pending'), inArray(pendingTracks.circleId, circleIds)),
    with: {
      submittedBy: { columns: { id: true, displayName: true, avatarUrl: true } },
      votes: { columns: { userId: true, vote: true } },
      playlist: { columns: { id: true, name: true } },
    },
    orderBy: pendingTracks.submittedAt,
  });

  // Filter out tracks submitted by the current user and tracks already voted on
  const result = pending
    .filter((t) => t.submittedByUserId !== user.id)
    .map((t) => {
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
        playlist: t.playlist,
        circleId: t.circleId,
        userVote,
        voteTally: { thumbsUp, thumbsDown, total: t.votes.length },
        hasVoted: userVote !== null,
      };
    });

  return NextResponse.json({ pendingTracks: result });
}
