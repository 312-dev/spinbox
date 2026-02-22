import { NextResponse } from 'next/server';
import { getCurrentUser, getActiveOrDefaultCircleId } from '@/lib/auth';
import { getCurrentPlayback } from '@/lib/spotify';
import { isCircleRateLimited } from '@/lib/spotify-budget';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ trackId: null, isPlaying: false });

    const resolved = await getActiveOrDefaultCircleId(user.id);
    if (!resolved) return NextResponse.json({ trackId: null, isPlaying: false });

    const { circleId } = resolved;

    // If rate-limited, return no playback — don't waste a call
    if (isCircleRateLimited(circleId))
      return NextResponse.json({ trackId: null, isPlaying: false });

    const data = await getCurrentPlayback(user.id, circleId);
    if (!data || !data.item) return NextResponse.json({ trackId: null, isPlaying: false });
    return NextResponse.json({ trackId: data.item.id, isPlaying: data.is_playing ?? false });
  } catch {
    return NextResponse.json({ trackId: null, isPlaying: false });
  }
}
