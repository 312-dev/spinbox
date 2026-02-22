import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import {
  isCircleRateLimited,
  circleRateLimitRemainingMs,
  clearCircleRateLimit,
  getRateLimitedCircles,
  isAnyCircleRateLimited,
} from '@/lib/spotify-budget';

// GET /api/spotify/rate-limit — check current rate limit status
export async function GET(request: NextRequest) {
  await requireAuth();

  const circleId = request.nextUrl.searchParams.get('circleId');

  if (circleId) {
    const limited = isCircleRateLimited(circleId);
    const remainingMs = circleRateLimitRemainingMs(circleId);

    return NextResponse.json({
      rateLimited: limited,
      remainingSeconds: Math.ceil(remainingMs / 1000),
      expiresAt: limited ? new Date(Date.now() + remainingMs).toISOString() : null,
    });
  }

  const limitedCircles = getRateLimitedCircles();
  const circles = limitedCircles.map((c) => ({
    circleId: c.circleId,
    remainingSeconds: Math.ceil(c.remainingMs / 1000),
  }));

  return NextResponse.json({
    rateLimited: isAnyCircleRateLimited(),
    circles,
  });
}

// DELETE /api/spotify/rate-limit — manually clear the rate limit (use with caution)
export async function DELETE(request: NextRequest) {
  await requireAuth();

  const circleId = request.nextUrl.searchParams.get('circleId');

  if (circleId) {
    clearCircleRateLimit(circleId);
  } else {
    for (const { circleId: id } of getRateLimitedCircles()) {
      clearCircleRateLimit(id);
    }
  }

  return NextResponse.json({ cleared: true });
}
