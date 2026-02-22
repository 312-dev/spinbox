import { Suspense } from 'react';
import { requireVerifiedEmail, getSession, getUserCircles } from '@/lib/auth';
import { db } from '@/db';
import { playlistMembers, playlistTracks, trackListens, trackReactions, users } from '@/db/schema';
import { eq, desc, and, sql } from 'drizzle-orm';
import HomeClient from './HomeClient';

export default async function DashboardPage() {
  const user = await requireVerifiedEmail();
  const session = await getSession();

  const userCircles = await getUserCircles(user.id);

  let activeCircleId = session.activeCircleId ?? null;
  const needsCircleSync = !activeCircleId && userCircles.length > 0;
  if (needsCircleSync) {
    activeCircleId = userCircles[0]!.circle.id;
  }

  // Fetch memberships + listens for playlist carousel (unplayed badges)
  const [memberships, userListens] = await Promise.all([
    db.query.playlistMembers.findMany({
      where: eq(playlistMembers.userId, user.id),
      with: {
        playlist: {
          with: {
            members: { with: { user: true } },
            tracks: true,
          },
        },
      },
      orderBy: desc(playlistMembers.joinedAt),
    }),
    db.query.trackListens.findMany({
      where: eq(trackListens.userId, user.id),
    }),
  ]);

  const listenedSet = new Set(userListens.map((l) => `${l.playlistId}:${l.spotifyTrackId}`));

  // Reaction recap — recent reactions on tracks the current user added
  const recentReactions = await db
    .select({
      reactorName: users.displayName,
      reactorAvatar: users.avatarUrl,
      reaction: trackReactions.reaction,
      trackName: playlistTracks.trackName,
      albumImageUrl: playlistTracks.albumImageUrl,
      playlistId: trackReactions.playlistId,
      createdAt: trackReactions.createdAt,
    })
    .from(trackReactions)
    .innerJoin(
      playlistTracks,
      and(
        eq(trackReactions.playlistId, playlistTracks.playlistId),
        eq(trackReactions.spotifyTrackId, playlistTracks.spotifyTrackId)
      )
    )
    .innerJoin(users, eq(trackReactions.userId, users.id))
    .where(
      and(
        eq(playlistTracks.addedByUserId, user.id),
        sql`${trackReactions.userId} != ${user.id}`,
        sql`${trackReactions.createdAt} > now() - interval '7 days'`
      )
    )
    .orderBy(desc(trackReactions.createdAt))
    .limit(10);

  // Filter memberships to active circle
  const filteredMemberships = memberships.filter(
    (m) => !activeCircleId || m.playlist.circleId === activeCircleId
  );

  const myPlaylists = filteredMemberships.map((m) => {
    const activeTracks = m.playlist.tracks.filter((t) => !t.removedAt);
    const lastTrackDate = activeTracks.reduce<Date | null>((latest, t) => {
      const d = t.addedAt;
      return !latest || d > latest ? d : latest;
    }, null);
    const lastUpdatedAt = (lastTrackDate ?? m.playlist.createdAt).toISOString();

    return {
      id: m.playlist.id,
      name: m.playlist.name,
      description: m.playlist.description,
      imageUrl: m.playlist.imageUrl,
      vibeName: m.playlist.vibeName,
      memberCount: m.playlist.members.length,
      activeTrackCount: activeTracks.length,
      totalTrackCount: m.playlist.tracks.length,
      likedTrackCount: 0,
      unplayedCount: activeTracks.filter(
        (t) =>
          t.addedByUserId !== user.id && !listenedSet.has(`${m.playlist.id}:${t.spotifyTrackId}`)
      ).length,
      lastUpdatedAt,
      createdAt: m.playlist.createdAt.toISOString(),
      isMember: true as const,
      members: m.playlist.members.map((mem) => ({
        id: mem.user.id,
        displayName: mem.user.displayName,
        avatarUrl: mem.user.avatarUrl,
      })),
    };
  });

  const circles = userCircles.map((cm) => ({
    id: cm.circle.id,
    name: cm.circle.name,
    imageUrl: cm.circle.imageUrl ?? null,
    spotifyClientId: cm.circle.spotifyClientId,
    inviteCode: cm.circle.inviteCode,
    maxMembers: cm.circle.maxMembers,
    role: cm.role,
    appStatus: cm.circle.appStatus,
    tokenStatus: cm.tokenStatus,
    memberCount: cm.circle.members.length,
    members: cm.circle.members.map((m) => ({
      id: m.user.id,
      displayName: m.user.displayName,
      avatarUrl: m.user.avatarUrl ?? null,
      role: m.role,
      joinedAt: m.joinedAt.toISOString(),
    })),
  }));

  return (
    <Suspense>
      <HomeClient
        playlists={myPlaylists}
        userName={user.displayName}
        notifyPush={user.notifyPush}
        circles={circles}
        activeCircleId={activeCircleId}
        syncCircleId={needsCircleSync ? activeCircleId : null}
        hasCompletedTour={user.hasCompletedTour}
        reactionRecap={recentReactions.map((r) => ({
          reactorName: r.reactorName,
          reactorAvatar: r.reactorAvatar,
          reaction: r.reaction,
          trackName: r.trackName,
          albumImageUrl: r.albumImageUrl,
          playlistId: r.playlistId,
          createdAt: r.createdAt.toISOString(),
        }))}
      />
    </Suspense>
  );
}
