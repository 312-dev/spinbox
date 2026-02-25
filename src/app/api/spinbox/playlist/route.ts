import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { ensureSpinboxPlaylist } from '@/lib/spotify-spinbox';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { logger } from '@/lib/logger';

// GET /api/spinbox/playlist — get the current user's Spinbox Spotify playlist ID.
// Creates or recovers the playlist if it doesn't exist yet.
export async function GET() {
  const user = await requireAuth();

  try {
    const spinboxPlaylistId = await ensureSpinboxPlaylist(user.id);
    return NextResponse.json({ spinboxPlaylistId });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    if (message.includes('No healthy circle membership')) {
      // User hasn't joined a circle yet — return null gracefully
      return NextResponse.json({ spinboxPlaylistId: null });
    }
    logger.error({ err, userId: user.id }, 'Failed to ensure Spinbox playlist');
    return NextResponse.json({ error: 'Failed to load Spinbox playlist' }, { status: 500 });
  }
}

// POST /api/spinbox/playlist — force-recreate the Spinbox playlist (recovery).
export async function POST() {
  const user = await requireAuth();

  // Clear stored ID so ensureSpinboxPlaylist creates a fresh one
  await db.update(users).set({ spinboxPlaylistId: null }).where(eq(users.id, user.id));

  try {
    const spinboxPlaylistId = await ensureSpinboxPlaylist(user.id);
    return NextResponse.json({ spinboxPlaylistId, recreated: true });
  } catch (err) {
    logger.error({ err, userId: user.id }, 'Failed to recreate Spinbox playlist');
    return NextResponse.json({ error: 'Failed to recreate Spinbox playlist' }, { status: 500 });
  }
}
