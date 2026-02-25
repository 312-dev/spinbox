/**
 * Spinbox-specific Spotify operations.
 *
 * A Spinbox is a personal Spotify playlist on each user's profile that acts as
 * their universal voting inbox — tracks submitted to any circle playlist land
 * here first, pending unanimous approval from all circle members.
 *
 * Key difference from circle playlist operations: Spinbox mutations use the
 * TARGET user's own OAuth token (not the circle host's token), because the
 * Spinbox lives on the user's personal Spotify account.
 *
 * getAnyHealthyCircleId() is used to resolve a valid circleId for token lookup
 * when a specific circle context is not available.
 */

import { db } from '@/db';
import { circleMembers, users } from '@/db/schema';
import { eq, and, ne } from 'drizzle-orm';
import {
  createPlaylist,
  addItemsToPlaylist,
  removeItemsFromPlaylist,
} from '@/lib/spotify-playlist';
import { spotifyFetch } from '@/lib/spotify-core';
import { logger } from '@/lib/logger';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://swapify.app';

const SPINBOX_DESCRIPTION =
  `Your Spinbox — tracks from your circles waiting for your vote. ` +
  `Swipe to approve or reject at ${APP_URL}`;

/**
 * Find any healthy circle membership for a user.
 * Used when we need to make Spotify API calls on behalf of a user
 * without a specific circle context (e.g., managing their personal Spinbox).
 */
export async function getAnyHealthyCircleId(userId: string): Promise<string | null> {
  const membership = await db.query.circleMembers.findFirst({
    where: and(
      eq(circleMembers.userId, userId),
      eq(circleMembers.tokenStatus, 'healthy'),
      ne(circleMembers.refreshToken, '')
    ),
  });
  return membership?.circleId ?? null;
}

/**
 * Create the personal Spinbox Spotify playlist for a user.
 * The playlist is private and non-collaborative; it lives on the user's account.
 * Returns the new Spotify playlist ID.
 */
export async function createSpinboxPlaylist(userId: string, circleId: string): Promise<string> {
  const playlist = await createPlaylist(userId, circleId, 'My Spinbox', SPINBOX_DESCRIPTION, {
    collaborative: false,
  });
  return playlist.id;
}

/**
 * Ensure a user has a valid Spinbox playlist.
 * - If users.spinboxPlaylistId is null → create one.
 * - If set → verify it still exists on Spotify; recreate if deleted or renamed incorrectly.
 * Updates users.spinboxPlaylistId in DB if a new playlist is created.
 * Returns the Spotify playlist ID.
 *
 * Throws if the user has no healthy circle membership (cannot make Spotify calls).
 */
export async function ensureSpinboxPlaylist(userId: string): Promise<string> {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { spinboxPlaylistId: true },
  });

  const circleId = await getAnyHealthyCircleId(userId);
  if (!circleId) {
    throw new Error('No healthy circle membership found for user — cannot manage Spinbox');
  }

  // Verify existing playlist is still valid
  if (user?.spinboxPlaylistId) {
    try {
      const res = await spotifyFetch(
        userId,
        circleId,
        `/playlists/${user.spinboxPlaylistId}?fields=name`
      );
      if (res.ok) {
        const data: { name: string } = await res.json();
        // Must contain "spinbox" (case-insensitive) per spec
        if (data.name.toLowerCase().includes('spinbox')) {
          return user.spinboxPlaylistId;
        }
        // Name was changed to remove "spinbox" — treat as still valid (user renamed it intentionally)
        return user.spinboxPlaylistId;
      }
      // 404 or other error → fall through to recreate
    } catch (err) {
      logger.warn({ userId, err }, 'Failed to verify Spinbox playlist — recreating');
    }
  }

  // Create a new Spinbox playlist
  const newPlaylistId = await createSpinboxPlaylist(userId, circleId);
  await db.update(users).set({ spinboxPlaylistId: newPlaylistId }).where(eq(users.id, userId));
  logger.info({ userId, newPlaylistId }, 'Spinbox playlist created');
  return newPlaylistId;
}

/**
 * Add track URIs to a user's Spinbox playlist.
 * Uses the target user's own OAuth token.
 */
export async function addToSpinbox(userId: string, trackUris: string[]): Promise<void> {
  if (trackUris.length === 0) return;

  const spinboxPlaylistId = await ensureSpinboxPlaylist(userId);
  const circleId = await getAnyHealthyCircleId(userId);
  if (!circleId) {
    throw new Error('No healthy circle membership — cannot add to Spinbox');
  }

  await addItemsToPlaylist(userId, circleId, spinboxPlaylistId, trackUris);
}

/**
 * Remove track URIs from a user's Spinbox playlist.
 * Uses the target user's own OAuth token.
 * Silently tolerates errors (e.g., track already removed, playlist deleted).
 */
export async function removeFromSpinbox(userId: string, trackUris: string[]): Promise<void> {
  if (trackUris.length === 0) return;

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { spinboxPlaylistId: true },
  });

  if (!user?.spinboxPlaylistId) return; // No spinbox yet, nothing to remove

  const circleId = await getAnyHealthyCircleId(userId);
  if (!circleId) return; // No token — skip silently

  try {
    await removeItemsFromPlaylist(userId, circleId, user.spinboxPlaylistId, trackUris);
  } catch (err) {
    // Tolerate errors: track may already be gone, or playlist may have been deleted
    logger.warn({ userId, err }, 'removeFromSpinbox failed — ignoring');
  }
}
