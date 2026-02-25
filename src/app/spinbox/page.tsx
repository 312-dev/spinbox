import { Suspense } from 'react';
import { requireVerifiedEmail } from '@/lib/auth';
import { db } from '@/db';
import { pendingTracks, circleMembers } from '@/db/schema';
import { eq, and, inArray } from 'drizzle-orm';
import SpinboxClient from './SpinboxClient';

export default async function SpinboxPage() {
  const user = await requireVerifiedEmail();

  const memberships = await db.query.circleMembers.findMany({
    where: eq(circleMembers.userId, user.id),
    columns: { circleId: true },
  });

  const circleIds = memberships.map((m) => m.circleId);

  const pending =
    circleIds.length > 0
      ? await db.query.pendingTracks.findMany({
          where: and(
            eq(pendingTracks.status, 'pending'),
            inArray(pendingTracks.circleId, circleIds)
          ),
          with: {
            submittedBy: { columns: { id: true, displayName: true, avatarUrl: true } },
            votes: { columns: { userId: true, vote: true } },
            playlist: { columns: { id: true, name: true } },
          },
          orderBy: pendingTracks.submittedAt,
        })
      : [];

  const tracks = pending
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
        submittedAt: t.submittedAt?.toISOString() ?? null,
        votingDeadlineAt: t.votingDeadlineAt?.toISOString() ?? null,
        playlist: t.playlist,
        circleId: t.circleId,
        userVote,
        voteTally: { thumbsUp, thumbsDown, total: t.votes.length },
        hasVoted: userVote !== null,
      };
    });

  return (
    <Suspense>
      <SpinboxClient initialTracks={tracks} userId={user.id} />
    </Suspense>
  );
}
