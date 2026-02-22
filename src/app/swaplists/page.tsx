import { Suspense } from 'react';
import { requireVerifiedEmail, getSession, getUserCircles } from '@/lib/auth';
import { db } from '@/db';
import {
  playlists as playlistsTable,
  playlistMembers,
  trackListens,
  trackReactions,
} from '@/db/schema';
import { eq, desc, and, sql } from 'drizzle-orm';
import SwaplistsClient from './SwaplistsClient';

export default async function SwaplistsPage() {
  const user = await requireVerifiedEmail();
  const session = await getSession();

  const userCircles = await getUserCircles(user.id);

  let activeCircleId = session.activeCircleId ?? null;
  if (!activeCircleId && userCircles.length > 0) {
    activeCircleId = userCircles[0]!.circle.id;
  }

  const [memberships, userListens, likedCounts] = await Promise.all([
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
    db
      .select({
        playlistId: trackReactions.playlistId,
        count: sql<number>`count(distinct ${trackReactions.spotifyTrackId})`,
      })
      .from(trackReactions)
      .where(and(eq(trackReactions.userId, user.id), eq(trackReactions.reaction, 'thumbs_up')))
      .groupBy(trackReactions.playlistId),
  ]);

  // Filter to active circle
  const filteredMemberships = memberships.filter(
    (m) => !activeCircleId || m.playlist.circleId === activeCircleId
  );

  // Fetch circle playlists user hasn't joined (Discover section)
  const circlePlaylistsList = activeCircleId
    ? await db.query.playlists.findMany({
        where: eq(playlistsTable.circleId, activeCircleId),
        with: {
          members: { with: { user: true } },
          tracks: true,
        },
      })
    : [];

  const memberPlaylistIds = new Set(filteredMemberships.map((m) => m.playlist.id));
  const likedCountMap = new Map(likedCounts.map((r) => [r.playlistId, r.count]));
  const listenedSet = new Set(userListens.map((l) => `${l.playlistId}:${l.spotifyTrackId}`));

  const myPlaylists = filteredMemberships.map((m) => {
    const activeTracks = m.playlist.tracks.filter((t) => !t.removedAt);
    const unplayedCount = activeTracks.filter(
      (t) => t.addedByUserId !== user.id && !listenedSet.has(`${m.playlist.id}:${t.spotifyTrackId}`)
    ).length;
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
      likedTrackCount: likedCountMap.get(m.playlist.id) ?? 0,
      unplayedCount,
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

  const otherPlaylists = circlePlaylistsList
    .filter((p) => !memberPlaylistIds.has(p.id))
    .map((p) => {
      const activeTracks = p.tracks.filter((t) => !t.removedAt);
      const lastTrackDate = activeTracks.reduce<Date | null>((latest, t) => {
        const d = t.addedAt;
        return !latest || d > latest ? d : latest;
      }, null);
      const lastUpdatedAt = (lastTrackDate ?? p.createdAt).toISOString();

      return {
        id: p.id,
        name: p.name,
        description: p.description,
        imageUrl: p.imageUrl,
        vibeName: p.vibeName,
        memberCount: p.members.length,
        activeTrackCount: activeTracks.length,
        totalTrackCount: p.tracks.length,
        likedTrackCount: 0,
        unplayedCount: 0,
        lastUpdatedAt,
        createdAt: p.createdAt.toISOString(),
        isMember: false as const,
        members: p.members.map((mem) => ({
          id: mem.user.id,
          displayName: mem.user.displayName,
          avatarUrl: mem.user.avatarUrl,
        })),
      };
    });

  const activeCircle = userCircles.find((c) => c.circle.id === activeCircleId);

  return (
    <Suspense>
      <SwaplistsClient
        myPlaylists={myPlaylists}
        otherPlaylists={otherPlaylists}
        spotifyId={user.spotifyId}
        helpBannerDismissed={user.helpBannerDismissed}
        activeCircle={
          activeCircle
            ? {
                id: activeCircle.circle.id,
                name: activeCircle.circle.name,
                spotifyClientId: activeCircle.circle.spotifyClientId,
                inviteCode: activeCircle.circle.inviteCode,
                maxMembers: activeCircle.circle.maxMembers,
                role: activeCircle.role,
                members: activeCircle.circle.members.map((m) => ({
                  id: m.user.id,
                  displayName: m.user.displayName,
                  avatarUrl: m.user.avatarUrl ?? null,
                  role: m.role,
                })),
              }
            : null
        }
      />
    </Suspense>
  );
}
