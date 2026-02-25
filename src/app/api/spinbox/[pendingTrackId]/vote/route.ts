import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { castVote } from '@/lib/pending-tracks';
import { logger } from '@/lib/logger';

// POST /api/spinbox/[pendingTrackId]/vote — cast a vote on a pending track
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ pendingTrackId: string }> }
) {
  const user = await requireAuth();

  const limited = checkRateLimit(`mutation:${user.id}`, RATE_LIMITS.mutation);
  if (limited) return limited;

  const { pendingTrackId } = await params;

  const body = await request.json();
  const { vote } = body;

  if (vote !== 'thumbs_up' && vote !== 'thumbs_down') {
    return NextResponse.json({ error: 'vote must be thumbs_up or thumbs_down' }, { status: 400 });
  }

  try {
    const result = await castVote(pendingTrackId, user.id, vote);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    if (
      message === 'Pending track not found' ||
      message === 'Not a member of this circle' ||
      message === 'Cannot vote on your own submission'
    ) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    logger.error({ err, pendingTrackId, userId: user.id }, 'Vote failed');
    return NextResponse.json({ error: 'Failed to cast vote' }, { status: 500 });
  }
}
