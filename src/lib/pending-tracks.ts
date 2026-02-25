/**
 * Pending track lifecycle management.
 *
 * Flow:
 *   1. User adds track to a circle playlist → submitPendingTrack()
 *      - Validates (no active duplicate, no pending duplicate, not a permanently-rejected resubmit)
 *      - Removes track from Spotify circle playlist immediately
 *      - Creates pending_tracks record
 *      - Adds track to every non-submitter circle member's Spinbox playlist (fire-and-forget)
 *
 *   2. Each member votes via castVote()
 *      - Upserts pending_track_votes record
 *      - Calls evaluatePendingTrack() to check for resolution
 *
 *   3. evaluatePendingTrack() checks all required votes:
 *      - Any thumbs_down → rejectPendingTrack()
 *      - All voted, no thumbs_down → approvePendingTrack()
 *      - Not all voted yet → no action (remains pending)
 *
 *   4. Approval: track permanently re-added to circle playlist, all spinboxes cleaned up
 *   5. Rejection: contributor notified, all spinboxes cleaned up, status = 'rejected'
 *
 * Rejection is permanent for that track+playlist combination; re-submission is blocked.
 */

import { db } from '@/db';
import {
  pendingTracks,
  pendingTrackVotes,
  playlistTracks,
  playlists,
  circleMembers,
  users,
} from '@/db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { generateId } from '@/lib/utils';
import { addToSpinbox, removeFromSpinbox } from '@/lib/spotify-spinbox';
import { addItemsToPlaylist, removeItemsFromPlaylist } from '@/lib/spotify-playlist';
import { isCircleRateLimited } from '@/lib/spotify-budget';
import { logger } from '@/lib/logger';

export interface PendingTrackInput {
  spotifyTrackUri: string;
  spotifyTrackId: string;
  trackName: string;
  artistName: string;
  albumName?: string | null;
  albumImageUrl?: string | null;
  durationMs?: number | null;
}

export type PendingTrackStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

const VOTING_DEADLINE_DAYS = 7;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? '';

// ---------------------------------------------------------------------------
// Submit
// ---------------------------------------------------------------------------

/**
 * Submit a track for circle-wide approval via the Spinbox voting flow.
 *
 * Validations (caller should already check membership):
 * - Track is not already active in the playlist
 * - Track is not already pending review
 * - Track is not permanently rejected (previous unanimous thumbs_down)
 *
 * Returns the pendingTrackId on success.
 * Returns an error string on failure (caller should return 409/400).
 */
export async function submitPendingTrack(
  playlistId: string,
  circleId: string,
  submittedByUserId: string,
  trackData: PendingTrackInput,
  spotifyPlaylistId: string,
  ownerId: string
): Promise<{ pendingTrackId: string } | { error: string; status: 409 | 400 }> {
  const {
    spotifyTrackUri,
    spotifyTrackId,
    trackName,
    artistName,
    albumName,
    albumImageUrl,
    durationMs,
  } = trackData;

  // Validate: no active track with this URI already in the playlist
  const existingActive = await db.query.playlistTracks.findFirst({
    where: and(
      eq(playlistTracks.playlistId, playlistId),
      eq(playlistTracks.spotifyTrackUri, spotifyTrackUri),
      isNull(playlistTracks.removedAt)
    ),
  });
  if (existingActive) {
    return { error: 'Track already in this playlist', status: 409 };
  }

  // Validate: no pending submission for this track in this playlist
  const existingPending = await db.query.pendingTracks.findFirst({
    where: and(
      eq(pendingTracks.playlistId, playlistId),
      eq(pendingTracks.spotifyTrackUri, spotifyTrackUri),
      eq(pendingTracks.status, 'pending')
    ),
  });
  if (existingPending) {
    return { error: 'Track is already pending approval', status: 409 };
  }

  // Validate: not a permanently-rejected resubmit
  const previouslyRejected = await db.query.pendingTracks.findFirst({
    where: and(
      eq(pendingTracks.playlistId, playlistId),
      eq(pendingTracks.spotifyTrackUri, spotifyTrackUri),
      eq(pendingTracks.status, 'rejected')
    ),
  });
  if (previouslyRejected) {
    // Notify submitter asynchronously
    notifyRejectedResubmit(submittedByUserId, trackName, artistName, playlistId).catch(() => {});
    return { error: 'This track was previously rejected by your circle', status: 409 };
  }

  // Remove from Spotify circle playlist immediately (if it was just added there externally
  // or in-app; the caller controls whether the track was already there)
  if (!isCircleRateLimited(circleId)) {
    try {
      await removeItemsFromPlaylist(ownerId, circleId, spotifyPlaylistId, [spotifyTrackUri]);
    } catch (err) {
      // Non-fatal: track may not be in the Spotify playlist yet (in-app submissions
      // haven't been added to Spotify; only external-add audit paths have it there)
      logger.warn(
        { playlistId, spotifyTrackUri, err },
        'Could not remove track from Spotify playlist — continuing'
      );
    }
  }

  // Create the pending_tracks record
  const pendingTrackId = generateId();
  const votingDeadlineAt = new Date(Date.now() + VOTING_DEADLINE_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(pendingTracks).values({
    id: pendingTrackId,
    playlistId,
    circleId,
    spotifyTrackUri,
    spotifyTrackId,
    trackName,
    artistName,
    albumName: albumName ?? null,
    albumImageUrl: albumImageUrl ?? null,
    durationMs: durationMs ?? null,
    submittedByUserId,
    votingDeadlineAt,
    status: 'pending',
  });

  logger.info(
    { pendingTrackId, playlistId, submittedByUserId, trackName },
    'Pending track submitted'
  );

  // Distribute to all non-submitter circle members' Spinbox playlists (fire-and-forget)
  distributeToSpinboxes(
    pendingTrackId,
    playlistId,
    circleId,
    submittedByUserId,
    spotifyTrackUri,
    trackName,
    artistName
  ).catch((err) => {
    logger.error({ err, pendingTrackId }, 'Spinbox distribution failed');
  });

  return { pendingTrackId };
}

/** Send track to all non-submitter circle members' Spinbox playlists. */
async function distributeToSpinboxes(
  pendingTrackId: string,
  playlistId: string,
  circleId: string,
  submittedByUserId: string,
  spotifyTrackUri: string,
  trackName: string,
  artistName: string
): Promise<void> {
  const [members, submitter, playlist] = await Promise.all([
    db.query.circleMembers.findMany({
      where: eq(circleMembers.circleId, circleId),
      with: { user: true },
    }),
    db.query.users.findFirst({
      where: eq(users.id, submittedByUserId),
      columns: { displayName: true },
    }),
    db.query.playlists.findFirst({
      where: eq(playlists.id, playlistId),
      columns: { name: true },
    }),
  ]);

  const nonSubmitters = members.filter((m) => m.userId !== submittedByUserId);
  const submitterName = submitter?.displayName ?? 'Someone';
  const playlistName = playlist?.name ?? 'a playlist';

  await Promise.allSettled(
    nonSubmitters.map(async (member) => {
      try {
        await addToSpinbox(member.userId, [spotifyTrackUri]);
      } catch (err) {
        logger.warn(
          { userId: member.userId, pendingTrackId, err },
          'Failed to add to member Spinbox'
        );
      }

      // Notify member that a vote is needed
      try {
        const [{ notify }, { voteNeededData }] = await Promise.all([
          import('@/lib/notifications'),
          import('@/lib/email/templates'),
        ]);
        await notify(
          member.userId,
          {
            title: 'Vote needed in your Spinbox',
            body: `${submitterName} wants to add "${trackName}" by ${artistName}`,
            url: `${APP_URL}/spinbox`,
          },
          'voteNeeded',
          voteNeededData(submitterName, trackName, playlistName, `${APP_URL}/spinbox`)
        );
      } catch {
        // Non-fatal
      }
    })
  );
}

// ---------------------------------------------------------------------------
// Vote
// ---------------------------------------------------------------------------

/**
 * Cast or update a vote on a pending track.
 * The submitter cannot vote on their own submission.
 * Returns the resolution status after evaluating.
 */
export async function castVote(
  pendingTrackId: string,
  userId: string,
  vote: 'thumbs_up' | 'thumbs_down'
): Promise<{ resolved: boolean; status: PendingTrackStatus }> {
  if (vote !== 'thumbs_up' && vote !== 'thumbs_down') {
    throw new Error('Invalid vote value');
  }

  const pendingTrack = await db.query.pendingTracks.findFirst({
    where: eq(pendingTracks.id, pendingTrackId),
  });
  if (!pendingTrack) throw new Error('Pending track not found');
  if (pendingTrack.status !== 'pending') {
    return { resolved: true, status: pendingTrack.status as PendingTrackStatus };
  }
  if (pendingTrack.submittedByUserId === userId) {
    throw new Error('Cannot vote on your own submission');
  }

  // Verify user is a circle member
  const membership = await db.query.circleMembers.findFirst({
    where: and(eq(circleMembers.circleId, pendingTrack.circleId), eq(circleMembers.userId, userId)),
  });
  if (!membership) throw new Error('Not a member of this circle');

  // Upsert vote (insert or update)
  const existingVote = await db.query.pendingTrackVotes.findFirst({
    where: and(
      eq(pendingTrackVotes.pendingTrackId, pendingTrackId),
      eq(pendingTrackVotes.userId, userId)
    ),
  });

  if (existingVote) {
    await db
      .update(pendingTrackVotes)
      .set({ vote, votedAt: new Date() })
      .where(
        and(
          eq(pendingTrackVotes.pendingTrackId, pendingTrackId),
          eq(pendingTrackVotes.userId, userId)
        )
      );
  } else {
    await db.insert(pendingTrackVotes).values({
      id: generateId(),
      pendingTrackId,
      userId,
      vote,
    });
  }

  // Evaluate whether this vote resolves the track
  await evaluatePendingTrack(pendingTrackId);

  // Re-fetch status
  const updated = await db.query.pendingTracks.findFirst({
    where: eq(pendingTracks.id, pendingTrackId),
    columns: { status: true },
  });
  const newStatus = (updated?.status ?? 'pending') as PendingTrackStatus;
  return { resolved: newStatus !== 'pending', status: newStatus };
}

// ---------------------------------------------------------------------------
// Evaluate
// ---------------------------------------------------------------------------

/**
 * Check whether all required votes are in and resolve the pending track.
 * Required voters = all non-submitter circle members.
 *
 * - Any thumbs_down → reject immediately
 * - All voted with no thumbs_down → approve
 * - Not everyone voted yet → remain pending
 */
export async function evaluatePendingTrack(pendingTrackId: string): Promise<void> {
  const pendingTrack = await db.query.pendingTracks.findFirst({
    where: eq(pendingTracks.id, pendingTrackId),
    with: { votes: true },
  });
  if (!pendingTrack || pendingTrack.status !== 'pending') return;

  const allCircleMembers = await db.query.circleMembers.findMany({
    where: eq(circleMembers.circleId, pendingTrack.circleId),
  });

  const requiredVoters = allCircleMembers.filter(
    (m) => m.userId !== pendingTrack.submittedByUserId
  );

  if (requiredVoters.length === 0) {
    // Submitter is the only circle member — auto-approve
    await approvePendingTrack(pendingTrack, allCircleMembers);
    return;
  }

  const votes = pendingTrack.votes;

  // Any thumbs_down → reject immediately
  const thumbsDown = votes.find((v) => v.vote === 'thumbs_down');
  if (thumbsDown) {
    await rejectPendingTrack(pendingTrack, allCircleMembers, thumbsDown.userId);
    return;
  }

  // Check if all required voters have voted thumbs_up
  const votedUserIds = new Set(votes.map((v) => v.userId));
  const allVoted = requiredVoters.every((m) => votedUserIds.has(m.userId));
  if (allVoted) {
    await approvePendingTrack(pendingTrack, allCircleMembers);
  }
  // Otherwise still pending — no action
}

// ---------------------------------------------------------------------------
// Resolve: Approve
// ---------------------------------------------------------------------------

async function approvePendingTrack(
  pendingTrack: typeof pendingTracks.$inferSelect,
  allCircleMembers: (typeof circleMembers.$inferSelect)[]
): Promise<void> {
  // Get the playlist (for owner token + Spotify playlist ID)
  const playlist = await db.query.playlists.findFirst({
    where: eq(playlists.id, pendingTrack.playlistId),
  });
  if (!playlist) {
    logger.error({ pendingTrackId: pendingTrack.id }, 'Playlist not found during track approval');
    return;
  }

  // Add back to circle Spotify playlist using owner's token
  if (!isCircleRateLimited(pendingTrack.circleId)) {
    try {
      await addItemsToPlaylist(
        playlist.ownerId,
        pendingTrack.circleId,
        playlist.spotifyPlaylistId,
        [pendingTrack.spotifyTrackUri]
      );
    } catch (err) {
      logger.error(
        { err, pendingTrackId: pendingTrack.id },
        'Failed to add approved track to Spotify playlist'
      );
      // Don't abort — still add to DB and clean up spinboxes
    }
  }

  // Insert into playlist_tracks, preserving original contributor identity
  const trackId = generateId();
  await db.insert(playlistTracks).values({
    id: trackId,
    playlistId: pendingTrack.playlistId,
    spotifyTrackUri: pendingTrack.spotifyTrackUri,
    spotifyTrackId: pendingTrack.spotifyTrackId,
    trackName: pendingTrack.trackName,
    artistName: pendingTrack.artistName,
    albumName: pendingTrack.albumName,
    albumImageUrl: pendingTrack.albumImageUrl,
    durationMs: pendingTrack.durationMs,
    addedByUserId: pendingTrack.submittedByUserId,
    pendingTrackId: pendingTrack.id,
  });

  // Mark pending track as approved
  await db
    .update(pendingTracks)
    .set({ status: 'approved', resolvedAt: new Date() })
    .where(eq(pendingTracks.id, pendingTrack.id));

  logger.info({ pendingTrackId: pendingTrack.id, trackId }, 'Pending track approved');

  // Remove from all members' Spinbox playlists (fire-and-forget)
  cleanupSpinboxes(
    allCircleMembers,
    pendingTrack.submittedByUserId,
    pendingTrack.spotifyTrackUri,
    pendingTrack.id
  ).catch(() => {});

  // Notify submitter with typed email template
  const playlistName = await db.query.playlists
    .findFirst({ where: eq(playlists.id, pendingTrack.playlistId), columns: { name: true } })
    .then((p) => p?.name ?? 'your playlist');

  import('@/lib/notifications').then(({ notify }) => {
    import('@/lib/email/templates').then(({ trackApprovedData }) => {
      notify(
        pendingTrack.submittedByUserId,
        {
          title: 'Your track was approved!',
          body: `"${pendingTrack.trackName}" by ${pendingTrack.artistName} was approved by your circle`,
          url: `${APP_URL}/playlist/${pendingTrack.playlistId}`,
        },
        'trackApproved',
        trackApprovedData(
          pendingTrack.trackName,
          pendingTrack.artistName,
          playlistName,
          `${APP_URL}/playlist/${pendingTrack.playlistId}`
        )
      ).catch(() => {});
    });
  });
}

// ---------------------------------------------------------------------------
// Resolve: Reject
// ---------------------------------------------------------------------------

async function rejectPendingTrack(
  pendingTrack: typeof pendingTracks.$inferSelect,
  allCircleMembers: (typeof circleMembers.$inferSelect)[],
  rejectedByUserId: string
): Promise<void> {
  // Mark pending track as rejected
  await db
    .update(pendingTracks)
    .set({
      status: 'rejected',
      resolvedAt: new Date(),
      rejectionReason: 'vote_rejected',
    })
    .where(eq(pendingTracks.id, pendingTrack.id));

  logger.info({ pendingTrackId: pendingTrack.id, rejectedByUserId }, 'Pending track rejected');

  // Remove from all members' Spinbox playlists (fire-and-forget)
  cleanupSpinboxes(
    allCircleMembers,
    pendingTrack.submittedByUserId,
    pendingTrack.spotifyTrackUri,
    pendingTrack.id
  ).catch(() => {});

  // Get rejector name and playlist name for the notification
  const [rejector, rejectedPlaylist] = await Promise.all([
    db.query.users.findFirst({
      where: eq(users.id, rejectedByUserId),
      columns: { displayName: true },
    }),
    db.query.playlists.findFirst({
      where: eq(playlists.id, pendingTrack.playlistId),
      columns: { name: true },
    }),
  ]);

  const playlistName = rejectedPlaylist?.name ?? 'your playlist';

  // Notify submitter with typed email template
  import('@/lib/notifications').then(({ notify }) => {
    import('@/lib/email/templates').then(({ trackRejectedData }) => {
      notify(
        pendingTrack.submittedByUserId,
        {
          title: 'Track not approved',
          body: `"${pendingTrack.trackName}" by ${pendingTrack.artistName} wasn't approved — ${rejector?.displayName ?? 'a member'} voted it down`,
          url: `${APP_URL}/spinbox`,
        },
        'trackRejected',
        trackRejectedData(
          pendingTrack.trackName,
          pendingTrack.artistName,
          playlistName,
          `${APP_URL}/playlist/${pendingTrack.playlistId}`
        )
      ).catch(() => {});
    });
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Remove a track from all non-submitter circle members' Spinbox playlists. */
async function cleanupSpinboxes(
  allCircleMembers: (typeof circleMembers.$inferSelect)[],
  submittedByUserId: string,
  spotifyTrackUri: string,
  pendingTrackId: string
): Promise<void> {
  const nonSubmitters = allCircleMembers.filter((m) => m.userId !== submittedByUserId);
  await Promise.allSettled(
    nonSubmitters.map((m) =>
      removeFromSpinbox(m.userId, [spotifyTrackUri]).catch((err) => {
        logger.warn(
          { userId: m.userId, pendingTrackId, err },
          'Failed to remove from Spinbox during cleanup'
        );
      })
    )
  );
}

/** Notify the user they tried to re-add a rejected track. */
async function notifyRejectedResubmit(
  userId: string,
  trackName: string,
  artistName: string,
  playlistId: string
): Promise<void> {
  try {
    const { notify } = await import('@/lib/notifications');
    await notify(
      userId,
      {
        title: 'Track already rejected',
        body: `"${trackName}" by ${artistName} was previously rejected by your circle and can't be re-added`,
        url: `${APP_URL}/playlist/${playlistId}`,
      },
      'trackRejected'
    );
  } catch {
    // Non-fatal
  }
}

// ---------------------------------------------------------------------------
// Deadline sweep (called from polling)
// ---------------------------------------------------------------------------

/**
 * Evaluate all pending tracks whose voting deadline has passed.
 * Tracks with no thumbs_down are auto-approved; tracks with any thumbs_down
 * are rejected. Tracks with zero votes are also auto-approved (submitter's
 * circle didn't engage in time).
 */
export async function sweepExpiredPendingTracks(): Promise<void> {
  const now = new Date();
  const expired = await db.query.pendingTracks.findMany({
    where: and(eq(pendingTracks.status, 'pending')),
    with: { votes: true },
  });

  const overdue = expired.filter((t) => t.votingDeadlineAt && new Date(t.votingDeadlineAt) <= now);

  for (const track of overdue) {
    try {
      await evaluatePendingTrack(track.id);

      // If still pending after evaluation (e.g., some voted thumbs_up but not all),
      // auto-approve: deadline has passed with no veto.
      const reloaded = await db.query.pendingTracks.findFirst({
        where: eq(pendingTracks.id, track.id),
        columns: { status: true },
      });
      if (reloaded?.status === 'pending') {
        const allCircleMembers = await db.query.circleMembers.findMany({
          where: eq(circleMembers.circleId, track.circleId),
        });
        await approvePendingTrack(track, allCircleMembers);
      }
    } catch (err) {
      logger.error({ err, pendingTrackId: track.id }, 'Error in deadline sweep for pending track');
    }
  }
}
