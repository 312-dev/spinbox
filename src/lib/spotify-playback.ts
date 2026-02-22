import type { SpotifyTrack, SpotifyRecentlyPlayedItem, SpotifySearchResult } from '@/types/spotify';

import { spotifyFetch } from '@/lib/spotify-core';
import { spotifyConfig } from '@/lib/spotify-config';
import { logger } from '@/lib/logger';

// ─── Current Playback ────────────────────────────────────────────────────────

export async function getCurrentPlayback(
  userId: string,
  circleId: string
): Promise<{ item?: SpotifyTrack; progress_ms?: number; is_playing?: boolean } | null> {
  const res = await spotifyFetch(userId, circleId, '/me/player/currently-playing');
  if (res.status === 204) return null;
  if (!res.ok) return null;
  return res.json();
}

// ─── Playback Control ───────────────────────────────────────────────────────

export async function startPlayback(
  userId: string,
  circleId: string,
  options: { contextUri?: string; trackUri: string }
): Promise<Response> {
  const body = options.contextUri
    ? { context_uri: options.contextUri, offset: { uri: options.trackUri } }
    : { uris: [options.trackUri] };

  return spotifyFetch(userId, circleId, '/me/player/play', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export async function startPlaybackMultiple(
  userId: string,
  circleId: string,
  uris: string[]
): Promise<Response> {
  return spotifyFetch(userId, circleId, '/me/player/play', {
    method: 'PUT',
    body: JSON.stringify({ uris }),
  });
}

// ─── Recently Played ─────────────────────────────────────────────────────────

export async function getRecentlyPlayed(
  userId: string,
  circleId: string,
  after?: number
): Promise<SpotifyRecentlyPlayedItem[]> {
  const params = new URLSearchParams({ limit: '50' });
  if (after) params.set('after', after.toString());

  const res = await spotifyFetch(userId, circleId, `/me/player/recently-played?${params}`);
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to get recently played: ${res.status} ${err}`);
  }

  const data: { items: SpotifyRecentlyPlayedItem[] } = await res.json();
  return data.items;
}

// ─── Search ──────────────────────────────────────────────────────────────────

export async function searchTracks(
  userId: string,
  circleId: string,
  query: string,
  limit = spotifyConfig.searchLimit
): Promise<SpotifyTrack[]> {
  const params = new URLSearchParams({
    q: query,
    type: 'track',
    limit: limit.toString(),
  });

  const res = await spotifyFetch(userId, circleId, `/search?${params}`);
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to search: ${res.status} ${err}`);
  }

  const data: SpotifySearchResult = await res.json();
  return data.tracks.items;
}

// ─── User Library ───────────────────────────────────────────────────────────

export async function checkSavedTracks(
  userId: string,
  circleId: string,
  trackIds: string[]
): Promise<boolean[]> {
  const uris = trackIds.map((id) => `spotify:track:${id}`);
  const res = await spotifyFetch(userId, circleId, `/me/library/contains?uris=${uris.join(',')}`);
  if (!res.ok) {
    throw new Error(`Failed to check saved tracks: ${res.status}`);
  }
  return res.json();
}

export async function saveTracks(
  userId: string,
  circleId: string,
  trackIds: string[]
): Promise<void> {
  const uris = trackIds.map((id) => `spotify:track:${id}`);
  const res = await spotifyFetch(userId, circleId, '/me/library', {
    method: 'PUT',
    body: JSON.stringify({ uris }),
  });
  if (!res.ok) {
    throw new Error(`Failed to save tracks: ${res.status}`);
  }
}

export async function removeSavedTracks(
  userId: string,
  circleId: string,
  trackIds: string[]
): Promise<void> {
  const uris = trackIds.map((id) => `spotify:track:${id}`);
  const res = await spotifyFetch(userId, circleId, '/me/library', {
    method: 'DELETE',
    body: JSON.stringify({ uris }),
  });
  if (!res.ok) {
    throw new Error(`Failed to remove tracks: ${res.status}`);
  }
}

// ─── Audio Features ──────────────────────────────────────────────────────────

export async function getAudioFeatures(
  userId: string,
  circleId: string,
  trackIds: string[]
): Promise<Record<string, number>> {
  const energyMap: Record<string, number> = {};
  // Spotify supports up to 100 IDs per request
  for (let i = 0; i < trackIds.length; i += 100) {
    const batch = trackIds.slice(i, i + 100);
    const res = await spotifyFetch(userId, circleId, `/audio-features?ids=${batch.join(',')}`);
    if (!res.ok) {
      logger.warn({ status: res.status }, 'Failed to fetch audio features batch');
      continue;
    }
    const data = await res.json();
    for (const feature of data.audio_features ?? []) {
      if (feature?.id && typeof feature.energy === 'number') {
        energyMap[feature.id] = feature.energy;
      }
    }
  }
  return energyMap;
}
