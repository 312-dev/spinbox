import { NextResponse } from 'next/server';
import { getCurrentUser, getSession } from '@/lib/auth';
import { db } from '@/db';
import { circleMembers } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { getCurrentPlayback } from '@/lib/spotify';
import { isCircleRateLimited } from '@/lib/spotify-budget';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ trackId: null, isPlaying: false });

    const session = await getSession();
    let circleId = session.activeCircleId ?? null;
    if (!circleId) {
      const m = await db.query.circleMembers.findFirst({
        where: eq(circleMembers.userId, user.id),
      });
      circleId = m?.circleId ?? null;
    } else {
      const m = await db.query.circleMembers.findFirst({
        where: and(eq(circleMembers.userId, user.id), eq(circleMembers.circleId, circleId)),
      });
      if (!m) circleId = null;
    }

    if (!circleId) return NextResponse.json({ trackId: null, isPlaying: false });

    // If rate-limited, return no playback — don't waste a call
    if (!circleId || isCircleRateLimited(circleId))
      return NextResponse.json({ trackId: null, isPlaying: false });

    const data = await getCurrentPlayback(user.id, circleId);
    if (!data || !data.item) return NextResponse.json({ trackId: null, isPlaying: false });
    return NextResponse.json({ trackId: data.item.id, isPlaying: data.is_playing ?? false });
  } catch {
    return NextResponse.json({ trackId: null, isPlaying: false });
  }
}
