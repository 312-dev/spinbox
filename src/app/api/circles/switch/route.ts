import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, getSession } from '@/lib/auth';
import { db } from '@/db';
import { circleMembers } from '@/db/schema';
import { eq, and } from 'drizzle-orm';

// POST /api/circles/switch — switch active circle
export async function POST(request: NextRequest) {
  const user = await requireAuth();

  const body = await request.json();
  const { circleId } = body;

  if (!circleId || typeof circleId !== 'string') {
    return NextResponse.json({ error: 'circleId is required' }, { status: 400 });
  }

  // Verify user is a member of the target circle
  const membership = await db.query.circleMembers.findFirst({
    where: and(eq(circleMembers.circleId, circleId), eq(circleMembers.userId, user.id)),
    with: {
      circle: true,
    },
  });

  if (!membership) {
    return NextResponse.json({ error: 'Not a member of this circle' }, { status: 403 });
  }

  // Check circle health
  if (membership.circle.appStatus === 'invalid') {
    return NextResponse.json(
      {
        error:
          'This circle is paused because its Spotify app is no longer responding. The host needs to reconnect it in Circle Settings.',
        appInvalid: true,
      },
      { status: 422 }
    );
  }

  // Update session with new active circle
  const session = await getSession();
  session.activeCircleId = membership.circle.id;
  session.activeCircleName = membership.circle.name;
  await session.save();

  // Check if membership needs re-auth (switch allowed, but include reauth info)
  const needsReauth = membership.tokenStatus === 'needs_reauth' || !membership.refreshToken;

  return NextResponse.json({
    success: true,
    circleId: membership.circle.id,
    circleName: membership.circle.name,
    ...(needsReauth && {
      needsReauth: true,
      reauthUrl: `/api/auth/login?clientId=${encodeURIComponent(membership.circle.spotifyClientId)}&circleAction=reauth&circleId=${encodeURIComponent(membership.circle.id)}&returnTo=/dashboard`,
    }),
  });
}
