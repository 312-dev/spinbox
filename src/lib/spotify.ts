/**
 * Public API surface for all Spotify operations.
 * Re-exports from spotify-core.ts (infrastructure) and sub-modules (playlist, playback).
 * All existing `import { ... } from '@/lib/spotify'` continue to work unchanged.
 */

// ─── Core: error classes, token management, rate limit compat, fetch wrapper ─
export {
  TokenInvalidError,
  AppInvalidError,
  SpotifyRateLimitError,
  refreshAccessToken,
  spotifyFetch,
  isRateLimited,
  rateLimitRemainingMs,
  clearRateLimit,
  isCircleRateLimited,
  clearCircleRateLimit,
  getSpotifyProfile,
} from '@/lib/spotify-core';

// ─── Playlist operations ────────────────────────────────────────────────────
export {
  createPlaylist,
  updatePlaylistDetails,
  uploadPlaylistImage,
  followPlaylist,
  checkFollowPlaylist,
  getPlaylistDetails,
  getPlaylistItems,
  getUserPlaylists,
  addItemsToPlaylist,
  removeItemsFromPlaylist,
  reorderPlaylistTracks,
} from '@/lib/spotify-playlist';

// ─── Spinbox: personal per-user voting inbox playlist ───────────────────────
export {
  getAnyHealthyCircleId,
  createSpinboxPlaylist,
  ensureSpinboxPlaylist,
  addToSpinbox,
  removeFromSpinbox,
} from '@/lib/spotify-spinbox';

// ─── Playback, search, library, audio features ─────────────────────────────
export {
  getCurrentPlayback,
  startPlayback,
  startPlaybackMultiple,
  getRecentlyPlayed,
  searchTracks,
  checkSavedTracks,
  saveTracks,
  removeSavedTracks,
  getAudioFeatures,
} from '@/lib/spotify-playback';
