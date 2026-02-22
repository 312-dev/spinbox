import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, getActiveOrDefaultCircleId } from '@/lib/auth';
import { startPlayback } from '@/lib/spotify';

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const resolved = await getActiveOrDefaultCircleId(user.id);
    if (!resolved) return NextResponse.json({ error: 'No circle found' }, { status: 400 });

    const { circleId } = resolved;

    const { trackUri } = (await request.json()) as { trackUri?: string };
    if (!trackUri) return NextResponse.json({ error: 'trackUri is required' }, { status: 400 });

    const res = await startPlayback(user.id, circleId, { trackUri });
    if (res.status === 404)
      return NextResponse.json({ error: 'No active Spotify device found' }, { status: 404 });
    if (res.status === 403)
      return NextResponse.json({ error: 'Spotify Premium required' }, { status: 403 });
    if (res.status === 204 || res.ok) return NextResponse.json({ success: true });
    return NextResponse.json({ error: 'Playback failed' }, { status: res.status });
  } catch (error) {
    console.error('[player/play-track]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
