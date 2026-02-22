import type {
  SpotifyPlaylist,
  SpotifyPlaylistItem,
  SpotifyUserPlaylistItem,
} from '@/types/spotify';

import { spotifyFetch, refreshAccessToken } from '@/lib/spotify-core';
import {
  waitForCircleBudget,
  trackCircleApiCall,
  setCircleRateLimited,
} from '@/lib/spotify-budget';
import { logger } from '@/lib/logger';

const SPOTIFY_API = 'https://api.spotify.com/v1';

// ─── Playlist CRUD ───────────────────────────────────────────────────────────

export async function createPlaylist(
  userId: string,
  circleId: string,
  name: string,
  description?: string,
  options?: { collaborative?: boolean }
): Promise<SpotifyPlaylist> {
  const collaborative = options?.collaborative ?? true;
  const res = await spotifyFetch(userId, circleId, `/me/playlists`, {
    method: 'POST',
    body: JSON.stringify({
      name,
      description: description || '',
      public: false,
      collaborative,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to create playlist: ${res.status} ${err}`);
  }
  return res.json();
}

export async function updatePlaylistDetails(
  userId: string,
  circleId: string,
  playlistId: string,
  details: { name?: string; description?: string; collaborative?: boolean; public?: boolean }
): Promise<void> {
  const res = await spotifyFetch(userId, circleId, `/playlists/${playlistId}`, {
    method: 'PUT',
    body: JSON.stringify(details),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to update playlist: ${res.status} ${err}`);
  }
}

export async function uploadPlaylistImage(
  userId: string,
  circleId: string,
  playlistId: string,
  base64Jpeg: string
): Promise<void> {
  // Image upload has its own custom rate limit on Spotify's side.
  // We still track it against our per-circle budget and respect rate limits.
  await waitForCircleBudget(circleId);

  const token = await refreshAccessToken(userId, circleId);

  trackCircleApiCall(circleId);
  const res = await fetch(`${SPOTIFY_API}/playlists/${playlistId}/images`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'image/jpeg',
    },
    body: base64Jpeg,
  });

  if (res.status === 429) {
    const rawRetryAfter = res.headers.get('Retry-After') || '5';
    const retryAfterSec = Number.parseInt(rawRetryAfter, 10) || 5;
    logger.warn(
      `[Spotify API] 429 on image upload — Retry-After: ${retryAfterSec}s — respecting full cooldown`
    );
    setCircleRateLimited(circleId, Date.now() + retryAfterSec * 1000);
    throw new Error(`Playlist image upload rate-limited, retry after ${retryAfterSec}s`);
  }

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to upload playlist image: ${res.status} ${err}`);
  }
}

export async function followPlaylist(
  userId: string,
  circleId: string,
  playlistId: string
): Promise<void> {
  const res = await spotifyFetch(userId, circleId, `/playlists/${playlistId}/followers`, {
    method: 'PUT',
    body: JSON.stringify({ public: false }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to follow playlist: ${res.status} ${err}`);
  }
}

export async function checkFollowPlaylist(
  userId: string,
  circleId: string,
  spotifyPlaylistId: string,
  spotifyUserId: string
): Promise<boolean> {
  const res = await spotifyFetch(
    userId,
    circleId,
    `/playlists/${spotifyPlaylistId}/followers/contains?ids=${spotifyUserId}`
  );
  if (!res.ok) {
    throw new Error(`Failed to check playlist follow: ${res.status}`);
  }
  const data: boolean[] = await res.json();
  return data[0] ?? false;
}

export async function getPlaylistDetails(
  userId: string,
  circleId: string,
  playlistId: string
): Promise<{
  name: string;
  description: string | null;
  imageUrl: string | null;
  trackCount: number;
  collaborative: boolean;
  isPublic: boolean;
}> {
  const res = await spotifyFetch(
    userId,
    circleId,
    `/playlists/${playlistId}?fields=name,description,images,items.total,collaborative,public`
  );
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to get playlist details: ${res.status} ${err}`);
  }
  const data: {
    name: string;
    description: string | null;
    images: Array<{ url: string }>;
    items: { total: number };
    collaborative: boolean;
    public: boolean;
  } = await res.json();
  return {
    name: data.name,
    description: data.description || null,
    imageUrl: data.images?.[0]?.url || null,
    trackCount: data.items?.total ?? 0,
    collaborative: data.collaborative,
    isPublic: data.public,
  };
}

export async function getPlaylistItems(
  userId: string,
  circleId: string,
  playlistId: string
): Promise<SpotifyPlaylistItem[]> {
  const allItems: SpotifyPlaylistItem[] = [];
  let url = `/playlists/${playlistId}/items?limit=50`;

  while (url) {
    const res = await spotifyFetch(userId, circleId, url);
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Failed to get playlist items: ${res.status} ${err}`);
    }
    const data: { items: SpotifyPlaylistItem[]; next: string | null } = await res.json();
    allItems.push(...data.items.filter((i) => i.item));
    if (data.next) {
      url = data.next.replace('https://api.spotify.com/v1', '');
    } else {
      url = '';
    }
  }

  return allItems;
}

// ─── User's Playlists ───────────────────────────────────────────────────────

export async function getUserPlaylists(
  userId: string,
  circleId: string
): Promise<SpotifyUserPlaylistItem[]> {
  const allPlaylists: SpotifyUserPlaylistItem[] = [];
  let url = '/me/playlists?limit=50';

  while (url) {
    const res = await spotifyFetch(userId, circleId, url);
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Failed to get user playlists: ${res.status} ${err}`);
    }
    const data: { items: SpotifyUserPlaylistItem[]; next: string | null } = await res.json();
    allPlaylists.push(...data.items);
    if (data.next) {
      url = data.next.replace('https://api.spotify.com/v1', '');
    } else {
      url = '';
    }
  }

  return allPlaylists;
}

// ─── Playlist Items ──────────────────────────────────────────────────────────

export async function addItemsToPlaylist(
  userId: string,
  circleId: string,
  playlistId: string,
  uris: string[]
): Promise<{ snapshot_id: string }> {
  const res = await spotifyFetch(userId, circleId, `/playlists/${playlistId}/items`, {
    method: 'POST',
    body: JSON.stringify({ uris }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to add items: ${res.status} ${err}`);
  }
  return res.json();
}

export async function removeItemsFromPlaylist(
  userId: string,
  circleId: string,
  playlistId: string,
  uris: string[]
): Promise<{ snapshot_id: string }> {
  const res = await spotifyFetch(userId, circleId, `/playlists/${playlistId}/items`, {
    method: 'DELETE',
    body: JSON.stringify({
      items: uris.map((uri) => ({ uri })),
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to remove items: ${res.status} ${err}`);
  }
  return res.json();
}

// ─── Playlist Reorder ───────────────────────────────────────────────────────

export async function reorderPlaylistTracks(
  userId: string,
  circleId: string,
  playlistId: string,
  uris: string[]
): Promise<{ snapshot_id: string }> {
  const res = await spotifyFetch(userId, circleId, `/playlists/${playlistId}/items`, {
    method: 'PUT',
    body: JSON.stringify({ uris }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to reorder playlist: ${res.status} ${err}`);
  }
  return res.json();
}
